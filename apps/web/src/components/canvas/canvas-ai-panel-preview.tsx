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
                      line.strong ? 'bg-muted-foreground/35' : 'bg-muted-foreground/22',
                    )}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div
              key={index}
              style={{ width: row.bubble }}
              className="ml-auto flex shrink-0 flex-col gap-1.5 rounded-md border border-line-divider bg-muted-soft/60 px-2.5 py-1.5"
            >
              {row.lines.map((line, lineIndex) => (
                <span
                  key={lineIndex}
                  style={{ width: line.width }}
                  className={cn(
                    'h-1.5 rounded-xs',
                    line.strong ? 'bg-muted-foreground/35' : 'bg-muted-foreground/22',
                  )}
                />
              ))}
            </div>
          ),
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2 rounded-md border border-line-divider bg-card p-1.5">
        <span className="h-2 flex-1 rounded-lg bg-muted-foreground/22" />
        <span className="h-4 w-4 shrink-0 rounded-xs bg-muted-foreground/35" />
      </div>
    </div>
  )
}

function GoalPreview() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-3">
      <div className="flex shrink-0 items-center gap-2">
        <span className="h-4 w-4 shrink-0 rounded-md border border-line-divider bg-card" />
        <span className="h-1.5 w-16 rounded-xs bg-muted-foreground/42" />
        <span className="ml-auto h-1.5 w-8 rounded-xs bg-muted-foreground/22" />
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
              className="text-muted-foreground/22"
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
              className="text-muted-foreground/50"
            />
            <circle
              cx="60"
              cy="60"
              r="31"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="2 5"
              className="text-muted-foreground/35"
            />
            <circle cx="60" cy="60" r="7" fill="currentColor" className="text-muted-foreground/42" />
            <circle cx="60" cy="60" r="3" fill="currentColor" className="text-card" />
            <path
              d="M60 60 L88 32"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="3 4"
              strokeLinecap="round"
              className="text-muted-foreground/50"
            />
            <circle
              cx="88"
              cy="32"
              r="4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="text-muted-foreground/52"
            />
          </svg>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2 self-stretch">
          <span className="h-1.5 w-24 shrink-0 rounded-xs bg-muted-foreground/42" />
          <div className="flex min-h-0 flex-1 flex-col justify-center gap-2.5">
            <span className="h-1.5 w-full rounded-xs bg-muted-foreground/28" />
            <span className="h-1.5 w-5/6 rounded-xs bg-muted-foreground/22" />
            <span className="h-1.5 w-3/5 rounded-xs bg-muted-foreground/22" />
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
        <span className="h-1.5 w-16 rounded-xs bg-muted-foreground/35" />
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
                  ? 'border-muted-foreground/35 bg-muted-soft'
                  : 'border-line-divider bg-card',
              )}
            >
              {index < 2 ? (
                <span className="h-1 w-1 rounded-full bg-muted-foreground/52" />
              ) : index === 2 ? (
                <span className="h-px w-1.5 rounded-xs bg-muted-foreground/35" />
              ) : null}
            </span>
            <span
              className={cn(
                'h-1.5 rounded-xs',
                index < 2 ? 'bg-muted-foreground/28' : 'bg-muted-foreground/22',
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
        <span className="h-1.5 flex-1 overflow-hidden rounded-xs bg-muted-foreground/22">
          <span className="block h-full w-[56%] rounded-xs bg-muted-foreground/42" />
        </span>
        <span className="h-1.5 w-7 rounded-xs bg-muted-foreground/28" />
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
            <span className="h-2 w-1.5 rounded-xs border border-muted-foreground/35" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="h-1.5 w-24 rounded-xs bg-muted-foreground/35" />
            <span className="h-1 w-12 rounded-xs bg-muted-foreground/22" />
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
                index === 0 ? 'bg-muted-foreground/28' : 'bg-muted-foreground/22',
              )}
            />
          ))}
        </div>
        <div className="mt-2 flex shrink-0 flex-col gap-1.5 border-t border-line-divider pt-2">
          <span className="h-1.5 w-[74%] rounded-xs bg-muted-foreground/22" />
          <span className="h-1.5 w-[54%] rounded-xs bg-muted-foreground/22" />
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
          className="text-muted-foreground/35"
          strokeWidth="1.25"
          fill="none"
        >
          <path d="M42 84 L86 38 M42 84 L98 86 M42 84 L88 132 M86 38 L148 58 M98 86 L148 58 M98 86 L156 122 M88 132 L156 122 M148 58 L182 90 M156 122 L182 90" />
        </g>
        <g
          fill="currentColor"
          stroke="currentColor"
          className="text-muted-foreground/50"
          strokeWidth="1.4"
        >
          <circle cx="42" cy="84" r="8" fillOpacity="0.09" />
          <circle cx="86" cy="38" r="10" fillOpacity="0.14" />
          <circle cx="98" cy="86" r="7" fillOpacity="0.09" />
          <circle cx="88" cy="132" r="9" fillOpacity="0.09" />
          <circle cx="148" cy="58" r="9" fillOpacity="0.09" />
          <circle cx="156" cy="122" r="11" fillOpacity="0.14" />
          <circle cx="182" cy="90" r="7" fillOpacity="0.09" />
        </g>
        <g fill="currentColor" className="text-muted-foreground/55">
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
            <span className="h-2 w-2 rounded-full bg-muted-foreground/42" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="h-1.5 w-3/4 rounded-xs bg-muted-foreground/35" />
            <span className="h-1.5 w-1/2 rounded-xs bg-muted-foreground/22" />
          </div>
          {index === 1 || index === 4 ? (
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground/42" />
          ) : null}
        </div>
      ))}
    </div>
  )
}

