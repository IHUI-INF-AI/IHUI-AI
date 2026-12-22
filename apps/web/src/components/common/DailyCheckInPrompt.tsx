// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 每日签到自动弹窗：登录用户每天首次进入时弹出一次（未签到才弹）。
 * 关闭/签到成功后按「用户 + 服务端业务日」记入 localStorage，当天不再重复打扰，次日重新出现。
 * 同时展示今日赠送智汇值的失效倒计时（次日 00:00 Asia/Shanghai 清零）。
 */
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { usePathname } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { CalendarCheck, CheckCircle2, Clock, Gift, Loader2 } from 'lucide-react'
import { Flame } from '@/components/icons/lucide-safe'
import { Button, CloseButton } from '@ihui/ui-react'
import { apiOrThrow } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useAuthStore } from '@/stores/auth'
import { useMinuteNow } from '@/hooks/use-minute-now'
import { useSignInMutation, useSignInToday } from '@/hooks/use-sign-in-today'
import { dailyCreditCountdown } from '@ihui/shared/utils/daily-credit-expiry'
import { formatZhihui } from '@ihui/shared/utils/format'
import { cn } from '@/lib/utils'
import { FLOATING_PROMPT_SURFACE_CLASS } from './prompt-surface'

const SKIP_PATHS = [
  '/login',
  '/register',
  '/forgot-password',
  '/browser-pip',
  '/company-float',
  '/edu-ai/marking',
]

interface DailyCreditAccount {
  dailyCredit?: {
    date: string
    granted: number
    used: number
    remaining: number
    expiresAt?: string
  }
}

