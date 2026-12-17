// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, Text, View, StyleSheet } from 'react-native'
import { Check } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState } from '../../components/ScreenStates'
import type { AskDetailScreenProps } from '../../types'

import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { ScreenSkeleton } from '../../components/ScreenStates'

/** 问答详情共享屏 — props 注入式跨端组件 */
export type { AskDetailScreenProps }

export function AskDetailScreen({
  t,
  item,
  loading,
  error,
  onBack,
  colorScheme = 'light',
}: AskDetailScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
  }
  if (error || !item) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error || t('askDetail.loadFailed')}</Text>
        <BackChevron
          onPress={onBack}
          label={t('common.back')}
          colorScheme={colorScheme}
          style={styles.btn}
        />
      </View>
    )
  }

  return (
    <PageShell
      header={
        <PageShell.Header inset={0}>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{item.title}</Text>
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('askDetail.empty')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="ask-detail-hero"
      />
      <ScrollView style={styles.container}>
        <View style={styles.metaRow}>
          <Text style={styles.author}>{item.author}</Text>
          <Text style={styles.meta}>
            {t('askDetail.views', { count: item.views })} · {item.createdAt}
          </Text>
        </View>
        <Text style={styles.content}>{item.content}</Text>
        <Text style={styles.sectionTitle}>
          {t('askDetail.answers', { count: item.answers.length })}
        </Text>
        {item.answers.length === 0 ? (
          <EmptyState
            bare
            title={t('askDetail.empty')}
            colorScheme={colorScheme}
            barePadding="sm"
          />
        ) : (
          item.answers.map((a) => (
            <View key={a.id} style={[styles.answer, a.isAccepted && styles.accepted]}>
              <View style={styles.answerHead}>
                <Text style={styles.author}>{a.author}</Text>
                {a.isAccepted ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Check size={ICON_SIZES.xs} color={tk.success.deepText} strokeWidth={3} />
                    <Text style={styles.acceptedTag}>{t('askDetail.accepted')}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.answerContent}>{a.content}</Text>
              <Text style={styles.meta}>{a.createdAt}</Text>
            </View>
          ))
        )}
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
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.bg,
      padding: rnSpacing.lg,
    },
    muted: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    error: {
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
      marginBottom: rnSpacing.sm,
      textAlign: 'center',
    },
    btn: { marginTop: rnSpacing.md },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    metaRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: rnSpacing['xs-loose'],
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
    content: {
      fontSize: rnType.title.size,
      lineHeight: rnType.strong.lineHeight,
      color: tk.text.medium,
      marginBottom: rnSpacing.lg,
    },
    sectionTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      marginBottom: rnSpacing.sm,
    },
    answer: {
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.panel,
      borderWidth: STROKE_WIDTH.base,
      borderColor: 'transparent',
      backgroundColor: tk.surface.card,
      marginBottom: rnSpacing.md,
    },
    accepted: { borderColor: tk.stroke.success, backgroundColor: tk.stroke.success },
    answerHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    acceptedTag: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.success.deepText,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    answerContent: {
      marginTop: rnSpacing['xs-loose'],
      fontSize: rnType.body.size,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