function TimelinePreview() {
  return (
    <div className="relative flex h-full min-h-0 flex-col justify-between rounded-lg bg-card p-3">
      <span className="absolute bottom-4 left-[17px] top-4 w-px bg-muted-foreground/22" />
      {[0, 1, 2, 3, 4].map((index) => (
        <div key={index} className="relative z-10 flex items-center gap-2.5">
          <span
            className={cn(
              'h-2.5 w-2.5 shrink-0 rounded-full border',
              index === 0
                ? 'border-transparent bg-muted-foreground/50'
                : 'border-line-divider bg-card',
            )}
          />
          <span
            className={cn(
              'h-1.5 rounded-xs',
              index === 0 ? 'bg-muted-foreground/35' : 'bg-muted-foreground/22',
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
            <span className="h-1.5 w-1/2 rounded-xs bg-muted-foreground/35" />
            <span className="h-1.5 w-3/4 rounded-xs bg-muted-foreground/22" />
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
        <span className="h-1.5 w-12 rounded-xs bg-muted-foreground/42" />
        <span className="h-1.5 w-8 rounded-xs bg-muted-foreground/22" />
        <span className="ml-auto h-4 w-8 rounded-md border border-line-divider bg-card" />
      </div>
      <div className="relative flex min-h-0 flex-1 items-end justify-between gap-2 border-b border-line-divider pb-1.5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-1.5 top-1 flex flex-col justify-between"
        >
          <span className="h-px w-full bg-line-divider" />
          <span className="h-px w-full bg-line-divider" />
          <span className="h-px w-full bg-line-divider" />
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
                index === 4 ? 'bg-muted-foreground/42' : 'bg-muted-foreground/28',
              )}
            />
          </span>
        ))}
      </div>
      <div className="flex shrink-0 items-center justify-between">
        <span className="h-1 w-5 rounded-xs bg-muted-foreground/22" />
        <span className="h-1 w-4 rounded-xs bg-muted-foreground/22" />
        <span className="h-1 w-6 rounded-xs bg-muted-foreground/22" />
        <span className="h-1 w-4 rounded-xs bg-muted-foreground/22" />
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
                column.active ? 'bg-muted-foreground/50' : 'bg-muted-foreground/28',
              )}
            />
            <span className="h-1.5 w-8 rounded-xs bg-muted-foreground/28" />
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
                      ? 'border-muted-foreground/28 bg-muted-soft'
                      : 'border-line-divider bg-card',
                  )}
                >
                  <span
                    className={cn(
                      'h-1 w-3/4 rounded-xs',
                      highlight ? 'bg-muted-foreground/42' : 'bg-muted-foreground/22',
                    )}
                  />
                  <span
                    className={cn(
                      'h-1 w-1/2 rounded-xs',
                      highlight ? 'bg-muted-foreground/28' : 'bg-muted-foreground/22',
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
        <span className="h-1.5 w-20 rounded-xs bg-muted-foreground/42" />
        <span className="h-4 w-9 rounded-md border border-line-divider bg-card" />
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {[0, 1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            className={cn(
              'h-2 min-w-0 flex-1 rounded-xs',
              segment < 3 ? 'bg-muted-foreground/42' : 'bg-muted-foreground/22',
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
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground/35" />
            <span
              className={cn(
                'h-1.5 rounded-xs bg-muted-foreground/22',
                index === 1 ? 'w-[54%]' : index === 3 ? 'w-[48%]' : 'w-[68%]',
              )}
            />
            <span className="ml-auto h-1.5 w-5 shrink-0 rounded-xs bg-muted-foreground/28" />
          </div>
        ))}
      </div>
      <div className="flex shrink-0 flex-col gap-1.5">
        <span className="h-1.5 w-3/4 rounded-xs bg-muted-foreground/22" />
        <span className="h-1.5 w-1/2 rounded-xs bg-muted-foreground/22" />
      </div>
    </div>
  )
}


type BarTone = 'faint' | 'soft' | 'mid' | 'strong' | 'bold'

const BAR_TONE: Record<BarTone, string> = {
  faint: 'bg-muted-foreground/22',
  soft: 'bg-muted-foreground/28',
  mid: 'bg-muted-foreground/35',
  strong: 'bg-muted-foreground/42',
  bold: 'bg-muted-foreground/50',
}

function Bar({
  width,
  tone = 'faint',
  h = 'h-1.5',
  className,
}: {
  width?: number
  tone?: BarTone
  h?: string
  className?: string
}) {
  return (
    <span
      aria-hidden="true"
      style={width === undefined ? undefined : { width: `${width}%` }}
      className={cn('block shrink-0 rounded-xs', h, BAR_TONE[tone], className)}
    />
  )
}

function FolderGlyph({ active = false }: { active?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative block h-2.5 w-3.5 shrink-0 rounded-xs border',
        active ? 'border-muted-foreground/35 bg-card' : 'border-muted-foreground/25 bg-muted-soft',
      )}
    >
      <span className="absolute -top-1 left-0 h-1 w-1.5 rounded-t-xs border border-b-0 border-muted-foreground/28 bg-muted-soft" />
    </span>
  )
}

