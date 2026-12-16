// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { NoteCreateScreenProps } from '../../types'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnControlHeight,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { PageShell } from '../../components/PageShell'

import { TextField } from '../../components/TextField'

import { Button, Loading, Tappable } from '@ihui/ui-native'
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
        <Loading size={ICON_SIZES.xl} />
        <Text style={styles.muted}>{t('common.loading')}</Text>
      </View>
    )
  }

  return (
    <PageShell
      header={
        <PageShell.Header inset={0}>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('noteCreate.title')}</Text>
        </PageShell.Header>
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
        <Tappable accessibilityRole="button" style={styles.visibilityRow} onPress={onTogglePublic}>
          <Text style={styles.visibilityLabel}>{t('noteCreate.isPublic')}</Text>
          <View
            style={[styles.switchTrack, isPublic ? styles.switchTrackOn : styles.switchTrackOff]}
          >
            <View
              style={[styles.switchThumb, isPublic ? styles.switchThumbOn : styles.switchThumbOff]}
            />
          </View>
        </Tappable>
        <Button
          variant="default"
          size="lg"
          style={styles.submitBtn}
          onPress={onSubmit}
          disabled={saving}
          accessibilityLabel={saving ? t('common.loading') : t('noteCreate.submit')}
        >
          {saving ? t('common.loading') : t('noteCreate.submit')}
        </Button>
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
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
      marginBottom: rnSpacing.sm,
    },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.md,
    },
    label: {
      marginTop: rnSpacing.md,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    input: {
      marginTop: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      fontSize: rnType.title.size,
      color: tk.text.primary,
      backgroundColor: tk.surface.inputBg,
    },
    textarea: { minHeight: 120, maxHeight: 240 },
    visibilityRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: rnSpacing.lg,
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.panel,
      borderWidth: 1,
      borderColor: tk.stroke.default,
    },
    visibilityLabel: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.primary,
    },
    switchTrack: {
      width: 44,
      height: rnControlHeight.mini,
      borderRadius: rnRadiusFor.card,
      padding: rnSpacing['2xs'],
      justifyContent: 'center',
    },
    switchTrackOn: { backgroundColor: tk.success.DEFAULT },
    switchTrackOff: { backgroundColor: tk.text.secondary },
    // surface-light-exempt: 开关旋钮 —— 20px 白圆点压在 success/secondary 轨道上,是控件本体不是区域底色 until 2027-12-10
    // surface-light-exempt: 开关旋钮 —— 20px 白圆点压在 success/secondary 轨道上,是控件本体不是区域底色 until 2027-12-10
    switchThumb: {
      width: 20,
      height: 20,
      borderRadius: rnRadiusFor.full,
      backgroundColor: tk.surface.light,
    },
    switchThumbOn: { alignSelf: 'flex-end' },
    switchThumbOff: { alignSelf: 'flex-start' },
    submitBtn: {
      marginTop: rnSpacing.xl,
      alignSelf: 'stretch',
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
