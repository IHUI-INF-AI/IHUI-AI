// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, TouchableOpacity, FlatList, RefreshControl, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { ExamItem, ExamScreenProps, ExamStatus } from '../../types'

import { rnRadius, rnSpacing, rnType, FONT_WEIGHTS } from '@ihui/design-tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { GlassPage } from '../../components/GlassPage'

/** 考试/Props 类型 re-export(单一来源 @ihui/types) */
export type { ExamItem, ExamScreenProps, ExamStatus }

/**
 * 考试列表共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header + toast/error 提示 + 考试卡片列表(标题 + 状态徽章 + 描述
 * + 时长/总分/及格分/题数/尝试次数 + 起止时间 + 开始考试按钮) + 下拉刷新。
 * 状态计算依赖 Date.now(),由 wrapper 通过 getStatus 回调注入。
 * 平台特定(导航 / API 调用 / 日期格式化 / toast 提示)由 wrapper 通过 props 注入。
 */
export function ExamScreen({
  t,
  items,
  getStatus,
  loading,
  refreshing,
  error,
  toast,
  onRefresh,
  onStart,
  onBack,
  onRetry,
  colorScheme = 'light',
  titleText,
  subtitleText,
  renderBadge,
  renderExtra,
  renderAction,
  hideAttempts = false,
  pagination,
}: ExamScreenProps & {
  onRetry?: () => void
  /** 分页槽（Web 端 20 条/页时需要）；不传则与移动端原行为一致。 */
  pagination?: {
    page: number
    totalPages: number
    onChange: (page: number) => void
    label?: string
  }
}) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const statusStyle = (status: ExamStatus) => {
    if (status === 'inProgress') {
      return { bg: tk.success.lighter, text: tk.success.deepText }
    }
    if (status === 'ended') {
      return { bg: tk.danger.light, text: tk.danger.deepText }
    }
    return { bg: tk.surface.muted, text: tk.text.secondary }
  }

  const statusKey = (status: ExamStatus) => {
    if (status === 'ended') return 'exam.ended'
    if (status === 'notStarted') return 'exam.notStarted'
    return 'exam.inProgress'
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      </View>
    )
  }

  if (error && items.length === 0) {
    return (
      <View style={styles.container}>
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('exam.retry')}
          colorScheme={colorScheme}
        />
      </View>
    )
  }

  return (
    <GlassPage
      style={styles.container}
      title={titleText ?? t('exam.title')}
      onBack={onBack}
      subtitle={subtitleText ?? t('exam.subtitle')}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      {toast ? <Text style={styles.toastText}>{toast}</Text> : null}
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <FlatList<ExamItem>
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listBody}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={<EmptyState title={t('exam.empty')} colorScheme={colorScheme} />}
        ListFooterComponent={
          pagination && pagination.totalPages > 1 ? (
            <View style={styles.pager}>
              <TouchableOpacity
                style={[styles.pagerBtn, pagination.page <= 1 ? styles.pagerBtnDisabled : null]}
                disabled={pagination.page <= 1}
                accessibilityRole="button"
                onPress={() => pagination.onChange(pagination.page - 1)}
              >
                <Text style={styles.pagerBtnText}>{t('common.prevPage')}</Text>
              </TouchableOpacity>
              <Text style={styles.pagerLabel}>
                {pagination.label ?? `${pagination.page} / ${pagination.totalPages}`}
              </Text>
              <TouchableOpacity
                style={[
                  styles.pagerBtn,
                  pagination.page >= pagination.totalPages ? styles.pagerBtnDisabled : null,
                ]}
                disabled={pagination.page >= pagination.totalPages}
                accessibilityRole="button"
                onPress={() => pagination.onChange(pagination.page + 1)}
              >
                <Text style={styles.pagerBtnText}>{t('common.nextPage')}</Text>
              </TouchableOpacity>
            </View>
          ) : null
        }
        renderItem={({ item }) => {
          const status = getStatus(item)
          const sc = statusStyle(status)
          // hideAttempts:宿主数据面没有次数字段(Web)⇒ 不渲染该行,也不能把 0 当成已用完
          const attemptCount = item.attemptCount
          const maxAttempts = item.maxAttempts
          const canStart =
            status === 'inProgress' && (maxAttempts === 0 || attemptCount < maxAttempts)
          return (
            <View style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {item.title}
                </Text>
                {renderBadge ? (
                  renderBadge(item)
                ) : (
                  <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
                    <Text style={[styles.statusText, { color: sc.text }]}>
                      {t(statusKey(status))}
                    </Text>
                  </View>
                )}
              </View>
              {item.description ? (
                <Text style={styles.cardDesc} numberOfLines={2}>
                  {item.description}
                </Text>
              ) : null}
              <View style={styles.metaWrap}>
                <Text style={styles.metaText}>
                  {t('exam.duration')}:{item.duration}m
                </Text>
                <Text style={styles.metaText}>
                  {t('exam.totalScore')}:{item.totalScore}
                </Text>
                <Text style={styles.metaText}>
                  {t('exam.passScore')}:{item.passScore}
                </Text>
              </View>
              <View style={styles.metaWrap}>
                <Text style={styles.metaText}>
                  {t('exam.questionCountLabel')}:{item.questionCount}
                </Text>
                {hideAttempts ? null : (
                  <Text style={styles.metaText}>
                    {t('exam.attempts')}:{attemptCount}/{maxAttempts || '∞'}
                  </Text>
                )}
              </View>
              {item.startTime ? (
                <Text style={styles.metaText}>
                  {t('exam.startExam')}:{item.startTime}
                </Text>
              ) : null}
              {item.endTime ? (
                <Text style={styles.metaText}>
                  {t('exam.end')}:{item.endTime}
                </Text>
              ) : null}
              {renderExtra ? renderExtra(item) : null}
              <View style={styles.actionRow}>
                {renderAction ? (
                  renderAction(item, canStart)
                ) : (
                  <TouchableOpacity
                    accessibilityRole="button"
                    style={[styles.startBtn, !canStart && styles.startBtnDisabled]}
                    onPress={() => onStart(item)}
                    disabled={!canStart}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.startBtnText}>{t('eduExamListPage.start')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )
        }}
      />
    </GlassPage>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    subtitle: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.secondary },
    toastText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.xs,
      fontSize: rnType.body.size,
      color: tk.brand.DEFAULT,
    },
    errorText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.xs,
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
    },
    listBody: { padding: rnSpacing['md-loose'], paddingBottom: rnSpacing['3xl'] },
    separator: { height: 10 },
    pager: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing['md-loose'],
    },
    pagerBtn: {
      paddingVertical: rnSpacing.sm,
      paddingHorizontal: rnSpacing['md-loose'],
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.card,
    },
    pagerBtnDisabled: { opacity: 0.45 },
    pagerBtnText: { fontSize: rnType.bodySm.size, color: tk.text.primary },
    pagerLabel: { fontSize: rnType.bodySm.size, color: tk.text.secondary },
    card: {
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.light,
    },
    cardHead: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
    },
    cardTitle: {
      flex: 1,
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    statusBadge: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
      overflow: 'hidden',
    },
    statusText: { fontSize: rnType.caption.size },
    cardDesc: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.secondary },
    metaWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.md,
      marginTop: rnSpacing.sm,
    },
    metaText: { fontSize: rnType.body.size, color: tk.text.secondary },
    actionRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      marginTop: rnSpacing['sm-loose'],
    },
    startBtn: {
      paddingHorizontal: rnSpacing.lg,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
    },
    startBtnDisabled: { backgroundColor: tk.border.light },
    startBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
