import type { AuthenticateInput } from './AuthenticateInput'
import type { AuthenticateResult } from './AuthenticateResult'
import type { AvailabilityResult } from './AvailabilityResult'
import type { GetSecretInput } from './GetSecretInput'
import type { GetSecretResult } from './GetSecretResult'
import type { SetSecretInput } from './SetSecretInput'
import type { SetSecretResult } from './SetSecretResult'

/**
 * The ergonomic biometrics API returned by `createBiometrics()` and exported as `biometrics`.
 *
 * Result-returning methods never reject: expected and unexpected failures both
 * resolve with `success: false` and a typed `error` code. Boolean/void methods
 * reject only with a `BiometricsError`.
 *
 * @see {@linkcode AuthenticateResult}
 */
export interface BiometricsClient {
  /** Reports the device's biometric sensors and whether they can be used right now. */
  getAvailability(): Promise<AvailabilityResult>
  /** `true` when a biometric is enrolled and usable right now. */
  isBiometricAvailable(): Promise<boolean>
  /** Shows the native biometric prompt. */
  authenticate(options?: AuthenticateInput): Promise<AuthenticateResult>
  /** Encrypts and stores `value` under `key`, replacing any previous secret. */
  setSecret(key: string, value: string, options?: SetSecretInput): Promise<SetSecretResult>
  /** Decrypts the secret under `key`. `success: true` with no `value` means nothing is stored. */
  getSecret(key: string, options?: GetSecretInput): Promise<GetSecretResult>
  /** Removes the secret under `key`. Resolves `true` when one existed. */
  deleteSecret(key: string): Promise<boolean>
  /** Checks whether a secret is stored under `key` without prompting. */
  hasSecret(key: string): Promise<boolean>
  /** Removes every secret stored by this library. */
  clearSecrets(): Promise<void>
}
