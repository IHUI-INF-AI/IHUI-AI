// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AiOrchestrationScreen — AI 编排监控台(原生)。
 *
 * 对应 Web `/orchestration`:运行状态、事件/决策统计、支柱健康、预置 playbook 与最近事件。
 * 数据经 api 的 `/api/orchestration/*` 透传 ai-service,不走 WebView。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchText } from '@ihui/api-client'
import { BrandHero, EmptyState, PageShell, getTokens } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Button, Loading } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface PillarHealth {
  event_count: number
  success: number
  failed: number
  health: string
}

interface Dashboard {
  status: {
    running: boolean
    event_count: number
    decision_count: number
    playbook_states: Record<string, boolean>
    redis_mode: boolean
  }
  event_stats: { window_hours: number; total_events: number; by_type: Record<string, unknown> }
  decision_stats: {
    total_decisions: number
    completed: number
    failed: number
    success_rate: number
    avg_duration_ms: number
  }
  playbooks: Array<{ id: string; name: string; trigger: string; enabled: boolean }>
  pillar_health: Record<string, PillarHealth>
}

interface HubEvent {
  event_type: string
  source_pillar: string
  timestamp: string
  severity?: string
}

const PILLAR_LABELS: Record<string, string> = {
  rules: '规则',
  hook: 'Hook',
  spec: '规格',
  context: '上下文',
  subagent: '子代理',
  terminal: '终端',
  budget: '预算',
}

async function requestJson<T>(path: string): Promise<T> {
  const text = await fetchText(path)
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new Error('服务返回的不是 JSON')
  }
  if (json && typeof json === 'object') {
    const record = json as Record<string, unknown>
    if (record.success === false) {
      throw new Error(typeof record.error === 'string' ? record.error : '请求失败')
    }
    if (record.code !== undefined && record.code !== 0) {
      throw new Error(typeof record.message === 'string' ? record.message : '编排服务返回错误')
    }
    if (record.data !== undefined) return record.data as T
  }
  return json as T
}

export function AiOrchestrationScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const [dashboard, setDashboard] = useState<Dashboard | null>(null)
  const [events, setEvents] = useState<HubEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [dash, ev] = await Promise.all([
        requestJson<Dashboard>('/api/orchestration/dashboard'),
        requestJson<HubEvent[]>('/api/orchestration/events?limit=20'),
      ])
      setDashboard(dash)
      setEvents(Array.isArray(ev) ? ev : [])
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const successRate = dashboard
    ? dashboard.status.decision_count > 0
      ? Math.round((dashboard.decision_stats.completed / dashboard.status.decision_count) * 100)
      : Math.round((dashboard.decision_stats.success_rate ?? 0) * 100)
    : 0

  return (
    <PageShell
      title="AI 编排监控"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView contentContainerStyle={styles.body}>
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title="AI 编排监控"
          style={{ marginBottom: rnSpacing.sm }}
        />
        <Text style={[styles.lead, { color: tk.text.secondary }]}>
          看编排中心是否在跑、最近处理了多少事件与决策，以及各支柱的健康度。
        </Text>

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

        {dashboard ? (
          <>
            <View
              style={[
                styles.card,
                {
                  borderWidth: STROKE_WIDTH.base,
                  backgroundColor: tk.surface.card,
                  borderColor: tk.line.container,
                },
              ]}
            >
              <View style={styles.headRow}>
                <Text style={[styles.cardTitle, { color: tk.text.primary }]}>
                  {t('eduAi.orch.status')}
                </Text>
                <Text
                  style={{
                    color: dashboard.status.running ? tk.success.deepText : tk.danger.DEFAULT,
                  }}
                >
                  {dashboard.status.running ? '运行中' : '已停止'}
                </Text>
              </View>
              <Metric label="事件总数" value={String(dashboard.status.event_count)} tk={tk} />
              <Metric label="决策总数" value={String(dashboard.status.decision_count)} tk={tk} />
              <Metric label="决策成功率" value={`${successRate}%`} tk={tk} />
              <Metric
                label="平均耗时"
                value={`${dashboard.decision_stats.avg_duration_ms} ms`}
                tk={tk}
              />
              <Metric
                label="Redis 模式"
                value={dashboard.status.redis_mode ? '开启' : '关闭'}
                tk={tk}
              />
            </View>

            <View
              style={[
                styles.card,
                {
                  borderWidth: STROKE_WIDTH.base,
                  backgroundColor: tk.surface.card,
                  borderColor: tk.line.container,
                },
              ]}
            >
              <Text style={[styles.cardTitle, { color: tk.text.primary }]}>支柱健康</Text>
              {Object.entries(dashboard.pillar_health).map(([key, value]) => (
                <View key={key} style={styles.row}>
                  <Text style={{ color: tk.text.primary }}>{PILLAR_LABELS[key] ?? key}</Text>
                  <Text
                    style={{
                      color:
                        value.health === 'healthy'
                          ? tk.success.deepText
                          : value.health === 'degraded'
                            ? tk.warning.amberText
                            : tk.text.secondary,
                    }}
                  >
                    {value.event_count} 事件 / 失败 {value.failed}
                  </Text>
                </View>
              ))}
            </View>

            <View
              style={[
                styles.card,
                {
                  borderWidth: STROKE_WIDTH.base,
                  backgroundColor: tk.surface.card,
                  borderColor: tk.line.container,
                },
              ]}
            >
              <Text style={[styles.cardTitle, { color: tk.text.primary }]}>预置 Playbook</Text>
              {dashboard.playbooks.length === 0 ? (
                <EmptyState
                  bare
                  title="暂无预置剧本。"
                  bareSize="body"
                  bareTone="secondary"
                  barePadding="none"
                  colorScheme={resolvedTheme}
                />
              ) : null}
              {dashboard.playbooks.map((playbook) => (
                <View key={playbook.id} style={styles.row}>
                  <Text style={{ color: tk.text.primary }}>{playbook.name}</Text>
                  <Text
                    style={{ color: playbook.enabled ? tk.success.deepText : tk.text.tertiary }}
                  >
                    {playbook.enabled ? '启用' : '停用'}
                  </Text>
                </View>
              ))}
            </View>

            <View
              style={[
                styles.card,
                {
                  borderWidth: STROKE_WIDTH.base,
                  backgroundColor: tk.surface.card,
                  borderColor: tk.line.container,
                },
              ]}
            >
              <Text style={[styles.cardTitle, { color: tk.text.primary }]}>最近事件</Text>
              {events.length === 0 ? (
                <Text style={{ color: tk.text.secondary }}>最近没有事件。</Text>
              ) : null}
              {events.map((event, index) => (
                <View key={`${event.timestamp}-${index}`} style={styles.event}>
                  <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>
                    {event.event_type}
                  </Text>
                  <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                    {PILLAR_LABELS[event.source_pillar] ?? event.source_pillar} · {event.timestamp}
                  </Text>
                </View>
              ))}
            </View>
          </>
        ) : null}

        <Button variant="secondary" size="sm" onPress={() => void load()}>
          刷新状态
        </Button>
      </ScrollView>
    </PageShell>
  )
}

function Metric({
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
      <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.md,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  lead: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  card: { borderRadius: rnRadius.lg, gap: rnSpacing.xs, padding: rnSpacing.md },
  cardTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  headRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  event: { gap: rnSpacing['2xs'], paddingVertical: rnSpacing.xs },
  banner: { borderRadius: rnRadius.md, padding: rnSpacing.sm },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
