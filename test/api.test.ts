import { describe, expect, test } from 'bun:test'
import {
  BIOMETRIC_ERROR_CODES,
  BiometricsError,
  DEFAULT_AUTHENTICATE_OPTIONS,
  MAX_SECRET_KEY_LENGTH,
  assertValidSecretKey,
  biometrics,
  createBiometrics,
  getSecret,
  hasSecret,
  isBiometricAvailable,
  isBiometricErrorCode,
  isCancellation,
  normalizeAuthenticateOptions,
  normalizeGetSecretOptions,
  normalizeSecretOptions,
  setSecret,
  type AuthenticateOptions,
  type BiometricErrorCode,
  type BiometricsNative,
  type BiometryType,
  type GetSecretResult,
} from '../src'
import { AVAILABLE_FACE_ID, FakeBiometricsNative, RegisteredFakeBiometrics, nitroTestRegistry } from './fakes'

// Compile-time exhaustiveness: adding a code to the union without listing it here fails `tsc`.
const ERROR_CODE_TABLE: Record<BiometricErrorCode, true> = {
  cancelled: true,
  userFallback: true,
  lockout: true,
  lockoutPermanent: true,
  notEnrolled: true,
  notAvailable: true,
  noHardware: true,
  failed: true,
  invalidated: true,
  unknown: true,
}
const BIOMETRY_TABLE: Record<BiometryType, string> = {
  none: 'None',
  touchId: 'Touch ID',
  faceId: 'Face ID',
  opticId: 'Optic ID',
  fingerprint: 'Fingerprint',
  face: 'Face',
  iris: 'Iris',
}

function rejecting(message: string): BiometricsNative {
  const fail = () => Promise.reject(new Error(message))
  return {
    getAvailability: fail,
    authenticate: fail,
    setSecret: fail,
    getSecret: fail,
    deleteSecret: fail,
    hasSecret: fail,
    clearSecrets: fail,
  }
}

describe('error codes', () => {
  test('BIOMETRIC_ERROR_CODES lists every code exactly once', () => {
    expect<string[]>([...BIOMETRIC_ERROR_CODES].sort()).toEqual(Object.keys(ERROR_CODE_TABLE).sort())
    expect(new Set(BIOMETRIC_ERROR_CODES).size).toBe(BIOMETRIC_ERROR_CODES.length)
    expect(Object.isFrozen(BIOMETRIC_ERROR_CODES)).toBe(true)
  })

  test('isBiometricErrorCode narrows only known codes', () => {
    for (const code of BIOMETRIC_ERROR_CODES) expect(isBiometricErrorCode(code)).toBe(true)
    expect(isBiometricErrorCode('LOCKOUT')).toBe(false)
    expect(isBiometricErrorCode('')).toBe(false)
    expect(isBiometricErrorCode(7)).toBe(false)
    expect(isBiometricErrorCode(undefined)).toBe(false)
  })

  test('isCancellation treats cancel and fallback as user intent', () => {
    expect(isCancellation('cancelled')).toBe(true)
    expect(isCancellation('userFallback')).toBe(true)
    expect(isCancellation('lockout')).toBe(false)
    expect(isCancellation(undefined)).toBe(false)
  })

  test('every biometry type has a display label', () => {
    expect(Object.keys(BIOMETRY_TABLE)).toHaveLength(7)
  })
})

describe('BiometricsError.from', () => {
  test('keeps the code of native "[code] message" failures', () => {
    const error = BiometricsError.from(new Error('[lockout] Too many attempts. Try again later.'))
    expect(error).toBeInstanceOf(BiometricsError)
    expect(error.code).toBe('lockout')
    expect(error.message).toBe('Too many attempts. Try again later.')
    expect(error.name).toBe('BiometricsError')
  })

  test('maps unknown codes and raw platform strings to "unknown"', () => {
    expect(BiometricsError.from(new Error('[bogus] nope')).code).toBe('unknown')
    const raw = BiometricsError.from(new Error('android.security.KeyStoreException: -25'))
    expect(raw.code).toBe('unknown')
    expect(raw.message).toBe('android.security.KeyStoreException: -25')
  })

  test('handles strings, non-errors and passthrough', () => {
    expect(BiometricsError.from('[failed] Not recognized').code).toBe('failed')
    expect(BiometricsError.from({ weird: true }).message).toBe('Unknown native error.')
    const existing = new BiometricsError('invalidated', 'gone')
    expect(BiometricsError.from(existing)).toBe(existing)
  })
})

