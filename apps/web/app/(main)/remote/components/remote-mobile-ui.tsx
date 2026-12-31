// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Check } from 'lucide-react'
import { Button } from '@ihui/ui-react'

/** 面板与侧栏共用的一套暗色控件：统一走项目 Button 的 sm 32px 标准档，紧凑不臃肿。 */

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-0.5 px-0.5 text-size-badge font-medium tracking-wide text-white/45">
      {children}
    </div>
  )
}

export function StackTile({
  icon,
  label,
  active = false,
  disabled = false,
  onClick,
  ariaLabel,
}: {
  icon?: React.ReactNode
  label: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
  ariaLabel?: string
}) {
  return (
    <Button padX="1"
      size="sm"
      variant="tertiary"
      type="button"
      aria-label={ariaLabel ?? label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={
        'flex flex-col gap-0.5 text-size-caption font-medium leading-tight transition-[background-color,color,transform] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-35 ' +
        (active
          ? 'bg-white text-black shadow-elevation-sm'
          : 'bg-neutral-800 text-white/80 hover:bg-neutral-700 active:bg-neutral-600')
      }
    >
      {icon && <span className="[&>svg]:h-3.5 [&>svg]:w-3.5">{icon}</span>}
      <span className="max-w-full truncate leading-tight">{label}</span>
    </Button>
  )
}

export function RowTile({
  icon,
  label,
  sub,
  active = false,
  disabled = false,
  onClick,
  ariaLabel,
  showCheck = false,
}: {
  icon: React.ReactNode
  label: string
  sub?: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
  ariaLabel?: string
  showCheck?: boolean
}) {
  return (
    <Button padX="1.5" padY="0"
      variant="tertiary"
      size="auto"
      type="button"
      aria-label={ariaLabel ?? label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={
        'flex min-h-8 gap-1.5 text-left transition-[background-color,color,transform] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-35 ' +
        (active
          ? 'bg-white text-black'
          : 'bg-neutral-800 text-white/85 hover:bg-neutral-700 active:bg-neutral-600')
      }
    >
      <span
        className={
          'flex h-5 w-5 shrink-0 items-center justify-center rounded-md [&>svg]:h-3.5 [&>svg]:w-3.5 ' +
          (active ? 'bg-neutral-200 text-black' : 'bg-neutral-700 text-white/85')
        }
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-label font-medium leading-tight">{label}</span>
        {sub && (
          <span
            className={
              'mt-0.5 block truncate text-size-badge leading-tight ' +
              (active ? 'text-black/55' : 'text-white/40')
            }
          >
            {sub}
          </span>
        )}
      </span>
      {showCheck && active && <Check className="h-3.5 w-3.5 shrink-0" />}
    </Button>
  )
}

export function KeyTile({
  label,
  disabled = false,
  onClick,
}: {
  label: string
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <Button
      size="sm"
      variant="immersive"
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex text-label tracking-wide text-white/85 active:scale-[0.97] active:bg-white/20 disabled:pointer-events-none"
    >
      {label}
    </Button>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
