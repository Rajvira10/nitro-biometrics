import type { BiometricErrorCode } from './BiometricErrorCode'

/**
 * The outcome of a biometric prompt.
 *
 * @see {@linkcode BiometricErrorCode}
 */
export interface AuthenticateResult {
  /** `true` when the user authenticated. */
  success: boolean
  /** Why authentication did not succeed. Absent on success. */
  error?: BiometricErrorCode
  /** A human-readable, platform-localized explanation. Absent on success. */
  message?: string
}
