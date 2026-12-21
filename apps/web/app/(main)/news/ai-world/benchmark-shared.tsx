// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import type { AiWorldAuthoritativeLeaderboard, AiWorldLeaderboardSourceId } from '@ihui/types'
import { resolveVendorBrand } from '@/lib/vendor-brand'
import { Tooltip } from '@/components/feedback'

export type Data = AiWorldAuthoritativeLeaderboard

const ModelLinkContext = React.createContext<((model: string) => string | undefined) | undefined>(
  undefined,
)

/** 权威榜表格 → 站内模型详情页的统一接线；只对能匹配到详情的模型渲染链接。 */
export function ModelLinkProvider({
  linker,
  children,
}: {
  linker?: (model: string) => string | undefined
  children: React.ReactNode
}) {
  return <ModelLinkContext.Provider value={linker}>{children}</ModelLinkContext.Provider>
}

export const SOURCE_LABEL: Record<AiWorldLeaderboardSourceId, string> = {
  aa: 'AA',
  lmarena: 'LMArena',
  openrouter: 'OR',
  helm: 'HELM',
  opencompass: 'OpenCompass',
  superclue: 'SuperCLUE',
  livebench: 'LiveBench',
  swebench: 'SWE',
  epoch: 'Epoch',
}

export const SOURCE_ORDER: AiWorldLeaderboardSourceId[] = [
  'aa',
  'lmarena',
  'openrouter',
  'helm',
  'opencompass',
  'superclue',
  'livebench',
  'swebench',
  'epoch',
]

export function rankClass(rank: number): string {
  if (rank === 1) return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-950/40 dark:text-yellow-400'
  if (rank === 2) return 'bg-gray-200 text-gray-600 dark:bg-gray-800/60 dark:text-gray-300'
  if (rank === 3) return 'bg-orange-100 text-orange-700 dark:bg-orange-950/40 dark:text-orange-500'
  return 'bg-muted/50 text-muted-foreground'
}

export function RankBadge({ rank }: { rank: number }) {
  return (
    <span
      className={`inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1 text-label font-semibold tabular-nums ${rankClass(rank)}`}
    >
      {rank}
    </span>
  )
}

export function Tag({
  children,
  tone = 'muted',
}: {
  children: React.ReactNode
  tone?: 'muted' | 'open' | 'cn'
}) {
  const cls =
    tone === 'open'
      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
      : tone === 'cn'
        ? 'bg-red-500/10 text-red-700 dark:text-red-400'
        : 'bg-muted text-muted-foreground'
  return (
    <span
      className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-badge leading-none ${cls}`}
    >
      {children}
    </span>
  )
}

export function formatTokens(n: number): string {
  if (n >= 1e12) return `${(n / 1e12).toFixed(1)}T`
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`
  return n.toLocaleString('en-US')
}

export function formatVotes(n: number, locale = 'en-US'): string {
  return new Intl.NumberFormat(locale === 'zh' ? 'zh-CN' : locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(n)
}

export function formatContext(n: number | null | undefined): string | null {
  if (n === null || n === undefined || !Number.isFinite(n)) return null
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`
  if (n >= 1000) return `${Math.round(n / 1000)}K`
  return n.toLocaleString('en-US')
}

export function formatPrice(n: number | null | undefined): string | null {
  if (n === null || n === undefined || !Number.isFinite(n)) return null
  return n < 1 ? `$${n.toFixed(2)}` : `$${n.toFixed(2).replace(/\.00$/, '')}`
}

export function formatSigned(n: number | null | undefined): string | null {
  if (n === null || n === undefined || !Number.isFinite(n)) return null
  return `${n >= 0 ? '+' : ''}${n.toFixed(1)}`
}

export function formatSeconds(n: number | null | undefined): string | null {
  if (n === null || n === undefined || !Number.isFinite(n)) return null
  return `${n.toFixed(2)}s`
}

export function formatDuration(n: number | null | undefined): string | null {
  if (n === null || n === undefined || !Number.isFinite(n)) return null
  return n >= 120 ? `${(n / 60).toFixed(1)} min` : `${n.toFixed(1)}s`
}

export function PriceCell({
  row,
}: {
  row: { inputPrice?: number | null; outputPrice?: number | null }
}) {
  const t = useTranslations('aiNews.authority')
  const input = formatPrice(row.inputPrice)
  const output = formatPrice(row.outputPrice)
  if (!input && !output) return <span className="text-muted-foreground">—</span>
  return <SourceValue value={`${input ?? '—'} / ${output ?? '—'}`} sub={t('inputOutput')} />
}

export function SourceValue({ value, sub }: { value: string | null; sub?: string }) {
  if (!value) return <span className="text-muted-foreground">—</span>
  return (
    <div className="flex flex-col leading-tight">
      <span className="tabular-nums font-medium">{value}</span>
      {sub ? (
        <span className="mt-0.5 text-badge tabular-nums text-muted-foreground">{sub}</span>
      ) : null}
    </div>
  )
}

/** 厂商图标：全部走真实官方/机构素材，不再用首字母色块冒充 logo。 */
export function VendorLogo({ vendor, model }: { vendor: string; model: string }) {
  const t = useTranslations('aiNews.authority')
  const brand = resolveVendorBrand(vendor, model)
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- 外链缩略图需保留原始比例,不走固定尺寸优化 */}
      <Tooltip content={t('vendorLogo', { brand: brand.label })}>
        <img
          src={brand.src}
          alt={`${brand.label} logo`}
          className="h-6 w-6 shrink-0 rounded-md bg-white object-contain p-0.5"
        />
      </Tooltip>
    </>
  )
}

export function ModelCell({
  model,
  vendor,
  openWeights,
  cn,
  reasoning,
}: {
  model: string
  vendor: string
  openWeights?: boolean | null
  cn?: boolean
  reasoning?: boolean
}) {
  const brand = resolveVendorBrand(vendor, model)
  const t = useTranslations('aiNews.authority')
  const modelLinker = React.useContext(ModelLinkContext)
  const href = modelLinker?.(model)
  return (
    <div className="flex min-w-[170px] items-start gap-2">
      <VendorLogo vendor={vendor} model={model} />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1 font-medium">
          {href ? (
            <Link
              href={href}
              className="underline-offset-2 transition-colors hover:text-primary hover:underline"
            >
              {model}
            </Link>
          ) : (
            <span>{model}</span>
          )}
          {cn ? <Tag tone="cn">{t('tagCn')}</Tag> : null}
          {openWeights ? <Tag tone="open">{t('tagOpen')}</Tag> : null}
          {reasoning ? <Tag>{t('tagReasoning')}</Tag> : null}
        </div>
        <span className="mt-0.5 block text-badge text-muted-foreground">{brand.label}</span>
      </div>
    </div>
  )
}

export function MetricCard({
  label,
  value,
  detail,
}: {
  label: string
  value: string
  detail: string
}) {
  return (
    <div className="min-w-0 rounded-lg bg-muted/20 p-2.5">
      <div className="text-badge font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <Tooltip content={value}>
        <div className="mt-1 truncate section-title-sm">{value}</div>
      </Tooltip>
      <Tooltip content={detail}>
        <div className="mt-0.5 truncate text-badge text-muted-foreground">{detail}</div>
      </Tooltip>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
