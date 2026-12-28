// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Package, Wallet } from 'lucide-react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type {
  DistributionInfo,
  DistributionScreenProps,
  DistributionOverviewCard,
  DistributionEarningsCard,
  DistributionServiceFloat,
  DistributionFunctionBlock,
  DistributionQrSheet,
} from '../../types'

import {
  rnSpacingFor,
  STROKE_WIDTH,
  ICON_SIZES,
  ELEVATION_STEPS,
  rnSpacing,
  rnType,
  FONT_WEIGHTS,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { QR_SURFACE_COLOR } from '../_shared/qr-surface'
import { formatPrice } from '@ihui/shared/utils'
import { moneyNumberFormatMoney, moneyNumberFormatMoneyCount } from '@ihui/shared/ui'
import { MoneyNumberText } from '../../components/MoneyNumberText'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { ErrorToast } from '../../components/ErrorToast'
import { InlineAiAsk } from '../../components/InlineAiAsk'
import { SegmentedTabs } from '../../components/common/SegmentedTabs'
import {
  CloseButton,
  cardSurface,
  buttonForeground,
  AppImage,
  Avatar,
  Dialog,
  Button,
  ShareButton,
  Tappable,
  Refreshable,
  BUTTON_DISABLED_OPACITY,
} from '@ihui/ui-native'
import { PageShell } from '../../components/PageShell'
export type {
  DistributionInfo,
  DistributionOverviewCard,
  DistributionEarningsCard,
  DistributionServiceFloat,
  DistributionFunctionBlock,
  DistributionQrSheet,
}

/**
 * 提现闸门(唯一口径):只看**可提现余额** availableCommission。
 * pendingCommission 是待结算佣金,不可提;调用方(三端)不得各自另算。
 */
export function canWithdraw(
  info: Pick<DistributionInfo, 'availableCommission' | 'withdrawMin'> | null,
  withdrawing: boolean,
): boolean {
  return (
    !!info &&
    info.availableCommission > 0 &&
    info.availableCommission >= (info.withdrawMin ?? 0) &&
    !withdrawing
  )
}

/**
 * 分销共享屏 — props 注入式跨端组件
 *
 * 平台无关:负责渲染 header(返回 + 标题 + 副标题)+ 错误提示 + loading 态
 * + 等级卡(等级 + 佣金率)+ 收益卡(累计/已提/待提 + 提现按钮)+ 商品列表。
 * 平台特定(导航 / API 调用 / Alert 弹窗)由 wrapper 通过 props 注入。
 *
 * 批 5(2026-11-05)补三段**全可选**变体,缺省不渲染(旧渲染逐字不变):
 *   · overviewCard —— 分销总览(头像 + 昵称 + 身份 + 公司名),小程序页与 RN 容器各自传真值;
 *   · earningsCard —— 收益卡(日/月/总 Tab + 三列 + 可选底排),Tab 点击只回传 key;
 *   · serviceFloat —— 分佣浮标(绝对定位),点击走宿主注入的 onPress。
 * 本文件不得出现任何平台导航或客服 API(平台特定交互一律由宿主回调注入)。
 */
/** 分销收益卡沿用原有无货币符号口径（标签区已有单位语义） */
function formatEarningsValue(cents: number | undefined): string {
  return moneyNumberFormatMoney(cents, { currency: false })
}
function formatEarningsCount(cents: number): string {
  return moneyNumberFormatMoneyCount(cents, { currency: false })
}

export function DistributionScreen({
  t,
  info,
  loading,
  refreshing,
  error,
  withdrawing,
  onRefresh,
  onWithdraw,
  onBack,
  rates = [],
  onRetry,
  colorScheme = 'light',
  overviewCard,
  earningsCard,
  serviceFloat,
  functionBlocks,
  qrSheet,
}: DistributionScreenProps & { onRetry?: () => void }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const canWithdrawNow = canWithdraw(info, withdrawing)

  return (
    <PageShell
      style={styles.screen}
      header={
        functionBlocks?.length ? null : (
          <PageShell.Header>
            <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
            <Text style={styles.title}>{t('distribution.title')}</Text>
            <Text style={styles.subtitle}>{t('distribution.subtitle')}</Text>
          </PageShell.Header>
        )
      }
    >
      {functionBlocks?.length ? (
        <View style={styles.functionGrid}>
          {functionBlocks.map((block) => (
            <Tappable
              key={block.key}
              style={styles.functionBlock}
              onPress={block.onPress}
              accessibilityRole="button"
              accessibilityLabel={block.label}
            >
              <View style={styles.functionBlockIcon}>
                {block.iconNode ??
                  (block.iconUrl ? (
                    <AppImage
                      source={{ uri: block.iconUrl }}
                      style={styles.functionBlockIconImg}
                      resizeMode="contain"
                    />
                  ) : null)}
              </View>
              <View style={styles.functionBlockText}>
                <Text style={styles.functionBlockLabel} numberOfLines={1}>
                  {block.label}
                </Text>
                {block.description ? (
                  <Text style={styles.functionBlockDesc} numberOfLines={1}>
                    {block.description}
                  </Text>
                ) : null}
              </View>
            </Tappable>
          ))}
        </View>
      ) : null}

      {loading ? (
        <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
      ) : error && !info ? (
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('distribution.retry')}
          colorScheme={colorScheme}
        />
      ) : !info ? (
        <EmptyState
          icon={<Wallet size={ICON_SIZES['3xl']} color={tk.text.secondary} />}
          title={t('distribution.empty')}
          colorScheme={colorScheme}
        />
      ) : (
        <ScrollView
          style={styles.container}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {overviewCard ? (
            <View style={styles.overviewCard}>
              <Avatar
                size={'lg'}
                name={overviewCard.nickname || 'U'}
                source={overviewCard.avatar ? { uri: overviewCard.avatar } : undefined}
                backgroundColor={tk.brand.cta}
                textColor={tk.brand.ctaForeground}
              />
              <View style={styles.overviewInfo}>
                <Text style={styles.overviewName}>{overviewCard.nickname}</Text>
                {overviewCard.identity ? (
                  <Text style={styles.overviewIdentity}>{overviewCard.identity}</Text>
                ) : null}
                {overviewCard.companyName ? (
                  <Text style={styles.overviewCompany}>{overviewCard.companyName}</Text>
                ) : null}
              </View>
            </View>
          ) : null}

          {earningsCard ? (
            <View style={styles.earningsTabsCard}>
              {/* 收益维度切换走全仓唯一分段页签 */}
              <SegmentedTabs
                testID="distribution-earnings-tab-switch"
                colorScheme={colorScheme}
                value={earningsCard.activeTab}
                onChange={(id) => earningsCard.onSelectTab(id)}
                items={earningsCard.tabs.map((tab) => ({ id: tab.key, label: tab.label }))}
              />
              <View style={styles.earningsItems}>
                {earningsCard.items.map((item) => {
                  const toneColor =
                    item.tone === 'primary'
                      ? tk.brand.cta
                      : item.tone === 'warning'
                        ? tk.success.deepText
                        : tk.text.primary
                  return (
                    <View key={item.label} style={styles.earningsItem}>
                      {item.valueCents !== undefined ? (
                        <MoneyNumberText
                          value={item.valueCents}
                          format={formatEarningsValue}
                          formatCount={formatEarningsCount}
                          textStyle={styles.earningsItemValue}
                          lineHeight={rnType.heading.lineHeight}
                          baseColor={toneColor}
                          tone="money"
                        />
                      ) : (
                        <Text
                          style={[
                            styles.earningsItemValue,
                            item.tone === 'primary' ? styles.earningsItemPrimary : null,
                            item.tone === 'warning' ? styles.earningsItemWarning : null,
                          ]}
                        >
                          {item.value}
                        </Text>
                      )}
                      <Text style={styles.earningsItemLabel}>{item.label}</Text>
                    </View>
                  )
                })}
              </View>
              {earningsCard.footerItems?.length ? (
                <View style={styles.earningsFooter}>
                  {earningsCard.footerItems.map((item) => (
                    <View key={item.label} style={styles.earningsItem}>
                      {item.valueCents !== undefined ? (
                        <MoneyNumberText
                          value={item.valueCents}
                          format={formatEarningsValue}
                          formatCount={formatEarningsCount}
                          textStyle={styles.earningsFooterValue}
                          lineHeight={rnType.body.lineHeight}
                          baseColor={tk.text.primary}
                          tone="money"
                        />
                      ) : (
                        <Text style={styles.earningsFooterValue}>{item.value}</Text>
                      )}
                      <Text style={styles.earningsItemLabel}>{item.label}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}

          <View style={styles.levelCard}>
            <View style={styles.levelRow}>
              <View>
                <Text style={styles.levelLabel}>{t('distribution.level')}</Text>
                <Text style={styles.levelValue}>{info.level}</Text>
              </View>
              <View style={styles.commissionBox}>
                <Text style={styles.commissionLabel}>{t('distribution.commissionRate')}</Text>
                <Text style={styles.commissionValue}>
                  {info.commissionRate !== undefined
                    ? `${(info.commissionRate * 100).toFixed(1)}%`
                    : '—'}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.earningsCard}>
            <View style={styles.earningsRow}>
              <View style={styles.earningsItem}>
                <MoneyNumberText
                  value={info.totalCommission}
                  format={formatEarningsValue}
                  formatCount={formatEarningsCount}
                  textStyle={styles.earningsValue}
                  lineHeight={rnType.heading.lineHeight}
                  baseColor={tk.text.primary}
                  tone="money"
                />
                <Text style={styles.earningsLabel}>{t('distribution.totalEarnings')}</Text>
              </View>
              <View style={styles.earningsItem}>
                <MoneyNumberText
                  value={info.withdrawnCommission}
                  format={formatEarningsValue}
                  formatCount={formatEarningsCount}
                  textStyle={styles.earningsValue}
                  lineHeight={rnType.heading.lineHeight}
                  baseColor={tk.text.primary}
                  tone="money"
                />
                <Text style={styles.earningsLabel}>{t('distribution.withdrawn')}</Text>
              </View>
              <View style={styles.earningsItem}>
                <MoneyNumberText
                  value={info.pendingCommission}
                  format={formatEarningsValue}
                  formatCount={formatEarningsCount}
                  textStyle={styles.earningsValue}
                  lineHeight={rnType.heading.lineHeight}
                  baseColor={tk.success.deepText}
                  tone="money"
                />
                <Text style={styles.earningsLabel}>{t('distribution.pending')}</Text>
              </View>
            </View>
            <Button
              variant="default"
              size="touch"
              style={styles.withdrawBtn}
              onPress={onWithdraw}
              disabled={!canWithdrawNow}
            >
              <Text style={styles.withdrawBtnText}>
                {withdrawing ? t('common.loading') : t('distribution.withdrawBtn')}
              </Text>
            </Button>
            <Text style={styles.withdrawHint}>
              {t('distribution.withdrawMin', { amount: formatPrice(info.withdrawMin ?? 0) })}
            </Text>
          </View>

          {/* 分佣比例(真值来自 GET /distribution/commission-rates;无值如实给空态,不补默认档位) */}
          <View style={styles.ratesCard}>
            <Text style={styles.ratesTitle}>{t('earnCommission.rateTitle')}</Text>
            {rates.length === 0 ? (
              <EmptyState
                bare
                title={t('earnCommission.rateEmpty')}
                colorScheme={colorScheme}
                barePadding="sm"
              />
            ) : (
              rates.map((row) => (
                <View key={row.level} style={styles.rateRow}>
                  <Text style={styles.rateLevel} numberOfLines={1}>
                    {row.level}
                  </Text>
                  <Text style={styles.rateValue}>{row.rate}</Text>
                </View>
              ))
            )}
          </View>

          <Text style={styles.sectionTitle}>{t('distribution.products')}</Text>
          <View style={styles.productsList}>
            {(info.products ?? []).length === 0 ? (
              <EmptyState
                icon={<Package size={ICON_SIZES['3xl']} color={tk.text.secondary} />}
                title={t('distribution.empty')}
                colorScheme={colorScheme}
              />
            ) : (
              (info.products ?? []).map((item) => (
                <View key={item.id} style={styles.productCard}>
                  <Text style={styles.productTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <View style={styles.productMeta}>
                    <Text style={styles.productPrice}>¥{item.salePrice}</Text>
                    <Text style={styles.productCommission}>
                      {t('distribution.commission')}: ¥{item.commission}
                    </Text>
                    <Text style={styles.productSales}>
                      {t('distribution.sales', { count: item.sales })}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>

          <ErrorToast message={error} />
        </ScrollView>
      )}

      {serviceFloat ? (
        <Button
          variant="default"
          size="regular"
          style={styles.serviceFloat}
          onPress={serviceFloat.onPress}
          accessibilityLabel={serviceFloat.label}
        >
          <Wallet size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
          <View style={styles.serviceFloatInfo}>
            <Text style={styles.serviceFloatLabel}>{serviceFloat.label}</Text>
            <MoneyNumberText
              value={serviceFloat.amount}
              format={formatEarningsValue}
              formatCount={formatEarningsCount}
              textStyle={styles.serviceFloatAmount}
              lineHeight={rnType.body.lineHeight}
              baseColor={tk.brand.ctaForeground}
              tone="money"
            />
          </View>
        </Button>
      ) : null}

      {qrSheet?.visible ? (
        <Dialog
          visible
          onClose={qrSheet.onClose}
          title={qrSheet.title}
          maxWidth={340}
          padding={12}
          className="border-0"
          headerAction={
            <CloseButton onPress={qrSheet.onClose} accessibilityLabel={qrSheet.title} />
          }
        >
          <View style={styles.qrBody}>
            <View style={styles.qrCodeBox}>
              {qrSheet.qrNode ? (
                qrSheet.qrNode
              ) : qrSheet.imageUrl ? (
                <AppImage
                  source={{ uri: qrSheet.imageUrl }}
                  style={styles.qrImage}
                  resizeMode="contain"
                />
              ) : (
                <>
                  <Text style={styles.qrPlaceholder}>{qrSheet.emptyText ?? ''}</Text>
                  <InlineAiAsk prompt={t('distribution.qrPrompt')} colorScheme={colorScheme} />
                </>
              )}
            </View>

            {qrSheet.linkText && qrSheet.onCopy ? (
              <Button
                variant="tertiary"
                size="regular"
                style={styles.qrLinkBtn}
                onPress={qrSheet.onCopy}
                accessibilityLabel={qrSheet.linkText}
              >
                <Text style={styles.qrLinkText} numberOfLines={1}>
                  {qrSheet.linkText}
                </Text>
              </Button>
            ) : null}

            {qrSheet.tips?.length
              ? qrSheet.tips.map((tip) => (
                  <Text key={tip} style={styles.qrTip}>
                    {tip}
                  </Text>
                ))
              : null}

            {qrSheet.copyright ? <Text style={styles.qrCopyright}>{qrSheet.copyright}</Text> : null}

            <View style={styles.qrActions}>
              {qrSheet.shareAction ??
                (qrSheet.shareLabel && qrSheet.onShare ? (
                  <ShareButton
                    label={qrSheet.shareLabel}
                    hideIcon
                    variant="default"
                    size="touch"
                    style={styles.qrActionBtn}
                    textStyle={styles.qrActionText}
                    onPress={qrSheet.onShare}
                    accessibilityLabel={qrSheet.shareLabel}
                  />
                ) : null)}
              {qrSheet.copyLabel && qrSheet.onCopy ? (
                <Button
                  variant="secondary"
                  size="touch"
                  style={styles.qrActionBtn}
                  onPress={qrSheet.onCopy}
                  accessibilityLabel={qrSheet.copyLabel}
                >
                  <Text style={styles.qrActionGhostText}>{qrSheet.copyLabel}</Text>
                </Button>
              ) : null}
              <Button
                variant="default"
                size="touch"
                style={[styles.qrActionBtn, qrSheet.saving ? styles.qrActionDisabled : null]}
                onPress={qrSheet.onSave}
                disabled={qrSheet.saving}
                accessibilityLabel={qrSheet.saveLabel}
              >
                <Text style={styles.qrActionText}>
                  {qrSheet.saving ? (qrSheet.savingLabel ?? qrSheet.saveLabel) : qrSheet.saveLabel}
                </Text>
              </Button>
            </View>
          </View>
        </Dialog>
      ) : null}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: tk.surface.bg },
    container: { flex: 1, backgroundColor: tk.surface.bg },
    functionGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
      paddingTop: rnSpacing.sm,
    },
    functionBlock: {
      ...cardSurface(tk),
      flexBasis: '48%',
      flexGrow: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing.md,
      paddingHorizontal: rnSpacing.md,
    },
    functionBlockIcon: { width: rnSpacing['2xs'] * 18, height: rnSpacing['2xs'] * 18, alignItems: 'center', justifyContent: 'center' },
    functionBlockIconImg: { width: rnSpacing['2xs'] * 14, height: rnSpacing['2xs'] * 14},
    functionBlockText: { flex: 1, gap: rnSpacing['2xs'] },
    functionBlockLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    functionBlockDesc: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    // 弹层容器交给共享 Dialog;本层只留内容间距与卡片内网格
    qrBody: { gap: rnSpacing.sm },
    qrCodeBox: { alignItems: 'center', justifyContent: 'center', minHeight: rnSpacing['2xs'] * 90},
    qrImage: {
      width: rnSpacing['2xs'] * 90,
      height: rnSpacing['2xs'] * 90,
      padding: rnSpacing.xs,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: QR_SURFACE_COLOR,
    },
    qrPlaceholder: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    qrLinkBtn: {
      paddingHorizontal: rnSpacing.md,
    },
    qrLinkText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    qrTip: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
      textAlign: 'center',
    },
    qrCopyright: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.medium,
      textAlign: 'center',
    },
    qrActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.sm,
    },
    qrActionBtn: {
      flexGrow: 1,
      paddingHorizontal: rnSpacing.md,
    },
    qrActionDisabled: { opacity: BUTTON_DISABLED_OPACITY },
    qrActionText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    qrActionGhostText: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    overviewCard: {
      marginTop: rnSpacing.sm,
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.card,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    overviewInfo: { flex: 1, gap: rnSpacing['2xs'] },
    overviewName: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    overviewIdentity: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    overviewCompany: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    earningsTabsCard: {
      marginTop: rnSpacing.sm,
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
    },
    earningsItems: { flexDirection: 'row', marginTop: rnSpacing.md },
    earningsItemValue: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    earningsItemPrimary: { color: tk.brand.cta },
    earningsItemWarning: { color: tk.success.deepText },
    earningsItemLabel: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    earningsFooter: {
      flexDirection: 'row',
      marginTop: rnSpacing.md,
      paddingTop: rnSpacing.sm,
    },
    earningsFooterValue: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    serviceFloat: {
      position: 'absolute',
      right: rnSpacing['md-loose'],
      bottom: rnSpacing['2xl'],
      gap: rnSpacing.sm,
      ...ELEVATION_STEPS.lg,
    },
    serviceFloatInfo: { gap: rnSpacing['2xs'] },
    serviceFloatLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.brand.ctaForeground,
    },
    serviceFloatAmount: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.ctaForeground,
    },
    title: {
      fontSize: rnType.display.size,
      lineHeight: rnType.display.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    subtitle: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    levelCard: {
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.success.light,
    },
    levelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    levelLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.success.deepText,
    },
    levelValue: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
    commissionBox: { alignItems: 'flex-end' },
    commissionLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.success.deepText,
    },
    commissionValue: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
    earningsCard: {
      marginTop: rnSpacing.md,
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.card,
    },
    earningsRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
    earningsItem: { alignItems: 'center', flex: 1, minWidth: rnSpacing['2xs'] * 44},
    earningsValue: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    pendingValue: { color: tk.success.deepText },
    earningsLabel: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    withdrawBtn: {
      marginTop: rnSpacing['md-loose'],
    },
    withdrawBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    withdrawHint: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      color: tk.text.medium,
      textAlign: 'center',
    },
    ratesCard: {
      marginTop: rnSpacing.md,
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: 'transparent',
    },
    ratesTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    rateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: rnSpacing.sm,
      gap: rnSpacing.sm,
    },
    rateLevel: {
      flex: 1,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    rateValue: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
    ratesEmpty: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    sectionTitle: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingTop: rnSpacing.lg,
      paddingBottom: rnSpacing.sm,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    productsList: { marginBottom: rnSpacing['2xl'] },
    productCard: {
      ...cardSurface(tk),
      padding: rnSpacing['md-loose'],
      marginBottom: rnSpacingFor.cardGap,
    },
    productTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    productMeta: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: rnSpacing.sm,
      gap: rnSpacing.sm,
      flexWrap: 'wrap',
    },
    productPrice: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.success.deepText,
    },
    productCommission: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    productSales: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
