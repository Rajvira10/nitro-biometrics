import type { AuthenticateOptions } from './AuthenticateOptions'

/**
 * Prompt options accepted by the `biometrics` helper. Every field is optional;
 * omitted fields fall back to {@linkcode AuthenticateOptions} defaults.
 *
 * @see {@linkcode AuthenticateOptions}
 */
export type AuthenticateInput = Partial<AuthenticateOptions>
