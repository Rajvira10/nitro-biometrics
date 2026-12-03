package com.margelo.nitro.biometrics

import android.content.Context
import androidx.annotation.Keep
import androidx.biometric.BiometricManager.Authenticators
import androidx.biometric.BiometricPrompt
import com.facebook.proguard.annotations.DoNotStrip
import com.margelo.nitro.core.Promise
import com.margelo.nitro.renderer.AndroidHost
import javax.crypto.Cipher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

/**
 * Android implementation of the `Biometrics` HybridObject.
 *
 * Work runs on [Dispatchers.IO]; only `BiometricPrompt` hops to the main thread.
 * Prompting and vault mutations are serialized by [operations] so two prompts never
 * race and a Keystore alias is never regenerated while another call is using it.
 * Every expected failure resolves as a typed result; nothing rejects with a raw
 * platform string.
 */
@Keep
@DoNotStrip
class HybridBiometrics : HybridBiometricsSpec() {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  private val operations = Mutex()
  private val vault = BiometricKeystore { context }

  private val context: Context
    get() = AndroidHost.context.applicationContext

  override fun getAvailability(): Promise<AvailabilityResult> {
    return Promise.async(scope) {
      BiometricAvailability.resolve(context)
    }
  }

  override fun authenticate(options: AuthenticateOptions): Promise<AuthenticateResult> {
    return Promise.async(scope) {
      operations.withLock {
        try {
          val request = BiometricPromptRequest(options, requireCryptoBinding = false)
          BiometricAvailability.require(context, request.authenticators)
          BiometricPromptLauncher.authenticate(request, cryptoObject = null)
          return@withLock AuthenticateResult(success = true, error = null, message = null)
        } catch (error: Throwable) {
          val failure = BiometricException.from(error)
          return@withLock AuthenticateResult(success = false, error = failure.code, message = failure.message)
        }
      }
    }
  }

  override fun setSecret(key: String, value: String, options: SecretOptions): Promise<SetSecretResult> {
    return Promise.async(scope) {
      operations.withLock {
        try {
          if (options.requireBiometrics) {
            BiometricAvailability.require(context, Authenticators.BIOMETRIC_STRONG)
          }
          vault.store(key, value, options.requireBiometrics) { cipher -> unlock(cipher, options.prompt) }
          return@withLock SetSecretResult(success = true, error = null, message = null)
        } catch (error: Throwable) {
          val failure = BiometricException.from(error)
          return@withLock SetSecretResult(success = false, error = failure.code, message = failure.message)
        }
      }
    }
  }

  override fun getSecret(key: String, options: GetSecretOptions): Promise<GetSecretResult> {
    return Promise.async(scope) {
      operations.withLock {
        try {
          val value = vault.load(key) { cipher -> unlock(cipher, options.prompt) }
          return@withLock GetSecretResult(success = true, value = value, error = null, message = null)
        } catch (error: Throwable) {
          val failure = BiometricException.from(error)
          return@withLock GetSecretResult(success = false, value = null, error = failure.code, message = failure.message)
        }
      }
    }
  }

  override fun deleteSecret(key: String): Promise<Boolean> {
    return Promise.async(scope) {
      operations.withLock { vault.delete(key) }
    }
  }

  override fun hasSecret(key: String): Promise<Boolean> {
    return Promise.async(scope) {
      vault.contains(key)
    }
  }

  override fun clearSecrets(): Promise<Unit> {
    return Promise.async(scope) {
      operations.withLock { vault.clear() }
    }
  }

  /** Shows a Class 3 prompt bound to [cipher] and returns the unlocked cipher. */
  private suspend fun unlock(cipher: Cipher, prompt: AuthenticateOptions): Cipher {
    val request = BiometricPromptRequest(prompt, requireCryptoBinding = true)
    val result = BiometricPromptLauncher.authenticate(request, BiometricPrompt.CryptoObject(cipher))
    return result.cryptoObject?.cipher
      ?: throw BiometricException(BiometricErrorCode.FAILED, "The biometric prompt did not return an unlocked cipher.")
  }

  companion object : HybridBiometricsSpec.Companion {
    override fun constructor() = HybridBiometrics()
  }
}
