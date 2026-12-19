// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, type ReactNode } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { QrCodeItem, QrCodeScreenProps } from '../../types'

import {
  FONT_WEIGHTS,
  GLYPH_BOX_SIZES,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
  rnCssLight,
  TYPE_TRACKING,
} from '@ihui/design-tokens'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { buttonForeground, cardSurface, Button, ShareButton } from '@ihui/ui-native'
/** 二维码共享屏 — props 注入式跨端组件 */
export type { QrCodeItem, QrCodeScreenProps }

export function QrCodeScreen({
  t,
  info,
  loading,
  error,
  onShare,
  onCopyCode,
  onBack,
  onRetry,
  titleText,
  tipText,
  codeLabel,
  renderQr,
  renderQrSvg,
  colorScheme = 'light',
}: QrCodeScreenProps & {
  onRetry?: () => void
  /** header 标题成品文案;缺省取 t('qrCode.title') */
  titleText?: string
  /** 扫码提示成品文案;缺省取 t('qrCode.scanTip')(Web 用的是 scanHint 键) */
  tipText?: string
  /** 邀请码标签;缺省取 t('qrCode.inviteCode')，任何端都不再裸奔 */
  codeLabel?: string
  /** 复制邀请码(剪贴板与提示反馈由平台注入) */
  onCopyCode?: () => void
  /** 二维码绘制由平台决定:Web 注入自绘 SVG,RN/小程序注入 SvgXml */
  renderQr?: () => ReactNode
  /** 服务端下发的 SVG 串由平台渲染(RN 用 react-native-svg,小程序用 rn-compat) */
  renderQrSvg?: (xml: string) => ReactNode
}) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return (
      <PageShell
        style={styles.container}
        title={titleText ?? t('qrCode.title')}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={titleText ?? t('qrCode.title')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="qr-code-hero"
        />
        <ScreenSkeleton variant="card" count={2} colorScheme={colorScheme} />
      </PageShell>
    )
  }

  if (error || !info) {
    return (
      <PageShell
        style={styles.container}
        title={titleText ?? t('qrCode.title')}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={titleText ?? t('qrCode.title')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="qr-code-hero"
        />
        {error ? (
          <ErrorState message={error} onRetry={onRetry} colorScheme={colorScheme} />
        ) : (
          <EmptyState title={t('common.empty')} colorScheme={colorScheme} />
        )}
      </PageShell>
    )
  }

  return (
    <PageShell
      style={styles.container}
      title={titleText ?? t('qrCode.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={titleText ?? t('qrCode.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="qr-code-hero"
      />
      <View style={styles.body}>
        <View style={styles.card}>
          <View style={styles.qrBox}>
            {renderQr ? (
              renderQr()
            ) : info.qrSvg && renderQrSvg ? (
              // 2026-12-07:服务端下发的 SVG 真码,由平台渲染器落地
              // (RN: react-native-svg;小程序: rn-compat 转 Image data URI)。
              renderQrSvg(info.qrSvg)
            ) : (
              <Text style={styles.qrPlaceholder}>QR</Text>
            )}
          </View>
          <Text style={styles.tip}>{tipText ?? t('qrCode.scanTip')}</Text>
          <View style={styles.codeRow}>
            <View style={styles.codeMeta}>
              <Text style={styles.codeLabel}>
                {(codeLabel ?? '').trim() || t('qrCode.inviteCode')}
              </Text>
              <Text style={styles.code} selectable>
                {info.inviteCode}
              </Text>
            </View>
            {onCopyCode ? (
              <Button
                variant="outline"
                size="mini"
                style={styles.copyBtn}
                onPress={onCopyCode}
                accessibilityLabel={t('qrCode.copyCode')}
              >
                <Text style={styles.copyText}>{t('qrCode.copyCode')}</Text>
              </Button>
            ) : null}
          </View>
          <ShareButton
            label={t('qrCode.share')}
            style={styles.shareBtn}
            textStyle={styles.shareText}
            onPress={onShare}
          />
        </View>
      </View>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      alignItems: 'center',
    },
    qrBox: {
      width: 200,
      height: 200,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: rnCssLight.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
    qrPlaceholder: {
      // @font-glyph: 二维码占位字形盒，不参与文字号阶（32 非 TYPE_STEPS 档）。
      fontSize: GLYPH_BOX_SIZES.md,
      fontWeight: FONT_WEIGHTS.bold,
      letterSpacing: TYPE_TRACKING.code,
      color: tk.text.medium,
    },
    tip: {
      marginTop: rnSpacing.md,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    codeRow: {
      marginTop: rnSpacing.md,
      alignSelf: 'stretch',
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    codeMeta: { flex: 1, minWidth: 0 },
    codeLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    code: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      letterSpacing: TYPE_TRACKING.stamp,
      color: tk.success.deepText,
    },
    copyBtn: { paddingHorizontal: rnSpacing.md },
    copyText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: buttonForeground(tk, 'outline'),
      fontWeight: FONT_WEIGHTS.medium,
    },
    shareBtn: { marginTop: rnSpacing.lg },
    shareText: {
      fontSize: rnType.body.size,
      color: tk.brand.ctaForeground,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
