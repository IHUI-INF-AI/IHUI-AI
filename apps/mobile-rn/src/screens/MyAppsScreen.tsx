// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * MyAppsScreen — 原生「我的应用」。
 *
 * Web `/apps` 是 AI 生成的声明式应用列表；此前台账把 `/apps` 错配到 ConnectedAccountsScreen。
 * 本屏改接同一 `/api/gen-apps` 列表端点，点开走原生 GenAppView 渲染，不再内嵌 Web 工作区。
 */

import { useCallback, useEffect, useState } from 'react'
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi, listCapabilityApps } from '@ihui/api-client'
import { Button, Loading, Tappable } from '@ihui/ui-native'
import { BrandHero, BackChevron, PageShell } from '@ihui/rn-app'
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
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface GenAppItem {
  id: string
  name: string
  description?: string | null
  status: 'draft' | 'published' | 'archived' | 'deleted'
  version: number
  pageCount: number
  collectionCount: number
  updatedAt?: string
}

interface CapabilityAppItem {
  id: string
  title: string
  description?: string
}

const PAGE_SIZE = 20

export function MyAppsScreen() {
  const navigation = useNavigation<NavigationProp>()
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const [items, setItems] = useState<GenAppItem[]>([])
  const [capItems, setCapItems] = useState<CapabilityAppItem[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    void listCapabilityApps()
      .then((data) => {
        if (!cancelled) setCapItems((data.apps ?? []) as CapabilityAppItem[])
      })
      .catch(() => {
        if (!cancelled) setCapItems([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  const load = useCallback(async (targetPage: number, replace: boolean) => {
    setLoading(true)
    setError('')
    try {
      const res = await fetchApi<{ items?: GenAppItem[]; total?: number }>(
        `/api/gen-apps?page=${targetPage}&pageSize=${PAGE_SIZE}`,
      )
      if (!res.success || !res.data?.items) throw new Error(res.error ?? '应用列表加载失败')
      setItems((prev) => (replace ? res.data!.items! : [...prev, ...res.data!.items!]))
      setTotal(res.data.total ?? res.data.items.length)
      setPage(targetPage)
    } catch (e) {
      setError(e instanceof Error ? e.message : '应用列表加载失败')
      if (replace) setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(1, true)
  }, [load])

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
            label={t('apps.myApps')}
          />
          <Text style={[styles.title, { color: tk.text.primary }]}>{t('apps.myApps')}</Text>
          <Button
            variant="ghost"
            size="mini"
            onPress={() => navigation.navigate('AppSquare' as never)}
          >
            <Text style={[styles.link, { color: tk.text.primary }]}>应用广场</Text>
          </Button>
          <Text style={[styles.subtitle, { color: tk.text.secondary }]}>
            AI 生成的声明式应用，保存即生效；共 {total} 个
          </Text>
        </PageShell.Header>
      }
    >
      {loading && items.length === 0 ? (
        <View style={styles.center}>
          <Loading size={ICON_SIZES.xl} color={tk.text.primary} />
          <Text style={[styles.hint, { color: tk.text.secondary }]}>{t('apps.loadingApps')}</Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={[styles.hint, { color: tk.text.secondary }]}>{error}</Text>
          <Text
            style={[styles.retry, { color: tk.text.primary }]}
            onPress={() => void load(1, true)}
          >
            重试
          </Text>
        </View>
      ) : items.length === 0 && capItems.length === 0 ? (
        <View style={styles.center}>
          <Text style={[styles.hint, { color: tk.text.secondary }]}>
            还没有应用。在对话里让 AI 生成一个声明式应用，会自动出现在这里。
          </Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <>
              <BrandHero
                colorScheme={resolvedTheme}
                eyebrow="IHUI AI"
                title={t('apps.myApps')}
                style={{ marginBottom: rnSpacing.sm }}
              />
              {capItems.length > 0 ? (
                <View style={styles.capSection}>
                  <Text style={[styles.sectionTitle, { color: tk.text.primary }]}>
                    能力应用 · {capItems.length}
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.capRow}
                  >
                    {capItems.map((cap) => (
                      <Tappable
                        key={cap.id}
                        onPress={() =>
                          navigation.navigate('CapabilityAppView', {
                            appId: cap.id,
                            title: cap.title,
                          } as never)
                        }
                        style={[
                          styles.capCard,
                          {
                            borderWidth: STROKE_WIDTH.base,
                            backgroundColor: tk.surface.card,
                            borderColor: tk.stroke.subtle,
                          },
                        ]}
                      >
                        <Text
                          style={[styles.capTitle, { color: tk.text.primary }]}
                          numberOfLines={1}
                        >
                          {cap.title}
                        </Text>
                        {cap.description ? (
                          <Text
                            style={[styles.capDesc, { color: tk.text.secondary }]}
                            numberOfLines={2}
                          >
                            {cap.description}
                          </Text>
                        ) : null}
                      </Tappable>
                    ))}
                  </ScrollView>
                </View>
              ) : null}
            </>
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (!loading && items.length < total) void load(page + 1, false)
          }}
          renderItem={({ item }) => (
            <View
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
                  {item.name}
                </Text>
                <Text style={[styles.badge, { color: tk.text.secondary }]}>
                  {item.status === 'published'
                    ? '已发布'
                    : item.status === 'draft'
                      ? '草稿'
                      : '已归档'}
                </Text>
              </View>
              {item.description ? (
                <Text style={[styles.desc, { color: tk.text.secondary }]} numberOfLines={2}>
                  {item.description}
                </Text>
              ) : null}
              <Text style={[styles.meta, { color: tk.text.secondary }]}>
                {item.pageCount} 页 · {item.collectionCount} 数据表 · v{item.version}
              </Text>
              <View style={styles.actions}>
                <Button
                  variant="default"
                  size="sm"
                  onPress={() =>
                    navigation.navigate('GenAppView', { appId: item.id, title: item.name } as never)
                  }
                >
                  {t('apps.open')}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onPress={() =>
                    navigation.navigate('GenAppSettings', {
                      appId: item.id,
                      title: item.name,
                    } as never)
                  }
                >
                  设置与数据
                </Button>
              </View>
            </View>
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
  head: {
    paddingHorizontal: rnSpacing.lg,
    paddingBottom: rnSpacing.sm,
    gap: rnSpacing['xs-loose'],
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: {
    fontSize: rnType.headline.size,
    lineHeight: rnType.headline.lineHeight,
    fontWeight: FONT_WEIGHTS.bold,
  },
  link: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  subtitle: { fontSize: rnType.bodySm.size },
  list: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing['sm-loose'],
  },
  capSection: { gap: rnSpacing.sm, paddingBottom: rnSpacing.xs },
  sectionTitle: {
    fontSize: rnType.title.size,
    lineHeight: rnType.title.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  capRow: { gap: rnSpacing.sm },
  capCard: { borderRadius: rnRadiusFor.card, padding: rnSpacing.md, width: 190, gap: rnSpacing.xs },
  capTitle: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  capDesc: { ...rnType.label },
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
  actions: { flexDirection: 'row', gap: rnSpacing.sm, marginTop: rnSpacing['2xs'] },
  hint: { ...rnType.body, textAlign: 'center', paddingHorizontal: rnSpacing['2xl'] },
  retry: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: rnSpacing['sm-loose'] },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
