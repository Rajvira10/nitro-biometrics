import Foundation
import LocalAuthentication
import Security

/// A biometric or Keychain failure that carries a typed ``BiometricErrorCode``.
///
/// Every `LAError`, Keychain `OSStatus` and unexpected error is converted into this
/// type before it reaches JavaScript, so callers receive a stable code and a
/// human-readable message instead of a raw platform string.
struct BiometricFailure: Error, LocalizedError, CustomStringConvertible {
  let code: BiometricErrorCode
  let message: String

  var description: String { "[\(code.stringValue)] \(message)" }
  var errorDescription: String? { description }

  init(code: BiometricErrorCode, message: String) {
    self.code = code
    self.message = message
  }

  /// Wraps any error, mapping `LAError` codes and passing ``BiometricFailure`` through.
  init(_ error: any Error) {
    if let failure = error as? BiometricFailure {
      self.code = failure.code
      self.message = failure.message
    } else {
      self.code = BiometricErrorCode(authenticationError: error)
      self.message = error.localizedDescription
    }
  }

  /// Wraps a Keychain `OSStatus`.
  init(status: OSStatus) {
    let platformMessage = SecCopyErrorMessageString(status, nil) as String?
    self.init(
      code: BiometricErrorCode(keychainStatus: status),
      message: platformMessage ?? "Keychain error \(status)."
    )
  }
}
