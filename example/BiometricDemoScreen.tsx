import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ScrollView,
  ScrollViewContent,
  TapGestureRecognizer,
  Text,
  TextInput,
  View,
  useSafeAreaInsets,
  type ColorValue,
} from 'nitro-ui-renderer'
import {
  biometrics,
  isCancellation,
  type AvailabilityResult,
  type BiometricErrorCode,
  type BiometryType,
} from 'nitro-biometrics'

const SECRET_KEY = 'demo.apiToken'

const BIOMETRY_LABEL: Record<BiometryType, string> = {
  none: 'Biometrics',
  touchId: 'Touch ID',
  faceId: 'Face ID',
  opticId: 'Optic ID',
  fingerprint: 'Fingerprint',
  face: 'Face Unlock',
  iris: 'Iris',
}

const ERROR_HINT: Record<BiometricErrorCode, string> = {
  cancelled: 'Cancelled.',
  userFallback: 'Fallback chosen. Show your password form here.',
  lockout: 'Too many attempts. Try again in a moment.',
  lockoutPermanent: 'Biometrics are locked. Unlock the device with your passcode first.',
  notEnrolled: 'Enroll a fingerprint or face in system settings.',
  notAvailable: 'Biometrics are unavailable right now.',
  noHardware: 'This device has no biometric sensor.',
  failed: 'Not recognized. Try again.',
  invalidated: 'Biometrics changed, so the saved secret was erased. Save it again.',
  unknown: 'Something went wrong.',
}

const colors = {
  background: '#0B0D12',
  card: '#151922',
  border: '#232937',
  text: '#F4F6FB',
  muted: '#8B93A7',
  accent: '#4F8CFF',
  success: '#3DDC97',
  danger: '#FF6B6B',
}

/**
 * A NitroUI 0.3.0 screen that exercises every nitro-biometrics workflow:
 * sensor detection, a Face ID / fingerprint sign-in prompt, and a
 * biometric-locked secret that is saved and read back through the Keychain / Keystore.
 */
