// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { Check } from 'lucide-react-native'
import type { AppTopupScreenProps } from '../../types'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnControlHeight,
  ELEVATION_STEPS,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { TextField } from '../../components/TextField'
import { resolveAppTopupSegments } from './view-model'
import { PageShell } from '../../components/PageShell'

import {
  cardSurface,
  cardSurfaceRaised,
  buttonAppearance,
  AppImage,
  AppModal,
  ModalPanel,
  modalScrim,
  Button,
  Tappable,
  Refreshable,
} from '@ihui/ui-native'
import { formatPrice } from '@ihui/shared/utils/format'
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
    <PageShell
      style={styles.container}
      title={tx.title ?? '充值'}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={styles.scroll}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {seg.showUser && user ? (
          <View style={styles.userCard}>
            {user.avatar ? (
              <AppImage source={{ uri: user.avatar }} style={styles.userAvatar} />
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
            <Text style={styles.balanceValue}>{'¥' + formatPrice(balance ?? 0)}</Text>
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
              <Tappable
                accessibilityRole="button"
                key={opt.id}
                style={[styles.amountCard, selectedId === opt.id && styles.amountCardActive]}
                onPress={() => onSelectAmount(opt.id)}
              >
                <Text style={[styles.amountText, selectedId === opt.id && styles.amountTextActive]}>
                  {opt.label}
                </Text>
              </Tappable>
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
              <Tappable
                accessibilityRole="button"
                key={method.id}
                style={[styles.payItem, payMethod === method.id && styles.payItemActive]}
                onPress={() => onSelectPayMethod(method.id)}
              >
                <Text style={[styles.payLabel, payMethod === method.id && styles.payLabelActive]}>
                  {method.label}
                </Text>
                {payMethod === method.id ? (
                  <Check size={ICON_SIZES.lg} color={tk.brand.DEFAULT} />
                ) : null}
              </Tappable>
            ))}
          </View>
        </View>

        <Button
          variant="default"
          style={[styles.submitBtn, (!seg.canSubmit || submitting) && styles.submitBtnDisabled]}
          onPress={onSubmit}
          disabled={!seg.canSubmit || submitting}
        >
          <Text style={styles.submitBtnText}>{submitLabel}</Text>
        </Button>
      </ScrollView>

      {/* 安卓返回键关"充值说明"(与 modalClose/我知道了 同语义),不再穿透到退出确认 */}
      <AppModal sameWindow visible={introVisible} variant="fade" onRequestClose={onCloseIntro}>
        <View
          style={[styles.modalOverlay, { backgroundColor: modalScrim(colorScheme === 'dark') }]}
          accessibilityViewIsModal
          onAccessibilityEscape={onCloseIntro}
        >
          {/* 面层走统一纯色出口(顶栏/底栏/共享 Dialog 同一套令牌):圆角取 panel 角色档,
              与其余弹层同值(2026-12-15 由 rnRadius['2xl'] 改判,16px 不是面板该有的档) */}
          <ModalPanel style={styles.modalContent} cornerRadius={rnRadiusFor.panel}>
            <Text style={styles.modalTitle}>{tx.introTitle ?? '充值说明'}</Text>
            <Text style={styles.modalBody}>
              {tx.introBody ?? '充值金额将立即到账，可用于购买课程、服务等。如有问题请联系客服。'}
            </Text>
            <Tappable accessibilityRole="button" style={styles.modalClose} onPress={onCloseIntro}>
              <Text style={styles.modalCloseText}>{tx.gotIt ?? t('common.gotIt')}</Text>
            </Tappable>
          </ModalPanel>
        </View>
      </AppModal>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    scroll: { flex: 1 },
    userCard: {
      ...cardSurface(tk),
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['sm-loose'],
      margin: rnSpacing['sm-loose'],
      padding: rnSpacing.lg,
    },
    userAvatar: { width: 48, height: 48, borderRadius: rnRadiusFor.full },
    userAvatarPlaceholder: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    userAvatarText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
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
      lineHeight: rnType.label.lineHeight,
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
      lineHeight: rnType.body.lineHeight,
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
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      marginBottom: rnSpacing.md,
    },
    rateBox: {
      marginBottom: rnSpacing.md,
      padding: rnSpacing['sm-loose'],
      borderRadius: rnRadius.xl,
      backgroundColor: tk.surface.card,
      gap: rnSpacing.xs,
    },
    rateTitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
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
      ...cardSurfaceRaised(tk),
      width: '30%',
      paddingVertical: rnSpacing['md-loose'],
      // 未选中也给中性细描边(不再用 transparent 占位):状态切换只换颜色不改宽度,
      // 选中态由 amountCardActive 换成品牌强调描边。
      alignItems: 'center',
    },
    amountCardActive: {
      borderColor: tk.brandAccent.deep,
      backgroundColor: tk.surface.card,
    },
    amountText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    amountTextActive: {
      color: tk.brand.DEFAULT,
    },
    customInput: {
      backgroundColor: tk.surface.inputBg,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      paddingHorizontal: rnSpacing['md-loose'],
      minHeight: rnControlHeight.touch,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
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
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
    },
    payItemActive: {
      borderColor: tk.brandAccent.deep,
    },
    payLabel: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.primary,
    },
    payLabelActive: {
      color: tk.brand.DEFAULT,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    submitBtn: {
      ...buttonAppearance(tk, 'primary', 'touch'),
      marginBottom: rnSpacing.md,
    },
    submitBtnDisabled: {
      backgroundColor: tk.surface.muted,
    },
    submitBtnText: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    modalOverlay: {
      flex: 1,
      // 遮罩浓度取全局唯一源玻璃档(亮 0.12 / 暗 0.3),不在本文件另写内联黑:
      // 0.68 那档会把背后压成纯灰,弹窗再取样也读不出"透"(2026-12-14 李总反馈)
      alignItems: 'center',
      justifyContent: 'center',
      padding: rnSpacing['2xl'],
    },
    modalContent: {
      width: '100%',
      // 面底/描边/圆角交给 ModalPanel(玻璃令牌单一源),这里只留布局与投影
      ...ELEVATION_STEPS.lg,
      padding: rnSpacing['2xl'],
      gap: rnSpacing.md,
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
      color: tk.brand.ctaForeground,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
