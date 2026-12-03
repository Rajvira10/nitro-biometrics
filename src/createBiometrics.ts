import { Biometrics } from './Biometrics.nitro'
import { BiometricsError } from './BiometricsError'
import { assertValidSecretKey, normalizeAuthenticateOptions, normalizeGetSecretOptions, normalizeSecretOptions } from './options'
import type { AuthenticateInput } from './types/AuthenticateInput'
import type { AuthenticateResult } from './types/AuthenticateResult'
import type { AvailabilityResult } from './types/AvailabilityResult'
import type { BiometricsClient } from './types/BiometricsClient'
import type { BiometricsNative } from './types/BiometricsNative'
import type { GetSecretInput } from './types/GetSecretInput'
import type { GetSecretResult } from './types/GetSecretResult'
import type { SetSecretInput } from './types/SetSecretInput'
import type { SetSecretResult } from './types/SetSecretResult'

/**
 * Creates a {@linkcode BiometricsClient}.
 *
 * The native {@linkcode Biometrics} HybridObject is created lazily on first use, so
 * importing this package has no side effects. Pass a native object (or a factory) to
 * share an instance or to substitute a test double.
 */
export function createBiometrics(native?: BiometricsNative | (() => BiometricsNative)): BiometricsClient {
  let instance: BiometricsNative | undefined = typeof native === 'object' ? native : undefined
  const resolveNative = (): BiometricsNative => {
    if (instance === undefined) {
      instance = typeof native === 'function' ? native() : new Biometrics()
    }
    return instance
  }

  const getAvailability = async (): Promise<AvailabilityResult> => {
    try {
      return await resolveNative().getAvailability()
    } catch (error) {
      const failure = BiometricsError.from(error)
      return {
        isAvailable: false,
        biometryType: 'none',
        availableBiometryTypes: [],
        strength: 'none',
        isDeviceCredentialAvailable: false,
        error: failure.code,
      }
    }
  }

  return {
    getAvailability,

    async isBiometricAvailable(): Promise<boolean> {
      const availability = await getAvailability()
      return availability.isAvailable
    },

    async authenticate(options?: AuthenticateInput): Promise<AuthenticateResult> {
      const resolved = normalizeAuthenticateOptions(options)
      try {
        return await resolveNative().authenticate(resolved)
      } catch (error) {
        const failure = BiometricsError.from(error)
        return { success: false, error: failure.code, message: failure.message }
      }
    },

    async setSecret(key: string, value: string, options?: SetSecretInput): Promise<SetSecretResult> {
      assertValidSecretKey(key)
      if (typeof value !== 'string') {
        throw new TypeError('A secret value must be a string.')
      }
      const resolved = normalizeSecretOptions(options)
      try {
        return await resolveNative().setSecret(key, value, resolved)
      } catch (error) {
        const failure = BiometricsError.from(error)
        return { success: false, error: failure.code, message: failure.message }
      }
    },

    async getSecret(key: string, options?: GetSecretInput): Promise<GetSecretResult> {
      assertValidSecretKey(key)
      const resolved = normalizeGetSecretOptions(options)
      try {
        return await resolveNative().getSecret(key, resolved)
      } catch (error) {
        const failure = BiometricsError.from(error)
        return { success: false, error: failure.code, message: failure.message }
      }
    },

    async deleteSecret(key: string): Promise<boolean> {
      assertValidSecretKey(key)
      try {
        return await resolveNative().deleteSecret(key)
      } catch (error) {
        throw BiometricsError.from(error)
      }
    },

    async hasSecret(key: string): Promise<boolean> {
      assertValidSecretKey(key)
      try {
        return await resolveNative().hasSecret(key)
      } catch (error) {
        throw BiometricsError.from(error)
      }
    },

    async clearSecrets(): Promise<void> {
      try {
        await resolveNative().clearSecrets()
      } catch (error) {
        throw BiometricsError.from(error)
      }
    },
  }
}
