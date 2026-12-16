// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, type ReactNode } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import {
  BarChart3,
  Check,
  Film,
  MessageCircle,
  Palette,
  Radio,
  Sparkles,
  X as CloseIcon,
} from 'lucide-react-native'
import { getTokens, tokens as baseTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AppIcon } from '@ihui/types'
import type { VipLevelItem2, VipMembershipInfo, VipScreenProps } from '../../types'

import {
  ICON_SIZES,
  rnSpacingFor,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnType,
  rnCssLight,
  rnControlHeight,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { VipLevelsSection } from './VipLevelsSection'
import { VipBenefitsSection, VipPlansSection } from './VipSections'
import { VipEnterpriseEntry } from './VipEnterpriseEntry'
import { assertRequiredPort } from '../../host/ports'
import { PageShell } from '../../components/PageShell'
import { ErrorToast } from '../../components/ErrorToast'

import {
  cardSurface,
  DIALOG_HEIGHT_RATIOS,
  Button,
  Tappable,
  Refreshable,
  useDialogMaxHeightStyle,
} from '@ihui/ui-native'
/** 特权 id → 图标(平台无关数据只带 id,图标由共享屏兜底) */
const FEATURE_ICONS: Record<string, AppIcon> = {
  ai_copywriting: Sparkles,
  ai_chat: MessageCircle,
  ai_analysis: BarChart3,
  ai_design: Palette,
  ai_video: Film,
  ai_live: Radio,
}

/** VIP/Props 类型 re-export(单一来源 @ihui/types) */
export type { VipLevelItem2, VipMembershipInfo, VipScreenProps }

/** VIP 金色主题(对齐 Uniapp vip/index.vue 行 152/214/258 的 #FFD700 金色 + 深字 #1F2937)
 *  模块级常量无法访问组件内主题 tk → 用基础静态 token(vip.gold / gray.800 明暗同值)
 *  档位段的金色已随 VipLevelsSection 搬走,此处只留会员卡深底 */
const VIP_GOLD_TEXT = baseTokens.gray['800']

/**
 * VIP 共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header + 当前会员卡(emerald bg) + VIP 等级列表(购买按钮 loading/disabled 状态)
 * + 下拉刷新。
 * 平台特定(导航 / API 调用 / 日期格式化 / toast 提示)由 wrapper 通过 props 注入。
 */
export function VipScreen({
  t,
  levels,
  membership,
  loading,
  refreshing,
  error,
  toast,
  purchasingId,
  balancePurchasingId,
  onRefresh,
  onPurchase,
  onBalancePurchase,
  onBack,
  benefitItems,
  onRetry,
  colorScheme = 'light',
  onToast,
  headerPrice,
  introduce,
  features,
  viewBenefits,
  plans,
  buyBar,
  overlay,
  onOpenEnterprise,
  children,
}: VipScreenProps & { onRetry?: () => void; children?: ReactNode }) {
  assertRequiredPort('onToast', onToast)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  // 弹层限高走统一比例档,不在 StyleSheet 里写裸百分比
  const overlayMaxStyle = useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.extraTall)

  if (loading) {
    return <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
  }

  if (error && levels.length === 0) {
    return (
      <ErrorState
        message={error}
        onRetry={onRetry}
        retryLabel={t('vip.retry')}
        colorScheme={colorScheme}
      />
    )
  }

  return (
    <PageShell
      style={styles.root}
      header={
        <PageShell.Header>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('vip.title')}</Text>
          <Text style={styles.subtitle}>{t('vip.subtitle')}</Text>
          {headerPrice !== undefined ? (
            <Text style={styles.headerPrice}>¥{headerPrice}</Text>
          ) : null}
        </PageShell.Header>
      }
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.body}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        keyboardShouldPersistTaps="handled"
      >
        {children}

        <ErrorToast message={error} />

        {toast ? (
          <View style={styles.toastBar}>
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        ) : null}

        {membership && membership.isActive ? (
          <View style={styles.membershipCard}>
            <View style={styles.membershipHead}>
              <View style={styles.membershipHeadMain}>
                <Text style={styles.membershipLabel}>{t('vip.currentLevel')}</Text>
                <Text style={styles.membershipLevel}>{membership.levelName}</Text>
              </View>
              {introduce ? (
                <Tappable accessibilityRole="button" onPress={introduce.onPress}>
                  <Text style={styles.introduceLink}>{introduce.label}</Text>
                </Tappable>
              ) : null}
            </View>
            <View style={styles.membershipMeta}>
              <Text style={styles.membershipMetaText}>
                {t('vip.expireAt')}:{membership.expireTime}
              </Text>
              <Text style={styles.membershipMetaText}>
                {t('vip.daysRemaining', { count: membership.daysRemaining })}
              </Text>
            </View>
          </View>
        ) : null}

        {features && features.length > 0 ? (
          <View style={styles.featuresSection}>
            <Text style={styles.featuresTitle}>{t('vip.privileges')}</Text>
            {features.map((feature) => {
              const FeatureIcon = feature.icon ?? FEATURE_ICONS[feature.id] ?? Sparkles
              return (
                <View key={feature.id} style={styles.featureRow}>
                  <View style={styles.featureIconWrap}>
                    <FeatureIcon size={ICON_SIZES.lg} color={tk.vip.goldText} />
                  </View>
                  <View style={styles.featureTextWrap}>
                    <Text style={styles.featureTitle}>{feature.title}</Text>
                    <Text style={styles.featureDesc}>{feature.desc}</Text>
                  </View>
                  {feature.tag ? <Text style={styles.featureTag}>{feature.tag}</Text> : null}
                </View>
              )
            })}
            {viewBenefits ? (
              <Tappable
                accessibilityRole="button"
                style={styles.viewBenefits}
                onPress={viewBenefits.onPress}
              >
                <Text style={styles.viewBenefitsText}>{viewBenefits.label}</Text>
              </Tappable>
            ) : null}
          </View>
        ) : null}

        {/* 权益卡(平台注入 benefitItems 时渲染;段实现已抽到 VipSections,整屏与"只要一段"的页面共用) */}
        <VipBenefitsSection t={t} items={benefitItems ?? []} colorScheme={colorScheme} />

        <VipLevelsSection
          t={t}
          levels={levels}
          membership={membership}
          purchasingId={purchasingId}
          onPurchase={onPurchase}
          balancePurchasingId={balancePurchasingId}
          onBalancePurchase={onBalancePurchase}
          title={t('vip.levelsTitle')}
          colorScheme={colorScheme}
        />

        <VipPlansSection plans={plans} colorScheme={colorScheme} />

        {onOpenEnterprise ? (
          <VipEnterpriseEntry t={t} onPress={onOpenEnterprise} colorScheme={colorScheme} />
        ) : null}
      </ScrollView>

      {buyBar ? (
        <View style={styles.buyBar}>
          <View style={styles.buyPrice}>
            <Text style={styles.buyPriceSymbol}>¥</Text>
            <Text style={styles.buyPriceNumber}>{buyBar.price}</Text>
          </View>
          <Button style={styles.buyBtn} onPress={buyBar.onPress}>
            <Text style={styles.buyBtnText}>{buyBar.label}</Text>
          </Button>
        </View>
      ) : null}

      {overlay ? (
        <View style={styles.overlay}>
          <View style={styles.mask} />
          <View style={[styles.overlayCard, overlayMaxStyle]}>
            <View style={styles.overlayHead}>
              <Text style={styles.overlayTitle}>{overlay.title}</Text>
              {overlay.onClose ? (
                <Tappable
                  accessibilityRole="button"
                  accessibilityLabel={t('common.close')}
                  onPress={overlay.onClose}
                >
                  <CloseIcon size={ICON_SIZES['2xl']} color={tk.text.secondary} />
                </Tappable>
              ) : null}
            </View>
            {overlay.kind === 'success' ? (
              <View style={styles.successIcon}>
                <Check size={40} color={tk.success.deepText} />
              </View>
            ) : null}
            {overlay.lines?.map((line) => (
              <Text key={line} style={styles.overlayLine}>
                {line}
              </Text>
            ))}
            {overlay.plan ? (
              <View style={styles.overlayPlan}>
                <View style={styles.overlayPlanRow}>
                  <Text style={styles.overlayPlanName}>{overlay.plan.name}</Text>
                  <Text style={styles.overlayPlanPrice}>¥{overlay.plan.price}</Text>
                </View>
                {overlay.plan.originalPrice ? (
                  <View style={styles.overlayPlanRow}>
                    <Text style={styles.overlayPlanMeta}>{t('common.originalPrice')}</Text>
                    <Text style={styles.overlayPlanStrike}>¥{overlay.plan.originalPrice}</Text>
                  </View>
                ) : null}
                {overlay.plan.period ? (
                  <Text style={styles.overlayPlanMeta}>{overlay.plan.period}</Text>
                ) : null}
              </View>
            ) : null}
            {overlay.benefits?.map((benefit) => (
              <View key={benefit.key} style={styles.overlayBenefitRow}>
                <Check size={ICON_SIZES.md} color={tk.success.deepText} />
                <View style={styles.overlayBenefitTextWrap}>
                  <Text style={styles.overlayBenefitTitle}>{benefit.title}</Text>
                  {benefit.desc ? (
                    <Text style={styles.overlayBenefitDesc}>{benefit.desc}</Text>
                  ) : null}
                </View>
              </View>
            ))}
            {overlay.agree ? (
              <Tappable
                accessibilityRole="button"
                style={styles.agreeRow}
                onPress={overlay.agree.onToggle}
              >
                <View style={[styles.checkbox, overlay.agree.checked && styles.checkboxChecked]}>
                  {overlay.agree.checked ? (
                    <Check size={ICON_SIZES.xs} color={tk.surface.light} />
                  ) : null}
                </View>
                <Text style={styles.agreeText}>{overlay.agree.label}</Text>
              </Tappable>
            ) : null}
            {overlay.methods && overlay.methods.length > 0 ? (
              <View style={styles.methods}>
                {overlay.methods.map((method) => (
                  <Tappable
                    accessibilityRole="button"
                    key={method.id}
                    style={[styles.methodCard, method.active && styles.methodCardActive]}
                    onPress={method.onPress}
                  >
                    <Text style={[styles.methodBadge, method.active && styles.methodBadgeActive]}>
                      {method.badge}
                    </Text>
                    <Text style={styles.methodLabel}>{method.label}</Text>
                  </Tappable>
                ))}
              </View>
            ) : null}
            <Button style={styles.overlayPrimary} onPress={overlay.onPrimary}>
              <Text style={styles.overlayPrimaryText}>{overlay.primaryLabel}</Text>
            </Button>
          </View>
        </View>
      ) : null}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    root: { flex: 1 },
    container: { flex: 1, backgroundColor: tk.surface.bg },
    headerPrice: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.display.size,
      lineHeight: rnType.display.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.vip.goldText,
    },
    membershipHead: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
    },
    membershipHeadMain: { flex: 1 },
    introduceLink: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.vip.goldText,
    },
    featuresSection: {
      marginBottom: rnSpacing.lg,
      padding: rnSpacing.lg,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tk.surface.card,
    },
    featureIconWrap: {
      width: 36,
      height: 36,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.muted,
    },
    featuresTitle: {
      ...rnType.title,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      marginBottom: rnSpacing.md,
    },
    featureRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      paddingVertical: rnSpacing['sm-loose'],
    },
    featureTextWrap: { flex: 1 },
    featureTitle: {
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    featureDesc: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.label.size,
      color: tk.text.secondary,
    },
    featureTag: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: baseTokens.vip.gold,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    viewBenefits: { alignItems: 'center', paddingTop: rnSpacing.md },
    viewBenefitsText: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.vip.goldText,
    },
    checkbox: {
      width: 18,
      height: 18,
      borderRadius: rnRadiusFor.control,
      borderWidth: 1,
      borderColor: tk.stroke.strong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkboxChecked: { backgroundColor: baseTokens.vip.gold, borderColor: baseTokens.vip.gold },
    buyBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: rnSpacing.lg,
      paddingVertical: rnSpacing.md,
      backgroundColor: tk.surface.card,
    },
    buyPrice: { flexDirection: 'row', alignItems: 'flex-end' },
    buyPriceSymbol: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.vip.goldText,
      marginBottom: rnSpacing.xs,
    },
    buyPriceNumber: {
      fontSize: rnType.display.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.vip.goldText,
    },
    // button-exempt: VIP 会员购买钮是品类身份色(tk.vip 金底),不进六变体;
    // 高度/圆角已取 rnControlHeight.touch + rnRadiusFor.control,与统一档同源。
    buyBtn: {
      minWidth: 140,
      height: rnControlHeight.touch,
      borderRadius: rnRadiusFor.control,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: baseTokens.vip.gold,
      paddingHorizontal: rnSpacing.lg,
    },
    buyBtnText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    overlay: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      justifyContent: 'center',
      padding: rnSpacing.lg,
      zIndex: 1000,
    },
    mask: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: rnCssLight.black50,
    },
    overlayCard: {
      ...cardSurface(tk),
      padding: rnSpacing.lg,
    },
    overlayHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: rnSpacing.md,
    },
    overlayTitle: { ...rnType.title, fontWeight: FONT_WEIGHTS.bold, color: tk.text.primary },
    overlayLine: {
      marginBottom: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.strong.lineHeight,
      color: tk.text.secondary,
    },
    successIcon: { alignItems: 'center', paddingVertical: rnSpacing.lg },
    overlayPlan: {
      padding: rnSpacing.md,
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.muted,
      marginBottom: rnSpacing.md,
    },
    overlayPlanRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    overlayPlanName: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    overlayPlanPrice: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.vip.goldText,
    },
    overlayPlanMeta: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    overlayPlanStrike: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
      textDecorationLine: 'line-through',
    },
    overlayBenefitRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
    },
    overlayBenefitTextWrap: { flex: 1 },
    overlayBenefitTitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    overlayBenefitDesc: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.label.size,
      color: tk.text.secondary,
    },
    agreeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.md,
    },
    agreeText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    methods: { gap: rnSpacing.sm, marginTop: rnSpacing.md },
    methodCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      padding: rnSpacing.md,
      borderRadius: rnRadiusFor.card,
      // 描边参与选中态切换(active 换金色),默认态走中性角色档,不用 transparent 占位。
      borderWidth: 1,
      borderColor: tk.stroke.subtle,
    },
    methodCardActive: { borderColor: baseTokens.vip.gold, backgroundColor: tk.surface.muted },
    methodBadge: {
      minWidth: 26,
      minHeight: 26,
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: 3,
      borderRadius: rnRadiusFor.full,
      textAlign: 'center',
      textAlignVertical: 'center',
      backgroundColor: tk.surface.muted,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    methodBadgeActive: { backgroundColor: baseTokens.vip.gold, color: tk.text.primary },
    methodLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    // button-exempt: VIP 弹层主钮用品类身份色 baseTokens.vip.gold,不进六变体
    overlayPrimary: {
      marginTop: rnSpacing.md,
      height: 46,
      borderRadius: rnRadiusFor.card,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: baseTokens.vip.gold,
    },
    overlayPrimaryText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    body: { paddingBottom: rnSpacingFor.pageBottom },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.display.size,
      lineHeight: rnType.display.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    subtitle: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    errorBar: { paddingHorizontal: rnSpacing.lg, paddingVertical: rnSpacing.sm },
    errorText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
    },
    toastBar: { paddingHorizontal: rnSpacing.lg, paddingVertical: rnSpacing.sm },
    toastText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.success.deepText,
    },
    membershipCard: {
      marginTop: rnSpacing.lg,
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.card,
      // 对齐 uniapp vip/index.vue .vip-page 深色渐变(#0F1623→#1F2937),用纯色 #1F2937 近似
      backgroundColor: VIP_GOLD_TEXT,
    },
    membershipLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: rnCssLight.white80,
    },
    membershipLevel: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.surface.light,
    },
    membershipMeta: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: rnSpacing.sm,
    },
    membershipMetaText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: rnCssLight.white70,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
