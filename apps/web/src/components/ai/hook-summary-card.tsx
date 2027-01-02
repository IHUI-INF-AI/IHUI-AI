// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { ShieldBan, Webhook } from 'lucide-react'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'

import { cn } from '@/lib/utils'
import { useAgentHooksStore } from '@/stores/agent-hooks'
import { countFailedHookEvents, deriveHookSummary, type HookSummaryState } from './hook-summary'

/**
 * HookSummaryCard —— D86(G-117)钩子摘要(2027-01-02 起改为步骤详情里的一行提示)。
 *
 * 挂在 TaskStatusBar 步骤详情区,**只在确有失败/被拦时上屏** —— 正常运行时钩子事件日志
 * 是内部实现细节,不再以一张白底卡片常驻在输入框上方(用户口径:对齐 Qoder 的步骤形态)。
 * 视图推导全部走纯函数 `deriveHookSummary`(./hook-summary),本文件只渲染:
 *  - 五态:running / blocked / failed / ok 上屏,idle 不渲染
 *  - 计数:· 运行了 N 次(+ 失败 / 拦截 >0 时)
 *  - 来源归属枚举行:数据面未提供 sources 时不出现(不伪造)
 */

const STATE_GLYPH: Record<
  Exclude<HookSummaryState, 'idle'>,
  { icon: React.ComponentType<{ className?: string }>; cls: string }
> = {
  // blocked 是 hook 域专属态(真相源无 1:1 key)保留 ShieldBan;
  // running/failed/ok 是 1:1 通用语义(loading/error/success)走真相源。
  running: { icon: semanticIconComponent('loading'), cls: 'text-primary animate-spin' },
  blocked: { icon: ShieldBan, cls: 'text-red-600 dark:text-red-400' },
  failed: { icon: semanticIconComponent('error'), cls: 'text-amber-600 dark:text-amber-400' },
  ok: { icon: semanticIconComponent('success'), cls: 'text-emerald-600 dark:text-emerald-400' },
}

export function HookSummaryCard({ running = false }: { running?: boolean }) {
  const t = useTranslations('ai.pane')
  const events = useAgentHooksStore((s) => s.events)

  const failed = React.useMemo(() => countFailedHookEvents(events), [events])
  // 数据面未接线:ai-service hook_runtime 的 denial_reason 尚无客户端通道,显式传 0,不伪造
  const view = React.useMemo(
    () => deriveHookSummary({ runs: events.length, failed, blocked: 0, running, sources: null }),
    [events.length, failed, running],
  )

  // 只在确有失败/被拦时上屏:running/ok 属正常执行过程,不再占位置(对齐 Qoder 步骤形态)
  if (view.state !== 'failed' && view.state !== 'blocked') return null

  const { icon: Glyph, cls: glyphCls } = STATE_GLYPH[view.state]
  const stateLabel = t(`hookSummary.state.${view.state}`)

  return (
    <div
      data-testid="hook-summary-card"
      data-state={view.state}
      aria-label={t('hookSummary.ariaLabel')}
      className="flex h-6 items-center gap-1.5 px-1 text-body-sm"
    >
      <Glyph className={cn('h-3.5 w-3.5 shrink-0', glyphCls)} aria-hidden />
      <span className="shrink-0 text-foreground">{stateLabel}</span>
      <span className="shrink-0 tabular-nums text-muted-foreground/70">
        {t('hookSummary.runs', { n: view.runs })}
      </span>
      {view.failed > 0 ? (
        <span className="shrink-0 tabular-nums text-amber-600 dark:text-amber-400">
          {t('hookSummary.failedCount', { n: view.failed })}
        </span>
      ) : null}
      {view.blocked > 0 ? (
        <span className="shrink-0 tabular-nums text-red-600 dark:text-red-400">
          {t('hookSummary.blockedCount', { n: view.blocked })}
        </span>
      ) : null}
      {view.hasSourceData ? (
        <span className="ml-auto flex min-w-0 items-center gap-1 truncate text-muted-foreground/70">
          <Webhook className="h-3 w-3 shrink-0" aria-hidden />
          <span className="shrink-0">{t('hookSummary.sourceLabel')}</span>
          <span className="min-w-0 truncate">
            {view.sources.map((s) => t(`hookSummary.source.${s}`)).join(' · ')}
          </span>
        </span>
      ) : null}
    </div>
  )
}

export default HookSummaryCard
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
