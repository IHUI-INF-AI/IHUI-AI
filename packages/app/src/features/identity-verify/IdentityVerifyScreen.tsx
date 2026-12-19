// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { IdentityVerifyStatus, IdentityVerifyScreenProps } from '../../types'

import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { cardSurface, Button, buttonForeground } from '@ihui/ui-native'
export type { IdentityVerifyStatus, IdentityVerifyScreenProps }

const STATUS_KEY: Record<IdentityVerifyStatus, string> = {
  unverified: 'identityVerify.status_unverified',
  pending: 'identityVerify.status_pending',
  verified: 'identityVerify.status_verified',
  rejected: 'identityVerify.status_rejected',
}

/**
 * 实名认证共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header + 认证状态卡 + 上传占位(身份证正/反/自拍)+ 提交按钮。
 * 真实上传由 wrapper 实现(原 mobile-rn 也仅是占位 + 号)。
 * 平台特定(导航/API)由 wrapper 注入。
 */
export function IdentityVerifyScreen({
  t,
  status,
  reason,
  loading,
  submitting,
  error,
  onSubmit,
  onBack,
  onRetry,
  colorScheme = 'light',
}: IdentityVerifyScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const hero = (
    <BrandHero
      colorScheme={colorScheme}
      eyebrow="IHUI AI"
      title={t('identityVerify.title')}
      style={{ marginBottom: rnSpacing.sm }}
      testID="identity-verify-hero"
    />
  )

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
      </View>
    )
  }

  if (error) {
    return (
      <PageShell
        title={t('identityVerify.title')}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        {hero}
        <View style={styles.body}>
          <ErrorState
            message={error}
            onRetry={onRetry}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
            dense
          />
        </View>
      </PageShell>
    )
  }

  const items: Array<{ key: string; desc: string }> = [
    { key: 'front', desc: t('identityVerify.uploadFront') },
    { key: 'back', desc: t('identityVerify.uploadBack') },
    { key: 'selfie', desc: t('identityVerify.uploadSelfie') },
  ]

  return (
    <PageShell
      style={styles.container}
      title={t('identityVerify.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      {hero}
      <ScrollView
        style={styles.body}
        contentContainerStyle={{
          paddingTop: rnSpacingFor.pagePadTop,
          paddingBottom: rnSpacingFor.pageBottom,
        }}
      >
        <View style={styles.card}>
          <Text style={styles.subtitle}>{t('identityVerify.subtitle')}</Text>
          <Text style={[styles.status, status === 'verified' && styles.statusOk]}>
            {t(STATUS_KEY[status])}
          </Text>
          {reason ? <Text style={styles.reasonText}>{reason}</Text> : null}
        </View>
        {status !== 'verified' && status !== 'pending' ? (
          <View style={styles.card}>
            {items.map((item) => (
              <View key={item.key} style={styles.uploadItem}>
                <Text style={styles.label}>{item.desc}</Text>
                <Button
                  variant="tertiary"
                  size="touch"
                  style={styles.uploadBtn}
                  accessibilityLabel={item.desc}
                >
                  <Text style={styles.uploadBtnText}>+</Text>
                </Button>
              </View>
            ))}
            <Button
              variant="default"
              style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
              onPress={onSubmit}
              disabled={submitting}
            >
              <Text style={styles.submitBtnText}>
                {submitting ? t('identityVerify.submitting') : t('identityVerify.submit')}
              </Text>
            </Button>
          </View>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    body: { flex: 1 },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      marginBottom: rnSpacingFor.cardGap,
    },
    subtitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    status: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.danger.deepText,
    },
    statusOk: { color: tk.success.deepText },
    uploadItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: rnSpacing['sm-loose'],
    },
    label: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    uploadBtn: {
      width: 48,
    },
    uploadBtnText: {
      fontSize: rnType.display.size,
      lineHeight: rnType.display.lineHeight,
      color: tk.text.medium,
    },
    reasonText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
      marginTop: rnSpacing.sm,
    },
    submitBtn: {
      marginTop: rnSpacing.md,
    },
    submitBtnDisabled: { opacity: 0.5 },
    submitBtnText: {
      color: buttonForeground(tk, 'primary'),
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
