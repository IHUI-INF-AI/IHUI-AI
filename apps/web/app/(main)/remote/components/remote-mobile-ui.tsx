// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { Check } from 'lucide-react'
import { Button } from '@ihui/ui-react'

/** 面板与侧栏共用的一套暗色玻璃控件：内容与装饰分离，所有可点区域至少 44px 高。 */

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-1.5 px-0.5 text-size-badge font-medium tracking-wide text-white/45">
      {children}
    </div>
  )
}

export function StackTile({
  icon,
  label,
  active = false,
  disabled = false,
  tall = false,
  onClick,
  ariaLabel,
}: {
  icon?: React.ReactNode
  label: string
  active?: boolean
  disabled?: boolean
  tall?: boolean
  onClick: () => void
  ariaLabel?: string
}) {
  return (
    <Button
      size={tall ? 'lg' : 'lg'}
      variant="bare"
      type="button"
      aria-label={ariaLabel ?? label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={
        'flex flex-col items-center justify-center gap-1.5 rounded-md px-1 text-size-caption font-medium leading-none transition-[background-color,color,transform] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-35 ' +
        (active
          ? 'bg-white text-black shadow-elevation-sm'
          : 'bg-white/[0.06] text-white/80 hover:bg-white/[0.12] active:bg-white/20')
      }
    >
      {icon && <span className="[&>svg]:h-[1.125rem] [&>svg]:w-[1.125rem]">{icon}</span>}
      <span className="max-w-full truncate">{label}</span>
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
}: {
  icon: React.ReactNode
  label: string
  sub?: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
  ariaLabel?: string
}) {
  return (
    <Button
      variant="bare"
      size="auto"
      type="button"
      aria-label={ariaLabel ?? label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={
        'flex min-h-[2.9rem] items-center gap-2 rounded-md px-2.5 py-2 text-left transition-[background-color,color,transform] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-35 ' +
        (active
          ? 'bg-white text-black'
          : 'bg-white/[0.06] text-white/85 hover:bg-white/[0.12] active:bg-white/20')
      }
    >
      <span
        className={
          'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg [&>svg]:h-4 [&>svg]:w-4 ' +
          (active ? 'bg-black/10 text-black' : 'bg-white/[0.07] text-white/85')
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
      {active && <Check className="h-3.5 w-3.5 shrink-0" />}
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
      size="lg"
      variant="bare"
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex items-center justify-center rounded-md bg-white/[0.06] px-2 text-label font-semibold tracking-wide text-white/85 transition-colors hover:bg-white/[0.12] active:scale-[0.97] active:bg-white/20 disabled:pointer-events-none disabled:opacity-35"
    >
      {label}
    </Button>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
