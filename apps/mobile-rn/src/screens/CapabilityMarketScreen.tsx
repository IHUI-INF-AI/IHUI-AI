// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * CapabilityMarketScreen — 原生 MCP 能力市场。
 *
 * Web `/capability-market` 接 `GET /api/mcp/capabilities` 并按权限启停能力；
 * App 内不再内嵌该页，用同一接口做原生列表与开关。
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  disableCapability,
  enableCapability,
  getCapabilities,
  type Capability,
} from '@ihui/api-client/endpoints/mcp'
import { IHUI_CAPABILITY_DOCS } from '@ihui/shared'
import { Button, Loading } from '@ihui/ui-native'
import {
  BrandHero,
  BackChevron,
  CategoryMenu,
  SegmentedTabs,
  SearchInput,
  PageShell,
} from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { CapabilityDocList } from '../components/CapabilityDocList'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { CATEGORY_LABEL } from '../utils/capability-category-label'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface CapabilityListPayload {
  items?: Capability[]
  total?: number
  categories?: string[]
}

export function CapabilityMarketScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [tab, setTab] = useState<'market' | 'overview'>('market')
  const [input, setInput] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [items, setItems] = useState<Capability[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [acting, setActing] = useState('')

  const load = useCallback(async (search: string, cat: string) => {
    setLoading(true)
    setError('')
    try {
      const res = await getCapabilities({ page: 1, page_size: 100, category: cat, q: search })
      if (!res.success || !res.data) throw new Error(res.error ?? '能力列表加载失败')
      const data = res.data as CapabilityListPayload
      setItems(data.items ?? [])
      setCategories(data.categories ?? [])
      setTotal(data.total ?? data.items?.length ?? 0)
    } catch (e) {
      setError(e instanceof Error ? e.message : '能力列表加载失败')
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (tab !== 'market') return
    void load(query, category)
  }, [category, load, query, tab])

  const toggle = useCallback(
    async (cap: Capability) => {
      if (acting) return
      setActing(cap.id)
      try {
        const enable = !cap.enabled
        const res = enable ? await enableCapability(cap.id) : await disableCapability(cap.id)
        if (!res.success) throw new Error(res.error ?? '操作失败')
        await load(query, category)
      } catch (e) {
        setError(e instanceof Error ? e.message : '操作失败')
      } finally {
        setActing('')
      }
    },
    [acting, category, load, query],
  )

  const tk = tokens
  const capabilityDocs = useMemo(() => IHUI_CAPABILITY_DOCS, [])

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      header={
        <PageShell.Header colorScheme={resolvedTheme}>
          <BackChevron
            colorScheme={resolvedTheme}
            onPress={() => navigation.goBack()}
            label={t('capabilityMarket.title')}
          />
          <Text style={[styles.title, { color: tk.text.primary }]}>
            {t('capabilityMarket.title')}
          </Text>
          <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
            {tab === 'market'
              ? `MCP 工具 / 资源 / 提示词，共 ${total} 项`
              : 'IHUI 落位路径能力清单'}
          </Text>
          {/* 页面级单轴分类筛选统一放页头右侧动作槽;能力总览 tab 不显示 */}
          {tab === 'market' && categories.length > 0 ? (
            <CategoryMenu
              items={[
                { id: 'all', label: '全部' },
                ...categories.map((cat) => ({ id: cat, label: cat })),
              ]}
              selectedId={category || 'all'}
              onSelect={(id) => setCategory(id === 'all' ? '' : id)}
              colorScheme={resolvedTheme}
              placeholder="全部"
              testID="capability-market-category"
            />
          ) : null}
        </PageShell.Header>
      }
    >
      <View style={styles.tabs}>
        <SegmentedTabs
          items={[
            { id: 'market', label: '能力市场' },
            { id: 'overview', label: '能力总览' },
          ]}
          value={tab}
          onChange={(id) => setTab(id === 'overview' ? 'overview' : 'market')}
          colorScheme={resolvedTheme}
          testID="capability-market-tabs"
        />
      </View>
      {tab === 'market' ? (
        <>
          <View style={styles.head}>
            <SearchInput
              colorScheme={resolvedTheme}
              value={input}
              onChangeText={setInput}
              onSubmit={() => setQuery(input)}
              placeholder="搜索能力名或描述"
            />
          </View>
          {loading ? (
            <View style={styles.center}>
              <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
              <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载能力…</Text>
            </View>
          ) : error ? (
            <View style={styles.center}>
              <Text style={[styles.hint, { color: tk.text.secondary }]}>{error}</Text>
              <Text
                style={[styles.retry, { color: tk.text.primary }]}
                onPress={() => void load(query, category)}
              >
                重试
              </Text>
            </View>
          ) : items.length === 0 ? (
            <View style={styles.center}>
              <Text style={[styles.hint, { color: tk.text.secondary }]}>没有匹配的能力</Text>
            </View>
          ) : (
            <ScrollView contentContainerStyle={styles.list}>
              <BrandHero
                colorScheme={resolvedTheme}
                eyebrow="IHUI AI"
                title={t('capabilityMarket.title')}
                style={{ marginBottom: rnSpacing.sm }}
              />
              {items.map((cap) => (
                <View
                  key={cap.id}
                  style={[
                    styles.card,
                    {
                      borderWidth: STROKE_WIDTH.base,
                      backgroundColor: tk.surface.card,
                      borderColor: tk.stroke.subtle,
                    },
                  ]}
                >
                  <View style={styles.cardHead}>
                    <Text style={[styles.name, { color: tk.text.primary }]} numberOfLines={1}>
                      {cap.name}
                    </Text>
                    <Text style={[styles.badge, { color: tk.text.secondary }]}>
                      {cap.kind === 'tool' ? '工具' : cap.kind === 'resource' ? '资源' : '提示词'}
                    </Text>
                  </View>
                  {cap.description ? (
                    <Text style={[styles.desc, { color: tk.text.secondary }]} numberOfLines={2}>
                      {cap.description}
                    </Text>
                  ) : null}
                  <View style={styles.footer}>
                    <Text style={[styles.meta, { color: tk.text.secondary }]}>
                      {cap.category || '未分类'} ·{' '}
                      {cap.health === 'healthy'
                        ? '健康'
                        : cap.health === 'degraded'
                          ? '降级'
                          : '异常'}
                    </Text>
                    <Button
                      variant={cap.enabled ? 'default' : 'outline'}
                      size="sm"
                      disabled={acting === cap.id}
                      onPress={() => void toggle(cap)}
                    >
                      {acting === cap.id ? '处理中…' : cap.enabled ? '已启用' : '启用'}
                    </Button>
                  </View>
                </View>
              ))}
            </ScrollView>
          )}
        </>
      ) : (
        <CapabilityDocList
          colorScheme={resolvedTheme}
          items={capabilityDocs}
          categoryLabel={CATEGORY_LABEL}
          lead="按 IHUI 落位路径整理的能力清单，成熟度 A 已落地 / B 适配中 / C 规划中。"
        />
      )}
    </PageShell>
  )
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  tabs: { paddingBottom: rnSpacing.sm },
  head: { paddingBottom: rnSpacing.sm, gap: rnSpacing.sm },
  title: {
    fontSize: rnType.headline.size,
    lineHeight: rnType.headline.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  subtitle: { fontSize: rnType.bodySm.size },
  cats: { gap: rnSpacing.sm },
  list: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing['sm-loose'],
  },
  card: {
    borderRadius: rnRadiusFor.card,
    paddingVertical: rnSpacing['md-loose'],
    gap: rnSpacing['xs-loose'],
  },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', gap: rnSpacing.sm },
  name: {
    fontSize: rnType.strong.size,
    lineHeight: rnType.strong.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    flex: 1,
  },
  badge: { fontSize: rnType.label.size },
  desc: { ...rnType.bodySm },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
    marginTop: rnSpacing.xs,
  },
  meta: { fontSize: rnType.label.size, lineHeight: rnType.label.lineHeight, flex: 1 },
  hint: { ...rnType.body, textAlign: 'center', paddingHorizontal: rnSpacing['2xl'] },
  retry: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing['sm-loose'] },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
