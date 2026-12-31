import * as React from 'react'
import {
  STATUS_PILL_DEFAULT_TONE,
  STATUS_PILL_GAP_PX,
  STATUS_PILL_PADDING_X_PX,
  STATUS_PILL_PADDING_Y_PX,
  STATUS_PILL_RADIUS_TIER,
  STATUS_PILL_TEXT_TIER,
  type StatusPillTone,
} from '@ihui/shared/ui/status-pill-spec'
import { cn } from '../lib/utils'

export type { StatusPillTone } from '@ihui/shared/ui/status-pill-spec'

/** 紧凑状态胶囊的语义色调（与 CountBadge 同一套语义色）。 */
const TONE_CLASS: Record<StatusPillTone, string> = {
  muted: 'bg-muted text-muted-foreground',
  primary: 'bg-muted-soft text-primary',
  success: 'bg-success-tint text-success',
  warning: 'bg-warning-tint text-warning-text',
  danger: 'bg-destructive-soft text-destructive',
  info: 'bg-info-tint text-info-text',
}

const RADIUS_CLASS: Record<typeof STATUS_PILL_RADIUS_TIER, string> = { md: 'rounded-md' }
const PADDING_X_CLASS: Record<number, string> = { 8: 'px-2' }
const PADDING_Y_CLASS: Record<number, string> = { 2: 'py-0.5' }
const GAP_CLASS: Record<number, string> = { 4: 'gap-1' }
const TEXT_CLASS: Record<typeof STATUS_PILL_TEXT_TIER, string> = { label: 'text-label' }

/**
 * 紧凑状态胶囊全站唯一组件（2026-12-29 收口）。
 *
 * 几何档位取 @ihui/shared/ui/status-pill-spec（与 RN/小程序 StatusPill 同源），
 * 本文件只做「规格档 → Web 承载类」映射与语义色调表。调用方只传业务色调
 * （tone / toneClassName / className 里的状态色），不再抄几何。
 */
export interface StatusPillProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: StatusPillTone
  /** 覆盖色调类（传入后不再叠加 tone 默认色）。 */
  toneClassName?: string
}

export function StatusPill({
  tone = STATUS_PILL_DEFAULT_TONE,
  toneClassName,
  className,
  children,
  ...rest
}: StatusPillProps) {
  return (
    <span
      {...rest}
      className={cn(
        'inline-flex items-center whitespace-nowrap',
        RADIUS_CLASS[STATUS_PILL_RADIUS_TIER],
        PADDING_X_CLASS[STATUS_PILL_PADDING_X_PX],
        PADDING_Y_CLASS[STATUS_PILL_PADDING_Y_PX],
        GAP_CLASS[STATUS_PILL_GAP_PX],
        TEXT_CLASS[STATUS_PILL_TEXT_TIER],
        'font-medium',
        toneClassName ?? TONE_CLASS[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
