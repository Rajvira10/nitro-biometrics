import type { BiometricStrength } from './BiometricStrength'

/**
 * Configures the native biometric prompt.
 *
 * All fields are concrete on the native side; the TypeScript wrapper fills
 * defaults for anything the caller omits.
 *
 * @see {@linkcode BiometricStrength}
 */
export interface AuthenticateOptions {
  /** Prompt title on Android, and the `localizedReason` shown under Face ID / Touch ID on iOS. */
  title: string
  /** Android prompt subtitle. Ignored on iOS. Empty hides it. */
  subtitle: string
  /** Android prompt description. Ignored on iOS. Empty hides it. */
  description: string
  /** Label of the cancel button. Empty uses the platform default. */
  cancelLabel: string
  /**
   * Label of the fallback button (e.g. "Use password"). Tapping it resolves with
   * the `userFallback` error. On iOS, empty hides it. On Android it replaces the
   * cancel button when no device credential is allowed.
   */
  fallbackLabel: string
  /** Allow the device passcode / PIN / pattern instead of a biometric. */
  allowDeviceCredential: boolean
  /** Minimum biometric class to accept. Android only; iOS biometrics are always `strong`. */
  strength: BiometricStrength
}
