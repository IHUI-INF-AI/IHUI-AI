// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { ChevronRight } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { ScreenSkeleton } from '../../components/ScreenStates'
import type { AgentCreateScreenProps } from '../../types'

import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { TextField } from '../../components/TextField'

import { Button, buttonForeground, Tappable } from '@ihui/ui-native'
/** Agent 创建共享屏 — props 注入式跨端组件(表单,状态由 wrapper 管理) */
export type { AgentCreateScreenProps }

export function AgentCreateScreen({
  t,
  variant = 'market',
  name,
  description,
  systemPrompt,
  category,
  isPublic,
  saving,
  error,
  notice,
  onNameChange,
  onDescriptionChange,
  onSystemPromptChange,
  onCategoryChange,
  onTogglePublic,
  modelLabel,
  onPressModel,
  onSubmit,
  onBack,
  colorScheme = 'light',
}: AgentCreateScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (saving) {
    return (
      <View style={styles.center}>
        <ScreenSkeleton variant="list" count={3} colorScheme={colorScheme} />
      </View>
    )
  }

  return (
    <PageShell
      header={
        <PageShell.Header inset={0}>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('agent.createTitle')}</Text>
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('agent.createTitle')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="agent-create-hero"
      />
      <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
        {notice ? (
          <View style={styles.noticeBox} testID="agent-create-prefill-notice">
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Text style={styles.label}>{t('agent.fieldName')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={name}
          onChangeText={onNameChange}
          placeholder={t('agentCreate.namePlaceholder')}
          placeholderTextColor={tk.text.secondary}
        />
        {variant === 'market' ? (
          <>
            <Text style={styles.label}>{t('agent.fieldCategory')}</Text>
            <TextField
              colorScheme={colorScheme}
              style={styles.input}
              value={category}
              onChangeText={onCategoryChange}
              placeholder={t('agentCreate.categoryPlaceholder')}
              placeholderTextColor={tk.text.secondary}
            />
            <Text style={styles.label}>{t('agent.fieldDescription')}</Text>
            <TextField
              colorScheme={colorScheme}
              style={[styles.input, styles.inputMultiline]}
              value={description}
              onChangeText={onDescriptionChange}
              placeholder={t('agentCreate.descPlaceholder')}
              placeholderTextColor={tk.text.secondary}
              multiline
              textAlignVertical="top"
            />
          </>
        ) : null}
        <Text style={styles.label}>{t('agentCreate.systemPrompt')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={[styles.input, styles.inputMultiline]}
          value={systemPrompt}
          onChangeText={onSystemPromptChange}
          placeholder={t('agentCreate.promptPlaceholder')}
          placeholderTextColor={tk.text.secondary}
          multiline
          textAlignVertical="top"
        />
        {onPressModel ? (
          <Tappable accessibilityRole="button" style={styles.rowToggle} onPress={onPressModel}>
            <Text style={styles.rowLabel}>{t('agentCreate.fieldModel')}</Text>
            <View style={styles.rowValueWrap}>
              <Text style={styles.rowValue} numberOfLines={1}>
                {modelLabel || t('agentCreate.modelDefault')}
              </Text>
              <ChevronRight size={ICON_SIZES.md} color={tk.text.secondary} strokeWidth={2} />
            </View>
          </Tappable>
        ) : null}
        {variant === 'market' ? (
          <Tappable accessibilityRole="button" style={styles.rowToggle} onPress={onTogglePublic}>
            <Text style={styles.rowLabel}>{t('agentCreate.isPublic')}</Text>
            <Text style={styles.rowValue}>
              {isPublic ? t('agentCreate.public') : t('agentCreate.private')}
            </Text>
          </Tappable>
        ) : null}
        <Button
          variant="default"
          style={[styles.submitBtn, saving ? styles.submitBtnDisabled : null]}
          onPress={onSubmit}
          disabled={saving}
        >
          <Text style={styles.submitBtnText}>{t('agentCreate.submit')}</Text>
        </Button>
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    noticeBox: {
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.surface.muted,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      marginBottom: rnSpacing.sm,
    },
    noticeText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: rnSpacing.lg,
      backgroundColor: tk.surface.bg,
    },
    muted: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
      marginTop: rnSpacing.sm,
    },
    title: {
      marginTop: rnSpacing.sm,
      marginBottom: rnSpacing.md,
      fontSize: rnType.display.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    error: {
      marginBottom: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.error.onBg,
    },
    label: {
      marginTop: rnSpacing.md,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    input: {
      marginTop: rnSpacing.sm,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      fontSize: rnType.title.size,
      color: tk.text.primary,
      backgroundColor: tk.surface.inputBg,
    },
    inputMultiline: { minHeight: 80, maxHeight: 160 },
    rowToggle: {
      marginTop: rnSpacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      borderRadius: rnRadiusFor.panel,
      padding: rnSpacing['md-loose'],
      backgroundColor: tk.surface.card,
    },
    rowLabel: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.primary,
    },
    rowValueWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      flexShrink: 1,
      marginLeft: rnSpacing.md,
      gap: rnSpacing.xs,
    },
    rowValue: {
      flexShrink: 1,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.DEFAULT,
    },
    submitBtn: {
      marginTop: rnSpacing.xl,
    },
    submitBtnDisabled: { opacity: 0.5 },
    submitBtnText: {
      color: buttonForeground(tk, 'primary'),
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
