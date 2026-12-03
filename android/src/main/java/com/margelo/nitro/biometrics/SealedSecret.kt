package com.margelo.nitro.biometrics

import android.util.Base64

/**
 * A persisted, encrypted secret.
 *
 * Serialized as `v1|<mode>|<keystore alias>|<base64(iv || ciphertext || tag)>`, where
 * `mode` is `a` for the app-wide key and `b` for a biometric-bound key.
 */
internal class SealedSecret(
  val biometric: Boolean,
  val keyAlias: String,
  val iv: ByteArray,
  val ciphertext: ByteArray,
) {
  fun encode(): String {
    val payload = ByteArray(iv.size + ciphertext.size)
    System.arraycopy(iv, 0, payload, 0, iv.size)
    System.arraycopy(ciphertext, 0, payload, iv.size, ciphertext.size)
    val mode = if (biometric) MODE_BIOMETRIC else MODE_APP
    val encoded = Base64.encodeToString(payload, Base64.NO_WRAP)
    return listOf(VERSION, mode, keyAlias, encoded).joinToString(SEPARATOR)
  }

  companion object {
    const val IV_LENGTH = 12
    private const val VERSION = "v1"
    private const val MODE_APP = "a"
    private const val MODE_BIOMETRIC = "b"
    private const val SEPARATOR = "|"

    /** Parses a stored value. Returns `null` for malformed or unknown-version entries. */
    fun decode(stored: String): SealedSecret? {
      val parts = stored.split(SEPARATOR)
      if (parts.size != 4 || parts[0] != VERSION) return null
      val biometric = when (parts[1]) {
        MODE_APP -> false
        MODE_BIOMETRIC -> true
        else -> return null
      }
      val payload = try {
        Base64.decode(parts[3], Base64.NO_WRAP)
      } catch (_: IllegalArgumentException) {
        return null
      }
      if (payload.size <= IV_LENGTH) return null
      val iv = payload.copyOfRange(0, IV_LENGTH)
      val ciphertext = payload.copyOfRange(IV_LENGTH, payload.size)
      return SealedSecret(biometric, parts[2], iv, ciphertext)
    }
  }
}
