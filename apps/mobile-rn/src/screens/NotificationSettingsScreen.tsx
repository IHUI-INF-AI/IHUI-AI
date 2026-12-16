// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useReloadKey } from '@ihui/shared/hooks/use-reload-key'
import { useCallback, useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Button, Loading } from '@ihui/ui-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { ICON_SIZES, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { NotificationSettingsScreen as SharedNotificationSettingsScreen } from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { tokens } from '../theme/active-tokens'
import { NavBar } from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import {
  RINGTONE_ID_LIST,
  getStoredRingtoneIdSync,
  hydrateRingtoneSettings,
  isSoundEnabled,
  previewRingtone,
  setSoundEnabled as persistSoundEnabled,
  setStoredRingtoneId as persistRingtoneId,
  type RingtoneId,
} from '../lib/notification-ringtone'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** 后端 notifications 偏好键值记录(任意 string 键,GET 整体返回)。 */
type NotificationSettingsMap = Record<string, unknown>

/** 与 /notifications/preferences 真正生效的渠道开关字段对齐。 */
interface ChannelSettings {
  pushEnabled: boolean
  inAppEnabled: boolean
  emailEnabled: boolean
  smsEnabled: boolean
}

/** 服务端无行时的默认偏好（与 API /notifications/preferences 的默认返回同口径）。 */
const DEFAULT_CHANNEL_SETTINGS: ChannelSettings = {
  pushEnabled: true,
  inAppEnabled: true,
  emailEnabled: true,
  smsEnabled: false,
}

interface ChannelRow {
  key: keyof ChannelSettings
  labelKey: string
}

/** 渠道开关行(只保留真正会写进 notification_preferences 的字段)。 */
const CHANNEL_ROWS: ChannelRow[] = [
  { key: 'pushEnabled', labelKey: 'notificationSettings.push' },
  { key: 'inAppEnabled', labelKey: 'notificationSettings.message' },
  { key: 'emailEnabled', labelKey: 'settings.emailNotif' },
  { key: 'smsEnabled', labelKey: 'settings.smsNotif' },
]

function toBoolean(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase()
    if (normalized === 'true' || normalized === '1') return true
    if (normalized === 'false' || normalized === '0') return false
  }
  if (typeof value === 'number') return value !== 0
  return fallback
}

