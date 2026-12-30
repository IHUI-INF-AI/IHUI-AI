// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import {
  aiPanelPreviewKindOf,
  type CanvasAiPanelPreviewKind as PreviewKind,
} from '@ihui/shared/canvas'
import { cn } from '@/lib/utils'

const LINE_WIDTHS = ['w-[76%]', 'w-[58%]', 'w-[68%]'] as const

function ChatPreview() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-1.5 rounded-lg bg-card p-2.5">
      <div className="flex min-h-0 flex-1 flex-col justify-between gap-1.5">
        <div className="flex shrink-0 items-start gap-2">
          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-md border border-line-divider bg-card">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/35" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 pt-0.5">
            <span className="h-1.5 w-[82%] rounded-xs bg-muted-foreground/20" />
            <span className="h-1.5 w-[58%] rounded-xs bg-muted-foreground/15" />
          </div>
        </div>
        <div className="ml-auto flex w-[64%] shrink-0 flex-col gap-1.5 rounded-md border border-line-divider bg-card px-2.5 py-1.5">
          <span className="h-1.5 w-full rounded-xs bg-muted-foreground/25" />
          <span className="h-1.5 w-3/4 rounded-xs bg-muted-foreground/15" />
        </div>
        <div className="flex shrink-0 items-start gap-2">
          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-md border border-line-divider bg-card">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/35" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5 pt-0.5">
            <span className="h-1.5 w-[74%] rounded-xs bg-muted-foreground/20" />
            <span className="h-1.5 w-[46%] rounded-xs bg-muted-foreground/15" />
          </div>
        </div>
        <div className="ml-auto flex w-[46%] shrink-0 flex-col gap-1.5 rounded-md border border-line-divider bg-card px-2.5 py-1.5">
          <span className="h-1.5 w-full rounded-xs bg-muted-foreground/20" />
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 rounded-md border border-line-divider bg-card p-1.5">
        <span className="h-2 flex-1 rounded-lg bg-muted-foreground/15" />
        <span className="h-4 w-4 shrink-0 rounded-xs bg-muted-foreground/25" />
      </div>
    </div>
  )
}

function GoalPreview() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-3">
      <div className="flex shrink-0 items-center gap-2">
        <span className="h-4 w-4 shrink-0 rounded-md border border-line-divider bg-card" />
        <span className="h-1.5 w-16 rounded-xs bg-muted-foreground/25" />
        <span className="ml-auto h-1.5 w-8 rounded-xs bg-muted-foreground/15" />
      </div>
      <div className="flex min-h-0 flex-1 items-center gap-3">
        <div className="flex h-full max-h-[124px] min-h-[76px] w-[96px] shrink-0 items-center justify-center">
          <svg viewBox="0 0 120 120" className="h-full w-full" aria-hidden="true">
            <circle
              cx="60"
              cy="60"
              r="45"
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              className="text-muted-foreground/15"
            />
            <circle
              cx="60"
              cy="60"
              r="45"
              fill="none"
              stroke="currentColor"
              strokeWidth="6"
              strokeDasharray="196 87"
              strokeLinecap="round"
              transform="rotate(-90 60 60)"
              className="text-muted-foreground/40"
            />
            <circle
              cx="60"
              cy="60"
              r="31"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="2 5"
              className="text-muted-foreground/25"
            />
            <circle cx="60" cy="60" r="7" fill="currentColor" className="text-muted-foreground/30" />
            <circle cx="60" cy="60" r="3" fill="currentColor" className="text-card" />
            <path
              d="M60 60 L88 32"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="3 4"
              strokeLinecap="round"
              className="text-muted-foreground/40"
            />
            <circle
              cx="88"
              cy="32"
              r="4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="text-muted-foreground/45"
            />
          </svg>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2">
          <span className="h-1.5 w-24 rounded-xs bg-muted-foreground/25" />
          <span className="h-1.5 w-full rounded-xs bg-muted-foreground/15" />
          <span className="h-1.5 w-5/6 rounded-xs bg-muted-foreground/15" />
          <span className="h-1.5 w-3/5 rounded-xs bg-muted-foreground/15" />
          <div className="mt-auto flex items-center gap-1.5 pt-1">
            <span className="h-4 w-12 rounded-md border border-line-divider bg-card" />
            <span className="h-4 w-9 rounded-md border border-line-divider bg-card" />
            <span className="ml-auto h-4 w-8 rounded-md bg-muted-soft" />
          </div>
        </div>
      </div>
    </div>
  )
}

