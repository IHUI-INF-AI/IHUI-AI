// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useI18n } from '@/i18n'
import { View, Text } from '@tarojs/components'
import { useState, useCallback, useMemo } from 'react'
import { useDidShow } from '@tarojs/taro'
import { getDeveloperWithdrawalList } from '@/api'
import { useAuthReadyGate } from '@/hooks/use-auth-ready-gate'
import ThemeRoot from '@/components/ThemeRoot'
import { FONT_WEIGHTS, rnType } from '@ihui/design-tokens'
import { MoneyNumberText } from '@ihui/rn-app/components/MoneyNumberText'
import { moneyNumberFormatYuan, moneyNumberFormatYuanCount } from '@ihui/shared/ui'
import { useAppColorScheme } from '@ihui/ui-native/color-scheme'
import { getTokens } from '@ihui/rn-app/theme/tokens'

const SUMMARY_AMOUNT_STYLE = {
  fontSize: rnType.displayXl.size,
  lineHeight: rnType.displayXl.lineHeight,
  fontWeight: FONT_WEIGHTS.bold,
}

// 开发者提现记录项(getDeveloperWithdrawalList 后端未类型化,按页面使用字段定义)
interface WithdrawalItem {
  id: string
  amount: number
  time?: string
  // 后端可能返回多种状态字段,做容错
  status?: string
  statusText?: string
  // 部分后端会拆分申请时间/完成时间
  applyTime?: string
  createdAt?: string
  finishedAt?: string
  // 失败原因
  reason?: string
  remark?: string
}

// 开发者提现列表响应
interface WithdrawalListResponse {
  list?: WithdrawalItem[]
  // 部分后端返回 totalAmount 表示累计提现金额;无此字段时本地累加
  totalAmount?: number
}

// 状态归一化:把后端可能返回的各种状态字符串归到 4 个 UI 状态
function normalizeStatus(raw?: string): 'pending' | 'processing' | 'success' | 'failed' {
  if (!raw) return 'pending'
  const s = raw.toLowerCase()
  if (['success', 'completed', 'done', 'paid', 'finish', 'finished'].includes(s)) return 'success'
  if (['processing', 'processing', 'reviewing', 'approved', 'under_review'].includes(s))
    return 'processing'
  if (['failed', 'rejected', 'cancel', 'cancelled', 'deny', 'denied'].includes(s)) return 'failed'
  // pending / waiting / null
  return 'pending'
}

