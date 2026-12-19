// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AigcPublishFile, AigcPublishScreenProps, AigcPublishWorkType } from '../../types'
import { BackChevron } from '../../components/BackChevron'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { ErrorToast } from '../../components/ErrorToast'
import { FieldError } from '../../components/FieldError'

import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { TextField } from '../../components/TextField'
import { assertRequiredPort } from '../../host/ports'

import { AppImage, Button, Loading, OptionChip, ProgressBar } from '@ihui/ui-native'
import { X as CloseIcon } from 'lucide-react-native'
import { clampPercent } from '@ihui/shared/utils/clamp-percent'
/** AIGC 发布作品共享屏 — 表单型 props 注入式跨端组件(纯 UI,不依赖平台 API) */
export type { AigcPublishFile, AigcPublishScreenProps, AigcPublishWorkType }

interface WorkTypeOption {
  key: AigcPublishWorkType
  labelKey: string
  descKey: string
}

/** 进度端口取值域收敛到 0-100,防止宿主回调越界导致进度条画出容器 */
function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0
  return clampPercent(value)
}

const TYPE_OPTIONS: WorkTypeOption[] = [
  { key: 'image', labelKey: 'aigcPublish.typeImage', descKey: 'aigcPublish.typeImageDesc' },
  { key: 'video', labelKey: 'aigcPublish.typeVideo', descKey: 'aigcPublish.typeVideoDesc' },
  { key: 'audio', labelKey: 'aigcPublish.typeAudio', descKey: 'aigcPublish.typeAudioDesc' },
  { key: 'text', labelKey: 'aigcPublish.typeText', descKey: 'aigcPublish.typeTextDesc' },
]

