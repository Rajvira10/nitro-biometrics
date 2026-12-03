import type { BiometricErrorCode } from './BiometricErrorCode'

/**
 * The outcome of writing a secret.
 *
 * @see {@linkcode BiometricErrorCode}
 */
export interface SetSecretResult {
  /** `true` when the secret was encrypted and persisted. */
  success: boolean
  /** Why the write failed. Absent on success. */
  error?: BiometricErrorCode
  /** A human-readable, platform-localized explanation. Absent on success. */
  message?: string
}
