// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  getBalance,
  getZhihuiValueTransactions,
  zhihuiValueSourceLabel,
  zhihuiValueDetailLabel,
  type ZhihuiValueTransactionItem,
} from '@ihui/api-client'
import {
  WalletScreen as SharedWalletScreen,
  type WalletBalance,
  type WalletOverview,
} from '@ihui/rn-app'
import { useAuth } from '../context/AuthContext'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { useRefreshOnFocus } from '../hooks'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { createDateFormatter } from '@ihui/shared/utils/date-format'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** 智汇值流水分页大小 */
const FLOWS_PAGE_SIZE = 20

/** 统一文案：单一「智汇值」口径（1 智汇值 = 1 元 = 100 分） */
const UNIAPP_TEXT: Record<string, string> = {
  'wallet.title': '我的智汇值',
  'wallet.balance': '可用智汇值',
  'wallet.permanent': '永久余额',
  'wallet.dailyCredit': '今日赠送',
  'wallet.frozen': '提现冻结',
  'wallet.totalRecharge': '累计获得',
  'wallet.totalWithdraw': '累计消耗',
  'wallet.recharge': '充值',
  'wallet.withdraw': '提现',
  'wallet.loadFailed': '加载失败',
  'wallet.flowBalance': '变动后余额',
  'wallet.overviewTitle': '收益与提现',
  'wallet.withdrawable': '可提现',
  'wallet.withdrawalPending': '提现审核中',
  'wallet.commissionTotal': '累计佣金',
  'wallet.withdrawn': '已提现',
}

export function WalletScreen() {
  const { t, locale } = useI18n()
  const { resolvedTheme } = useTheme()
  const { user, token } = useAuth()
  const loggedIn = Boolean(user || token)
  const navigation = useNavigation<NavigationProp>()
  const [balance, setBalance] = useState<WalletBalance | null>(null)
  const [overview, setOverview] = useState<WalletOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [flows, setFlows] = useState<ZhihuiValueTransactionItem[]>([])
  const [flowsTotal, setFlowsTotal] = useState(0)
  const [flowsLoading, setFlowsLoading] = useState(false)
  const [flowsLoadingMore, setFlowsLoadingMore] = useState(false)
  const [flowsError, setFlowsError] = useState('')
  const flowsPageRef = useRef(1)
  const flowsBusyRef = useRef(false)

  const uniappT = useCallback(
    (key: string, params?: Record<string, string | number>) => UNIAPP_TEXT[key] ?? t(key, params),
    [t],
  )

  const fmtTime = useCallback(
    (iso: string) => {
      const d = new Date(iso)
      if (Number.isNaN(d.getTime())) return iso
      return createDateFormatter(locale, 'monthDayTime').format(d)
    },
    [locale],
  )

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await getBalance()
      if (!res.success || !res.data) throw new Error(res.error)
      const d = res.data
      setBalance(d)
      setOverview({
        commissionTotalCents: d.commissionTotalCents,
        withdrawableCents: d.withdrawableCents,
        withdrawalPendingCents: d.withdrawalPendingCents,
        withdrawnCents: d.withdrawnCents,
      })
    } catch {
      setError(t('wallet.loadFailed'))
    } finally {
      setLoading(false)
    }
  }, [t])

  const loadFlows = useCallback(
    async (mode: 'initial' | 'more') => {
      if (!loggedIn) return
      if (flowsBusyRef.current) return
      flowsBusyRef.current = true
      const targetPage = mode === 'more' ? flowsPageRef.current + 1 : 1
      if (mode === 'more') setFlowsLoadingMore(true)
      else setFlowsLoading(true)
      setFlowsError('')
      try {
        const res = await getZhihuiValueTransactions({
          page: targetPage,
          pageSize: FLOWS_PAGE_SIZE,
        })
        if (!res.success) throw new Error(res.error)
        const items = res.data?.list ?? []
        setFlows((prev) => (mode === 'more' ? [...prev, ...items] : items))
        setFlowsTotal(res.data?.total ?? 0)
        flowsPageRef.current = targetPage
      } catch {
        if (mode === 'initial') {
          setFlows([])
          setFlowsTotal(0)
          flowsPageRef.current = 1
        }
        setFlowsError(t('wallet.flowsLoadFailed'))
      } finally {
        flowsBusyRef.current = false
        setFlowsLoading(false)
        setFlowsLoadingMore(false)
      }
    },
    [loggedIn, t],
  )

  useEffect(() => {
    void load()
  }, [load])

  const refreshOnFocus = useCallback(() => {
    void load()
    void loadFlows('initial')
  }, [load, loadFlows])
  useRefreshOnFocus(refreshOnFocus)

  useEffect(() => {
    if (!loggedIn) {
      setFlows([])
      setFlowsTotal(0)
      setFlowsError('')
      setFlowsLoading(false)
      setFlowsLoadingMore(false)
      flowsPageRef.current = 1
      return
    }
    void loadFlows('initial')
  }, [loggedIn, loadFlows])

  const flowsState = loggedIn
    ? {
        items: flows.map((item) => ({
          id: item.id,
          source: item.source,
          sourceLabel: zhihuiValueSourceLabel(item.source),
          amountCents: item.amountCents,
          balanceAfterCents: item.balanceAfterCents,
          description: zhihuiValueDetailLabel(item.source, item.description),
          createdAtText: fmtTime(item.createdAt),
        })),
        total: flowsTotal,
        loading: flowsLoading,
        loadingMore: flowsLoadingMore,
        error: flowsError,
      }
    : { items: [], total: 0, loginRequired: true }

  return (
    <SharedWalletScreen
      t={uniappT}
      balance={balance}
      overview={overview}
      loading={loading}
      error={error}
      onRefresh={() => void load()}
      onAction={(action) => {
        if (action === 'withdraw') navigation.navigate('Withdraw')
        else if (action === 'income') navigation.navigate('Income')
        else navigation.navigate('Purchase', { tab: 'topup' })
      }}
      onBack={() => navigation.goBack()}
      colorScheme={resolvedTheme}
      flows={flowsState}
      onRetryFlows={() => void loadFlows('initial')}
      onLoadMoreFlows={() => {
        if (!loggedIn || flowsBusyRef.current || flows.length >= flowsTotal) return
        void loadFlows('more')
      }}
      onLogin={() => navigation.navigate('Login')}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
