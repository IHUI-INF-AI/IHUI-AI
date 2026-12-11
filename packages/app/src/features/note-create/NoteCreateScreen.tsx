// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { NoteCreateScreenProps } from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { GlassPage } from '../../components/GlassPage'

import { TextField } from '../../components/TextField'

import { Loading } from '@ihui/ui-native'
/** 笔记创建共享屏 — props 注入式跨端组件(状态由 wrapper 管理,isPublic 用模拟 Switch) */
export type { NoteCreateScreenProps }

export function NoteCreateScreen({
  t,
  title,
  content,
  tags,
  isPublic,
  saving,
  error,
  onTitleChange,
  onContentChange,
  onTagsChange,
  onTogglePublic,
  onSubmit,
  onBack,
  colorScheme = 'light',
}: NoteCreateScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (saving) {
    return (
      <View style={styles.center}>
        <Loading size={20} />
        <Text style={styles.muted}>{t('common.loading')}</Text>
      </View>
    )
  }

  return (
    <GlassPage
      header={
        <GlassPage.Header inset={0}>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('noteCreate.title')}</Text>
        </GlassPage.Header>
      }
    >
      <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Text style={styles.label}>{t('noteCreate.titleLabel')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={title}
          onChangeText={onTitleChange}
          placeholder={t('noteCreate.titlePlaceholder')}
          placeholderTextColor={tk.text.secondary}
        />
        <Text style={styles.label}>{t('noteCreate.contentLabel')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={[styles.input, styles.textarea]}
          value={content}
          onChangeText={onContentChange}
          placeholder={t('noteCreate.contentPlaceholder')}
          placeholderTextColor={tk.text.secondary}
          multiline
          textAlignVertical="top"
        />
        <Text style={styles.label}>{t('noteCreate.tagsLabel')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={tags}
          onChangeText={onTagsChange}
          placeholder={t('noteCreate.tagsPlaceholder')}
          placeholderTextColor={tk.text.secondary}
        />
        <TouchableOpacity
          activeOpacity={0.6}
          accessibilityRole="button"
          style={styles.visibilityRow}
          onPress={onTogglePublic}
        >
          <Text style={styles.visibilityLabel}>{t('noteCreate.isPublic')}</Text>
          <View
            style={[styles.switchTrack, isPublic ? styles.switchTrackOn : styles.switchTrackOff]}
          >
            <View
              style={[styles.switchThumb, isPublic ? styles.switchThumbOn : styles.switchThumbOff]}
            />
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.6}
          accessibilityRole="button"
          style={[styles.submitBtn, saving && styles.submitDisabled]}
          onPress={onSubmit}
          disabled={saving}
        >
          <Text style={styles.submitText}>
            {saving ? t('common.loading') : t('noteCreate.submit')}
          </Text>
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
      backgroundColor: tk.surface.bg,
      padding: rnSpacing.lg,
    },
    muted: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.secondary },
    error: { fontSize: rnType.body.size, color: tk.danger.deepText, marginBottom: rnSpacing.sm },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.md,
    },
    label: { marginTop: rnSpacing.md, fontSize: rnType.body.size, color: tk.text.secondary },
    input: {
      marginTop: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      fontSize: rnType.title.size,
      color: tk.text.primary,
      backgroundColor: tk.surface.muted,
    },
    textarea: { minHeight: 120, maxHeight: 240 },
    visibilityRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: rnSpacing.lg,
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.xl,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    visibilityLabel: { fontSize: rnType.title.size, color: tk.text.primary },
    switchTrack: {
      width: 44,
      height: rnControlHeight.mini,
      borderRadius: rnRadius.lg,
      padding: rnSpacing['2xs'],
      justifyContent: 'center',
    },
    switchTrackOn: { backgroundColor: tk.success.DEFAULT },
    switchTrackOff: { backgroundColor: tk.text.secondary },
    // surface-light-exempt: 开关旋钮 —— 20px 白圆点压在 success/secondary 轨道上,是控件本体不是区域底色 until 2027-12-10
    // surface-light-exempt: 开关旋钮 —— 20px 白圆点压在 success/secondary 轨道上,是控件本体不是区域底色 until 2027-12-10
    switchThumb: { width: 20, height: 20, borderRadius: 20 / 2, backgroundColor: tk.surface.light },
    switchThumbOn: { alignSelf: 'flex-end' },
    switchThumbOff: { alignSelf: 'flex-start' },
    submitBtn: {
      marginTop: rnSpacing.xl,
      paddingVertical: rnSpacing.md,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
    },
    submitDisabled: { backgroundColor: tk.text.secondary },
    submitText: {
      color: tk.surface.light,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
