// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AgentCreateScreenProps } from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { GlassPage } from '../../components/GlassPage'

import { TextField } from '../../components/TextField'

import { Loading } from '@ihui/ui-native'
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
  onNameChange,
  onDescriptionChange,
  onSystemPromptChange,
  onCategoryChange,
  onTogglePublic,
  onSubmit,
  onBack,
  colorScheme = 'light',
}: AgentCreateScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (saving) {
    return (
      <View style={styles.center}>
        <Loading size={20} color={tk.brand.DEFAULT} />
        <Text style={styles.muted}>{t('common.loading')}</Text>
      </View>
    )
  }

  return (
    <GlassPage
      header={
        <GlassPage.Header inset={0}>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('agent.createTitle')}</Text>
        </GlassPage.Header>
      }
    >
      <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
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
        {variant === 'market' ? (
          <TouchableOpacity
            activeOpacity={0.6}
            accessibilityRole="button"
            style={styles.publicToggle}
            onPress={onTogglePublic}
          >
            <Text style={styles.publicLabel}>{t('agentCreate.isPublic')}</Text>
            <Text style={styles.publicValue}>
              {isPublic ? t('agentCreate.public') : t('agentCreate.private')}
            </Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity
          activeOpacity={0.6}
          accessibilityRole="button"
          style={[styles.submitBtn, saving ? styles.submitBtnDisabled : null]}
          onPress={onSubmit}
          disabled={saving}
        >
          <Text style={styles.submitBtnText}>{t('agentCreate.submit')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </GlassPage>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing['3xl'],
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: rnSpacing.lg,
      backgroundColor: tk.surface.bg,
    },
    muted: { fontSize: rnType.body.size, color: tk.text.secondary, marginTop: rnSpacing.sm },
    title: {
      marginTop: rnSpacing.sm,
      marginBottom: rnSpacing.md,
      fontSize: rnType.display.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    error: { marginBottom: rnSpacing.sm, fontSize: rnType.body.size, color: tk.error.onBg },
    label: { marginTop: rnSpacing.md, fontSize: rnType.body.size, color: tk.text.secondary },
    input: {
      marginTop: rnSpacing.sm,
      borderWidth: 1,
      borderColor: tk.border.light,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      fontSize: rnType.title.size,
      color: tk.text.primary,
      backgroundColor: tk.surface.muted,
    },
    inputMultiline: { minHeight: 80, maxHeight: 160 },
    publicToggle: {
      marginTop: rnSpacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderWidth: 1,
      borderColor: tk.border.light,
      borderRadius: rnRadius.xl,
      padding: rnSpacing['md-loose'],
      backgroundColor: tk.surface.card,
    },
    publicLabel: { fontSize: rnType.title.size, color: tk.text.primary },
    publicValue: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.DEFAULT,
    },
    submitBtn: {
      marginTop: rnSpacing.xl,
      height: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    submitBtnDisabled: { opacity: 0.5 },
    submitBtnText: {
      color: tk.surface.light,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
