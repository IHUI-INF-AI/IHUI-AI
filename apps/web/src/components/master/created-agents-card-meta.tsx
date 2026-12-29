// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的智能体」卡片的类型与空态（2026-12-10 O76 第五刀）：
 * 类型、状态/范围文案、日期格式化与空态从 created-agents-card.tsx 抽出，
 * 卡片本体与列表页共用，口径不变。
 */
'use client'

import type { ReactNode } from 'react'
import { Sparkles } from 'lucide-react'

import { AiAssistButton } from '@/components/ai/ai-assist'
import { Skeleton } from '@ihui/ui-react'
import { formatDateTimeFields } from '@/lib/format'
import { MasterButton } from './master-button'
import type { AiAssistContext } from '@ihui/types/ai-assist'

export interface AgentDefinitionView {
  id: string
  name: string
  displayName: string
  description: string
  scope: string
  role: string
  status: string
  version: number
  tools: string[]
  isBuiltin: boolean
  updatedAt: string
  /** 软删时间与自动清理时间（2026-12-12）：回收站要能按条说清还剩几天可恢复。 */
  deletedAt?: string | null
  purgeAfter?: string | null
  /** 2026-12-04:列表页要回答"这个智能体到底干过活没有"。 */
  stats?: {
    runs7d: number
    runsTotal: number
    lastRunAt: string | null
    /** 最近一次运行的结局（2026-12-06 起随 stats 一起回）。 */
    lastRunStatus?: string | null
    successRate: number
    costPoints7d: string
  }
}

export const STATUS_STYLES: Record<string, string> = {
  active: 'bg-master-green-soft text-master-green',
  disabled: 'bg-master-soft text-master-ink-muted',
  deleted: 'bg-master-soft text-master-ink-muted',
}

export const SCOPE_LABELS: Record<string, string> = {
  personal: 'scopePersonal',
  team: 'scopeTeam',
  system: 'scopeSystem',
}

export function dateText(iso: string): string {
  return formatDateTimeFields(
    iso,
    { month: 'numeric', day: 'numeric' },
    { locale: 'zh-CN', empty: '' },
  )
}

/**
 * 一张卡只用一行的战绩（2026-12-14）。
 *
 * 为什么要有：列表上「誰在干活、谁一直闲着」是总管做派活决定的第一依据，
 * 而原来的卡片只把一个无标签的日期挂在右上角——用户看不出这个智能体到底跑没跑过。
 * 口径：没跑过就说「还没派过活」（不是 0%，那读起来像失败）；
 * 跑过给「7 天 N 次 · 成功率 · 最近哪天」，一次扫完，不展开。
 *
 * 2026-12-14 补「上次结局」：接口一直在回 `lastRunStatus`，卡片却没用它，
 * 于是「成功率 80%、上次却正好崩了」这种最该被看见的状态看不见。
 * 只在终态里挑话说；running/queued 交给「在跑」态势与健康徽章，这里不重复。
 */
/** 文案来自 agentCard 词条；这里只给状态码到字面量键的映射。 */
const LAST_RUN_KEYS: Record<string, string> = {
  succeeded: 'lastSucceeded',
  failed: 'lastFailed',
  timeout: 'lastTimeout',
  canceled: 'lastCanceled',
  paused: 'lastPaused',
  blocked: 'lastBlocked',
}

type CardT = (key: string, values?: Record<string, string | number>) => string

export function statsLineOf(
  stats:
    | {
        runs7d: number
        runsTotal: number
        successRate: number
        lastRunAt: string | null
        lastRunStatus?: string | null
      }
    | null
    | undefined,
  t: CardT,
): string {
  if (!stats || stats.runsTotal <= 0) return t('statsNever')
  const parts = [t('stats7d', { count: stats.runs7d })]
  // successRate 在接口里是 0..1 的小数（0.2 = 20%），不是百分数。
  if (Number.isFinite(stats.successRate)) {
    parts.push(t('statsSuccess', { pct: Math.round(stats.successRate * 100) }))
  }
  if (stats.lastRunAt) {
    const last = dateText(stats.lastRunAt)
    if (last) parts.push(t('statsLast', { time: last }))
  }
  const lastKey = LAST_RUN_KEYS[String(stats.lastRunStatus ?? '').trim()]
  if (lastKey) parts.push(t(lastKey))
  return parts.join(' · ')
}

/**
 * 回收站每条还剩几天可恢复（2026-12-12）：只写「30 天内可恢复」是一句制度，
 * 条目多了看不出谁先到期；按 purgeAfter 现算，最后一天给「今天到期」。
 */
export function retentionText(purgeAfter: string | null | undefined, t: CardT): string {
  if (!purgeAfter) return ''
  const end = new Date(purgeAfter)
  if (Number.isNaN(end.getTime())) return ''
  const days = Math.ceil((end.getTime() - Date.now()) / 86_400_000)
  if (days <= 0) return t('retentionToday')
  return t('retentionDays', { days })
}

/**
 * 「我的智能体」与「全部（三套）」共用的首次读取骨架（2026-12-27 P12）：
 * 同一份卡片骨架、同一套读屏状态语义，避免两个页签各写一套加载样式。
 */
export function CreatedAgentsLoadingSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      <div className="grid gap-2.5 @md:grid-cols-2" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="rounded-lg border border-line-container bg-master-canvas px-4 py-3.5"
          >
            <div className="flex items-start gap-3">
              <Skeleton className="h-10 w-10 shrink-0 rounded-md" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-5 w-28 rounded" />
                  <Skeleton className="h-5 w-12 rounded" />
                </div>
                <Skeleton className="h-4 w-full rounded-xs" />
                <Skeleton className="h-4 w-2/3 rounded-xs" />
                <Skeleton className="h-3 w-1/2 rounded-xs" />
                <div className="flex gap-2 pt-1">
                  <Skeleton className="h-8 w-16 rounded" />
                  <Skeleton className="h-8 w-16 rounded" />
                  <Skeleton className="h-8 w-16 rounded" />
                  <Skeleton className="h-8 w-16 rounded" />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * 「我的智能体」与「全部（三套）」共用的筛选无结果空态（2026-12-27 P13）：
 * 不再只有一句「清空搜索看全部」的指引，就地把恢复动作放到用户手边。
 */
export function CreatedAgentsNoMatch({
  message,
  actionLabel,
  onAction,
}: {
  message: string
  actionLabel?: string
  onAction?: () => void
}) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center">
      <p className="text-size-label leading-5 text-master-ink-faint">{message}</p>
      {actionLabel && onAction ? (
        <MasterButton size="caption" type="button" onClick={onAction}>
          {actionLabel}
        </MasterButton>
      ) : null}
    </div>
  )
}

export function EmptyState({
  title,
  body,
  ctx,
  action,
}: {
  title: string
  body: string
  ctx?: AiAssistContext
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-master-soft-2">
        <Sparkles className="h-5 w-5 text-master-gold" />
      </span>
      <h3 className="mt-4 text-size-strong font-semibold text-master-ink">{title}</h3>
      <p className="mt-1.5 max-w-[420px] text-size-label leading-5 text-master-ink-subtle">
        {body}
      </p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
      {ctx ? (
        <div className="mt-3">
          <AiAssistButton ctx={ctx} />
        </div>
      ) : null}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
