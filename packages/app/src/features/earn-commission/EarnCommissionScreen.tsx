// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { cardSurface, Button, buttonForeground } from '@ihui/ui-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { EarnCommissionScreenProps } from '../../types'

import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { InlineAiAsk } from '../../components/InlineAiAsk'
import { PageShell } from '../../components/PageShell'
import {
  moneyNumberFormatMoney,
  moneyNumberFormatMoneyCount,
} from '@ihui/shared/ui'
import { MoneyNumberText } from '../../components/MoneyNumberText'

/** 分佣计划/Props 类型 re-export(单一来源 @ihui/types) */

/** 规则文案键:与端内 pages/distribution/plan/index 同一套键(rule1..rule4),值逐字一致 */
const RULE_KEYS = [
  'distribution.plan.rule1',
  'distribution.plan.rule2',
  'distribution.plan.rule3',
  'distribution.plan.rule4',
] as const

/**
 * 分佣计划共享屏 — 平台无关 UI 组件
 *
 * 平台无关:负责渲染 header(返回 + 标题) + 统计卡片 + 规则说明 + 分佣比例表 + 底部按钮。
 * 平台特定(API 调用/导航)由 wrapper 通过 props 注入;分佣比例由 `rates` 注入真值
 * (GET /distribution/commission-rates),缺省/空数组如实渲染空态,不再硬编 VIP/SVIP 档位。
 */
