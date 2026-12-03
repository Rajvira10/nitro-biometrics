package com.margelo.nitro.biometrics

import android.security.keystore.KeyPermanentlyInvalidatedException
import javax.crypto.AEADBadTagException

/**
 * A biometric or vault failure that carries a typed [BiometricErrorCode].
 *
 * Every failure is converted into this type before it reaches JavaScript, so
 * callers receive a stable code instead of a raw platform exception string.
 */
internal class BiometricException(
  val code: BiometricErrorCode,
  message: String,
  cause: Throwable? = null,
) : Exception(message, cause) {
  companion object {
    /** Converts any [Throwable] into a [BiometricException] with the closest matching code. */
    fun from(throwable: Throwable): BiometricException {
      return when (throwable) {
        is BiometricException -> throwable
        is KeyPermanentlyInvalidatedException -> BiometricException(
          BiometricErrorCode.INVALIDATED,
          "The key protecting this secret was invalidated because biometric enrollment changed.",
          throwable,
        )
        is AEADBadTagException -> BiometricException(
          BiometricErrorCode.INVALIDATED,
          "The stored secret could not be authenticated and was discarded.",
          throwable,
        )
        else -> BiometricException(
          BiometricErrorCode.UNKNOWN,
          throwable.message ?: throwable.javaClass.simpleName,
          throwable,
        )
      }
    }
  }
}