export default function DeveloperWithdrawal() {
  const { t } = useI18n()
  const scheme = useAppColorScheme()
  const tk = getTokens(scheme)
  const gate = useAuthReadyGate()
  const [list, setList] = useState<WithdrawalItem[]>([])
  const [totalAmount, setTotalAmount] = useState(0)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const res = (await getDeveloperWithdrawalList()) as WithdrawalListResponse
      const items = res?.list || []
      setList(items)
      // 优先用后端汇总,缺失则本地累加全部申请金额
      const backendTotal = res?.totalAmount
      setTotalAmount(
        typeof backendTotal === 'number'
          ? backendTotal
          : items.reduce((sum, it) => sum + (Number(it.amount) || 0), 0),
      )
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  // G-933 冷启动抢跑门控:挂载唯一一支 GET /api/developer/withdrawals
  // (apps/api/src/routes/developer.ts:385)整组开发者路由由统一 preHandler 守
  // (developer.ts:152 `server.addHook('preHandler', requireAuth)`,
  // 注册前缀 /api/developer 见 routes/index.ts:794)⇒ 需鉴权,挡到门后。
  // 等待期由既有 loading 分支(初值 true,t('common.loading'))承载,不新增文案。
  useDidShow(() => {
    gate.waitUntilReady(() => {
      void load()
    })
  })

  // 状态文案:复用 developer.withdrawal 已有 i18n key(processing/empty),
  // 其余状态用 common 已有 key,再不济回退原 statusText
  const statusText = useCallback(
    (item: WithdrawalItem) => {
      const norm = normalizeStatus(item.status)
      if (norm === 'processing') return t('developer.withdrawal.processing')
      if (norm === 'success') return t('common.success')
      if (norm === 'failed') return t('common.failed')
      return t('developer.withdrawal.processing')
    },
    [t],
  )

  const statusClass = useCallback((item: WithdrawalItem) => {
    const norm = normalizeStatus(item.status)
    // 对齐 RN IncomeScreen cardStatus:纯彩色文字徽章(无底色)
    const base = 'text-caption leading-[normal] font-semibold'
    const styles: Record<string, string> = {
      pending: 'text-warning',
      processing: 'text-info',
      success: 'text-success',
      failed: 'text-destructive',
    }
    return `${base} ${styles[norm] ?? styles.pending}`
  }, [])

  const displayTime = useCallback((item: WithdrawalItem) => {
    return item.time || item.applyTime || item.createdAt || item.finishedAt || ''
  }, [])

  const displayReason = useCallback((item: WithdrawalItem) => {
    return item.reason || item.remark || ''
  }, [])

  const totalSuccess = useMemo(
    () =>
      list
        .filter((it) => normalizeStatus(it.status) === 'success')
        .reduce((sum, it) => sum + (Number(it.amount) || 0), 0),
    [list],
  )

  return (
    <ThemeRoot>
      <View className="min-h-screen bg-background p-[20rpx]">
        {/* 页头 — 对齐 RN WithdrawScreen header(backText/title:text.primary 20 600) */}
        <View className="pb-[24rpx]">
          <Text className="text-heading font-semibold text-foreground">
            {t('developer.withdrawal.title')}
          </Text>
        </View>
        {/* 汇总卡 — 对齐 RN balanceCard(padding 14/radius 12/白卡,value 28 700) */}
        <View className="flex bg-card rounded-lg p-[24rpx] mb-[24rpx]">
          <View className="flex-1 flex flex-col items-center">
            <Text className="text-body text-muted-foreground">
              {t('developer.income.withdrawnYuan')}
            </Text>
            {loading ? (
              <Text className="text-display-xl text-foreground mt-[16rpx]">--</Text>
            ) : (
              <View className="mt-[16rpx]">
                <MoneyNumberText
                  value={totalAmount}
                  format={moneyNumberFormatYuan}
                  formatCount={moneyNumberFormatYuanCount}
                  textStyle={SUMMARY_AMOUNT_STYLE}
                  lineHeight={rnType.displayXl.lineHeight}
                  baseColor={tk.text.primary}
                  tone="money"
                />
              </View>
            )}
          </View>
          <View className="flex-1 flex flex-col items-center">
            <Text className="text-body text-muted-foreground">
              {t('developer.income.withdrawn')}
            </Text>
            {loading ? (
              <Text className="text-display-xl text-foreground mt-[16rpx]">--</Text>
            ) : (
              <View className="mt-[16rpx]">
                <MoneyNumberText
                  value={totalSuccess}
                  format={moneyNumberFormatYuan}
                  formatCount={moneyNumberFormatYuanCount}
                  textStyle={SUMMARY_AMOUNT_STYLE}
                  lineHeight={rnType.displayXl.lineHeight}
                  baseColor={tk.text.primary}
                  tone="money"
                />
              </View>
            )}
          </View>
        </View>
        <View>
          {loading ? (
            <Text className="block text-center text-muted-foreground text-body py-[96rpx]">
              {t('common.loading')}
            </Text>
          ) : list.length ? (
            list.map((item) => (
              <View
                key={item.id}
                className="flex items-center justify-between bg-card rounded-lg p-[24rpx] mb-[20rpx]"
              >
                <View className="flex-1">
                  <Text className="block text-title text-foreground font-semibold mb-[8rpx]">
                    ¥{item.amount}
                  </Text>
                  <Text className="block text-caption text-[var(--color-text-tertiary)]">
                    {displayTime(item)}
                  </Text>
                  {displayReason(item) ? (
                    <Text className="block text-caption text-destructive mt-[12rpx]">
                      {displayReason(item)}
                    </Text>
                  ) : null}
                </View>
                <Text className={statusClass(item)}>{item.statusText || statusText(item)}</Text>
              </View>
            ))
          ) : (
            <Text className="block text-center text-muted-foreground text-body py-[96rpx]">
              {t('developer.withdrawal.empty')}
            </Text>
          )}
        </View>
      </View>
    </ThemeRoot>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
