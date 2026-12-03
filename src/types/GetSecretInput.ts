import type { AuthenticateInput } from './AuthenticateInput'
import type { GetSecretOptions } from './GetSecretOptions'

/**
 * Read options accepted by the `biometrics` helper.
 *
 * @see {@linkcode GetSecretOptions}
 */
export interface GetSecretInput {
  /** The prompt shown when the secret is biometric-bound. */
  prompt?: AuthenticateInput
}
