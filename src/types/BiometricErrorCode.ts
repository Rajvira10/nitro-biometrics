import type { AuthenticateResult } from './AuthenticateResult'

/**
 * A platform-independent reason why a biometric operation did not succeed.
 *
 * Native `LAError.Code`, `BiometricPrompt.ERROR_*`, `BiometricManager.BIOMETRIC_ERROR_*`,
 * Keychain `OSStatus` and Keystore exceptions are all mapped onto this set,
 * so JavaScript never has to parse platform strings.
 *
 * - `cancelled`: the user, the app or the system dismissed the prompt.
 * - `userFallback`: the user tapped the fallback button (e.g. "Use password").
 * - `lockout`: too many failed attempts; biometrics are temporarily disabled.
 * - `lockoutPermanent`: biometrics are disabled until the user unlocks with their device credential.
 * - `notEnrolled`: no biometrics (or no device passcode) are enrolled.
 * - `notAvailable`: the sensor exists but cannot be used right now (permission, hardware busy, security update required).
 * - `noHardware`: the device has no biometric sensor.
 * - `failed`: the biometric was not recognized, or the platform could not process it.
 * - `invalidated`: the key protecting a secret was permanently invalidated (biometrics changed); the secret was removed.
 * - `unknown`: any other failure. The accompanying `message` describes it.
 *
 * @see {@linkcode AuthenticateResult.error}
 */
export type BiometricErrorCode =
  | 'cancelled'
  | 'userFallback'
  | 'lockout'
  | 'lockoutPermanent'
  | 'notEnrolled'
  | 'notAvailable'
  | 'noHardware'
  | 'failed'
  | 'invalidated'
  | 'unknown'
