package com.margelo.nitro.biometrics

import android.content.Context
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.KeyProperties
import android.security.keystore.StrongBoxUnavailableException
import java.security.KeyStore
import java.security.MessageDigest
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Hardware-backed secret vault built on `AndroidKeyStore` AES-256-GCM.
 *
 * Two kinds of keys protect secrets:
 *
 * - **App key** (`requireBiometrics = false`): one non-exportable AES-256 key shared
 *   by all unprotected secrets. Usable without user interaction.
 * - **Biometric-bound keys** (`requireBiometrics = true`): one AES-256 key per secret,
 *   generated with `setUserAuthenticationRequired(true)` and
 *   `setInvalidatedByBiometricEnrollment(true)`, valid for a single operation after a
 *   Class 3 biometric. The [Cipher] can only be used after `BiometricPrompt` unlocks it
 *   through a `CryptoObject`, so the protection is enforced by the TEE / StrongBox,
 *   not by a boolean in app memory.
 *
 * Ciphertexts are stored IV-prefixed in private `SharedPreferences` (see [SealedSecret]).
 * Keys never leave secure hardware. When a biometric-bound key is permanently
 * invalidated (biometrics added or removed), its secret is deleted and
 * [BiometricErrorCode.INVALIDATED] is reported.
 *
 * Callers serialize mutating operations; reads of [contains] are safe concurrently.
 */
internal class BiometricKeystore(private val contextProvider: () -> Context) {
  private val context: Context
    get() = contextProvider()