function PlanPreview() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex shrink-0 items-center gap-2 px-0.5">
        <Bar width={22} tone="strong" />
        <Bar width={13} tone="faint" />
        <span className="ml-auto h-4 w-9 rounded-md border border-line-divider bg-card" />
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col gap-1.5">
        <span className="absolute bottom-4 left-[13px] top-4 w-px bg-line-divider" />
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className={cn(
              'relative flex min-h-0 flex-1 items-center gap-2 rounded-md border px-1.5',
              index === 1
                ? 'border-muted-foreground/22 bg-muted-soft/55'
                : 'border-line-divider bg-card',
            )}
          >
            <span
              className={cn(
                'relative z-10 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border bg-card',
                index <= 1 ? 'border-muted-foreground/35' : 'border-line-divider',
              )}
            >
              <span
                className={cn(
                  'h-1 w-1 rounded-full',
                  index <= 1 ? 'bg-muted-foreground/42' : 'bg-muted-foreground/22',
                )}
              />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Bar
                width={index === 1 ? 58 : index === 2 ? 46 : 52}
                tone={index === 1 ? 'strong' : 'soft'}
              />
              <Bar width={index === 1 ? 76 : index === 2 ? 62 : 68} tone="faint" />
            </div>
            <span className="h-3 w-5 shrink-0 rounded-xs border border-line-divider bg-card" />
          </div>
        ))}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="h-5 flex-1 rounded-md border border-line-divider bg-card" />
        <span className="h-5 w-14 rounded-md bg-muted-soft" />
      </div>
    </div>
  )
}

function UnifiedPreview() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex shrink-0 items-center gap-2">
        <Bar width={24} tone="strong" />
        <span className="ml-auto flex items-center gap-1">
          <span className="h-4 w-10 rounded-md bg-muted-soft" />
          <span className="h-4 w-6 rounded-md border border-line-divider bg-card" />
        </span>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[1.35fr_1fr] gap-2">
        <div className="flex min-h-0 flex-col gap-1.5 rounded-md border border-line-divider bg-card p-1.5">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className={cn(
                'flex min-h-0 flex-1 items-center gap-1.5 rounded-sm px-1',
                index === 0 && 'bg-muted-soft/60',
              )}
            >
              <span
                className={cn(
                  'h-2 w-2 shrink-0 rounded-full border',
                  index === 0
                    ? 'border-muted-foreground/35 bg-muted-soft'
                    : 'border-line-divider bg-card',
                )}
              />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <Bar
                  width={index === 0 ? 78 : index === 1 ? 62 : 70}
                  tone={index === 0 ? 'mid' : 'soft'}
                  h="h-1"
                />
                <Bar width={index === 0 ? 52 : 44} tone="faint" h="h-1" />
              </div>
              <span className="h-2.5 w-5 rounded-xs bg-muted-soft" />
            </div>
          ))}
        </div>
        <div className="flex min-h-0 flex-col gap-1.5">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className="flex min-h-0 flex-1 flex-col justify-center gap-1.5 rounded-md border border-line-divider bg-card p-1.5"
            >
              <Bar width={30} tone="mid" h="h-1" />
              <Bar width={index === 1 ? 55 : 72} tone="faint" h="h-1" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function SpecPreview() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex min-h-0 flex-1 flex-col rounded-md border border-line-divider bg-card p-2.5">
        <div className="flex shrink-0 items-center gap-2">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-line-divider bg-card">
            <span className="h-2.5 w-2 rounded-xs border border-muted-foreground/35" />
          </span>
          <Bar width={30} tone="strong" />
          <span className="ml-auto h-3 w-8 rounded-md bg-muted-soft" />
        </div>
        <div className="mt-2 flex min-h-0 flex-1 flex-col justify-between">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className={cn(
                'flex flex-col gap-1.5',
                index < 2 && 'border-b border-line-divider pb-1.5',
              )}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className={cn(
                    'flex h-3 w-3 shrink-0 items-center justify-center rounded-xs border',
                    index === 0
                      ? 'border-muted-foreground/28 bg-muted-soft'
                      : 'border-line-divider bg-card',
                  )}
                >
                  <span className="h-1 w-1 rounded-full bg-muted-foreground/35" />
                </span>
                <Bar
                  width={index === 0 ? 40 : index === 1 ? 34 : 38}
                  tone={index === 0 ? 'strong' : 'mid'}
                  h="h-1"
                />
              </div>
              <div className="flex flex-col gap-1 pl-4">
                <Bar
                  width={index === 0 ? 92 : index === 1 ? 86 : 78}
                  tone="faint"
                  h="h-1"
                />
                <Bar width={index === 0 ? 70 : index === 1 ? 58 : 64} tone="faint" h="h-1" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="h-4 w-12 rounded-md border border-line-divider bg-card" />
        <span className="h-4 w-9 rounded-md border border-line-divider bg-card" />
        <span className="ml-auto h-4 w-8 rounded-md bg-muted-soft" />
      </div>
    </div>
  )
}

