// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { Check, Clock, X } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'

import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { Button, Loading } from '@ihui/ui-native'
/** 支付结果三态(对齐 miniapp PayStatus) */
export type PayResultStatus = 'pending' | 'paid' | 'failed'

/** PayResultScreen props(注入式:wrapper 保留 getPaymentOrderDetail 轮询与导航) */
export interface PayResultScreenProps {
  t: TFunction
  /** 订单支付状态(pending/paid/failed) */
  status: PayResultStatus
  /** 订单金额(元),> 0 才展示 */
  amount: number
  /** 订单状态查询中(展示加载指示器) */
  checking: boolean
  /** pending 态「刷新」按钮回调(轮询逻辑由 wrapper 持有) */
  onRefresh: () => void
  /** 回首页 */
  onBackHome: () => void
  /** 查看订单列表 */
  onViewOrders: () => void
  /** 顶部返回 */
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

const STATUS_KEY: Record<PayResultStatus, string> = {
  pending: 'payResult.pending',
  paid: 'payResult.paid',
  failed: 'payResult.failed',
}

/**
 * PayResultScreen 支付结果(共享层) — props 注入式跨端组件
 *
 * 2026-09-15 承接 mobile-rn PayResultScreen(P0 统一支付结果页)1:1 迁移,
 * 对齐 miniapp pages/pay/result:
 * - 结构:NavBar 式头部(返回/居中标题)→ 状态圆标(pending=warning / paid=success /
 *   failed=danger)+ 状态文案 + 金额 + 查询指示器 → 动作区(出结果:回首页/查订单;pending:刷新)
 * - 平台无关:getPaymentOrderDetail 轮询、路由参数、导航由 wrapper 注入
 * - 样式:getTokens(colorScheme) 语义 token(零 hex);750 设计稿 rpx 值按 /2 转 dp
 * - i18n:沿用 payResult.*(mobile-rn i18n 既有 key);图标 lucide-react-native(无 emoji)
 */
export function PayResultScreen({
  t,
  status,
  amount,
  checking,
  onRefresh,
  onBackHome,
  onViewOrders,
  onBack,
  colorScheme = 'light',
}: PayResultScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const statusBg: Record<PayResultStatus, string> = {
    pending: tk.warning.amberText,
    paid: tk.success.deepText,
    failed: tk.danger.DEFAULT,
  }

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text numberOfLines={1}>{t('payResult.title')}</Text>
          <View style={styles.sidePlaceholder} />
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('payResult.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="pay-result-hero"
      />
      {/* 顶部导航行(对齐 RN NavBar:返回 + 居中标题) */}

      <View style={styles.body}>
        {/* 状态圆标(对齐 miniapp 160rpx 圆角图标位) */}
        <View style={[styles.statusIcon, { backgroundColor: statusBg[status] }]}>
          {status === 'paid' ? (
            <Check size={ICON_SIZES['4xl']} color={tk.surface.light} />
          ) : status === 'failed' ? (
            <X size={ICON_SIZES['4xl']} color={tk.surface.light} />
          ) : (
            <Clock size={ICON_SIZES['4xl']} color={tk.surface.light} />
          )}
        </View>
        <Text style={styles.statusText}>{t(STATUS_KEY[status])}</Text>
        {amount > 0 && <Text style={styles.amountText}>¥{amount.toFixed(2)}</Text>}
        {checking && (
          <Loading size={ICON_SIZES.xl} style={styles.checking} color={tk.text.secondary} />
        )}
      </View>
      <View style={styles.actions}>
        {status !== 'pending' ? (
          <>
            <Button
              variant="default"
              size="lg"
              onPress={onBackHome}
              accessibilityLabel={t('payResult.backHome')}
            >
              <Text style={styles.primaryText}>{t('payResult.backHome')}</Text>
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onPress={onViewOrders}
              accessibilityLabel={t('payResult.viewOrders')}
            >
              <Text style={styles.secondaryText}>{t('payResult.viewOrders')}</Text>
            </Button>
          </>
        ) : (
          <Button
            variant="default"
            size="lg"
            onPress={onRefresh}
            accessibilityLabel={t('payResult.refresh')}
          >
            <Text style={styles.primaryText}>{t('payResult.refresh')}</Text>
          </Button>
        )}
      </View>
    </PageShell>
  )
}

/**
 * 样式:750 设计稿 rpx 值 / 2 转 dp(共享层惯例,对齐 packages/app 其他迁移屏)。
 * 颜色全部走 AppThemeTokens 语义 token,零 hex。
 */
function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    },
    /* 顶部导航行(对齐 NavBar:透明底、无下描边 ⇒ 透出 container 页面底色;状态栏区留白) */
    headerTitle: {
      flex: 1,
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      textAlign: 'center',
    },
    sidePlaceholder: {
      width: 32,
    },
    body: {
      alignItems: 'center',
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom, // rpx(120)
    },
    statusIcon: {
      width: 80, // rpx(160)
      height: 80, // rpx(160)
      borderRadius: rnRadiusFor.panel, // rpx(24)
      alignItems: 'center',
      justifyContent: 'center',
    },
    statusText: {
      marginTop: rnSpacing.lg, // rpx(32)
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    amountText: {
      marginTop: rnSpacing.sm, // rpx(16)
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.danger.deepText,
    },
    checking: {
      marginTop: rnSpacing['sm-loose'], // rpx(20)
    },
    actions: {
      gap: rnSpacing.lg, // rpx(32)
    },
    primaryText: {
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    secondaryText: {
      fontSize: rnType.strong.size,
      color: tk.text.primary,
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
