// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

/**
 * 积分中心 —— 共享屏 PointsScreen 的 Web 承载器（与 /points/mall 等子页同一型）。
 *
 * 版面/统计卡/等级卡/签到卡/入口行/流水列表全部由共享屏
 * `@ihui/rn-app/features/points/PointsScreen`（react-native-web）输出；
 * Web 只保留 ① 鉴权门；② /api/points、/api/levels/current、/api/sign-in* 取数与签到写端点；
 * ③ 词表、路由与主题注入。签到结果与规则说明走页内提示条（Web 端不弹原生窗）。
 */

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { fetchApi } from '@/lib/api'
import { getCurrentLevel, getSignInHistory, type SignInHistoryItem } from '@ihui/api-client'
import {
  PointsScreen as SharedPointsScreen,
  type PointsAccountInfo,
  type PointsLevelInfo,
  type PointsSignInToday,
  type PointsTransactionItem,
} from '@ihui/rn-app/features/points/PointsScreen'

import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'

const PAGE_SIZE = 10
const HISTORY_PAGE_SIZE = 20

interface SignInTodayRow extends PointsSignInToday {
  week: { date: string; reward: number; signed: boolean }[]
}

interface RawTxRow {
  id: string
  type: string
  source: string
  amount: number
  balanceAfter: number
  description: string | null
  createdAt: string
}

