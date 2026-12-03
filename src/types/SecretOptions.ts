import type { AuthenticateOptions } from './AuthenticateOptions'

/**
 * Configures how a secret is protected when it is written.
 *
 * @see {@linkcode AuthenticateOptions}
 */
export interface SecretOptions {
  /**
   * Bind the secret to the currently enrolled biometrics.
   *
   * - iOS: Keychain item with `SecAccessControl(.biometryCurrentSet)`.
   * - Android: AES-256-GCM AndroidKeyStore key with `setUserAuthenticationRequired(true)`
   *   and `setInvalidatedByBiometricEnrollment(true)`, unlocked through a `BiometricPrompt.CryptoObject`.
   *   Android prompts on write as well as on read, because the key cannot encrypt without authentication.
   */
  requireBiometrics: boolean
  /** The prompt shown when writing needs authentication (Android with `requireBiometrics`). */
  prompt: AuthenticateOptions
}
