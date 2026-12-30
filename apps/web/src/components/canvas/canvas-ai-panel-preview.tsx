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
    <div className="flex h-full flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex items-start gap-2">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-line-divider/70 bg-card">
          <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/30" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 pt-0.5">
          <span className="h-1.5 w-[82%] rounded-xs bg-muted" />
          <span className="h-1.5 w-[58%] rounded-xs bg-muted" />
        </div>
      </div>
      <div className="ml-auto flex w-[66%] flex-col gap-1.5 rounded-md border border-line-divider/70 bg-card px-2.5 py-2">
        <span className="h-1.5 w-full rounded-xs bg-muted-foreground/25" />
        <span className="h-1.5 w-3/4 rounded-xs bg-muted-foreground/15" />
      </div>
      <div className="flex items-start gap-2">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-line-divider/70 bg-card">
          <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/30" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 pt-0.5">
          <span className="h-1.5 w-[74%] rounded-xs bg-muted" />
          <span className="h-1.5 w-[46%] rounded-xs bg-muted" />
        </div>
      </div>
      <div className="mt-auto flex items-center gap-2 rounded-md border border-line-divider/70 bg-card p-1.5">
        <span className="h-2 flex-1 rounded-lg bg-muted" />
        <span className="h-4 w-4 shrink-0 rounded-sm bg-muted-foreground/20" />
      </div>
    </div>
  )
}

function GoalPreview() {
  return (
    <div className="flex h-full items-center justify-center gap-4 rounded-lg bg-card p-3">
      <svg
        viewBox="0 0 120 120"
        className="h-full max-h-[108px] w-auto shrink-0"
        aria-hidden="true"
      >
        <circle
          cx="60"
          cy="60"
          r="44"
          fill="currentColor"
          fillOpacity="0.04"
          className="text-muted-foreground/50"
        />
        <circle
          cx="60"
          cy="60"
          r="29"
          fill="currentColor"
          fillOpacity="0.08"
          className="text-muted-foreground/50"
        />
        <circle
          cx="60"
          cy="60"
          r="15"
          fill="currentColor"
          fillOpacity="0.2"
          className="text-muted-foreground/50"
        />
        <circle cx="60" cy="60" r="5" fill="currentColor" className="text-card" />
        <path
          d="M60 60 L89 31"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="3 4"
          strokeLinecap="round"
          className="text-muted-foreground/35"
        />
        <circle cx="90" cy="30" r="4" fill="currentColor" className="text-muted-foreground/55" />
      </svg>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="h-1.5 w-20 rounded-xs bg-muted-foreground/20" />
        <span className="h-1.5 w-full rounded-xs bg-muted" />
        <span className="h-1.5 w-4/5 rounded-xs bg-muted" />
        <div className="flex gap-1.5 pt-1">
          <span className="h-4 w-10 rounded-md border border-line-divider/70 bg-card" />
          <span className="h-4 w-8 rounded-md border border-line-divider/70 bg-card" />
        </div>
      </div>
    </div>
  )
}

