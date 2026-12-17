// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, Text, View, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { ScreenSkeleton } from '../../components/ScreenStates'
import type { ShareScreenProps } from '../../types'

import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { TextField } from '../../components/TextField'

import { Button } from '@ihui/ui-native'
/** 分享共享屏 — props 注入式跨端组件(平台侧 onShare 注入原生 Share API) */
export type { ShareScreenProps }

export function ShareScreen({
  t,
  targetTitle,
  remark,
  result,
  loading,
  error,
  onRemarkChange,
  onCreate,
  onShare,
  onBack,
  colorScheme = 'light',
  renderHeader,
  renderContent,
  renderFooter,
  containerStyle,
  contentStyle,
}: ShareScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const mergedContainerStyle = [styles.container, containerStyle]
  const mergedContentStyle = [styles.content, contentStyle]

  return (
    <PageShell
      style={mergedContainerStyle}
      header={
        renderHeader ? (
          renderHeader()
        ) : (
          <PageShell.Header>
            <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
            <Text style={styles.title}>{t('share.title')}</Text>
          </PageShell.Header>
        )
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('share.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="share-hero"
      />
      <Text style={styles.targetTitle}>{targetTitle}</Text>
      {renderContent ? (
        renderContent()
      ) : (
        <ScrollView contentContainerStyle={mergedContentStyle} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>{t('share.remark')}</Text>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            value={remark}
            onChangeText={onRemarkChange}
            placeholder={t('share.remarkPlaceholder')}
            placeholderTextColor={tk.text.secondary}
          />
          <Button style={styles.createBtn} onPress={onCreate} disabled={loading}>
            <Text style={styles.createText}>
              {loading ? t('common.loading') : t('share.create')}
            </Text>
          </Button>
          {loading ? <ScreenSkeleton variant="card" count={1} colorScheme={colorScheme} /> : null}
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {result ? (
            <View style={styles.card}>
              <Text style={styles.cardLabel}>{t('share.url')}</Text>
              <Text style={styles.cardValue} numberOfLines={1} selectable>
                {result.shareUrl}
              </Text>
              <Text style={styles.cardLabel}>{t('share.code')}</Text>
              <Text style={styles.cardValue} selectable>
                {result.shareCode}
              </Text>
              <Text style={styles.cardLabel}>{t('share.expireAt')}</Text>
              <Text style={styles.cardValue}>{result.expireAt}</Text>
            </View>
          ) : null}
        </ScrollView>
      )}
      {renderFooter ? (
        renderFooter()
      ) : result ? (
        <View style={styles.shareBtnWrap}>
          <Button onPress={onShare}>
            <Text style={styles.shareText}>{t('share.shareNow')}</Text>
          </Button>
        </View>
      ) : null}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    content: { flexGrow: 1 },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.sm,
    },
    targetTitle: {
      fontSize: rnType.title.size,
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
      paddingVertical: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.control,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      fontSize: rnType.title.size,
      color: tk.text.primary,
      backgroundColor: tk.surface.inputBg,
    },
    createBtn: { marginTop: rnSpacing.lg },
    createText: {
      color: tk.brand.ctaForeground,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    muted: {
      marginTop: rnSpacing.md,
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      textAlign: 'center',
    },
    error: {
      marginTop: rnSpacing.md,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
    },
    card: {
      marginTop: rnSpacing.lg,
      padding: rnSpacingFor.cardPad,
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: 'transparent',
    },
    cardLabel: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    cardValue: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.primary,
    },
    shareBtnWrap: { paddingVertical: rnSpacing.md },
    shareText: {
      color: tk.brand.ctaForeground,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
