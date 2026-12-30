// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, type ReactNode } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import {
  BarChart3,
  Check,
  Crown,
  Film,
  MessageCircle,
  Palette,
  Radio,
  Sparkles,
} from 'lucide-react-native'
import { getTokens, tokens as baseTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AppIcon } from '@ihui/types'
import type { VipScreenProps } from '../../types'

import {
  STROKE_WIDTH,
  ICON_SIZES,
  rnSpacingFor,
  FONT_WEIGHTS,
  rnRadiusFor,
  rnSpacing,
  rnType,
  rnCssLight,
} from '@ihui/design-tokens'
import { MoneyCtaButton } from '../../components/MoneyCtaButton'
import { SectionHeader } from '../../components/SectionHeader'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { VipLevelsSection } from './VipLevelsSection'
import { VipBenefitsSection, VipPlansSection } from './VipSections'
import { VipEnterpriseEntry } from './VipEnterpriseEntry'
import { assertRequiredPort } from '../../host/ports'
import { PageShell } from '../../components/PageShell'
import { ErrorToast } from '../../components/ErrorToast'

import {
  CloseButton,
  cardSurface,
  DIALOG_HEIGHT_RATIOS,
  Button,
  Checkbox,
  OptionChip,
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

/**
 * VIP 共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header + VIP 等级列表(购买按钮 loading/disabled 状态)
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
  banner,
  payMethodSection,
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
      onBack={onBack}
      backLabel={t('common.back')}
      title={t('vip.title')}
      subtitle={[
        t('vip.subtitle'),
        headerPrice !== undefined ? <Text style={styles.headerPrice}>¥{headerPrice}</Text> : null,
      ]}
      colorScheme={colorScheme}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.body}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        keyboardShouldPersistTaps="handled"
      >
        {banner ? (
          <View style={styles.banner}>
            <Text style={styles.bannerTitle}>{banner.title}</Text>
            <Text style={styles.bannerDesc}>{banner.description}</Text>
          </View>
        ) : null}

        {children}

        <ErrorToast message={error} />

        {toast ? (
          <View style={styles.toastBar}>
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        ) : null}

        {membership && membership.isActive ? (
          <View style={styles.membershipWrap}>
            {introduce ? (
              <Button
                variant="ghost"
                size="auto"
                onPress={introduce.onPress}
                style={styles.introduceRow}
                accessibilityLabel={introduce.label}
              >
                <Text style={styles.introduceLink}>{introduce.label}</Text>
              </Button>
            ) : null}
          </View>
        ) : null}

        {features && features.length > 0 ? (
          <View style={styles.featuresSection}>
            <SectionHeader
              accent
              title={t('vip.privileges')}
              colorScheme={colorScheme}
              style={styles.featuresHeader}
            />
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
              <Button
                variant="ghost"
                size="xs"
                style={styles.viewBenefits}
                onPress={viewBenefits.onPress}
              >
                <Text style={styles.viewBenefitsText}>{viewBenefits.label}</Text>
              </Button>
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

        {payMethodSection ? (
          <View style={styles.payMethodSection}>
            <Text style={styles.payMethodTitle}>{payMethodSection.title}</Text>
            <View style={styles.payMethods}>
              {payMethodSection.options.map((option) => (
                <OptionChip
                  key={option.value}
                  role="radio"
                  variant="soft"
                  selected={payMethodSection?.value === option.value}
                  label={option.label}
                  accessibilityLabel={option.label}
                  onPress={() => {
                    payMethodSection?.onChange(option.value)
                  }}
                  style={styles.payMethodOption}
                  textStyle={styles.payMethodText}
                  palette={{
                    activeBg: tk.surface.muted,
                    activeBorder: tk.line.selected,
                    activeText: tk.text.primary,
                    activeWeight: FONT_WEIGHTS.regular,
                    inactiveBg: tk.surface.card,
                    inactiveBorder: tk.line.divider,
                    inactiveText: tk.text.primary,
                    inactiveWeight: FONT_WEIGHTS.regular,
                  }}
                />
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      {buyBar ? (
        <View style={styles.buyBar}>
          {buyBar.price !== undefined ? (
            <View style={styles.buyPrice}>
              <Text style={styles.buyPriceSymbol}>¥</Text>
              <Text style={styles.buyPriceNumber}>{buyBar.price}</Text>
            </View>
          ) : null}
          <MoneyCtaButton
            tone="gold"
            title={buyBar.label}
            icon={Crown}
            onPress={buyBar.onPress}
            accessibilityLabel={buyBar.label}
            style={styles.buyBtn}
          />
        </View>
      ) : null}

      {overlay ? (
        <View style={styles.overlay}>
          <View style={styles.mask} />
          <View style={[styles.overlayCard, overlayMaxStyle]}>
            <View style={styles.overlayHead}>
              <Text style={styles.overlayTitle}>{overlay.title}</Text>
              {overlay.onClose ? (
                <CloseButton onPress={overlay.onClose} accessibilityLabel={t('common.close')} />
              ) : null}
            </View>
            {overlay.kind === 'success' ? (
              <View style={styles.successIcon}>
                <Check size={ICON_SIZES['4xl']} color={tk.success.deepText} />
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
                accessibilityRole="checkbox"
                accessibilityState={{ checked: overlay.agree.checked }}
                accessibilityLabel={overlay.agree.label}
                style={styles.agreeRow}
                onPress={overlay.agree.onToggle}
              >
                <Checkbox
                  checked={overlay.agree.checked}
                  checkedColor={tk.vip.goldText}
                  checkColor={tk.surface.light}
                />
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
            <Button
              variant="vip"
              size="lg"
              style={styles.overlayPrimary}
              onPress={overlay.onPrimary}
            >
              {overlay.primaryLabel}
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
    membershipWrap: { marginTop: rnSpacing.lg },
    banner: { marginBottom: rnSpacing.lg },
    bannerTitle: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    bannerDesc: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    payMethodSection: {
      ...cardSurface(tk),
      marginTop: rnSpacingFor.cardGap,
      padding: rnSpacing.lg,
    },
    payMethodTitle: {
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    payMethods: { flexDirection: 'row', gap: rnSpacing.sm, marginTop: rnSpacing.md },
    payMethodOption: {
      flex: 1,
      justifyContent: 'center',
      paddingVertical: rnSpacing['sm-loose'],
    },
    payMethodText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
    },
    introduceRow: { alignSelf: 'flex-end', paddingVertical: rnSpacing.xs },
    introduceLink: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.vip.goldText,
    },
    featuresSection: {
      ...cardSurface(tk),
      marginBottom: rnSpacingFor.cardGap,
      padding: rnSpacing.lg,
    },
    featureIconWrap: {
      width: rnSpacing['2xs'] * 18,
      height: rnSpacing['2xs'] * 18,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.surface.muted,
    },
    featuresHeader: { marginBottom: rnSpacing.md },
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
    viewBenefits: { alignSelf: 'center', marginTop: rnSpacing.md },
    viewBenefitsText: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.vip.goldText,
    },
    buyBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: rnSpacing.lg,
      paddingVertical: rnSpacing.md,
      // region-bg-exempt: 停靠在页面底部的购买操作栏(chrome 条,非正文区域容器)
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
    // VIP 会员购买钮:收编 MoneyCtaButton(gold),底栏行内铺满价格右侧余量
    buyBtn: {
      flex: 1,
      marginLeft: rnSpacing.md,
    },
    overlay: {
      position: 'absolute',
      top: rnSpacing.none,
      right: rnSpacing.none,
      bottom: rnSpacing.none,
      left: rnSpacing.none,
      justifyContent: 'center',
      padding: rnSpacing.lg,
      zIndex: 1000,
    },
    mask: {
      position: 'absolute',
      top: rnSpacing.none,
      right: rnSpacing.none,
      bottom: rnSpacing.none,
      left: rnSpacing.none,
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
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.divider,
    },
    methodCardActive: { borderColor: tk.line.selected, backgroundColor: tk.surface.muted },
    methodBadge: {
      minWidth: rnSpacing['2xs'] * 13,
      minHeight: rnSpacing['2xs'] * 13,
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing.xs,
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
    // VIP 弹层主钮:金底走共享 Button vip 变体,高度走 lg 40 档,这里只留上距
    overlayPrimary: {
      marginTop: rnSpacing.md,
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
    toastBar: { paddingVertical: rnSpacing.sm },
    toastText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.success.deepText,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
