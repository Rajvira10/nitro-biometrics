package com.margelo.nitro.biometrics

import android.app.KeyguardManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricManager.Authenticators

/** Preflight checks for biometric hardware, enrollment and device credentials. */
internal object BiometricAvailability {
  /** Builds the public [AvailabilityResult] for this device. */
  fun resolve(context: Context): AvailabilityResult {
    val manager = BiometricManager.from(context)
    val strongStatus = manager.canAuthenticate(Authenticators.BIOMETRIC_STRONG)
    val weakStatus = manager.canAuthenticate(Authenticators.BIOMETRIC_WEAK)
    val strength = when {
      strongStatus == BiometricManager.BIOMETRIC_SUCCESS -> BiometricStrength.STRONG
      weakStatus == BiometricManager.BIOMETRIC_SUCCESS -> BiometricStrength.WEAK
      else -> BiometricStrength.NONE
    }
    val sensors = sensorTypes(context)
    val isAvailable = strength != BiometricStrength.NONE
    val error = if (isAvailable) null else BiometricErrors.fromAvailabilityStatus(weakStatus) ?: BiometricErrorCode.UNKNOWN
    return AvailabilityResult(
      isAvailable = isAvailable,
      biometryType = sensors.firstOrNull() ?: BiometryType.NONE,
      availableBiometryTypes = sensors.toTypedArray(),
      strength = strength,
      isDeviceCredentialAvailable = isDeviceSecure(context),
      error = error,
    )
  }

  /** Throws a typed [BiometricException] unless [authenticators] can be used right now. */
  fun require(context: Context, authenticators: Int) {
    val status = BiometricManager.from(context).canAuthenticate(authenticators)
    val code = BiometricErrors.fromAvailabilityStatus(status) ?: return
    throw BiometricException(code, BiometricErrors.describe(code))
  }

  private fun isDeviceSecure(context: Context): Boolean {
    val keyguard = context.getSystemService(KeyguardManager::class.java) ?: return false
    return keyguard.isDeviceSecure
  }

  private fun sensorTypes(context: Context): List<BiometryType> {
    val packageManager = context.packageManager
    val sensors = mutableListOf<BiometryType>()
    if (packageManager.hasSystemFeature(PackageManager.FEATURE_FINGERPRINT)) {
      sensors.add(BiometryType.FINGERPRINT)
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      if (packageManager.hasSystemFeature(PackageManager.FEATURE_FACE)) {
        sensors.add(BiometryType.FACE)
      }
      if (packageManager.hasSystemFeature(PackageManager.FEATURE_IRIS)) {
        sensors.add(BiometryType.IRIS)
      }
    }
    return sensors
  }
}
