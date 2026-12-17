// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { BrandHero } from '@ihui/rn-app'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { cardSurface, AppImage, Loading, Tappable, Refreshable, Button } from '@ihui/ui-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { Eye, Flame, Newspaper } from 'lucide-react-native'
import { listHotArticles, resolveFileUrl } from '@ihui/api-client'
import { apiFailureToText, toFriendlyOr } from '@ihui/shared/utils'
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

/**
 * 文章热榜 —— 对齐 web `/articles/hot`。
 *
 * 端点按 apps/api/src/routes/user/articles-routes.ts 现读:
 *  - `GET /api/article/hot` → `{ list }`,handler 显式忽略 query 且固定
 *    `page=1, pageSize=10`,**不返回 total/page/pageSize**。
 *  - web 页传 `?page&pageSize` 并读 `data.total`(undefined)⇒ 分页 UI 实际只有 1 页。
 *    本屏不造假分页:一次展示后端给的 10 条,下拉刷新重新取。
 *  - 列表项字段来自 news_articles 表:title/summary/coverImage/authorName/
 *    publishedAt/viewCount;没有 hotScore(web 接口里那个字段后端不产出)。
 */
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface HotArticle {
  id: string
  title: string
  summary?: string | null
  coverImage?: string | null
  authorName?: string | null
  viewCount: number
  publishedAt?: string | null
}

export default function ArticleHotScreen() {
  const { resolvedTheme } = useTheme()
  const { t, locale } = useI18n()
  const navigation = useNavigation<NavigationProp>()
  const [items, setItems] = useState<HotArticle[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(
    async (refresh = false) => {
      if (refresh) setRefreshing(true)
      else setLoading(true)
      setError('')
      try {
        const res = await listHotArticles<{ list: HotArticle[] }>()
        if (!res.success) throw new Error(apiFailureToText(res, t('articleHot.loadFailed')))
        setItems(res.data?.list ?? [])
      } catch (e) {
        setError(toFriendlyOr(e, t('articleHot.loadFailed')))
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [t],
  )

  useEffect(() => {
    void load()
  }, [load])

  const fmtDate = (value?: string | null): string => {
    if (!value) return '-'
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? '-' : new Intl.DateTimeFormat(locale).format(date)
  }

  return (
    <View style={styles.container}>
      <NavChrome>
        <NavBar title={t('articles.hotTitle')} onBack={() => navigation.goBack()} />
      </NavChrome>

      {loading ? (
        <View style={styles.stateBox}>
          <Loading size={ICON_SIZES.xl} color={tokens.text.secondary} />
          <Text style={styles.muted}>{t('articleHot.loading')}</Text>
        </View>
      ) : error ? (
        <View style={styles.body}>
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Button variant="outline" size="sm" style={styles.retryBtn} onPress={() => void load()}>
              <Text style={styles.retryText}>{t('articleHot.retry')}</Text>
            </Button>
          </View>
        </View>
      ) : items.length === 0 ? (
        <View style={styles.stateBox}>
          <Flame size={ICON_SIZES['4xl']} color={tokens.text.secondary} />
          <Text style={styles.muted}>{t('articleHot.empty')}</Text>
          <Button
            variant="outline"
            size="sm"
            style={styles.retryBtn}
            onPress={() => void load(true)}
          >
            <Text style={styles.retryText}>{t('articleHot.refresh')}</Text>
          </Button>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.body}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={() => void load(true)} />}
        >
          <BrandHero
            colorScheme={resolvedTheme}
            eyebrow="IHUI AI"
            title={t('articles.hotTitle')}
            style={{ marginBottom: rnSpacing.sm }}
          />

          <Text style={styles.subtitle}>{t('articleHot.subtitle')}</Text>
          {items.map((item, index) => (
            <Tappable
              key={item.id}
              style={styles.row}
              onPress={() => navigation.navigate('ArticleDetail', { id: item.id })}
            >
              <View style={[styles.rank, index < 3 && styles.rankTop]}>
                <Text style={[styles.rankText, index < 3 && styles.rankTextTop]}>{index + 1}</Text>
              </View>
              <View style={styles.rowMain}>
                <Text style={styles.title} numberOfLines={2}>
                  {item.title}
                </Text>
                {item.summary ? (
                  <Text style={styles.summary} numberOfLines={2}>
                    {item.summary}
                  </Text>
                ) : null}
                <View style={styles.metaRow}>
                  {item.authorName ? <Text style={styles.meta}>{item.authorName}</Text> : null}
                  <Text style={styles.meta}>
                    {t('articleHot.publishedAt', { date: fmtDate(item.publishedAt) })}
                  </Text>
                  <View style={styles.viewMeta}>
                    <Eye size={ICON_SIZES.xs} color={tokens.text.secondary} />
                    <Text style={styles.meta}>
                      {t('articleHot.viewCount', { count: item.viewCount })}
                    </Text>
                  </View>
                </View>
              </View>
              {item.coverImage ? (
                <AppImage
                  source={{ uri: resolveFileUrl(item.coverImage) }}
                  style={styles.cover}
                  resizeMode="cover"
                />
              ) : null}
            </Tappable>
          ))}
          <View style={styles.footer}>
            <Newspaper size={ICON_SIZES.sm} color={tokens.text.secondary} />
            <Text style={styles.meta}>{t('articleHot.footer')}</Text>
          </View>
        </ScrollView>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.surface.bg },
  body: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingHorizontal: rnSpacingFor.pagePadX,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing.sm,
  },
  subtitle: {
    fontSize: rnType.label.size,
    color: tokens.text.medium,
    marginBottom: rnSpacing['2xs'],
  },
  stateBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing['sm-loose'],
    padding: rnSpacing['2xl'],
  },
  muted: { fontSize: rnType.bodySm.size, color: tokens.text.secondary, textAlign: 'center' },
  errorBox: {
    padding: rnSpacing.md,
    gap: rnSpacing.sm,
    borderRadius: rnRadiusFor.card,
    borderWidth: STROKE_WIDTH.base,
    borderColor: tokens.stroke.danger,
    backgroundColor: tokens.surface.card,
  },
  errorText: { fontSize: rnType.label.size, color: tokens.danger.deepText },
  retryBtn: {
    alignSelf: 'flex-start',
  },
  retryText: {
    fontSize: rnType.label.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  row: {
    ...cardSurface(tokens),
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['sm-loose'],
    padding: rnSpacing.md,
  },
  rank: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: rnRadiusFor.chip,
    backgroundColor: tokens.surface.muted,
  },
  rankTop: { backgroundColor: tokens.surface.chrome },
  rankText: {
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.text.medium,
  },
  rankTextTop: { color: tokens.brandAccent.deep },
  rowMain: { flex: 1, gap: rnSpacing.xs },
  title: {
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  },
  summary: { fontSize: rnType.label.size, color: tokens.text.secondary },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: rnSpacing['sm-loose'],
  },
  meta: { fontSize: rnType.caption.size, color: tokens.text.medium },
  viewMeta: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
  cover: {
    width: 72,
    height: 52,
    borderRadius: rnRadiusFor.popover,
    backgroundColor: tokens.surface.muted,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing.xs,
    paddingTop: rnSpacing.sm,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
