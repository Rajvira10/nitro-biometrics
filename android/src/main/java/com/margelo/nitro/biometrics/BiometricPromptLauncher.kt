package com.margelo.nitro.biometrics

import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import com.margelo.nitro.renderer.AndroidHost
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/**
 * Suspend adapter over `BiometricPrompt`'s callback API.
 *
 * The prompt is created and shown on the main thread, as androidx.biometric requires.
 * The coroutine resumes exactly once: with the authentication result on success, or
 * with a typed [BiometricException] on error. Coroutine cancellation dismisses the prompt.
 */
internal object BiometricPromptLauncher {
  suspend fun authenticate(
    request: BiometricPromptRequest,
    cryptoObject: BiometricPrompt.CryptoObject?,
  ): BiometricPrompt.AuthenticationResult {
    return withContext(Dispatchers.Main.immediate) {
      val activity = foregroundActivity()
      suspendCancellableCoroutine { continuation ->
        val callback = object : BiometricPrompt.AuthenticationCallback() {
          override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
            if (continuation.isActive) {
              continuation.resume(result)
            }
          }

          override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
            if (continuation.isActive) {
              val code = BiometricErrors.fromPromptError(errorCode, request.negativeButtonIsFallback)
              continuation.resumeWithException(BiometricException(code, errString.toString()))
            }
          }

          override fun onAuthenticationFailed() {
            // A single unrecognized attempt. The system prompt stays open for a retry
            // and reports lockout or cancellation through onAuthenticationError.
          }
        }
        val executor = ContextCompat.getMainExecutor(activity)
        val prompt = BiometricPrompt(activity, executor, callback)
        continuation.invokeOnCancellation {
          prompt.cancelAuthentication()
        }
        if (cryptoObject == null) {
          prompt.authenticate(request.promptInfo)
        } else {
          prompt.authenticate(request.promptInfo, cryptoObject)
        }
      }
    }
  }

  private fun foregroundActivity(): FragmentActivity {
    val activity = try {
      AndroidHost.activity
    } catch (error: Throwable) {
      throw BiometricException(BiometricErrorCode.NOTAVAILABLE, "No foreground activity is attached.", error)
    }
    if (activity.isFinishing || activity.isDestroyed) {
      throw BiometricException(BiometricErrorCode.NOTAVAILABLE, "The foreground activity is finishing.")
    }
    return activity
  }
}