describe('option normalization', () => {
  test('fills every prompt default', () => {
    expect(normalizeAuthenticateOptions()).toEqual({ ...DEFAULT_AUTHENTICATE_OPTIONS })
    expect(Object.isFrozen(DEFAULT_AUTHENTICATE_OPTIONS)).toBe(true)
  })

  test('keeps caller overrides and trims the title', () => {
    const resolved = normalizeAuthenticateOptions({
      title: '  Sign in  ',
      subtitle: 'Acme',
      cancelLabel: 'Not now',
      fallbackLabel: 'Use password',
      allowDeviceCredential: true,
      strength: 'weak',
    })
    expect(resolved).toEqual({
      title: 'Sign in',
      subtitle: 'Acme',
      description: '',
      cancelLabel: 'Not now',
      fallbackLabel: 'Use password',
      allowDeviceCredential: true,
      strength: 'weak',
    } satisfies AuthenticateOptions)
  })

  test('blank titles and "none" strength fall back to defaults', () => {
    const resolved = normalizeAuthenticateOptions({ title: '   ', strength: 'none' })
    expect(resolved.title).toBe(DEFAULT_AUTHENTICATE_OPTIONS.title)
    expect(resolved.strength).toBe('strong')
  })

  test('secrets are unprotected by default', () => {
    const resolved = normalizeSecretOptions()
    expect(resolved.requireBiometrics).toBe(false)
    expect(resolved.prompt.title).toBe('Protect secret')
  })

  test('biometric secrets force a Class 3 prompt without device credential', () => {
    const resolved = normalizeSecretOptions({
      requireBiometrics: true,
      prompt: { strength: 'weak', allowDeviceCredential: true, title: undefined },
    })
    expect(resolved.prompt.strength).toBe('strong')
    expect(resolved.prompt.allowDeviceCredential).toBe(false)
    expect(resolved.prompt.title).toBe('Protect secret')
  })

  test('reads default to an "Unlock secret" Class 3 prompt', () => {
    const resolved = normalizeGetSecretOptions({ prompt: { description: 'Show your API token', allowDeviceCredential: true } })
    expect(resolved.prompt).toMatchObject({
      title: 'Unlock secret',
      description: 'Show your API token',
      strength: 'strong',
      allowDeviceCredential: false,
    })
  })

  test('secret keys are validated before reaching native code', () => {
    expect(() => assertValidSecretKey('session.token')).not.toThrow()
    expect(() => assertValidSecretKey('')).toThrow(TypeError)
    expect(() => assertValidSecretKey(42)).toThrow(TypeError)
    expect(() => assertValidSecretKey('k'.repeat(MAX_SECRET_KEY_LENGTH))).not.toThrow()
    expect(() => assertValidSecretKey('k'.repeat(MAX_SECRET_KEY_LENGTH + 1))).toThrow(TypeError)
  })
})

