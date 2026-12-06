// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, type ReactNode } from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { QrCodeItem, QrCodeScreenProps } from '../../types'

import { FONT_WEIGHTS, GLYPH_BOX_SIZES, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

/** 二维码共享屏 — props 注入式跨端组件 */
export type { QrCodeItem, QrCodeScreenProps }

export function QrCodeScreen({
  t,
  info,
  loading,
  error,
  onShare,
  onBack,
  onRetry,
  titleText,
  tipText,
  codeLabel,
  renderQr,
  colorScheme = 'light',
}: QrCodeScreenProps & {
  onRetry?: () => void
  /** header 标题成品文案;缺省取 t('qrCode.title') */
  titleText?: string
  /** 扫码提示成品文案;缺省取 t('qrCode.scanTip')(Web 用的是 scanHint 键) */
  tipText?: string
  /** 邀请码前缀标签(如「邀请码」);缺省只渲染裸码 */
  codeLabel?: string
  /** 二维码绘制由平台决定:Web 注入自绘网格,RN/小程序走默认占位 */
  renderQr?: () => ReactNode
}) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return (
      <View style={styles.container}>
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{titleText ?? t('qrCode.title')}</Text>
        </GlassHeader>
        <ScreenSkeleton variant="card" count={2} colorScheme={colorScheme} />
      </View>
    )
  }

  if (error || !info) {
    return (
      <View style={styles.container}>
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{titleText ?? t('qrCode.title')}</Text>
        </GlassHeader>
        {error ? (
          <ErrorState message={error} onRetry={onRetry} colorScheme={colorScheme} />
        ) : (
          <EmptyState title={t('common.empty')} colorScheme={colorScheme} />
        )}
      </View>
    )
  }

  return (
    <GlassScreen
      style={styles.container}
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{titleText ?? t('qrCode.title')}</Text>
        </GlassHeader>
      }
    >
      <View style={styles.body}>
        <View style={styles.card}>
          <View style={styles.qrBox}>
            {renderQr ? renderQr() : <Text style={styles.qrPlaceholder}>QR</Text>}
          </View>
          <Text style={styles.tip}>{tipText ?? t('qrCode.scanTip')}</Text>
          <Text style={styles.code}>
            {codeLabel ? `${codeLabel}: ${info.inviteCode}` : info.inviteCode}
          </Text>
          <TouchableOpacity accessibilityRole="button" style={styles.shareBtn} onPress={onShare}>
            <Text style={styles.shareText}>{t('qrCode.share')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </GlassScreen>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.md,
    },
    title: { fontSize: rnType.heading.size, fontWeight: FONT_WEIGHTS.bold, color: tk.text.primary },
    body: { padding: rnSpacing['md-loose'] },
    card: {
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg,
      alignItems: 'center',
      backgroundColor: tk.surface.light,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    qrBox: {
      width: 200,
      height: 200,
      borderRadius: rnRadius.xl,
      backgroundColor: tk.surface.light,
      borderWidth: 1,
      borderColor: 'transparent',
      alignItems: 'center',
      justifyContent: 'center',
    },
    qrPlaceholder: {
      // @font-glyph: 二维码占位字形盒，不参与文字号阶（32 非 TYPE_STEPS 档）。
      fontSize: GLYPH_BOX_SIZES.md,
      fontWeight: FONT_WEIGHTS.bold,
      letterSpacing: 2,
      color: tk.text.medium,
    },
    tip: { marginTop: rnSpacing.md, fontSize: rnType.body.size, color: tk.text.secondary },
    code: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      letterSpacing: 1,
      color: tk.success.deepText,
    },
    shareBtn: {
      marginTop: rnSpacing.lg,
      paddingHorizontal: rnSpacing.xl,
      paddingVertical: rnSpacing['sm-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
    },
    shareText: {
      fontSize: rnType.body.size,
      color: tk.surface.light,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