export function AigcPublishScreen({
  t,
  workType,
  files,
  textContent,
  title,
  description,
  prompt,
  urlInput,
  saving,
  uploading,
  uploadProgress,
  error,
  toastError,
  onWorkTypeChange,
  onTextContentChange,
  onTitleChange,
  onDescriptionChange,
  onPromptChange,
  onUrlInputChange,
  onAddFileByUrl,
  onPickImage,
  onRemoveFile,
  onSubmit,
  onBack,
  colorScheme = 'light',
  onToast,
  workTypes,
  showPromptField = true,
}: AigcPublishScreenProps) {
  assertRequiredPort('onToast', onToast)

  const tk = getTokens(colorScheme)
  const primary = tk.brand.DEFAULT
  const styles = useMemo(() => createStyles(tk), [tk])
  const showTextInput = workType === 'text'
  /** 宿主可收敛类型档;缺省四档全开(与 RN 原行为一致) */
  const typeOptions = useMemo(
    () => (workTypes ? TYPE_OPTIONS.filter((opt) => workTypes.includes(opt.key)) : TYPE_OPTIONS),
    [workTypes],
  )

  return (
    <PageShell
      header={
        <PageShell.Header inset={0}>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('aigcPublish.title')}</Text>
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('aigcPublish.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="aigc-publish-hero"
      />
      <ErrorToast message={toastError} />
      <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.subtitle}>{t('aigcPublish.subtitle')}</Text>

        <View style={styles.fieldGap}>
          <FieldError message={error} colorScheme={colorScheme} />
        </View>

        <Text style={styles.label}>{t('aigcPublish.labelType')}</Text>
        <View style={styles.typeRow}>
          {typeOptions.map((opt) => (
            <OptionChip
              key={opt.key}
              selected={workType === opt.key}
              role="radio"
              onPress={() => onWorkTypeChange(opt.key)}
              variant="solid"
              bordered={false}
              palette={{
                activeBg: primary,
                activeBorder: 'transparent',
                activeText: tk.surface.light,
                inactiveBg: tk.surface.card,
                inactiveBorder: 'transparent',
                inactiveText: tk.text.medium,
              }}
              style={styles.typeChip}
              label={
                <>
                  <Text
                    style={[styles.typeChipText, workType === opt.key && styles.typeChipTextActive]}
                  >
                    {t(opt.labelKey)}
                  </Text>
                  <Text
                    style={[styles.typeChipDesc, workType === opt.key && styles.typeChipDescActive]}
                  >
                    {t(opt.descKey)}
                  </Text>
                </>
              }
            />
          ))}
        </View>

        {showTextInput ? (
          <>
            <Text style={styles.label}>{t('aigcPublish.labelTextContent')}</Text>
            <TextField
              colorScheme={colorScheme}
              style={[styles.input, styles.textarea]}
              value={textContent}
              onChangeText={onTextContentChange}
              placeholder={t('aigcPublish.placeholderTextContent')}
              placeholderTextColor={tk.text.secondary}
              multiline
              textAlignVertical="top"
              maxLength={2000}
            />
          </>
        ) : (
          <>
            <Text style={styles.label}>
              {t('aigcPublish.labelUpload', { count: files.length })}
            </Text>
            <View style={styles.urlRow}>
              <TextField
                colorScheme={colorScheme}
                style={styles.urlInput}
                value={urlInput}
                onChangeText={onUrlInputChange}
                placeholder={t('aigcPublish.placeholderUrl')}
                placeholderTextColor={tk.text.secondary}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Button variant="default" onPress={onAddFileByUrl}>
                <Text style={styles.urlAddText}>{t('aigcPublish.urlAddBtn')}</Text>
              </Button>
            </View>
            <Button
              className="bg-transparent"
              style={styles.pickerBtn}
              onPress={onPickImage}
              disabled={uploading}
            >
              {uploading ? (
                <View style={styles.pickerBtnInner}>
                  <Loading size={ICON_SIZES.md} color={tk.text.primary} />
                  <Text style={styles.pickerBtnTextUploading}>
                    {typeof uploadProgress === 'number'
                      ? t('aigcPublish.uploading', {
                          progress: Math.round(clampProgress(uploadProgress)),
                        })
                      : t('aigcPublish.uploading')}
                  </Text>
                </View>
              ) : (
                <Text style={styles.pickerBtnText}>{t('aigcPublish.pickFromAlbum')}</Text>
              )}
            </Button>
            {uploading && typeof uploadProgress === 'number' ? (
              <ProgressBar
                testID="aigc-upload-progress"
                fillTestID="aigc-upload-progress-fill"
                value={clampProgress(uploadProgress)}
                height={4}
                radius={rnRadius.md}
                fillColor={tk.success.deepText}
                style={styles.uploadProgress}
              />
            ) : null}
            <View style={styles.fileGrid}>
              {files.map((f) => (
                <View key={f.id} style={styles.fileItem}>
                  <AppImage source={{ uri: f.url }} style={styles.fileImage} resizeMode="cover" />
                  <Button
                    variant="destructive"
                    size="icon-3xs"

                    hitSlop={11}
                    style={styles.fileRemove}
                    accessibilityLabel={t('common.remove')}
                    onPress={() => onRemoveFile(f.id)}
                  >
                    <CloseIcon size={ICON_SIZES.sm} color={tk.surface.light} />
                  </Button>
                </View>
              ))}
              {files.length < 5 ? (
                <Button
                  className="flex-col bg-transparent"
                  style={styles.fileAdd}
                  onPress={onPickImage}
                  disabled={uploading}
                >
                  <Text style={styles.fileAddIcon}>+</Text>
                  <Text style={styles.fileAddText}>
                    {uploading ? t('aigcPublish.uploadingShort') : t('aigcPublish.fileAddText')}
                  </Text>
                </Button>
              ) : null}
            </View>
          </>
        )}

        <Text style={styles.label}>{t('aigcPublish.labelTitle')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={title}
          onChangeText={onTitleChange}
          placeholder={t('aigcPublish.placeholderTitle')}
          placeholderTextColor={tk.text.secondary}
          maxLength={50}
        />

        <Text style={styles.label}>{t('aigcPublish.labelDescription')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={[styles.input, styles.textarea]}
          value={description}
          onChangeText={onDescriptionChange}
          placeholder={t('aigcPublish.placeholderDescription')}
          placeholderTextColor={tk.text.secondary}
          multiline
          textAlignVertical="top"
        />

        {showPromptField ? (
          <>
            <Text style={styles.label}>{t('aigcPublish.labelPrompt')}</Text>
            <TextField
              colorScheme={colorScheme}
              style={[styles.input, styles.textarea]}
              value={prompt}
              onChangeText={onPromptChange}
              placeholder={t('aigcPublish.placeholderPrompt')}
              placeholderTextColor={tk.text.secondary}
              multiline
              textAlignVertical="top"
            />
          </>
        ) : null}

        <Button variant="default" style={styles.submitBtn} onPress={onSubmit} disabled={saving}>
          {saving ? (
            <Loading size={ICON_SIZES.md} color={tk.surface.light} />
          ) : (
            <Text style={styles.submitText}>{t('aigcPublish.submitBtn')}</Text>
          )}
        </Button>
        <View style={{ height: 32 }} />
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  const primary = tk.brand.DEFAULT
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    subtitle: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      marginBottom: rnSpacing.md,
    },
    label: {
      marginTop: rnSpacing['md-loose'],
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
      marginBottom: rnSpacing['xs-loose'],
    },
    fieldGap: {
      marginTop: rnSpacing.sm,
    },
    typeRow: { flexDirection: 'row', gap: rnSpacing.sm },
    typeChip: {
      flex: 1,
      flexDirection: 'column',
      paddingVertical: rnSpacing['sm-loose'],
      borderRadius: rnRadius.md,
      alignItems: 'center',
    },
    typeChipText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    typeChipTextActive: { color: tk.surface.light },
    typeChipDesc: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.medium,
    },
    typeChipDescActive: { color: tk.surface.light },
    input: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['sm-loose'],
      borderRadius: rnRadius.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      fontSize: rnType.title.size,
      color: tk.text.primary,
      backgroundColor: tk.surface.inputBg,
    },
    textarea: { minHeight: 88, maxHeight: 180, textAlignVertical: 'top' },
    urlRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginBottom: rnSpacing.sm,
    },
    urlInput: {
      flex: 1,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['sm-loose'],
      borderRadius: rnRadius.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
      backgroundColor: tk.surface.inputBg,
    },
    urlAddText: {
      color: tk.surface.light,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    // button-exempt: 选择器触发钮是墨色描边(borderColor: primary=tk.line.selected)的表单触发器，非通用按钮档
    pickerBtn: {
      paddingVertical: rnSpacing['sm-loose'],
      borderRadius: rnRadius.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.selected,
      backgroundColor: tk.surface.card,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: rnSpacing['sm-loose'],
    },
    pickerBtnInner: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    pickerBtnText: {
      color: primary,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    pickerBtnTextUploading: {
      color: tk.text.primary,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    uploadProgress: { marginTop: rnSpacing['sm-loose'] },
    fileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['sm-loose'] },
    fileItem: {
      width: 76,
      height: 76,
      borderRadius: rnRadiusFor.panel,
      overflow: 'hidden',
      backgroundColor: tk.surface.muted,
    },
    fileImage: { width: '100%', height: '100%' },
    fileRemove: {
      position: 'absolute',
      top: -6,
      right: -6,
    },
    // button-exempt: 附件添加瓦片是 76×76 方形虚线占位框,不是常规文本按钮
    fileAdd: {
      width: 76,
      height: 76,
      borderRadius: rnRadiusFor.panel,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      borderStyle: 'dashed',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    fileAddIcon: {
      fontSize: ICON_SIZES['2xl'],
      color: tk.text.medium,
      lineHeight: rnType.subtitle.lineHeight,
    },
    fileAddText: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
      marginTop: rnSpacing.sm,
    },
    submitBtn: {
      marginTop: rnSpacing['2xl'],
    },
    submitText: {
      color: tk.surface.light,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
