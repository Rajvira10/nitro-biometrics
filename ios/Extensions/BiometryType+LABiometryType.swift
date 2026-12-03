import LocalAuthentication

extension BiometryType {
  /// Maps `LABiometryType` onto a ``BiometryType``.
  init(_ biometryType: LABiometryType) {
    switch biometryType {
    case .touchID:
      self = .touchid
    case .faceID:
      self = .faceid
    case .none:
      self = .none
    default:
      if #available(iOS 17.0, macOS 14.0, *), biometryType == .opticID {
        self = .opticid
      } else {
        self = .none
      }
    }
  }
}
