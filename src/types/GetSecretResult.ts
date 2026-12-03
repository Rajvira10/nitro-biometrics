import type { BiometricErrorCode } from './BiometricErrorCode'

/**
 * The outcome of reading a secret.
 *
 * `success: true` with no `value` means no secret is stored under the key.
 *
 * @see {@linkcode BiometricErrorCode}
 */
export interface GetSecretResult {
  /** `true` when the read completed, whether or not a secret existed. */
  success: boolean
  /** The decrypted secret. Absent when nothing is stored or the read failed. */
  value?: string
  /** Why the read failed. Absent on success. */
  error?: BiometricErrorCode
  /** A human-readable, platform-localized explanation. Absent on success. */
  message?: string
}
