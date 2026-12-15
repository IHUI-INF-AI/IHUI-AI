// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AgentCanvasScreen — 画布 DAG 运行台(原生)。
 *
 * 对应 Web `/agent-canvas` 的「整图执行」能力:Web 端拖拽编排留在桌面,
 * App 端承担落地运行 —— 粘贴/编辑 DAG JSON(格式与 Web 持久化一致:version/nodes/edges),
 * 提交 `POST /api/agent-canvas/run` 拿到 runId,再到任务进度屏看执行。
 */
import { useCallback, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { PageShell, getTokens } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnSpacing, rnType, rnRadiusFor, rnSpacingFor } from '@ihui/design-tokens'
import { Button, Input } from '@ihui/ui-native'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

const SAMPLE_DAG = JSON.stringify(
  {
    version: 1,
    nodes: [
      {
        id: 'n1',
        type: 'agent',
        name: '规划',
        params: { prompt: '拆解任务为可执行步骤' },
        position: { x: 0, y: 0 },
      },
      {
        id: 'n2',
        type: 'tool',
        name: '检索',
        params: { tool: 'file_search' },
        position: { x: 240, y: 0 },
      },
    ],
    edges: [{ id: 'e1', source: 'n1', target: 'n2' }],
  },
  null,
  2,
)

interface CanvasDagShape {
  version: 1
  nodes: Array<{
    id: string
    type: string
    name: string
    params: Record<string, unknown>
    position: { x: number; y: number }
  }>
  edges: Array<{ id: string; source: string; target: string }>
}

function parseDag(text: string): CanvasDagShape {
  const parsed: unknown = JSON.parse(text)
  if (!parsed || typeof parsed !== 'object') throw new Error('DAG 必须是 JSON 对象')
  const dag = parsed as Partial<CanvasDagShape>
  if (!Array.isArray(dag.nodes) || dag.nodes.length === 0) throw new Error('nodes 不能为空')
  if (!Array.isArray(dag.edges)) throw new Error('edges 必须是数组')
  const ids = new Set<string>()
  for (const node of dag.nodes) {
    if (!node?.id || !node?.type) throw new Error('每个节点都要有 id 与 type')
    if (ids.has(node.id)) throw new Error(`节点 id 重复:${node.id}`)
    ids.add(node.id)
  }
  for (const edge of dag.edges) {
    if (!ids.has(edge.source) || !ids.has(edge.target)) throw new Error('边引用了不存在的节点')
  }
  return dag as CanvasDagShape
}

export function AgentCanvasScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])

  const [dagText, setDagText] = useState(SAMPLE_DAG)
  const [input, setInput] = useState('')
  const [runId, setRunId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const run = useCallback(async () => {
    setBusy(true)
    setError(null)
    setRunId(null)
    try {
      const dag = parseDag(dagText)
      const res = await fetchApi<{ runId: string }>('/api/agent-canvas/run', {
        method: 'POST',
        body: JSON.stringify({ dag, input: input.trim() || undefined }),
      })
      if (!res.success) throw new Error(res.error || '运行失败')
      if (!res.data?.runId) throw new Error('服务端没有返回 runId')
      setRunId(res.data.runId)
    } catch (e) {
      setError(e instanceof Error ? e.message : '运行失败')
    } finally {
      setBusy(false)
    }
  }, [dagText, input])

  return (
    <PageShell
      title="画布运行"
      onBack={() => navigation.goBack()}
      backLabel="返回"
      colorScheme={resolvedTheme}
    >
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={[styles.lead, { color: tk.text.secondary }]}>
          桌面端负责拖拽编排;这里提交同一份 DAG(version / nodes / edges)执行,拿到 runId
          后去任务进度看结果。
        </Text>

        <View style={styles.row}>
          <Button variant="outline" size="sm" onPress={() => setDagText(SAMPLE_DAG)}>
            插入示例
          </Button>
          <Button variant="default" size="sm" disabled={busy} onPress={() => void run()}>
            {busy ? '运行中…' : '运行'}
          </Button>
        </View>

        <Text style={[styles.label, { color: tk.text.secondary }]}>DAG JSON</Text>
        <Input
          plain
          multiline
          value={dagText}
          onChangeText={setDagText}
          autoCapitalize="none"
          autoCorrect={false}
          style={[
            styles.input,
            styles.mono,
            {
              backgroundColor: tk.surface.inputBg,
              borderColor: tk.stroke.field,
              color: tk.text.primary,
            },
          ]}
        />

        <Text style={[styles.label, { color: tk.text.secondary }]}>初始输入(可选)</Text>
        <Input
          plain
          multiline
          value={input}
          onChangeText={setInput}
          placeholder="整图执行的输入文本"
          placeholderTextColor={tk.text.tertiary}
          style={[
            styles.input,
            {
              backgroundColor: tk.surface.inputBg,
              borderColor: tk.stroke.field,
              color: tk.text.primary,
            },
          ]}
        />

        {error ? (
          <View
            style={[
              styles.banner,
              { backgroundColor: tk.surface.card, borderColor: tk.danger.DEFAULT },
            ]}
          >
            <Text style={{ color: tk.danger.deepText }}>{error}</Text>
          </View>
        ) : null}

        {runId ? (
          <View
            style={[
              styles.card,
              { backgroundColor: tk.surface.card, borderColor: tk.stroke.default },
            ]}
          >
            <Text
              style={{
                color: tk.text.primary,
                fontSize: rnType.bodySm.size,
                fontWeight: FONT_WEIGHTS.semibold,
              }}
            >
              已提交运行
            </Text>
            <Text selectable style={{ color: tk.text.secondary, fontSize: rnType.caption.size }}>
              runId:{runId}
            </Text>
            <Button
              variant="outline"
              size="sm"
              onPress={() => navigation.navigate('AgentPlanProgress')}
            >
              去看任务进度
            </Button>
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  body: {
    gap: rnSpacing.md,
    paddingHorizontal: rnSpacingFor.pagePadX,
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
  },
  lead: { fontSize: rnType.bodySm.size, lineHeight: 20 },
  row: { flexDirection: 'row', gap: rnSpacing.sm },
  label: { fontSize: rnType.caption.size },
  input: {
    borderRadius: rnRadiusFor.control,
    borderWidth: 1,
    fontSize: rnType.bodySm.size,
    minHeight: 120,
    padding: rnSpacing.sm,
  },
  mono: { fontFamily: 'monospace', fontSize: rnType.caption.size },
  card: {
    borderRadius: rnRadiusFor.card,
    borderWidth: 1,
    gap: rnSpacing.xs,
    padding: rnSpacing.md,
  },
  banner: { borderRadius: rnRadiusFor.popover, borderWidth: 1, padding: rnSpacing.sm },
  action: {
    alignItems: 'center',
    borderRadius: rnRadiusFor.control,
    borderWidth: 1,
    flex: 1,
    paddingVertical: rnSpacing.xs,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
