import Foundation
import LocalAuthentication
internal import NitroModules

/// iOS / macOS implementation of the `Biometrics` HybridObject.
///
/// Keychain work runs on a private serial queue; prompts use LocalAuthentication's
/// async APIs. Every expected failure resolves as a typed result; nothing rejects
/// with a raw platform string.
final class HybridBiometrics: HybridBiometricsSpec {
  private let queue = DispatchQueue(label: "com.margelo.nitro.biometrics", qos: .userInitiated)
  private let vault = KeychainVault()

  func getAvailability() throws -> any Promise<AvailabilityResult> {
    return .parallel(queue) {
      return BiometricAvailability.resolve()
    }
  }

  func authenticate(options: AuthenticateOptions) throws -> any Promise<AuthenticateResult> {
    return .async {
      let context = options.makeContext()
      do {
        _ = try await context.evaluatePolicy(options.policy, localizedReason: options.localizedReason)
        return AuthenticateResult(success: true, error: nil, message: nil)
      } catch {
        let failure = BiometricFailure(error)
        return AuthenticateResult(success: false, error: failure.code, message: failure.message)
      }
    }
  }

  func setSecret(key: String, value: String, options: SecretOptions) throws -> any Promise<SetSecretResult> {
    let vault = self.vault
    return .parallel(queue) {
      do {
        try vault.store(key: key, value: value, requireBiometrics: options.requireBiometrics)
        return SetSecretResult(success: true, error: nil, message: nil)
      } catch {
        let failure = BiometricFailure(error)
        return SetSecretResult(success: false, error: failure.code, message: failure.message)
      }
    }
  }

  func getSecret(key: String, options: GetSecretOptions) throws -> any Promise<GetSecretResult> {
    let vault = self.vault
    return .async {
      do {
        let value = try await vault.load(key: key, prompt: options.prompt)
        return GetSecretResult(success: true, value: value, error: nil, message: nil)
      } catch {
        let failure = BiometricFailure(error)
        return GetSecretResult(success: false, value: nil, error: failure.code, message: failure.message)
      }
    }
  }

  func deleteSecret(key: String) throws -> any Promise<Bool> {
    let vault = self.vault
    return .parallel(queue) {
      return try vault.delete(key: key)
    }
  }

  func hasSecret(key: String) throws -> any Promise<Bool> {
    let vault = self.vault
    return .parallel(queue) {
      return try vault.contains(key: key)
    }
  }

  func clearSecrets() throws -> any Promise<Void> {
    let vault = self.vault
    return .parallel(queue) {
      try vault.clear()
    }
  }
}
