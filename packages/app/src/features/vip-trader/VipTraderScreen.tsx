// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Fragment, useMemo } from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'
import type { AppIcon, OnToast } from '@ihui/types'
import {
  Award,
  BarChart3,
  Bot,
  Building2,
  CreditCard,
  FlaskConical,
  FolderOpen,
  Gem,
  Gift,
  Globe,
  GraduationCap,
  Handshake,
  Lightbulb,
  Rocket,
  Users,
  Zap,
} from 'lucide-react-native'

import {
  ELEVATION_STEPS,
  rnCssLight,
  rnRadius,
  rnSpacing,
  rnType,
  rnControlHeight,
  FONT_WEIGHTS,
} from '@ihui/design-tokens'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { assertRequiredPort } from '../../host/ports'
import { GlassPage } from '../../components/GlassPage'

/** VIP 操盘手统计项(由 wrapper 从 CommissionOverview 构建) */
export interface VipTraderStat {
  label: string
  value: string
  trend: string
}

/** VipTraderScreen props(平台无关,wrapper 注入数据+回调) */
export interface VipTraderScreenProps {
  t: TFunction
  stats: VipTraderStat[]
  opened: boolean
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onOpen: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /** 宿主轻提示端口(展示字段 toast 与本回调无关,不得复用) */
  onToast: OnToast
  /**
   * 三个入口行的跳转回调(2026-11-14 补)。此前这三个 TouchableOpacity 只有
   * activeOpacity 视觉、**没有任何手势属性**,点下去毫无反应 —— 用户侧就是三个死按钮。
   * 语义:团队 / 统计 / 提现。宿主不传时入口保持 disabled(不再假装可点),
   * 传了才响应,不在共享层猜路由。
   */
  onPressTeam?: () => void
  onPressStats?: () => void
  onPressWithdraw?: () => void
  /**
   * 价格(分)。必须来自共享目录或后端 vip_levels —— 页面不得写死。
   * 2026-12-08:旧常量 ¥9,980 与生产真值 ¥3,980 不一致,价格文案一律走此 prop。
   */
  priceCents: number
  /** 该档赠送算力点数(生产真值 144,000) */
  pointsIncluded: number
  /** 有效期天数(生产真值 365) */
  termDays: number
  /** 权益条目(宿主从 vip_levels.benefits 映射中文后注入;赠点条由本层自动追加) */
  benefits: readonly VipTraderBenefit[]
}

/** 单条操盘手权益(由宿主动态注入;id = 后端 vip_levels.benefits 的原始键,仅用于选图标) */
export interface VipTraderBenefit {
  id: string
  title: string
}

/**
 * 权益键 → 图标。未知键统一 Lightbulb,不给空图标占位。
 *
 * 2026-12-08 起:价格/权益文案一律由宿主从 `vip_levels`(或共享目录)注入,与 Web 端同源;
 * 本层不再写死 `TRADER_PRICE`/`1600W`/13 条中文权益 —— 那是 ¥9,980 错价与"加密算力"过时
 * 话术的根因(生产真值 ¥3,980 + 144,000 点)。
 */
const FEATURE_ICONS: Record<string, AppIcon | string> = {
  distribution: Award,
  ai_courses: GraduationCap,
  founder_qa: Handshake,
  agent_beta: FlaskConical,
  vip_max_discount: Gem,
  custom_agent: Zap,
  all_rights: Gift,
  incubation: Rocket,
  secondary: Globe,
  offline: Building2,
  computing: Lightbulb,
  knowledge: FolderOpen,
  ai_custom: Bot,
}

/**
 * VIP 操盘手共享屏 — props 注入式跨端组件
 *
 * 平台无关:渲染 header + hero 卡片 + 统计 + 入口 + 权益列表 + 底部购买栏。
 * 平台特定(导航 / API 调用)由 wrapper 通过 props 注入。
 * 静态营销文案保留中文(FEATURES + hero 文案),通用键走 t()。
 */
