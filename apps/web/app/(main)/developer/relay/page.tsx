// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale } from 'next-intl'
import Link from 'next/link'
import { Zap, Key, Activity, Coins, TrendingUp, Loader2, ArrowRight, Bot } from 'lucide-react'
import { apiOrThrow } from '@/lib/api'
import { Card, CardContent, Button } from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import { AuthGatePrompt, Empty, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'

interface RelayKey {
  id: string
  name: string
  key: string
  permissions: string[]
  status: string
  rateLimit: number
  tokenBalance: number
  costBalanceCents: number
  tokenUsedTotal: number
  costUsedTotalCents: number
  lastUsedAt: string | null
  createdAt: string
  updatedAt: string
}

interface UsageSummary {
  groupBy: string
  rows: unknown[]
  summary: { totalCalls: number; totalTokens: number; totalCostCents: number }
}

interface KeysData {
  list: RelayKey[]
}

function formatBalance(cents: number): string {
  if (cents === -1) return '无限额度'
  if (cents === 0) return '0.00 元'
  return (cents / 100).toFixed(2) + ' 元'
}

function StatCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode
  label: string
  value: string
  hint?: string
}) {
  return (
    <Card>
      <CardContent className="min-[640px]:p-3 p-3">
        <div className="flex items-center gap-1.5 text-label text-muted-foreground">
          {icon}
          <span>{label}</span>
        </div>
        <p className="mt-1 section-title tabular-nums">{value}</p>
        {hint && <p className="text-label text-amber-600 dark:text-amber-400">{hint}</p>}
      </CardContent>
    </Card>
  )
}

export default function RelayOverviewPage() {
  const locale = useLocale()
  const dateFmt = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' })
  const num = new Intl.NumberFormat(locale)

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const {
    data: keysData,
    isLoading: keysLoading,
    error: keysError,
    refetch: refetchKeys,
  } = useQuery({
    queryKey: ['developer', 'relay', 'keys'],
    queryFn: () => apiOrThrow<KeysData>('/api/developer/relay/keys'),
    enabled: allow,
  })
  const {
    data: usageData,
    isLoading: usageLoading,
    error: usageError,
    refetch: refetchUsage,
  } = useQuery({
    queryKey: ['developer', 'relay', 'usage', 'overview'],
    queryFn: () => apiOrThrow<UsageSummary>('/api/developer/relay/usage?groupBy=model'),
    enabled: allow,
  })

  // 2026-09-30 登录态门:未登录时用登录引导替换数据区
  if (!allow) {
    return (
      <PageShell className="space-y-4">
        <h1 className="flex items-center gap-2 page-title">
          <Zap className="h-6 w-6 text-primary" />
          中转站概览
        </h1>
        <AuthGatePrompt message="请先登录后查看中转站概览" />
      </PageShell>
    )
  }

  const list = keysData?.list ?? []
  const summary = usageData?.summary
  const totalBalanceCents = list.reduce(
    (s, k) => s + (k.costBalanceCents > 0 ? k.costBalanceCents : 0),
    0,
  )
  const hasInfinite = list.some((k) => k.costBalanceCents === -1)
  const activeCount = list.filter((k) => k.status === 'active').length

  return (
    <PageShell className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 page-title">
          <Zap className="h-6 w-6 text-primary" />
          中转站概览
        </h1>
        <p className="page-subtitle">模型 API 中转站 · 我的 Key 与近 30 天用量</p>
      </div>

      {keysError && (
        <ErrorState
          message="中转站数据加载失败"
          hint={(keysError as Error).message}
          onRetry={() => void refetchKeys()}
          retryLabel="重试"
        />
      )}

      {usageError && (
        <ErrorState
          message="用量统计加载失败"
          hint={(usageError as Error).message}
          onRetry={() => void refetchUsage()}
          retryLabel="重试"
          dense
        />
      )}

      <div className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-4">
        <StatCard
          icon={<Key className="h-3.5 w-3.5" />}
          label="API Key"
          value={keysLoading ? '—' : `${activeCount} / ${list.length}`}
        />
        <StatCard
          icon={<Coins className="h-3.5 w-3.5" />}
          label="可用余额"
          value={keysLoading ? '—' : formatBalance(totalBalanceCents)}
          hint={hasInfinite ? '含无限额度 Key' : undefined}
        />
        <StatCard
          icon={<Activity className="h-3.5 w-3.5" />}
          label="近 30 天调用"
          value={usageLoading || !summary ? '—' : num.format(summary.totalCalls)}
        />
        <StatCard
          icon={<TrendingUp className="h-3.5 w-3.5" />}
          label="近 30 天消耗"
          value={usageLoading || !summary ? '—' : formatBalance(summary.totalCostCents)}
        />
      </div>

      <Card className="bg-muted/50">
        <CardContent className="min-[640px]:p-3 flex items-center justify-between gap-3 p-3">
          <div className="flex min-w-0 flex-1 items-start gap-2">
            <div className="rounded-md bg-background p-1.5">
              <Bot className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-label font-medium">或使用自己的 API Key(BYOK)</p>
              <p className="mt-0.5 text-size-caption text-muted-foreground">
                自带大厂 API Key(OpenAI/DeepSeek/智谱等),平台只收 5-20% 服务费。Cloudflare/GitHub
                Models/HuggingFace 等免费 provider 不收费。
              </p>
            </div>
          </div>
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link href="/settings/llm">
              配置 BYOK
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <h2 className="section-title-sm">我的 Key</h2>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/developer/relay/keys">
              管理 Key
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/developer/relay/usage">
              用量明细
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      <div className="rounded-lg bg-card">
        {keysLoading ? (
          <div className="empty-state-center">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            加载中...
          </div>
        ) : list.length === 0 ? (
          <Empty title="暂无数据" variant="dense" />
        ) : (
          <div className="space-y-2 p-3">
            {list.map((k) => (
              <div key={k.id} className="flex items-center gap-3 rounded-md bg-muted/40 p-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-body font-medium">{k.name}</p>
                    <span
                      className={cn(
                        'rounded-md px-2 py-0.5 text-label font-medium',
                        k.status === 'active'
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
                      )}
                    >
                      {k.status === 'active' ? '启用' : '已吊销'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-label text-muted-foreground">
                    余额 {formatBalance(k.costBalanceCents)} · 已用 {num.format(k.tokenUsedTotal)}{' '}
                    token
                    {k.lastUsedAt && ` · ${dateFmt.format(new Date(k.lastUsedAt))}`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
