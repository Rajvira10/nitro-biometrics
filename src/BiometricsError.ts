import { isBiometricErrorCode } from './errorCodes'
import type { BiometricErrorCode } from './types/BiometricErrorCode'

const NATIVE_FAILURE_PATTERN = /^\[([A-Za-z]+)\]\s*([\s\S]*)$/

/**
 * A typed error thrown by the `biometrics` helper for unexpected native failures.
 * Expected outcomes (cancel, lockout…) are returned as results, not thrown.
 */
export class BiometricsError extends Error {
  /** The typed reason for the failure. */
  readonly code: BiometricErrorCode

  constructor(code: BiometricErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'BiometricsError'
    this.code = code
  }

  /**
   * Converts anything thrown across the native boundary into a {@linkcode BiometricsError}.
   * Native failures formatted as `[code] message` keep their code; everything else is `unknown`.
   */
  static from(error: unknown): BiometricsError {
    if (error instanceof BiometricsError) {
      return error
    }
    const raw = error instanceof Error ? error.message : typeof error === 'string' ? error : 'Unknown native error.'
    const match = NATIVE_FAILURE_PATTERN.exec(raw)
    const code = match?.[1]
    const detail = match?.[2]
    if (code !== undefined && detail !== undefined && isBiometricErrorCode(code)) {
      return new BiometricsError(code, detail, { cause: error })
    }
    return new BiometricsError('unknown', raw, { cause: error })
  }
}
