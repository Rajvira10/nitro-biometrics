import type { AuthenticateOptions } from './AuthenticateOptions'

/**
 * Configures how a secret is read.
 *
 * @see {@linkcode AuthenticateOptions}
 */
export interface GetSecretOptions {
  /** The prompt shown when the secret is biometric-bound. Ignored for unprotected secrets. */
  prompt: AuthenticateOptions
}
