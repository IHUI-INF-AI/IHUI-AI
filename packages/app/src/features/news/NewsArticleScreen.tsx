// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { Bookmark, Calendar, Eye, Heart, MessageSquare } from 'lucide-react-native'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnType,
  rnSpacingFor,
} from '@ihui/design-tokens'
import type { NewsArticleItem, NewsArticleScreenProps } from '@ihui/types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { htmlToParagraphs } from '../agreement/agreement-type'
import { sanitizeNewsArticleContent } from '@ihui/shared/news'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { NewsArticleInsightPanel, NewsStoryTracePanel } from './NewsIntelPanels'
import { NewsCover } from './NewsCover'

import { Button, cardSurface } from '@ihui/ui-native'
import { formatDateYmd } from '@ihui/shared/utils/date-utils'
export type { NewsArticleItem, NewsArticleScreenProps }

/**
 * 正文段落清洗:后端正文混有 markdown 标题(`## 背景`)与列表标记(`- ` / `1. `),
 * `htmlToParagraphs` 只剥 HTML 标签,这些标记会原样裸露成正文文字。RN 端不引 markdown
 * 渲染器,这里只去掉行首的标题井号 / 项目符号 / 有序序号,保留句内文本不动。
 */
function cleanMarkdownLine(line: string): string {
  return line
    .replace(/^\s*#{1,6}\s+/, '')
    .replace(/^\s*[-*•]\s+/, '')
    .replace(/^\s*\d+[.)]\s+/, '')
    .trim()
}

/** ISO → `YYYY-MM-DD`(web 用 formatDateOnly,RN 端统一短日期,与知识库阅读屏同格式) */

/**
 * NewsArticleScreen 资讯详情页(共享层)
 *
 * 2026-10-28 补屏立,承载 web `/news/[id]`
 * (apps/web/app/(main)/news/[id]/PageClient.tsx),与 RN 既有 `ArticleDetailScreen`
 * **不是同一物**:后者走 `/api/articles/:id`(社区文章域),本屏走资讯域
 * `/api/news/articles/:id`,两个后端域不可互相复用。
 *
 * 结构(对齐 web 卡片):顶栏(返回 / 标题)→ 标题 + 摘要 → 元信息(作者 / 发布 / 浏览,
 * 交互计数只有真拿到才渲染)→ 封面图 → 正文卡 → 标签行。
 *
 * 与 web 的三处已知取舍:
 * - 正文:web 用 `SafeHtml` 渲染 HTML,RN 无 markdown/HTML 渲染组件(不引新依赖),故复用
 *   `agreement-type.ts` 的 `htmlToParagraphs` 剥标签后按段落 `<Text selectable>` 直出,
 *   web 的 prose 排版能力不在本屏承诺范围内;
 * - 交互计数:两端共用 `@ihui/shared/news` 的 `normalizeNewsArticleDetail`,缺失即不保留
 *   (`undefined` 不渲染那一格),不拿 0 冒充;web 仍保留独立的点赞/收藏按钮与评论区组件;
 * - 侧栏(热门资讯)与评论组件属 web 编排,不在共享屏范围内,由宿主按需另挂。
 *
 * 样式:getTokens(colorScheme) 语义 token,零 hex,间距走 rnSpacing/rnType/rnRadius。
 * i18n:`news.detailTitle` / `news.notFound` / `news.publishedAt` / `news.viewCount` /
 * `news.tags` / `news.emptyContent`(新增) + 复用 `common.back` / `common.retry`。
 */