export function BiometricDemoScreen() {
  const insets = useSafeAreaInsets()
  const [availability, setAvailability] = useState<AvailabilityResult | undefined>(undefined)
  const [hasSavedSecret, setHasSavedSecret] = useState(false)
  const [secretDraft, setSecretDraft] = useState('sk_live_demo_123')
  const [revealed, setRevealed] = useState<string | undefined>(undefined)
  const [status, setStatus] = useState<{ tone: 'ok' | 'error'; text: string } | undefined>(undefined)

  const refresh = useCallback(async () => {
    setAvailability(await biometrics.getAvailability())
    setHasSavedSecret(await biometrics.hasSecret(SECRET_KEY))
  }, [])

  useEffect(() => {
    refresh().catch(() => setStatus({ tone: 'error', text: 'Could not read biometric status.' }))
  }, [refresh])

  const sensor = BIOMETRY_LABEL[availability?.biometryType ?? 'none']

  const report = (error: BiometricErrorCode | undefined, success: string) => {
    if (error === undefined) {
      setStatus({ tone: 'ok', text: success })
    } else if (isCancellation(error)) {
      setStatus(undefined)
    } else {
      setStatus({ tone: 'error', text: ERROR_HINT[error] })
    }
  }

  const signIn = async () => {
    const result = await biometrics.authenticate({
      title: `Sign in with ${sensor}`,
      subtitle: 'nitro-biometrics demo',
      fallbackLabel: 'Use password',
    })
    report(result.error, `Signed in with ${sensor}.`)
  }

  const saveSecret = async () => {
    const result = await biometrics.setSecret(SECRET_KEY, secretDraft, {
      requireBiometrics: true,
      prompt: { title: 'Protect API token', description: `Confirm with ${sensor} to encrypt it on this device.` },
    })
    report(result.error, 'Token encrypted with a biometric-bound key.')
    setRevealed(undefined)
    await refresh()
  }

  const readSecret = async () => {
    const result = await biometrics.getSecret(SECRET_KEY, { prompt: { title: 'Reveal API token' } })
    setRevealed(result.value)
    report(result.error, result.value === undefined ? 'Nothing saved yet.' : 'Token decrypted.')
    await refresh()
  }

  const forgetSecret = async () => {
    await biometrics.deleteSecret(SECRET_KEY)
    setRevealed(undefined)
    setStatus({ tone: 'ok', text: 'Token deleted.' })
    await refresh()
  }

  return (
    <ScrollView layout={{ flex: 1 }} style={{ background: colors.background }}>
      <ScrollViewContent
        layout={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, paddingHorizontal: 20, gap: 16 }}>
        <Label size={28} weight="bold">
          Biometrics
        </Label>

        <Card title="Device">
          <Row label="Sensor" value={availability === undefined ? 'Checking…' : sensor} />
          <Row label="Ready" value={availability?.isAvailable === true ? 'Yes' : 'No'} />
          <Row label="Class" value={availability?.strength ?? '—'} />
          <Row label="Passcode set" value={availability?.isDeviceCredentialAvailable === true ? 'Yes' : 'No'} />
          {availability?.error !== undefined ? <Label color={colors.danger}>{ERROR_HINT[availability.error]}</Label> : null}
        </Card>

        <Card title="Sign in">
          <Button label={`Sign in with ${sensor}`} disabled={availability?.isAvailable !== true} onPress={signIn} />
        </Card>

        <Card title="Biometric-locked secret">
          <TextInput
            defaultValue={secretDraft}
            placeholder="Secret to protect"
            onTextChanged={(change) => setSecretDraft(change.text)}
            layout={{ height: 44, paddingHorizontal: 12 }}
            style={{ background: colors.background, cornerRadius: 10 }}
          />
          <Button
            label="Save with biometrics"
            disabled={availability?.isAvailable !== true || secretDraft.length === 0}
            onPress={saveSecret}
          />
          <Button label="Read secret" variant="secondary" disabled={!hasSavedSecret} onPress={readSecret} />
          <Button label="Delete secret" variant="danger" disabled={!hasSavedSecret} onPress={forgetSecret} />
          {revealed !== undefined ? <Row label="Decrypted" value={revealed} /> : null}
        </Card>

        {status !== undefined ? (
          <Label color={status.tone === 'ok' ? colors.success : colors.danger}>{status.text}</Label>
        ) : null}
      </ScrollViewContent>
    </ScrollView>
  )
}

function Label({
  children,
  size = 15,
  weight = 'regular',
  color = colors.text,
}: {
  children: string | string[]
  size?: number
  weight?: 'regular' | 'semibold' | 'bold'
  color?: ColorValue
}) {
  return (
    <Text fontSize={size} fontWeight={weight} color={color}>
      {children}
    </Text>
  )
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View
      layout={{ padding: 16, gap: 12, borderWidth: 1 }}
      style={{ background: colors.card, borderColor: colors.border, cornerRadius: 16 }}>
      <Label size={13} weight="semibold" color={colors.muted}>
        {title.toUpperCase()}
      </Label>
      {children}
    </View>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View layout={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Label color={colors.muted}>{label}</Label>
      <Label>{value}</Label>
    </View>
  )
}

function Button({
  label,
  onPress,
  disabled = false,
  variant = 'primary',
}: {
  label: string
  onPress: () => Promise<void>
  disabled?: boolean
  variant?: 'primary' | 'secondary' | 'danger'
}) {
  const onPressRef = useRef(onPress)
  const disabledRef = useRef(disabled)
  onPressRef.current = onPress
  disabledRef.current = disabled

  const gestures = useMemo(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = () => {
      if (!disabledRef.current) {
        onPressRef.current().catch(() => undefined)
      }
    }
    return [tap]
  }, [])

  const background = variant === 'primary' ? colors.accent : variant === 'danger' ? '#3A1C22' : colors.border
  const foreground = variant === 'danger' ? colors.danger : colors.text

  return (
    <View
      gestureRecognizers={gestures}
      layout={{ height: 46, alignItems: 'center', justifyContent: 'center' }}
      style={{ background, cornerRadius: 12, opacity: disabled ? 0.4 : 1 }}>
      <Label weight="semibold" color={foreground}>
        {label}
      </Label>
    </View>
  )
}
