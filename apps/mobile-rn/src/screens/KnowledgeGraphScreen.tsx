// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * KnowledgeGraphScreen — 原生知识图谱。
 *
 * 与 Web `/knowledge-graph` 同源：GET/DELETE /api/ai/knowledge-graph/data、
 * POST /api/ai/knowledge-graph/build。移动端用实体/关系清单替代圆形画布，
 * 数据与操作完全一致（构建、清空、频次与权重展示）。
 */

import { useCallback, useEffect, useState } from 'react'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnType,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { Loading, Tappable, Input } from '@ihui/ui-native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { BackChevron, PageShell } from '@ihui/rn-app'
import { appAlert } from '../components/BottomPops'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface GraphEntity {
  id: number
  name: string
  type: string
  description?: string | null
  frequency: number
}

interface GraphRelation {
  id: number
  source_entity_id: number
  target_entity_id: number
  relation_type: string
  weight: number
}

interface GraphData {
  entities: GraphEntity[]
  relations: GraphRelation[]
  stats: { entity_count: number; relation_count: number }
}

export function KnowledgeGraphScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const [text, setText] = useState('')
  const [graph, setGraph] = useState<GraphData>({
    entities: [],
    relations: [],
    stats: { entity_count: 0, relation_count: 0 },
  })
  const [loading, setLoading] = useState(true)
  const [building, setBuilding] = useState(false)
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchApi<GraphData>('/api/ai/knowledge-graph/data')
      if (res.success && res.data) setGraph(res.data)
      else if (!res.success) throw new Error(res.error || '知识图谱加载失败')
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '知识图谱加载失败')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const build = async () => {
    const input = text.trim()
    if (!input) {
      setMessage('请先输入要抽取的文本')
      return
    }
    setBuilding(true)
    setMessage('')
    try {
      const res = await fetchApi<{
        entities_added: number
        relations_added: number
        stub: boolean
      }>('/api/ai/knowledge-graph/build', { method: 'POST', body: JSON.stringify({ text: input }) })
      if (!res.success || !res.data) throw new Error(res.error || '构建失败')
      setMessage(
        `新增 ${res.data.entities_added} 个实体、${res.data.relations_added} 条关系${res.data.stub ? '（规则抽取）' : ''}`,
      )
      setText('')
      await load()
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '构建失败')
    } finally {
      setBuilding(false)
    }
  }

  const clearAll = () => {
    appAlert('清空知识图谱', '确认删除当前账号的全部实体与关系？此操作不可撤销。', [
      { text: '再想想', style: 'cancel' },
      {
        text: '清空',
        style: 'destructive',
        onPress: () => {
          void fetchApi<unknown>('/api/ai/knowledge-graph/data', { method: 'DELETE' })
            .then((res) => {
              if (!res.success) throw new Error(res.error || '清空失败')
              setGraph({
                entities: [],
                relations: [],
                stats: { entity_count: 0, relation_count: 0 },
              })
              setMessage('已清空知识图谱')
            })
            .catch((e) => setMessage(e instanceof Error ? e.message : '清空失败'))
        },
      },
    ])
  }

  const tk = tokens
  const nameById = new Map(graph.entities.map((item) => [item.id, item.name]))

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      header={
        <PageShell.Header colorScheme={resolvedTheme}>
          <BackChevron
            colorScheme={resolvedTheme}
            onPress={() => navigation.goBack()}
            label="知识图谱"
          />
          <Text style={[styles.title, { color: tk.text.primary }]}>知识图谱</Text>
          <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
            {graph.stats.entity_count} 个实体 · {graph.stats.relation_count} 条关系
          </Text>
        </PageShell.Header>
      }
    >
      {loading ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载知识图谱…</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Input
            plain
            value={text}
            onChangeText={setText}
            multiline
            placeholder="粘贴一段文本，抽取实体与关系"
            placeholderTextColor={tk.text.medium}
            style={[
              styles.textarea,
              {
                borderWidth: 1,
                color: tk.text.primary,
                borderColor: tk.stroke.subtle,
                backgroundColor: tk.surface.inputBg,
              },
            ]}
          />
          <View style={styles.actions}>
            <Tappable
              disabled={building}
              onPress={() => void build()}
              style={[
                styles.primary,
                { backgroundColor: tk.brand.cta, opacity: building ? 0.6 : 1 },
              ]}
            >
              <Text style={{ color: tk.brand.ctaForeground }}>
                {building ? '构建中…' : '构建图谱'}
              </Text>
            </Tappable>
            <Tappable
              onPress={clearAll}
              style={[styles.secondary, { borderWidth: 1, borderColor: tk.stroke.subtle }]}
            >
              <Text style={{ color: tk.danger.deepText }}>清空</Text>
            </Tappable>
          </View>
          {message ? (
            <Text style={[styles.message, { color: tk.text.secondary }]}>{message}</Text>
          ) : null}

          <Text style={[styles.section, { color: tk.text.primary }]}>
            实体（{graph.entities.length}）
          </Text>
          {graph.entities.length === 0 ? (
            <Text style={[styles.hint, { color: tk.text.secondary }]}>
              还没有实体，先输入文本构建
            </Text>
          ) : (
            graph.entities.map((item) => (
              <View
                key={item.id}
                style={[
                  styles.card,
                  {
                    borderWidth: 1,
                    backgroundColor: tk.surface.card,
                    borderColor: tk.stroke.subtle,
                  },
                ]}
              >
                <View style={styles.row}>
                  <Text style={[styles.name, { color: tk.text.primary }]}>{item.name}</Text>
                  <Text style={[styles.badge, { color: tk.text.secondary }]}>
                    {item.type} · {item.frequency}
                  </Text>
                </View>
                {item.description ? (
                  <Text style={[styles.detail, { color: tk.text.secondary }]}>
                    {item.description}
                  </Text>
                ) : null}
              </View>
            ))
          )}

          <Text style={[styles.section, { color: tk.text.primary }]}>
            关系（{graph.relations.length}）
          </Text>
          {graph.relations.length === 0 ? (
            <Text style={[styles.hint, { color: tk.text.secondary }]}>还没有关系</Text>
          ) : (
            graph.relations.map((item) => (
              <View
                key={item.id}
                style={[
                  styles.card,
                  {
                    borderWidth: 1,
                    backgroundColor: tk.surface.card,
                    borderColor: tk.stroke.subtle,
                  },
                ]}
              >
                <Text style={[styles.detail, { color: tk.text.primary }]}>
                  {nameById.get(item.source_entity_id) ?? item.source_entity_id} →{' '}
                  {nameById.get(item.target_entity_id) ?? item.target_entity_id}
                </Text>
                <Text style={[styles.detail, { color: tk.text.secondary }]}>
                  {item.relation_type} · 权重 {item.weight}
                </Text>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </PageShell>
  )
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  head: { paddingHorizontal: rnSpacing.lg, paddingBottom: rnSpacing.sm, gap: rnSpacing.xs },
  title: {
    fontSize: rnType.headline.size,
    lineHeight: rnType.headline.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  subtitle: { fontSize: rnType.label.size },
  body: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing.sm,
  },
  textarea: {
    borderRadius: rnRadiusFor.card,
    paddingVertical: rnSpacing.md,
    minHeight: 100,
    textAlignVertical: 'top',
    fontSize: rnType.body.size,
  },
  actions: { flexDirection: 'row', gap: rnSpacing['sm-loose'], alignItems: 'center' },
  primary: {
    flex: 1,
    borderRadius: rnRadiusFor.card,
    paddingVertical: rnSpacing.md,
    alignItems: 'center',
  },
  secondary: {
    borderRadius: rnRadiusFor.card,
    paddingVertical: rnSpacing.md,
    paddingHorizontal: rnSpacing.lg,
  },
  message: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  section: {
    fontSize: rnType.strong.size,
    lineHeight: rnType.strong.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
    marginTop: rnSpacing['sm-loose'],
  },
  card: { borderRadius: rnRadiusFor.card, padding: rnSpacing.md, gap: rnSpacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
  },
  name: {
    flex: 1,
    fontSize: rnType.strong.size,
    lineHeight: rnType.strong.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  badge: { fontSize: rnType.caption.size },
  detail: { fontSize: rnType.label.size, lineHeight: rnType.label.lineHeight },
  hint: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing['sm-loose'] },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
