// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 每日签到自动弹窗（移动端）：
 * 登录用户每天首次进入时，若当天未签到且没有关闭过，就自动弹出一次。
 * 关闭或签到成功后按「用户 + 服务端业务日」写入本地存储，当天不再重复打扰，次日重新出现。
 * 同时展示每日赠送智汇值的失效倒计时（次日 00:00 Asia/Shanghai 清零）。
 */
import { useCallback, useEffect, useState } from 'react'
import { AppState, StyleSheet, Text, View } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { CalendarCheck, CheckCircle2, Clock, Flame, Gift } from 'lucide-react-native'
import { fetchApi } from '@ihui/api-client'
import { formatZhihui } from '@ihui/shared/utils/format'
import { dailyCreditCountdown } from '@ihui/shared/utils/daily-credit-expiry'
import {
  FONT_WEIGHTS,
  ICON_SIZES,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { Button } from '@ihui/ui-native'
import { ErrorToast } from '@ihui/rn-app'
import { CheckInCycleStrip } from '@ihui/rn-app/features/check-in/CheckInCycleStrip'
import { AppModal } from './common/AppModal'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { tokens } from '../theme/active-tokens'
import { modalScrim, modalSurface } from '../theme/modal-surface'
import { navigationRef } from '../navigation/navigation-ref'

const CARD_WIDTH = '88%'
const MINUTE_MS = 60_000
const DISMISS_KEY_PREFIX = 'ihui:daily-checkin-dismissed:'
const SKIP_ROUTES = new Set(['Login', 'Register', 'ForgotPassword', 'Privacy'])

interface CheckInToday {
  date?: string
  signedIn: boolean
  consecutiveDays: number
  todayReward: number
  cycleDay?: number
  cycleLength?: number
  cycleRewards?: number[]
}

interface DailyCreditAccount {
  dailyCredit?: {
    date: string
    granted: number
    remaining: number
    expiresAt?: string
  }
}

interface DailyCheckInPromptProps {
  /** 隐私政策弹窗或启动屏仍在前台时先不弹，避免两层原生弹窗互相覆盖 */
  hidden?: boolean
}

export function DailyCheckInPrompt({
  hidden = false,
}: DailyCheckInPromptProps): React.JSX.Element | null {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const { user, token } = useAuth()
  const userId = user?.id ?? null
  const active = !hidden && !!token && !!userId

  const [routeBlocked, setRouteBlocked] = useState(false)
  const [today, setToday] = useState<CheckInToday | null>(null)
  const [dailyCredit, setDailyCredit] = useState<DailyCreditAccount['dailyCredit']>(undefined)
  const [storageState, setStorageState] = useState<{ key: string; dismissed: boolean } | null>(null)
  const [successInfo, setSuccessInfo] = useState<{ reward: number; days: number } | null>(null)
  const [signing, setSigning] = useState(false)
  const [showFailure, setShowFailure] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [refreshTick, setRefreshTick] = useState(0)

  const dateKey = today?.date ?? dailyCredit?.date ?? ''
  const dismissKey = userId && dateKey ? `${DISMISS_KEY_PREFIX}${userId}:${dateKey}` : null

  // 登录/注册/找回密码/隐私政策页不打扰；在导航就绪或路由变化时同步。
  useEffect(() => {
    if (!active) {
      setRouteBlocked(false)
      return
    }
    const sync = () => {
      const name = navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : ''
      setRouteBlocked(!!name && SKIP_ROUTES.has(name))
    }
    sync()
    const unsubReady = navigationRef.addListener('ready', sync)
    const unsubState = navigationRef.addListener('state', sync)
    return () => {
      unsubReady()
      unsubState()
    }
  }, [active])

  // 回到前台时重新拉一次：跨过零点后能拿到新业务日，弹出新一天的签到提醒。
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setRefreshTick((value) => value + 1)
    })
    return () => sub.remove()
  }, [])

  useEffect(() => {
    if (!active || routeBlocked) return
    let cancelled = false
    void Promise.all([
      fetchApi<CheckInToday>('/api/zhihui-value/checkin/today'),
      fetchApi<DailyCreditAccount>('/api/zhihui-value/account'),
    ])
      .then(([todayRes, accountRes]) => {
        if (cancelled) return
        if (todayRes.success) setToday(todayRes.data ?? null)
        if (accountRes.success) setDailyCredit(accountRes.data?.dailyCredit)
      })
      .catch(() => {
        // 网络异常不打扰用户；下次回前台会再次刷新。
      })
    return () => {
      cancelled = true
    }
  }, [active, routeBlocked, userId, token, refreshTick])

  useEffect(() => {
    if (!dismissKey) {
      setStorageState(null)
      return
    }
    let cancelled = false
    void AsyncStorage.getItem(dismissKey)
      .then((value) => {
        if (!cancelled) setStorageState({ key: dismissKey, dismissed: value === '1' })
      })
      .catch(() => {
        if (!cancelled) setStorageState({ key: dismissKey, dismissed: false })
      })
    return () => {
      cancelled = true
    }
  }, [dismissKey])

  const storageReady = !!dismissKey && storageState?.key === dismissKey
  const dismissed = storageState?.dismissed ?? false
  const markDismissed = useCallback(() => {
    if (!dismissKey) return
    setStorageState({ key: dismissKey, dismissed: true })
    void AsyncStorage.setItem(dismissKey, '1').catch(() => {
      // 本地存储不可写时只保证本次关闭，不阻断签到。
    })
  }, [dismissKey])

  const open =
    active &&
    !routeBlocked &&
    (successInfo !== null ||
      (storageReady && !!today && !today.signedIn && !dismissed && !!dateKey))

  useEffect(() => {
    if (!open) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), MINUTE_MS)
    return () => clearInterval(timer)
  }, [open])

  const countdown = dailyCredit?.expiresAt ? dailyCreditCountdown(dailyCredit.expiresAt, now) : null
  const showExpiry = !!dailyCredit && dailyCredit.remaining > 0 && !!countdown && !countdown.expired

  const handleClose = useCallback(() => {
    if (signing) return
    markDismissed()
    setSuccessInfo(null)
    setShowFailure(false)
  }, [markDismissed, signing])

  const handleSignIn = useCallback(() => {
    if (signing) return
    setSigning(true)
    setShowFailure(false)
    void fetchApi<{ record?: { rewardPoints?: number; consecutiveDays?: number } }>(
      '/api/zhihui-value/checkin',
      { method: 'POST' },
    )
      .then((res) => {
        if (!res.success) {
          if (res.status === 409) {
            setToday((prev) => (prev ? { ...prev, signedIn: true } : prev))
            markDismissed()
            return
          }
          setShowFailure(true)
          return
        }
        const reward = res.data?.record?.rewardPoints ?? today?.todayReward ?? 0
        const days = res.data?.record?.consecutiveDays ?? (today?.consecutiveDays ?? 0) + 1
        setToday((prev) => (prev ? { ...prev, signedIn: true, consecutiveDays: days } : prev))
        setSuccessInfo({ reward, days })
        markDismissed()
      })
      .catch(() => setShowFailure(true))
      .finally(() => setSigning(false))
  }, [markDismissed, signing, today])

  if (!open) return null

  const dark = resolvedTheme === 'dark'
  const streakDays = today?.consecutiveDays ?? 0
  const reward = successInfo?.reward ?? today?.todayReward ?? 0

  return (
    <AppModal
      sameWindow
      visible
      variant="fade"
      onRequestClose={handleClose}
      testID="rn-daily-checkin-prompt"
    >
      <View style={[styles.backdrop, { backgroundColor: modalScrim(dark) }]}>
        <View style={[styles.card, modalSurface(dark)]}>
          {successInfo ? (
            <>
              <View style={styles.header}>
                <View style={[styles.iconBadge, { backgroundColor: tokens.success.lighter }]}>
                  <CheckCircle2 size={ICON_SIZES['2xl']} color={tokens.success.deepText} />
                </View>
                <Text style={styles.title}>{t('dailyCheckin.successTitle')}</Text>
                <Text style={styles.subtitle}>
                  {t('dailyCheckin.successBody', {
                    points: formatZhihui(successInfo.reward),
                    days: successInfo.days,
                  })}
                </Text>
              </View>
              <View style={[styles.rewardRow, { backgroundColor: tokens.surface.muted }]}>
                <View style={styles.rewardLabelWrap}>
                  <Gift size={ICON_SIZES.sm} color={tokens.brand.DEFAULT} />
                  <Text style={styles.rewardLabel}>{t('dailyCheckin.rewardLabel')}</Text>
                </View>
                <Text style={styles.rewardSuccess}>+{formatZhihui(reward)}</Text>
              </View>
              <Button variant="default" size="default" style={styles.fullButton} onPress={handleClose}>
                {t('dailyCheckin.gotIt')}
              </Button>
            </>
          ) : (
            <>
              <View style={styles.header}>
                <View style={[styles.iconBadge, { backgroundColor: tokens.surface.muted }]}>
                  <CalendarCheck size={ICON_SIZES['2xl']} color={tokens.brand.DEFAULT} />
                </View>
                <Text style={styles.title}>{t('dailyCheckin.title')}</Text>
                <Text style={styles.subtitle}>{t('dailyCheckin.subtitle')}</Text>
              </View>

              <View style={[styles.rewardRow, { backgroundColor: tokens.surface.muted }]}>
                <View style={styles.rewardLabelWrap}>
                  <Gift size={ICON_SIZES.sm} color={tokens.brand.DEFAULT} />
                  <Text style={styles.rewardLabel}>{t('dailyCheckin.rewardLabel')}</Text>
                </View>
                <Text style={styles.rewardText}>+{formatZhihui(today?.todayReward ?? 0)}</Text>
              </View>

              {today?.cycleRewards?.length ? (
                <CheckInCycleStrip
                  rewards={today.cycleRewards}
                  currentDay={today.cycleDay ?? 1}
                  signedIn={today.signedIn}
                  colorScheme={resolvedTheme}
                  testID="daily-checkin-cycle"
                />
              ) : null}

              <View style={styles.streakRow}>
                <Flame size={ICON_SIZES.sm} color={tokens.warning.amberText} />
                <Text style={styles.mutedText}>
                  {streakDays > 0
                    ? t('dailyCheckin.streak', { days: streakDays })
                    : t('dailyCheckin.streakStart')}
                </Text>
              </View>

              {showExpiry && dailyCredit && countdown && (
                <View style={[styles.expiryBox, { backgroundColor: tokens.warning.amberLight }]}>
                  <Clock size={ICON_SIZES.xs} color={tokens.warning.amberText} />
                  <Text style={[styles.expiryText, { color: tokens.warning.amberText }]}>
                    {t('points.dailyCreditHint', {
                      granted: formatZhihui(dailyCredit.granted),
                      remaining: formatZhihui(dailyCredit.remaining),
                      hours: countdown.hours,
                      minutes: countdown.minutes,
                    })}
                  </Text>
                </View>
              )}

              <ErrorToast message={showFailure ? t('dailyCheckin.failed') : null} />

              <View style={styles.actions}>
                <Button
                  variant="default"
                  size="default"
                  style={styles.fullButton}
                  loading={signing}
                  disabled={signing}
                  onPress={handleSignIn}
                >
                  {signing ? t('dailyCheckin.signing') : t('dailyCheckin.signInNow')}
                </Button>
                <Button
                  variant="tertiary"
                  size="default"
                  style={styles.fullButton}
                  disabled={signing}
                  onPress={handleClose}
                >
                  {t('dailyCheckin.later')}
                </Button>
              </View>
            </>
          )}
        </View>
      </View>
    </AppModal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: rnSpacingFor.pagePadX,
  },
  card: {
    width: CARD_WIDTH,
    padding: rnSpacing.xl,
    gap: rnSpacing.md,
  },
  header: {
    alignItems: 'center',
    gap: rnSpacing.xs,
  },
  iconBadge: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: rnSpacing.sm,
    borderRadius: rnRadiusFor.panel,
  },
  title: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.text.primary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: rnType.bodySm.size,
    fontWeight: FONT_WEIGHTS.regular,
    color: tokens.text.secondary,
    textAlign: 'center',
  },
  rewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: rnSpacing.sm,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.md,
    borderRadius: rnRadiusFor.panel,
  },
  rewardLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
    flexShrink: 1,
  },
  rewardLabel: {
    fontSize: rnType.bodySm.size,
    color: tokens.text.secondary,
    flexShrink: 1,
  },
  rewardText: {
    fontSize: rnType.titleLg.size,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.text.primary,
  },
  rewardSuccess: {
    fontSize: rnType.titleLg.size,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.success.deepText,
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
  },
  mutedText: {
    fontSize: rnType.label.size,
    color: tokens.text.secondary,
    flexShrink: 1,
  },
  expiryBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: rnSpacing.xs,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.sm,
    borderRadius: rnRadiusFor.panel,
  },
  expiryText: {
    fontSize: rnType.label.size,
    flex: 1,
  },
  actions: {
    gap: rnSpacing.sm,
  },
  fullButton: {
    alignSelf: 'stretch',
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