function StepsPreview() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex shrink-0 items-center justify-between gap-2 px-0.5">
        <span className="h-1.5 w-16 rounded-xs bg-muted-foreground/25" />
        <span className="h-3.5 w-9 rounded-md border border-line-divider bg-card" />
      </div>
      <div className="flex min-h-0 flex-1 flex-col rounded-md border border-line-divider bg-card px-2.5">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="flex min-h-0 flex-1 items-center gap-2 border-b border-line-divider/80 last:border-b-0"
          >
            <span
              className={cn(
                'flex h-3 w-3 shrink-0 items-center justify-center rounded-xs border',
                index < 2
                  ? 'border-muted-foreground/25 bg-muted-soft'
                  : 'border-line-divider bg-card',
              )}
            >
              {index < 2 ? (
                <span className="h-1 w-1 rounded-full bg-muted-foreground/45" />
              ) : index === 2 ? (
                <span className="h-px w-1.5 rounded-xs bg-muted-foreground/35" />
              ) : null}
            </span>
            <span
              className={cn(
                'h-1.5 rounded-xs',
                index < 2 ? 'bg-muted-foreground/20' : 'bg-muted-foreground/15',
                index === 0
                  ? 'w-[80%]'
                  : index === 1
                    ? 'w-[62%]'
                    : index === 2
                      ? 'w-[74%]'
                      : 'w-[48%]',
              )}
            />
            <span className="ml-auto h-3 w-6 shrink-0 rounded-xs bg-muted-soft" />
          </div>
        ))}
      </div>
      <div className="flex shrink-0 items-center gap-2 px-0.5">
        <span className="h-1.5 flex-1 overflow-hidden rounded-xs bg-muted-foreground/15">
          <span className="block h-full w-[56%] rounded-xs bg-muted-foreground/30" />
        </span>
        <span className="h-1.5 w-7 rounded-xs bg-muted-foreground/20" />
      </div>
    </div>
  )
}

function DocsPreview() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex min-h-0 flex-1 flex-col rounded-md border border-line-divider bg-card p-2.5">
        <div className="flex shrink-0 items-center gap-2">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-line-divider bg-card">
            <span className="h-2 w-1.5 rounded-xs border border-muted-foreground/25" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="h-1.5 w-24 rounded-xs bg-muted-foreground/25" />
            <span className="h-1 w-12 rounded-xs bg-muted-foreground/15" />
          </div>
          <span className="h-3 w-8 shrink-0 rounded-md bg-muted-soft" />
        </div>
        <div className="mt-3 flex min-h-0 flex-1 flex-col justify-between">
          <span className="h-1.5 w-full rounded-xs bg-muted-foreground/15" />
          <span className="h-1.5 w-[92%] rounded-xs bg-muted-foreground/15" />
          <span className="h-1.5 w-[86%] rounded-xs bg-muted-foreground/15" />
          <span className="h-1.5 w-[94%] rounded-xs bg-muted-foreground/15" />
          <span className="h-1.5 w-[64%] rounded-xs bg-muted-foreground/15" />
        </div>
        <div className="mt-2 flex shrink-0 flex-col gap-1.5 border-t border-line-divider/80 pt-2">
          <span className="h-1.5 w-[74%] rounded-xs bg-muted-foreground/15" />
          <span className="h-1.5 w-[54%] rounded-xs bg-muted-foreground/15" />
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="h-4 w-10 rounded-md border border-line-divider bg-card" />
        <span className="h-4 w-9 rounded-md border border-line-divider bg-card" />
        <span className="h-4 w-7 rounded-md border border-line-divider bg-card" />
      </div>
    </div>
  )
}

function GraphPreview() {
  return (
    <div className="flex h-full min-h-0 items-center justify-center rounded-lg bg-card p-2">
      <svg viewBox="0 0 220 130" className="h-full w-full" aria-hidden="true">
        <g
          stroke="currentColor"
          className="text-muted-foreground/25"
          strokeWidth="1.25"
          fill="none"
        >
          <path d="M56 65 L104 36 L154 56 L172 96 M104 36 L88 100 M56 65 L88 100" />
        </g>
        <g
          fill="currentColor"
          stroke="currentColor"
          className="text-muted-foreground/45"
          strokeWidth="1.5"
        >
          <circle cx="56" cy="65" r="8" fillOpacity="0.06" />
          <circle cx="104" cy="36" r="11" fillOpacity="0.12" />
          <circle cx="154" cy="56" r="9" fillOpacity="0.06" />
          <circle cx="88" cy="100" r="7" fillOpacity="0.06" />
          <circle cx="172" cy="96" r="8" fillOpacity="0.06" />
        </g>
        <g fill="currentColor" className="text-muted-foreground/50">
          <circle cx="56" cy="65" r="2.5" />
          <circle cx="104" cy="36" r="3" />
          <circle cx="154" cy="56" r="2.5" />
          <circle cx="88" cy="100" r="2" />
          <circle cx="172" cy="96" r="2.5" />
        </g>
      </svg>
    </div>
  )
}

