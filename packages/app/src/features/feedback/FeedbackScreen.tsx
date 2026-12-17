// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { FeedbackScreenProps, FeedbackType } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'

import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnControlHeight,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { TextField } from '../../components/TextField'
import { PageShell } from '../../components/PageShell'

import { cardSurface, Button, AppImage, Tappable } from '@ihui/ui-native'
import { MessageSquareHeart, X as CloseIcon } from 'lucide-react-native'
import { BrandHero } from '../../components/BrandHero'
/** 问题截图最多张数(对齐 Uniapp fankui「最多9张」) */
const MAX_IMAGES = 9

const FEEDBACK_TYPES: FeedbackType[] = ['bug', 'suggestion', 'question', 'other']

/** i18n 键映射 — 消除 `t(\`type_${var}\`)` 动态拼接,与 shared i18n camelCase 键名对齐 */
const FEEDBACK_TYPE_KEYS: Record<FeedbackType, string> = {
  bug: 'feedback.typeBug',
  suggestion: 'feedback.typeSuggestion',
  question: 'feedback.typeQuestion',
  other: 'feedback.typeOther',
}

/**
 * FeedbackScreen — 跨端共享「意见反馈」页。
 *
 * 平台无关:用 react-native primitives 编写,web 端 react-native-web 渲染,RN 端原生渲染。
 * i18n 通过 `t` 注入,导航通过 `onBack` 注入,API 调用通过 `onSubmit` 注入。
 * 配色:由 colorScheme prop('light' | 'dark',默认 'light')经 getTokens 解析为明/暗 token 集。
 *
 * i18n 键来源:@ihui/i18n/messages/shared/{zh-CN,en,ja,ko,zh-TW}.json 的 feedback 命名空间。
 */
