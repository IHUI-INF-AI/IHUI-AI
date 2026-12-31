// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 提现记录（小程序原生宿主，对齐 RN `WithdrawalRecordsScreen.tsx`）。
 * 同一接口 GET /api/finance/withdrawal/summary 与 /list；原钱包提现页“提现记录”入口落到本页。
 */
import { useCallback, useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { ScrollView, Text, View } from '@tarojs/components'
import { Button as SharedButton } from '@ihui/ui-native'

import { fetchApi } from '@ihui/api-client'
import { toFriendlyOr } from '@ihui/shared/utils'
import { formatPriceCny } from '@ihui/shared/utils/format'

import ThemeRoot from '@/components/ThemeRoot'
import { EmptyState } from '@/components/ScreenStates.taro'
import { useTt } from '@/i18n'
import { FONT_WEIGHTS, rnType } from '@ihui/design-tokens'
import { MoneyNumberText } from '@ihui/rn-app/components/MoneyNumberText'
import { moneyNumberFormatMoney, moneyNumberFormatMoneyCount } from '@ihui/shared/ui'
import { useAppColorScheme } from '@ihui/ui-native/color-scheme'
import { getTokens } from '@ihui/rn-app/theme/tokens'

import './index.css'

const SUMMARY_VALUE_STYLE = {
  fontSize: rnType.body.size,
  lineHeight: rnType.body.lineHeight,
  fontWeight: FONT_WEIGHTS.bold,
}

interface Summary {
  totalWithdrawn: number
  pendingAmount: number
}

interface WithdrawalRow {
  id: string
  amount: number
  fee: number
  originalAmount: number
  status: number
  method: string
  createdAt: string
  processedAt?: string | null
}

const STATUS_LABEL: Record<number, string> = {
  0: '待审核',
  1: '处理中',
  2: '已完成',
  3: '失败',
}

function formatTime(value?: string | null): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' }).format(d)
}

export default function WithdrawalRecordsPage() {
  const tt = useTt()
  const scheme = useAppColorScheme()
  const tk = getTokens(scheme)
  const [summary, setSummary] = useState<Summary>({ totalWithdrawn: 0, pendingAmount: 0 })
  const [items, setItems] = useState<WithdrawalRow[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [s, l] = await Promise.all([
        fetchApi<Summary>('/api/finance/withdrawal/summary'),
        fetchApi<{ items?: WithdrawalRow[]; total?: number }>(
          '/api/finance/withdrawal/list?page=1&pageSize=20',
        ),
      ])
      if (s.success && s.data) setSummary(s.data)
      if (!l.success) throw new Error(l.error || '提现记录加载失败')
      setItems(l.data?.items ?? [])
      setTotal(l.data?.total ?? l.data?.items?.length ?? 0)
    } catch (e) {
      setError(toFriendlyOr(e, tt('withdrawalRecords.loadFailed', '提现记录加载失败')))
    } finally {
      setLoading(false)
    }
  }, [tt])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <ThemeRoot>
      <ScrollView className="withdrawal-records-page" scrollY>
        <View className="withdrawal-records-body">
          {loading ? (
            <Text className="withdrawal-records-hint">
              {tt('withdrawalRecords.loading', '正在加载提现记录…')}
            </Text>
          ) : error ? (
            <View className="withdrawal-records-card">
              <Text className="withdrawal-records-error">{error}</Text>
              <SharedButton
                size="lg"
                variant="secondary"
                hoverClass="opacity-60"
                className="w-full"
                onClick={() => void load()}
              >
                {tt('common.retry', '重试')}
              </SharedButton>
            </View>
          ) : (
            <>
              <View className="withdrawal-records-summary-row">
                <View className="withdrawal-records-summary-card">
                  <Text className="withdrawal-records-label">
                    {tt('withdrawalRecords.totalWithdrawn', '累计提现')}
                  </Text>
                  <MoneyNumberText
                    value={summary.totalWithdrawn}
                    format={moneyNumberFormatMoney}
                    formatCount={moneyNumberFormatMoneyCount}
                    textStyle={SUMMARY_VALUE_STYLE}
                    lineHeight={rnType.body.lineHeight}
                    baseColor={tk.text.primary}
                    tone="money"
                  />
                </View>
                <View className="withdrawal-records-summary-card">
                  <Text className="withdrawal-records-label">
                    {tt('wallet.processingAmount', '处理中金额')}
                  </Text>
                  <MoneyNumberText
                    value={summary.pendingAmount}
                    format={moneyNumberFormatMoney}
                    formatCount={moneyNumberFormatMoneyCount}
                    textStyle={SUMMARY_VALUE_STYLE}
                    lineHeight={rnType.body.lineHeight}
                    baseColor={tk.text.primary}
                    tone="money"
                  />
                </View>
                <View className="withdrawal-records-summary-card">
                  <Text className="withdrawal-records-label">
                    {tt('withdrawalRecords.count', '记录数')}
                  </Text>
                  <Text className="withdrawal-records-value">{total}</Text>
                </View>
              </View>

              {items.length === 0 ? (
                <EmptyState appearance="inline"
                  title={tt('withdrawalRecords.empty', '还没有提现记录')}
                  aiPrompt="还没有提现记录，帮我看看提现进度、到账时间和手续费怎么算"
                />
              ) : (
                items.map((item) => (
                  <View key={item.id} className="withdrawal-records-card">
                    <View className="withdrawal-records-row">
                      <Text className="withdrawal-records-amount">
                        {formatPriceCny(item.amount)}
                      </Text>
                      <Text
                        className={`withdrawal-records-status${item.status === 3 ? ' danger' : ''}`}
                      >
                        {STATUS_LABEL[item.status] ?? '未知'}
                      </Text>
                    </View>
                    <Text className="withdrawal-records-detail">
                      {tt('withdrawalRecords.apply', '申请')} {formatPriceCny(item.originalAmount)}{' '}
                      · {tt('withdrawalRecords.fee', '手续费')} {formatPriceCny(item.fee)} ·{' '}
                      {item.method}
                    </Text>
                    <Text className="withdrawal-records-detail">
                      {formatTime(item.createdAt)}
                      {item.processedAt
                        ? ` · ${tt('withdrawalRecords.processedAt', '处理于')} ${formatTime(item.processedAt)}`
                        : ''}
                    </Text>
                  </View>
                ))
              )}
            </>
          )}
        </View>
      </ScrollView>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
