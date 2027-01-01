// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { TapTarget } from '@ihui/ui-react'

export type RadioValue = string | number

export interface RadioOption {
  label: React.ReactNode
  value: RadioValue
  disabled?: boolean
  /** 选项行附加类名（如整卡高亮、列表行悬停） */
  className?: string
  /** 选项文字容器类名；默认 text-body */
  labelClassName?: string
  /** 单选指示器附加类名（如更紧凑的 h-3 w-3） */
  indicatorClassName?: string
}

interface RadioProps {
  options: RadioOption[]
  value?: RadioValue
  onChange?: (value: RadioValue) => void
  inline?: boolean
  name?: string
  className?: string
  ariaLabel?: string
  ariaLabelledby?: string
}

interface RadioButtonProps {
  checked: boolean
  onSelect: () => void
  disabled?: boolean
  label?: React.ReactNode
  className?: string
  labelClassName?: string
  indicatorClassName?: string
  optionValue?: string | number
  onKeyDown?: React.KeyboardEventHandler<HTMLSpanElement>
}

function RadioButton({
  checked,
  onSelect,
  disabled,
  label,
  className,
  labelClassName,
  indicatorClassName,
  optionValue,
  onKeyDown,
}: RadioButtonProps) {
  const handleKeyDown =
    onKeyDown ??
    ((e: React.KeyboardEvent<HTMLSpanElement>) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        if (!disabled) onSelect()
      }
    })
  return (
    <TapTarget asChild><label
      className={cn(
        'inline-flex cursor-pointer items-center gap-2',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
      onClick={() => {
        if (!disabled) onSelect()
      }}
    >
      <TapTarget asChild><span
        role="radio"
        data-value={optionValue === undefined ? undefined : String(optionValue)}
        aria-checked={checked}
        aria-disabled={disabled || undefined}
        tabIndex={disabled ? -1 : 0}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          if (!disabled) onSelect()
        }}
        onKeyDown={handleKeyDown}
        className={cn(
          'flex h-4 w-4 shrink-0 items-center justify-center rounded-md border border-line-container transition-colors',
          checked && 'border-line-selected',
          'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus',
          indicatorClassName,
        )}
      >
        {checked && <span className="h-1/2 w-1/2 rounded-full bg-primary" />}
      </span></TapTarget>
      {label !== undefined && <span className={labelClassName ?? 'text-body'}>{label}</span>}
    </label></TapTarget>
  )
}

export function Radio({
  options,
  value,
  onChange,
  inline = false,
  className,
  ariaLabel,
  ariaLabelledby,
}: RadioProps) {
  const move = (index: number, direction: 1 | -1) => {
    for (let step = 1; step <= options.length; step += 1) {
      const candidate = options[(index + direction * step + options.length) % options.length]
      if (candidate && !candidate.disabled) {
        onChange?.(candidate.value)
        return
      }
    }
  }
  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLSpanElement>,
    index: number,
    option: RadioOption,
  ) => {
    if (option.disabled) return
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      onChange?.(option.value)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault()
      move(index, 1)
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault()
      move(index, -1)
    }
  }
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledby}
      className={cn(inline ? 'flex flex-wrap gap-4' : 'flex flex-col gap-2', className)}
    >
      {options.map((opt, index) => (
        <RadioButton
          key={String(opt.value)}
          checked={value === opt.value}
          disabled={opt.disabled}
          optionValue={opt.value}
          label={opt.label}
          className={opt.className}
          labelClassName={opt.labelClassName}
          indicatorClassName={opt.indicatorClassName}
          onSelect={() => onChange?.(opt.value)}
          onKeyDown={(e) => handleKeyDown(e, index, opt)}
        />
      ))}
    </div>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