function WikiPreview() {
  return (
    <div className="grid h-full min-h-0 grid-cols-[84px_1fr] gap-2 rounded-lg bg-card p-2.5">
      <div className="flex min-h-0 flex-col gap-1.5 rounded-md border border-line-divider bg-card p-1.5">
        <div className="flex shrink-0 items-center gap-1.5 px-1 py-1">
          <span className="h-4 w-4 shrink-0 rounded-md border border-line-divider bg-card" />
          <span className="block h-1 w-8 rounded-xs bg-muted-foreground/28" />
        </div>
        {[0, 1, 2, 3, 4].map((index) => (
          <div
            key={index}
            className={cn(
              'flex items-center gap-1.5 rounded-xs px-1 py-0.5',
              index === 1 && 'bg-muted-soft/70',
              index === 2 && 'pl-3',
              index === 3 && 'pl-3',
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 shrink-0 rounded-xs',
                index === 1 ? 'bg-muted-foreground/42' : 'bg-muted-foreground/22',
              )}
            />
            <Bar
              width={index === 1 ? 78 : index === 2 ? 60 : index === 3 ? 66 : index === 0 ? 70 : 52}
              tone={index === 1 ? 'strong' : 'faint'}
              h="h-1"
            />
          </div>
        ))}
        <div className="mt-auto border-t border-line-divider pt-1.5">
          <Bar width={54} tone="faint" h="h-1" />
        </div>
      </div>
      <div className="flex min-h-0 flex-col gap-2 rounded-md border border-line-divider bg-card p-2.5">
        <div className="flex shrink-0 items-center justify-between gap-2">
          <Bar width={46} tone="strong" />
          <span className="h-3 w-8 rounded-md border border-line-divider bg-card" />
        </div>
        <div className="flex min-h-0 flex-1 flex-col justify-between">
          {[94, 88, 82, 90, 72].map((width, index) => (
            <Bar key={index} width={width} tone="faint" h="h-1" />
          ))}
        </div>
        <div className="flex shrink-0 flex-col gap-1 rounded-sm border-l-2 border-line-divider bg-muted-soft/50 px-2 py-1.5">
          <Bar width={72} tone="soft" h="h-1" />
          <Bar width={48} tone="faint" h="h-1" />
        </div>
      </div>
    </div>
  )
}

