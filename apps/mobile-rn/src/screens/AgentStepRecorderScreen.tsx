// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AgentStepRecorderScreen — 步骤录制回看(原生)。
 *
 * 对应 Web `/agent-step-recorder`:输入 run_id → 聚合指标 + 时间序步骤列表(分页)。
 * 端点 `/api/agent-recorder/runs/:id/{metrics,steps}` 经 api 透传 ai-service。
 */
import { useCallback, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { GlassPage, getTokens } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { Tappable, Loading, Input } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

const PAGE_SIZE = 20

interface RunStep {
  step_index: number
  type: 'tool' | 'message' | 'plan'
  tool_name: string
  input_summary: string
  result_summary: string
  status: 'ok' | 'error'
  tokens: number
  duration_ms: number
  cost: number
  at: string
}

interface RunStepsResult {
  list: RunStep[]
  total: number
  page: number
  pageSize: number
}

interface RunMetrics {
  step_count: number
  ok_count: number
  error_count: number
  total_tokens: number
  total_duration_ms: number
  total_cost: number
}

export function AgentStepRecorderScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const [runId, setRunId] = useState('')
  const [metrics, setMetrics] = useState<RunMetrics | null>(null)
  const [steps, setSteps] = useState<RunStep[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadPage = useCallback(
    async (targetPage: number, id: string) => {
      const res = await fetchApi<RunStepsResult>(
        `/api/agent-recorder/runs/${encodeURIComponent(id)}/steps?page=${targetPage}&page_size=${PAGE_SIZE}`,
      )
      if (!res.success) throw new Error(res.error || '步骤加载失败')
      const data = res.data
      const list = Array.isArray(data?.list) ? data.list : []
      setSteps((prev) => (targetPage === 1 ? list : [...prev, ...list]))
      setTotal(data?.total ?? list.length)
      setPage(targetPage)
    },
    [],
  )

  const load = useCallback(async () => {
    const id = runId.trim()
    if (!id) {
      setError('请先填运行 ID')
      return
    }
    setLoading(true)
    setError(null)
    setMetrics(null)
    setSteps([])
    try {
      const m = await fetchApi<RunMetrics>(
        `/api/agent-recorder/runs/${encodeURIComponent(id)}/metrics`,
      )
      if (!m.success) throw new Error(m.error || '指标加载失败')
      setMetrics(m.data ?? null)
      await loadPage(1, id)
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [runId, loadPage])

  const loadMore = useCallback(async () => {
    const id = runId.trim()
    if (!id || steps.length >= total) return
    setLoading(true)
    try {
      await loadPage(page + 1, id)
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [loadPage, page, runId, steps.length, total])

  return (
    <GlassPage
      title="步骤回看"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={[styles.lead, { color: tk.text.secondary }]}>
          填运行 ID 看这次运行做了什么：每步工具、成败、token 与耗时。
        </Text>

        <View style={[styles.card, { backgroundColor: tk.surface.card, borderColor: tk.stroke.default }]}>
          <Text style={[styles.cardTitle, { color: tk.text.primary }]}>运行 ID</Text>
          <Input plain
            value={runId}
            onChangeText={setRunId}
            placeholder="run_id"
            placeholderTextColor={tk.text.tertiary}
            autoCapitalize="none"
            autoCorrect={false}
            style={[
              styles.input,
              {
                borderColor: tk.stroke.default,
                color: tk.text.primary,
                backgroundColor: tk.surface.inputBg,
              },
            ]}
          />
          <Tappable
            onPress={() => void load()}
            style={[styles.action, { backgroundColor: tk.brand.cta, borderColor: tk.brand.cta }]}
          >
            <Text style={{ color: tk.brand.ctaForeground }}>
              {loading ? '加载中…' : '加载运行'}
            </Text>
          </Tappable>
        </View>

        {error ? (
          <View style={[styles.banner, { backgroundColor: tk.surface.card, borderColor: tk.danger.DEFAULT }]}>
            <Text style={{ color: tk.danger.deepText }}>{error}</Text>
          </View>
        ) : null}
        {loading ? <Loading size={20} color={tk.brand.DEFAULT} /> : null}

        {metrics ? (
          <View style={[styles.card, { backgroundColor: tk.surface.card, borderColor: tk.stroke.default }]}>
            <Text style={[styles.cardTitle, { color: tk.text.primary }]}>聚合指标</Text>
            <Row label="步骤数" value={String(metrics.step_count)} tk={tk} />
            <Row label="成功 / 失败" value={`${metrics.ok_count} / ${metrics.error_count}`} tk={tk} />
            <Row label="总 Token" value={String(metrics.total_tokens)} tk={tk} />
            <Row label="总耗时" value={`${metrics.total_duration_ms} ms`} tk={tk} />
            <Row label="总成本" value={`$${metrics.total_cost.toFixed(4)}`} tk={tk} />
          </View>
        ) : null}

        {steps.map((step) => (
          <View
            key={`${step.step_index}-${step.at}`}
            style={[styles.step, { backgroundColor: tk.surface.card, borderColor: tk.stroke.default }]}
          >
            <View style={styles.headRow}>
              <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>
                #{step.step_index} {step.tool_name || step.type}
              </Text>
              <Text
                style={{
                  color: step.status === 'ok' ? tk.success.deepText : tk.danger.DEFAULT,
                  fontSize: rnType.caption.size,
                }}
              >
                {step.status === 'ok' ? '成功' : '失败'}
              </Text>
            </View>
            {step.input_summary ? (
              <Text style={{ color: tk.text.secondary, fontSize: rnType.caption.size }} numberOfLines={3}>
                入参：{step.input_summary}
              </Text>
            ) : null}
            {step.result_summary ? (
              <Text style={{ color: tk.text.secondary, fontSize: rnType.caption.size }} numberOfLines={3}>
                结果：{step.result_summary}
              </Text>
            ) : null}
            <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
              {step.tokens} tokens · {step.duration_ms} ms · ${step.cost.toFixed(4)} · {step.at}
            </Text>
          </View>
        ))}

        {steps.length > 0 ? (
          <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
            已加载 {steps.length} / {total} 步
          </Text>
        ) : null}

        {steps.length > 0 && steps.length < total ? (
          <Tappable
            onPress={() => void loadMore()}
            style={[styles.action, { backgroundColor: tk.surface.muted, borderColor: tk.stroke.default }]}
          >
            <Text style={{ color: tk.text.primary }}>加载更多</Text>
          </Tappable>
        ) : null}
      </ScrollView>
    </GlassPage>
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
      <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>{value}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { gap: rnSpacing.md, padding: rnSpacing.lg, paddingBottom: rnSpacing['4xl'] },
  lead: { fontSize: rnType.bodySm.size, lineHeight: 20 },
  card: { borderRadius: rnRadiusFor.card, borderWidth: 1, gap: rnSpacing.xs, padding: rnSpacing.md },
  cardTitle: { fontSize: rnType.body.size, fontWeight: FONT_WEIGHTS.semibold },
  input: {
    borderRadius: rnRadiusFor.control,
    borderWidth: 1,
    fontSize: rnType.bodySm.size,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  headRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  step: { borderRadius: rnRadiusFor.card, borderWidth: 1, gap: rnSpacing['2xs'], padding: rnSpacing.sm },
  banner: { borderRadius: rnRadius.md, borderWidth: 1, padding: rnSpacing.sm },
  action: {
    alignItems: 'center',
    borderRadius: rnRadiusFor.control,
    borderWidth: 1,
    paddingVertical: rnSpacing.xs,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