  private val preferences: SharedPreferences
    get() = context.getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE)

  private val keyStore: KeyStore by lazy {
    KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
  }

  /**
   * Encrypts [value] and stores it under [key], replacing any previous secret.
   *
   * For biometric secrets, [unlock] receives a `Cipher` initialized with a fresh
   * biometric-bound key and must return it after a successful `CryptoObject` prompt.
   * The previous secret stays intact until the new one is sealed.
   */
  suspend fun store(key: String, value: String, biometric: Boolean, unlock: suspend (Cipher) -> Cipher) {
    if (!biometric) {
      val cipher = Cipher.getInstance(TRANSFORMATION)
      cipher.init(Cipher.ENCRYPT_MODE, appKey())
      seal(key, value, cipher, biometric = false, alias = APP_KEY_ALIAS)
      return
    }
    val alias = newBiometricAlias(key)
    try {
      val secretKey = generateKey(alias, biometric = true)
      val cipher = Cipher.getInstance(TRANSFORMATION)
      cipher.init(Cipher.ENCRYPT_MODE, secretKey)
      val unlocked = unlock(cipher)
      seal(key, value, unlocked, biometric = true, alias = alias)
    } catch (error: Throwable) {
      deleteKey(alias)
      throw error
    }
  }

  /**
   * Decrypts the secret stored under [key], or returns `null` when none exists.
   *
   * For biometric secrets, [unlock] receives the decryption `Cipher` and must return it
   * after a successful `CryptoObject` prompt.
   */
  suspend fun load(key: String, unlock: suspend (Cipher) -> Cipher): String? {
    val sealed = read(key) ?: return null
    val secretKey = keyStore.getKey(sealed.keyAlias, null) as? SecretKey
      ?: throw invalidate(key, sealed, "The key protecting this secret no longer exists.")
    val cipher = Cipher.getInstance(TRANSFORMATION)
    try {
      cipher.init(Cipher.DECRYPT_MODE, secretKey, GCMParameterSpec(TAG_LENGTH_BITS, sealed.iv))
    } catch (error: KeyPermanentlyInvalidatedException) {
      throw invalidate(key, sealed, "Biometric enrollment changed, so this secret was invalidated.", error)
    }
    val unlocked = if (sealed.biometric) unlock(cipher) else cipher
    try {
      val plaintext = unlocked.doFinal(sealed.ciphertext)
      return String(plaintext, Charsets.UTF_8)
    } catch (error: javax.crypto.AEADBadTagException) {
      throw invalidate(key, sealed, "The stored secret failed integrity verification.", error)
    }
  }

  /** Whether a secret is stored under [key]. Never prompts. */
  fun contains(key: String): Boolean {
    return preferences.contains(ENTRY_PREFIX + key)
  }

  /** Removes the secret under [key] and its biometric key. Returns `true` when one existed. */
  fun delete(key: String): Boolean {
    val stored = preferences.getString(ENTRY_PREFIX + key, null) ?: return false
    val sealed = SealedSecret.decode(stored)
    preferences.edit().remove(ENTRY_PREFIX + key).commit()
    if (sealed != null && sealed.biometric) {
      deleteKey(sealed.keyAlias)
    }
    return true
  }

  /** Removes every stored secret and every Keystore key this vault created. */
  fun clear() {
    preferences.edit().clear().commit()
    val aliases = keyStore.aliases().toList()
    for (alias in aliases) {
      if (alias.startsWith(ALIAS_PREFIX)) {
        deleteKey(alias)
      }
    }
  }

  private fun read(key: String): SealedSecret? {
    val stored = preferences.getString(ENTRY_PREFIX + key, null) ?: return null
    return SealedSecret.decode(stored)
      ?: throw BiometricException(BiometricErrorCode.UNKNOWN, "The stored secret is malformed.")
  }

  private fun seal(key: String, value: String, cipher: Cipher, biometric: Boolean, alias: String) {
    val ciphertext = cipher.doFinal(value.toByteArray(Charsets.UTF_8))
    val iv = cipher.iv
    check(iv != null && iv.size == SealedSecret.IV_LENGTH) { "Unexpected GCM IV length." }
    val previous = preferences.getString(ENTRY_PREFIX + key, null)?.let { SealedSecret.decode(it) }
    val sealed = SealedSecret(biometric, alias, iv, ciphertext)
    val saved = preferences.edit().putString(ENTRY_PREFIX + key, sealed.encode()).commit()
    if (!saved) {
      throw BiometricException(BiometricErrorCode.UNKNOWN, "The secret could not be written to storage.")
    }
    if (previous != null && previous.biometric && previous.keyAlias != alias) {
      deleteKey(previous.keyAlias)
    }
  }

  private fun invalidate(key: String, sealed: SealedSecret, message: String, cause: Throwable? = null): BiometricException {
    preferences.edit().remove(ENTRY_PREFIX + key).commit()
    if (sealed.biometric) {
      deleteKey(sealed.keyAlias)
    }
    return BiometricException(BiometricErrorCode.INVALIDATED, message, cause)
  }

  private fun appKey(): SecretKey {
    val existing = keyStore.getKey(APP_KEY_ALIAS, null) as? SecretKey
    return existing ?: generateKey(APP_KEY_ALIAS, biometric = false)
  }

  private fun generateKey(alias: String, biometric: Boolean): SecretKey {
    val preferStrongBox = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P &&
      context.packageManager.hasSystemFeature(PackageManager.FEATURE_STRONGBOX_KEYSTORE)
    if (preferStrongBox) {
      try {
        return generateKey(alias, biometric, strongBox = true)
      } catch (_: StrongBoxUnavailableException) {
        // Fall back to the TEE-backed Keystore below.
      }
    }
    return generateKey(alias, biometric, strongBox = false)
  }

  private fun generateKey(alias: String, biometric: Boolean, strongBox: Boolean): SecretKey {
    val builder = KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
      .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
      .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
      .setKeySize(KEY_SIZE_BITS)
      .setRandomizedEncryptionRequired(true)
    if (biometric) {
      builder.setUserAuthenticationRequired(true)
      builder.setInvalidatedByBiometricEnrollment(true)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
        // Timeout 0 = every use needs a fresh Class 3 biometric through a CryptoObject.
        builder.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG)
      } else {
        // API 26–29: -1 means per-operation auth, biometric only.
        @Suppress("DEPRECATION")
        builder.setUserAuthenticationValidityDurationSeconds(-1)
      }
    }
    if (strongBox && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      builder.setIsStrongBoxBacked(true)
    }
    val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
    try {
      generator.init(builder.build())
    } catch (error: java.security.InvalidAlgorithmParameterException) {
      // Thrown when user authentication is required but no biometric is enrolled.
      throw BiometricException(BiometricErrorCode.NOTENROLLED, "Enroll a biometric to store protected secrets.", error)
    }
    return generator.generateKey()
  }

  private fun newBiometricAlias(key: String): String {
    val digest = MessageDigest.getInstance("SHA-256").digest(key.toByteArray(Charsets.UTF_8))
    val keyHash = digest.joinToString("") { "%02x".format(it) }.take(32)
    val nonce = UUID.randomUUID().toString().replace("-", "").take(12)
    return "$BIOMETRIC_ALIAS_PREFIX$keyHash.$nonce"
  }

  private fun deleteKey(alias: String) {
    try {
      if (keyStore.containsAlias(alias)) {
        keyStore.deleteEntry(alias)
      }
    } catch (_: java.security.KeyStoreException) {
      // A key that cannot be deleted is unusable without its ciphertext; nothing else to do.
    }
  }

  companion object {
    private const val ANDROID_KEYSTORE = "AndroidKeyStore"
    private const val TRANSFORMATION = "AES/GCM/NoPadding"
    private const val KEY_SIZE_BITS = 256
    private const val TAG_LENGTH_BITS = 128
    private const val PREFERENCES_NAME = "com.margelo.nitro.biometrics.vault"
    private const val ENTRY_PREFIX = "secret."
    private const val ALIAS_PREFIX = "com.margelo.nitro.biometrics."
    private const val APP_KEY_ALIAS = "${ALIAS_PREFIX}app"
    private const val BIOMETRIC_ALIAS_PREFIX = "${ALIAS_PREFIX}bio."
  }
}