function HooksPreview() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex shrink-0 items-center gap-2">
        <Bar width={22} tone="strong" />
        <span className="ml-auto h-4 w-12 rounded-md border border-line-divider bg-card" />
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-1.5">
        {[0, 1, 2, 3].map((index) => {
          const on = index === 0 || index === 2
          return (
            <div
              key={index}
              className={cn(
                'flex min-h-0 flex-1 items-center gap-2 rounded-md border px-2',
                index === 0
                  ? 'border-muted-foreground/22 bg-muted-soft/50'
                  : 'border-line-divider bg-card',
              )}
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-line-divider bg-card">
                <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/35" />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <Bar
                  width={index === 0 ? 52 : index === 1 ? 44 : index === 2 ? 60 : 38}
                  tone={index === 0 ? 'mid' : 'soft'}
                  h="h-1"
                />
                <Bar
                  width={index === 0 ? 74 : index === 1 ? 60 : index === 2 ? 82 : 54}
                  tone="faint"
                  h="h-1"
                />
              </div>
              <span
                className={cn(
                  'flex h-3 w-6 shrink-0 items-center rounded-full border p-0.5',
                  on
                    ? 'justify-end border-muted-foreground/28 bg-muted-soft'
                    : 'justify-start border-line-divider bg-card',
                )}
              >
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    on ? 'bg-muted-foreground/42' : 'bg-muted-foreground/22',
                  )}
                />
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function IntegrationsPreview() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex shrink-0 items-center gap-2">
        <Bar width={20} tone="strong" />
        <span className="ml-auto h-4 w-7 rounded-md bg-muted-soft" />
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-2 gap-2">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <div
            key={index}
            className={cn(
              'relative flex min-h-0 flex-col items-center justify-center gap-1.5 rounded-md border p-1.5',
              index === 1
                ? 'border-muted-foreground/22 bg-muted-soft/45'
                : 'border-line-divider bg-card',
            )}
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-md border border-line-divider bg-card">
              <span
                className={cn(
                  'h-2 w-2 rounded-xs',
                  index === 1 ? 'bg-muted-foreground/42' : 'bg-muted-foreground/28',
                )}
              />
            </span>
            <Bar width={index === 4 ? 42 : 52} tone={index === 1 ? 'mid' : 'soft'} h="h-1" />
            {(index === 1 || index === 4) && (
              <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-muted-foreground/42" />
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function WorkspacePreview() {
  const rows = [
    { indent: '', folder: true, width: 52, active: true },
    { indent: 'pl-4', folder: false, width: 64, active: false },
    { indent: 'pl-4', folder: true, width: 44, active: false },
    { indent: 'pl-8', folder: false, width: 56, active: false },
    { indent: 'pl-8', folder: false, width: 48, active: false },
    { indent: 'pl-4', folder: false, width: 58, active: false },
  ]
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex shrink-0 items-center gap-2">
        <span className="flex h-5 min-w-0 flex-1 items-center gap-1.5 rounded-md border border-line-divider bg-card px-1.5">
          <FolderGlyph />
          <span className="block h-1 w-9 rounded-xs bg-muted-foreground/28" />
        </span>
        <span className="h-5 w-5 shrink-0 rounded-md border border-line-divider bg-card" />
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-1 rounded-md border border-line-divider bg-card p-1.5">
        {rows.map((row, index) => (
          <div
            key={index}
            className={cn(
              'flex min-h-0 flex-1 items-center gap-1.5 rounded-xs px-1',
              row.indent,
              row.active && 'bg-muted-soft/70',
            )}
          >
            {row.folder ? (
              <FolderGlyph active={row.active} />
            ) : (
              <span className="block h-3 w-2.5 shrink-0 rounded-xs border border-muted-foreground/25 bg-card" />
            )}
            <Bar width={row.width} tone={row.active ? 'strong' : 'faint'} h="h-1" />
            {row.active && (
              <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground/35" />
            )}
          </div>
        ))}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="h-4 w-11 rounded-md bg-muted-soft" />
        <span className="h-4 w-9 rounded-md border border-line-divider bg-card" />
        <span className="ml-auto h-4 w-7 rounded-md border border-line-divider bg-card" />
      </div>
    </div>
  )
}

function AgentPlatformPreview() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex shrink-0 items-center gap-2 rounded-md border border-muted-foreground/22 bg-muted-soft/50 p-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line-divider bg-card">
          <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/42" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Bar width={42} tone="strong" />
          <Bar width={64} tone="faint" h="h-1" />
        </div>
        <span className="h-4 w-4 shrink-0 rounded-md border border-line-divider bg-card" />
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-2">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="flex min-h-0 items-center gap-2 rounded-md border border-line-divider bg-card p-1.5"
          >
            <span
              className={cn(
                'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-line-divider bg-card',
                index === 0 && 'bg-muted-soft',
              )}
            >
              <span className="h-1.5 w-1.5 rounded-xs bg-muted-foreground/35" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <Bar
                width={index === 0 ? 76 : index === 1 ? 60 : index === 2 ? 68 : 52}
                tone={index === 0 ? 'mid' : 'soft'}
                h="h-1"
              />
              <Bar width={index === 0 ? 48 : 40} tone="faint" h="h-1" />
            </div>
          </div>
        ))}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="h-4 w-12 rounded-md border border-line-divider bg-card" />
        <span className="h-4 w-8 rounded-md border border-line-divider bg-card" />
        <span className="ml-auto h-4 w-10 rounded-md bg-muted-soft" />
      </div>
    </div>
  )
}