function TeamPreview() {
  return (
    <div className="grid h-full min-h-0 grid-cols-2 grid-rows-2 gap-2 rounded-lg bg-card p-2">
      {[0, 1, 2, 3].map((index) => (
        <div
          key={index}
          className="flex min-h-0 items-center gap-2 rounded-md border border-line-divider bg-card p-2"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line-divider bg-card">
            <span className="h-2 w-2 rounded-full bg-muted-foreground/30" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="h-1.5 w-3/4 rounded-xs bg-muted-foreground/25" />
            <span className="h-1.5 w-1/2 rounded-xs bg-muted-foreground/15" />
          </div>
          {index === 1 ? (
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground/30" />
          ) : null}
        </div>
      ))}
    </div>
  )
}

function TimelinePreview() {
  return (
    <div className="relative flex h-full min-h-0 flex-col justify-between rounded-lg bg-card p-3">
      <span className="absolute bottom-4 left-[17px] top-4 w-px bg-muted-foreground/15" />
      {[0, 1, 2, 3].map((index) => (
        <div key={index} className="relative z-10 flex items-center gap-2.5">
          <span
            className={cn(
              'h-2.5 w-2.5 shrink-0 rounded-full border',
              index === 0
                ? 'border-transparent bg-muted-foreground/40'
                : 'border-line-divider bg-card',
            )}
          />
          <span
            className={cn(
              'h-1.5 rounded-xs',
              index === 0 ? 'bg-muted-foreground/25' : 'bg-muted-foreground/15',
              index === 1 ? 'w-[56%]' : index === 3 ? 'w-[48%]' : 'w-[70%]',
            )}
          />
          <span className="ml-auto h-2.5 w-7 shrink-0 rounded-xs border border-line-divider bg-card" />
        </div>
      ))}
    </div>
  )
}

function StackPreview() {
  return (
    <div className="flex h-full min-h-0 flex-col justify-center gap-2 rounded-lg bg-card p-2.5">
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className={cn(
            'flex min-h-0 flex-1 items-center gap-2 rounded-md border border-line-divider bg-card px-2',
            index === 0 && 'ml-4 opacity-70',
            index === 1 && 'ml-2 opacity-85',
          )}
        >
          <span className="h-4 w-4 shrink-0 rounded-md border border-line-divider bg-card" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="h-1.5 w-1/2 rounded-xs bg-muted-foreground/25" />
            <span className="h-1.5 w-3/4 rounded-xs bg-muted-foreground/15" />
          </div>
        </div>
      ))}
    </div>
  )
}

function BarsPreview() {
  const bars = [64, 42, 78, 55, 88, 48, 70]
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-3">
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="h-1.5 w-12 rounded-xs bg-muted-foreground/25" />
        <span className="h-1.5 w-8 rounded-xs bg-muted-foreground/15" />
        <span className="ml-auto h-4 w-8 rounded-md border border-line-divider bg-card" />
      </div>
      <div className="flex min-h-0 flex-1 items-end justify-between gap-1.5 border-b border-line-divider pb-1.5">
        {bars.map((height, index) => (
          <span key={height} className="flex h-full min-w-0 flex-1 items-end justify-center">
            <span
              style={{ height: `${height}%` }}
              className={cn(
                'block w-1.5 rounded-t-xs',
                index === 4 ? 'bg-muted-foreground/30' : 'bg-muted-foreground/15',
              )}
            />
          </span>
        ))}
      </div>
      <div className="flex shrink-0 items-center justify-between">
        <span className="h-1 w-5 rounded-xs bg-muted-foreground/15" />
        <span className="h-1 w-4 rounded-xs bg-muted-foreground/15" />
        <span className="h-1 w-6 rounded-xs bg-muted-foreground/15" />
        <span className="h-1 w-4 rounded-xs bg-muted-foreground/15" />
      </div>
    </div>
  )
}

