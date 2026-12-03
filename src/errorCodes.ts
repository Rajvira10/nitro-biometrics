import type { BiometricErrorCode } from './types/BiometricErrorCode'

/** Every {@linkcode BiometricErrorCode}, in declaration order. */
export const BIOMETRIC_ERROR_CODES: readonly BiometricErrorCode[] = Object.freeze([
  'cancelled',
  'userFallback',
  'lockout',
  'lockoutPermanent',
  'notEnrolled',
  'notAvailable',
  'noHardware',
  'failed',
  'invalidated',
  'unknown',
])

/** Narrows an unknown value to a {@linkcode BiometricErrorCode}. */
export function isBiometricErrorCode(value: unknown): value is BiometricErrorCode {
  return typeof value === 'string' && (BIOMETRIC_ERROR_CODES as readonly string[]).includes(value)
}

/**
 * Whether a failure was the user (or system) dismissing the prompt, which apps
 * usually ignore silently instead of showing an error.
 */
export function isCancellation(code: BiometricErrorCode | undefined): boolean {
  return code === 'cancelled' || code === 'userFallback'
}