export function NewsArticleScreen({
  t,
  article,
  loading,
  error,
  onBack,
  onRetry,
  colorScheme = 'light',
  story = null,
  onOpenArticle,
  favorite = false,
  onToggleFavorite,
}: NewsArticleScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const content = sanitizeNewsArticleContent(article?.content ?? '')
  const paragraphs = useMemo(
    () => (content ? htmlToParagraphs(content).map(cleanMarkdownLine).filter(Boolean) : []),
    [content],
  )

  if (loading && !article) {
    return (
      <PageShell
        style={styles.container}
        onBack={onBack}
        backLabel={t('common.back')}
        title={t('news.detailTitle')}
        actions={<View style={styles.headerSpacer} />}
        colorScheme={colorScheme}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('news.detailTitle')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="news-hero"
        />
        <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
      </PageShell>
    )
  }

  if (error && !article) {
    return (
      <PageShell
        style={styles.container}
        onBack={onBack}
        backLabel={t('common.back')}
        title={t('news.detailTitle')}
        actions={<View style={styles.headerSpacer} />}
        colorScheme={colorScheme}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('news.detailTitle')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="news-hero"
        />
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      </PageShell>
    )
  }

  if (!article) {
    return (
      <PageShell
        style={styles.container}
        onBack={onBack}
        backLabel={t('common.back')}
        title={t('news.detailTitle')}
        actions={<View style={styles.headerSpacer} />}
        colorScheme={colorScheme}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('news.detailTitle')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="news-hero"
        />
        <ErrorState
          message={t('news.notFound')}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      </PageShell>
    )
  }

  const tags = article.tags ?? []
  const hasInteraction =
    typeof article.likeCount === 'number' ||
    typeof article.favoriteCount === 'number' ||
    typeof article.commentCount === 'number'

  return (
    <PageShell
      style={styles.container}
      onBack={onBack}
      backLabel={t('common.back')}
      title={t('news.detailTitle')}
      actions={<View style={styles.headerSpacer} />}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('news.detailTitle')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="news-hero"
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>{article.title}</Text>
        {article.summary ? <Text style={styles.summary}>{article.summary}</Text> : null}
        <NewsArticleInsightPanel article={article} t={t} colorScheme={colorScheme} />

        <View style={styles.metaRow}>
          {article.authorName ? <Text style={styles.author}>{article.authorName}</Text> : null}
          {article.publishedAt || article.originalPublishedAt ? (
            <View style={styles.metaInline}>
              <Calendar size={ICON_SIZES.xs} color={tk.text.secondary} strokeWidth={2} />
              <Text style={styles.metaText}>
                {t('news.publishedAt', {
                  date: formatDateYmd(article.originalPublishedAt ?? article.publishedAt ?? ''),
                })}
              </Text>
            </View>
          ) : null}
          <View style={styles.metaInline}>
            <Eye size={ICON_SIZES.xs} color={tk.text.secondary} strokeWidth={2} />
            <Text style={styles.metaText}>
              {t('news.viewCount', { count: article.viewCount ?? 0 })}
            </Text>
          </View>
          {onToggleFavorite ? (
            <Button
              variant={favorite ? 'tertiary' : 'secondary'}
              size="mini"
              onPress={onToggleFavorite}
              accessibilityRole="button"
              accessibilityState={{ selected: favorite }}
              accessibilityLabel={
                favorite ? t('newsDesk.favoriteCancel') : t('newsDesk.favoriteAdd')
              }
              testID="news-article-favorite"
            >
              <Bookmark
                size={ICON_SIZES.sm}
                color={favorite ? tk.brandAccent.deep : tk.text.primary}
                fill={favorite ? tk.brandAccent.deep : 'none'}
                strokeWidth={2}
              />
              <Text style={[styles.favoriteText, favorite ? styles.favoriteTextActive : null]}>
                {favorite ? t('newsDesk.favoriteSaved') : t('newsDesk.favoriteAdd')}
              </Text>
            </Button>
          ) : null}
        </View>

        {hasInteraction ? (
          <View style={styles.statRow}>
            {typeof article.favoriteCount === 'number' ? (
              <View style={styles.statInline}>
                <Bookmark size={ICON_SIZES.xs} color={tk.text.secondary} strokeWidth={2} />
                <Text style={styles.statText}>{article.favoriteCount}</Text>
              </View>
            ) : null}
            {typeof article.likeCount === 'number' ? (
              <View style={styles.statInline}>
                <Heart size={ICON_SIZES.xs} color={tk.text.secondary} strokeWidth={2} />
                <Text style={styles.statText}>{article.likeCount}</Text>
              </View>
            ) : null}
            {typeof article.commentCount === 'number' ? (
              <View style={styles.statInline}>
                <MessageSquare size={ICON_SIZES.xs} color={tk.text.secondary} strokeWidth={2} />
                <Text style={styles.statText}>{article.commentCount}</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        <NewsCover
          uri={article.coverImage}
          fallbackUri={article.coverFallback}
          style={styles.cover}
          accessibilityLabel={article.title}
          testID="news-article-cover"
        />

        <View style={styles.contentCard}>
          {paragraphs.length > 0 ? (
            paragraphs.map((paragraph, index) => (
              <Text key={`${index}-${paragraph.slice(0, 12)}`} style={styles.paragraph} selectable>
                {paragraph}
              </Text>
            ))
          ) : (
            <Text style={styles.contentEmpty}>{t('news.emptyContent')}</Text>
          )}
        </View>

        {story ? (
          <NewsStoryTracePanel
            story={story}
            t={t}
            onOpenArticle={onOpenArticle}
            colorScheme={colorScheme}
          />
        ) : null}

        {tags.length > 0 ? (
          <View style={styles.tagRow}>
            <Text style={styles.tagLabel}>{t('news.tags')}</Text>
            {tags.map((tag) => (
              <View key={tag} style={styles.tagChip}>
                <Text style={styles.tagText}>{`#${tag}`}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    },
    /* 顶部导航行 */
    headerSpacer: {
      width: 32,
    },
    /* 正文区 */
    scroll: {
      paddingBottom: rnSpacingFor.pageBottom,
    },
    title: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    summary: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    metaRow: {
      marginTop: rnSpacing.md,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    author: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    metaInline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    metaText: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    favoriteText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    favoriteTextActive: {
      color: tk.brandAccent.deep,
    },
    statRow: {
      marginTop: rnSpacing.sm,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.md,
    },
    statInline: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
    },
    statText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    cover: {
      marginTop: rnSpacing.md,
      width: '100%',
      height: 200,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.muted,
    },
    contentCard: {
      ...cardSurface(tk),
      marginTop: rnSpacingFor.cardGap,
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    paragraph: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    contentEmpty: {
      fontSize: rnType.label.size,
      color: tk.text.medium,
    },
    /* 标签行 */
    tagRow: {
      marginTop: rnSpacing.md,
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    tagLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    tagChip: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.card,
    },
    tagText: {
      fontSize: rnType.caption.size,
      color: tk.brandAccent.deep,
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
