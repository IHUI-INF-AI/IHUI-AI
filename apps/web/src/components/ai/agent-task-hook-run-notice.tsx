// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Webhook } from 'lucide-react'
import type { AgentHookRunEvent } from '@ihui/shared'
import { cn } from '@/lib/utils'

export interface AgentTaskHookRunNoticeProps {
  run: AgentHookRunEvent
  t: (key: string, values?: Record<string, string | number>) => string
}

/**
 * 2026-11-20 第 26 项：hook-run 逐钩子结果（命名 SSE 事件，最近一帧）。
 * 与 hook-failed 分工：这里报“钩子正常工作并给出裁决/改写/超时”。
 */
export function AgentTaskHookRunNotice(props: AgentTaskHookRunNoticeProps) {
  const { run, t } = props

  const hookStatusLabel = (status: 'ok' | 'timeout' | 'error'): string =>
    status === 'timeout'
      ? t('runtimeHookRunTimeout')
      : status === 'error'
        ? t('runtimeHookRunError')
        : t('runtimeHookRunOk')

  return (
    <div className="mx-2 mt-1.5" data-testid="pane-runtime-hook-runs">
      <div className="flex items-center gap-1 text-size-badge text-muted-foreground">
        <Webhook className="h-3 w-3 shrink-0" aria-hidden />
        <span>{t('runtimeHookRunTitle')}</span>
        <span className="min-w-0 truncate font-mono opacity-70">
          {t('runtimeHookRunMeta', {
            tool: run.toolName ?? '—',
            count: run.hooks.length,
          })}
        </span>
      </div>
      <div className="mt-0.5 space-y-0.5 text-size-badge leading-4">
        {run.hooks.map((hook, i) => (
          <div key={`${hook.name}-${i}`} className="flex items-center gap-1.5" data-hook-status={hook.status}>
            <span
              className={cn(
                'shrink-0',
                hook.status === 'error'
                  ? 'text-red-500'
                  : hook.status === 'timeout'
                    ? 'text-amber-600'
                    : 'text-emerald-600',
              )}
            >
              {hookStatusLabel(hook.status)}
            </span>
            <span className="min-w-0 truncate font-mono text-foreground/80">{hook.name}</span>
            <span className="shrink-0 text-muted-foreground opacity-70 tabular-nums">
              {hook.durationMs}ms
            </span>
            {hook.error && <span className="min-w-0 truncate text-red-500/80">{hook.error}</span>}
          </div>
        ))}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
