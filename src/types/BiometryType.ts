import type { AvailabilityResult } from './AvailabilityResult'

/**
 * The kind of biometric sensor a device exposes.
 *
 * - iOS / macOS: `touchId`, `faceId`, `opticId` (from `LABiometryType`).
 * - Android: `fingerprint`, `face`, `iris` (from `PackageManager` system features).
 * - `none` when the device has no usable biometric sensor.
 *
 * @see {@linkcode AvailabilityResult.biometryType}
 */
export type BiometryType = 'none' | 'touchId' | 'faceId' | 'opticId' | 'fingerprint' | 'face' | 'iris'