describe('createBiometrics', () => {
  test('creates the native object lazily, once', async () => {
    let created = 0
    const native = new FakeBiometricsNative()
    const client = createBiometrics(() => {
      created += 1
      return native
    })
    expect(created).toBe(0)
    await client.getAvailability()
    await client.hasSecret('a')
    expect(created).toBe(1)
  })

  test('sends fully resolved options to native code', async () => {
    const native = new FakeBiometricsNative()
    const client = createBiometrics(native)
    await client.authenticate({ title: 'Approve payment', fallbackLabel: 'Use PIN' })
    expect(native.calls[0]).toEqual({
      method: 'authenticate',
      args: [{ ...DEFAULT_AUTHENTICATE_OPTIONS, title: 'Approve payment', fallbackLabel: 'Use PIN' }],
    })
  })

  test('passes typed native failures through unchanged', async () => {
    const native = new FakeBiometricsNative()
    native.nextPrompt = { success: false, error: 'lockoutPermanent', message: 'Use your PIN to unlock biometrics.' }
    const result = await createBiometrics(native).authenticate()
    expect(result).toEqual({ success: false, error: 'lockoutPermanent', message: 'Use your PIN to unlock biometrics.' })
  })

  test('result methods never reject, even when native code throws', async () => {
    const client = createBiometrics(rejecting('[notEnrolled] No fingerprints enrolled.'))
    expect(await client.authenticate()).toEqual({
      success: false,
      error: 'notEnrolled',
      message: 'No fingerprints enrolled.',
    })
    expect((await client.setSecret('k', 'v')).error).toBe('notEnrolled')
    expect((await client.getSecret('k')).error).toBe('notEnrolled')
    const availability = await client.getAvailability()
    expect(availability).toMatchObject({ isAvailable: false, biometryType: 'none', strength: 'none', error: 'notEnrolled' })
    expect(await client.isBiometricAvailable()).toBe(false)
  })

  test('result methods survive a missing native module', async () => {
    const client = createBiometrics(() => {
      throw new Error('Nitro module NitroBiometrics is not linked.')
    })
    const result = await client.authenticate()
    expect(result.success).toBe(false)
    expect(result.error).toBe('unknown')
    expect(result.message).toContain('not linked')
  })

  test('boolean methods reject with a typed BiometricsError', async () => {
    const client = createBiometrics(rejecting('[unknown] Keychain error -34018.'))
    const error = await client.deleteSecret('k').catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(BiometricsError)
    expect((error as BiometricsError).code).toBe('unknown')
    await expect(client.hasSecret('k')).rejects.toBeInstanceOf(BiometricsError)
    await expect(client.clearSecrets()).rejects.toBeInstanceOf(BiometricsError)
  })

  test('invalid input is rejected without calling native code', async () => {
    const native = new FakeBiometricsNative()
    const client = createBiometrics(native)
    await expect(client.setSecret('', 'v')).rejects.toBeInstanceOf(TypeError)
    await expect(client.setSecret('k', 123 as unknown as string)).rejects.toBeInstanceOf(TypeError)
    await expect(client.getSecret('')).rejects.toBeInstanceOf(TypeError)
    await expect(client.deleteSecret('')).rejects.toBeInstanceOf(TypeError)
    expect(native.calls).toHaveLength(0)
  })

  test('stores, reads and clears secrets end to end', async () => {
    const native = new FakeBiometricsNative()
    const client = createBiometrics(native)

    expect(await client.getSecret('token')).toEqual({ success: true } satisfies GetSecretResult)
    expect(await client.setSecret('token', 's3cr3t', { requireBiometrics: true })).toEqual({ success: true })
    expect(await client.hasSecret('token')).toBe(true)
    expect(await client.getSecret('token')).toEqual({ success: true, value: 's3cr3t' })

    native.nextPrompt = { success: false, error: 'cancelled', message: 'User cancelled.' }
    const cancelled = await client.getSecret('token')
    expect(cancelled.success).toBe(false)
    expect(isCancellation(cancelled.error)).toBe(true)
    expect(cancelled.value).toBeUndefined()

    expect(await client.deleteSecret('token')).toBe(true)
    expect(await client.deleteSecret('token')).toBe(false)
    await client.setSecret('a', '1')
    await client.clearSecrets()
    expect(await client.hasSecret('a')).toBe(false)

    const write = native.calls.find((call) => call.method === 'setSecret')
    expect(write?.args[2]).toMatchObject({ requireBiometrics: true, prompt: { strength: 'strong', allowDeviceCredential: false } })
  })
})

describe('default biometrics singleton', () => {
  test('resolves the generated Nitro class "biometrics.Biometrics" on first use', async () => {
    const { requested } = nitroTestRegistry()
    expect(RegisteredFakeBiometrics.instances).toHaveLength(0)

    expect(await isBiometricAvailable()).toBe(true)
    expect(requested).toContain('biometrics.Biometrics')
    expect(RegisteredFakeBiometrics.instances).toHaveLength(1)

    expect((await setSecret('pin', '1234')).success).toBe(true)
    expect(await hasSecret('pin')).toBe(true)
    expect((await getSecret('pin')).value).toBe('1234')
    expect(await biometrics.getAvailability()).toEqual(AVAILABLE_FACE_ID)
    expect(RegisteredFakeBiometrics.instances).toHaveLength(1)
  })
})
