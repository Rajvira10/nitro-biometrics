import type {
  AuthenticateOptions,
  AuthenticateResult,
  AvailabilityResult,
  BiometricsNative,
  GetSecretOptions,
  GetSecretResult,
  SecretOptions,
  SetSecretResult,
} from '../src'

export interface NitroTestRegistry {
  registry: Map<string, unknown>
  requested: string[]
}

export function nitroTestRegistry(): NitroTestRegistry {
  return (globalThis as unknown as { __nitroTestRegistry: NitroTestRegistry }).__nitroTestRegistry
}

export const AVAILABLE_FACE_ID: AvailabilityResult = {
  isAvailable: true,
  biometryType: 'faceId',
  availableBiometryTypes: ['faceId'],
  strength: 'strong',
  isDeviceCredentialAvailable: true,
}

interface StoredSecret {
  value: string
  requireBiometrics: boolean
}

/**
 * An in-memory native double that mimics the platform contract:
 * biometric-bound secrets need a successful prompt to be written or read.
 */
export class FakeBiometricsNative implements BiometricsNative {
  readonly calls: { method: string; args: unknown[] }[] = []
  readonly secrets = new Map<string, StoredSecret>()
  availability: AvailabilityResult = AVAILABLE_FACE_ID
  nextPrompt: AuthenticateResult = { success: true }

  async getAvailability(): Promise<AvailabilityResult> {
    this.calls.push({ method: 'getAvailability', args: [] })
    return this.availability
  }

  async authenticate(options: AuthenticateOptions): Promise<AuthenticateResult> {
    this.calls.push({ method: 'authenticate', args: [options] })
    return this.nextPrompt
  }

  async setSecret(key: string, value: string, options: SecretOptions): Promise<SetSecretResult> {
    this.calls.push({ method: 'setSecret', args: [key, value, options] })
    if (options.requireBiometrics && !this.nextPrompt.success) {
      return { success: false, error: this.nextPrompt.error, message: this.nextPrompt.message }
    }
    this.secrets.set(key, { value, requireBiometrics: options.requireBiometrics })
    return { success: true }
  }

  async getSecret(key: string, options: GetSecretOptions): Promise<GetSecretResult> {
    this.calls.push({ method: 'getSecret', args: [key, options] })
    const stored = this.secrets.get(key)
    if (stored === undefined) {
      return { success: true }
    }
    if (stored.requireBiometrics && !this.nextPrompt.success) {
      return { success: false, error: this.nextPrompt.error, message: this.nextPrompt.message }
    }
    return { success: true, value: stored.value }
  }

  async deleteSecret(key: string): Promise<boolean> {
    this.calls.push({ method: 'deleteSecret', args: [key] })
    return this.secrets.delete(key)
  }

  async hasSecret(key: string): Promise<boolean> {
    this.calls.push({ method: 'hasSecret', args: [key] })
    return this.secrets.has(key)
  }

  async clearSecrets(): Promise<void> {
    this.calls.push({ method: 'clearSecrets', args: [] })
    this.secrets.clear()
  }
}

/** Registered as `biometrics.Biometrics`, so `new Biometrics()` from `#nitro/Biometrics` creates it. */
export class RegisteredFakeBiometrics extends FakeBiometricsNative {
  static readonly instances: RegisteredFakeBiometrics[] = []

  constructor() {
    super()
    RegisteredFakeBiometrics.instances.push(this)
  }
}