function BackgroundPreview() {
  const rows = [
    { width: 68, tone: 'strong' as const, progress: 58 },
    { width: 44, tone: 'mid' as const, progress: 34 },
    { width: 82, tone: 'strong' as const, progress: 76 },
  ]
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex shrink-0 items-center gap-2">
        <Bar width={20} tone="strong" />
        <span className="ml-auto h-4 w-9 rounded-md border border-line-divider bg-card" />
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-2">
        {rows.map((row, index) => (
          <div
            key={index}
            className="flex min-h-0 flex-1 flex-col justify-center gap-2 rounded-md border border-line-divider bg-card p-2"
          >
            <div className="flex items-center gap-2">
              <span className="relative h-4 w-4 shrink-0 rounded-full border-2 border-line-divider">
                <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-muted-foreground/42" />
              </span>
              <Bar width={row.width} tone={row.tone} />
              <span className="ml-auto h-3 w-6 shrink-0 rounded-md bg-muted-soft" />
            </div>
            <div className="h-1 w-full overflow-hidden rounded-full bg-muted-foreground/22">
              <span
                className="block h-full rounded-full bg-muted-foreground/42"
                style={{ width: `${row.progress}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function SwarmPreview() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex shrink-0 items-center gap-2">
        <Bar width={22} tone="strong" />
        <span className="ml-auto h-4 w-8 rounded-md bg-muted-soft" />
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center rounded-md border border-line-divider bg-card p-2">
        <svg viewBox="0 0 220 132" className="h-full w-full" aria-hidden="true">
          <circle
            cx="110"
            cy="66"
            r="48"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="2 5"
            className="text-muted-foreground/28"
          />
          <g stroke="currentColor" strokeWidth="1.25" className="text-muted-foreground/28">
            <path d="M110 66 L110 20 M110 66 L152 39 M110 66 L152 93 M110 66 L110 112 M110 66 L68 93 M110 66 L68 39" />
          </g>
          <g
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="1.4"
            className="text-muted-foreground/42"
          >
            <circle cx="110" cy="20" r="6" fillOpacity="0.09" />
            <circle cx="152" cy="39" r="7" fillOpacity="0.14" />
            <circle cx="152" cy="93" r="6" fillOpacity="0.09" />
            <circle cx="110" cy="112" r="7" fillOpacity="0.09" />
            <circle cx="68" cy="93" r="6" fillOpacity="0.09" />
            <circle cx="68" cy="39" r="7" fillOpacity="0.14" />
          </g>
          <g fill="currentColor" className="text-muted-foreground/52">
            <circle cx="110" cy="20" r="2" />
            <circle cx="152" cy="39" r="2.5" />
            <circle cx="152" cy="93" r="2" />
            <circle cx="110" cy="112" r="2.5" />
            <circle cx="68" cy="93" r="2" />
            <circle cx="68" cy="39" r="2.5" />
          </g>
          <circle
            cx="110"
            cy="66"
            r="14"
            fill="currentColor"
            fillOpacity="0.12"
            stroke="currentColor"
            strokeWidth="1.5"
            className="text-muted-foreground/45"
          />
          <circle cx="110" cy="66" r="3.5" fill="currentColor" className="text-muted-foreground/55" />
        </svg>
      </div>
      <div className="grid shrink-0 grid-cols-3 gap-2">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="flex items-center gap-1.5 rounded-md border border-line-divider bg-card px-1.5 py-1"
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground/35" />
            <span
              className={cn(
                'block h-1 rounded-xs bg-muted-foreground/28',
                index === 0 ? 'w-8' : index === 1 ? 'w-6' : 'w-5',
              )}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

function OrchestrationPreview() {
  const stages = [
    { cards: 2, active: false },
    { cards: 3, active: true },
    { cards: 2, active: false },
  ]
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex shrink-0 items-center gap-2">
        <Bar width={26} tone="strong" />
        <span className="ml-auto h-4 w-9 rounded-md border border-line-divider bg-card" />
      </div>
      <div className="flex min-h-0 flex-1 items-stretch gap-1">
        {stages.map((stage, columnIndex) => (
          <div key={columnIndex} className="flex min-h-0 flex-1 items-stretch gap-1">
            <div className="flex min-h-0 flex-1 flex-col gap-1.5 rounded-md border border-line-divider bg-card p-1.5">
              <div className="flex shrink-0 items-center gap-1.5">
                <span
                  className={cn(
                    'h-1.5 w-1.5 shrink-0 rounded-full',
                    stage.active ? 'bg-muted-foreground/45' : 'bg-muted-foreground/28',
                  )}
                />
                <Bar width={42} tone={stage.active ? 'mid' : 'soft'} h="h-1" />
              </div>
              <div className="flex min-h-0 flex-1 flex-col gap-1.5">
                {Array.from({ length: stage.cards }).map((_, index) => (
                  <span
                    key={index}
                    className={cn(
                      'flex min-h-0 flex-1 flex-col justify-center gap-1 rounded-sm border px-1.5',
                      stage.active && index === 0
                        ? 'border-muted-foreground/22 bg-muted-soft/60'
                        : 'border-line-divider bg-card',
                    )}
                  >
                    <Bar
                      width={index === 0 ? 72 : index === 1 ? 58 : 66}
                      tone={stage.active && index === 0 ? 'mid' : 'faint'}
                      h="h-1"
                    />
                    <Bar width={index === 0 ? 44 : 36} tone="faint" h="h-1" />
                  </span>
                ))}
              </div>
            </div>
            {columnIndex < stages.length - 1 && (
              <div className="flex shrink-0 items-center justify-center">
                <span className="h-1.5 w-1.5 rotate-45 border-r border-t border-muted-foreground/35" />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

function RoutinesPreview() {
  const active = new Set([2, 5, 9, 13, 17, 22, 24])
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex shrink-0 items-center gap-2">
        <Bar width={22} tone="strong" />
        <span className="ml-auto flex items-center gap-1">
          <span className="h-3.5 w-3.5 rounded-md border border-line-divider bg-card" />
          <span className="h-4 w-8 rounded-md bg-muted-soft" />
        </span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-1.5 rounded-md border border-line-divider bg-card p-2">
        <div className="grid shrink-0 grid-cols-7 gap-1.5">
          {Array.from({ length: 7 }).map((_, index) => (
            <span
              key={index}
              className="mx-auto block h-1 w-3 rounded-xs bg-muted-foreground/22"
            />
          ))}
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-4 gap-1.5">
          {Array.from({ length: 28 }).map((_, index) => (
            <span
              key={index}
              className={cn(
                'flex min-h-0 items-center justify-center rounded-xs border',
                active.has(index)
                  ? 'border-muted-foreground/22 bg-muted-soft'
                  : 'border-line-divider bg-card',
              )}
            >
              {active.has(index) && (
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    index === 13 ? 'bg-muted-foreground/45' : 'bg-muted-foreground/35',
                  )}
                />
              )}
            </span>
          ))}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/35" />
          <span className="block h-1 w-8 rounded-xs bg-muted-foreground/28" />
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full border border-line-divider bg-card" />
          <span className="block h-1 w-5 rounded-xs bg-muted-foreground/22" />
        </span>
        <span className="ml-auto h-4 w-9 rounded-md border border-line-divider bg-card" />
      </div>
    </div>
  )
}

function RuntimePreview() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex shrink-0 items-center gap-2">
        <Bar width={24} tone="strong" />
        <span className="ml-auto flex items-center gap-1.5 rounded-full border border-line-divider bg-card px-1.5 py-1">
          <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/42" />
          <span className="block h-1 w-6 rounded-xs bg-muted-foreground/28" />
        </span>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-2">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className={cn(
              'flex min-h-0 flex-col justify-between gap-2 rounded-md border p-2',
              index === 0
                ? 'border-muted-foreground/22 bg-muted-soft/50'
                : 'border-line-divider bg-card',
            )}
          >
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  'h-2 w-2 shrink-0 rounded-full',
                  index === 0
                    ? 'bg-muted-foreground/42'
                    : 'border border-muted-foreground/28 bg-card',
                )}
              />
              <Bar
                width={index === 0 ? 54 : index === 1 ? 46 : index === 2 ? 58 : 42}
                tone={index === 0 ? 'strong' : 'soft'}
                h="h-1"
              />
            </div>
            <div className="flex min-h-0 flex-1 flex-col justify-center gap-1.5">
              <Bar
                width={index === 0 ? 86 : index === 1 ? 72 : index === 2 ? 80 : 64}
                tone="faint"
                h="h-1"
              />
              <Bar
                width={index === 0 ? 58 : index === 1 ? 44 : index === 2 ? 50 : 38}
                tone="faint"
                h="h-1"
              />
            </div>
            <div className="h-1 w-full overflow-hidden rounded-full bg-muted-foreground/22">
              <span
                className="block h-full rounded-full bg-muted-foreground/42"
                style={{ width: `${index === 0 ? 72 : index === 1 ? 44 : index === 2 ? 58 : 32}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="flex shrink-0 items-center gap-2 rounded-md border border-line-divider bg-card p-1.5">
        <span className="flex h-4 w-4 items-center justify-center rounded-xs border border-line-divider bg-card">
          <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/35" />
        </span>
        <Bar width={36} tone="soft" h="h-1" />
        <span className="ml-auto h-4 w-10 rounded-md bg-muted-soft" />
      </div>
    </div>
  )
}

function InspectorPreview() {
  const rows = [
    { indent: 'pl-0', width: 84, tone: 'soft' as const },
    { indent: 'pl-3', width: 62, tone: 'faint' as const },
    { indent: 'pl-3', width: 74, tone: 'faint' as const },
    { indent: 'pl-6', width: 52, tone: 'faint' as const },
    { indent: 'pl-0', width: 70, tone: 'soft' as const },
    { indent: 'pl-3', width: 58, tone: 'faint' as const },
  ]
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex shrink-0 items-center gap-2">
        <Bar width={22} tone="strong" />
        <span className="ml-auto flex items-center gap-1">
          <span className="h-4 w-8 rounded-md bg-muted-soft" />
          <span className="h-4 w-8 rounded-md border border-line-divider bg-card" />
        </span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-between rounded-md border border-line-divider bg-card p-2">
        {rows.map((row, index) => (
          <div key={index} className={cn('flex min-h-0 flex-1 items-center gap-2', row.indent)}>
            <span className="block h-1 w-4 shrink-0 rounded-xs bg-muted-foreground/22" />
            <Bar width={row.width} tone={row.tone} h="h-1" />
            {index === 4 && (
              <span className="ml-auto block h-2 w-1 shrink-0 rounded-xs bg-muted-foreground/35" />
            )}
          </div>
        ))}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="h-4 w-10 rounded-md border border-line-divider bg-card" />
        <span className="h-4 w-7 rounded-md border border-line-divider bg-card" />
        <span className="h-4 w-12 rounded-md bg-muted-soft" />
      </div>
    </div>
  )
}

function AtomicRollbackPreview() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex shrink-0 items-center gap-2">
        <Bar width={28} tone="strong" />
        <span className="ml-auto h-4 w-10 rounded-md border border-line-divider bg-card" />
      </div>
      <div className="flex min-h-0 flex-1 items-stretch gap-2">
        <div className="flex w-4 shrink-0 flex-col items-center py-2">
          <svg
            viewBox="0 0 16 16"
            className="h-4 w-4 text-muted-foreground/42"
            aria-hidden="true"
          >
            <path
              d="M8 13 V4 M4.5 7.5 L8 4 L11.5 7.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="mt-1.5 w-px flex-1 bg-muted-foreground/22" />
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-1.5">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              className={cn(
                'flex min-h-0 flex-1 items-center gap-2 rounded-md border px-2',
                index === 0
                  ? 'border-muted-foreground/22 bg-muted-soft/60'
                  : 'border-line-divider bg-card',
              )}
            >
              <span
                className={cn(
                  'flex h-4 w-4 shrink-0 items-center justify-center rounded-md border bg-card',
                  index === 0 ? 'border-muted-foreground/28' : 'border-line-divider',
                )}
              >
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-xs',
                    index === 0 ? 'bg-muted-foreground/42' : 'bg-muted-foreground/22',
                  )}
                />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <Bar
                  width={index === 0 ? 48 : index === 1 ? 38 : 44}
                  tone={index === 0 ? 'strong' : 'soft'}
                  h="h-1"
                />
                <Bar
                  width={index === 0 ? 70 : index === 1 ? 58 : 64}
                  tone="faint"
                  h="h-1"
                />
              </div>
              <span className="h-3 w-5 shrink-0 rounded-xs border border-line-divider bg-card" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function WorldsPreview() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex shrink-0 items-center gap-2">
        <Bar width={24} tone="strong" />
        <span className="ml-auto h-4 w-8 rounded-md bg-muted-soft" />
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col justify-between rounded-md border border-line-divider bg-card p-2 pl-8">
        <svg
          viewBox="0 0 24 120"
          preserveAspectRatio="none"
          className="absolute bottom-2 left-2 top-2 w-5 text-muted-foreground/35"
          aria-hidden="true"
        >
          <path
            d="M2 60 C12 60 10 16 22 16 M2 60 L22 60 M2 60 C12 60 10 104 22 104"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
          />
          <circle cx="2" cy="60" r="2.5" fill="currentColor" />
        </svg>
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className={cn(
              'relative z-10 flex min-h-0 flex-1 items-center gap-2 rounded-md border px-2',
              index === 1
                ? 'border-muted-foreground/22 bg-muted-soft/60'
                : 'border-line-divider bg-card',
            )}
          >
            <span
              className={cn(
                'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border bg-card',
                index === 1 ? 'border-muted-foreground/35' : 'border-line-divider',
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  index === 1 ? 'bg-muted-foreground/42' : 'bg-muted-foreground/22',
                )}
              />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <Bar
                width={index === 1 ? 52 : index === 0 ? 46 : 40}
                tone={index === 1 ? 'strong' : 'soft'}
                h="h-1"
              />
              <Bar
                width={index === 1 ? 74 : index === 0 ? 64 : 56}
                tone="faint"
                h="h-1"
              />
            </div>
            <span className="h-3 w-6 shrink-0 rounded-full border border-line-divider bg-card" />
          </div>
        ))}
      </div>
    </div>
  )
}

