// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RelayChannelsScreen — 公开渠道公示/渠道状态的共用原生屏。
 *
 * 两个 Web 页都是公开只读数据，App 内不再用 WebView 内嵌：
 *   /available-channels → GET /relay/channels/public
 *   /channel-status     → GET /relay/monitor/status
 */

import { useCallback, useEffect, useState } from 'react'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnType,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Loading } from '@ihui/ui-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { formatPriceCny } from '@ihui/shared/utils/format'
import { BrandHero, BackChevron, ErrorState, PageShell } from '@ihui/rn-app'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>
type Mode = 'available' | 'status'

interface PublicChannel {
  providerCode: string
  channelName: string
  modelCount: number
  models: string[]
  minInputPricePer1k: number
  maxInputPricePer1k: number
  minMultiplier: number
  maxMultiplier: number
}

interface MonitorChannel {
  providerCode: string
  displayName: string
  status: 'operational' | 'degraded' | 'down' | 'maintenance'
  latencyMs: { avg: number; p95: number } | null
  modelCount: number
  lastCheckedAt: string | null
}

const STATUS_TEXT: Record<MonitorChannel['status'], string> = {
  operational: '正常',
  degraded: '降级',
  down: '不可用',
  maintenance: '维护中',
}

const STATUS_COLOR: Record<MonitorChannel['status'], string> = {
  operational: tokens.success.deepText,
  degraded: tokens.warning.amberText,
  down: tokens.danger.DEFAULT,
  maintenance: tokens.gray[500],
}

function money(centsPer1k: number): string {
  // 分转元走 shared 单一源(每千 token 分价 × 10 = 展示口径的分值)
  return formatPriceCny((centsPer1k ?? 0) * 10)
}

function relativeTime(iso: string | null): string {
  if (!iso) return '-'
  const diff = Date.now() - new Date(iso).getTime()
  if (!Number.isFinite(diff)) return '-'
  const m = Math.max(0, Math.floor(diff / 60000))
  if (m < 1) return '刚刚'
  if (m < 60) return `${m} 分钟前`
  return `${Math.floor(m / 60)} 小时前`
}

export function RelayChannelsScreen({ mode }: { mode: Mode }) {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = tokens
  const [available, setAvailable] = useState<PublicChannel[]>([])
  const [status, setStatus] = useState<MonitorChannel[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      if (mode === 'available') {
        const res = await fetchApi<{ channels?: PublicChannel[] }>('/relay/channels/public')
        if (!res.success || !res.data?.channels) throw new Error(res.error ?? '渠道公示加载失败')
        setAvailable(res.data.channels)
      } else {
        const res = await fetchApi<{ channels?: MonitorChannel[] }>('/relay/monitor/status')
        if (!res.success || !res.data?.channels) throw new Error(res.error ?? '渠道状态加载失败')
        setStatus(res.data.channels)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [mode])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      header={
        <PageShell.Header colorScheme={resolvedTheme}>
          <BackChevron
            colorScheme={resolvedTheme}
            onPress={() => navigation.goBack()}
            label={mode === 'available' ? '可用渠道公示' : '渠道状态'}
          />
          <Text style={[styles.title, { color: tk.text.primary }]}>
            {mode === 'available' ? '可用渠道公示' : '渠道状态'}
          </Text>
          <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
            {mode === 'available'
              ? '公开售价与倍率，不含上游 Key 与选路细节'
              : '每分钟刷新一次，只展示脱敏状态与延迟'}
          </Text>
        </PageShell.Header>
      }
    >
      {loading ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载…</Text>
        </View>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} colorScheme={resolvedTheme} />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          <BrandHero
            colorScheme={resolvedTheme}
            eyebrow="IHUI AI"
            title={mode === 'available' ? '可用渠道公示' : '渠道状态'}
            style={{ marginBottom: rnSpacing.sm }}
          />
          {mode === 'available'
            ? available.map((row) => (
                <View
                  key={row.providerCode}
                  style={[
                    styles.card,
                    {
                      borderWidth: STROKE_WIDTH.base,
                      backgroundColor: tk.surface.card,
                      borderColor: tk.stroke.subtle,
                    },
                  ]}
                >
                  <Text style={[styles.name, { color: tk.text.primary }]}>{row.channelName}</Text>
                  <Text style={[styles.line, { color: tk.text.secondary }]}>
                    {row.modelCount} 个模型
                    {row.models?.length ? `：${row.models.slice(0, 4).join('、')}` : ''}
                  </Text>
                  <Text style={[styles.line, { color: tk.text.primary }]}>
                    输入 {money(row.minInputPricePer1k)} ~ {money(row.maxInputPricePer1k)}
                    {'  '}倍率 ×{row.minMultiplier?.toFixed?.(2) ?? '-'} ~ ×
                    {row.maxMultiplier?.toFixed?.(2) ?? '-'}
                  </Text>
                </View>
              ))
            : status.map((row) => (
                <View
                  key={row.providerCode}
                  style={[
                    styles.card,
                    {
                      borderWidth: STROKE_WIDTH.base,
                      backgroundColor: tk.surface.card,
                      borderColor: tk.stroke.subtle,
                    },
                  ]}
                >
                  <View style={styles.rowHead}>
                    <Text style={[styles.name, { color: tk.text.primary }]}>{row.displayName}</Text>
                    <Text style={[styles.badge, { color: STATUS_COLOR[row.status] }]}>
                      {STATUS_TEXT[row.status]}
                    </Text>
                  </View>
                  <Text style={[styles.line, { color: tk.text.secondary }]}>
                    {row.modelCount} 个模型 · 平均延迟 {row.latencyMs?.avg ?? '-'}ms · p95{' '}
                    {row.latencyMs?.p95 ?? '-'}ms
                  </Text>
                  <Text style={[styles.line, { color: tk.text.secondary }]}>
                    最近检查：{relativeTime(row.lastCheckedAt)}
                  </Text>
                </View>
              ))}
        </ScrollView>
      )}
    </PageShell>
  )
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  head: { paddingHorizontal: rnSpacing.lg, paddingBottom: rnSpacing.sm, gap: rnSpacing.sm },
  title: {
    fontSize: rnType.headline.size,
    lineHeight: rnType.headline.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  subtitle: { fontSize: rnType.bodySm.size },
  list: { paddingBottom: rnSpacingFor.pageBottom, gap: rnSpacing['sm-loose'] },
  card: {
    borderRadius: rnRadiusFor.card,
    padding: rnSpacing['md-loose'],
    gap: rnSpacing['xs-loose'],
  },
  rowHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: rnSpacing.sm,
  },
  name: {
    fontSize: rnType.strong.size,
    lineHeight: rnType.strong.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    flex: 1,
  },
  badge: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  line: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing['sm-loose'] },
  hint: { fontSize: rnType.body.size },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
