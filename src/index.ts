export { Biometrics } from './Biometrics.nitro'
export { biometrics, isBiometricAvailable, authenticate, setSecret, getSecret, deleteSecret, hasSecret, clearSecrets } from './biometrics'
export { createBiometrics } from './createBiometrics'
export { BiometricsError } from './BiometricsError'
export { BIOMETRIC_ERROR_CODES, isBiometricErrorCode, isCancellation } from './errorCodes'
export {
  DEFAULT_AUTHENTICATE_OPTIONS,
  MAX_SECRET_KEY_LENGTH,
  normalizeAuthenticateOptions,
  normalizeSecretOptions,
  normalizeGetSecretOptions,
  assertValidSecretKey,
} from './options'
export type { BiometryType } from './types/BiometryType'
export type { BiometricStrength } from './types/BiometricStrength'
export type { BiometricErrorCode } from './types/BiometricErrorCode'
export type { AvailabilityResult } from './types/AvailabilityResult'
export type { AuthenticateOptions } from './types/AuthenticateOptions'
export type { AuthenticateResult } from './types/AuthenticateResult'
export type { SecretOptions } from './types/SecretOptions'
export type { GetSecretOptions } from './types/GetSecretOptions'
export type { GetSecretResult } from './types/GetSecretResult'
export type { SetSecretResult } from './types/SetSecretResult'
export type { AuthenticateInput } from './types/AuthenticateInput'
export type { SetSecretInput } from './types/SetSecretInput'
export type { GetSecretInput } from './types/GetSecretInput'
export type { BiometricsClient } from './types/BiometricsClient'
export type { BiometricsNative } from './types/BiometricsNative'
