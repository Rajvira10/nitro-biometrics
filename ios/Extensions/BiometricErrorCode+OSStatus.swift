import Foundation
import Security

extension BiometricErrorCode {
  /// Maps a Keychain `OSStatus` onto a ``BiometricErrorCode``.
  init(keychainStatus status: OSStatus) {
    switch status {
    case errSecUserCanceled:
      self = .cancelled
    case errSecAuthFailed:
      self = .failed
    case errSecInteractionNotAllowed, errSecNotAvailable:
      self = .notavailable
    default:
      self = .unknown
    }
  }
}
