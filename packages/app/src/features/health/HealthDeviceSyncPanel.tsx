// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AI 健康 · 设备同步面板：Android Health Connect 授权、读取并经批量接口幂等上传。

import { useEffect, useRef, useState } from 'react'
import { Text, View } from 'react-native'
import { OptionChip } from '@ihui/ui-native'
import { ErrorToast } from '../../components/ErrorToast'
import {
  syncDeviceHealth,
  type DeviceHealthNative,
  type DeviceSyncFailureReason,
  type DeviceSyncResult,
} from './health-device-sync'
import type { HealthStyles } from './health-styles'

export interface HealthDeviceSyncPanelProps {
  t: (key: string, values?: Record<string, string | number>) => string
  styles: HealthStyles
  native: DeviceHealthNative | null | undefined
  onReload: () => Promise<void>
}

function failureText(t: HealthDeviceSyncPanelProps['t'], reason: DeviceSyncFailureReason): string {
  switch (reason) {
    case 'module_unavailable':
    case 'unsupported_platform':
    case 'unsupported_android':
      return t('health.deviceUnsupported')
    case 'update_required':
      return t('health.deviceUpdateRequired')
    case 'unavailable':
      return t('health.deviceUnavailable')
    case 'permission_required':
    case 'permission_denied':
      return t('health.devicePermissionDenied')
    case 'read_failed':
      return t('health.deviceReadFailed')
    case 'upload_failed':
      return t('health.deviceUploadFailed')
    default:
      return t('health.deviceSyncFailed')
  }
}

function successText(
  t: HealthDeviceSyncPanelProps['t'],
  res: Extract<DeviceSyncResult, { ok: true }>,
): string {
  if (res.kind === 'no_data') {
    return t('health.deviceSyncNoData', { days: res.windowDays })
  }
  const base = t('health.deviceSyncSuccess', { count: res.synced, days: res.windowDays })
  if (res.rejected > 0) {
    return `${base} · ${t('health.deviceSyncPartial', { rejected: res.rejected })}`
  }
  if (res.warnings.length > 0) {
    return `${base} · ${t('health.deviceSyncWarnings', { count: res.warnings.length })}`
  }
  return base
}

export function HealthDeviceSyncPanel({ t, styles, native, onReload }: HealthDeviceSyncPanelProps) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const autoTriedRef = useRef(false)

  useEffect(() => {
    if (autoTriedRef.current || !native) return
    autoTriedRef.current = true
    let cancelled = false
    void (async () => {
      try {
        const status = await native.getStatus()
        if (cancelled || !status.available || !status.hasPermissions) return
        const res = await syncDeviceHealth(native, { requestPermissions: false, days: 14 })
        if (cancelled) return
        if (res.ok && res.kind === 'synced' && res.synced > 0) {
          setMessage(successText(t, res))
          await onReload()
        }
      } catch {
        // 静默同步失败不打扰用户，手动点同步时再展示原因。
      }
    })()
    return () => {
      cancelled = true
    }
  }, [native, onReload, t])

  const handleSync = async () => {
    if (busy) return
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      const res = await syncDeviceHealth(native ?? null, { requestPermissions: true, days: 14 })
      if (res.ok) {
        setMessage(successText(t, res))
        if (res.kind === 'synced' && res.synced > 0) await onReload()
        return
      }
      setError(failureText(t, res.reason))
    } catch {
      setError(t('health.deviceSyncFailed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View>
      <Text style={styles.subtitle}>{t('health.deviceSyncTitle')}</Text>
      <Text style={styles.muted}>{t('health.deviceHint')}</Text>
      {message ? <Text style={styles.muted}>{message}</Text> : null}
      {error ? <ErrorToast message={error} /> : null}
      <View style={styles.wrap}>
        <OptionChip
          label={busy ? t('health.deviceSyncing') : t('health.deviceSyncButton')}
          selected
          variant="soft"
          disabled={busy}
          onPress={() => {
            if (!busy) void handleSync()
          }}
          role="button"
        />
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
