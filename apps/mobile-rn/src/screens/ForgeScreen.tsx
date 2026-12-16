// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ForgeScreen — 锻造台（原生）。
 *
 * 对应 Web `/forge`：forge 流水线的运行台账。三个端点与 Web 同源（经 api 透传到
 * ai-service）：`/api/forge/metrics`、`/api/forge/runs?limit=20`、`/api/forge/runs/{id}`；
 * 发起新锻造走 `POST /api/forge/runs` + `POST /api/forge/runs/{id}/execute`（与 Web 同参）。
 * 手机端可看总量、看运行列表与阶段明细、发起新锻造并继续未完成运行。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { PageShell, getTokens } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnSpacing, rnType, rnRadiusFor, rnSpacingFor } from '@ihui/design-tokens'
import { Input, Refreshable, Tappable } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface RunProgress {
  stages_done?: number
  stages_total?: number
  percent?: number
}

interface RunSummary {
  run_id: string
  title: string
  template: string
  status: string
  current_stage: string
  round: number
  progress?: RunProgress
  created_at: string
}

interface StageState {
  key: string
  name: string
  agent: string
  status: string
  verdict: string
  round: number
}

interface RunDetail {
  run?: RunSummary
  stages?: StageState[]
}

interface Metrics {
  total_runs?: number
  running?: number
  succeeded?: number
  failed?: number
  avg_duration_ms?: number
}

