// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { BrandHero } from '@ihui/rn-app'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { badgeTextStyle, cardSurface, Loading, Tappable, Button } from '@ihui/ui-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { BookOpen, ChevronDown, ChevronUp, Map as MapIcon } from 'lucide-react-native'
import { fetchApi } from '@ihui/api-client'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { NavBar } from '../components/NavBar'
import { NavChrome } from '../components/NavChrome'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/**
 * 学习地图 —— 对齐 web `/learn/map`。
 *
 * 契约按 apps/api 现读(两处与 web 页不同):
 *  - `GET /api/learn/map`(edu-frontend-routes.ts)返回 `{ list, total }`,行即 learn_maps
 *    整行(id/title/description/cover/content/sort/isPublished)。web 页按
 *    `{ title, description, totalProgress, nodes }` 读取 ⇒ `nodes` 恒 undefined,页面恒空;
 *    本屏按真实形状解析。
 *  - 地图节点藏在 `content` jsonb(与 web `/edu-ai/map` 同一约定:`content.nodes` 或直接数组),
 *    节点只有 id/title/description 是可展示事实;`progress/status` 属内容配置,不是用户进度,
 *    本屏不冒充学习进度。
 *  - 用户进度没有数据源(`totalProgress` 后端无此字段),故不渲染进度条。
 */
interface MapNode {
  id?: string
  title?: string
  description?: string
}

interface LearnMapRow {
  id: string
  title: string
  description?: string | null
  cover?: string | null
  content?: unknown
  sort?: number
  isPublished?: boolean
}

interface LearnMapListData {
  list: LearnMapRow[]
  total: number
}

/** learn_maps.content 兼容两种历史形态:数组本体 / `{ nodes: [] }`。 */
function extractNodes(content: unknown): MapNode[] {
  if (!content) return []
  if (Array.isArray(content)) return content as MapNode[]
  if (typeof content === 'object') {
    const nodes = (content as { nodes?: unknown }).nodes
    if (Array.isArray(nodes)) return nodes as MapNode[]
  }
  return []
}