export function VipTraderScreen({
  t,
  stats,
  opened,
  loading,
  refreshing,
  error,
  onRefresh,
  onOpen,
  onBack,
  onRetry,
  colorScheme = 'light',
  onToast,
  onPressTeam,
  onPressStats,
  onPressWithdraw,
  priceCents,
  pointsIncluded,
  termDays,
  benefits,
}: VipTraderScreenProps & { onRetry?: () => void }) {
  assertRequiredPort('onToast', onToast)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const price = (priceCents / 100).toLocaleString()
  const points = pointsIncluded.toLocaleString()

  /** 权益列表 = 注入条目 + 赠点条(赠点紧随权益,不在宿主里重复拼) */
  const displayBenefits = useMemo<VipTraderBenefit[]>(
    () => [...benefits, { id: 'computing', title: t('vipTrader.pointsIncluded', { points }) }],
    [benefits, points, t],
  )

  const renderItem = ({ item }: { item: VipTraderBenefit }) => {
    const Icon = FEATURE_ICONS[item.id] ?? Lightbulb
    return (
      <View style={styles.featureItem}>
        <View style={styles.featureIcon}>
          {typeof Icon === 'string' ? (
            <Text style={styles.featureIconText}>{Icon}</Text>
          ) : (
            <Icon size={18} color={tk.text.primary} />
          )}
        </View>
        <Text style={styles.featureTitle}>{item.title}</Text>
      </View>
    )
  }

  return (
    <GlassPage
      title={t('vipTrader.title')}
      onBack={onBack}
      subtitle={t('vipTrader.subtitle')}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView
        style={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeText}>{t('vipTrader.badge')}</Text>
            </View>
            <Text style={styles.heroPrice}>¥{price}</Text>
          </View>
          <Text style={styles.heroDesc}>{t('vipTrader.heroDesc', { price, points })}</Text>
        </View>

        {loading ? (
          <ScreenSkeleton variant="grid" count={4} colorScheme={colorScheme} />
        ) : error ? (
          <ErrorState
            message={error}
            onRetry={onRetry}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
          />
        ) : (
          <View style={styles.statCard}>
            {stats.map((it) => (
              <View key={it.label} style={styles.statCol}>
                <Text style={styles.statLabel}>{it.label}</Text>
                <Text style={styles.statValue}>{it.value}</Text>
                <Text style={styles.statTrend}>{it.trend}</Text>
              </View>
            ))}
          </View>
        )}

        {/* 三个入口:宿主没给回调时 disabled —— 不留"看起来能点但点不动"的假按钮 */}
        <View style={styles.entryRow}>
          <TouchableOpacity
            style={styles.entryBtn}
            activeOpacity={0.6}
            onPress={onPressTeam}
            disabled={!onPressTeam}
            accessibilityRole="button"
            accessibilityLabel={t('vipTrader.entryTeam')}
            accessibilityState={{ disabled: !onPressTeam }}
          >
            <Users size={20} color={tk.text.medium} />
            <Text style={styles.entryText}>{t('vipTrader.entryTeam')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.entryBtn}
            activeOpacity={0.6}
            onPress={onPressStats}
            disabled={!onPressStats}
            accessibilityRole="button"
            accessibilityLabel={t('vipTrader.entryStats')}
            accessibilityState={{ disabled: !onPressStats }}
          >
            <BarChart3 size={20} color={tk.text.medium} />
            <Text style={styles.entryText}>{t('vipTrader.entryStats')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.entryBtn}
            activeOpacity={0.6}
            onPress={onPressWithdraw}
            disabled={!onPressWithdraw}
            accessibilityRole="button"
            accessibilityLabel={t('vipTrader.entryWithdraw')}
            accessibilityState={{ disabled: !onPressWithdraw }}
          >
            <CreditCard size={20} color={tk.text.medium} />
            <Text style={styles.entryText}>{t('vipTrader.entryWithdraw')}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>{t('vipTrader.benefits')}</Text>
          <Text style={styles.sectionCount}>
            {t('vipTrader.benefitCount', { count: displayBenefits.length })}
          </Text>
        </View>

        {/* 外层是纵向 ScrollView:同向 FlatList(即使 scrollEnabled={false})会告警且无法虚拟化 ⇒
          这套固定条目随页面一起滚,直接摊平;分隔线按"除首项外每项前一条"复刻 ItemSeparatorComponent。 */}
        <View style={styles.featureList}>
          {displayBenefits.map((item, index) => (
            <Fragment key={item.id}>
              {index > 0 ? <View style={styles.featureGap} /> : null}
              {renderItem({ item })}
            </Fragment>
          ))}
        </View>

        <View style={styles.footPlaceholder} />

        <View style={styles.footer}>
          <View style={styles.footLeft}>
            <Text style={styles.footSymbol}>¥</Text>
            <Text style={styles.footPrice}>{price}</Text>
            <Text style={styles.footHint}>
              {' '}
              {t('vipTrader.termHint', { days: String(termDays) })}
            </Text>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.buyBtn, opened && styles.buyBtnDone]}
            activeOpacity={0.6}
            onPress={onOpen}
            disabled={opened}
          >
            <Text style={styles.buyBtnText}>
              {opened ? t('vipTrader.opened') : t('vipTrader.openNow')}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </GlassPage>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: { fontSize: rnType.heading.size, fontWeight: FONT_WEIGHTS.bold, color: tk.text.primary },
    subtitle: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.secondary },
    heroCard: {
      marginHorizontal: rnSpacing.lg,
      marginTop: rnSpacing.sm,
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.dark,
    },
    heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    heroBadge: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
      backgroundColor: rnCssLight.vipGoldTint,
    },
    heroBadgeText: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.warning.amberText,
    },
    heroPrice: {
      fontSize: rnType.display.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.warning.amberText,
    },
    heroDesc: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      color: rnCssLight.white70,
    },
    statCard: {
      marginHorizontal: rnSpacing.lg,
      marginTop: rnSpacing.md,
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    statCol: { width: '50%', paddingVertical: rnSpacing['xs-loose'] },
    statLabel: { fontSize: rnType.caption.size, color: tk.text.secondary },
    statValue: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    statTrend: { marginTop: rnSpacing.sm, fontSize: rnType.caption.size, color: tk.brand.DEFAULT },
    entryRow: { marginHorizontal: rnSpacing.lg, marginTop: rnSpacing.md, flexDirection: 'row' },
    entryBtn: {
      flex: 1,
      marginHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['md-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
    },
    entryIcon: { fontSize: rnType.heading.size },
    entryText: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.medium },
    sectionHead: {
      marginHorizontal: rnSpacing.lg,
      marginTop: rnSpacing['lg'],
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sectionTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    sectionCount: { fontSize: rnType.caption.size, color: tk.text.medium },
    featureList: { paddingHorizontal: rnSpacing['sm-loose'], paddingTop: rnSpacing['sm-loose'] },
    featureGap: { height: 12 },
    featureItem: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.xl,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    featureIcon: {
      width: 36,
      height: 36,
      borderRadius: rnRadius.xl,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: rnSpacing['sm-loose'],
    },
    featureIconText: { fontSize: rnType.subtitle.size },
    featureTitle: {
      flex: 1,
      fontSize: rnType.body.size,
      color: tk.text.medium,
      lineHeight: rnType.bodySm.lineHeight,
    },
    footPlaceholder: { height: 88 },
    footer: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
      backgroundColor: tk.surface.card,
      // 底部固定栏向上投影:方向取反(负 offset),色/透明度/半径/高程仍走 lg 档
      ...ELEVATION_STEPS.lg,
      shadowOffset: { width: 0, height: -4 },
    },
    footLeft: { flexDirection: 'row', alignItems: 'baseline' },
    footSymbol: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    footPrice: {
      flexShrink: 0,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    footHint: { fontSize: rnType.caption.size, color: tk.text.medium },
    buyBtn: {
      paddingHorizontal: rnSpacing['xl'],
      height: rnControlHeight.touch,
      borderRadius: rnRadius.md, // 角色档 control→sm(4px);原值 15 非档位
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    buyBtnDone: { backgroundColor: tk.text.secondary },
    buyBtnText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.surface.light,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
