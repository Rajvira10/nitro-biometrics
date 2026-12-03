import type { AuthenticateInput } from './types/AuthenticateInput'
import type { AuthenticateOptions } from './types/AuthenticateOptions'
import type { GetSecretInput } from './types/GetSecretInput'
import type { GetSecretOptions } from './types/GetSecretOptions'
import type { SecretOptions } from './types/SecretOptions'
import type { SetSecretInput } from './types/SetSecretInput'

/** Longest accepted secret key, in characters. */
export const MAX_SECRET_KEY_LENGTH = 256

/** Defaults applied to every prompt the `biometrics` helper shows. */
export const DEFAULT_AUTHENTICATE_OPTIONS: Readonly<AuthenticateOptions> = Object.freeze({
  title: 'Authenticate',
  subtitle: '',
  description: '',
  cancelLabel: 'Cancel',
  fallbackLabel: '',
  allowDeviceCredential: false,
  strength: 'strong',
})

/** Fills every omitted prompt field from `defaults` ({@linkcode DEFAULT_AUTHENTICATE_OPTIONS} unless given). */
export function normalizeAuthenticateOptions(
  input: AuthenticateInput = {},
  defaults: Readonly<AuthenticateOptions> = DEFAULT_AUTHENTICATE_OPTIONS,
): AuthenticateOptions {
  const title = input.title?.trim()
  return {
    title: title === undefined || title === '' ? defaults.title : title,
    subtitle: input.subtitle ?? defaults.subtitle,
    description: input.description ?? defaults.description,
    cancelLabel: input.cancelLabel ?? defaults.cancelLabel,
    fallbackLabel: input.fallbackLabel ?? defaults.fallbackLabel,
    allowDeviceCredential: input.allowDeviceCredential ?? defaults.allowDeviceCredential,
    strength: input.strength === undefined || input.strength === 'none' ? defaults.strength : input.strength,
  }
}

/** Resolves write options. Biometric writes default their prompt title to "Protect secret". */
export function normalizeSecretOptions(input: SetSecretInput = {}): SecretOptions {
  const requireBiometrics = input.requireBiometrics ?? false
  const prompt = normalizeAuthenticateOptions(input.prompt, { ...DEFAULT_AUTHENTICATE_OPTIONS, title: 'Protect secret' })
  // Biometric-bound keys need a Class 3 biometric; a device credential cannot unlock them.
  if (requireBiometrics) {
    prompt.strength = 'strong'
    prompt.allowDeviceCredential = false
  }
  return { requireBiometrics, prompt }
}

/** Resolves read options. Biometric reads default their prompt title to "Unlock secret". */
export function normalizeGetSecretOptions(input: GetSecretInput = {}): GetSecretOptions {
  const prompt = normalizeAuthenticateOptions(input.prompt, { ...DEFAULT_AUTHENTICATE_OPTIONS, title: 'Unlock secret' })
  prompt.strength = 'strong'
  prompt.allowDeviceCredential = false
  return { prompt }
}

/**
 * Validates a secret key before it reaches native storage.
 *
 * @throws {TypeError} when the key is not a non-empty string of at most {@linkcode MAX_SECRET_KEY_LENGTH} characters.
 */
export function assertValidSecretKey(key: unknown): asserts key is string {
  if (typeof key !== 'string' || key.length === 0) {
    throw new TypeError('A secret key must be a non-empty string.')
  }
  if (key.length > MAX_SECRET_KEY_LENGTH) {
    throw new TypeError(`A secret key must be at most ${MAX_SECRET_KEY_LENGTH} characters.`)
  }
}
