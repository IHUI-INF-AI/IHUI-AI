// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnSpacing, rnType, rnSpacingFor } from '@ihui/design-tokens'
import { useMemo } from 'react'
import { View, Text, ScrollView, StyleSheet, Platform } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AnnouncementDetailItem, AnnouncementDetailScreenProps } from '../../types'

import { BackChevron } from '../../components/BackChevron'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'

/** 公告详情/Props 类型 re-export(单一来源 @ihui/types) */
export type { AnnouncementDetailItem, AnnouncementDetailScreenProps }

/**
 * 公告详情共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染返回按钮 + 公告标题 + 作者/发布时间 + 正文。
 * 平台特定(导航 / API 调用)由 wrapper 通过 props 注入。
 */
export function AnnouncementDetailScreen({
  t,
  item,
  loading,
  error,
  onBack,
  onRetry,
  colorScheme = 'light',
  headerExtra,
  actions,
  renderContent,
  footer,
  hideHeader = false,
}: AnnouncementDetailScreenProps & { onRetry?: () => void }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) return <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />

  if (error || !item)
    return (
      <ErrorState
        message={error || t('announcementDetail.empty')}
        onRetry={onRetry}
        retryLabel={t('common.back')}
        colorScheme={colorScheme}
      />
    )

  return (
    <PageShell
      header={
        !hideHeader ? (
          <PageShell.Header inset={0}>
            <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
            <Text style={styles.title}>{item.title}</Text>
          </PageShell.Header>
        ) : null
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('announcementDetail.empty')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="announcement-detail-hero"
      />
      <ScrollView style={styles.container} contentContainerStyle={styles.contentWrap}>
        {headerExtra || actions ? (
          <View style={styles.badgeRow}>
            {headerExtra ? <View style={styles.badgeLeft}>{headerExtra}</View> : null}
            {actions ? <View style={styles.actionsRight}>{actions}</View> : null}
          </View>
        ) : null}
        <View style={styles.metaRow}>
          {item.author ? <Text style={styles.author}>{item.author}</Text> : null}
          <Text style={[styles.meta, !item.author && styles.metaAlone]}>{item.publishTime}</Text>
        </View>
        {renderContent ? renderContent() : <Text style={styles.content}>{item.content}</Text>}
        {footer ? <View style={styles.footerWrap}>{footer}</View> : null}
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
    contentWrap: {
      paddingBottom: rnSpacingFor.pageBottom,
    },
    badgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginTop: rnSpacing.sm,
    },
    badgeLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      flex: 1,
      minWidth: 0,
    },
    actionsRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginLeft: 'auto',
    },
    footerWrap: {
      marginTop: rnSpacing.lg,
    },
    title: {
      marginTop: rnSpacing.sm,
      // web 产物锁 22(web 快照/读数不变);原生侧落 heading 20 档
      fontSize: Platform.OS === 'web' ? 22 : rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    metaRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: rnSpacing.sm,
      marginBottom: rnSpacing.md,
    },
    author: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      fontWeight: FONT_WEIGHTS.medium,
    },
    meta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    metaAlone: { marginLeft: 'auto' },
    content: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
