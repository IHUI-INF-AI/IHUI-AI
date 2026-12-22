// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import type { PlazaItem } from '@ihui/api-client'

export const CYCLE_UNIT_KEYS: Readonly<Record<string, string>> = {
  '0': 'unitDay',
  '1': 'unitWeek',
  '2': 'unitMonth',
  '3': 'unitYear',
  day: 'unitDay',
  week: 'unitWeek',
  month: 'unitMonth',
  year: 'unitYear',
}

export const TRACK_LABEL_KEYS: Readonly<Record<string, string>> = {
  tech: 'trackTech',
  design: 'trackDesign',
  market: 'trackMarket',
  operation: 'trackOperation',
}

export function imagesOf(item: PlazaItem): string[] {
  const result: string[] = []
  const rawImgs = item['imgs']
  if (typeof rawImgs === 'string' && rawImgs.trim()) {
    for (const part of rawImgs.split(',')) {
      const url = part.trim()
      if (url) result.push(url)
    }
  } else if (Array.isArray(rawImgs)) {
    for (const part of rawImgs) {
      const url = String(part ?? '').trim()
      if (url) result.push(url)
    }
  }
  const rawCover = item['cover']
  if (typeof rawCover === 'string' && rawCover.trim()) {
    const url = rawCover.trim()
    if (!result.includes(url)) result.push(url)
  }
  return result
}

export function formatDay(value?: string | null): string {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value.slice(0, 10)
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(
    date.getDate(),
  ).padStart(2, '0')}`
}

export function formatPrice(value: number | string | null | undefined): string {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return '0'
  return n.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
}

export function statusOf(item: PlazaItem): string {
  return String(item.taskStatus || item.status || '')
}

export function ContactLink({ contact }: { contact: string }) {
  const trimmed = contact.trim()
  if (!trimmed) return null
  if (/^[+0-9-]{6,}$/.test(trimmed)) {
    return (
      <a className="text-primary hover:underline" href={`tel:${trimmed}`}>
        {trimmed}
      </a>
    )
  }
  if (trimmed.includes('@')) {
    return (
      <a className="text-primary hover:underline" href={`mailto:${trimmed}`}>
        {trimmed}
      </a>
    )
  }
  return <span>{trimmed}</span>
}

export function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="text-right text-foreground">{children}</span>
    </div>
  )
}
