// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { FONT_WEIGHTS, rnRadius, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import type { ExamReviewListProps } from '@ihui/types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState } from '../../components/ScreenStates'
import { cardSurface } from '@ihui/ui-native'

/**
 * 题目回顾列表共享段(原小程序 ./review-list 与 web PageClient 详情列表的单源)。
 * 纯 RN 原语 + tokens;文案、单位、序号格式全部宿主注入,避免两端键族被强行合并。
 * wrongTitle 缺省时不渲染错题计数行(web 详情列表无此段)。
 */
export function ReviewList({
  items,
  title,
  labels,
  wrongTitle,
  emptyText,
  colorScheme = 'light',
}: ExamReviewListProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const wrongCount = items.filter((it) => !it.isCorrect).length

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      {wrongTitle && wrongCount > 0 ? (
        <View style={styles.wrongRow}>
          <Text style={styles.wrongLabel}>{wrongTitle}</Text>
          <Text style={styles.wrongCount}>{wrongCount}</Text>
        </View>
      ) : null}
      {items.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState
            bare
            bareSize="body"
            barePadding="none"
            colorScheme={colorScheme}
            title={emptyText}
          />
        </View>
      ) : (
        items.map((it, idx) => (
          <View key={it.id} style={styles.card}>
            <View style={styles.cardHead}>
              <Text style={styles.index}>{labels.questionIndex(idx + 1)}</Text>
              {/* error-presentation-exempt: 考试结果逐题的答对/答错状态词，属于评分结果数据 */}
              <Text
                style={[
                  styles.status,
                  { color: it.isCorrect ? tk.success.deepText : tk.danger.DEFAULT },
                ]}
              >
                {it.isCorrect ? labels.correct : labels.wrong}
              </Text>
              <Text style={styles.score}>{labels.score(it.score)}</Text>
            </View>
            <Text style={styles.cardTitle}>{it.title}</Text>
            {it.myAnswer ? (
              /* error-presentation-exempt: 考试结果逐题作答行按对错着色的答案文本，属于评分结果数据 */
              <Text
                style={[
                  styles.line,
                  { color: it.isCorrect ? tk.success.deepText : tk.danger.DEFAULT },
                ]}
              >
                {labels.yourAnswer}
                {it.myAnswer}
              </Text>
            ) : null}
            {it.correctAnswer ? (
              <Text style={[styles.line, { color: tk.success.deepText }]}>
                {labels.correctAnswer}
                {it.correctAnswer}
              </Text>
            ) : null}
            {it.analysis ? (
              <Text style={[styles.line, { color: tk.text.secondary }]}>
                {labels.analysis}
                {it.analysis}
              </Text>
            ) : null}
          </View>
        ))
      )}
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { gap: rnSpacingFor.cardGap },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    wrongRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    wrongLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    wrongCount: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.danger.deepText,
    },
    empty: {
      paddingVertical: rnSpacing['2xl'],
      alignItems: 'center',
      borderRadius: rnRadius.md,
      backgroundColor: 'transparent',
    },
    card: {
      ...cardSurface(tk),
      gap: rnSpacing.sm,
      padding: rnSpacing['sm-loose'],
    },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    index: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    status: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    score: {
      marginLeft: 'auto',
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    cardTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    line: { fontSize: rnType.label.size, lineHeight: rnType.label.lineHeight },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
