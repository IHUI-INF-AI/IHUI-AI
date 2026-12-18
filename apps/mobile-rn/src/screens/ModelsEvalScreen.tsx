// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ModelsEvalScreen — 模型评测台(原生)。
 *
 * 对应 Web `/models/eval`:数据集清单 + 评测运行清单(分数/模型/耗时)。
 * 同源端点 `/api/v1/ai/eval/{datasets,runs}`,经 api 透传 ai-service;不内嵌 WebView。
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, PageShell, getTokens } from '@ihui/rn-app'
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
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface Dataset {
  name: string
  description?: string | null
  item_count?: number
  created_at?: string | null
}

interface EvalRun {
  id: string
  dataset_name: string
  model: string
  prompt_name: string
  avg_score: number
  total_duration_ms: number
  created_at: string
}

export function ModelsEvalScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [runs, setRuns] = useState<EvalRun[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [d, r] = await Promise.all([
        fetchApi<Dataset[]>('/api/v1/ai/eval/datasets'),
        fetchApi<EvalRun[]>('/api/v1/ai/eval/runs'),
      ])
      if (!d.success) throw new Error(d.error || '数据集加载失败')
      if (!r.success) throw new Error(r.error || '评测记录加载失败')
      setDatasets(Array.isArray(d.data) ? d.data : [])
      setRuns(Array.isArray(r.data) ? r.data : [])
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <PageShell
      title="模型评测"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView contentContainerStyle={styles.body}>
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title="模型评测"
          style={{ marginBottom: rnSpacing.sm }}
        />
        <Text style={[styles.lead, { color: tk.text.secondary }]}>
          看现有评测数据集与历史运行结果（平均分、模型、耗时）。
        </Text>

        {error ? (
          <View
            style={[
              styles.banner,
              {
                borderWidth: STROKE_WIDTH.base,
                backgroundColor: tk.surface.card,
                borderColor: tk.stroke.danger,
              },
            ]}
          >
            <Text style={{ color: tk.danger.deepText }}>{error}</Text>
          </View>
        ) : null}
        {loading ? <Loading size={ICON_SIZES.xl} color={tk.brand.DEFAULT} /> : null}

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
            数据集（{datasets.length}）
          </Text>
          {datasets.length === 0 && !loading ? (
            <Text style={{ color: tk.text.secondary }}>还没有评测数据集。</Text>
          ) : null}
          {datasets.map((dataset) => (
            <View key={dataset.name} style={styles.item}>
              <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>
                {dataset.name}
              </Text>
              <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                {dataset.item_count ?? 0} 条 · {dataset.description || '无描述'}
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
              borderColor: tk.stroke.default,
            },
          ]}
        >
          <Text style={[styles.cardTitle, { color: tk.text.primary }]}>
            评测运行（{runs.length}）
          </Text>
          {runs.length === 0 && !loading ? (
            <Text style={{ color: tk.text.secondary }}>还没有评测运行记录。</Text>
          ) : null}
          {runs.map((run) => {
            const score = Number(run.avg_score ?? 0)
            const tone =
              score >= 0.8
                ? tk.success.deepText
                : score >= 0.5
                  ? tk.warning.amberText
                  : tk.danger.DEFAULT
            return (
              <View key={run.id} style={styles.item}>
                <View style={styles.headRow}>
                  <Text style={{ color: tk.text.primary, fontSize: rnType.bodySm.size }}>
                    {run.dataset_name} × {run.model}
                  </Text>
                  <Text style={{ color: tone, fontSize: rnType.bodySm.size }}>
                    {(score * 100).toFixed(0)} 分
                  </Text>
                </View>
                <Text style={{ color: tk.text.tertiary, fontSize: rnType.caption.size }}>
                  Prompt：{run.prompt_name || '-'} · {(run.total_duration_ms / 1000).toFixed(1)}s ·{' '}
                  {run.created_at}
                </Text>
              </View>
            )
          })}
        </View>

        <Button variant="secondary" size="sm" onPress={() => void load()}>
          刷新
        </Button>
      </ScrollView>
    </PageShell>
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
  item: { gap: rnSpacing['2xs'], paddingVertical: rnSpacing['2xs'] },
  headRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  banner: { borderRadius: rnRadius.md, padding: rnSpacing.sm },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
