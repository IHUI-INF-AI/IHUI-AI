// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, type ReactNode } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { BusinessCardScreenProps } from '../../types'

import {
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
  TYPE_TRACKING,
} from '@ihui/design-tokens'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'

import { cardSurface, Avatar, Button, ShareButton } from '@ihui/ui-native'
/** 电子名片共享屏 — props 注入式跨端组件 */

export function BusinessCardScreen({
  t,
  card,
  loading,
  error,
  saved,
  onShare,
  onSave,
  onEdit,
  onBack,
  onCustomize,
  onShareWechat,
  onShareMoments,
  onRetry,
  /** 名片分享链接;有值时由宿主绘制真实二维码,无值不展示假二维码占位 */
  qrValue,
  /** 平台二维码渲染器(RN 注入 react-native-qrcode-svg) */
  renderQr,
  colorScheme = 'light',
}: BusinessCardScreenProps & {
  onRetry?: () => void
  qrValue?: string
  renderQr?: (value: string) => ReactNode
}) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const contacts = card
    ? [
        { label: t('businesscard.phone'), value: card.phone },
        { label: t('businesscard.wechat'), value: card.wechat },
        { label: t('businesscard.email'), value: card.email },
        { label: t('businesscard.location'), value: card.location },
      ]
    : []

  return (
    <PageShell
      style={styles.container}
      title={t('businesscard.screenTitle')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      {loading ? (
        <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
      ) : error ? (
        <ErrorState message={error} onRetry={onRetry} colorScheme={colorScheme} />
      ) : card ? (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Avatar
              size={'lg'}
              name={card.name}
              source={card.avatar ? { uri: card.avatar } : undefined}
              backgroundColor={tk.brand.cta}
              textColor={tk.brand.ctaForeground}
            />
            <View style={styles.headerInfo}>
              <Text style={styles.name}>{card.name}</Text>
              <Text style={styles.position}>{card.position || '\u2014'}</Text>
              <Text style={styles.company}>{card.company || '\u2014'}</Text>
            </View>
          </View>
          <Text style={styles.bio}>{card.bio || '\u2014'}</Text>

          <View style={styles.contactsBox}>
            {contacts.map((c) => (
              <View key={c.label} style={styles.contactRow}>
                <Text style={styles.contactLabel}>{c.label}</Text>
                <Text style={styles.contactValue}>{c.value || '\u2014'}</Text>
              </View>
            ))}
          </View>

          {card.id && qrValue ? (
            <View style={styles.qrWrap}>
              <View style={styles.qrBox}>
                {renderQr ? (
                  renderQr(qrValue)
                ) : (
                  <Text style={styles.qrPlaceholder}>QR</Text>
                )}
              </View>
              <Text style={styles.qrTip}>{t('businesscard.scanTip')}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.actionRow}>
        <ShareButton
          label={t('businesscard.sendFriend')}
          hideIcon
          variant="outline"
          size="lg"
          style={styles.actionBtn}
          textStyle={styles.actionBtnText}
          onPress={onShare}
        />
        <Button variant="outline" size="lg" style={styles.actionBtn} onPress={onSave}>
          <Text style={styles.actionBtnText}>
            {saved ? t('businesscard.saved') : t('businesscard.saveAlbum')}
          </Text>
        </Button>
        <Button size="lg" style={styles.actionPrimary} onPress={onEdit}>
          <Text style={styles.actionPrimaryText}>{t('businesscard.editCard')}</Text>
        </Button>
      </View>

      {/* 追加按钮区:定制入口 + 微信/朋友圈分享(对齐原项目 business-card/index.vue) */}
      <View style={styles.customActionRow}>
        <Button variant="brand-outline" size="lg" style={styles.customizeBtn} onPress={onCustomize}>
          <Text style={styles.customizeBtnText}>{t('businesscard.customize')}</Text>
        </Button>
        <ShareButton
          label={t('businesscard.shareWechat')}
          hideIcon
          variant="outline"
          size="lg"
          style={styles.actionBtn}
          textStyle={styles.actionBtnText}
          onPress={onShareWechat}
        />
        <ShareButton
          label={t('businesscard.shareMoments')}
          hideIcon
          variant="outline"
          size="lg"
          style={styles.actionBtn}
          textStyle={styles.actionBtnText}
          onPress={onShareMoments}
        />
      </View>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
    },
    cardHeader: { flexDirection: 'row', alignItems: 'center' },
    headerInfo: { marginLeft: rnSpacing.md, flex: 1 },
    name: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    position: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.brand.DEFAULT,
    },
    company: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    bio: {
      marginTop: rnSpacing.md,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    contactsBox: {
      marginTop: rnSpacing.md,
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.panel,
    },
    contactRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: rnSpacing.xs },
    contactLabel: {
      width: rnSpacing['4xl'],
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    contactValue: {
      flex: 1,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    qrWrap: { marginTop: rnSpacing.lg, alignItems: 'center' },
    qrBox: {
      width: rnSpacing['2xs'] * 70,
      height: rnSpacing['2xs'] * 70,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tk.surface.inputBg,
    },
    qrPlaceholder: {
      fontSize: rnType.display.size,
      lineHeight: rnType.display.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      letterSpacing: TYPE_TRACKING.code,
      color: tk.text.medium,
    },
    qrTip: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    actionRow: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing.lg,
    },
    actionBtn: { flex: 1 },
    actionBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    actionPrimary: { flex: 1 },
    actionPrimaryText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    customActionRow: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
      paddingBottom: rnSpacing.lg,
    },
    customizeBtn: {
      flex: 1,
    },
    customizeBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.DEFAULT,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
