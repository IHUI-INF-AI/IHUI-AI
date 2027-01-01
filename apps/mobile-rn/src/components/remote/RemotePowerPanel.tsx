// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​​​‌​‌‍‍‌​​​​‌‌‍​​‌‌​‌‌‌‍​‌​‌‌​‍‍​‌​​‌‌‌​‍‍​‌​​‌​‌‍‍​​‌‌‌​‌‌​‍‍​‌​‌​‌‌‍​‌​‌‌‌‌‍​‌​‌‌​‍‍​‌​‌‌‌‌​‍‍​​​​‌​‌‍​​‌‌‌​‌‌​⁠

import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import { AppModal } from '../common/AppModal'
import { TextField } from '@ihui/rn-app'
import { Button } from '@ihui/ui-native'
import { rnRadius, rnSpacing } from '@ihui/design-tokens'
import {
  normalizeRemotePowerDelay,
  REMOTE_POWER_ACTION_LABELS_ZH,
  REMOTE_POWER_DEFAULT_DELAY_SEC,
  REMOTE_POWER_DESC_ZH,
  REMOTE_POWER_STATE_LABELS_ZH,
  remotePowerConfirmPhrase,
  type RemotePowerAction,
  type RemotePowerDeviceView,
} from '@ihui/shared/constants/remote-power'
import { tokens } from '../../theme/active-tokens'

interface RemotePowerControlsProps {
  device: RemotePowerDeviceView
  busy: boolean
  cancelling: boolean
  onAction: (action: RemotePowerAction) => void
  onCancel: (requestId: string) => void
}

/** 在线设备卡片内的远程电源动作、倒计时与取消入口（Web 同源交互，业务中文）。 */
export function RemotePowerControls({
  device,
  busy,
  cancelling,
  onAction,
  onCancel,
}: RemotePowerControlsProps) {
  const caps = device.powerCapabilities
  const active = device.activePowerRequest
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active?.requestId])

  const actionLabel = REMOTE_POWER_ACTION_LABELS_ZH
  const stateLabel = REMOTE_POWER_STATE_LABELS_ZH
  const leftSec = active ? Math.max(0, Math.ceil((active.expiresAt - now) / 1000)) : 0
  const disabled = busy || Boolean(active)

  return (
    <View style={{ gap: rnSpacing.sm }}>
      {active ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: rnSpacing.sm,
            padding: rnSpacing.sm,
            borderRadius: rnRadius.lg,
            backgroundColor: tokens.surface.muted,
          }}
        >
          <Text className="flex-1 text-xs" style={{ color: tokens.text.primary }}>
            {leftSec > 0
              ? `将在 ${leftSec} 秒后执行${actionLabel[active.action]}`
              : stateLabel[device.powerState]}
          </Text>
          {active.cancellable && caps.cancellable ? (
            <Button
              variant="ghost"
              size="sm"
              disabled={cancelling}
              accessibilityLabel="取消电源操作"
              onPress={() => onCancel(active.requestId)}
            >
              {cancelling ? '正在取消…' : '取消操作'}
            </Button>
          ) : null}
        </View>
      ) : device.powerState !== 'online' ? (
        <Text className="text-xs" style={{ color: tokens.text.secondary }}>
          {stateLabel[device.powerState]}
        </Text>
      ) : null}

      {caps.powerMode === 'off' && caps.actions.length === 0 ? (
        <Text className="text-xs" style={{ color: tokens.text.tertiary }}>
          未开启远程电源能力
        </Text>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm }}>
          {caps.actions.map((action) => (
            <Button
              key={action}
              variant="outline"
              size="sm"
              disabled={disabled}
              accessibilityLabel={`${actionLabel[action]} ${device.name}`}
              onPress={() => onAction(action)}
            >
              {actionLabel[action]}
            </Button>
          ))}
        </View>
      )}
    </View>
  )
}

interface RemotePowerConfirmDialogProps {
  visible: boolean
  deviceName: string
  deviceId: string
  action: RemotePowerAction | null
  colorScheme: 'light' | 'dark'
  busy: boolean
  errorMsg: string
  onClose: () => void
  onSubmit: (delaySec: number) => void
}

/** 两步确认弹层：输入确认短语后才可提交，非锁定动作附带 5–120 秒延时。 */
export function RemotePowerConfirmDialog({
  visible,
  deviceName,
  deviceId,
  action,
  colorScheme,
  busy,
  errorMsg,
  onClose,
  onSubmit,
}: RemotePowerConfirmDialogProps) {
  const [phrase, setPhrase] = useState('')
  const [delayText, setDelayText] = useState(String(REMOTE_POWER_DEFAULT_DELAY_SEC))

  useEffect(() => {
    setPhrase('')
    setDelayText(String(REMOTE_POWER_DEFAULT_DELAY_SEC))
  }, [visible, deviceId, action])

  if (!action) return null
  const label = REMOTE_POWER_ACTION_LABELS_ZH[action]
  const required = remotePowerConfirmPhrase(action)
  const delaySec = normalizeRemotePowerDelay(action, delayText)
  const phraseOk = phrase.trim() === required
  const delayOk = delaySec !== null
  const canSubmit = phraseOk && delayOk && !busy

  return (
    <AppModal
      visible={visible}
      variant="fade"
      onRequestClose={() => (busy ? undefined : onClose())}
    >
      <View
        className="flex-1 items-center justify-center px-6"
        style={{ backgroundColor: tokens.overlay.modal }}
      >
        <View
          style={[
            {
              width: '100%',
              gap: rnSpacing.md,
              padding: rnSpacing.xl,
              borderRadius: rnRadius['2xl'],
              backgroundColor: tokens.surface.card,
            },
          ]}
        >
          <Text className="text-base font-semibold" style={{ color: tokens.text.primary }}>
            确认对「{deviceName}」执行{label}？
          </Text>
          <Text className="text-xs leading-5" style={{ color: tokens.text.secondary }}>
            {REMOTE_POWER_DESC_ZH[action]}
          </Text>
          {action !== 'lock' ? (
            <View style={{ gap: rnSpacing.xs }}>
              <Text className="text-xs" style={{ color: tokens.text.secondary }}>
                延时（秒）· 5–120 秒
              </Text>
              <TextField
                colorScheme={colorScheme}
                value={delayText}
                onChangeText={setDelayText}
                keyboardType="number-pad"
                editable={!busy}
                invalid={!delayOk}
                placeholder="15"
                accessibilityLabel="延时秒数"
              />
            </View>
          ) : null}
          <View style={{ gap: rnSpacing.xs }}>
            <Text className="text-xs" style={{ color: tokens.text.secondary }}>
              请输入确认短语「{required}」以继续
            </Text>
            <TextField
              colorScheme={colorScheme}
              value={phrase}
              onChangeText={setPhrase}
              editable={!busy}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder={required}
              accessibilityLabel="确认短语"
            />
          </View>
          {errorMsg ? (
            <Text className="text-xs" style={{ color: tokens.warning.amberText }}>
              {errorMsg}
            </Text>
          ) : null}
          <View className="mt-1 flex-row justify-end gap-4">
            <Button variant="ghost" size="sm" disabled={busy} onPress={onClose}>
              取消
            </Button>
            <Button
              variant={action === 'lock' ? 'default' : 'destructive'}
              size="sm"
              disabled={!canSubmit}
              onPress={() => onSubmit(delaySec ?? 0)}
            >
              {busy ? '正在处理…' : `确认${label}`}
            </Button>
          </View>
        </View>
      </View>
    </AppModal>
  )
}
