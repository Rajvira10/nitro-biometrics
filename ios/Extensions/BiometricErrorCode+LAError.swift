import Foundation
import LocalAuthentication

extension BiometricErrorCode {
  /// Maps an error thrown by `LAContext` onto a ``BiometricErrorCode``.
  init(authenticationError error: any Error) {
    guard let laError = error as? LAError else {
      self = .unknown
      return
    }
    switch laError.code {
    case .userCancel, .systemCancel, .appCancel:
      self = .cancelled
    case .userFallback:
      self = .userfallback
    case .biometryLockout:
      self = .lockout
    case .biometryNotEnrolled, .passcodeNotSet:
      self = .notenrolled
    case .biometryNotAvailable, .invalidContext, .notInteractive:
      self = .notavailable
    case .authenticationFailed:
      self = .failed
    default:
      self = .unknown
    }
  }
}
