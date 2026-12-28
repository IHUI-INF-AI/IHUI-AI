// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
// 2026-09-09 0-6 组件拆分:底部结果 + 控制区从 agent-pane.tsx 抽出
import { AlertCircle } from '@/components/icons/lucide-safe'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import { Button } from '@ihui/ui-react'
import { Tooltip } from '@/components/feedback'
import { Square, HelpCircle, Pause, Play } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { cn } from '@/lib/utils'
import type { ResultTone } from './model'

/**
 * 结果区的色调。此前恒挂「绿色对勾」,于是"独立校验判未达成 / 判不了"的运行也会顶着一格
 * 绿勾 —— 用户读到的是"完成",与闸门结论相反。现由 done 帧的档位决定(model.ts 单一算点)。
 */
// success/failure 是 1:1 通用语义走真相源;warning 此处用 HelpCircle 是该域专属视觉保留。
const TONE_ICON: Record<ResultTone, LucideIcon> = {
  success: semanticIconComponent('success'),
  failure: semanticIconComponent('error'),
  warning: HelpCircle,
}

const TONE_CLASS: Record<ResultTone, string> = {
  success: 'text-emerald-500',
  failure: 'text-destructive',
  warning: 'text-amber-500',
}

interface AgentResultFooterProps {
  error: string | null
  result: string
  isRunning: boolean
  taskId: string | null
  /** 缺省按 success 处理(非 goal 运行的既有观感零变更) */
  tone?: ResultTone
  onStop: () => void
  onClear: () => void
  /** 后端已确认的暂停态 —— 只能由 props 驱动,组件不得把"点过暂停"读成"已经停了" */
  isPaused?: boolean
  /** 已拿到 session_id(暂停通道可寻址);缺省 false ⇒ 暂停钮在位但不可点 */
  pauseAvailable?: boolean
  /** 暂停/继续请求在途的那个动作(另一态是后端确认,不经这里) */
  pending?: 'pause' | 'resume' | null
  onPause?: () => void
  onResume?: () => void
  /** 暂停/继续的失败单独成行(带状态码与 errorCode),不得折进 error 那一格 */
  controlFailure?: {
    action: 'pause' | 'resume'
    status: number
    errorCode: string
    message: string
  } | null
}

export function AgentResultFooter({
  error,
  result,
  isRunning,
  taskId,
  tone = 'success',
  onStop,
  onClear,
  isPaused = false,
  pauseAvailable = false,
  pending = null,
  onPause,
  onResume,
  controlFailure = null,
}: AgentResultFooterProps) {
  const t = useTranslations('ide')
  const ToneIcon = TONE_ICON[tone]
  const showPause = isRunning && !isPaused && onPause !== undefined
  const showResume = isRunning && isPaused && onResume !== undefined
  return (
    <div className="shrink-0 space-y-2 bg-card p-2">
      {error && (
        <div
          className="flex items-start gap-1.5 rounded-md bg-destructive/10 px-2 py-1.5 text-label text-destructive"
          role="alert"
          data-testid="agent-pane-error"
        >
          <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
          <span className="flex-1 break-all">{error}</span>
        </div>
      )}
      {controlFailure && (
        <div
          className="flex items-start gap-1.5 rounded-md bg-destructive/10 px-2 py-1.5 text-label text-destructive"
          role="alert"
          data-testid="agent-pane-control-error"
          data-action={controlFailure.action}
          data-status={String(controlFailure.status)}
          data-error-code={controlFailure.errorCode}
        >
          <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
          <span className="flex-1 break-all">{toUserFriendlyMessage(controlFailure)}</span>
        </div>
      )}
      {!error && result && (
        <div
          className="rounded-md bg-muted/40 px-2 py-1.5 text-label text-foreground/90"
          data-testid="agent-pane-result"
          data-tone={tone}
        >
          <div className="mb-0.5 flex items-center gap-1 text-size-badge font-medium text-muted-foreground">
            <ToneIcon className={cn('h-3 w-3', TONE_CLASS[tone])} aria-hidden />
            <span>{t('agentPane.result')}</span>
          </div>
          <pre className="max-h-24 overflow-y-auto whitespace-pre-wrap break-all font-mono text-size-caption leading-relaxed text-foreground/80">
            {result}
          </pre>
        </div>
      )}
      <div className="flex items-center gap-1.5">
        {(isRunning || isPaused) && (
          <span
            className="inline-flex h-6 items-center rounded-md bg-muted px-2 text-size-badge font-medium text-muted-foreground"
            data-testid="agent-pane-phase"
            data-phase={isPaused ? 'paused' : 'running'}
          >
            {isPaused ? t('agentPane.paused') : t('agentPane.running')}
          </span>
        )}
        <Button
          size="2xs"
          variant="outline"
          type="button"
          onClick={onStop}
          disabled={!isRunning}
          className="inline-flex items-center gap-1 rounded-md border border-line-container text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
          data-testid="agent-pane-stop-btn"
        >
          <Square className="h-3 w-3" aria-hidden />
          <span>{t('agentPane.stop')}</span>
        </Button>
        {showPause && (
          <Button
            size="2xs"
            variant="outline"
            type="button"
            onClick={onPause}
            disabled={!pauseAvailable || pending !== null}
            aria-busy={pending === 'pause' || undefined}
            className="inline-flex items-center gap-1 rounded-md border border-line-container text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            data-testid="agent-pane-pause-btn"
          >
            <Pause className="h-3 w-3" aria-hidden />
            <span>{t('agentPane.pause')}</span>
          </Button>
        )}
        {showResume && (
          <Button
            size="2xs"
            variant="outline"
            type="button"
            onClick={onResume}
            disabled={pending !== null}
            aria-busy={pending === 'resume' || undefined}
            className="inline-flex items-center gap-1 rounded-md border border-line-container text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            data-testid="agent-pane-resume-btn"
          >
            <Play className="h-3 w-3" aria-hidden />
            <span>{t('agentPane.resume')}</span>
          </Button>
        )}
        <RowDeleteButton
          size="2xs"
          variant="outline"
          type="button"
          onClick={onClear}
          disabled={isRunning}
          className="inline-flex items-center gap-1 rounded-md border border-line-container text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
          data-testid="agent-pane-clear-btn"
          tone="default"
          iconClassName="h-3 w-3"
          iconProps={{ 'aria-hidden': true }}
        >
          <span>{t('agentPane.clear')}</span>
        </RowDeleteButton>
        {taskId && (
          <Tooltip content={taskId}>
            <span className="ml-auto truncate text-size-badge text-muted-foreground/60">
              {t('agentPane.taskId')}: {taskId.slice(0, 8)}
            </span>
          </Tooltip>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