export default function LearnMapScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const navigation = useNavigation<NavigationProp>()

  const [maps, setMaps] = useState<LearnMapRow[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchApi<LearnMapListData>('/api/learn/map')
      if (!res.success) throw new Error(res.error)
      setMaps(res.data?.list ?? [])
      setTotal(res.data?.total ?? res.data?.list?.length ?? 0)
    } catch {
      setError(t('learnMap.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    void load()
  }, [load])

  const empty = !loading && !error && maps.length === 0

  return (
    <View style={styles.container}>
      <NavChrome>
        <NavBar title={t('learnMapPage.defaultTitle')} onBack={() => navigation.goBack()} />
      </NavChrome>

      <ScrollView contentContainerStyle={styles.body}>
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('learnMapPage.defaultTitle')}
          style={{ marginBottom: rnSpacing.sm }}
        />

        <Text style={styles.subtitle}>{t('learnMap.subtitle')}</Text>

        {loading ? (
          <View style={styles.stateBox}>
            <Loading size={ICON_SIZES.xl} color={tokens.text.secondary} />
            <Text style={styles.muted}>{t('learnMap.loading')}</Text>
          </View>
        ) : error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Button variant="outline" size="sm" style={styles.retryBtn} onPress={() => void load()}>
              <Text style={styles.retryText}>{t('learnMap.retry')}</Text>
            </Button>
          </View>
        ) : empty ? (
          <View style={styles.stateBox}>
            <MapIcon size={ICON_SIZES['4xl']} color={tokens.text.secondary} />
            <Text style={styles.muted}>{t('learnMap.empty')}</Text>
          </View>
        ) : (
          <>
            <View style={styles.summaryCard}>
              <View style={styles.summaryIcon}>
                <MapIcon size={ICON_SIZES['2xl']} color={tokens.brandAccent.deep} />
              </View>
              <View style={styles.summaryMain}>
                <Text style={styles.summaryLabel}>{t('learnMap.total', { total })}</Text>
                <Text style={styles.summaryHint}>{t('learnMap.subtitle')}</Text>
              </View>
            </View>

            {maps.map((item, index) => {
              const nodes = extractNodes(item.content)
              const expanded = expandedId === item.id
              return (
                <View key={item.id} style={styles.card}>
                  <Tappable
                    style={styles.cardHead}
                    onPress={() => setExpandedId(expanded ? null : item.id)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded }}
                  >
                    <View style={styles.stepBadge}>
                      <Text style={styles.stepBadgeText}>{index + 1}</Text>
                    </View>
                    <View style={styles.cardMain}>
                      <Text style={styles.cardTitle}>{item.title}</Text>
                      {item.description ? (
                        <Text style={styles.cardDesc}>{item.description}</Text>
                      ) : null}
                      <View style={styles.metaRow}>
                        <BookOpen size={ICON_SIZES.sm} color={tokens.text.secondary} />
                        <Text style={styles.metaText}>
                          {t('learnMap.nodeCount', { count: nodes.length })}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.expandBox}>
                      {expanded ? (
                        <ChevronUp size={ICON_SIZES.lg} color={tokens.text.secondary} />
                      ) : (
                        <ChevronDown size={ICON_SIZES.lg} color={tokens.text.secondary} />
                      )}
                      <Text style={styles.expandText}>
                        {expanded ? t('learnMap.collapse') : t('learnMap.expand')}
                      </Text>
                    </View>
                  </Tappable>

                  {expanded ? (
                    <View style={styles.nodesBox}>
                      <Text style={styles.nodesTitle}>{t('learnMap.nodesTitle')}</Text>
                      {nodes.length === 0 ? (
                        <Text style={styles.muted}>{t('learnMap.emptyNodes')}</Text>
                      ) : (
                        nodes.map((node, nodeIndex) => (
                          <View key={node.id ?? `${item.id}-${nodeIndex}`} style={styles.nodeRow}>
                            <View style={styles.nodeIndex}>
                              <Text style={styles.nodeIndexText}>{nodeIndex + 1}</Text>
                            </View>
                            <View style={styles.nodeMain}>
                              <Text style={styles.nodeTitle}>
                                {node.title ?? t('learnMap.untitledNode', { n: nodeIndex + 1 })}
                              </Text>
                              {node.description ? (
                                <Text style={styles.nodeDesc}>{node.description}</Text>
                              ) : null}
                            </View>
                          </View>
                        ))
                      )}
                    </View>
                  ) : null}
                </View>
              )
            })}
          </>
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
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing['sm-loose'],
  },
  subtitle: { fontSize: rnType.label.size, color: tokens.text.medium },
  stateBox: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing.sm,
    paddingVertical: rnSpacing['5xl'],
  },
  muted: { fontSize: rnType.bodySm.size, color: tokens.text.secondary },
  errorBox: {
    padding: rnSpacing.md,
    gap: rnSpacing.sm,
    borderRadius: rnRadiusFor.card,
    borderWidth: STROKE_WIDTH.base,
    borderColor: tokens.stroke.danger,
    backgroundColor: tokens.surface.card,
  },
  errorText: { fontSize: rnType.bodySm.size, color: tokens.danger.deepText },
  retryBtn: {
    alignSelf: 'flex-start',
  },
  retryText: {
    fontSize: rnType.bodySm.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  summaryCard: {
    ...cardSurface(tokens),
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.md,
    padding: rnSpacing['md-loose'],
  },
  summaryIcon: {
    width: 42,
    height: 42,
    borderRadius: rnRadiusFor.popover,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.surface.muted,
  },
  summaryMain: { flex: 1, gap: rnSpacing['2xs'] },
  summaryLabel: {
    fontSize: rnType.strong.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  summaryHint: { fontSize: rnType.caption.size, color: tokens.text.medium },
  card: {
    ...cardSurface(tokens),
    overflow: 'hidden',
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: rnSpacing['sm-loose'],
    padding: rnSpacing['md-loose'],
  },
  stepBadge: {
    width: 26,
    height: 26,
    borderRadius: rnRadiusFor.chip,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.surface.muted,
  },
  stepBadgeText: {
    ...badgeTextStyle,
    color: tokens.text.secondary,
  },
  cardMain: { flex: 1, gap: rnSpacing.xs },
  cardTitle: {
    fontSize: rnType.strong.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  cardDesc: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    color: tokens.text.secondary,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
  metaText: { fontSize: rnType.caption.size, color: tokens.text.medium },
  expandBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['2xs'],
    paddingTop: rnSpacing['2xs'],
  },
  expandText: { fontSize: rnType.caption.size, color: tokens.text.medium },
  nodesBox: {
    gap: rnSpacing['sm-loose'],
    marginHorizontal: rnSpacing['md-loose'],
    marginBottom: rnSpacing['md-loose'],
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing['sm-loose'],
    borderRadius: rnRadiusFor.popover,
    backgroundColor: 'transparent',
  },
  nodesTitle: {
    fontSize: rnType.label.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.secondary,
    paddingTop: rnSpacing.sm,
  },
  nodeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: rnSpacing.sm },
  nodeIndex: {
    width: 20,
    height: 20,
    borderRadius: rnRadiusFor.tiny,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.surface.muted,
  },
  nodeIndexText: {
    fontSize: rnType.caption.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.brandAccent.deep,
  },
  nodeMain: { flex: 1, gap: rnSpacing['2xs'] },
  nodeTitle: {
    fontSize: rnType.bodySm.size,
    fontWeight: FONT_WEIGHTS.medium,
    color: tokens.text.primary,
  },
  nodeDesc: {
    fontSize: rnType.label.size,
    lineHeight: rnType.bodySm.lineHeight,
    color: tokens.text.secondary,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
