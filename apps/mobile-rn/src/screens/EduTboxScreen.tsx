// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, getTokens, PageShell, TextField } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { Button, Tappable } from '@ihui/ui-native'

import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import Loading from '../components/common/Loading'

interface Device {
  id: string
  deviceNo: string
  deviceName: string | null
  deviceType: string
  status: string
  signal: number | null
  battery: number | null
  firmwareVersion: string | null
  lastOnlineAt: string | null
}
interface CommandRecord {
  id: string
  command: string
  status: string
  createdAt: string
}

const COMMANDS = [
  { key: 'reboot', label: 'cmdReboot' },
  { key: 'lock', label: 'cmdLock' },
  { key: 'unlock', label: 'cmdUnlock' },
  { key: 'upgrade', label: 'cmdUpgrade' },
] as const

export function EduTboxScreen() {
  const navigation = useNavigation()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [devices, setDevices] = useState<Device[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [deviceNo, setDeviceNo] = useState('')
  const [deviceName, setDeviceName] = useState('')
  const [deviceType, setDeviceType] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [selectedId, setSelectedId] = useState('')
  const [commands, setCommands] = useState<CommandRecord[]>([])
  const [detailLoading, setDetailLoading] = useState(false)
  const [sending, setSending] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const res = await fetchApi<Device[]>('/api/tbox/devices')
      if (!res.success) throw new Error(res.error || 'load failed')
      setDevices(res.data ?? [])
    } catch {
      setDevices([])
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const openDetail = async (id: string) => {
    setSelectedId(id)
    setDetailLoading(true)
    try {
      const res = await fetchApi<CommandRecord[]>(
        `/api/tbox/devices/${encodeURIComponent(id)}/commands`,
      )
      if (!res.success) throw new Error(res.error || 'load failed')
      setCommands(res.data ?? [])
    } catch {
      setCommands([])
      setError(true)
    } finally {
      setDetailLoading(false)
    }
  }

  const register = async () => {
    if (!deviceNo.trim()) return
    setSubmitting(true)
    try {
      const res = await fetchApi<Device>('/api/tbox/devices', {
        method: 'POST',
        body: JSON.stringify({
          deviceNo: deviceNo.trim(),
          deviceName: deviceName.trim(),
          deviceType: deviceType.trim() || 'tbox',
        }),
      })
      if (!res.success) throw new Error(res.error || 'register failed')
      setDeviceNo('')
      setDeviceName('')
      setDeviceType('')
      await load()
    } catch {
      setError(true)
    } finally {
      setSubmitting(false)
    }
  }

  const send = async (command: string) => {
    if (!selectedId) return
    setSending(command)
    try {
      await fetchApi(`/api/tbox/devices/${encodeURIComponent(selectedId)}/command`, {
        method: 'POST',
        body: JSON.stringify({ command }),
      })
      await openDetail(selectedId)
    } catch {
      setError(true)
    } finally {
      setSending('')
    }
  }

  return (
    <PageShell
      style={[styles.container, { backgroundColor: tk.surface.bg }]}
      title={t('tboxScreen.title')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.bodyContent}
        keyboardShouldPersistTaps="handled"
      >
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('tboxScreen.title')}
          style={{ marginBottom: rnSpacing.sm }}
        />
        <View
          style={[
            styles.card,
            {
              borderWidth: STROKE_WIDTH.base,
              backgroundColor: tk.surface.card,
              borderColor: tk.stroke.default,
            },
          ]}
        >
          <Text style={[styles.cardTitle, { color: tk.text.primary }]}>
            {t('tboxScreen.register')}
          </Text>
          <TextField
            value={deviceNo}
            onChangeText={setDeviceNo}
            placeholder={t('tboxScreen.deviceNo')}
            colorScheme={resolvedTheme}
          />
          <TextField
            value={deviceName}
            onChangeText={setDeviceName}
            placeholder={t('tboxScreen.deviceName')}
            colorScheme={resolvedTheme}
          />
          <TextField
            value={deviceType}
            onChangeText={setDeviceType}
            placeholder={t('tboxScreen.deviceType')}
            colorScheme={resolvedTheme}
          />
          <Button
            variant="default"
            size="sm"
            loading={submitting}
            disabled={submitting}
            onPress={() => void register()}
          >
            {submitting ? t('tboxScreen.registering') : t('tboxScreen.registerAction')}
          </Button>
        </View>

        {loading ? (
          <Loading variant="skeleton" skeleton="list" skeletonCount={4} />
        ) : error ? (
          <Button variant="ghost" size="sm" onPress={() => void load()}>
            {t('common.retry')}
          </Button>
        ) : devices.length === 0 ? (
          <Text style={[styles.hint, { color: tk.text.secondary }]}>{t('tboxScreen.empty')}</Text>
        ) : (
          devices.map((device) => (
            <Tappable
              key={device.id}
              accessibilityRole="button"
              onPress={() => void openDetail(device.id)}
              style={[
                styles.card,
                {
                  borderWidth: STROKE_WIDTH.base,
                  backgroundColor: tk.surface.card,
                  borderColor: tk.stroke.default,
                },
              ]}
            >
              <View style={styles.cardHead}>
                <Text style={[styles.cardTitle, { color: tk.text.primary }]} numberOfLines={1}>
                  {device.deviceName || device.deviceNo}
                </Text>
                <Text style={[styles.status, { color: tk.text.secondary }]}>{device.status}</Text>
              </View>
              <Text style={[styles.meta, { color: tk.text.tertiary }]}>
                {device.deviceNo} · {device.deviceType}
              </Text>
              <Text style={[styles.meta, { color: tk.text.tertiary }]}>
                {t('tboxScreen.signal')}: {device.signal ?? '-'} · {t('tboxScreen.battery')}:{' '}
                {device.battery ?? '-'}%
              </Text>
            </Tappable>
          ))
        )}

        {selectedId ? (
          <View
            style={[
              styles.card,
              {
                borderWidth: STROKE_WIDTH.base,
                backgroundColor: tk.surface.card,
                borderColor: tk.stroke.default,
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: tk.text.primary }]}>
              {t('tboxScreen.commands')}
            </Text>
            <View style={styles.actions}>
              {COMMANDS.map((command) => (
                <Tappable
                  key={command.key}
                  accessibilityRole="button"
                  disabled={sending === command.key}
                  onPress={() => void send(command.key)}
                  style={[
                    styles.action,
                    { borderWidth: STROKE_WIDTH.base, borderColor: tk.stroke.strong },
                  ]}
                >
                  <Text style={[styles.actionText, { color: tk.text.primary }]}>
                    {t(`tboxScreen.${command.label}`)}
                  </Text>
                </Tappable>
              ))}
            </View>
            {detailLoading ? (
              <Text style={[styles.meta, { color: tk.text.secondary }]}>{t('common.loading')}</Text>
            ) : commands.length === 0 ? (
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                {t('tboxScreen.noCommands')}
              </Text>
            ) : (
              commands.map((row) => (
                <View key={row.id} style={styles.commandRow}>
                  <Text style={[styles.meta, { color: tk.text.secondary }]}>{row.command}</Text>
                  <Text style={[styles.meta, { color: tk.text.tertiary }]}>{row.status}</Text>
                </View>
              ))
            )}
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  body: { flex: 1 },
  bodyContent: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing.sm,
  },
  hint: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    textAlign: 'center',
    paddingVertical: rnSpacing.xl,
  },
  retry: { alignSelf: 'center', padding: rnSpacing.md },
  retryText: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  card: {
    borderRadius: rnRadiusFor.card,
    paddingVertical: rnSpacing.md,
    gap: rnSpacing.sm,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
  },
  cardTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    flex: 1,
  },
  status: { fontSize: rnType.caption.size },
  meta: { fontSize: rnType.caption.size },
  actions: { flexDirection: 'row', gap: rnSpacing.xs, flexWrap: 'wrap' },
  action: {
    borderRadius: rnRadiusFor.control,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  actionText: { fontSize: rnType.caption.size },
  commandRow: { flexDirection: 'row', justifyContent: 'space-between', gap: rnSpacing.sm },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
