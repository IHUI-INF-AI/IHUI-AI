// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AgentTimelineScreen — 全活动时间线回放(原生)。
 *
 * 对应 Web `/agent-timeline`:输入 session_id → `GET /api/timeline`(经 api 透传 ai-service),
 * 一次拿五类活动(step / compaction / checkpoint / cost / injection),按时间序原生列表呈现。
 */
import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { PageShell, getTokens } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { cardSurface, Button, Loading, Input } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface TimelineEvent {
  kind: 'step' | 'compaction' | 'checkpoint' | 'cost' | 'injection'
  at: number
  at_iso: string
  title: string
  subtitle: string
  status: string
  ref_id: string
}

interface TimelineData {
  events: TimelineEvent[]
  summary: {
    total_cost_usd?: number
    total_tokens?: number
    window?: { start?: string | null; end?: string | null }
  }
}

const KIND_LABELS: Record<TimelineEvent['kind'], string> = {
  step: '步骤',
  compaction: '上下文压缩',
  checkpoint: '检查点',
  cost: '成本',
  injection: '注入',
}

const KIND_COLORS: Record<TimelineEvent['kind'], 'brand' | 'success' | 'warning'> = {
  step: 'brand',
  compaction: 'warning',
  checkpoint: 'success',
  cost: 'brand',
  injection: 'warning',
}

interface RecentSession {
  session_id: string
  total: number
  at: string
}

const RECENT_KEY = 'agentTimeline.recent.v1'

async function readRecentSessions(): Promise<RecentSession[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_KEY)
    const arr: unknown = raw ? JSON.parse(raw) : []
    if (!Array.isArray(arr)) return []
    return arr
      .filter(
        (item): item is RecentSession =>
          !!item &&
          typeof item === 'object' &&
          typeof (item as RecentSession).session_id === 'string' &&
          (item as RecentSession).session_id.length > 0,
      )
      .slice(0, 8)
  } catch {
    return []
  }
}