export function ForgeScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [runs, setRuns] = useState<RunSummary[]>([])
  const [detail, setDetail] = useState<RunDetail | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [objective, setObjective] = useState('')
  const [title, setTitle] = useState('')
  const [template, setTemplate] = useState<'standard' | 'quick'>('standard')
  const [maxRounds, setMaxRounds] = useState(2)
  const [submitting, setSubmitting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [metricsRes, runsRes] = await Promise.all([
        fetchApi<Metrics>('/api/forge/metrics'),
        fetchApi<RunSummary[]>('/api/forge/runs?limit=20'),
      ])
      if (!metricsRes.success) throw new Error(metricsRes.error || '指标接口返回失败')
      setMetrics(metricsRes.data ?? null)
      setRuns(runsRes.success && Array.isArray(runsRes.data) ? runsRes.data : [])
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const openRun = useCallback(async (id: string) => {
    setSelectedId(id)
    setDetail(null)
    setError(null)
    try {
      const res = await fetchApi<RunDetail>(`/api/forge/runs/${id}`)
      if (!res.success) throw new Error(res.error || '运行详情返回失败')
      setDetail(res.data ?? null)
    } catch (e) {
      setError(e instanceof Error ? e.message : '详情加载失败')
    }
  }, [])

  const startRun = useCallback(async () => {
    const goal = objective.trim()
    if (!goal) {
      setError('请先填写锻造目标')
      return
    }
    if (submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const created = await fetchApi<RunDetail & { run_id?: string }>('/api/forge/runs', {
        method: 'POST',
        body: JSON.stringify({
          objective: goal,
          title: title.trim(),
          template,
          max_rounds: maxRounds,
        }),
      })
      if (!created.success || !created.data) {
        throw new Error(created.error || '发起锻造失败')
      }
      const runId = created.data.run_id ?? created.data.run?.run_id
      if (!runId) throw new Error('发起成功但未返回运行编号')
      setObjective('')
      setTitle('')
      await fetchApi(`/api/forge/runs/${runId}/execute`, {
        method: 'POST',
        body: JSON.stringify({ wait: false }),
      })
      setSelectedId(runId)
      await load()
      await openRun(runId)
    } catch (e) {
      setError(e instanceof Error ? e.message : '发起锻造失败')
    } finally {
      setSubmitting(false)
    }
  }, [maxRounds, objective, openRun, load, submitting, template, title])

  const resumeRun = useCallback(async () => {
    if (!selectedId || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetchApi(`/api/forge/runs/${selectedId}/execute`, {
        method: 'POST',
        body: JSON.stringify({ wait: false }),
      })
      if (!res.success) throw new Error(res.error || '继续运行失败')
      await load()
      await openRun(selectedId)
    } catch (e) {
      setError(e instanceof Error ? e.message : '继续运行失败')
    } finally {
      setSubmitting(false)
    }
  }, [load, openRun, selectedId, submitting])

  const card = { backgroundColor: tk.surface.card, borderColor: tk.stroke.default, borderWidth: 1 }
  // 分割线(最近运行/阶段行)宽度与颜色同源,不再落 RN 默认黑
  const rowDivider = { borderTopWidth: 1, borderColor: tk.stroke.subtle }
  const caption = { color: tk.text.tertiary, fontSize: rnType.caption.size }
  const body = { color: tk.text.primary, fontSize: rnType.bodySm.size }

  return (
    <PageShell
      title="锻造台"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView
        contentContainerStyle={styles.body}
        refreshControl={<Refreshable refreshing={loading} onRefresh={() => void load()} />}
      >
        {error ? (
          <View style={[styles.card, card, { borderColor: tk.danger.DEFAULT }]}>
            <Text style={{ ...body, color: tk.danger.deepText }}>{error}</Text>
            <Text style={caption}>锻造台依赖 ai-service（8803）在线；离线时本页取不到数据。</Text>
          </View>
        ) : null}

        <View style={styles.grid}>
          {[
            { label: '总运行', value: metrics?.total_runs },
            { label: '进行中', value: metrics?.running },
            { label: '成功', value: metrics?.succeeded },
            { label: '失败', value: metrics?.failed },
          ].map((item) => (
            <View key={item.label} style={[styles.statCard, card]}>
              <Text style={caption}>{item.label}</Text>
              <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>
                {item.value === undefined || item.value === null ? '—' : String(item.value)}
              </Text>
            </View>
          ))}
        </View>

        <View style={[styles.card, card]}>
          <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>最近运行</Text>
          {runs.length === 0 && !loading ? <Text style={caption}>还没有运行记录。</Text> : null}
          {runs.map((run) => (
            <Tappable
              key={run.run_id}
              onPress={() => void openRun(run.run_id)}
              style={[
                styles.row,
                {
                  borderTopWidth: 1,
                  borderColor: selectedId === run.run_id ? tk.stroke.selected : tk.stroke.subtle,
                },
              ]}
            >
              <Text style={body} numberOfLines={1}>
                {run.title || run.run_id}
              </Text>
              <Text style={caption} numberOfLines={1}>
                {run.status} · 阶段 {run.current_stage} · 第 {run.round} 轮 ·{' '}
                {(run.created_at || '').slice(0, 19).replace('T', ' ')}
              </Text>
            </Tappable>
          ))}
        </View>

        <View style={[styles.card, card]}>
          <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>发起新锻造</Text>
          <Input
            plain
            value={objective}
            onChangeText={setObjective}
            placeholder="这次要锻造什么目标？"
            placeholderTextColor={tk.text.tertiary}
            multiline
            textAlignVertical="top"
            style={[
              styles.input,
              styles.objectiveInput,
              {
                backgroundColor: tk.surface.inputBg,
                borderColor: tk.stroke.field,
                borderWidth: 1,
                color: tk.text.primary,
              },
            ]}
          />
          <Input
            plain
            value={title}
            onChangeText={setTitle}
            placeholder="运行标题（可选）"
            placeholderTextColor={tk.text.tertiary}
            style={[
              styles.input,
              {
                backgroundColor: tk.surface.inputBg,
                borderColor: tk.stroke.field,
                borderWidth: 1,
                color: tk.text.primary,
              },
            ]}
          />
          <View style={styles.chips}>
            {(
              [
                { key: 'standard', label: '标准模板' },
                { key: 'quick', label: '快速模板' },
              ] as const
            ).map((item) => {
              const on = template === item.key
              return (
                <Tappable
                  key={item.key}
                  onPress={() => setTemplate(item.key)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: on ? tk.brand.cta : tk.surface.card,
                      borderColor: on ? tk.brand.cta : tk.stroke.default,
                      borderWidth: 1,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: on ? tk.brand.ctaForeground : tk.text.secondary,
                      fontSize: rnType.caption.size,
                    }}
                  >
                    {item.label}
                  </Text>
                </Tappable>
              )
            })}
            {[1, 2, 3, 4, 5, 6].map((round) => {
              const on = maxRounds === round
              return (
                <Tappable
                  key={round}
                  onPress={() => setMaxRounds(round)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: on ? tk.brand.cta : tk.surface.card,
                      borderColor: on ? tk.brand.cta : tk.stroke.default,
                      borderWidth: 1,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: on ? tk.brand.ctaForeground : tk.text.secondary,
                      fontSize: rnType.caption.size,
                    }}
                  >
                    {round} 轮
                  </Text>
                </Tappable>
              )
            })}
          </View>
          <Tappable
            onPress={() => void startRun()}
            disabled={submitting}
            style={[
              styles.primaryBtn,
              { backgroundColor: tk.brand.cta, borderColor: tk.brand.cta, borderWidth: 1 },
            ]}
          >
            <Text style={{ color: tk.brand.ctaForeground, fontSize: rnType.caption.size }}>
              {submitting ? '提交中…' : '发起锻造'}
            </Text>
          </Tappable>
        </View>

        {selectedId ? (
          <View style={[styles.card, card]}>
            <View style={styles.detailHead}>
              <Text style={{ ...body, fontWeight: FONT_WEIGHTS.semibold }}>运行阶段</Text>
              <Tappable
                onPress={() => void resumeRun()}
                disabled={submitting}
                style={[styles.tinyBtn, { borderColor: tk.stroke.default, borderWidth: 1 }]}
              >
                <Text style={{ color: tk.text.secondary, fontSize: rnType.caption.size }}>
                  继续执行
                </Text>
              </Tappable>
            </View>
            {detail === null ? (
              <Text style={caption}>正在读取…</Text>
            ) : (detail.stages ?? []).length === 0 ? (
              <Text style={caption}>这次运行还没有阶段记录。</Text>
            ) : (
              (detail.stages ?? []).map((stage) => (
                <View key={stage.key} style={[styles.row, rowDivider]}>
                  <Text style={body} numberOfLines={1}>
                    {stage.name || stage.key}
                  </Text>
                  <Text style={caption} numberOfLines={1}>
                    {stage.status} · {stage.agent} · 裁决 {stage.verdict || '—'} · 第 {stage.round}{' '}
                    轮
                  </Text>
                </View>
              ))
            )}
          </View>
        ) : null}

        <Text style={caption}>
          发起后会自动进入执行队列；可在运行详情里查看各阶段进度，未完成的运行可点「继续执行」。
        </Text>
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.sm,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['2xs'] },
  statCard: {
    borderRadius: rnRadiusFor.card,
    gap: rnSpacing['2xs'],
    minWidth: 104,
    padding: rnSpacing.md,
  },
  card: { borderRadius: rnRadiusFor.card, gap: rnSpacing.xs, padding: rnSpacing.md },
  row: { gap: rnSpacing['2xs'], paddingVertical: rnSpacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['2xs'] },
  chip: {
    borderRadius: rnRadiusFor.chip,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
  },
  input: {
    borderRadius: rnRadiusFor.control,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing.xs,
  },
  objectiveInput: { minHeight: 72, textAlignVertical: 'top' },
  primaryBtn: {
    alignItems: 'center',
    borderRadius: rnRadiusFor.control,
    justifyContent: 'center',
    paddingVertical: rnSpacing.sm,
  },
  detailHead: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  tinyBtn: {
    borderRadius: rnRadiusFor.control,
    paddingHorizontal: rnSpacing.sm,
    paddingVertical: rnSpacing['2xs'],
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
