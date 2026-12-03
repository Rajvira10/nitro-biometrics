package com.margelo.nitro.biometrics

import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt

/** Maps androidx.biometric status and error integers onto [BiometricErrorCode]. */
internal object BiometricErrors {
  /**
   * Maps a `BiometricPrompt.ERROR_*` code.
   *
   * @param negativeButtonIsFallback whether the prompt's negative button was labelled as a fallback.
   */
  fun fromPromptError(errorCode: Int, negativeButtonIsFallback: Boolean): BiometricErrorCode {
    return when (errorCode) {
      BiometricPrompt.ERROR_CANCELED,
      BiometricPrompt.ERROR_USER_CANCELED -> BiometricErrorCode.CANCELLED
      BiometricPrompt.ERROR_NEGATIVE_BUTTON ->
        if (negativeButtonIsFallback) BiometricErrorCode.USERFALLBACK else BiometricErrorCode.CANCELLED
      BiometricPrompt.ERROR_LOCKOUT -> BiometricErrorCode.LOCKOUT
      BiometricPrompt.ERROR_LOCKOUT_PERMANENT -> BiometricErrorCode.LOCKOUTPERMANENT
      BiometricPrompt.ERROR_NO_BIOMETRICS,
      BiometricPrompt.ERROR_NO_DEVICE_CREDENTIAL -> BiometricErrorCode.NOTENROLLED
      BiometricPrompt.ERROR_HW_NOT_PRESENT -> BiometricErrorCode.NOHARDWARE
      BiometricPrompt.ERROR_HW_UNAVAILABLE,
      BiometricPrompt.ERROR_SECURITY_UPDATE_REQUIRED -> BiometricErrorCode.NOTAVAILABLE
      BiometricPrompt.ERROR_UNABLE_TO_PROCESS,
      BiometricPrompt.ERROR_TIMEOUT -> BiometricErrorCode.FAILED
      else -> BiometricErrorCode.UNKNOWN
    }
  }

  /** Maps a `BiometricManager.canAuthenticate` status. Returns `null` for `BIOMETRIC_SUCCESS`. */
  fun fromAvailabilityStatus(status: Int): BiometricErrorCode? {
    return when (status) {
      BiometricManager.BIOMETRIC_SUCCESS -> null
      BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED -> BiometricErrorCode.NOTENROLLED
      BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE -> BiometricErrorCode.NOHARDWARE
      BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE,
      BiometricManager.BIOMETRIC_ERROR_SECURITY_UPDATE_REQUIRED,
      BiometricManager.BIOMETRIC_ERROR_UNSUPPORTED -> BiometricErrorCode.NOTAVAILABLE
      else -> BiometricErrorCode.UNKNOWN
    }
  }

  /** A short English explanation for an availability failure. */
  fun describe(code: BiometricErrorCode): String {
    return when (code) {
      BiometricErrorCode.NOTENROLLED -> "No biometrics are enrolled on this device."
      BiometricErrorCode.NOHARDWARE -> "This device has no biometric hardware."
      BiometricErrorCode.NOTAVAILABLE -> "Biometric hardware is currently unavailable."
      else -> "Biometric authentication is not available."
    }
  }
}
