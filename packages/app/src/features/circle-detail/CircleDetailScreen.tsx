// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { MessageSquare } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { CircleDetailItem, CircleDetailScreenProps, CirclePostItem } from '../../types'

import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'

import { badgeBox, cardSurfaceRaised, Button, Loading } from '@ihui/ui-native'
/** 圈子详情/Props 类型 re-export(单一来源 @ihui/types) */
export type { CircleDetailItem, CircleDetailScreenProps, CirclePostItem }

/**
 * 圈子详情共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header(返回)+ 标题 + 统计(成员数/帖子数)
 * + 描述 + 操作按钮(未加入:加入;已加入:成员/发帖/退出)。
 * 平台特定(导航 / API 调用)由 wrapper 通过 props 注入。
 */
export function CircleDetailScreen({
  t,
  item,
  loading,
  error,
  onJoin,
  onLeave,
  onPressPost,
  onPressMembers,
  onBack,
  onRetry,
  posts = [],
  postsLoading = false,
  postsError = '',
  colorScheme = 'light',
}: CircleDetailScreenProps & { onRetry?: () => void }) {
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
          message={error || t('circleDetail.loadFailed')}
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
          <Text style={styles.title}>{item.name}</Text>
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('circleDetail.posts')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="circle-detail-hero"
      />
      <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.statsRow}>
          <View style={styles.statBadge}>
            <Text style={styles.statText}>
              {item.memberCount} {t('circleDetail.members')}
            </Text>
          </View>
          <View style={styles.statBadge}>
            <Text style={styles.statText}>
              {item.postCount} {t('circleDetail.posts')}
            </Text>
          </View>
        </View>
        <Text style={styles.description}>{item.description || '—'}</Text>
        <View style={styles.actions}>
          {item.isJoined ? (
            <>
              <Button variant="outline" style={styles.actionBtn} onPress={onPressMembers}>
                {t('circleDetail.membersAction')}
              </Button>
              <Button style={styles.actionBtn} onPress={onPressPost}>
                {t('circleDetail.post')}
              </Button>
              <Button variant="outline" style={styles.actionBtn} onPress={onLeave}>
                {t('circleDetail.leave')}
              </Button>
            </>
          ) : (
            <Button style={styles.actionBtn} onPress={onJoin}>
              {t('circleDetail.join')}
            </Button>
          )}
        </View>

        <View style={styles.postsSection}>
          <Text style={styles.postsTitle}>{t('circleDetail.posts')}</Text>
          {postsLoading ? (
            <View style={styles.postsState}>
              <Loading size={ICON_SIZES.xl} color={tk.text.secondary} />
              <Text style={styles.postsStateText}>{t('circle.index.loading')}</Text>
            </View>
          ) : postsError ? (
            <Text style={styles.postsError}>{postsError}</Text>
          ) : posts.length === 0 ? (
            <Text style={styles.postsEmpty}>{t('circle.empty')}</Text>
          ) : (
            posts.map((post) => (
              <View key={post.id} style={styles.postCard}>
                <Text style={styles.postTitle} numberOfLines={2}>
                  {post.title}
                </Text>
                {post.content ? (
                  <Text style={styles.postContent} numberOfLines={3}>
                    {post.content}
                  </Text>
                ) : null}
                <View style={styles.postMeta}>
                  {post.authorName ? (
                    <Text style={styles.postMetaText} numberOfLines={1}>
                      {post.authorName}
                    </Text>
                  ) : null}
                  <Text style={styles.postMetaText}>{post.createdAt.slice(0, 10)}</Text>
                  <View style={styles.postMetaStat}>
                    <MessageSquare size={ICON_SIZES.xs} color={tk.text.secondary} />
                    <Text style={styles.postMetaText}>{post.replyCount}</Text>
                  </View>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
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
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.md,
    },
    statsRow: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
      marginBottom: rnSpacing.md,
    },
    statBadge: {
      ...badgeBox,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
    },
    statText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    description: {
      fontSize: rnType.title.size,
      lineHeight: rnType.strong.lineHeight,
      color: tk.text.primary,
    },
    actions: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.xl,
    },
    actionBtn: {
      flex: 1,
    },
    postsSection: {
      marginTop: rnSpacing['2xl'],
      gap: rnSpacing.sm,
    },
    postsTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    postsState: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing.xl,
    },
    postsStateText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    postsError: {
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
      paddingVertical: rnSpacing.md,
    },
    postsEmpty: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      paddingVertical: rnSpacing.xl,
    },
    postCard: {
      ...cardSurfaceRaised(tk),
      borderWidth: STROKE_WIDTH.hairline,
      padding: rnSpacing.md,
      gap: rnSpacing.xs,
    },
    postTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    postContent: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    postMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.xs,
    },
    postMetaText: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
    },
    postMetaStat: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
