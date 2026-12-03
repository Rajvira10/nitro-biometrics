# nitro-biometrics

[![CI](https://github.com/Rajvira10/nitro-biometrics/actions/workflows/ci.yml/badge.svg)](https://github.com/Rajvira10/nitro-biometrics/actions/workflows/ci.yml)
[![NitroUI](https://img.shields.io/badge/NitroUI-0.3.0-111?logo=react)](https://github.com/margelo/nitro-ui)
[![Nitro](https://img.shields.io/badge/nitro--core-1.0.0--alpha.137-111)](https://nitro.margelo.com)
![Platforms](https://img.shields.io/badge/platforms-iOS%2016%2B%20%7C%20Android%208%2B-3DDC97)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

Face ID, Touch ID, Optic ID and Android `BiometricPrompt` for **NitroUI**, plus **hardware-backed secret storage** where the biometric check is enforced by secure hardware — not by a boolean in JavaScript.

```ts
import { biometrics } from 'nitro-biometrics'

await biometrics.setSecret('session.token', token, { requireBiometrics: true })

const { success, value, error } = await biometrics.getSecret('session.token')
if (error === 'invalidated') showSignIn() // biometrics changed, secret was wiped
```

## Features

- **Sensor detection** – Face ID, Touch ID, Optic ID, fingerprint, face and iris, Class 2 / Class 3 strength, device-credential availability.
- **Native prompts** – `LAContext` on iOS, `androidx.biometric.BiometricPrompt` on Android, with passcode/PIN fallback when you allow it.
- **Typed errors, never raw strings** – every platform error becomes one of ten codes: `cancelled`, `userFallback`, `lockout`, `lockoutPermanent`, `notEnrolled`, `notAvailable`, `noHardware`, `failed`, `invalidated`, `unknown`.
- **Cryptographically bound secrets**
  - **Android:** `AndroidKeyStore` AES-256-GCM. Biometric secrets use a per-secret key with `setUserAuthenticationRequired(true)` + `setInvalidatedByBiometricEnrollment(true)`, unlocked through a `BiometricPrompt.CryptoObject`. StrongBox when available.
  - **iOS:** Keychain items with `kSecAttrAccessibleWhenUnlockedThisDeviceOnly`, or `SecAccessControl(.biometryCurrentSet)` for biometric secrets, read with a pre-authenticated `LAContext`.
- **Nitro Modules** – generated C++/Swift/Kotlin bindings (checked in), zero-config autolinking through `nitro-ui prepare`.
- **Never-reject results** – `authenticate`, `setSecret`, `getSecret` and `getAvailability` always resolve with a typed result.

## Installation

```sh
bun add nitro-biometrics
bun run nitro-ui prepare   # runs automatically on postinstall in NitroUI apps
```

Requirements: NitroUI 0.3.0 (`nitro-core@1.0.0-alpha.nightly.137.gd4793c40b8b8`), iOS 16+, Android 8.0+ (API 26).

### iOS – `Info.plist`

Face ID refuses to run without a usage description. Add it to your app target in `ios/`:

```xml
<key>NSFaceIDUsageDescription</key>
<string>Unlock your account and saved secrets with Face ID.</string>
```

Touch ID and Optic ID need no extra keys. The Swift package links `LocalAuthentication` and `Security` for you.

### Android – `AndroidManifest.xml`

`androidx.biometric` merges `USE_BIOMETRIC` into your manifest. Declaring it yourself is harmless and documents intent:

```xml
<uses-permission android:name="android.permission.USE_BIOMETRIC" />
```

Keystore keys are never backed up, so exclude the encrypted vault from Auto Backup too. Otherwise a restored device gets ciphertext without keys (which this library reports as `invalidated`):

```xml
<!-- res/xml/data_extraction_rules.xml (API 31+) -->
<data-extraction-rules>
  <cloud-backup>
    <exclude domain="sharedpref" path="com.margelo.nitro.biometrics.vault.xml" />
  </cloud-backup>
  <device-transfer>
    <exclude domain="sharedpref" path="com.margelo.nitro.biometrics.vault.xml" />
  </device-transfer>
</data-extraction-rules>
```

Reference it from `<application android:dataExtractionRules="@xml/data_extraction_rules">` (and `android:fullBackupContent` with the same `<exclude>` for API ≤ 30).

## Quick start

```tsx
import { biometrics, isCancellation } from 'nitro-biometrics'

// 1. What does this device have?
const availability = await biometrics.getAvailability()
// { isAvailable: true, biometryType: 'faceId', strength: 'strong', availableBiometryTypes: ['faceId'], isDeviceCredentialAvailable: true }

// 2. Sign in
const result = await biometrics.authenticate({
  title: 'Sign in to Acme',
  fallbackLabel: 'Use password',
})
if (result.success) {
  signIn()
} else if (result.error === 'userFallback') {
  showPasswordForm()
} else if (!isCancellation(result.error)) {
  toast(result.message)
}

// 3. Store a secret only biometrics can unlock
await biometrics.setSecret('refresh-token', token, {
  requireBiometrics: true,
  prompt: { title: 'Protect your session' }, // Android asks on write, too
})

// 4. Read it back
const secret = await biometrics.getSecret('refresh-token', { prompt: { title: 'Unlock your session' } })
if (secret.success && secret.value !== undefined) refresh(secret.value)
```

A complete NitroUI screen (availability card, Face ID / fingerprint login, biometric-locked secret save/read/delete) lives in [`example/BiometricDemoScreen.tsx`](./example/BiometricDemoScreen.tsx).

## API

### `biometrics` / `createBiometrics(native?)`

`biometrics` is a lazily created singleton; importing the package has no side effects. `createBiometrics()` returns an independent client, optionally around your own native object or a test double.

| Method | Returns | Notes |
| --- | --- | --- |
| `getAvailability()` | `Promise<AvailabilityResult>` | Never rejects. |
| `isBiometricAvailable()` | `Promise<boolean>` | `availability.isAvailable`. |
| `authenticate(options?)` | `Promise<AuthenticateResult>` | Never rejects. |
| `setSecret(key, value, options?)` | `Promise<SetSecretResult>` | Replaces any previous secret. On Android a cancelled prompt keeps the old one. |
| `getSecret(key, options?)` | `Promise<GetSecretResult>` | `success: true` without `value` = nothing stored. |
| `deleteSecret(key)` | `Promise<boolean>` | `true` if a secret existed. |
| `hasSecret(key)` | `Promise<boolean>` | Never prompts. |
| `clearSecrets()` | `Promise<void>` | Removes every secret and Keystore key this library created. |

The same functions are exported standalone: `isBiometricAvailable()`, `authenticate()`, `setSecret()`, `getSecret()`, `deleteSecret()`, `hasSecret()`, `clearSecrets()`.

Keys must be non-empty strings of at most 256 characters; invalid input throws a `TypeError` before reaching native code. `deleteSecret`, `hasSecret` and `clearSecrets` reject only with a typed `BiometricsError`.

### Options

```ts
interface AuthenticateOptions {      // every field optional in the helper
  title: string                      // Android title · iOS localizedReason   (default "Authenticate")
  subtitle: string                   // Android only                          (default "")
  description: string                // Android only                          (default "")
  cancelLabel: string                // cancel button                         (default "Cancel")
  fallbackLabel: string              // "Use password" → error 'userFallback' (default "", hidden)
  allowDeviceCredential: boolean     // passcode / PIN / pattern fallback     (default false)
  strength: 'weak' | 'strong'        // Android Class 2 / Class 3             (default 'strong')
}

interface SetSecretInput { requireBiometrics?: boolean; prompt?: Partial<AuthenticateOptions> }
interface GetSecretInput { prompt?: Partial<AuthenticateOptions> }
```

Biometric secret prompts are always Class 3 with no device-credential fallback, because a passcode cannot unlock a biometric-bound key.

### Results

```ts
interface AvailabilityResult {
  isAvailable: boolean
  biometryType: BiometryType              // 'none' | 'touchId' | 'faceId' | 'opticId' | 'fingerprint' | 'face' | 'iris'
  availableBiometryTypes: BiometryType[]  // Android devices can report several sensors
  strength: 'none' | 'weak' | 'strong'
  isDeviceCredentialAvailable: boolean
  error?: BiometricErrorCode
}

interface AuthenticateResult { success: boolean; error?: BiometricErrorCode; message?: string }
interface SetSecretResult    { success: boolean; error?: BiometricErrorCode; message?: string }
interface GetSecretResult    { success: boolean; value?: string; error?: BiometricErrorCode; message?: string }
```

### Error codes

| Code | iOS (`LAError` / `OSStatus`) | Android (`BiometricPrompt` / Keystore) |
| --- | --- | --- |
| `cancelled` | `userCancel`, `systemCancel`, `appCancel`, `errSecUserCanceled` | `ERROR_USER_CANCELED`, `ERROR_CANCELED`, negative button |
| `userFallback` | `userFallback` | negative button when `fallbackLabel` is set |
| `lockout` | `biometryLockout` | `ERROR_LOCKOUT` |
| `lockoutPermanent` | – | `ERROR_LOCKOUT_PERMANENT` |
| `notEnrolled` | `biometryNotEnrolled`, `passcodeNotSet` | `ERROR_NO_BIOMETRICS`, `ERROR_NO_DEVICE_CREDENTIAL`, `BIOMETRIC_ERROR_NONE_ENROLLED` |
| `notAvailable` | `biometryNotAvailable`, `invalidContext`, `notInteractive` | `ERROR_HW_UNAVAILABLE`, `ERROR_SECURITY_UPDATE_REQUIRED`, unsupported |
| `noHardware` | no biometry type | `ERROR_HW_NOT_PRESENT`, `BIOMETRIC_ERROR_NO_HARDWARE` |
| `failed` | `authenticationFailed`, `errSecAuthFailed` | `ERROR_UNABLE_TO_PROCESS`, `ERROR_TIMEOUT` |
| `invalidated` | `.biometryCurrentSet` item no longer readable | `KeyPermanentlyInvalidatedException`, missing key, GCM tag mismatch |
| `unknown` | anything else (`message` explains) | anything else (`message` explains) |

Helpers: `BIOMETRIC_ERROR_CODES`, `isBiometricErrorCode(value)`, `isCancellation(code)`, `BiometricsError.from(error)`.

## Security architecture

### Android: Keystore + `CryptoObject`

```
setSecret(requireBiometrics)                      getSecret
──────────────────────────                        ─────────
KeyGenerator(AndroidKeyStore)                     KeyStore.getKey(alias)
  AES-256 · GCM · NoPadding                         └─ missing → 'invalidated'
  setUserAuthenticationRequired(true)             Cipher.init(DECRYPT, key, GCM(iv))
  setInvalidatedByBiometricEnrollment(true)         └─ KeyPermanentlyInvalidatedException → wipe → 'invalidated'
  API 30+: setUserAuthenticationParameters(0, BIOMETRIC_STRONG)
  API 26–29: setUserAuthenticationValidityDurationSeconds(-1)
Cipher.init(ENCRYPT, key)                         BiometricPrompt.authenticate(info, CryptoObject(cipher))
BiometricPrompt.authenticate(info, CryptoObject(cipher))
cipher.doFinal(plaintext)  ← only works after     cipher.doFinal(ciphertext) ← only works after
                             the TEE saw a Class 3 match                     the TEE saw a Class 3 match
SharedPreferences: v1|b|alias|base64(iv ‖ ciphertext ‖ tag)
```

The `Cipher` is unusable until the Trusted Execution Environment (or StrongBox) confirms a Class 3 biometric for *that specific operation*. A rooted device that patches `onAuthenticationSucceeded` still cannot decrypt, because the key itself refuses. Unprotected secrets use one app-wide AES-256-GCM key that never leaves secure hardware.

Each biometric secret gets its own key alias, generated fresh on every write; the previous key is deleted only after the new ciphertext is committed, so a cancelled prompt never destroys an existing secret.

### iOS: Keychain + `SecAccessControl`

```
setSecret(requireBiometrics)
  SecAccessControlCreateWithFlags(kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly, .biometryCurrentSet)
  SecItemAdd(kSecClassGenericPassword, service, account = key, kSecAttrAccessControl)

getSecret
  1. SecItemCopyMatching with LAContext(interactionNotAllowed = true)
       errSecInteractionNotAllowed → item is biometric-protected
  2. LAContext.evaluateAccessControl(access, .useItem, reason)   ← the one Face ID prompt
  3. SecItemCopyMatching + kSecUseAuthenticationContext = that context
       errSecAuthFailed / not found → enrollment changed → wipe → 'invalidated'
```

The Secure Enclave releases the item's key only after a biometric match from the *currently enrolled* set. Adding a fingerprint or re-enrolling Face ID permanently invalidates the item. Unprotected secrets use `kSecAttrAccessibleWhenUnlockedThisDeviceOnly`: encrypted at rest, never synced to iCloud, never restored to another device.

### What this does not protect against

- A compromised, unlocked device where an attacker controls your app's process *after* a legitimate prompt.
- Secrets you also keep in JavaScript memory or logs after reading them.
- `authenticate()` on its own is a UX gate. For anything security-relevant, store a server credential with `requireBiometrics: true` and let the hardware gate it.

## Project layout

```
src/Biometrics.nitro.ts        Nitro HybridObject spec
src/types/*.ts                 Nitro structs and string unions
src/createBiometrics.ts        ergonomic client (defaults, validation, error mapping)
android/…/HybridBiometrics.kt  Kotlin HybridObject (coroutines, BiometricPrompt)
android/…/BiometricKeystore.kt AndroidKeyStore AES-256-GCM vault
ios/HybridBiometrics.swift     Swift HybridObject (LocalAuthentication)
ios/KeychainVault.swift        Keychain + SecAccessControl vault
nitrogen/generated/            Nitrogen output (C++, Swift, Kotlin, JS)
```

## Development

```sh
bun install
bun run codegen     # nitrogen . --out nitrogen/generated
bun run typecheck   # tsc --noEmit (src, tests and the example screen)
bun test            # Bun unit tests with an in-memory NitroModulesProxy
```

## License

[MIT](./LICENSE)