export function EarnCommissionScreen({
  t,
  onBack,
  overview,
  onOpenVip,
  rates = [],
  inviteCode = '',
  inviteUrl = '',
  onCopyInvite,
  loading = false,
  error = null,
  onRetry,
  colorScheme = 'light',
}: EarnCommissionScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [copied, setCopied] = useState(false)

  const totalEarnings = overview?.totalCommission ?? 0
  const invitedCount = overview?.invitedCount ?? 0
  const pendingSettlement = overview?.pendingCommission ?? 0

  const handleCopy = (): void => {
    if (!inviteUrl || !onCopyInvite) return
    onCopyInvite(inviteUrl)
    setCopied(true)
  }

  return (
    <PageShell
      style={styles.root}
      title={t('earnCommission.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      {loading && !overview ? (
        <ScreenSkeleton variant="card" count={1} colorScheme={colorScheme} />
      ) : error && !overview ? (
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      ) : (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <View style={styles.introCard}>
            <Text style={styles.introTitle}>
              {t('earnCommission.introTitle')}
            </Text>
            <Text style={styles.introDesc}>
              {t('earnCommission.introDesc')}
            </Text>
            <View style={styles.statsArea}>
              <View style={styles.statsItem}>
                <MoneyNumberText
                  value={totalEarnings}
                  format={moneyNumberFormatMoney}
                  formatCount={(value) => moneyNumberFormatMoneyCount(value)}
                  textStyle={styles.statsValue}
                  lineHeight={rnType.heading.lineHeight}
                  baseColor={tk.brand.DEFAULT}
                  tone="money"
                />
                <Text style={styles.statsLabel}>
                  {t('earnCommission.totalEarnings')}
                </Text>
              </View>
              <View style={styles.statsItem}>
                <Text style={styles.statsValue}>{String(invitedCount)}</Text>
                <Text style={styles.statsLabel}>
                  {t('earnCommission.invitedCount')}
                </Text>
              </View>
              <View style={styles.statsItem}>
                <MoneyNumberText
                  value={pendingSettlement}
                  format={moneyNumberFormatMoney}
                  formatCount={(value) => moneyNumberFormatMoneyCount(value)}
                  textStyle={styles.statsValue}
                  lineHeight={rnType.heading.lineHeight}
                  baseColor={tk.brand.DEFAULT}
                  tone="money"
                />
                <Text style={styles.statsLabel}>
                  {t('earnCommission.pendingSettlement')}
                </Text>
              </View>
            </View>
          </View>
          {inviteCode ? (
            <View style={styles.inviteCard}>
              <View style={styles.inviteHead}>
                <Text style={styles.inviteTitle}>
                  {t('earnCommission.inviteTitle')}
                </Text>
                <Text style={styles.inviteCode}>
                  {t('earnCommission.inviteCode')}: {inviteCode}
                </Text>
              </View>
              <View style={styles.inviteRow}>
                <Text style={styles.inviteUrl} numberOfLines={1}>
                  {inviteUrl || t('earnCommission.inviteLinkPlaceholder')}
                </Text>
                {onCopyInvite ? (
                  <Button
                    variant="default"
                    accessibilityLabel={t('earnCommission.copy')}
                    onPress={handleCopy}
                    disabled={!inviteUrl}
                  >
                    <Text style={styles.copyBtnText}>
                      {copied ? t('earnCommission.copied') : t('earnCommission.copy')}
                    </Text>
                  </Button>
                ) : null}
              </View>
            </View>
          ) : null}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>{t('earnCommission.rules')}</Text>
            {RULE_KEYS.map((key, index) => (
              <View key={key} style={styles.ruleItem}>
                <View style={styles.ruleNum}>
                  <Text style={styles.ruleNumText}>{String(index + 1)}</Text>
                </View>
                <Text style={styles.ruleText}>{t(key)}</Text>
              </View>
            ))}
          </View>
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>{t('earnCommission.rateTitle')}</Text>
            {rates.length === 0 ? (
              <>
                <Text style={styles.rateEmpty}>
                  {t('earnCommission.rateEmpty')}
                </Text>
                <InlineAiAsk
                  prompt={t('earnCommission.aiAskPrompt')}
                  colorScheme={colorScheme}
                />
              </>
            ) : (
              rates.map((row) => (
                <View key={row.level} style={styles.rateRow}>
                  <Text style={styles.rateLevel} numberOfLines={1}>
                    {row.level}
                  </Text>
                  <Text style={styles.rateValue}>{row.rate}</Text>
                  {row.desc ? <Text style={styles.rateDesc}>{row.desc}</Text> : null}
                </View>
              ))
            )}
          </View>
          <Button
            onPress={onOpenVip}
            accessibilityLabel={t('earnCommission.openVip')}
            style={styles.bottomBtnBox}
          >
            {t('earnCommission.openVip')}
          </Button>
        </ScrollView>
      )}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: tk.surface.bg },
    scroll: { flex: 1 },
    scrollContent: {
      paddingTop: rnSpacingFor.pagePadTop,
      gap: rnSpacingFor.cardGap,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    introCard: {
      ...cardSurface(tk),
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.md,
      alignItems: 'center',
    },
    introTitle: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      textAlign: 'center',
    },
    introDesc: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
      textAlign: 'center',
    },
    statsArea: {
      flexDirection: 'row',
      justifyContent: 'space-around',
      width: '100%',
      marginTop: rnSpacing.sm,
    },
    statsItem: { alignItems: 'center', gap: rnSpacing['xs-loose'] },
    statsValue: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.DEFAULT,
    },
    statsLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    inviteCard: {
      ...cardSurface(tk),
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.md,
    },
    inviteHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    inviteTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    inviteCode: {
      fontSize: rnType.label.size,
      color: tk.brand.DEFAULT,
      backgroundColor: tk.surface.muted,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      overflow: 'hidden',
    },
    inviteRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    inviteUrl: {
      flex: 1,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
      backgroundColor: tk.surface.inputBg,
      borderWidth: STROKE_WIDTH.hairline,
      borderColor: tk.line.divider,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
    },
    copyBtnText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    sectionCard: {
      ...cardSurface(tk),
      padding: rnSpacing['md-loose'],
      gap: rnSpacing.md,
    },
    sectionTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      textAlign: 'center',
    },
    ruleItem: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.md },
    ruleNum: {
      width: rnSpacing['2xs'] * 11,
      height: rnSpacing['2xs'] * 11,
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ruleNumText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    ruleText: {
      flex: 1,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    rateRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      borderRadius: rnRadiusFor.panel,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['sm-loose'],
    },
    rateLevel: {
      flex: 1,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    rateValue: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.DEFAULT,
      minWidth: rnSpacing['2xs'] * 22,
    },
    rateDesc: {
      flex: 2,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    rateEmpty: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      textAlign: 'center',
      paddingVertical: rnSpacing.sm,
    },
    bottomBtnBox: { marginTop: rnSpacing.sm },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