export function FeedbackScreen({
  t,
  onSubmit,
  onBack,
  onPickImages,
  titleText,
  hideHeader = false,
  showTitleField = false,
  titleFieldLabel,
  titleFieldPlaceholder,
  topSlot,
  colorScheme = 'light',
}: FeedbackScreenProps) {
  const [type, setType] = useState<FeedbackType>('bug')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [contact, setContact] = useState('')
  // 问题截图(对齐 Uniapp fankui filePaths,最多 9 张)
  const [images, setImages] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const handlePickImages = async () => {
    if (!onPickImages) return
    try {
      const picked = await onPickImages()
      if (picked.length > 0) {
        setImages((prev) => [...prev, ...picked].slice(0, MAX_IMAGES))
        setError('')
        setSuccess('')
      }
    } catch {
      setError(t('feedback.imagePickFailed'))
    }
  }

  const handleRemoveImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = async () => {
    if (showTitleField && !title.trim()) {
      setError(t('feedback.contentRequired'))
      setSuccess('')
      return
    }
    if (!content.trim()) {
      setError(t('feedback.contentRequired'))
      setSuccess('')
      return
    }
    setSubmitting(true)
    setError('')
    setSuccess('')
    try {
      const ok = await onSubmit({
        type,
        ...(showTitleField ? { title: title.trim() } : {}),
        content: content.trim(),
        contact: contact.trim(),
        images: images.length > 0 ? images : undefined,
      })
      if (ok) {
        setSuccess(t('feedback.success'))
        setTitle('')
        setContent('')
        setContact('')
        setImages([])
      } else {
        setError(t('feedback.failed'))
      }
    } catch {
      setError(t('feedback.failed'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PageShell
      style={styles.container}
      title={titleText ?? t('feedback.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      hideHeader={hideHeader}
      colorScheme={colorScheme}
    >
      <View style={styles.body}>
        {!hideHeader ? (
          <View style={styles.heroWrap}>
            <BrandHero
              colorScheme={colorScheme}
              eyebrow="IHUI FEEDBACK"
              title={titleText ?? t('feedback.title')}
              subtitle={t('feedback.heroSubtitle')}
              icon={<MessageSquareHeart size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
              testID="feedback-hero"
            />
          </View>
        ) : null}
        {topSlot ? <View style={styles.topSlot}>{topSlot}</View> : null}
        <View style={styles.card}>
          <Text style={styles.label}>{t('feedback.type')}</Text>
          <View style={styles.typeRow}>
            {FEEDBACK_TYPES.map((tp) => (
              <Button
                variant={type === tp ? 'default' : 'tertiary'}
                size="sm"
                accessibilityRole="button"
                key={tp}
                onPress={() => setType(tp)}
              >
                <Text style={[styles.typeText, type === tp && styles.typeTextActive]}>
                  {t(FEEDBACK_TYPE_KEYS[tp])}
                </Text>
              </Button>
            ))}
          </View>

          {showTitleField ? (
            <>
              <Text style={styles.label}>{titleFieldLabel ?? t('feedback.content')}</Text>
              <TextField
                colorScheme={colorScheme}
                value={title}
                onChangeText={setTitle}
                placeholder={titleFieldPlaceholder}
                placeholderTextColor={tk.text.secondary}
                style={styles.input}
              />
            </>
          ) : null}

          <Text style={styles.label}>{t('feedback.content')}</Text>
          <TextField
            colorScheme={colorScheme}
            value={content}
            onChangeText={setContent}
            placeholder={t('feedback.contentPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            multiline
            style={styles.textarea}
          />

          <Text style={styles.label}>{t('feedback.field_contact')}</Text>
          <TextField
            colorScheme={colorScheme}
            value={contact}
            onChangeText={setContact}
            placeholder={t('feedback.contactPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            style={styles.input}
          />

          {/* 问题截图上传(对齐 Uniapp fankui「请在此上传你所遇到问题的截图(最多9张)」;未注入选图回调则不渲染) */}
          {onPickImages ? (
            <View style={styles.imageSection}>
              <Text style={styles.label}>{t('feedback.imagesLabel')}</Text>
              <View style={styles.imageRow}>
                {images.map((img, index) => (
                  <View key={`${img}-${index}`} style={styles.imageItem}>
                    <AppImage source={{ uri: img }} style={styles.imageThumb} resizeMode="cover" />
                    <Tappable
                      accessibilityRole="button"
                      onPress={() => handleRemoveImage(index)}
                      style={styles.imageRemove}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                      accessibilityLabel={t('common.remove')}
                    >
                      <CloseIcon size={ICON_SIZES.sm} color={tk.surface.light} />
                    </Tappable>
                  </View>
                ))}
                {images.length < MAX_IMAGES ? (
                  <Tappable
                    accessibilityRole="button"
                    onPress={handlePickImages}
                    style={styles.imageAdd}
                    accessibilityLabel={t('feedback.pickImages')}
                  >
                    <Text style={styles.imageAddText}>＋</Text>
                  </Tappable>
                ) : null}
              </View>
            </View>
          ) : null}

          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          {success ? <Text style={styles.successText}>{success}</Text> : null}

          <Button
            variant="default"
            onPress={handleSubmit}
            disabled={submitting}
            style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
          >
            <Text style={styles.submitText}>
              {submitting ? t('feedback.submitting') : t('feedback.submit')}
            </Text>
          </Button>
        </View>
      </View>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    heroWrap: { marginBottom: rnSpacing.sm },
    topSlot: { paddingBottom: rnSpacing.md },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
    },
    label: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
      marginTop: rnSpacing.sm,
    },
    typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm, marginTop: rnSpacing.sm },
    typeText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    typeTextActive: { color: tk.brand.ctaForeground },
    textarea: {
      marginTop: rnSpacing.sm,
      minHeight: 94, // 对齐 Uniapp fankui text_area min-height 188rpx
      padding: rnSpacing.md,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.inputBg,
      color: tk.text.primary,
      fontSize: rnType.body.size,
    },
    input: {
      marginTop: rnSpacing.sm,
      minHeight: rnControlHeight.touch,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.inputBg,
      color: tk.text.primary,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
    },
    imageSection: { marginTop: rnSpacing.md },
    imageRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.sm,
    },
    imageItem: { position: 'relative' },
    imageThumb: {
      width: 70, // 140rpx
      height: 70,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.muted,
    },
    imageRemove: {
      position: 'absolute',
      top: -6,
      right: -6,
      width: 20,
      height: 20,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.overlay.modal,
      alignItems: 'center',
      justifyContent: 'center',
    },
    imageAdd: {
      width: 70,
      height: 70,
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderStyle: 'dashed',
      borderColor: tk.stroke.default,
      alignItems: 'center',
      justifyContent: 'center',
    },
    imageAddText: {
      fontSize: rnType.display.size,
      lineHeight: rnType.display.lineHeight,
      color: tk.text.medium,
    },
    errorText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
      marginTop: rnSpacing.sm,
    },
    successText: {
      fontSize: rnType.body.size,
      color: tk.success.deepText,
      marginTop: rnSpacing.sm,
    },
    submitBtn: {
      marginTop: rnSpacing.md,
    },
    submitBtnDisabled: { opacity: 0.6 },
    submitText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