function BoardPreview() {
  // 三列看板:卡片按列高弹性铺满,避免放大后出现大片空白
  const columns = [
    { cards: 2, active: false },
    { cards: 3, active: true },
    { cards: 2, active: false },
  ]
  return (
    <div className="grid h-full min-h-0 grid-cols-3 gap-2 rounded-lg bg-card p-2">
      {columns.map((column, columnIndex) => (
        <div
          key={columnIndex}
          className="flex min-h-0 min-w-0 flex-col gap-1.5 rounded-md border border-line-divider bg-card p-2"
        >
          <div className="flex shrink-0 items-center gap-1.5">
            <span
              className={cn(
                'h-1.5 w-1.5 shrink-0 rounded-full',
                column.active ? 'bg-muted-foreground/40' : 'bg-muted-foreground/20',
              )}
            />
            <span className="h-1.5 w-8 rounded-xs bg-muted-foreground/20" />
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-1.5">
            {Array.from({ length: column.cards }).map((_, index) => {
              const highlight = column.active && index === 0
              return (
                <span
                  key={index}
                  className={cn(
                    'flex min-h-0 flex-1 flex-col justify-center gap-1 rounded-sm border px-1.5',
                    highlight
                      ? 'border-muted-foreground/20 bg-muted-soft/60'
                      : 'border-line-divider bg-card',
                  )}
                >
                  <span
                    className={cn(
                      'h-1 w-3/4 rounded-xs',
                      highlight ? 'bg-muted-foreground/30' : 'bg-muted-foreground/15',
                    )}
                  />
                  <span
                    className={cn(
                      'h-1 w-1/2 rounded-xs',
                      highlight ? 'bg-muted-foreground/20' : 'bg-muted-foreground/15',
                    )}
                  />
                </span>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

function ProgressPreview() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5 rounded-lg bg-card p-3">
      <div className="flex shrink-0 items-center justify-between gap-2">
        <span className="h-1.5 w-20 rounded-xs bg-muted-foreground/25" />
        <span className="h-4 w-9 rounded-md border border-line-divider bg-card" />
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {[0, 1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            className={cn(
              'h-2 min-w-0 flex-1 rounded-xs',
              segment < 3 ? 'bg-muted-foreground/30' : 'bg-muted-foreground/15',
            )}
          />
        ))}
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-between rounded-md border border-line-divider bg-card px-2.5 py-2">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground/25" />
            <span
              className={cn(
                'h-1.5 rounded-xs bg-muted-foreground/15',
                index === 1 ? 'w-[54%]' : index === 3 ? 'w-[48%]' : 'w-[68%]',
              )}
            />
            <span className="ml-auto h-1.5 w-5 shrink-0 rounded-xs bg-muted-foreground/20" />
          </div>
        ))}
      </div>
      <div className="flex shrink-0 flex-col gap-1.5">
        <span className="h-1.5 w-3/4 rounded-xs bg-muted-foreground/15" />
        <span className="h-1.5 w-1/2 rounded-xs bg-muted-foreground/15" />
      </div>
    </div>
  )
}

function PreviewBody({ kind }: { kind: PreviewKind }) {
  if (kind === 'chat') return <ChatPreview />
  if (kind === 'goal') return <GoalPreview />
  if (kind === 'steps') return <StepsPreview />
  if (kind === 'docs') return <DocsPreview />
  if (kind === 'graph') return <GraphPreview />
  if (kind === 'team') return <TeamPreview />
  if (kind === 'timeline') return <TimelinePreview />
  if (kind === 'stack') return <StackPreview />
  if (kind === 'board') return <BoardPreview />
  if (kind === 'progress') return <ProgressPreview />
  return <BarsPreview />
}

/** 总览态节点正文的轻量示意预览:纯 CSS/SVG 占位,不挂载真实业务组件 */
export function CanvasAiPanelPreview({
  tab,
  framed = true,
}: {
  tab: string
  /** 低倍率总览直接铺满节点卡片时去掉外层灰底与内边距,避免缩小时仍呈现整块灰底 */
  framed?: boolean
}) {
  const kind = aiPanelPreviewKindOf(tab)
  return (
    <div
      data-testid={`canvas-ai-preview-${tab}`}
      data-preview-kind={kind}
      aria-hidden="true"
      className={cn('flex h-full min-h-0', framed && 'rounded-lg bg-card p-2')}
    >
      <div className="min-h-0 min-w-0 flex-1">
        <PreviewBody kind={kind} />
      </div>
    </div>
  )
}