export default function PointsPage() {
  const t = useTranslations()
  const tGate = useTranslations('chatHistory')
  const locale = useLocale()
  const router = useRouter()
  const { resolvedTheme } = useTheme()
  const { allow } = useAuthGate()

  const [account, setAccount] = React.useState<PointsAccountInfo | null>(null)
  const [level, setLevel] = React.useState<PointsLevelInfo | null>(null)
  const [today, setToday] = React.useState<SignInTodayRow | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [failed, setFailed] = React.useState(false)

  const [rows, setRows] = React.useState<RawTxRow[]>([])
  const [txTotal, setTxTotal] = React.useState(0)
  const [txPage, setTxPage] = React.useState(1)
  const [txLoading, setTxLoading] = React.useState(true)
  const [txFailed, setTxFailed] = React.useState(false)
  const [signing, setSigning] = React.useState(false)

  const [historyRows, setHistoryRows] = React.useState<SignInHistoryItem[]>([])
  const [historyTotal, setHistoryTotal] = React.useState(0)
  const [historyLoading, setHistoryLoading] = React.useState(false)
  const [historyFailed, setHistoryFailed] = React.useState(false)

  const [notice, setNotice] = React.useState('')

  const fmt = React.useCallback(
    (iso: string) => {
      const d = new Date(iso)
      if (Number.isNaN(d.getTime())) return iso
      return new Intl.DateTimeFormat(locale, {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(d)
    },
    [locale],
  )

  const loadOverview = React.useCallback(async () => {
    setLoading(true)
    setFailed(false)
    try {
      const [pRes, lRes, sRes] = await Promise.all([
        fetchApi<{ points: PointsAccountInfo; dailyCredit?: PointsAccountInfo['dailyCredit'] }>(
          '/api/points',
        ),
        getCurrentLevel(),
        fetchApi<SignInTodayRow>('/api/sign-in/today'),
      ])
      setAccount(
        pRes.success && pRes.data?.points
          ? { ...pRes.data.points, dailyCredit: pRes.data.dailyCredit }
          : null,
      )
      setLevel(lRes.success ? (lRes.data ?? null) : null)
      setToday(sRes.success ? (sRes.data ?? null) : null)
      if (!pRes.success) setFailed(true)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  const loadTxs = React.useCallback(async (targetPage: number, append = false) => {
    setTxLoading(true)
    setTxFailed(false)
    try {
      const res = await fetchApi<{ list: RawTxRow[]; total: number }>(
        `/api/points/transactions?page=${targetPage}&pageSize=${PAGE_SIZE}`,
      )
      if (!res.success) throw new Error(res.error)
      const list = res.data?.list ?? []
      setRows((prev) => (append ? [...prev, ...list] : list))
      setTxTotal(res.data?.total ?? 0)
    } catch {
      if (!append) {
        setRows([])
        setTxTotal(0)
      }
      setTxFailed(true)
    } finally {
      setTxLoading(false)
    }
  }, [])

  const loadHistory = React.useCallback(async (targetPage: number, append = false) => {
    setHistoryLoading(true)
    setHistoryFailed(false)
    try {
      const res = await getSignInHistory({ page: targetPage, pageSize: HISTORY_PAGE_SIZE })
      if (!res.success) throw new Error(res.error)
      const list = res.data?.list ?? []
      setHistoryRows((prev) => (append ? [...prev, ...list] : list))
      setHistoryTotal(res.data?.total ?? 0)
    } catch {
      if (!append) {
        setHistoryRows([])
        setHistoryTotal(0)
      }
      setHistoryFailed(true)
    } finally {
      setHistoryLoading(false)
    }
  }, [])

  React.useEffect(() => {
    if (!allow) return
    void loadOverview()
    void loadTxs(1)
    void loadHistory(1)
  }, [allow, loadOverview, loadTxs, loadHistory])

  const onSignIn = async () => {
    setSigning(true)
    setNotice('')
    try {
      const res = await fetchApi<{
        record: { consecutiveDays: number; rewardPoints: number }
        points: { points: number }
      }>('/api/sign-in', { method: 'POST' })
      if (!res.success) {
        setNotice(t('points.signIn.alreadySigned'))
        await loadOverview()
        return
      }
      const reward = res.data?.record?.rewardPoints ?? 0
      setNotice(t('points.signIn.signInSuccess', { points: reward }))
      await loadOverview()
      setTxPage(1)
      await loadTxs(1)
      await loadHistory(1)
    } catch {
      setNotice(t('points.signIn.signInFailed'))
    } finally {
      setSigning(false)
    }
  }

  const txs: PointsTransactionItem[] = React.useMemo(
    () =>
      rows.map((tx) => ({
        id: tx.id,
        title: tx.description || tx.source,
        createdAtText: fmt(tx.createdAt),
        amount: tx.amount,
        income: tx.type !== 'spend',
        balanceAfter: tx.balanceAfter,
      })),
    [rows, fmt],
  )

  if (!allow) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-4">
        <AuthGatePrompt message={tGate('loginRequired')} />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      {notice ? (
        <div
          role="status"
          className="border-stroke-subtle bg-muted text-foreground mx-4 mt-3 rounded-md border px-3 py-2 text-body"
        >
          {notice}
        </div>
      ) : null}
      <SharedPointsScreen
        t={t}
        account={account}
        level={level}
        today={today}
        loading={loading}
        failed={failed}
        signing={signing}
        txs={txs}
        txTotal={txTotal}
        txLoading={txLoading}
        txFailed={txFailed}
        onRetryOverview={() => void loadOverview()}
        onRetryTxs={() => {
          setTxPage(1)
          void loadTxs(1)
        }}
        onLoadMoreTxs={() => {
          const next = txPage + 1
          setTxPage(next)
          void loadTxs(next, true)
        }}
        onSignIn={() => void onSignIn()}
        history={{
          items: historyRows,
          total: historyTotal,
          loading: historyLoading,
          failed: historyFailed,
        }}
        onRetryHistory={() => void loadHistory(1)}
        onLoadMoreHistory={() =>
          void loadHistory(Math.floor(historyRows.length / HISTORY_PAGE_SIZE) + 1, true)
        }
        onOpenMall={() => router.push('/points/mall')}
        onOpenTasks={() => router.push('/points/tasks')}
        onOpenRules={() => setNotice(t('points.rulesText'))}
        onBack={() => router.push('/assets')}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      />
    </div>
  )
}