export function DailyCheckInPrompt() {
  const t = useTranslations('dailyCheckin')
  const tPoints = useTranslations('points')
  const pathname = usePathname()
  const { allow } = useAuthGate()
  const userId = useAuthStore((s) => s.user?.id)
  const pathBlocked = SKIP_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))

  const todayQ = useSignInToday(allow && !pathBlocked)
  const creditQ = useQuery({
    queryKey: ['zhihui-value', 'account', 'raw'],
    queryFn: () => apiOrThrow<DailyCreditAccount>('/api/zhihui-value/account'),
    enabled: allow && !pathBlocked,
    staleTime: 30_000,
  })

  const today = todayQ.data
  const dailyCredit = creditQ.data?.dailyCredit
  const dateKey = today?.date ?? dailyCredit?.date ?? ''
  const dismissKey = userId && dateKey ? `ihui:daily-checkin-dismissed:${userId}:${dateKey}` : null

  const [storageState, setStorageState] = React.useState<{
    key: string
    dismissed: boolean
  } | null>(null)
  React.useEffect(() => {
    if (!dismissKey) {
      setStorageState(null)
      return
    }
    let dismissedNow = false
    try {
      dismissedNow = window.localStorage.getItem(dismissKey) === '1'
    } catch {
      dismissedNow = false
    }
    setStorageState({ key: dismissKey, dismissed: dismissedNow })
  }, [dismissKey])

  const storageReady = !!dismissKey && storageState?.key === dismissKey
  const dismissed = storageState?.dismissed ?? false
  const markDismissed = React.useCallback(() => {
    if (!dismissKey) return
    try {
      window.localStorage.setItem(dismissKey, '1')
    } catch {
      // 隐私模式下 localStorage 不可写时只关闭本次弹窗，不阻断签到。
    }
    setStorageState({ key: dismissKey, dismissed: true })
  }, [dismissKey])

  const [successInfo, setSuccessInfo] = React.useState<{
    reward: number
    days: number
  } | null>(null)
  const signMut = useSignInMutation()

  const open =
    allow &&
    !pathBlocked &&
    (successInfo !== null ||
      (storageReady && !!today && !today.signedIn && !dismissed && !!dateKey))

  const now = useMinuteNow(open && (dailyCredit?.remaining ?? 0) > 0)
  const countdown = dailyCredit?.expiresAt ? dailyCreditCountdown(dailyCredit.expiresAt, now) : null
  const showExpiry = !!dailyCredit && dailyCredit.remaining > 0 && !!countdown && !countdown.expired

  const handleClose = () => {
    markDismissed()
    setSuccessInfo(null)
    signMut.reset()
  }

  const handleSignIn = () => {
    signMut.mutate(undefined, {
      onSuccess: (data) => {
        const reward = data.record.rewardPoints ?? today?.todayReward ?? 0
        const days = data.record.consecutiveDays ?? (today?.consecutiveDays ?? 0) + 1
        setSuccessInfo({ reward, days })
        markDismissed()
        toast.success(t('successTitle'), {
          description: t('successBody', { points: formatZhihui(reward), days }),
        })
      },
      onError: (err) => {
        const status = (err as { status?: number }).status
        if (status === 409) {
          markDismissed()
          toast.info(t('already'))
          return
        }
        toast.error(t('failed'), { description: toUserFriendlyMessage(err) })
      },
    })
  }

  if (!open) return null

  const streakDays = today?.consecutiveDays ?? 0
  const rewardCents = successInfo?.reward ?? today?.todayReward ?? 0

  return (
    <div className="pointer-events-none fixed inset-x-4 bottom-5 z-[80] flex justify-end sm:inset-x-auto sm:right-6">
      <div
        role="dialog"
        aria-modal="false"
        aria-labelledby="daily-checkin-title"
        data-testid="daily-checkin-prompt"
        className={cn(
          FLOATING_PROMPT_SURFACE_CLASS,
          'pointer-events-auto flex w-full flex-col gap-3 p-4',
        )}
        style={{ width: 'min(360px, calc(100vw - 2rem))' }}
      >
        <div className="flex items-start gap-3">
          <span
            className={
              successInfo
                ? 'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-success/10 text-success'
                : 'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary'
            }
            aria-hidden
          >
            {successInfo ? (
              <CheckCircle2 className="h-5 w-5 shrink-0" />
            ) : (
              <CalendarCheck className="h-5 w-5 shrink-0" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id="daily-checkin-title"
              className="text-body font-semibold leading-5 text-foreground"
            >
              {successInfo ? t('successTitle') : t('title')}
            </h2>
            <p className="font-[weight:inherit] mt-0.5 text-label leading-4 text-muted-foreground">
              {successInfo
                ? t('successBody', {
                    points: formatZhihui(successInfo.reward),
                    days: successInfo.days,
                  })
                : t('subtitle')}
            </p>
          </div>
          <CloseButton aria-label={t('later')} onClick={handleClose} disabled={signMut.isPending} />
        </div>

        {successInfo ? (
          <>
            <div
              className="flex items-center justify-between rounded-xl bg-muted/50 px-3 py-2.5"
              data-testid="daily-checkin-success"
            >
              <span className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
                <Gift className="h-4 w-4 shrink-0 text-primary" />
                {t('rewardLabel')}
              </span>
              <span className="text-base font-semibold tabular-nums text-success">
                +{formatZhihui(rewardCents)}
              </span>
            </div>
            <div className="flex justify-end">
              <Button size="sm" onClick={handleClose}>
                {t('gotIt')}
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between rounded-xl bg-muted/50 px-3 py-2.5">
              <span className="font-[weight:inherit] flex items-center gap-2 text-label text-muted-foreground">
                <Gift className="h-4 w-4 shrink-0 text-primary" />
                {t('rewardLabel')}
              </span>
              <span className="text-base font-semibold tabular-nums text-foreground">
                +{formatZhihui(today?.todayReward ?? 0)}
              </span>
            </div>

            <div className="font-[weight:inherit] flex items-center gap-1.5 text-label text-muted-foreground">
              <Flame className="h-3.5 w-3.5 shrink-0 text-warning" />
              {streakDays > 0 ? t('streak', { days: streakDays }) : t('streakStart')}
            </div>

            {showExpiry && dailyCredit && countdown && (
              <div
                className="font-[weight:inherit] flex items-center gap-1 text-caption leading-4 text-muted-foreground"
                data-testid="daily-checkin-expiry"
              >
                <Clock className="h-3 w-3 shrink-0" aria-hidden />
                <span style={{ wordBreak: 'keep-all' }}>
                  {tPoints('dailyCreditHint', {
                    granted: formatZhihui(dailyCredit.granted),
                    remaining: formatZhihui(dailyCredit.remaining),
                    hours: countdown.hours,
                    minutes: countdown.minutes,
                  })}
                </span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <Button
                variant="tertiary"
                size="sm"
                onClick={handleClose}
                disabled={signMut.isPending}
                data-testid="daily-checkin-dismiss"
              >
                {t('later')}
              </Button>
              <Button
                size="sm"
                onClick={handleSignIn}
                disabled={signMut.isPending}
                data-testid="daily-checkin-submit"
              >
                {signMut.isPending ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                ) : (
                  <CalendarCheck className="h-4 w-4 shrink-0" />
                )}
                {signMut.isPending ? t('signing') : t('signInNow')}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
