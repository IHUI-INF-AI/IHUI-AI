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
import { BackChevron } from '../../components/BackChevron'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { assertRequiredPort } from '../../host/ports'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

/** VIP 操盘手统计项(由 wrapper 从 CommissionOverview 构建) */
export interface VipTraderStat {
  label: string
  value: string
  trend: string
}

/** VIP 操盘手权益特性(静态产品展示) */
export interface VipTraderFeature {
  id: string
  icon: AppIcon | string
  title: string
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
}

const TRADER_PRICE = 9980
const TRADER_POWER = '1600W'

// 权益特性是产品展示,非业务数据,保留前端静态
const FEATURES: VipTraderFeature[] = [
  { id: 'distribution', icon: Award, title: '享受大额分销资格，入驻社区服务商名列' },
  {
    id: 'ai_courses',
    icon: GraduationCap,
    title: 'AI 深度认知课/深度商业课/流量全链路打法免费观看',
  },
  { id: 'founder_qa', icon: Handshake, title: '创始人一对一随时答疑陪跑' },
  { id: 'agent_beta', icon: FlaskConical, title: '最新研发 Agent 内测资格一年' },
  { id: 'vip_max_discount', icon: Gem, title: '会员等级拉满，享受全部最高折扣' },
  { id: 'custom_agent', icon: Zap, title: '插队定制独家 Agent 功能 8 折优惠' },
  { id: 'all_rights', icon: Gift, title: '会员享受的全部权益' },
  { id: 'incubation', icon: Rocket, title: 'AI+垂类账号孵化优先陪跑机会' },
  { id: 'secondary', icon: Globe, title: '二级分销权益，快速扩张团队及收益' },
  { id: 'offline', icon: Building2, title: '公司总部入驻及线下学习实操机会' },
  { id: 'computing', icon: Lightbulb, title: `操盘手赠送 ${TRADER_POWER} 算力` },
  { id: 'knowledge', icon: FolderOpen, title: '开通个人知识库超大 20G 空间' },
  { id: 'ai_custom', icon: Bot, title: '插队 AI 分身/AI 客服定制开通' },
]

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
}: VipTraderScreenProps & { onRetry?: () => void }) {
  assertRequiredPort('onToast', onToast)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const renderItem = ({ item }: { item: VipTraderFeature }) => (
    <View style={styles.featureItem}>
      <View style={styles.featureIcon}>
        {typeof item.icon === 'string' ? (
          <Text style={styles.featureIconText}>{item.icon}</Text>
        ) : (
          <item.icon size={18} color={tk.text.primary} />
        )}
      </View>
      <Text style={styles.featureTitle}>{item.title}</Text>
    </View>
  )

  return (
    <GlassScreen
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('vipTrader.title')}</Text>
          <Text style={styles.subtitle}>{t('vipTrader.subtitle')}</Text>
        </GlassHeader>
      }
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
            <Text style={styles.heroPrice}>¥{TRADER_PRICE.toLocaleString()}</Text>
          </View>
          <Text style={styles.heroDesc}>
            {t('vipTrader.heroDesc', { price: TRADER_PRICE.toLocaleString(), power: TRADER_POWER })}
          </Text>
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
            activeOpacity={0.8}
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
            activeOpacity={0.8}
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
            activeOpacity={0.8}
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
            {t('vipTrader.benefitCount', { count: FEATURES.length })}
          </Text>
        </View>

        {/* 外层是纵向 ScrollView:同向 FlatList(即使 scrollEnabled={false})会告警且无法虚拟化 ⇒
          这套固定条目随页面一起滚,直接摊平;分隔线按"除首项外每项前一条"复刻 ItemSeparatorComponent。 */}
        <View style={styles.featureList}>
          {FEATURES.map((item, index) => (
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
            <Text style={styles.footPrice}>{TRADER_PRICE.toLocaleString()}</Text>
            <Text style={styles.footHint}> {t('vipTrader.lifetime')}</Text>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.buyBtn, opened && styles.buyBtnDone]}
            activeOpacity={0.8}
            onPress={onOpen}
            disabled={opened}
          >
            <Text style={styles.buyBtnText}>
              {opened ? t('vipTrader.opened') : t('vipTrader.openNow')}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </GlassScreen>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: { paddingHorizontal: rnSpacing['sm-loose'], paddingBottom: rnSpacing.sm },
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
      backgroundColor: tk.surface.light,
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
