// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// AppSpec 解析、页面寻址、主题与字段工具。

import type { CSSProperties } from 'react'

import {
  genAppSpecSchema,
  type GenAppBlock,
  type GenAppCollection,
  type GenAppField,
  type GenAppPage,
  type GenAppSpec,
} from '@ihui/shared/gen-app'

export function parseAppSpec(input: unknown): { spec: GenAppSpec | null; error: string | null } {
  const result = genAppSpecSchema.safeParse(input)
  if (result.success) return { spec: result.data, error: null }
  return {
    spec: null,
    error: result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('；'),
  }
}

export function normalizePath(path: string): string {
  return path.replace(/^\/+|\/+$/g, '')
}

export function findPage(spec: GenAppSpec, pagePath: string): GenAppPage | null {
  const normalized = normalizePath(pagePath)
  const exact = spec.pages.find((page) => normalizePath(page.path) === normalized)
  if (exact) return exact
  if (!normalized) return spec.pages[0] ?? null
  return null
}

export function pageHref(base: string, page: GenAppPage): string {
  const path = normalizePath(page.path)
  return path ? `${base}/${path}` : base
}

export function blockProp<T = unknown>(block: GenAppBlock, key: string, fallback?: T): T {
  const value = block.props?.[key]
  return (value === undefined ? fallback : value) as T
}

export function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

export function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

export function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []
}

export function collectionByKey(
  collections: GenAppCollection[],
  key: string | undefined,
): GenAppCollection | null {
  if (!key) return null
  return collections.find((collection) => collection.key === key) ?? null
}

export function fieldLabel(field: GenAppField): string {
  return field.name || field.key
}

export function statusLabel(status: string): string {
  switch (status) {
    case 'approved':
      return '已通过'
    case 'rejected':
      return '已驳回'
    case 'cancelled':
      return '已取消'
    default:
      return '待审核'
  }
}

export function statusTone(status: string): string {
  switch (status) {
    case 'approved':
      return 'border-stroke-success bg-emerald-50 text-emerald-700'
    case 'rejected':
      return 'border-stroke-danger bg-rose-50 text-rose-700'
    case 'cancelled':
      return 'border-stroke-default bg-slate-50 text-slate-600'
    default:
      return 'border-stroke-warning bg-amber-50 text-amber-700'
  }
}

export interface GenAppPalette {
  primary: string
  primarySoft: string
  primaryText: string
  accent: string
  surface: string
  border: string
}

const PALETTES: Record<string, GenAppPalette> = {
  'education-green': {
    primary: '#0f766e',
    primarySoft: '#ecfdf5',
    primaryText: '#134e4a',
    accent: '#f59e0b',
    surface: '#ffffff',
    border: '#d1e7e2',
  },
  'ocean-blue': {
    primary: '#0369a1',
    primarySoft: '#eff6ff',
    primaryText: '#0c4a6e',
    accent: '#f97316',
    surface: '#ffffff',
    border: '#d6e6f5',
  },
  'warm-orange': {
    primary: '#c2410c',
    primarySoft: '#fff7ed',
    primaryText: '#7c2d12',
    accent: '#0ea5e9',
    surface: '#ffffff',
    border: '#f4ddcf',
  },
  violet: {
    primary: '#6d28d9',
    primarySoft: '#f5f3ff',
    primaryText: '#4c1d95',
    accent: '#ec4899',
    surface: '#ffffff',
    border: '#e2daf5',
  },
  slate: {
    primary: '#334155',
    primarySoft: '#f8fafc',
    primaryText: '#0f172a',
    accent: '#0ea5e9',
    surface: '#ffffff',
    border: '#dbe3ec',
  },
}

export function resolvePalette(name: string | undefined): GenAppPalette {
  return PALETTES[name ?? ''] ?? PALETTES['education-green']!
}

export function themeStyle(spec: GenAppSpec): CSSProperties {
  const palette = resolvePalette(spec.theme.palette)
  const radius =
    { none: '0px', sm: '6px', md: '10px', lg: '16px', xl: '24px' }[spec.theme.radius] ?? '10px'
  return {
    '--gen-primary': palette.primary,
    '--gen-primary-soft': palette.primarySoft,
    '--gen-primary-text': palette.primaryText,
    '--gen-accent': palette.accent,
    '--gen-surface': palette.surface,
    '--gen-border': palette.border,
    '--gen-radius': radius,
    // 生成应用皮肤域→宿主描边角色的唯一桥:视觉仍随生成应用的 palette 走,
    // 但所有边框类只认 stroke 角色,不再允许任意值 class 直接引用 --gen-* 变量散落。
    // (勿在注释里写方括号任意值类名,Tailwind 会扫描注释并生成非法 CSS var(--gen-*)。)
    '--color-stroke-default': palette.border,
    '--color-stroke-field': palette.border,
    '--color-stroke-focus': palette.primary,
    '--color-stroke-selected': palette.primary,
  } as CSSProperties
}

export function blockPageLink(block: GenAppBlock): string | null {
  const page = block.props?.page
  return typeof page === 'string' && page ? page : null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
