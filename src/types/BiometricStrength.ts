import type { AuthenticateOptions } from './AuthenticateOptions'

/**
 * The security class of a biometric authenticator.
 *
 * - `strong`: Android Class 3 (`BIOMETRIC_STRONG`), Face ID, Touch ID and Optic ID.
 *   Required for keys unlocked with a `CryptoObject`.
 * - `weak`: Android Class 2 (`BIOMETRIC_WEAK`), e.g. many camera-based face unlocks.
 * - `none`: no biometric authenticator is usable.
 *
 * @see {@linkcode AuthenticateOptions.strength}
 */
export type BiometricStrength = 'none' | 'weak' | 'strong'
