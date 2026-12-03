package com.margelo.nitro.biometrics

import android.os.Build
import androidx.biometric.BiometricManager.Authenticators
import androidx.biometric.BiometricPrompt

/**
 * Resolves [AuthenticateOptions] into a `BiometricPrompt.PromptInfo` that is valid
 * for the running API level.
 *
 * - Crypto-bound prompts (Keystore `CryptoObject`) always use `BIOMETRIC_STRONG`
 *   without device credential, because per-use auth keys require a Class 3 biometric.
 * - `BIOMETRIC_STRONG | DEVICE_CREDENTIAL` is unsupported before API 30, so the
 *   request degrades to `BIOMETRIC_WEAK | DEVICE_CREDENTIAL` there.
 * - A negative button is only allowed when device credential is not.
 */
internal class BiometricPromptRequest(options: AuthenticateOptions, requireCryptoBinding: Boolean) {
  val authenticators: Int
  val negativeButtonIsFallback: Boolean
  val promptInfo: BiometricPrompt.PromptInfo

  init {
    val allowCredential = options.allowDeviceCredential && !requireCryptoBinding
    val biometricClass = when {
      requireCryptoBinding -> Authenticators.BIOMETRIC_STRONG
      options.strength == BiometricStrength.STRONG -> Authenticators.BIOMETRIC_STRONG
      else -> Authenticators.BIOMETRIC_WEAK
    }
    authenticators = when {
      !allowCredential -> biometricClass
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.R -> biometricClass or Authenticators.DEVICE_CREDENTIAL
      else -> Authenticators.BIOMETRIC_WEAK or Authenticators.DEVICE_CREDENTIAL
    }
    negativeButtonIsFallback = !allowCredential && options.fallbackLabel.isNotEmpty()

    val builder = BiometricPrompt.PromptInfo.Builder()
      .setTitle(options.title.ifBlank { "Authenticate" })
      .setAllowedAuthenticators(authenticators)
    if (options.subtitle.isNotEmpty()) {
      builder.setSubtitle(options.subtitle)
    }
    if (options.description.isNotEmpty()) {
      builder.setDescription(options.description)
    }
    if (!allowCredential) {
      val negativeLabel = when {
        options.fallbackLabel.isNotEmpty() -> options.fallbackLabel
        options.cancelLabel.isNotEmpty() -> options.cancelLabel
        else -> "Cancel"
      }
      builder.setNegativeButtonText(negativeLabel)
    }
    promptInfo = builder.build()
  }
}
