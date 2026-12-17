// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type {
  PromoteStatus,
  PromoteInfo,
  PromoteInviteRecord,
  PromoteScreenProps,
} from '../../types'

import { STROKE_WIDTH, FONT_WEIGHTS, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { Button, Tappable, Refreshable } from '@ihui/ui-native'
export type { PromoteStatus, PromoteInfo, PromoteInviteRecord, PromoteScreenProps }

const STATUS_KEYS: Record<PromoteStatus, string> = {
  active: 'promote.status_active',
  inactive: 'promote.status_inactive',
}

/**
 * 推广共享屏 — props 注入式跨端组件
 *
 * 平台无关:渲染 header + 统计卡片 + 推广链接 + 规则 + 邀请记录。
 * 平台特定(导航 / API 调用 / 复制剪贴板)由 wrapper 通过 props 注入。
 */
export function PromoteScreen({
  t,
  info,
  records,
  loading,
  refreshing,
  error,
  copied,
  onRefresh,
  onCopy,
  onShare,
  onBack,
  onRetry,
  colorScheme = 'light',
}: PromoteScreenProps & { onRetry?: () => void }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />
      </View>
    )
  }

  if (error && !info) {
    return (
      <View style={styles.container}>
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('promote.retry')}
          colorScheme={colorScheme}
        />
      </View>
    )
  }

  return (
    <PageShell
      header={
        <PageShell.Header>
          <BackChevron
            onPress={onBack}
            label={t('common.back')}
            colorScheme={colorScheme}
            style={styles.backBtn}
          />
          <Text style={styles.title}>{t('promote.title')}</Text>
          <Text style={styles.subtitle}>{t('promote.subtitle')}</Text>
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('promote.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="promote-hero"
      />
      <ScrollView
        style={styles.container}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {info ? (
          <>
            <View style={styles.statsCard}>
              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{info.inviteCount}</Text>
                  <Text style={styles.statLabel}>{t('promote.inviteCount')}</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>{info.activeCount}</Text>
                  <Text style={styles.statLabel}>{t('promote.activeCount')}</Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={styles.statValue}>¥{info.totalEarnings}</Text>
                  <Text style={styles.statLabel}>{t('promote.totalEarnings')}</Text>
                </View>
              </View>
            </View>

            <View style={styles.linkCard}>
              <Text style={styles.linkLabel}>{t('promote.referralLink')}</Text>
              <Text style={styles.linkText} numberOfLines={1}>
                {info.referralLink}
              </Text>
              <View style={styles.linkActions}>
                <Button variant="default" style={styles.linkBtn} onPress={onCopy}>
                  <Text style={styles.copyBtnText}>
                    {copied ? t('promote.copySuccess') : t('promote.copyLink')}
                  </Text>
                </Button>
                <Tappable
                  accessibilityRole="button"
                  style={[styles.linkBtn, styles.shareBtn]}
                  onPress={onShare}
                >
                  <Text style={styles.linkBtnText}>{t('promote.shareBtn')}</Text>
                </Tappable>
              </View>
              <Text style={styles.codeText}>
                {t('promote.referralCode')}: {info.referralCode}
              </Text>
            </View>

            <Text style={styles.sectionTitle}>{t('promote.rules')}</Text>
            <View style={styles.rulesCard}>
              {info.rules.length === 0 ? (
                <Text style={styles.emptyText}>{t('promote.empty')}</Text>
              ) : (
                info.rules.map((rule, idx) => (
                  <Text key={idx} style={styles.ruleText}>
                    • {rule}
                  </Text>
                ))
              )}
            </View>

            <Text style={styles.sectionTitle}>{t('promote.inviteRecords')}</Text>
            <View style={styles.recordsList}>
              {records.length === 0 ? (
                <EmptyState title={t('promote.empty')} colorScheme={colorScheme} />
              ) : (
                records.map((item) => (
                  <View key={item.id} style={styles.recordCard}>
                    <View style={styles.recordInfo}>
                      <Text style={styles.recordName} numberOfLines={1}>
                        {item.nickname}
                      </Text>
                      <Text style={styles.recordDate}>{item.joinDate}</Text>
                    </View>
                    <View style={styles.recordRight}>
                      <Text style={styles.recordContribution}>+¥{item.contribution}</Text>
                      <View
                        style={[
                          styles.recordStatus,
                          item.status === 'active' && styles.statusActive,
                        ]}
                      >
                        <Text style={styles.recordStatusText}>{t(STATUS_KEYS[item.status])}</Text>
                      </View>
                    </View>
                  </View>
                ))
              )}
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}
          </>
        ) : null}
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    emptyText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
      marginTop: rnSpacing.sm,
    },
    errorText: {
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
      textAlign: 'center',
      marginTop: rnSpacing.sm,
    },
    backBtn: { marginBottom: rnSpacing.sm },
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
    statsCard: {
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.success.light,
    },
    statsRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
    statItem: { alignItems: 'center', flex: 1, minWidth: 80 },
    statValue: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
    statLabel: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.success.deepText,
    },
    linkCard: {
      marginTop: rnSpacing.md,
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: 'transparent',
    },
    linkLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
    },
    linkText: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.success.deepText,
    },
    linkActions: { flexDirection: 'row', gap: rnSpacing.sm, marginTop: rnSpacing['sm-loose'] },
    linkBtn: {
      flex: 1,
      paddingVertical: rnSpacing.sm,
      alignItems: 'center',
    },
    shareBtn: { backgroundColor: tk.surface.card },
    // 分享钮底是 surface.card(亮白/暗深),与 linkBtn 同用一档文字时原先取 surface.light —— 亮色主题下
    // 白字压白卡 1.00、暗色主题下 1.21。改用随主题翻面的主文字档后两端各自达标。
    linkBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    copyBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.brand.ctaForeground,
    },
    codeText: {
      marginTop: rnSpacing['sm-loose'],
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    sectionTitle: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingTop: rnSpacing.lg,
      paddingBottom: rnSpacing.sm,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    rulesCard: {
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: 'transparent',
    },
    ruleText: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      marginVertical: rnSpacing.sm,
      lineHeight: rnType.bodySm.lineHeight,
    },
    recordsList: { marginBottom: rnSpacing['2xl'] },
    recordCard: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: 'transparent',
      marginBottom: rnSpacing.sm,
    },
    recordInfo: { flex: 1, marginRight: rnSpacing.sm },
    recordName: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    recordDate: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    recordRight: { alignItems: 'flex-end' },
    recordContribution: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.success.deepText,
    },
    recordStatus: {
      marginTop: rnSpacing.sm,
      paddingHorizontal: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tk.surface.card,
    },
    statusActive: { backgroundColor: tk.success.light },
    recordStatusText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
