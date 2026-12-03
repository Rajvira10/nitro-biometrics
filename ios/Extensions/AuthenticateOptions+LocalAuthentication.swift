import LocalAuthentication

extension AuthenticateOptions {
  /// The policy to evaluate: biometrics only, or biometrics with passcode fallback.
  var policy: LAPolicy {
    return allowDeviceCredential ? .deviceOwnerAuthentication : .deviceOwnerAuthenticationWithBiometrics
  }

  /// The non-empty reason shown under Face ID / Touch ID.
  var localizedReason: String {
    return title.isEmpty ? "Authenticate to continue" : title
  }

  /// Creates an `LAContext` labelled with these options.
  ///
  /// An empty `fallbackLabel` hides the fallback button; an empty `cancelLabel`
  /// keeps the system's default cancel title.
  func makeContext() -> LAContext {
    let context = LAContext()
    context.localizedFallbackTitle = fallbackLabel
    if !cancelLabel.isEmpty {
      context.localizedCancelTitle = cancelLabel
    }
    return context
  }
}
