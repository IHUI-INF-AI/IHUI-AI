// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  Modal,
  StyleSheet,
  Image,
} from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AppTopupScreenProps } from '../../types'

import {
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnControlHeight,
  withAlpha,
} from '@ihui/design-tokens'
import { TextField } from '../../components/TextField'
import { resolveAppTopupSegments } from './view-model'
import { GlassPage } from '../../components/GlassPage'

/** AppTopupScreen props re-export(单一来源 @ihui/types) */
export type { AppTopupScreenProps }
export { TOPUP_TIERS } from './view-model'

/** 等价 @ihui/shared/utils/formatTokenValue(≥10000 → 'X.XX万'),共享层不依赖 shared 包,内联实现 */
function formatTokenValue(value: number): string {
  if (value >= 100000000) return `${(value / 100000000).toFixed(2)}亿`
  if (value >= 10000) return `${(value / 10000).toFixed(2)}万`
  return String(Math.floor(value))
}

export function AppTopupScreen({
  t,
  selectedId,
  customAmount,
  payMethod,
  balance,
  refreshing,
  introVisible,
  userTier,
  amountOptions,
  payMethods,
  onSelectAmount,
  onCustomAmountChange,
  onSelectPayMethod,
  onRefresh,
  onSubmit,
  onCloseIntro,
  onBack,
  colorScheme = 'light',
  user,
  rateTiers,
  submitting = false,
  texts,
}: AppTopupScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const tx = texts ?? {}
  const seg = resolveAppTopupSegments({
    user,
    balance,
    rateTiers,
    selectedId,
    customAmount,
    submitting,
  })
  const submitLabel = submitting ? (tx.submitting ?? '充值中…') : (tx.submit ?? '立即充值')

  return (
    <GlassPage
      style={styles.container}
      title={tx.title ?? '充值'}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={tk.text.secondary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {seg.showUser && user ? (
          <View style={styles.userCard}>
            {user.avatar ? (
              <Image source={{ uri: user.avatar }} style={styles.userAvatar} />
            ) : (
              <View style={[styles.userAvatar, styles.userAvatarPlaceholder]}>
                <Text style={styles.userAvatarText}>{(user.nickname ?? 'U').slice(0, 1)}</Text>
              </View>
            )}
            <View style={styles.userInfo}>
              <Text style={styles.userName}>{user.nickname ?? tx.guest ?? '游客'}</Text>
              {user.subtitle ? <Text style={styles.userSub}>{user.subtitle}</Text> : null}
            </View>
          </View>
        ) : null}

        {seg.showBalance ? (
          <View style={styles.balanceCard}>
            <Text style={styles.balanceLabel}>{tx.balanceLabel ?? '账户余额'}</Text>
            <Text style={styles.balanceValue}>{'¥' + ((balance ?? 0) / 100).toFixed(2)}</Text>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{tx.amountTitle ?? '选择金额'}</Text>
          {/* 三档比例展示(对齐原项目 top-up/index.vue 的充值比例区,当前档位高亮) */}
          <View style={styles.rateBox}>
            <Text style={styles.rateTitle}>{tx.rateTitle ?? '充值比例'}</Text>
            {seg.tiers.map((tier) => (
              <Text
                key={tier.key}
                style={[styles.rateItem, userTier === tier.key && styles.rateItemActive]}
              >
                {tier.label ? `${tier.label} ` : ''}1元={formatTokenValue(tier.tokens)}智汇值
              </Text>
            ))}
          </View>
          <View style={styles.amountGrid}>
            {amountOptions.map((opt) => (
              <TouchableOpacity
                activeOpacity={0.6}
                accessibilityRole="button"
                key={opt.id}
                style={[styles.amountCard, selectedId === opt.id && styles.amountCardActive]}
                onPress={() => onSelectAmount(opt.id)}
              >
                <Text style={[styles.amountText, selectedId === opt.id && styles.amountTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextField
            colorScheme={colorScheme}
            style={styles.customInput}
            value={customAmount}
            onChangeText={onCustomAmountChange}
            placeholder={tx.customPlaceholder ?? '或输入自定义金额'}
            placeholderTextColor={tk.text.secondary}
            keyboardType="numeric"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{tx.methodTitle ?? '支付方式'}</Text>
          <View style={styles.payList}>
            {payMethods.map((method) => (
              <TouchableOpacity
                activeOpacity={0.6}
                accessibilityRole="button"
                key={method.id}
                style={[styles.payItem, payMethod === method.id && styles.payItemActive]}
                onPress={() => onSelectPayMethod(method.id)}
              >
                <Text style={[styles.payLabel, payMethod === method.id && styles.payLabelActive]}>
                  {method.label}
                </Text>
                {payMethod === method.id && <Text style={styles.payCheck}>{'✓'}</Text>}
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <TouchableOpacity
          activeOpacity={0.6}
          accessibilityRole="button"
          style={[styles.submitBtn, (!seg.canSubmit || submitting) && styles.submitBtnDisabled]}
          onPress={onSubmit}
          disabled={!seg.canSubmit || submitting}
        >
          <Text style={styles.submitBtnText}>{submitLabel}</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* 安卓返回键关"充值说明"(与 modalClose/我知道了 同语义),不再穿透到退出确认 */}
      <Modal visible={introVisible} transparent animationType="fade" onRequestClose={onCloseIntro}>
        <View
          style={styles.modalOverlay}
          accessibilityViewIsModal
          onAccessibilityEscape={onCloseIntro}
        >
          <View style={styles.modalContent}>
            {/* 液态玻璃受光层:顶部斜向高光 + 顶缘 1px 亮线,压在文字之下(先渲染) */}
            <View pointerEvents="none" style={styles.modalSheen} />
            <View pointerEvents="none" style={styles.modalRim} />
            <Text style={styles.modalTitle}>{tx.introTitle ?? '充值说明'}</Text>
            <Text style={styles.modalBody}>
              {tx.introBody ?? '充值金额将立即到账，可用于购买课程、服务等。如有问题请联系客服。'}
            </Text>
            <TouchableOpacity
              activeOpacity={0.6}
              accessibilityRole="button"
              style={styles.modalClose}
              onPress={onCloseIntro}
            >
              <Text style={styles.modalCloseText}>{tx.gotIt ?? t('common.gotIt')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
    scroll: { flex: 1 },
    userCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['sm-loose'],
      margin: rnSpacing['sm-loose'],
      padding: rnSpacing.lg,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.light,
    },
    userAvatar: { width: 48, height: 48, borderRadius: 24 },
    userAvatarPlaceholder: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    userAvatarText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    userInfo: { flex: 1, gap: rnSpacing.xs },
    userName: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    userSub: {
      fontSize: rnType.label.size,
      color: tk.text.medium,
    },
    balanceCard: {
      margin: rnSpacing['sm-loose'],
      padding: rnSpacing.lg,
      borderRadius: rnRadius.lg,
      backgroundColor: tk.brand.cta,
      gap: rnSpacing.sm,
    },
    balanceLabel: {
      fontSize: rnType.body.size,
      color: tk.brand.ctaForeground,
      opacity: 0.8,
    },
    balanceValue: {
      fontSize: rnType.displayLg.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.ctaForeground,
    },
    section: {
      paddingHorizontal: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.md,
    },
    sectionTitle: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.md,
    },
    rateBox: {
      marginBottom: rnSpacing.md,
      padding: rnSpacing['sm-loose'],
      borderRadius: rnRadius.xl,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.light,
      gap: rnSpacing.xs,
    },
    rateTitle: {
      fontSize: rnType.label.size,
      color: tk.text.medium,
      marginBottom: rnSpacing.xs,
    },
    rateItem: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
    },
    rateItemActive: {
      color: tk.brand.DEFAULT,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    amountGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.md,
    },
    amountCard: {
      width: '30%',
      paddingVertical: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.light,
      alignItems: 'center',
    },
    amountCardActive: {
      borderColor: tk.brandAccent.deep,
      backgroundColor: tk.surface.light,
    },
    amountText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    amountTextActive: {
      color: tk.brand.DEFAULT,
    },
    customInput: {
      backgroundColor: tk.surface.muted,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      paddingHorizontal: rnSpacing['md-loose'],
      minHeight: rnControlHeight.touch,
      fontSize: rnType.title.size,
      color: tk.text.primary,
    },
    payList: {
      gap: rnSpacing['sm-loose'],
    },
    payItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.xl,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.light,
    },
    payItemActive: {
      borderColor: tk.brandAccent.deep,
    },
    payLabel: {
      fontSize: rnType.title.size,
      color: tk.text.primary,
    },
    payLabelActive: {
      color: tk.brand.DEFAULT,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    payCheck: {
      fontSize: rnType.subtitle.size,
      color: tk.brand.DEFAULT,
      fontWeight: FONT_WEIGHTS.bold,
    },
    submitBtn: {
      marginHorizontal: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.md,
      height: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    submitBtnDisabled: {
      backgroundColor: tk.surface.muted,
    },
    submitBtnText: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.surface.light,
    },
    modalOverlay: {
      flex: 1,
      // 遮罩压深一档:玻璃弹层要"浮"在暗底上才读得出通透,浅遮罩会让背后的字透成灰影。
      backgroundColor: 'rgba(0,0,0,0.68)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: rnSpacing['2xl'],
    },
    modalContent: {
      width: '100%',
      // 0.92/0.97 实拍仍能看到背后"选择金额 / ￥99"的字形;Modal 无背景模糊,只能推到 0.99,
      // 靠深遮罩 + 冷蓝磨砂 + 顶部受光层交代玻璃质感,不再透出可读正文。
      backgroundColor: withAlpha('#edf5fd', 0.99),
      borderRadius: rnRadius['2xl'],
      borderWidth: 0,
      borderColor: 'transparent',
      shadowColor: '#000000',
      shadowOpacity: 0.12,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 10 },
      elevation: 12,
      padding: rnSpacing['2xl'],
      gap: rnSpacing.md,
      overflow: 'hidden',
    },
    modalSheen: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: 64,
      backgroundColor: 'rgba(255,255,255,0.26)',
      borderTopLeftRadius: rnRadius['2xl'],
      borderTopRightRadius: rnRadius['2xl'],
    },
    modalRim: {
      position: 'absolute',
      top: 0,
      left: 16,
      right: 16,
      height: StyleSheet.hairlineWidth,
      backgroundColor: 'rgba(255,255,255,0.92)',
    },
    modalTitle: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      textAlign: 'center',
    },
    modalBody: {
      fontSize: rnType.title.size,
      color: tk.text.secondary,
      textAlign: 'center',
      lineHeight: rnType.strong.lineHeight,
    },
    modalClose: {
      height: 44,
      borderRadius: rnRadius.xl,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalCloseText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.surface.light,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