function StepsPreview() {
  return (
    <div className="flex h-full flex-col justify-center gap-2.5 rounded-lg bg-card p-2.5">
      <div className="flex flex-col gap-2 rounded-md border border-line-divider/70 bg-card p-2.5">
        {LINE_WIDTHS.map((width, index) => (
          <div key={width} className="flex items-center gap-2">
            <span
              className={cn(
                'flex h-3 w-3 shrink-0 items-center justify-center rounded-xs border',
                index < 2
                  ? 'border-muted-foreground/25 bg-muted-soft'
                  : 'border-line-divider/80 bg-card',
              )}
            >
              {index < 2 ? <span className="h-1 w-1 rounded-full bg-muted-foreground/40" /> : null}
            </span>
            <span
              className={cn(
                'h-1.5 rounded-xs',
                index < 2 ? 'bg-muted-foreground/20' : 'bg-muted-foreground/10',
                width,
              )}
            />
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 px-0.5">
        <span className="h-1.5 flex-1 overflow-hidden rounded-xs bg-muted">
          <span className="block h-full w-[64%] rounded-xs bg-muted-foreground/25" />
        </span>
        <span className="h-1.5 w-7 rounded-xs bg-muted" />
      </div>
    </div>
  )
}

function DocsPreview() {
  return (
    <div className="flex h-full flex-col justify-center gap-2 rounded-lg bg-card p-2.5">
      <div className="flex flex-1 flex-col justify-center gap-1.5 rounded-md border border-line-divider/70 bg-card p-2.5">
        <div className="flex items-center gap-1.5">
          <span className="h-4 w-4 rounded-md border border-line-divider/70 bg-card" />
          <span className="h-1.5 w-16 rounded-xs bg-muted-foreground/20" />
        </div>
        <span className="h-1.5 w-full rounded-xs bg-muted" />
        <span className="h-1.5 w-4/5 rounded-xs bg-muted" />
      </div>
      <div className="flex items-center gap-2">
        <span className="h-4 w-12 rounded-md border border-line-divider/70 bg-card" />
        <span className="h-4 w-10 rounded-md border border-line-divider/70 bg-card" />
        <span className="h-4 w-8 rounded-md border border-line-divider/70 bg-card" />
      </div>
    </div>
  )
}

function GraphPreview() {
  return (
    <div className="flex h-full items-center justify-center rounded-lg bg-card p-2">
      <svg viewBox="0 0 220 130" className="h-full w-full" aria-hidden="true">
        <g stroke="currentColor" className="text-muted-foreground/20" strokeWidth="1.5" fill="none">
          <path d="M56 65 L104 36 L154 56 L172 96 M104 36 L88 100 M56 65 L88 100" />
        </g>
        <g fill="currentColor" className="text-muted-foreground/55">
          <circle cx="56" cy="65" r="8" opacity="0.45" />
          <circle cx="104" cy="36" r="11" opacity="0.12" />
          <circle cx="154" cy="56" r="9" opacity="0.35" />
          <circle cx="88" cy="100" r="7" opacity="0.2" />
          <circle cx="172" cy="96" r="8" opacity="0.12" />
        </g>
      </svg>
    </div>
  )
}

function TeamPreview() {
  return (
    <div className="grid h-full grid-cols-2 grid-rows-2 gap-2 rounded-lg bg-card p-2">
      {[0, 1, 2, 3].map((index) => (
        <div key={index} className="flex items-center gap-2 rounded-md border border-line-divider/70 bg-card p-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-line-divider/70 bg-card">
            <span className="h-2 w-2 rounded-full bg-muted-foreground/25" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="h-1.5 w-3/4 rounded-xs bg-muted-foreground/20" />
            <span className="h-1.5 w-1/2 rounded-xs bg-muted" />
          </div>
        </div>
      ))}
    </div>
  )
}

function TimelinePreview() {
  return (
    <div className="relative flex h-full flex-col justify-center gap-3 rounded-lg bg-card p-3">
      <span className="absolute bottom-4 left-4 top-4 w-px bg-muted" />
      {[0, 1, 2].map((index) => (
        <div key={index} className="relative z-10 flex items-center gap-2.5">
          <span
            className={cn(
              'h-2.5 w-2.5 shrink-0 rounded-full border',
              index === 0
                ? 'border-transparent bg-muted-foreground/35'
                : 'border-line-divider/80 bg-card',
            )}
          />
          <span
            className={cn(
              'h-1.5 rounded-xs',
              index === 0 ? 'bg-muted-foreground/25' : 'bg-muted',
              index === 1 ? 'w-[62%]' : 'w-[76%]',
            )}
          />
          <span className="ml-auto h-3 w-8 rounded-xs border border-line-divider/70 bg-card" />
        </div>
      ))}
    </div>
  )
}

function StackPreview() {
  return (
    <div className="flex h-full flex-col justify-center gap-1.5 rounded-lg bg-card p-2.5">
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className={cn(
            'flex items-center gap-2 rounded-md border border-line-divider/70 bg-card p-2.5',
            index === 0 && 'ml-4 opacity-70',
            index === 1 && 'ml-2 opacity-85',
          )}
        >
          <span className="h-4 w-4 shrink-0 rounded-md border border-line-divider/70 bg-card" />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="h-1.5 w-1/2 rounded-xs bg-muted-foreground/20" />
            <span className="h-1 w-3/4 rounded-xs bg-muted" />
          </div>
        </div>
      ))}
    </div>
  )
}

