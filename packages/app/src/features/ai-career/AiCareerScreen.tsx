// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import type { AiCareerReportFormat } from '@ihui/types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState } from '../../components/ScreenStates'
import type { AiCareerScreenProps } from '../../types'

import {
  STROKE_WIDTH,
  rnSpacingFor,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnControlHeight,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { TextField } from '../../components/TextField'

import { cardSurface, Button, buttonForeground, OptionChip, Tappable } from '@ihui/ui-native'
/** 导出格式选项(PDF/Word/PPT 为通用专名,无需 i18n) */
const REPORT_FORMATS: ReadonlyArray<{ value: AiCareerReportFormat; label: string }> = [
  { value: 'pdf', label: 'PDF' },
  { value: 'word', label: 'Word' },
  { value: 'ppt', label: 'PPT' },
]

/** AI 生涯指导 — 孩子学业问卷共享屏(props 注入式跨端组件,纯 UI,不依赖平台 API) */
export type { AiCareerScreenProps }

export function AiCareerScreen({
  t,
  questions,
  formData,
  error,
  submitting,
  onSelectOption,
  onInputChange,
  onSubmit,
  onBack,
  colorScheme = 'light',
  result,
  format = 'pdf',
  onFormatChange,
  onExport,
  exporting = false,
  titleText,
  subtitleText,
  submitLabel,
  resultTitle,
  exportLabel,
  submitDisabled = false,
}: AiCareerScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PageShell
      title={titleText ?? 'AI生涯指导'}
      onBack={onBack}
      subtitle={subtitleText ?? '填写孩子学业情况问卷，提交后获取 AI 学业建议'}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={titleText ?? 'AI生涯指导'}
        style={{ marginBottom: rnSpacing.sm }}
        testID="ai-career-hero"
      />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {questions.map((q) => (
          <View key={q.key} style={styles.questionCard}>
            <Text style={styles.questionTitle}>
              {q.required ? <Text style={styles.required}>* </Text> : null}
              {q.title}
            </Text>

            {(q.type === 'choice' || q.type === 'score') && (
              <View style={q.type === 'score' ? styles.scoreRow : styles.optionsContainer}>
                {(q.options ?? []).map((opt) => {
                  const active = formData[q.key] === opt.value
                  if (q.type === 'score') {
                    return (
                      <Tappable
                        accessibilityRole="button"
                        key={opt.value}
                        style={[styles.scoreItem, active && styles.optionItemActive]}
                        onPress={() => onSelectOption(q.key, opt.value)}
                      >
                        <Text style={[styles.scoreText, active && styles.optionTextActive]}>
                          {opt.label}
                        </Text>
                      </Tappable>
                    )
                  }
                  return (
                    <Tappable
                      accessibilityRole="button"
                      key={opt.value}
                      style={[styles.optionItem, active && styles.optionItemActive]}
                      onPress={() => onSelectOption(q.key, opt.value)}
                    >
                      <Text style={[styles.optionText, active && styles.optionTextActive]}>
                        {opt.label}
                      </Text>
                    </Tappable>
                  )
                })}
              </View>
            )}

            {(q.type === 'input' || q.type === 'textarea') && (
              <TextField
                colorScheme={colorScheme}
                style={q.type === 'textarea' ? styles.textareaInput : styles.inputField}
                value={formData[q.key]}
                onChangeText={(value) => onInputChange(q.key, value)}
                placeholder={q.placeholder}
                placeholderTextColor={tk.text.secondary}
                maxLength={q.maxLength}
                multiline={q.type === 'textarea'}
                textAlignVertical={q.type === 'textarea' ? 'top' : 'center'}
              />
            )}
          </View>
        ))}

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        <View style={styles.submitContainer}>
          <Button
            variant="default"
            style={[styles.submitBtn, (submitting || submitDisabled) && styles.submitBtnDisabled]}
            onPress={onSubmit}
            disabled={submitting || submitDisabled}
          >
            <Text style={styles.submitBtnText}>
              {submitting ? t('common.submitting') : (submitLabel ?? '提交问卷')}
            </Text>
          </Button>
        </View>

        {result !== undefined || onExport ? (
          <View style={styles.reportCard}>
            <View style={styles.reportHeader}>
              <Text style={styles.reportTitle}>{resultTitle ?? 'AI 学业建议'}</Text>
              {onExport ? (
                <Button
                  style={!result || exporting ? styles.exportBtnDisabled : undefined}
                  onPress={onExport}
                  disabled={!result || exporting}
                >
                  <Text
                    style={[
                      styles.exportBtnText,
                      (!result || exporting) && styles.exportBtnTextDisabled,
                    ]}
                  >
                    {exporting
                      ? t('career.exportingReport')
                      : (exportLabel ?? t('studentPage.exportReport'))}
                  </Text>
                </Button>
              ) : null}
            </View>

            {onExport && onFormatChange ? (
              <View style={styles.formatRow}>
                {REPORT_FORMATS.map((item) => {
                  const active = format === item.value
                  return (
                    <OptionChip
                      key={item.value}
                      selected={active}
                      role="radio"
                      onPress={() => onFormatChange(item.value)}
                      disabled={exporting}
                      label={item.label}
                      variant="outline"
                      palette={{
                        activeBg: tk.brand.cta,
                        activeBorder: tk.stroke.selected,
                        activeText: tk.brand.ctaForeground,
                        activeWeight: FONT_WEIGHTS.semibold,
                        inactiveBg: tk.surface.muted,
                        inactiveBorder: tk.stroke.default,
                        inactiveText: tk.text.medium,
                        inactiveWeight: FONT_WEIGHTS.regular,
                      }}
                      style={styles.formatChip}
                      textStyle={styles.formatText}
                    />
                  )
                })}
              </View>
            ) : null}

            {result ? (
              <Text style={styles.reportBody}>{result}</Text>
            ) : (
              <EmptyState
                bare
                title={t('career.exportEmptyHint')}
                colorScheme={colorScheme}
                barePadding="sm"
              />
            )}
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    content: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    backBtn: { paddingBottom: rnSpacing.xs },
    questionCard: {
      ...cardSurface(tk),
      paddingVertical: rnSpacing.lg,
      marginBottom: rnSpacing.md,
    },
    questionTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      lineHeight: rnType.title.lineHeight,
      marginBottom: rnSpacing['md-loose'],
    },
    required: { color: tk.danger.deepText },
    optionsContainer: { gap: rnSpacing['sm-loose'] },
    optionItem: {
      paddingVertical: rnSpacing.md,
      paddingHorizontal: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.card,
      backgroundColor: 'transparent',
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
    },
    optionItemActive: {
      backgroundColor: tk.brand.cta,
      borderColor: tk.stroke.selected,
    },
    optionText: {
      fontSize: rnType.strong.size,
      color: tk.text.medium,
      lineHeight: rnType.strong.lineHeight,
    },
    optionTextActive: { color: tk.brand.ctaForeground },
    scoreRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    scoreItem: {
      flex: 1,
      minWidth: 44,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: rnSpacing.md,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.muted,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
    },
    scoreText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
    },
    inputField: {
      minHeight: rnControlHeight.touch,
      paddingHorizontal: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.inputBg,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      color: tk.text.primary,
    },
    textareaInput: {
      minHeight: 120,
      padding: rnSpacing.md,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.inputBg,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      fontSize: rnType.strong.size,
      color: tk.text.primary,
      lineHeight: rnType.strong.lineHeight,
    },
    errorText: {
      color: tk.danger.deepText,
      fontSize: rnType.body.size,
      marginBottom: rnSpacing.sm,
    },
    submitContainer: {
      paddingVertical: rnSpacing['2xl'],
      alignItems: 'center',
    },
    submitBtn: {
      width: '100%',
    },
    submitBtnDisabled: { opacity: 0.45 },
    submitBtnText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: buttonForeground(tk, 'primary'),
    },
    reportCard: {
      ...cardSurface(tk),
      padding: rnSpacing.lg,
    },
    reportHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
      marginBottom: rnSpacing.md,
    },
    reportTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    exportBtnDisabled: { opacity: 0.5 },
    exportBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    exportBtnTextDisabled: { color: tk.text.inverse },
    formatRow: {
      flexDirection: 'row',
      gap: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.md,
    },
    formatChip: {
      flex: 1,
      justifyContent: 'center',
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
    },
    formatText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
    },
    reportBody: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      lineHeight: rnType.strong.lineHeight,
    },
    emptyHint: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
