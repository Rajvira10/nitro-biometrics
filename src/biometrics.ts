import { createBiometrics } from './createBiometrics'
import type { AuthenticateInput } from './types/AuthenticateInput'
import type { AuthenticateResult } from './types/AuthenticateResult'
import type { BiometricsClient } from './types/BiometricsClient'
import type { GetSecretInput } from './types/GetSecretInput'
import type { GetSecretResult } from './types/GetSecretResult'
import type { SetSecretInput } from './types/SetSecretInput'
import type { SetSecretResult } from './types/SetSecretResult'

/** The shared {@linkcode BiometricsClient}. Its native object is created on first use. */
export const biometrics: BiometricsClient = createBiometrics()

/** `true` when a biometric is enrolled and usable right now. */
export function isBiometricAvailable(): Promise<boolean> {
  return biometrics.isBiometricAvailable()
}

/** Shows the native biometric prompt. See {@linkcode BiometricsClient.authenticate}. */
export function authenticate(options?: AuthenticateInput): Promise<AuthenticateResult> {
  return biometrics.authenticate(options)
}

/** Encrypts and stores a secret. See {@linkcode BiometricsClient.setSecret}. */
export function setSecret(key: string, value: string, options?: SetSecretInput): Promise<SetSecretResult> {
  return biometrics.setSecret(key, value, options)
}

/** Decrypts a secret. See {@linkcode BiometricsClient.getSecret}. */
export function getSecret(key: string, options?: GetSecretInput): Promise<GetSecretResult> {
  return biometrics.getSecret(key, options)
}

/** Removes a secret. See {@linkcode BiometricsClient.deleteSecret}. */
export function deleteSecret(key: string): Promise<boolean> {
  return biometrics.deleteSecret(key)
}

/** Checks whether a secret exists without prompting. See {@linkcode BiometricsClient.hasSecret}. */
export function hasSecret(key: string): Promise<boolean> {
  return biometrics.hasSecret(key)
}

/** Removes every stored secret. See {@linkcode BiometricsClient.clearSecrets}. */
export function clearSecrets(): Promise<void> {
  return biometrics.clearSecrets()
}
