// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import {
  aiPanelPreviewKindOf,
  type CanvasAiPanelPreviewKind as PreviewKind,
} from '@ihui/shared/canvas'
import { cn } from '@/lib/utils'

const CHAT_ROWS: readonly {
  side: 'left' | 'right'
  bubble?: string
  lines: readonly { width: string; strong?: boolean }[]
}[] = [
  { side: 'left', lines: [{ width: '82%', strong: true }, { width: '58%' }] },
  { side: 'right', bubble: '64%', lines: [{ width: '94%', strong: true }, { width: '68%' }] },
  { side: 'left', lines: [{ width: '74%', strong: true }, { width: '46%' }] },
  { side: 'right', bubble: '46%', lines: [{ width: '100%', strong: true }] },
  { side: 'left', lines: [{ width: '66%', strong: true }, { width: '42%' }] },
  { side: 'right', bubble: '58%', lines: [{ width: '88%', strong: true }, { width: '60%' }] },
]

function ChatPreview() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-1.5 rounded-lg bg-card p-2.5">
      <div className="flex min-h-0 flex-1 flex-col justify-between gap-1.5">
        {CHAT_ROWS.map((row, index) =>
          row.side === 'left' ? (
            <div key={index} className="flex shrink-0 items-start gap-2">
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-md border border-line-divider bg-card">
                <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/35" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5 pt-0.5">
                {row.lines.map((line, lineIndex) => (
                  <span
                    key={lineIndex}
                    style={{ width: line.width }}
                    className={cn(
                      'h-1.5 rounded-xs',
                      line.strong ? 'bg-muted-foreground/25' : 'bg-muted-foreground/15',
                    )}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div
              key={index}
              style={{ width: row.bubble }}
              className="ml-auto flex shrink-0 flex-col gap-1.5 rounded-md border border-line-divider bg-card px-2.5 py-1.5"
            >
              {row.lines.map((line, lineIndex) => (
                <span
                  key={lineIndex}
                  style={{ width: line.width }}
                  className={cn(
                    'h-1.5 rounded-xs',
                    line.strong ? 'bg-muted-foreground/25' : 'bg-muted-foreground/15',
                  )}
                />
              ))}
            </div>
          ),
        )}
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
        <span className="h-1.5 w-16 rounded-xs bg-muted-foreground/30" />
        <span className="ml-auto h-1.5 w-8 rounded-xs bg-muted-foreground/15" />
      </div>
      <div className="flex min-h-0 flex-1 items-stretch gap-3">
        <div className="flex h-full max-h-[200px] min-h-[112px] w-[136px] shrink-0 self-center items-center justify-center">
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
        <div className="flex min-h-0 flex-1 flex-col gap-2 self-stretch">
          <span className="h-1.5 w-24 shrink-0 rounded-xs bg-muted-foreground/30" />
          <div className="flex min-h-0 flex-1 flex-col justify-center gap-2.5">
            <span className="h-1.5 w-full rounded-xs bg-muted-foreground/20" />
            <span className="h-1.5 w-5/6 rounded-xs bg-muted-foreground/15" />
            <span className="h-1.5 w-3/5 rounded-xs bg-muted-foreground/15" />
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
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
            className="flex min-h-0 flex-1 items-center gap-2 border-b border-line-divider last:border-b-0"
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
          {[100, 92, 86, 94, 78, 88, 96, 64].map((width, index) => (
            <span
              key={index}
              style={{ width: `${width}%` }}
              className={cn(
                'h-1.5 rounded-xs',
                index === 0 ? 'bg-muted-foreground/20' : 'bg-muted-foreground/15',
              )}
            />
          ))}
        </div>
        <div className="mt-2 flex shrink-0 flex-col gap-1.5 border-t border-line-divider pt-2">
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
      <svg viewBox="0 0 220 168" className="h-full w-full" aria-hidden="true">
        <g
          stroke="currentColor"
          className="text-muted-foreground/25"
          strokeWidth="1.25"
          fill="none"
        >
          <path d="M42 84 L86 38 M42 84 L98 86 M42 84 L88 132 M86 38 L148 58 M98 86 L148 58 M98 86 L156 122 M88 132 L156 122 M148 58 L182 90 M156 122 L182 90" />
        </g>
        <g
          fill="currentColor"
          stroke="currentColor"
          className="text-muted-foreground/40"
          strokeWidth="1.4"
        >
          <circle cx="42" cy="84" r="8" fillOpacity="0.06" />
          <circle cx="86" cy="38" r="10" fillOpacity="0.10" />
          <circle cx="98" cy="86" r="7" fillOpacity="0.06" />
          <circle cx="88" cy="132" r="9" fillOpacity="0.06" />
          <circle cx="148" cy="58" r="9" fillOpacity="0.06" />
          <circle cx="156" cy="122" r="11" fillOpacity="0.10" />
          <circle cx="182" cy="90" r="7" fillOpacity="0.06" />
        </g>
        <g fill="currentColor" className="text-muted-foreground/50">
          <circle cx="42" cy="84" r="2.5" />
          <circle cx="86" cy="38" r="3" />
          <circle cx="98" cy="86" r="2" />
          <circle cx="88" cy="132" r="2.5" />
          <circle cx="148" cy="58" r="2.5" />
          <circle cx="156" cy="122" r="3" />
          <circle cx="182" cy="90" r="2" />
        </g>
      </svg>
    </div>
  )
}

function TeamPreview() {
  return (
    <div className="grid h-full min-h-0 grid-cols-2 grid-rows-3 gap-2 rounded-lg bg-card p-2">
      {[0, 1, 2, 3, 4, 5].map((index) => (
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
          {index === 1 || index === 4 ? (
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
      {[0, 1, 2, 3, 4].map((index) => (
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
              index === 1 || index === 4 ? 'w-[48%]' : index === 2 ? 'w-[62%]' : 'w-[70%]',
            )}
          />
          <span className="ml-auto h-2.5 w-7 shrink-0 rounded-xs border border-line-divider bg-card" />
        </div>
      ))}
    </div>
  )
}

function StackPreview() {
  const layers = [
    { indent: 'ml-6', tone: 'opacity-60' },
    { indent: 'ml-4', tone: 'opacity-80' },
    { indent: 'ml-2', tone: 'opacity-90' },
    { indent: '', tone: '' },
  ]
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      {layers.map((layer, index) => (
        <div
          key={index}
          className={cn(
            'flex min-h-0 flex-1 items-center gap-2 rounded-md border border-line-divider bg-card px-2',
            layer.indent,
            layer.tone,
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
  const bars = [62, 40, 76, 54, 88, 46, 70, 58]
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-3">
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="h-1.5 w-12 rounded-xs bg-muted-foreground/30" />
        <span className="h-1.5 w-8 rounded-xs bg-muted-foreground/15" />
        <span className="ml-auto h-4 w-8 rounded-md border border-line-divider bg-card" />
      </div>
      <div className="relative flex min-h-0 flex-1 items-end justify-between gap-2 border-b border-line-divider pb-1.5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-1.5 top-1 flex flex-col justify-between"
        >
          <span className="h-px w-full bg-line-divider/70" />
          <span className="h-px w-full bg-line-divider/70" />
          <span className="h-px w-full bg-line-divider/70" />
        </div>
        {bars.map((height, index) => (
          <span
            key={index}
            className="relative z-10 flex h-full min-w-0 flex-1 items-end justify-center"
          >
            <span
              style={{ height: `${height}%` }}
              className={cn(
                'block w-2 rounded-t-xs',
                index === 4 ? 'bg-muted-foreground/30' : 'bg-muted-foreground/20',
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
        <span className="h-1.5 w-20 rounded-xs bg-muted-foreground/30" />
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
      <div className="flex min-h-0 flex-1 flex-col rounded-md border border-line-divider bg-card px-2.5">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="flex min-h-0 flex-1 items-center gap-2 border-b border-line-divider last:border-b-0"
          >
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
