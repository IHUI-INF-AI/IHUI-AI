// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { BrandHero } from '@ihui/rn-app'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import {
  badgeBox,
  cardSurface,
  buttonForeground,
  AppImage,
  Loading,
  Tappable,
  badgeTextStyle,
  Button,
} from '@ihui/ui-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { ChevronLeft, ChevronRight, Eye, FileText } from 'lucide-react-native'
import { listMyArticles } from '@ihui/api-client'
import {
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
import { usePageNavigator } from '../hooks/use-page-navigator'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

const PAGE_SIZE = 20

/**
 * 我的文章 —— 对齐 web `/user/articles`。
 *
 * 端点 GET /api/article/my?page&pageSize(apps/api/src/routes/user/articles-routes.ts),
 * 数据来自 db/news-queries.findMyArticles,行是 news_articles 全列:
 *   id / title / summary / coverImage / isPublished(boolean) / status(number) /
 *   viewCount / publishedAt / createdAt。
 * 契约更正:web 的 ArticleItem 声明 `status: 'draft'|'published'|'reviewing'` 与 `likeCount`,
 * 但表里 status 是整数、无 likeCount 列 ⇒ 本屏按 isPublished 判发布态,不渲染点赞数。
 */
interface ArticleRow {
  id: string
  title: string
  summary: string | null
  coverImage: string | null
  isPublished: boolean
  viewCount: number
  publishedAt: string | null
  createdAt: string
}

export default function UserArticlesScreen() {
  const { resolvedTheme } = useTheme()
  const { t, locale } = useI18n()
  const navigation = useNavigation<NavigationProp>()

  const [rows, setRows] = useState<ArticleRow[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  const fmtDate = useCallback(
    (iso: string | null) => {
      if (!iso) return '—'
      const d = new Date(iso)
      if (Number.isNaN(d.getTime())) return '—'
      return new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(d)
    },
    [locale],
  )

  const load = useCallback(async (targetPage: number) => {
    setLoading(true)
    setFailed(false)
    try {
      const res = await listMyArticles<{ list: ArticleRow[]; total: number }>({
        page: targetPage,
        pageSize: PAGE_SIZE,
      })
      if (!res.success) throw new Error(res.error)
      setRows(res.data?.list ?? [])
      setTotal(res.data?.total ?? 0)
    } catch {
      setRows([])
      setTotal(0)
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load(1)
  }, [load])

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const goPage = usePageNavigator(totalPages, setPage, (target) => {
    void load(target)
  })

  const styles = makeStyles()

  return (
    <View style={styles.container}>
      <NavChrome>
        <NavBar title={t('userArticles.title')} onBack={() => navigation.goBack()} />
      </NavChrome>

      <ScrollView contentContainerStyle={styles.body}>
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('userArticles.title')}
          style={{ marginBottom: rnSpacing.sm }}
        />

        {loading ? (
          <Loading size={ICON_SIZES.xl} style={styles.stateBox} color={tokens.text.secondary} />
        ) : failed ? (
          <View style={styles.stateBox}>
            <Text style={styles.errorText}>{t('userArticles.loadFailed')}</Text>
            <Button variant="ghost" size="sm" onPress={() => void load(page)}>
              <Text style={styles.retry}>{t('common.retry')}</Text>
            </Button>
          </View>
        ) : rows.length === 0 ? (
          <View style={styles.stateBox}>
            <FileText size={ICON_SIZES['3xl']} color={tokens.text.secondary} />
            <Text style={styles.muted}>{t('userArticles.empty')}</Text>
          </View>
        ) : (
          <>
            <Text style={styles.total}>{t('userArticles.total', { total })}</Text>
            {rows.map((a) => (
              <Tappable
                key={a.id}
                style={styles.card}
                onPress={() => navigation.navigate('ArticleDetail', { id: a.id })}
              >
                {a.coverImage ? (
                  <AppImage source={{ uri: a.coverImage }} style={styles.cover} />
                ) : null}
                <View style={styles.cardMain}>
                  <View style={styles.titleRow}>
                    <Text style={styles.title} numberOfLines={1}>
                      {a.title}
                    </Text>
                    <View
                      style={[
                        styles.badge,
                        a.isPublished ? styles.badgePublished : styles.badgeDraft,
                      ]}
                    >
                      <Text
                        style={[
                          styles.badgeText,
                          a.isPublished ? styles.badgeTextPublished : styles.badgeTextDraft,
                        ]}
                      >
                        {a.isPublished
                          ? t('userArticles.statusPublished')
                          : t('userArticles.statusDraft')}
                      </Text>
                    </View>
                  </View>
                  {a.summary ? (
                    <Text style={styles.summary} numberOfLines={2}>
                      {a.summary}
                    </Text>
                  ) : null}
                  <View style={styles.metaRow}>
                    <View style={styles.metaItem}>
                      <Eye size={ICON_SIZES.xs} color={tokens.text.secondary} />
                      <Text style={styles.metaText}>{a.viewCount ?? 0}</Text>
                    </View>
                    <Text style={styles.metaText}>{fmtDate(a.publishedAt ?? a.createdAt)}</Text>
                  </View>
                </View>
              </Tappable>
            ))}
            {totalPages > 1 ? (
              <View style={styles.pager}>
                <Button
                  variant="secondary"
                  size="regular"
                  style={page <= 1 && styles.pageBtnDisabled}
                  onPress={() => goPage(page - 1)}
                  disabled={page <= 1}
                >
                  <ChevronLeft size={ICON_SIZES.md} color={tokens.text.primary} />
                  <Text style={styles.pageBtnText}>{t('user.articles.prevPage')}</Text>
                </Button>
                <Text style={styles.pageInfo}>
                  {t('userArticles.pageInfo', { page, totalPages })}
                </Text>
                <Button
                  variant="secondary"
                  size="regular"
                  style={page >= totalPages && styles.pageBtnDisabled}
                  onPress={() => goPage(page + 1)}
                  disabled={page >= totalPages}
                >
                  <Text style={styles.pageBtnText}>{t('user.articles.nextPage')}</Text>
                  <ChevronRight size={ICON_SIZES.md} color={tokens.text.primary} />
                </Button>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  )
}

function makeStyles() {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tokens.surface.bg },
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingHorizontal: rnSpacingFor.pagePadX,
      gap: rnSpacing.sm,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    stateBox: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing['5xl'],
    },
    errorText: { fontSize: rnType.bodySm.size, color: tokens.danger.deepText },
    retry: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    muted: { fontSize: rnType.label.size, color: tokens.text.secondary },
    total: {
      fontSize: rnType.label.size,
      color: tokens.text.medium,
      paddingHorizontal: rnSpacing.xs,
    },
    card: {
      ...cardSurface(tokens),
      flexDirection: 'row',
      gap: rnSpacing['sm-loose'],
      padding: rnSpacing.md,
    },
    cover: {
      width: 84,
      height: 64,
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tokens.surface.muted,
    },
    cardMain: { flex: 1, gap: rnSpacing.xs },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    title: {
      flex: 1,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tokens.text.primary,
    },
    badge: {
      ...badgeBox,
    },
    badgePublished: { backgroundColor: tokens.success.light },
    badgeDraft: { backgroundColor: tokens.surface.muted },
    badgeText: {
      ...badgeTextStyle,
    },
    badgeTextPublished: { color: tokens.success.deepText },
    badgeTextDraft: { color: tokens.text.secondary },
    summary: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tokens.text.secondary,
    },
    metaRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.md },
    metaItem: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    metaText: { fontSize: rnType.caption.size, color: tokens.text.medium },
    pager: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing['sm-loose'],
    },
    pageBtn: {
      gap: rnSpacing['2xs'],
    },
    pageBtnDisabled: { opacity: 0.4 },
    pageBtnText: { fontSize: rnType.label.size, color: buttonForeground(tokens, 'secondary') },
    pageInfo: { fontSize: rnType.label.size, color: tokens.text.secondary },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
