// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 通知可达性自检：把"能不能收到"拆成可验证的四项，而不是让用户猜。

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import { useCallback, useEffect, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { BrandHero } from '@ihui/rn-app'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { cardSurface, Button, Loading } from '@ihui/ui-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import * as Notifications from 'expo-notifications'
import { ICON_SIZES, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { fetchApi } from '@ihui/api-client'
import { NavBar } from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { tokens } from '../theme/active-tokens'
import {
  getNotificationDiagnostics,
  openAutoStartSettings,
  openBatteryOptimizationSettings,
  openNotificationSystemSettings,
  type NotificationDiagnosticsStatus,
} from '../lib/notification-diagnostics'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface ProviderInfo {
  provider?: string
  fcm?: boolean
  getui?: boolean
  vendor?: Record<string, boolean>
}

function statusText(ok: boolean | null, okText: string, badText: string): string {
  if (ok === null) return '需到系统设置确认'
  return ok ? okText : badText
}

export function NotificationDiagnosticsScreen() {
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const [status, setStatus] = useState<NotificationDiagnosticsStatus | null>(null)
  const [provider, setProvider] = useState<ProviderInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setMessage('')
    try {
      const [next, providerRes] = await Promise.all([
        getNotificationDiagnostics(),
        fetchApi<ProviderInfo>('/push/provider').catch(() => null),
      ])
      setStatus(next)
      if (providerRes?.success) setProvider(providerRes.data ?? null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const sendLocalTest = useCallback(async () => {
    setSending(true)
    setMessage('')
    try {
      const permission = await Notifications.getPermissionsAsync()
      if (permission.status !== 'granted') {
        const requested = await Notifications.requestPermissionsAsync()
        if (requested.status !== 'granted') {
          setMessage('通知权限未开启，先去系统设置打开。')
          return
        }
      }
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '本机通知自检',
          body: '看到这条说明系统通知权限与渠道正常。',
          data: { kind: 'system', event: 'diagnostics' },
        },
        trigger: null,
      })
      setMessage('已发送本机测试通知；若锁屏没看到，请检查通知渠道与免打扰。')
      await load()
    } catch (err) {
      setMessage(errorMessageOr(err, '发送测试通知失败'))
    } finally {
      setSending(false)
    }
  }, [load])

  const vendorEnabled = provider?.vendor
    ? Object.entries(provider.vendor)
        .filter(([, value]) => value)
        .map(([key]) => key)
    : []

  return (
    <View style={styles.container}>
      <NavChrome>
        <NavBar title="通知可达性自检" onBack={() => navigation.goBack()} />
      </NavChrome>
      <ScrollView contentContainerStyle={styles.body}>
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={'通知可达性自检'}
          style={{ marginBottom: rnSpacing.sm }}
        />

        {loading ? (
          <View style={styles.centerBox}>
            <Loading size={ICON_SIZES.xl} color={tokens.brandAccent.deep} />
          </View>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>本机状态</Text>
              <StatusRow
                label="系统通知开关"
                value={statusText(status?.notificationsEnabled ?? null, '已开启', '已关闭')}
                tone={status?.notificationsEnabled ? 'ok' : 'bad'}
              />
              <StatusRow
                label="通知权限"
                value={
                  status?.permission === 'granted'
                    ? '已授权'
                    : status?.permission === 'denied'
                      ? '已拒绝'
                      : '未决定'
                }
                tone={status?.permission === 'granted' ? 'ok' : 'bad'}
              />
              <StatusRow
                label="电池优化"
                value={statusText(
                  status?.ignoringBatteryOptimizations ?? null,
                  '已允许后台运行',
                  '未加入白名单',
                )}
                tone={
                  status?.ignoringBatteryOptimizations === true
                    ? 'ok'
                    : status?.ignoringBatteryOptimizations === false
                      ? 'bad'
                      : 'muted'
                }
              />
              <StatusRow
                label="设备"
                value={[status?.manufacturer, status?.model].filter(Boolean).join(' ') || '未知'}
                tone="muted"
              />
              <StatusRow
                label="自检方式"
                value={status?.native ? '原生系统状态' : '兼容模式（建议升级到 1.28.5）'}
                tone={status?.native ? 'ok' : 'muted'}
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>服务端通道</Text>
              <StatusRow
                label="当前通道"
                value={provider?.provider ?? '未获取'}
                tone={provider?.provider && provider.provider !== 'stub' ? 'ok' : 'bad'}
              />
              <StatusRow
                label="FCM"
                value={provider?.fcm ? '已配置' : '未配置'}
                tone={provider?.fcm ? 'ok' : 'bad'}
              />
              <StatusRow
                label="厂商通道"
                value={vendorEnabled.length > 0 ? vendorEnabled.join(' / ') : '未接入'}
                tone={vendorEnabled.length > 0 ? 'ok' : 'bad'}
              />
              <Text style={styles.hint}>
                国产 ROM 未接厂商通道时，FCM
                在后台被系统冻结可能延迟甚至收不到。把应用加入自启动和电池白名单能显著改善，但无法保证
                100% 实时。
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>一键处理</Text>
              <Button
                variant="outline"
                className="mt-2"
                onPress={() => void openNotificationSystemSettings()}
              >
                打开系统通知设置
              </Button>
              <Button
                variant="outline"
                className="mt-2"
                onPress={() => void openBatteryOptimizationSettings()}
              >
                打开电池优化设置
              </Button>
              <Button
                variant="outline"
                className="mt-2"
                onPress={() => void openAutoStartSettings()}
              >
                打开自启动管理
              </Button>
              <Button
                variant="outline"
                className="mt-2"
                onPress={() => void sendLocalTest()}
                disabled={sending}
              >
                {sending ? '发送中…' : '发送本机测试通知'}
              </Button>
              {message ? <Text style={styles.message}>{message}</Text> : null}
            </View>

            <Text style={styles.footer}>
              说明：自启动白名单没有统一读取接口，页面只负责把您带到对应开关，不会伪造“已开启”。
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  )
}

function StatusRow({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone: 'ok' | 'bad' | 'muted'
}) {
  const color =
    tone === 'ok'
      ? tokens.success.deepText
      : tone === 'bad'
        ? tokens.danger.deepText
        : tokens.text.secondary
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, { color }]}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.surface.bg },
  body: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingHorizontal: rnSpacingFor.pagePadX,
    gap: rnSpacingFor.cardGap,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  centerBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: rnSpacing['3xl'] },
  card: {
    ...cardSurface(tokens),
    padding: rnSpacing.lg,
    gap: rnSpacing.sm,
  },
  cardTitle: { ...rnType.title, color: tokens.text.primary, marginBottom: rnSpacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.md,
  },
  rowLabel: { ...rnType.body, color: tokens.text.secondary, flexShrink: 0 },
  rowValue: { ...rnType.body, flex: 1, textAlign: 'right' },
  hint: { ...rnType.bodySm, color: tokens.text.medium, marginTop: rnSpacing.xs, lineHeight: rnType.body.lineHeight },
  message: { ...rnType.bodySm, color: tokens.text.medium, marginTop: rnSpacing.sm },
  footer: { ...rnType.caption, color: tokens.text.medium, paddingHorizontal: rnSpacing.sm },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
