// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Eye, Heart, MessageSquare, Trash2 } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { CirclePostDetailScreenProps } from '../../types'
import {
  FONT_WEIGHTS,
  ICON_SIZES,
  STROKE_WIDTH,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { PageShell } from '../../components/PageShell'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { TextField } from '../../components/TextField'
import { AppImage, Button, Tappable, badgeBox, cardSurface, Loading } from '@ihui/ui-native'

/** 圈子帖子详情共享屏 — props 注入式跨端组件(Web /community/circles/posts/[id] 同口径) */
export type { CirclePostDetailScreenProps }

export function CirclePostDetailScreen({
  t,
  item,
  loading,
  error,
  comments,
  commentsLoading = false,
  commentText,
  onCommentChange,
  onSubmitComment,
  commentSubmitting = false,
  liked = false,
  onToggleLike,
  onDeleteComment,
  canDeleteComment,
  onDeletePost,
  onBack,
  onRetry,
  colorScheme = 'light',
}: CirclePostDetailScreenProps & {
  canDeleteComment?: (commentId: string) => boolean
}) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return (
      <View style={[styles.container, styles.screenPad]}>
        <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
        <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
      </View>
    )
  }
  if (error || !item) {
    return (
      <View style={[styles.container, styles.screenPad]}>
        <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
        <ErrorState
          message={error || t('circlePostDetail.loadFailed')}
          onRetry={onRetry}
          retryLabel={onRetry ? t('common.retry') : undefined}
          colorScheme={colorScheme}
        />
      </View>
    )
  }

  return (
    <PageShell
      header={
        <PageShell.Header inset={0}>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.headerTitle} numberOfLines={1}>
            {t('circlePostDetail.title')}
          </Text>
        </PageShell.Header>
      }
    >
      <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.postCard}>
          <Text style={styles.postTitle}>{item.title}</Text>
          <View style={styles.metaRow}>
            {item.authorName ? (
              <Text style={styles.metaStrong} numberOfLines={1}>
                {item.authorName}
              </Text>
            ) : null}
            <Text style={styles.metaText}>{item.createdAt.slice(0, 10)}</Text>
          </View>
          {item.content ? <Text style={styles.postContent}>{item.content}</Text> : null}
          {item.images && item.images.length > 0 ? (
            <View style={styles.imageGrid}>
              {item.images.map((uri, index) => (
                <AppImage
                  key={`${uri}-${index}`}
                  source={{ uri }}
                  style={styles.image}
                  resizeMode="cover"
                />
              ))}
            </View>
          ) : null}
          <View style={styles.statsRow}>
            <Tappable
              onPress={onToggleLike}
              accessibilityRole="button"
              accessibilityLabel={
                liked ? t('circlePostDetail.liked') : t('circlePostDetail.like')
              }
              style={[styles.statBadge, liked ? styles.statBadgeActive : null]}
            >
              <Heart
                size={ICON_SIZES.sm}
                color={liked ? tk.danger.deepText : tk.text.secondary}
              />
              <Text style={styles.statText}>
                {liked ? t('circlePostDetail.liked') : t('circlePostDetail.like')}
              </Text>
              <Text style={styles.statText}>{item.likeCount ?? 0}</Text>
            </Tappable>
            <View style={styles.statBadge}>
              <Eye size={ICON_SIZES.sm} color={tk.text.secondary} />
              <Text style={styles.statText}>{item.viewCount ?? 0}</Text>
            </View>
            <View style={styles.statBadge}>
              <MessageSquare size={ICON_SIZES.sm} color={tk.text.secondary} />
              <Text style={styles.statText}>{item.replyCount}</Text>
            </View>
          </View>
          {onDeletePost ? (
            <Button variant="outline" size="sm" onPress={onDeletePost}>
              {t('circlePostDetail.deletePost')}
            </Button>
          ) : null}
        </View>

        <View style={styles.commentsSection}>
          <Text style={styles.sectionTitle}>
            {t('circlePostDetail.comments')} {comments.length}
          </Text>
          {commentsLoading ? (
            <View style={styles.loadingRow}>
              <Loading size={ICON_SIZES.xl} color={tk.text.secondary} />
              <Text style={styles.metaText}>{t('circle.index.loading')}</Text>
            </View>
          ) : comments.length === 0 ? (
            <EmptyState
              bare
              title={t('circlePostDetail.commentsEmpty')}
              colorScheme={colorScheme}
              barePadding="sm"
            />
          ) : (
            comments.map((comment) => (
              <View key={comment.id} style={styles.commentCard}>
                <View style={styles.commentHead}>
                  <Text style={styles.metaStrong} numberOfLines={1}>
                    {comment.nickname || t('circlePostDetail.anonymous')}
                  </Text>
                  <Text style={styles.metaText}>{comment.createdAt.slice(0, 10)}</Text>
                </View>
                <Text style={styles.commentContent}>{comment.content}</Text>
                {onDeleteComment && (!canDeleteComment || canDeleteComment(comment.id)) ? (
                  <Tappable
                    onPress={() => onDeleteComment(comment.id)}
                    accessibilityRole="button"
                    accessibilityLabel={t('circlePostDetail.deleteComment')}
                    style={styles.commentDelete}
                  >
                    <Trash2 size={ICON_SIZES.xs} color={tk.text.secondary} />
                    <Text style={styles.metaText}>{t('circlePostDetail.deleteComment')}</Text>
                  </Tappable>
                ) : null}
              </View>
            ))
          )}
        </View>
      </ScrollView>
      <View style={styles.inputRow}>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={commentText}
          onChangeText={onCommentChange}
          placeholder={t('circlePostDetail.commentPlaceholder')}
          placeholderTextColor={tk.text.secondary}
        />
        <Button
          variant="default"
          size="sm"
          onPress={onSubmitComment}
          disabled={!commentText.trim() || commentSubmitting}
          accessibilityLabel={t('circlePostDetail.submitComment')}
        >
          {t('circlePostDetail.submitComment')}
        </Button>
      </View>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    screenPad: { paddingHorizontal: rnSpacingFor.pagePadX },
    headerTitle: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    postCard: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
      marginTop: rnSpacing.md,
    },
    postTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    metaStrong: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.secondary,
    },
    metaText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    postContent: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    imageGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
    },
    image: {
      width: '31%',
      aspectRatio: 1,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
    },
    statsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.xs,
    },
    statBadge: {
      ...badgeBox,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      backgroundColor: tk.surface.card,
    },
    statBadgeActive: {
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.selected,
    },
    statText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    commentsSection: {
      marginTop: rnSpacing.xl,
      gap: rnSpacingFor.cardGap,
    },
    sectionTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    loadingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing.xl,
    },
    commentCard: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
      gap: rnSpacing.xs,
    },
    commentHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    commentContent: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    commentDelete: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: rnSpacing['2xs'],
      marginTop: rnSpacing.xs,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
      paddingHorizontal: rnSpacingFor.pagePadX,
    },
    input: {
      flex: 1,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['md-loose'],
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
      backgroundColor: tk.surface.inputBg,
    },
  })
}