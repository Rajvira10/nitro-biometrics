import type { Biometrics } from '../Biometrics.nitro'

/**
 * The native surface the `biometrics` helper drives. Satisfied by the
 * {@linkcode Biometrics} HybridObject, and by test doubles.
 */
export type BiometricsNative = Pick<
  Biometrics,
  'getAvailability' | 'authenticate' | 'setSecret' | 'getSecret' | 'deleteSecret' | 'hasSecret' | 'clearSecrets'
>