function BarsPreview() {
  const bars = [64, 42, 78, 55, 88, 48, 70]
  return (
    <div className="flex h-full flex-col gap-2.5 rounded-lg bg-card p-3">
      <div className="flex items-center gap-1.5">
        <span className="h-1.5 w-12 rounded-xs bg-muted-foreground/20" />
        <span className="h-1.5 w-8 rounded-xs bg-muted" />
      </div>
      <div className="flex min-h-0 flex-1 items-end gap-2 border-t border-line-divider/60 pt-2">
        {bars.map((height, index) => (
          <span
            key={height}
            style={{ height: `${height}%` }}
            className={cn(
              'min-w-0 flex-1 rounded-t-xs',
              index === 4 ? 'bg-muted-foreground/35' : 'bg-muted-foreground/15',
            )}
          />
        ))}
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
    <div className="grid h-full grid-cols-3 gap-2 rounded-lg bg-card p-2">
      {columns.map((column, columnIndex) => (
        <div
          key={columnIndex}
          className="flex min-w-0 flex-col gap-1.5 rounded-md border border-line-divider/70 bg-card p-2"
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
                      ? 'border-muted-foreground/15 bg-muted-soft/40'
                      : 'border-line-divider/60 bg-card',
                  )}
                >
                  <span
                    className={cn(
                      'h-1 w-3/4 rounded-xs',
                      highlight ? 'bg-muted-foreground/25' : 'bg-muted-foreground/15',
                    )}
                  />
                  <span
                    className={cn(
                      'h-1 w-1/2 rounded-xs',
                      highlight ? 'bg-muted-foreground/15' : 'bg-muted-foreground/10',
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
    <div className="flex h-full flex-col justify-center gap-3 rounded-lg bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="h-1.5 w-20 rounded-xs bg-muted-foreground/20" />
        <span className="h-1.5 w-8 rounded-xs bg-muted-foreground/25" />
      </div>
      <div className="flex items-center gap-1.5">
        {[0, 1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            className={cn(
              'h-2.5 min-w-0 flex-1 rounded-xs',
              segment < 3 ? 'bg-muted-foreground/25' : 'bg-muted',
            )}
          />
        ))}
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="h-1.5 w-3/4 rounded-xs bg-muted" />
        <span className="h-1.5 w-1/2 rounded-xs bg-muted" />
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
    <div className="flex h-full flex-col gap-2 rounded-lg bg-card p-3">
      <div className="flex items-start gap-2">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 pt-0.5">
          <span className="h-1.5 w-[82%] rounded-xs bg-muted" />
          <span className="h-1.5 w-[58%] rounded-xs bg-muted" />
        </div>
      </div>
      <div className="ml-auto flex w-[66%] flex-col gap-1.5 rounded-md bg-muted px-2.5 py-2">
        <span className="h-1.5 w-full rounded-xs bg-muted-foreground/35" />
        <span className="h-1.5 w-3/4 rounded-xs bg-muted-foreground/25" />
      </div>
      <div className="flex items-start gap-2">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-muted">
          <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 pt-0.5">
          <span className="h-1.5 w-[74%] rounded-xs bg-muted" />
          <span className="h-1.5 w-[46%] rounded-xs bg-muted" />
        </div>
      </div>
      <div className="mt-auto flex items-center gap-2 rounded-md bg-muted/50 p-1.5">
        <span className="h-2 flex-1 rounded-lg bg-card" />
        <span className="h-4 w-4 shrink-0 rounded-xs bg-muted-foreground/55" />
      </div>
    </div>
  )
}

function GoalPreview() {
  return (
    <div className="flex h-full items-center justify-center gap-4 rounded-lg bg-card p-3">
      <svg
        viewBox="0 0 120 120"
        className="h-full max-h-[108px] w-auto shrink-0"
        aria-hidden="true"
      >
        <circle
          cx="60"
          cy="60"
          r="44"
          fill="currentColor"
          fillOpacity="0.08"
          className="text-muted-foreground/60"
        />
        <circle
          cx="60"
          cy="60"
          r="29"
          fill="currentColor"
          fillOpacity="0.14"
          className="text-muted-foreground/60"
        />
        <circle
          cx="60"
          cy="60"
          r="15"
          fill="currentColor"
          fillOpacity="0.4"
          className="text-muted-foreground/60"
        />
        <circle cx="60" cy="60" r="5" fill="currentColor" className="text-card" />
        <path
          d="M60 60 L89 31"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="3 4"
          strokeLinecap="round"
          className="text-muted-foreground/55"
        />
        <circle cx="90" cy="30" r="5" fill="currentColor" className="text-muted-foreground/70" />
      </svg>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="h-1.5 w-20 rounded-xs bg-muted-foreground/30" />
        <span className="h-1.5 w-full rounded-xs bg-muted" />
        <span className="h-1.5 w-4/5 rounded-xs bg-muted" />
        <div className="flex gap-1.5 pt-1">
          <span className="h-4 w-10 rounded-md bg-muted" />
          <span className="h-4 w-8 rounded-md bg-muted" />
        </div>
      </div>
    </div>
  )
}

function StepsPreview() {
  return (
    <div className="flex h-full flex-col justify-center gap-2.5">
      <div className="flex flex-col gap-2 rounded-md bg-card p-2.5">
        {LINE_WIDTHS.map((width, index) => (
          <div key={width} className="flex items-center gap-2">
            <span
              className={cn(
                'flex h-3 w-3 shrink-0 items-center justify-center rounded-xs',
                index < 2 ? 'bg-muted-foreground/40' : 'bg-muted',
              )}
            >
              {index < 2 ? <span className="h-1 w-1 rounded-full bg-card" /> : null}
            </span>
            <span
              className={cn(
                'h-1.5 rounded-xs',
                index < 2 ? 'bg-muted-foreground/30' : 'bg-muted-foreground/20',
                width,
              )}
            />
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 px-0.5">
        <span className="h-1.5 flex-1 overflow-hidden rounded-xs bg-muted">
          <span className="block h-full w-[64%] rounded-xs bg-muted-foreground/50" />
        </span>
        <span className="h-1.5 w-7 rounded-xs bg-muted" />
      </div>
    </div>
  )
}

function DocsPreview() {
  return (
    <div className="flex h-full flex-col justify-center gap-2">
      <div className="flex flex-1 flex-col justify-center gap-1.5 rounded-lg bg-card p-2.5">
        <div className="flex items-center gap-1.5">
          <span className="h-4 w-4 rounded-md bg-muted" />
          <span className="h-1.5 w-16 rounded-xs bg-muted-foreground/30" />
        </div>
        <span className="h-1.5 w-full rounded-xs bg-muted" />
        <span className="h-1.5 w-4/5 rounded-xs bg-muted" />
      </div>
      <div className="flex items-center gap-2">
        <span className="h-4 w-12 rounded-md bg-card" />
        <span className="h-4 w-10 rounded-md bg-card" />
        <span className="h-4 w-8 rounded-md bg-card" />
      </div>
    </div>
  )
}

function GraphPreview() {
  return (
    <div className="flex h-full items-center justify-center rounded-lg bg-card p-2">
      <svg viewBox="0 0 220 130" className="h-full w-full" aria-hidden="true">
        <g stroke="currentColor" className="text-muted-foreground/25" strokeWidth="1.5" fill="none">
          <path d="M56 65 L104 36 L154 56 L172 96 M104 36 L88 100 M56 65 L88 100" />
        </g>
        <g fill="currentColor" className="text-muted-foreground/70">
          <circle cx="56" cy="65" r="8" opacity="0.5" />
          <circle cx="104" cy="36" r="11" opacity="0.18" />
          <circle cx="154" cy="56" r="9" opacity="0.42" />
          <circle cx="88" cy="100" r="7" opacity="0.28" />
          <circle cx="172" cy="96" r="8" opacity="0.18" />
        </g>
      </svg>
    </div>
  )
}

function TeamPreview() {
  return (
    <div className="grid h-full grid-cols-2 grid-rows-2 gap-2">
      {[0, 1, 2, 3].map((index) => (
        <div key={index} className="flex items-center gap-2 rounded-lg bg-card p-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted">
            <span className="h-2 w-2 rounded-full bg-muted-foreground/45" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="h-1.5 w-3/4 rounded-xs bg-muted-foreground/30" />
            <span className="h-1.5 w-1/2 rounded-xs bg-muted" />
          </div>
        </div>
      ))}
    </div>
  )
}

function TimelinePreview() {
  return (
    <div className="relative flex h-full flex-col justify-center gap-3 rounded-lg bg-card p-3">
      <span className="absolute bottom-4 left-4 top-4 w-px bg-muted" />
      {[0, 1, 2].map((index) => (
        <div key={index} className="relative z-10 flex items-center gap-2.5">
          <span
            className={cn(
              'h-2.5 w-2.5 shrink-0 rounded-full',
              index === 0 ? 'bg-muted-foreground/50' : 'bg-muted',
            )}
          />
          <span
            className={cn(
              'h-1.5 rounded-xs',
              index === 0 ? 'bg-muted-foreground/35' : 'bg-muted',
              index === 1 ? 'w-[62%]' : 'w-[76%]',
            )}
          />
          <span className="ml-auto h-3 w-8 rounded-xs bg-muted" />
        </div>
      ))}
    </div>
  )
}

function StackPreview() {
  return (
    <div className="flex h-full flex-col justify-center gap-1.5">
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className={cn(
            'flex items-center gap-2 rounded-md bg-card p-2.5',
            index === 0 && 'ml-4 opacity-60',
            index === 1 && 'ml-2 opacity-80',
          )}
        >
          <span
            className={cn('h-4 w-4 shrink-0 rounded-md', index === 2 ? 'bg-muted' : 'bg-muted')}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="h-1.5 w-1/2 rounded-xs bg-muted-foreground/30" />
            <span className="h-1 w-3/4 rounded-xs bg-muted" />
          </div>
        </div>
      ))}
    </div>
  )
}

function BarsPreview() {
  const bars = [64, 42, 78, 55, 88, 48, 70]
  return (
    <div className="flex h-full flex-col gap-2.5 rounded-lg bg-card p-3">
      <div className="flex items-center gap-1.5">
        <span className="h-1.5 w-12 rounded-xs bg-muted-foreground/30" />
        <span className="h-1.5 w-8 rounded-xs bg-muted" />
      </div>
      <div className="flex min-h-0 flex-1 items-end gap-2 pt-2">
        {bars.map((height, index) => (
          <span
            key={height}
            style={{ height: `${height}%` }}
            className={cn(
              'min-w-0 flex-1 rounded-xs',
              index === 4 ? 'bg-muted-foreground/55' : 'bg-muted',
            )}
          />
        ))}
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
    <div className="grid h-full grid-cols-3 gap-2">
      {columns.map((column, columnIndex) => (
        <div key={columnIndex} className="flex min-w-0 flex-col gap-1.5 rounded-md bg-card p-2">
          <div className="flex shrink-0 items-center gap-1.5">
            <span
              className={cn(
                'h-1.5 w-1.5 shrink-0 rounded-full',
                column.active ? 'bg-muted-foreground/55' : 'bg-muted-foreground/25',
              )}
            />
            <span className="h-1.5 w-8 rounded-xs bg-muted-foreground/30" />
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-1.5">
            {Array.from({ length: column.cards }).map((_, index) => {
              const highlight = column.active && index === 0
              return (
                <span
                  key={index}
                  className={cn(
                    'flex min-h-0 flex-1 flex-col justify-center gap-1 rounded-xs px-1.5',
                    highlight ? 'bg-muted' : 'bg-muted',
                  )}
                >
                  <span
                    className={cn(
                      'h-1 w-3/4 rounded-xs',
                      highlight ? 'bg-muted-foreground/40' : 'bg-muted-foreground/20',
                    )}
                  />
                  <span
                    className={cn(
                      'h-1 w-1/2 rounded-xs',
                      highlight ? 'bg-muted-foreground/30' : 'bg-muted-foreground/15',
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
    <div className="flex h-full flex-col justify-center gap-3 rounded-lg bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="h-1.5 w-20 rounded-xs bg-muted-foreground/30" />
        <span className="h-1.5 w-8 rounded-xs bg-muted-foreground/35" />
      </div>
      <div className="flex items-center gap-1.5">
        {[0, 1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            className={cn(
              'h-2.5 min-w-0 flex-1 rounded-xs',
              segment < 3 ? 'bg-muted-foreground/45' : 'bg-muted',
            )}
          />
        ))}
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="h-1.5 w-3/4 rounded-xs bg-muted" />
        <span className="h-1.5 w-1/2 rounded-xs bg-muted" />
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
      className={cn('flex h-full min-h-0', framed && 'rounded-lg bg-muted-soft p-2')}
    >
      <div className="min-h-0 min-w-0 flex-1">
        <PreviewBody kind={kind} />
      </div>
    </div>
  )
}
