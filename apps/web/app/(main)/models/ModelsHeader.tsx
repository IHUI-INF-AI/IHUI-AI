// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Bot, Sparkles, Building2, Gift, Activity, RefreshCw, Loader2 } from 'lucide-react'
import { resolveVendorDisplayName } from '@/components/chat/fallback-models'
import { Dialog, DialogContent, DialogHeader, DialogTitle, Button } from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import { fetchProvidersHealthSummary, PROVIDERS_HEALTH_SUMMARY_TTL, PROVIDERS_HEALTH_BUDGET_MS } from '@/lib/models-api'
import type { ProvidersHealthResponse } from '@/lib/models-api'
import { Tooltip } from '@/components/feedback'
import { ProviderStatusBadge } from './ProviderStatusBadge'

interface Props {
  /** 当前可见模型总数(已应用 provider 过滤) */
  total: number
  /** 免费模型数量 */
  freeCount: number
  /** 当前可见的厂商数量 */
  providerCount: number
  /** 推荐(highlight)模型数量 */
  highlightCount: number
}

/**
 * 模型广场页头:标题 + 副标题 + 4 项快速统计 + Provider 状态总览
 * 统计卡片使用容器背景色对比区分(无单边 border,符合项目规范)
 * H4 Phase B:右上角 Provider 状态总览,点击展开 Dialog 显示每个 provider 的徽章
 */
export function ModelsHeader({ total, freeCount, providerCount, highlightCount }: Props) {
  const t = useTranslations('models')

  const stats = [
    {
      key: 'total',
      icon: Bot,
      label: t('header.stats.total'),
      value: total,
      tone: 'primary' as const,
    },
    {
      key: 'highlight',
      icon: Sparkles,
      label: t('header.stats.highlight'),
      value: highlightCount,
      tone: 'amber' as const,
    },
    {
      key: 'free',
      icon: Gift,
      label: t('header.stats.free'),
      value: freeCount,
      tone: 'emerald' as const,
    },
    {
      key: 'providers',
      icon: Building2,
      label: t('header.stats.providers'),
      value: providerCount,
      tone: 'sky' as const,
    },
  ]

  const toneClass: Record<'primary' | 'amber' | 'emerald' | 'sky', string> = {
    primary: 'bg-primary/10 text-primary',
    amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    emerald: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    sky: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
  }

  return (
    <header className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="flex items-center gap-2 page-heading [&>span]:translate-y-[var(--text-vcenter-offset)]">
            <Bot className="h-7 w-7 text-primary" />
            <span>{t('title')}</span>
          </h1>
          <p className="text-label text-muted-foreground">{t('subtitle')}</p>
        </div>
        {/* H4 Phase B:Provider 状态总览 */}
        <ProviderStatusSummary />
      </div>

      {/* 列数按容器宽度自适应(2026-12-15):本页常驻右侧工作区面板(≈440px),
          原 min-[640px]:grid-cols-4 按视口断点算,面板里每张卡被压到 100px、
          「模型总数」被截成「模…」。minmax 150px 后:面板内 2×2,全屏 1×4。 */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,150px),1fr))] gap-2">
        {stats.map((s) => {
          const Icon = s.icon
          return (
            <div
              key={s.key}
              className="flex items-center gap-2.5 rounded-lg bg-muted/40 px-3 py-2.5 transition-colors hover:bg-muted/70"
            >
              <div
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-md',
                  toneClass[s.tone],
                )}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-lg font-bold leading-tight">{s.value}</div>
                <div className="truncate text-size-caption text-muted-foreground">{s.label}</div>
              </div>
            </div>
          )
        })}
      </div>
    </header>
  )
}

/**
 * Provider 状态总览徽章(模型广场页头右上角)
 * - 加载中(8s 预算内):"检测中..."(灰)
 * - 超过 8s 预算仍未回:"未探测"(灰)—— 不冒充"不可用",也不继续转圈
 * - 失败:"未探测"(灰,同样是不下结论)
 * - 成功:"{healthy}/{total} 可用",点击展开 Dialog 显示每个 provider 的 ProviderStatusBadge
 */