function BestOfPreview() {
  return (
    <div className="flex h-full min-h-0 flex-col gap-2 rounded-lg bg-card p-2.5">
      <div className="flex shrink-0 items-center gap-2">
        <Bar width={22} tone="strong" />
        <span className="ml-auto h-4 w-12 rounded-md border border-line-divider bg-card" />
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-2">
        {[0, 1, 2, 3].map((index) => {
          const best = index === 1
          return (
            <div
              key={index}
              className={cn(
                'relative flex min-h-0 flex-col justify-between rounded-md border p-2',
                best
                  ? 'border-muted-foreground/22 bg-muted-soft/55'
                  : 'border-line-divider bg-card',
              )}
            >
              <div className="flex items-center gap-1.5">
                <span
                  className={cn(
                    'h-2 w-2 shrink-0 rounded-full border',
                    best
                      ? 'border-muted-foreground/35 bg-muted-soft'
                      : 'border-line-divider bg-card',
                  )}
                />
                <Bar
                  width={index === 0 ? 48 : index === 1 ? 58 : index === 2 ? 44 : 52}
                  tone={best ? 'strong' : 'soft'}
                  h="h-1"
                />
              </div>
              <div className="flex flex-col gap-1">
                <Bar
                  width={index === 0 ? 82 : index === 1 ? 90 : index === 2 ? 74 : 80}
                  tone="faint"
                  h="h-1"
                />
                <Bar
                  width={index === 0 ? 54 : index === 1 ? 66 : index === 2 ? 48 : 58}
                  tone="faint"
                  h="h-1"
                />
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-muted-foreground/22">
                <span
                  className="block h-full rounded-full bg-muted-foreground/42"
                  style={{
                    width: `${index === 0 ? 64 : index === 1 ? 88 : index === 2 ? 52 : 70}%`,
                  }}
                />
              </div>
              {best && (
                <span className="absolute right-2 top-2 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-muted-foreground/28 bg-card">
                  <span className="h-1 w-1 rounded-full bg-muted-foreground/45" />
                </span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function PreviewBody({ tab, kind }: { tab: string; kind: PreviewKind }) {
  if (tab === 'plan') return <PlanPreview />
  if (tab === 'unified') return <UnifiedPreview />
  if (tab === 'spec') return <SpecPreview />
  if (tab === 'wiki') return <WikiPreview />
  if (tab === 'hooks') return <HooksPreview />
  if (tab === 'integrations') return <IntegrationsPreview />
  if (tab === 'workspace') return <WorkspacePreview />
  if (tab === 'agentPlatform') return <AgentPlatformPreview />
  if (tab === 'background') return <BackgroundPreview />
  if (tab === 'swarm') return <SwarmPreview />
  if (tab === 'orchestration') return <OrchestrationPreview />
  if (tab === 'routines') return <RoutinesPreview />
  if (tab === 'runtime') return <RuntimePreview />
  if (tab === 'inspector') return <InspectorPreview />
  if (tab === 'atomicrollback') return <AtomicRollbackPreview />
  if (tab === 'worlds') return <WorldsPreview />
  if (tab === 'bestof') return <BestOfPreview />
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
      data-preview-variant={tab}
      aria-hidden="true"
      className={cn('flex h-full min-h-0', framed && 'rounded-lg bg-card p-2')}
    >
      <div className="min-h-0 min-w-0 flex-1">
        <PreviewBody tab={tab} kind={kind} />
      </div>
    </div>
  )
}
