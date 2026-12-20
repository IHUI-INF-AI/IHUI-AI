// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useMemo, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi, getTokenBalance, zhihuiValueSourceLabel } from '@ihui/api-client'
import { PointsRecordScreen as SharedPointsRecordScreen } from '@ihui/rn-app'
import type { PointsRecordItem, PointsRecordType } from '@ihui/types'
import { useI18n } from '../i18n'
import { usePaginatedList } from '../hooks'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { createDateFormatter } from '@ihui/shared/utils/date-format'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface RecordRow {
  id: string
  type: string
  source: string
  amountCents: number
  balanceAfterCents: number
  description: string | null
  createdAt: string
}

interface RecordPage {
  list: RecordRow[]
  total: number
}

const PAGE_SIZE = 20

export function PointsRecordScreen() {
  const { resolvedTheme } = useTheme()
  const { t, locale } = useI18n()
  const navigation = useNavigation<NavigationProp>()
  const [typeTab, setTypeTab] = useState<PointsRecordType>('all')
  const [balance, setBalance] = useState(0)

  const formatTime = useMemo(() => {
    const formatter = createDateFormatter(locale, 'shortDateTime')
    return (iso: string): string => {
      const date = new Date(iso)
      return Number.isNaN(date.getTime()) ? iso : formatter.format(date)
    }
  }, [locale])

  const fetcher = useCallback(async () => {
    try {
      const [res, balRes] = await Promise.all([
        fetchApi<RecordPage>('/api/zhihui-value/transactions', {
          params: {
            page: 1,
            pageSize: PAGE_SIZE,
            ...(typeTab === 'all' ? {} : { type: typeTab }),
          },
        }),
        getTokenBalance().catch(() => null),
      ])
      if (!res.success) return { success: false as const, error: t('pointsRecord.loadFailed') }
      if (balRes?.success && typeof balRes.data?.balanceCents === 'number') {
        setBalance(balRes.data.balanceCents)
      }
      const list: PointsRecordItem[] = (res.data?.list ?? []).map((row) => {
        const signed = row.amountCents
        return {
          id: row.id,
          type: signed >= 0 ? 'earn' : 'spend',
          source: row.description ?? zhihuiValueSourceLabel(row.source),
          amount: Math.abs(signed),
          balanceAfter: row.balanceAfterCents,
          createdAt: formatTime(row.createdAt),
        }
      })
      return { success: true as const, data: { list, total: res.data?.total ?? list.length } }
    } catch {
      return { success: false as const, error: t('pointsRecord.loadFailed') }
    }
  }, [formatTime, t, typeTab])

  const { items, loading, refreshing, error, refresh } = usePaginatedList<PointsRecordItem>(
    fetcher,
    PAGE_SIZE,
  )

  const onSelectTab = (next: PointsRecordType) => {
    if (next === typeTab) return
    setTypeTab(next)
    // fetcher 已随 typeTab 变化触发 usePaginatedList 的自动重取;这里再 refresh 一次
    // 调的是**上一次渲染**的闭包(绑旧 tab)⇒ 两个请求竞速,旧结果后到会覆盖新 tab 的列表。
  }

  return (
    <SharedPointsRecordScreen
      t={t}
      items={items}
      balance={balance}
      activeTab={typeTab}
      onSelectTab={onSelectTab}
      loading={loading}
      refreshing={refreshing}
      error={error}
      onRefresh={refresh}
      onBack={() => navigation.goBack()}
     colorScheme={resolvedTheme}/>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
