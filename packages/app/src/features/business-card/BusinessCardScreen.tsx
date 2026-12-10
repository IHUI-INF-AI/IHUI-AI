// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { BusinessCardItem, BusinessCardScreenProps } from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { GlassPage } from '../../components/GlassPage'

/** 电子名片共享屏 — props 注入式跨端组件 */
export type { BusinessCardItem, BusinessCardScreenProps }

function getInitials(name: string): string {
  if (!name) return '?'
  return name.charAt(0).toUpperCase()
}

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
  colorScheme = 'light',
}: BusinessCardScreenProps & { onRetry?: () => void }) {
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
    <GlassPage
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
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{getInitials(card.name)}</Text>
            </View>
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

          <View style={styles.qrWrap}>
            <View style={styles.qrBox}>
              <Text style={styles.qrPlaceholder}>QR</Text>
            </View>
            <Text style={styles.qrTip}>{t('businesscard.scanTip')}</Text>
          </View>
        </View>
      ) : null}

      <View style={styles.actionRow}>
        <TouchableOpacity
          accessibilityRole="button"
          activeOpacity={0.6}
          style={styles.actionBtn}
          onPress={onShare}
        >
          <Text style={styles.actionBtnText}>{t('businesscard.sendFriend')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          activeOpacity={0.6}
          style={styles.actionBtn}
          onPress={onSave}
        >
          <Text style={styles.actionBtnText}>
            {saved ? t('businesscard.saved') : t('businesscard.saveAlbum')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          activeOpacity={0.6}
          style={styles.actionPrimary}
          onPress={onEdit}
        >
          <Text style={styles.actionPrimaryText}>{t('businesscard.editCard')}</Text>
        </TouchableOpacity>
      </View>

      {/* 追加按钮区:定制入口 + 微信/朋友圈分享(对齐原项目 business-card/index.vue) */}
      <View style={styles.customActionRow}>
        <TouchableOpacity
          activeOpacity={0.6}
          accessibilityRole="button"
          style={styles.customizeBtn}
          onPress={onCustomize}
        >
          <Text style={styles.customizeBtnText}>{t('businesscard.customize')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.6}
          accessibilityRole="button"
          style={styles.actionBtn}
          onPress={onShareWechat}
        >
          <Text style={styles.actionBtnText}>{t('businesscard.shareWechat')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.6}
          accessibilityRole="button"
          style={styles.actionBtn}
          onPress={onShareMoments}
        >
          <Text style={styles.actionBtnText}>{t('businesscard.shareMoments')}</Text>
        </TouchableOpacity>
      </View>
    </GlassPage>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    card: {
      marginHorizontal: rnSpacing.lg,
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.card,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    cardHeader: { flexDirection: 'row', alignItems: 'center' },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: rnRadius['2xl'],
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.brand.cta,
    },
    avatarText: {
      fontSize: rnType.display.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.surface.light,
    },
    headerInfo: { marginLeft: rnSpacing.md, flex: 1 },
    name: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    position: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.brand.DEFAULT },
    company: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.secondary },
    bio: {
      marginTop: rnSpacing.md,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    contactsBox: {
      marginTop: rnSpacing.md,
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.xl,
      backgroundColor: tk.surface.muted,
    },
    contactRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: rnSpacing.xs },
    contactLabel: { width: 40, fontSize: rnType.caption.size, color: tk.text.secondary },
    contactValue: { flex: 1, fontSize: rnType.body.size, color: tk.text.primary },
    qrWrap: { marginTop: rnSpacing.lg, alignItems: 'center' },
    qrBox: {
      width: 140,
      height: 140,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadius.xl,
      backgroundColor: tk.surface.muted,
    },
    qrPlaceholder: {
      fontSize: rnType.display.size,
      fontWeight: FONT_WEIGHTS.bold,
      letterSpacing: 2,
      color: tk.text.medium,
    },
    qrTip: { marginTop: rnSpacing.sm, fontSize: rnType.caption.size, color: tk.text.secondary },
    actionRow: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.lg,
    },
    actionBtn: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      height: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    actionBtnText: { fontSize: rnType.body.size, color: tk.text.medium },
    actionPrimary: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      height: 44,
      borderRadius: rnRadius.xl,
      backgroundColor: tk.brand.cta,
    },
    actionPrimaryText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.surface.light,
    },
    customActionRow: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.lg,
    },
    customizeBtn: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      height: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.brandAccent.deep,
      backgroundColor: tk.surface.card,
    },
    customizeBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.DEFAULT,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
