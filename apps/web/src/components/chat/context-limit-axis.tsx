// 上下文窗口档位选择条 —— 视觉与交互对齐推理强度轴(reasoning-effort-axis):
// 独立卡片、头行「标题 + 当前档位胶囊 + 折叠箭头」、贯通紫色滑轨 + 档位圆点 + 白色滑块。
// 纯展示件:档位梯度/上限归一来自共享单一真相源,状态与请求由挂载层接线。

'use client'

import * as React from 'react'
import { ChevronDown } from 'lucide-react'
import { useTranslations } from 'next-intl'

import {
  contextWindowTiersForCapacity,
  normalizeContextLimitOverride,
} from '@ihui/shared/utils/context-window-tiers'
import { TapTarget } from '@ihui/ui-react'

import { cn } from '@/lib/utils'
import { formatContextWindow } from '@/lib/model-context-capacity'

export interface ContextLimitAxisProps {
  /** 用户显式选择的上下文档位(token);undefined = 自动跟随模型容量 */
  value?: number
  /** 当前模型的最大上下文容量(token) */
  capacity: number
  /** 选择回调;传 undefined 表示清除档位、回到自动 */
  onChange?: (next?: number) => void
  disabled?: boolean
}

const HEAD_ACTION_CLASS =
  'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted-foreground ' +
  'transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none ' +
  'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus disabled:cursor-not-allowed disabled:opacity-40'

const KNOB_SIZE = 18
const KNOB_INSET = KNOB_SIZE / 2

export function ContextLimitAxis({ value, capacity, onChange, disabled }: ContextLimitAxisProps) {
  const t = useTranslations('chat')
  const [expanded, setExpanded] = React.useState(true)

  const tiers = React.useMemo(() => contextWindowTiersForCapacity(capacity), [capacity])
  const normalizedValue = normalizeContextLimitOverride(value, capacity)
  const selectedTier =
    normalizedValue !== undefined && tiers.includes(normalizedValue) ? normalizedValue : undefined
  const activeIndex = selectedTier !== undefined ? tiers.indexOf(selectedTier) : -1
  const outsideLevels = value !== undefined && normalizedValue === undefined
  const railDisabled = disabled === true || tiers.length === 0
  const showRail = expanded && tiers.length > 1
  const percentOf = (index: number) => (tiers.length > 1 ? (index / (tiers.length - 1)) * 100 : 100)

  const moveByKeyboard = (delta: 1 | -1) => {
    if (!onChange || disabled || tiers.length === 0) return
    const from = activeIndex >= 0 ? activeIndex : delta > 0 ? -1 : tiers.length
    const next = Math.min(tiers.length - 1, Math.max(0, from + delta))
    onChange(tiers[next])
  }

  return (
    <div
      className="rounded-lg bg-card px-3 py-2.5 transition-colors"
      data-testid="context-limit-axis"
      data-capacity={capacity}
    >
      <div className="flex items-center gap-1.5">
        <span className="min-w-0 flex-1 truncate text-body font-medium">
          {t('contextLimitLabel')}
        </span>
        <span
          className={cn(
            'shrink-0 rounded-md px-1.5 py-0.5 text-label font-semibold leading-none transition-colors',
            selectedTier !== undefined
              ? 'bg-violet-500/10 text-violet-600 dark:bg-violet-400/15 dark:text-violet-300'
              : 'bg-muted text-muted-foreground',
          )}
          data-testid="context-limit-current"
        >
          {selectedTier !== undefined
            ? formatContextWindow(selectedTier)
            : `${t('contextLimitAuto')} ${formatContextWindow(capacity)}`}
        </span>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-label={t('contextLimitLabel')}
          data-testid="context-limit-toggle"
          className={HEAD_ACTION_CLASS}
        >
          <ChevronDown
            className={cn(
              'h-3.5 w-3.5 transition-transform duration-200',
              expanded && 'rotate-180',
            )}
          />
        </button>
      </div>

      {showRail && (
        <div className="mt-2 px-3">
          <div
            className={cn(
              'relative h-5 rounded-md outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
              railDisabled && 'opacity-60',
            )}
            role="radiogroup"
            tabIndex={0}
            aria-label={t('contextLimitLabel')}
            data-testid="context-limit-track"
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
                event.preventDefault()
                moveByKeyboard(1)
                return
              }
              if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
                event.preventDefault()
                moveByKeyboard(-1)
                return
              }
              if ((event.key === 'Home' || event.key === 'End') && onChange && !railDisabled) {
                event.preventDefault()
                onChange(event.key === 'Home' ? tiers[0] : tiers[tiers.length - 1])
              }
            }}
          >
            <span
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-1/2 h-4 -translate-y-1/2 rounded-md bg-violet-500 shadow-elevation-none ring-1 ring-inset ring-line-container"
            />
            <div
              className="absolute inset-y-0"
              style={{ left: `${KNOB_INSET}px`, right: `${KNOB_INSET}px` }}
            >
              {tiers.map((tier, index) =>
                index === 0 || index === tiers.length - 1 ? null : (
                  <span
                    key={`dot-${tier}`}
                    aria-hidden
                    className="pointer-events-none absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/60"
                    style={{ left: `${percentOf(index)}%` }}
                  />
                ),
              )}
              {/* 自动态滑块停在模型容量对应档位;显式选择后停在所选档 */}
              <span
                aria-hidden
                className="pointer-events-none absolute top-1/2 h-[18px] w-[18px] -translate-x-1/2 -translate-y-1/2 rounded-md bg-white shadow-elevation-sm ring-1 ring-line-container transition-[left] duration-200 ease-out"
                style={{
                  left: `${percentOf(activeIndex >= 0 ? activeIndex : tiers.length - 1)}%`,
                }}
                data-testid="context-limit-knob"
              />
              {tiers.map((tier, index) => {
                const active = selectedTier === tier
                const blocked = railDisabled
                return (
                  <TapTarget
                    key={tier}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    aria-label={formatContextWindow(tier)}
                    disabled={blocked}
                    data-testid={`context-limit-${tier}`}
                    data-disabled={railDisabled ? 'true' : 'false'}
                    onClick={() => onChange?.(active ? undefined : tier)}
                    className={cn(
                      'absolute top-0 h-5 w-5 -translate-x-1/2 rounded-md transition-colors',
                      'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
                      blocked ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-white/10',
                    )}
                    style={{ left: `${percentOf(index)}%` }}
                  />
                )
              })}
            </div>
          </div>
        </div>
      )}

      {tiers.length === 0 ? (
        <p
          className="mt-1.5 text-label text-muted-foreground"
          data-testid="context-limit-unsupported"
        >
          {t('contextLimitUnsupported')}
        </p>
      ) : outsideLevels ? (
        <p className="mt-1.5 text-label text-muted-foreground" data-testid="context-limit-outside">
          {t('contextLimitOutside')}
        </p>
      ) : null}
    </div>
  )
}

export default ContextLimitAxis
