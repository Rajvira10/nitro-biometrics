import Foundation
import LocalAuthentication
import Security

/// Secret storage on the Keychain (`kSecClassGenericPassword`).
///
/// - Unprotected secrets use `kSecAttrAccessibleWhenUnlockedThisDeviceOnly`: encrypted
///   by the Secure Enclave–backed Keychain, never synced to iCloud or restored to another device.
/// - Biometric secrets add a `SecAccessControl` with `.biometryCurrentSet` and
///   `kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly`. The Keychain releases them only
///   after Face ID / Touch ID / Optic ID succeeds, and permanently refuses them once the
///   enrolled biometrics change or the passcode is removed.
///
/// Reads first probe the item with a non-interactive `LAContext`. Biometric items are then
/// unlocked with `LAContext.evaluateAccessControl`, and the authenticated context is handed
/// to `SecItemCopyMatching` through `kSecUseAuthenticationContext`, so the user sees exactly
/// one prompt and failures surface as typed `LAError` codes.
final class KeychainVault: Sendable {
  static let defaultService = "com.margelo.nitro.biometrics"

  private let service: String

  init(service: String = KeychainVault.defaultService) {
    self.service = service
  }

  /// Stores `value` under `key`, replacing any previous secret.
  func store(key: String, value: String, requireBiometrics: Bool) throws {
    var attributes = baseQuery(key: key)
    if requireBiometrics {
      try BiometricAvailability.requireBiometrics()
      attributes[kSecAttrAccessControl as String] = try Self.biometricAccessControl()
    } else {
      attributes[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
    }
    attributes[kSecValueData as String] = Data(value.utf8)

    let deleteStatus = SecItemDelete(baseQuery(key: key) as CFDictionary)
    guard deleteStatus == errSecSuccess || deleteStatus == errSecItemNotFound else {
      throw BiometricFailure(status: deleteStatus)
    }
    let addStatus = SecItemAdd(attributes as CFDictionary, nil)
    guard addStatus == errSecSuccess else {
      throw BiometricFailure(status: addStatus)
    }
  }

  /// Returns the secret stored under `key`, or `nil` when none exists.
  /// Biometric secrets show the system prompt described by `prompt`.
  func load(key: String, prompt: AuthenticateOptions) async throws -> String? {
    let probe = LAContext()
    probe.interactionNotAllowed = true
    let (probeStatus, probeData) = copyData(key: key, context: probe)
    switch probeStatus {
    case errSecSuccess:
      return try Self.decode(probeData)
    case errSecItemNotFound:
      return nil
    case errSecInteractionNotAllowed:
      break
    default:
      throw BiometricFailure(status: probeStatus)
    }

    // The item is protected by biometrics: authenticate once, then read with that context.
    let context = prompt.makeContext()
    let accessControl = try Self.biometricAccessControl()
    do {
      _ = try await context.evaluateAccessControl(accessControl, operation: .useItem, localizedReason: prompt.localizedReason)
    } catch {
      throw BiometricFailure(error)
    }
    let (status, data) = copyData(key: key, context: context)
    switch status {
    case errSecSuccess:
      return try Self.decode(data)
    case errSecItemNotFound, errSecAuthFailed:
      // The item is bound to a biometric set that no longer exists. It can never be read again.
      _ = SecItemDelete(baseQuery(key: key) as CFDictionary)
      throw BiometricFailure(
        code: .invalidated,
        message: "Biometric enrollment changed, so this secret was invalidated."
      )
    default:
      throw BiometricFailure(status: status)
    }
  }

  /// Whether a secret is stored under `key`. Never prompts.
  func contains(key: String) throws -> Bool {
    let probe = LAContext()
    probe.interactionNotAllowed = true
    var query = baseQuery(key: key)
    query[kSecMatchLimit as String] = kSecMatchLimitOne
    query[kSecUseAuthenticationContext as String] = probe
    let status = SecItemCopyMatching(query as CFDictionary, nil)
    switch status {
    case errSecSuccess, errSecInteractionNotAllowed:
      return true
    case errSecItemNotFound:
      return false
    default:
      throw BiometricFailure(status: status)
    }
  }

  /// Removes the secret under `key`. Returns `true` when one existed.
  func delete(key: String) throws -> Bool {
    let status = SecItemDelete(baseQuery(key: key) as CFDictionary)
    switch status {
    case errSecSuccess:
      return true
    case errSecItemNotFound:
      return false
    default:
      throw BiometricFailure(status: status)
    }
  }

  /// Removes every secret stored by this vault.
  func clear() throws {
    var query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
    ]
    #if os(macOS)
    query[kSecUseDataProtectionKeychain as String] = true
    #endif
    let status = SecItemDelete(query as CFDictionary)
    guard status == errSecSuccess || status == errSecItemNotFound else {
      throw BiometricFailure(status: status)
    }
  }

  private func baseQuery(key: String) -> [String: Any] {
    var query: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: service,
      kSecAttrAccount as String: key,
    ]
    #if os(macOS)
    // Use the iOS-style data protection keychain so access control behaves identically.
    query[kSecUseDataProtectionKeychain as String] = true
    #endif
    return query
  }

  private func copyData(key: String, context: LAContext) -> (OSStatus, Data?) {
    var query = baseQuery(key: key)
    query[kSecReturnData as String] = true
    query[kSecMatchLimit as String] = kSecMatchLimitOne
    query[kSecUseAuthenticationContext as String] = context
    var result: CFTypeRef?
    let status = SecItemCopyMatching(query as CFDictionary, &result)
    return (status, result as? Data)
  }

  private static func decode(_ data: Data?) throws -> String {
    guard let data, let value = String(data: data, encoding: .utf8) else {
      throw BiometricFailure(code: .unknown, message: "The stored secret is not valid UTF-8.")
    }
    return value
  }

  private static func biometricAccessControl() throws -> SecAccessControl {
    var error: Unmanaged<CFError>?
    let accessControl = SecAccessControlCreateWithFlags(
      nil,
      kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly,
      .biometryCurrentSet,
      &error
    )
    guard let accessControl else {
      let message = error.map { $0.takeRetainedValue().localizedDescription } ?? "Could not create the access control."
      throw BiometricFailure(code: .unknown, message: message)
    }
    return accessControl
  }
}