function ProviderStatusSummary() {
  /**
   * 未登录不请求探活(2026-12-15,与模型市场匿名公开同批)。
   *
   * `/llm/providers/health` 是**主动预检**端点 —— 服务端会并发对每个 provider 真打一次
   * `GET {api_base}/models`。它可以匿名被刷就意味着"任何人都能让平台替你打一轮上游",
   * 所以这条端点保持需登录;前端未登录索性不发请求,直接显示「未探测」。
   */
  const isAuthenticated = useAuthStore((s) => !!s.token)
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['models-header-providers-health'],
    queryFn: () => fetchProvidersHealthSummary(true),
    staleTime: PROVIDERS_HEALTH_SUMMARY_TTL,
    enabled: isAuthenticated,
    /**
     * 2026-12-15(李总定档 8s 硬超时):原来走 react-query 默认 retry:3,
     * 单次 8s 预算 × 4 次重试 = 页头「检测中...」最长转 32s 以上。
     * 探活是"看一眼现状",失败就老实说没探到,不值得重试。
     */
    retry: false,
  })
  const [open, setOpen] = React.useState(false)

  /**
   * UI 层兜底:请求层已经有 8s 总预算,这里再加一道"到点就换文案"的保险 ——
   * 万一底层某一腿没被超时切断(如共享层返回了一个永不 settle 的 promise),
   * 用户也不会永远盯着「检测中...」。计时从"开始加载"起算,不叠加。
   */
  const [budgetExhausted, setBudgetExhausted] = React.useState(false)
  React.useEffect(() => {
    if (!isLoading) {
      setBudgetExhausted(false)
      return
    }
    const timer = setTimeout(() => setBudgetExhausted(true), PROVIDERS_HEALTH_BUDGET_MS)
    return () => clearTimeout(timer)
  }, [isLoading])

  // 状态文字 + 圆点颜色
  const summary = React.useMemo(() => {
    if (isLoading)
      return budgetExhausted
        ? { dot: 'bg-muted-foreground/40', text: '未探测', tone: 'text-muted-foreground' }
        : { dot: 'bg-muted-foreground/40', text: '检测中...', tone: 'text-muted-foreground' }
    // 没探到 ≠ 渠道不可用(项目铁律:没判不许写成判过),所以失败一律显示「未探测」
    if (isError || !data)
      return { dot: 'bg-muted-foreground/40', text: '未探测', tone: 'text-muted-foreground' }
    const allHealthy = data.healthy_count === data.total && data.total > 0
    return {
      dot: allHealthy ? 'bg-emerald-500' : data.healthy_count > 0 ? 'bg-orange-500' : 'bg-red-500',
      text: `${data.healthy_count}/${data.total} 可用`,
      tone: allHealthy
        ? 'text-emerald-600 dark:text-emerald-400'
        : data.healthy_count > 0
          ? 'text-orange-600 dark:text-orange-400'
          : 'text-red-600 dark:text-red-400',
    }
  }, [data, isLoading, isError, budgetExhausted])

  return (
    <>
      <div className="flex items-center gap-1">
        <Tooltip content="重新检测">
          <span className="inline-flex">
            <Button
              variant="ghost"
              size="xs"
              onClick={() => refetch()}
              disabled={isFetching}
              className="px-2 text-size-caption text-muted-foreground"
            >
              {isFetching ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <RefreshCw className="h-3 w-3" />
              )}
            </Button>
          </span>
        </Tooltip>
        <Button
          variant="bare"
          type="button"
          onClick={() => setOpen(true)}
          disabled={!data || isLoading}
          className={cn(
            'h-auto',
            'inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-size-caption transition-colors hover:bg-accent/50',
            summary.tone,
          )}
        >
          <Activity className="h-3 w-3" />
          {/* 8px 圆点(装饰点豁免 rounded-full) */}
          <span aria-hidden className={cn('h-2 w-2 shrink-0 rounded-full', summary.dot)} />
          <span className="font-medium">{summary.text}</span>
        </Button>
      </div>
      {data && (
        <ProviderStatusDialog
          open={open}
          onOpenChange={setOpen}
          data={data}
          onRefresh={() => refetch()}
          isRefreshing={isFetching}
        />
      )}
    </>
  )
}

/** Provider 状态详情 Dialog(展开显示每个 provider 的徽章列表) */
function ProviderStatusDialog({
  open,
  onOpenChange,
  data,
  onRefresh,
  isRefreshing,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  data: ProvidersHealthResponse
  onRefresh: () => void
  isRefreshing: boolean
}) {
  const tChat = useTranslations('chat')
  const timeFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    [],
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Activity className="h-4 w-4" />
            <span>Provider 状态</span>
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          {/* 总览 + 最后检测时间 */}
          <div className="flex items-center justify-between text-label">
            <span className="text-muted-foreground">
              {data.healthy_count}/{data.total} 可用
            </span>
            <span className="text-muted-foreground">
              最后检测:{data.checked_at ? timeFmt.format(new Date(data.checked_at)) : '—'}
            </span>
          </div>
          {/* Provider 列表 */}
          <div className="max-h-72 space-y-1 overflow-y-auto">
            {data.providers.map((p) => (
              <div
                key={p.provider}
                className="flex items-center justify-between rounded bg-muted/30 px-2 py-1.5"
              >
                <ProviderStatusBadge
                  status={p.status}
                  latency_ms={p.latency_ms}
                  model_count={p.model_count}
                  provider_name={p.display_name || resolveVendorDisplayName(p.provider, tChat)}
                />
                <span className="text-size-badge text-muted-foreground">
                  {resolveVendorDisplayName(p.provider, tChat)}
                </span>
              </div>
            ))}
            {data.providers.length === 0 && (
              <p className="py-4 text-center text-label text-muted-foreground">暂无 Provider</p>
            )}
          </div>
          {/* 重新检测按钮 */}
          <div className="flex justify-end">
            <Button
              variant="outline"
              size="xs"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="px-2.5 text-label"
            >
              {isRefreshing ? (
                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="mr-1 h-3.5 w-3.5" />
              )}
              重新检测
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
