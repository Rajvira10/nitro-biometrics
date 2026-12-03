import { Android, iOS, type HybridObject } from 'nitro-core'
import type { AuthenticateOptions } from './types/AuthenticateOptions'
import type { AuthenticateResult } from './types/AuthenticateResult'
import type { AvailabilityResult } from './types/AvailabilityResult'
import type { GetSecretOptions } from './types/GetSecretOptions'
import type { GetSecretResult } from './types/GetSecretResult'
import type { SecretOptions } from './types/SecretOptions'
import type { SetSecretResult } from './types/SetSecretResult'

export * from '#nitro/Biometrics'

/**
 * Native biometric authentication and hardware-backed secret storage.
 *
 * - iOS / macOS: `LocalAuthentication` (`LAContext`) and the Keychain (`Security.framework`).
 * - Android: `androidx.biometric.BiometricPrompt` and `AndroidKeyStore` AES-256-GCM.
 *
 * Every method resolves with a typed result. Expected failures (cancellation,
 * lockout, missing enrollment, invalidated keys…) are reported through
 * {@linkcode AuthenticateResult.error}-style codes instead of rejections.
 *
 * Prefer the `biometrics` helper exported from the package root, which fills
 * option defaults and validates keys before crossing into native code.
 */
@iOS({ language: 'swift', implementation: { className: 'HybridBiometrics' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridBiometrics' } })
export declare class Biometrics extends HybridObject {
  public constructor()

  /** Reports the device's biometric sensors and whether they can be used right now. */
  getAvailability(): Promise<AvailabilityResult>

  /** Shows the native biometric prompt. */
  authenticate(options: AuthenticateOptions): Promise<AuthenticateResult>

  /** Encrypts and stores `value` under `key`, replacing any previous secret. */
  setSecret(key: string, value: string, options: SecretOptions): Promise<SetSecretResult>

  /** Decrypts the secret stored under `key`, prompting when it is biometric-bound. */
  getSecret(key: string, options: GetSecretOptions): Promise<GetSecretResult>

  /** Removes the secret stored under `key`. Resolves `true` when one existed. */
  deleteSecret(key: string): Promise<boolean>

  /** Checks whether a secret is stored under `key` without prompting. */
  hasSecret(key: string): Promise<boolean>

  /** Removes every secret this library stored, including their Keystore keys. */
  clearSecrets(): Promise<void>
}
