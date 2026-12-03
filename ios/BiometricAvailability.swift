import Foundation
import LocalAuthentication

/// Preflight checks for biometric hardware, enrollment and the device passcode.
enum BiometricAvailability {
  /// Builds the public ``AvailabilityResult`` for this device.
  static func resolve() -> AvailabilityResult {
    let context = LAContext()
    var biometricError: NSError?
    let canUseBiometrics = context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &biometricError)
    // `biometryType` is only meaningful after `canEvaluatePolicy` has run.
    let biometryType = BiometryType(context.biometryType)
    let canUsePasscode = LAContext().canEvaluatePolicy(.deviceOwnerAuthentication, error: nil)

    var error: BiometricErrorCode?
    if !canUseBiometrics {
      let mapped = biometricError.map { BiometricErrorCode(authenticationError: $0) } ?? .unknown
      // LocalAuthentication reports missing hardware as `biometryNotAvailable` with no biometry type.
      error = (mapped == .notavailable && biometryType == .none) ? .nohardware : mapped
    }
    return AvailabilityResult(
      isAvailable: canUseBiometrics,
      biometryType: biometryType,
      availableBiometryTypes: biometryType == .none ? [] : [biometryType],
      strength: canUseBiometrics ? .strong : .none,
      isDeviceCredentialAvailable: canUsePasscode,
      error: error
    )
  }

  /// Throws a typed ``BiometricFailure`` unless biometrics can be used right now.
  static func requireBiometrics() throws {
    let context = LAContext()
    var error: NSError?
    guard context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error) else {
      if let error {
        throw BiometricFailure(error)
      }
      throw BiometricFailure(code: .notavailable, message: "Biometric authentication is not available.")
    }
  }
}