async function saveRecentSession(sessionId: string, total: number): Promise<RecentSession[]> {
  const prev = await readRecentSessions()
  const next = [
    { session_id: sessionId, total, at: new Date().toISOString() },
    ...prev.filter((r) => r.session_id !== sessionId),
  ].slice(0, 8)
  try {
    await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch {
    /* 忽略存储失败 */
  }
  return next
}

export function AgentTimelineScreen() {
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<RouteProp<RootStackParamList, 'AgentTimeline'>>()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const [sessionId, setSessionId] = useState('')
  const [recent, setRecent] = useState<RecentSession[]>([])
  const [data, setData] = useState<TimelineData | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const hydratedRef = useRef(false)

  const load = useCallback(
    async (rawSid?: string) => {
      const sid = (rawSid ?? sessionId).trim()
      if (!sid) {
        setError('请先填会话 ID')
        return
      }
      setLoading(true)
      setError(null)
      try {
        const res = await fetchApi<TimelineData>(
          `/api/timeline?session_id=${encodeURIComponent(sid)}`,
        )
        if (!res.success) throw new Error(res.error || '时间线加载失败')
        const next = res.data ?? { events: [], summary: {} }
        setData(next)
        setRecent(await saveRecentSession(sid, next.events.length))
      } catch (e) {
        setData(null)
        setError(errorMessageOr(e, '加载失败'))
      } finally {
        setLoading(false)
      }
    },
    [sessionId],
  )

  // 进入页面读取最近查看；带路由参数 sessionId 时直接拉取
  useEffect(() => {
    if (hydratedRef.current) return
    hydratedRef.current = true
    void (async () => {
      setRecent(await readRecentSessions())
      const initial = route.params?.sessionId?.trim()
      if (initial) {
        setSessionId(initial)
        await load(initial)
      }
    })()
  }, [load, route.params?.sessionId])

  const events = data?.events ?? []

  return (
    <PageShell
      title="活动时间线"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={[styles.lead, { color: tk.text.secondary }]}>
          填会话 ID 拉取整条活动链：步骤、上下文压缩、检查点、成本与注入。
        </Text>

        <View style={[styles.card, cardSurface(tk)]}>
          <Text style={[styles.cardTitle, { color: tk.text.primary }]}>会话 ID</Text>
          <Input
            plain
            value={sessionId}
            onChangeText={setSessionId}
            placeholder="session_id"
            placeholderTextColor={tk.text.tertiary}
            autoCapitalize="none"
            autoCorrect={false}
            style={[
              styles.input,
              {
                borderWidth: STROKE_WIDTH.base,
                borderColor: tk.line.container,
                color: tk.text.primary,
                backgroundColor: tk.surface.inputBg,
              },
            ]}
          />
          <Button variant="default" size="sm" onPress={() => void load()}>
            {loading ? '加载中…' : '拉取时间线'}
          </Button>
        </View>

        {recent.length > 0 ? (
          <View style={[styles.card, cardSurface(tk)]}>
            <Text style={[styles.cardTitle, { color: tk.text.primary }]}>最近查看</Text>
            {recent.map((r) => (
              <Button
                key={r.session_id}
                variant="tertiary"
                size="sm"
                onPress={() => {
                  setSessionId(r.session_id)
                  void load(r.session_id)
                }}
              >
                {`${r.session_id} · ${r.total} 条事件`}
              </Button>
            ))}
          </View>
        ) : null}

        {error ? (
          <View
            style={[
              styles.banner,
              {
                borderWidth: STROKE_WIDTH.base,
                backgroundColor: tk.surface.card,
                borderColor: tk.line.danger,
              },
            ]}
          >
            <Text style={{ color: tk.danger.deepText }}>{error}</Text>
          </View>
        ) : null}
        {loading ? <Loading size={ICON_SIZES.xl} color={tk.brand.DEFAULT} /> : null}

        {data ? (
          <View style={[styles.card, cardSurface(tk)]}>
            <Text style={[styles.cardTitle, { color: tk.text.primary }]}>汇总</Text>
            <Row label={t('agentTimeline.totalEvents')} value={String(events.length)} tk={tk} />
            <Row
              label={t('agentTimeline.totalTokens')}
              value={String(data.summary.total_tokens ?? 0)}
              tk={tk}
            />
            <Row
              label={t('agentTimeline.totalCost')}
              value={`$${(data.summary.total_cost_usd ?? 0).toFixed(4)}`}
              tk={tk}
            />
            <Row label="起始" value={data.summary.window?.start ?? '-'} tk={tk} />
            <Row label="结束" value={data.summary.window?.end ?? '-'} tk={tk} />
          </View>
        ) : null}

        {data && events.length === 0 ? (
          <Text style={{ color: tk.text.secondary }}>该会话没有记录到活动事件。</Text>
        ) : null}

        {events.map((event, index) => {
          const colorKey = KIND_COLORS[event.kind] ?? 'brand'
          const tone =
            colorKey === 'success' ? tk.success : colorKey === 'warning' ? tk.warning : tk.brand
          return (
            <View
              key={`${event.kind}-${event.at}-${index}`}
              style={[styles.event, cardSurface(tk)]}
            >
              <View style={styles.headRow}>
                <Text style={{ color: tone.DEFAULT, fontSize: rnType.caption.size }}>
                  {KIND_LABELS[event.kind] ?? event.kind}
                </Text>
                <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                  {event.at_iso}
                </Text>
              </View>
              <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>
                {event.title || event.ref_id}
              </Text>
              {event.subtitle ? (
                <Text style={{ color: tk.text.secondary, fontSize: rnType.bodySm.size }}>
                  {event.subtitle}
                </Text>
              ) : null}
              {event.status ? (
                <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                  状态：{event.status}
                </Text>
              ) : null}
            </View>
          )
        })}
      </ScrollView>
    </PageShell>
  )
}

function Row({
  label,
  value,
  tk,
}: {
  label: string
  value: string
  tk: ReturnType<typeof getTokens>
}) {
  return (
    <View style={styles.row}>
      <Text style={{ color: tk.text.secondary, fontSize: rnType.bodySm.size }}>{label}</Text>
      <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }} numberOfLines={1}>
        {value}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacingFor.cardGap,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  lead: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  card: { borderRadius: rnRadiusFor.card, gap: rnSpacing.xs, padding: rnSpacing.md },
  cardTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  input: {
    borderRadius: rnRadiusFor.control,
    fontSize: rnType.bodySm.size,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  row: { flexDirection: 'row', gap: rnSpacing.sm, justifyContent: 'space-between' },
  headRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  event: { borderRadius: rnRadiusFor.card, gap: rnSpacing['2xs'], padding: rnSpacing.sm },
  banner: { borderRadius: rnRadius.md, padding: rnSpacing.sm },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
