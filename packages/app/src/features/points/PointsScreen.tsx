// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Award, Coins, Gift, ListChecks, Stamp } from 'lucide-react-native'
import { ICON_SIZES, FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'

import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { BrandHero } from '../../components/BrandHero'
import { PageShell } from '../../components/PageShell'
import { SectionHeader } from '../../components/SectionHeader'

import { cardSurface, Button, buttonForeground, Loading, ProgressBar } from '@ihui/ui-native'
import { formatZhihui } from '@ihui/shared/utils/format'
import { dailyCreditCountdown } from '@ihui/shared/utils/daily-credit-expiry'
import { CheckInCycleStrip } from '../check-in/CheckInCycleStrip'
/**
 * PointsScreen — 跨端共享「积分中心屏」(门 39 六屏共享化第二批)。
 *
 * 为什么进共享层:守门 39(`scripts/check-rn-app-migration.mjs`)的屏级共享维要求
 * RN 侧有 `@ihui/rn-app` import 的同时 `packages/app` 里有同名共享屏 —— 本文件是
 * `apps/mobile-rn/src/screens/PointsScreen.tsx` 的 UI 下沉(照
 * `features/usage/UsageScreen.tsx` / `features/payment/PaymentScreen.tsx` 的 props 注入式,
 * wrapper 只留 API 调用、导航、i18n 与主题注入)。**不准**靠"补一条 import"或塞白名单消红。
 *
 * 平台无关边界:
 *  - 导航:只收 `onBack` / `onOpenMall` / `onOpenTasks` / `onOpenRules`,不 import 任何 router;
 *  - 数据:总览四元(`account` / `level` / `today`)与流水(`txs`)由平台按 apps/api
 *    `gamification.ts` 契约取回后注入,时间先由平台格式化成 `createdAtText`;
 *  - 收入/支出方向(`income`)由平台按后端 `type !== 'spend'` 判定后注入 —— 该判据与
 *    后端契约同处,共享层不理解 `type` 取值;
 *  - 签到结果的 `appAlert` 弹层属平台能力,共享层只发 `onSignIn`。
 */

/** GET /api/points ⇒ points 载荷 */
export interface PointsAccountInfo {
  points: number
  totalEarned: number
  totalSpent: number
  level: number
  experience: number
  /** 今日赠送剩余（旧接口兼容：可能没有这个字段） */
  dailyPoints?: number
  /** 今日赠送状态（granted/remaining/date/expiresAt）；后端下发，前端不硬编码 100 */
  dailyCredit?: { granted: number; remaining: number; date: string; expiresAt?: string }
}

/** 经验等级档位(GET /api/levels/current 的 current / next) */
export interface PointsLevelTier {
  level: number
  name: string
  minExperience: number
}

/** GET /api/levels/current 载荷 */
export interface PointsLevelInfo {
  current: PointsLevelTier | null
  next: PointsLevelTier | null
  experience: number
  progress: number
}

/** GET /api/zhihui-value/checkin/today 载荷中本屏渲染用到的字段(week 属签到历史屏射程) */
export interface PointsSignInToday {
  signedIn: boolean
  consecutiveDays: number
  todayReward: number
  /** 7 天奖励周期：当前第几天（1–7），旧接口可缺省 */
  cycleDay?: number
  /** 7 天奖励周期长度（后端下发，默认 7） */
  cycleLength?: number
  /** 7 天循环各档奖励（整数智汇值，与 Web 签到页同源） */
  cycleRewards?: number[]
}

/** 签到历史行(平台注入;signInDate 为 YYYY-MM-DD,rewardPoints 是整数,不得除以 100) */
export interface PointsSignInHistoryItem {
  signInDate: string
  rewardPoints: number
  consecutiveDays: number
}

/** 签到历史分区状态(undefined 整体不传 ⇒ 不渲染该分区) */
export interface PointsSignInHistoryState {
  items: PointsSignInHistoryItem[]
  total: number
  loading: boolean
  /** 首屏或重试失败(分区内错误 + 重试) */
  failed: boolean
}

/** 流水行(平台注入;时间与收支方向已算好) */
export interface PointsTransactionItem {
  id: string
  /** description 优先、回落 source 的行标题(平台取词) */
  title: string
  /** 平台格式化好的流水时间文本 */
  createdAtText: string
  amount: number
  /** true = 收入(正数绿),false = 支出(负数红) */
  income: boolean
  balanceAfter: number
}

export interface PointsScreenProps {
  t: TFunction
  account: PointsAccountInfo | null
  level: PointsLevelInfo | null
  today: PointsSignInToday | null
  loading: boolean
  /** 总览加载失败(渲染错误态 + 重试钮) */
  failed: boolean
  /** 签到请求进行中 */
  signing: boolean
  txs: PointsTransactionItem[]
  txTotal: number
  txLoading: boolean
  txFailed: boolean
  onRetryOverview: () => void
  onRetryTxs: () => void
  onLoadMoreTxs: () => void
  onSignIn: () => void
  /** 签到历史分区;undefined ⇒ 保持旧行为(不渲染) */
  history?: PointsSignInHistoryState
  onRetryHistory?: () => void
  /** 传 undefined ⇒ 隐藏"加载更多" */
  onLoadMoreHistory?: () => void
  onOpenTasks: () => void
  onOpenRules: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 距下一级还差多少经验(无下一级 ⇒ 0);两端共用同一算法。 */
export function pointsExpToNext(level: PointsLevelInfo | null): number {
  const next = level?.next
  if (!next) return 0
  return Math.max(0, next.minExperience - (level?.experience ?? 0))
}

export function PointsScreen({
  t,
  account,
  level,
  today,
  loading,
  failed,
  signing,
  txs,
  txTotal,
  txLoading,
  txFailed,
  onRetryOverview,
  onRetryTxs,
  onLoadMoreTxs,
  onSignIn,
  history,
  onRetryHistory,
  onLoadMoreHistory,
  onOpenTasks,
  onOpenRules,
  onBack,
  colorScheme = 'light',
}: PointsScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(timer)
  }, [])

  const remaining = pointsExpToNext(level)
  // 当前积分 = 永久余额 + 今日赠送剩余：后者当天可花、次日清零，只显示 points 会像“账上没钱”。
  const availablePoints = account
    ? account.points + (account.dailyCredit?.remaining ?? account.dailyPoints ?? 0)
    : undefined
  const dailyCountdown = account?.dailyCredit?.expiresAt
    ? dailyCreditCountdown(account.dailyCredit.expiresAt, now)
    : null
  const showDailyHint =
    !!account?.dailyCredit &&
    account.dailyCredit.remaining > 0 &&
    (!dailyCountdown || !dailyCountdown.expired)
  const stats = [
    {
      key: 'earned',
      label: t('points.totalEarned'),
      value: account ? formatZhihui(account.totalEarned) : undefined,
    },
    {
      key: 'spent',
      label: t('points.totalSpent'),
      value: account ? formatZhihui(account.totalSpent) : undefined,
    },
    {
      key: 'level',
      label: t('points.levelLabel'),
      value: account ? `Lv.${account.level}` : undefined,
    },
  ]
  const levelProgress = Math.min(100, Math.max(0, Math.round((level?.progress ?? 0) * 100)))
  const masterGold = tk.vip.goldText
  const cycleRewards = today?.cycleRewards ?? []

  return (
    <PageShell
      style={styles.container}
      title={t('points.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView contentContainerStyle={styles.body}>
        {loading ? (
          <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />
        ) : failed ? (
          <ErrorState
            message={t('points.loadFailed')}
            onRetry={onRetryOverview}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
          />
        ) : (
          <>
            {/* 2026-12-17 品牌化:可用积分收进共享 BrandHero(暖金纸感/墨色,亮暗同源),
                累计获得/累计消费/等级退居次级指标条,等级卡补进度条让成长反馈一眼可见。 */}
            <BrandHero
              eyebrow="IHUI POINTS"
              title={t('points.title')}
              subtitle={t('points.subtitle')}
              metric={{
                value: availablePoints !== undefined ? formatZhihui(availablePoints) : '—',
                label: t('points.current'),
              }}
              icon={<Coins size={ICON_SIZES['2xl']} color={masterGold} />}
              colorScheme={colorScheme}
              testID="points-hero"
            />

            {showDailyHint && account?.dailyCredit ? (
              <Text style={styles.cardMuted} testID="points-daily-credit-hint">
                {t('points.dailyCreditHint', {
                  remaining: formatZhihui(account.dailyCredit.remaining),
                  granted: formatZhihui(account.dailyCredit.granted),
                  hours: dailyCountdown?.hours ?? 0,
                  minutes: dailyCountdown?.minutes ?? 0,
                })}
              </Text>
            ) : null}

            <View style={styles.statGrid}>
              {stats.map((s) => (
                <View key={s.key} style={styles.statCard}>
                  <Text style={styles.statLabel}>{s.label}</Text>
                  <Text style={styles.statValue}>{s.value ?? '—'}</Text>
                </View>
              ))}
            </View>

            <View style={styles.card}>
              <View style={styles.cardHead}>
                <Award size={ICON_SIZES.md} color={tk.text.secondary} />
                <Text style={styles.cardTitle}>
                  {level?.current?.name ?? t('points.levelLabel')}
                </Text>
                <Text style={styles.cardMuted}>
                  {level?.next
                    ? t('points.nextLevel', { name: level.next.name, points: remaining })
                    : t('points.maxLevel')}
                </Text>
              </View>
              <View style={styles.progressHead}>
                <Text style={styles.cardMuted}>
                  {t('points.experience')}: {level?.experience ?? account?.experience ?? 0}
                </Text>
                <Text style={styles.progressValue}>{levelProgress}%</Text>
              </View>
              <ProgressBar
                value={levelProgress}
                fillColor={tk.brandAccent.deep}
                accessibilityLabel={t('points.levelLabel')}
                testID="points-level-progress"
              />
            </View>

            <View style={styles.card}>
              <View style={styles.cardHead}>
                <Stamp size={ICON_SIZES.md} color={tk.text.secondary} />
                <Text style={styles.cardTitle}>{t('points.signIn.title')}</Text>
                <Text style={styles.cardMuted}>
                  {today?.signedIn ? t('points.signIn.signedIn') : t('points.signIn.notSignedIn')}
                </Text>
              </View>
              <Text style={styles.cardMuted}>
                {t('points.signIn.consecutiveDays', { days: today?.consecutiveDays ?? 0 })} ·{' '}
                {t('points.signIn.todayReward')}: {formatZhihui(today?.todayReward ?? 0)}
              </Text>
              <CheckInCycleStrip
                rewards={cycleRewards}
                currentDay={today?.cycleDay ?? 1}
                signedIn={!!today?.signedIn}
                colorScheme={colorScheme}
                testID="points-signin-cycle"
              />
              <Button
                variant="default"
                style={[(signing || today?.signedIn) && styles.buttonDisabled]}
                onPress={onSignIn}
                disabled={signing || !!today?.signedIn}
                accessibilityLabel={t('points.signIn.signInBtn')}
              >
                <Text style={styles.buttonText}>
                  {today?.signedIn
                    ? t('points.signIn.signedIn')
                    : signing
                      ? t('points.signIn.signing')
                      : t('points.signIn.signInBtn')}
                </Text>
              </Button>
            </View>

            {history ? (
              <View style={styles.card}>
                <SectionHeader
                  accent
                  title={t('points.signIn.history')}
                  colorScheme={colorScheme}
                />
                {history.loading ? (
                  <Loading size={ICON_SIZES.xl} style={styles.txState} color={tk.text.secondary} />
                ) : history.failed ? (
                  <ErrorState
                    dense
                    message={t('points.signIn.historyLoadFailed')}
                    onRetry={onRetryHistory}
                    retryLabel={t('common.retry')}
                    colorScheme={colorScheme}
                  />
                ) : history.items.length === 0 ? (
                  <Text style={styles.cardMuted}>{t('points.signIn.empty')}</Text>
                ) : (
                  history.items.map((row) => (
                    <View key={row.signInDate} style={styles.txRow}>
                      <View style={styles.txMain}>
                        <Text style={styles.txSource}>{row.signInDate}</Text>
                      </View>
                      <View style={styles.txRight}>
                        <Text style={[styles.txAmount, styles.txIn]}>
                          +{formatZhihui(Math.abs(row.rewardPoints))}
                        </Text>
                        <Text style={styles.cardMuted}>
                          {t('points.signIn.historyConsecutive', { days: row.consecutiveDays })}
                        </Text>
                      </View>
                    </View>
                  ))
                )}
                {!history.loading &&
                !history.failed &&
                history.items.length < history.total &&
                onLoadMoreHistory ? (
                  <Button
                    variant="outline"
                    size="md"
                    onPress={onLoadMoreHistory}
                    accessibilityLabel={t('points.loadMore')}
                  >
                    <Text style={styles.moreText}>
                      {t('points.loadMore')} ({history.items.length}/{history.total})
                    </Text>
                  </Button>
                ) : null}
              </View>
            ) : null}

            <View style={styles.entryRow}>
              <Button
                variant="secondary"
                size="md"
                style={styles.entryBtn}
                onPress={onOpenTasks}
                accessibilityLabel={t('points.tasks.title')}
              >
                <ListChecks size={ICON_SIZES.md} color={tk.text.primary} />
                <Text style={styles.entryText}>{t('points.tasks.title')}</Text>
              </Button>
              <Button
                variant="secondary"
                size="md"
                style={styles.entryBtn}
                onPress={onOpenRules}
                accessibilityLabel={t('points.ruleLink')}
              >
                <Gift size={ICON_SIZES.md} color={tk.text.primary} />
                <Text style={styles.entryText}>{t('points.ruleLink')}</Text>
              </Button>
            </View>

            <View style={styles.card}>
              <SectionHeader accent title={t('points.txTitle')} colorScheme={colorScheme} />
              {txLoading ? (
                <Loading size={ICON_SIZES.xl} style={styles.txState} color={tk.text.secondary} />
              ) : txFailed ? (
                <ErrorState
                  dense
                  message={t('points.loadFailed')}
                  onRetry={onRetryTxs}
                  retryLabel={t('common.retry')}
                  colorScheme={colorScheme}
                />
              ) : txs.length === 0 ? (
                <Text style={styles.cardMuted}>{t('points.empty')}</Text>
              ) : (
                txs.map((tx) => (
                  <View key={tx.id} style={styles.txRow}>
                    <View style={styles.txMain}>
                      <Text style={styles.txSource} numberOfLines={1}>
                        {tx.title}
                      </Text>
                      <Text style={styles.cardMuted}>{tx.createdAtText}</Text>
                    </View>
                    <View style={styles.txRight}>
                      <Text style={[styles.txAmount, tx.income ? styles.txIn : styles.txOut]}>
                        {tx.income ? '+' : '-'}
                        {formatZhihui(Math.abs(tx.amount))}
                      </Text>
                      <Text style={styles.cardMuted}>
                        {t('points.balance')}: {formatZhihui(tx.balanceAfter)}
                      </Text>
                    </View>
                  </View>
                ))
              )}
              {!txLoading && txs.length < txTotal ? (
                <Button
                  variant="outline"
                  size="md"
                  onPress={onLoadMoreTxs}
                  accessibilityLabel={t('points.loadMore')}
                >
                  <Text style={styles.moreText}>
                    {t('points.loadMore')} ({txs.length}/{txTotal})
                  </Text>
                </Button>
              ) : null}
            </View>
          </>
        )}
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      gap: rnSpacing['sm-loose'],
      paddingBottom: rnSpacingFor.pageBottom,
    },
    // 2026-11-25(C9):statGrid 卡片间距统一 cardGap 12(rnSpacing.md),原 8 与其它统计栅格不同档
    statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.md },
    statCard: {
      ...cardSurface(tk),
      minWidth: 96,
      width: '30%',
      flexGrow: 1,
      padding: rnSpacing.md,
      gap: rnSpacing['2xs'],
    },
    statLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    statValue: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacing.lg,
      gap: rnSpacing.sm,
    },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    progressHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
    },
    progressValue: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      fontVariant: ['tabular-nums'],
      color: tk.text.secondary,
    },
    cardTitle: {
      flex: 1,
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardMuted: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    buttonDisabled: { opacity: 0.5 },
    buttonText: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    entryRow: { flexDirection: 'row', gap: rnSpacing.sm },
    entryBtn: {
      flex: 1,
      gap: rnSpacing.xs,
    },
    entryText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.primary,
    },
    txState: { paddingVertical: rnSpacing.lg, gap: rnSpacing['xs-loose'] },
    txRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
    },
    txMain: { flex: 1, gap: rnSpacing['2xs'] },
    txSource: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    txRight: { alignItems: 'flex-end', gap: rnSpacing['2xs'] },
    txAmount: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
    },
    txIn: { color: tk.success.deepText },
    txOut: { color: tk.danger.deepText },
    moreText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