export function NotificationSettingsScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const [settings, setSettings] = useState<ChannelSettings | null>(null)
  const [soundEnabledState, setSoundEnabledState] = useState(true)
  const [ringtoneId, setRingtoneId] = useState<RingtoneId>(getStoredRingtoneIdSync())
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const { reloadKey, reload } = useReloadKey()

  // 进页面:渠道开关读 /notifications/preferences(真正决定推送),提示音/铃声仍读 /settings/notifications。
  useEffect(() => {
    let cancelled = false
    void (async () => {
      setLoading(true)
      setError('')
      try {
        await hydrateRingtoneSettings()
        const [prefRes, localRes] = await Promise.all([
          fetchApi<Partial<ChannelSettings>>('/notifications/preferences'),
          fetchApi<{ settings?: NotificationSettingsMap }>('/settings/notifications'),
        ])
        if (cancelled) return
        if (!prefRes.success) {
          setError(prefRes.error || t('notificationSettings.loadFailed'))
          return
        }
        const pref = prefRes.data ?? {}
        setSettings({
          pushEnabled: toBoolean(pref.pushEnabled, DEFAULT_CHANNEL_SETTINGS.pushEnabled),
          inAppEnabled: toBoolean(pref.inAppEnabled, DEFAULT_CHANNEL_SETTINGS.inAppEnabled),
          emailEnabled: toBoolean(pref.emailEnabled, DEFAULT_CHANNEL_SETTINGS.emailEnabled),
          smsEnabled: toBoolean(pref.smsEnabled, DEFAULT_CHANNEL_SETTINGS.smsEnabled),
        })
        const raw = localRes.success ? (localRes.data?.settings ?? {}) : {}
        const serverRingtone = typeof raw.ringtone === 'string' ? raw.ringtone : null
        if (serverRingtone !== null) persistRingtoneId(serverRingtone)
        setRingtoneId(getStoredRingtoneIdSync())
        const soundOn = toBoolean(raw.soundEnabled, isSoundEnabled())
        persistSoundEnabled(soundOn)
        setSoundEnabledState(soundOn)
      } catch {
        if (!cancelled) setError(t('notificationSettings.loadFailed'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [t, reloadKey])

  const handleChannelToggle = useCallback((key: string, value: boolean) => {
    if (!(key in DEFAULT_CHANNEL_SETTINGS)) return
    setSettings((prev) => (prev ? ({ ...prev, [key]: value } as ChannelSettings) : prev))
  }, [])

  // 提示音开关:本地镜像先改(关闭立即静音,不等刷新),再同步后端;后端失败回滚本地。
  const handleSoundToggle = useCallback(
    async (next: boolean) => {
      const prev = soundEnabledState
      setSoundEnabledState(next)
      persistSoundEnabled(next)
      try {
        const res = await fetchApi('/settings/notifications', {
          method: 'PUT',
          body: JSON.stringify({ soundEnabled: next ? 'true' : 'false' }),
        })
        if (!res.success) throw new Error(res.error)
      } catch {
        setSoundEnabledState(prev)
        persistSoundEnabled(prev)
      }
    },
    [soundEnabledState],
  )

  // 选中铃声:本地立即生效,再同步后端;后端失败不回滚本地(下次保存整体落库)。
  const handleSelectRingtone = useCallback((id: RingtoneId) => {
    setRingtoneId(id)
    persistRingtoneId(id)
    void fetchApi('/settings/notifications', {
      method: 'PUT',
      body: JSON.stringify({ ringtone: id }),
    }).catch(() => {})
  }, [])

  const handlePreview = useCallback((id: RingtoneId) => {
    previewRingtone(id)
  }, [])

  const handleSave = async () => {
    if (!settings) return
    setSaving(true)
    setError('')
    setSuccess('')
    try {
      const channelRes = await fetchApi('/notifications/preferences', {
        method: 'PUT',
        body: JSON.stringify(settings),
      })
      if (!channelRes.success) {
        setError(channelRes.error || t('notificationSettings.saveFailed'))
        return
      }
      const localRes = await fetchApi('/settings/notifications', {
        method: 'PUT',
        body: JSON.stringify({
          soundEnabled: soundEnabledState ? 'true' : 'false',
          ringtone: ringtoneId,
        }),
      })
      if (!localRes.success) {
        setError(localRes.error || t('notificationSettings.saveFailed'))
        return
      }
      setSuccess(t('notificationSettings.saved'))
    } catch {
      setError(t('notificationSettings.saveFailed'))
    } finally {
      setSaving(false)
    }
  }

  // UI 已整体下沉到 @ihui/rn-app 共享屏(与小程序端同一份渲染)。
  // 本壳只保留四处:①导航条 ②loading/error 宿主惯例 ③取数/持久化/响铃 lib ④端侧文案注入。
  const items = CHANNEL_ROWS.map((row) => ({
    key: row.key,
    label: t(row.labelKey),
    enabled: Boolean(settings?.[row.key]),
  }))
  const ringtoneNames = Object.fromEntries(
    RINGTONE_ID_LIST.map((id) => [id, t(`notificationSettings.ringtoneNames.${id}`)]),
  )

  return (
    <View style={styles.container}>
      <NavChrome>
        <NavBar title={t('menu.notificationSettings')} onBack={() => navigation.goBack()} />
      </NavChrome>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {loading ? (
          <View style={styles.centerBox}>
            <Loading size={ICON_SIZES.xl} color={tokens.brandAccent.deep} />
          </View>
        ) : error ? (
          <View style={styles.centerBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Button variant="ghost" size="sm" onPress={reload}>
              <Text style={styles.retryText}>{t('common.retry')}</Text>
            </Button>
          </View>
        ) : (
          <SharedNotificationSettingsScreen
            t={t}
            items={items}
            onToggle={handleChannelToggle}
            onSave={() => void handleSave()}
            onBack={() => navigation.goBack()}
            onRetry={reload}
            loading={false}
            saving={saving}
            error=""
            success={success}
            showHeader={false}
            colorScheme={resolvedTheme}
            extraLinks={[
              {
                key: 'notification-diagnostics',
                label: '通知可达性自检',
                onPress: () => navigation.navigate('NotificationDiagnostics'),
              },
              {
                key: 'message-center',
                label: t('messageCenter.title'),
                onPress: () => navigation.navigate('MessageCenter'),
              },
            ]}
            ringtone={{
              soundEnabled: soundEnabledState,
              soundToggleLabel: t('notificationSettings.soundToggle'),
              ringtoneId,
              ringtoneIds: RINGTONE_ID_LIST,
              ringtoneNames,
              title: t('notificationSettings.ringtoneTitle'),
              desc: t('notificationSettings.ringtoneDesc'),
              previewLabel: t('notificationSettings.ringtonePreview'),
              onToggleSound: (v) => void handleSoundToggle(v),
              onSelectRingtone: (id) => handleSelectRingtone(id as RingtoneId),
              onPreviewRingtone: (id) => handlePreview(id as RingtoneId),
            }}
          />
        )}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.surface.bg },
  body: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingHorizontal: rnSpacingFor.pagePadX,
    gap: rnSpacing.md,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  centerBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: rnSpacing['3xl'] },
  errorText: { ...rnType.body, color: tokens.danger.deepText },
  retryText: { ...rnType.body, color: tokens.brandAccent.deep, marginTop: rnSpacing.sm },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
