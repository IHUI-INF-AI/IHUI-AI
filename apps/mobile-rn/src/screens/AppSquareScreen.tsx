// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AppSquareScreen — 原生应用广场。
 *
 * Web `/app-square` 的列表接口是 `GET /api/app-square`；本屏同源取数，点开进原生 GenAppView，
 * 不打开 Web 工作区、不使用通用 WebView。
 */

import { useCallback, useEffect, useState } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import { Loading, Tappable } from '@ihui/ui-native'
import { BrandHero, BackChevron, CategoryMenu, SearchInput, PageShell } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { tokens } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface SquareItem {
  id: string
  name: string
  shortCode: string
  shortDescription?: string | null
  category?: string | null
  tags: string[]
  viewsCount: number
  favoritesCount: number
  authorName?: string | null
}

const PAGE_SIZE = 20
const SORTS = [
  { key: 'recommend', label: '推荐' },
  { key: 'rank', label: '排行' },
  { key: 'new', label: '最新' },
] as const

export function AppSquareScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const [input, setInput] = useState('')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<(typeof SORTS)[number]['key']>('recommend')
  const [items, setItems] = useState<SquareItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(
    async (targetPage: number, replace: boolean, search: string, order: string) => {
      setLoading(true)
      setError('')
      try {
        const qs = new URLSearchParams({
          page: String(targetPage),
          pageSize: String(PAGE_SIZE),
          sort: order,
        })
        if (search.trim()) qs.set('q', search.trim())
        const res = await fetchApi<{ items?: SquareItem[]; total?: number }>(
          `/api/app-square?${qs.toString()}`,
        )
        if (!res.success || !res.data?.items) throw new Error(res.error ?? '应用广场加载失败')
        setItems((prev) => (replace ? res.data!.items! : [...prev, ...res.data!.items!]))
        setTotal(res.data.total ?? res.data.items.length)
        setPage(targetPage)
      } catch (e) {
        setError(e instanceof Error ? e.message : '应用广场加载失败')
        if (replace) setItems([])
      } finally {
        setLoading(false)
      }
    },
    [],
  )

  useEffect(() => {
    void load(1, true, query, sort)
  }, [load, query, sort])

  const tk = tokens

  return (
    <PageShell
      style={styles.shell}
      colorScheme={resolvedTheme}
      header={
        <PageShell.Header colorScheme={resolvedTheme}>
          <BackChevron
            colorScheme={resolvedTheme}
            onPress={() => navigation.goBack()}
            label="应用广场"
          />
          <Text style={[styles.title, { color: tk.text.primary }]}>应用广场</Text>
          <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
            浏览社区发布的声明式应用，共 {total} 个
          </Text>
          {/* 页面级单轴排序筛选统一放页头右侧动作槽 */}
          <CategoryMenu
            items={SORTS.map((item) => ({ id: item.key, label: item.label }))}
            selectedId={sort}
            onSelect={(id) => setSort(id as (typeof SORTS)[number]['key'])}
            colorScheme={resolvedTheme}
            testID="app-square-sort"
          />
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={resolvedTheme}
        eyebrow="IHUI AI"
        title={'应用广场'}
        style={{ marginBottom: rnSpacing.sm }}
      />
      <View style={styles.head}>
        <SearchInput
          colorScheme={resolvedTheme}
          value={input}
          onChangeText={setInput}
          onSubmit={() => setQuery(input)}
          placeholder="搜索应用名或标签"
        />
      </View>
      {loading && items.length === 0 ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>正在加载应用…</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={[styles.hint, { color: tk.text.secondary }]}>{error}</Text>
          <Text
            style={[styles.retry, { color: tk.text.primary }]}
            onPress={() => void load(1, true, query, sort)}
          >
            重试
          </Text>
        </View>
      ) : items.length === 0 ? (
        <View style={styles.center}>
          <Text style={[styles.hint, { color: tk.text.secondary }]}>暂时没有匹配的应用</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (!loading && items.length < total) void load(page + 1, false, query, sort)
          }}
          renderItem={({ item }) => (
            <Tappable
              style={[
                styles.card,
                {
                  borderWidth: STROKE_WIDTH.base,
                  backgroundColor: tk.surface.card,
                  borderColor: tk.stroke.subtle,
                },
              ]}
              onPress={() =>
                navigation.navigate('GenAppView', {
                  code: item.shortCode,
                  title: item.name,
                } as never)
              }
            >
              <View style={styles.cardHead}>
                <Text style={[styles.name, { color: tk.text.primary }]} numberOfLines={1}>
                  {item.name}
                </Text>
                {item.category ? (
                  <Text style={[styles.badge, { color: tk.text.secondary }]}>{item.category}</Text>
                ) : null}
              </View>
              {item.shortDescription ? (
                <Text style={[styles.desc, { color: tk.text.secondary }]} numberOfLines={2}>
                  {item.shortDescription}
                </Text>
              ) : null}
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                {item.authorName ?? '匿名作者'} · {item.viewsCount} 次浏览 · {item.favoritesCount}{' '}
                收藏
              </Text>
            </Tappable>
          )}
          ListFooterComponent={
            loading && items.length > 0 ? (
              <Loading size={ICON_SIZES.xl} color={tk.text.secondary} />
            ) : null
          }
        />
      )}
    </PageShell>
  )
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  head: { paddingBottom: rnSpacing.sm, gap: rnSpacing.sm },
  title: {
    fontSize: rnType.headline.size,
    lineHeight: rnType.headline.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  subtitle: { fontSize: rnType.bodySm.size },
  sorts: { flexDirection: 'row', gap: rnSpacing.sm },
  list: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing['sm-loose'],
  },
  card: {
    borderRadius: rnRadiusFor.card,
    padding: rnSpacing['md-loose'],
    gap: rnSpacing['xs-loose'],
  },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', gap: rnSpacing.sm },
  name: {
    fontSize: rnType.title.size,
    lineHeight: rnType.title.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
    flex: 1,
  },
  badge: { fontSize: rnType.label.size },
  desc: { ...rnType.bodySm },
  meta: { fontSize: rnType.label.size },
  hint: { ...rnType.body, textAlign: 'center', paddingHorizontal: rnSpacing['2xl'] },
  retry: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing['sm-loose'] },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
