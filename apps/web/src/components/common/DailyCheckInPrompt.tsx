// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 每日签到自动弹窗：登录用户每天首次进入时弹出一次（未签到才弹）。
 * 关闭/签到成功后按「用户 + 服务端业务日」记入 localStorage，当天不再重复打扰，次日重新出现。
 * 同时展示今日赠送智汇值的失效倒计时（次日 00:00 Asia/Shanghai 清零）。
 */
import * as React from 'react'
import { usePathname } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { CalendarCheck, CheckCircle2, Clock, Gift, Loader2 } from 'lucide-react'
import { Flame } from '@/components/icons/lucide-safe'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@ihui/ui-react'
import { apiOrThrow } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useAuthStore } from '@/stores/auth'
import { useMinuteNow } from '@/hooks/use-minute-now'
import { useSignInMutation, useSignInToday } from '@/hooks/use-sign-in-today'
import { dailyCreditCountdown } from '@ihui/shared/utils/daily-credit-expiry'
import { formatPrice as formatZhihui } from '@ihui/shared/utils/format'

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
        toast.error(t('failed'), { description: (err as Error).message })
      },
    })
  }

  if (!open) return null

  const streakDays = today?.consecutiveDays ?? 0
  const rewardCents = successInfo?.reward ?? today?.todayReward ?? 0

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) return
        if (signMut.isPending) return
        handleClose()
      }}
    >
      <DialogContent className="max-w-sm" data-testid="daily-checkin-prompt">
        {successInfo ? (
          <>
            <DialogHeader className="text-center min-[640px]:text-center">
              <div className="mx-auto mb-1 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-6 w-6 shrink-0" />
              </div>
              <DialogTitle className="text-center">{t('successTitle')}</DialogTitle>
              <DialogDescription className="text-center">
                {t('successBody', {
                  points: formatZhihui(successInfo.reward),
                  days: successInfo.days,
                })}
              </DialogDescription>
            </DialogHeader>
            <div
              className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-3"
              data-testid="daily-checkin-success"
            >
              <span className="flex items-center gap-2 text-body text-muted-foreground">
                <Gift className="h-4 w-4 shrink-0 text-primary" />
                {t('rewardLabel')}
              </span>
              <span className="text-h3 font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                +{formatZhihui(rewardCents)}
              </span>
            </div>
            <DialogFooter>
              <Button className="w-full" onClick={handleClose}>
                {t('gotIt')}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader className="text-center min-[640px]:text-center">
              <div className="mx-auto mb-1 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <CalendarCheck className="h-6 w-6 shrink-0" />
              </div>
              <DialogTitle className="text-center">{t('title')}</DialogTitle>
              <DialogDescription className="text-center">{t('subtitle')}</DialogDescription>
            </DialogHeader>

            <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-3">
              <span className="flex items-center gap-2 text-body text-muted-foreground">
                <Gift className="h-4 w-4 shrink-0 text-primary" />
                {t('rewardLabel')}
              </span>
              <span className="text-h3 font-bold tabular-nums text-foreground">
                +{formatZhihui(today?.todayReward ?? 0)}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-label text-muted-foreground">
              <Flame className="h-4 w-4 shrink-0 text-orange-500" />
              {streakDays > 0 ? t('streak', { days: streakDays }) : t('streakStart')}
            </div>

            {showExpiry && dailyCredit && countdown && (
              <div
                className="flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-label text-amber-700 dark:text-amber-300"
                data-testid="daily-checkin-expiry"
              >
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="whitespace-nowrap">
                  {tPoints('dailyCreditHint', {
                    granted: formatZhihui(dailyCredit.granted),
                    remaining: formatZhihui(dailyCredit.remaining),
                    hours: countdown.hours,
                    minutes: countdown.minutes,
                  })}
                </span>
              </div>
            )}

            <DialogFooter>
              <Button
                variant="tertiary"
                className="w-full min-[640px]:w-auto"
                onClick={handleClose}
                disabled={signMut.isPending}
                data-testid="daily-checkin-dismiss"
              >
                {t('later')}
              </Button>
              <Button
                className="w-full min-[640px]:w-auto"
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
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
