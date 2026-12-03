import type { AuthenticateInput } from './AuthenticateInput'
import type { SecretOptions } from './SecretOptions'

/**
 * Write options accepted by the `biometrics` helper.
 *
 * @see {@linkcode SecretOptions}
 */
export interface SetSecretInput {
  /** Bind the secret to the currently enrolled biometrics. Defaults to `false`. */
  requireBiometrics?: boolean
  /** The prompt shown when writing needs authentication (Android with `requireBiometrics`). */
  prompt?: AuthenticateInput
}
