import type { BiometricErrorCode } from './BiometricErrorCode'
import type { BiometricStrength } from './BiometricStrength'
import type { BiometryType } from './BiometryType'

/**
 * Describes which biometric sensors a device has and whether they can be used right now.
 *
 * @see {@linkcode BiometryType}
 */
export interface AvailabilityResult {
  /** `true` when at least one biometric is enrolled and usable right now. */
  isAvailable: boolean
  /** The primary biometric sensor, or `none`. */
  biometryType: BiometryType
  /** Every biometric sensor the device reports. Android devices can expose several. */
  availableBiometryTypes: BiometryType[]
  /** The strongest usable authenticator class, or `none`. */
  strength: BiometricStrength
  /** `true` when a device passcode, PIN or pattern is set. */
  isDeviceCredentialAvailable: boolean
  /** Why biometrics are unavailable. Absent when {@linkcode AvailabilityResult.isAvailable} is `true`. */
  error?: BiometricErrorCode
}
