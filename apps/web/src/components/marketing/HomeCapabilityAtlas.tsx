// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowUpRight, Search, Sparkles, X } from 'lucide-react'
import { Button, Input } from '@ihui/ui-react'
import {
  CAPABILITY_DOMAINS,
  CAPABILITY_TOTAL,
  type CapabilityDomain,
  type CapabilityItem,
} from '@/components/marketing/home-capability-atlas'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useChatStore } from '@/stores/chat'

/**
 * 第 2 屏：能力速览 / 能力全景（2026-12-21 首页改版核心，独立成一个整屏分页）
 *
 * 一屏列全：10 大领域 96 项能力全部落在同一个整屏分页内（不用下滑、不截断）。
 * - 默认「全部」：5×2 领域卡片速览（≥768px 宽），卡片内只列能力名 → 96 项一屏放完；
 *   悬停 / 键盘聚焦任意能力，底部提示条显示它的一句话说明，点击直达真实功能页
 * - 点领域 chip：本屏内切换为该领域的详情卡片（名称 + 一句话说明换行完整显示，2 列排布）
 * - 搜索：即时过滤名称 + 描述 + 领域名；无结果给清除 / 让 AI 总管来做
 * - 页面自身不滚动：内容高度受控在 calc(100vh - 58px) 内；窄屏（<768px）自然撑高交给外层滚动
 */

export const HOME_ATLAS_SECTION_ID = 'home-capability-atlas'

const ALL = 'all'

function matchItem(item: CapabilityItem, q: string): boolean {
  if (!q) return true
  return item.name.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q)
}

const CHIP_BASE =
  'inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-size-caption leading-4 shadow-sm transition-all min-[800px]:px-2'
const CHIP_ON =
  'border-transparent bg-gradient-to-r from-primary to-violet-600 text-white shadow-sm'
const CHIP_OFF =
  'border-line-divider bg-card/85 text-muted-foreground backdrop-blur-sm hover:border-line-container hover:bg-card hover:text-foreground'

/** 领域专属视觉（2026-12-21 深度美化）：每个领域一套渐变色，贯穿顶栏、图标、药丸、卡片底色与选中态 */
interface DomainAccent {
  /** 实心渐变图标底板（白色图标） */
  tile: string
  /** 卡片整体渐变底色 */
  cardWash: string
  /** 卡片顶部渐变饰条 */
  bar: string
  /** 能力药丸：同色文字 + 浅底 + 悬停加深 */
  pill: string
  /** 领域 chip 选中态渐变 */
  chipOn: string
  /** 领域详情条目底色与悬停 */
  hover: string
  /** 计数徽章 */
  badge: string
  /** 筛选圆点 */
  dot: string
  /** 卡片角落柔光 */
  glow: string
}

const DOMAIN_ACCENTS: Record<string, DomainAccent> = {
  ai: {
    tile: 'bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-sm',
    cardWash:
      'bg-gradient-to-br from-violet-500/15 via-violet-500/5 to-transparent dark:from-violet-400/15 dark:via-violet-400/5',
    bar: 'bg-gradient-to-r from-violet-500 via-fuchsia-400 to-transparent',
    pill: 'bg-violet-500/10 text-violet-700 hover:bg-violet-500/25 hover:text-violet-900 dark:bg-violet-400/15 dark:text-violet-200 dark:hover:bg-violet-400/25 dark:hover:text-white',
    chipOn:
      'border-transparent bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm',
    hover:
      'bg-violet-500/5 hover:bg-violet-500/15 dark:bg-violet-400/10 dark:hover:bg-violet-400/20',
    badge: 'bg-violet-500/15 text-violet-700 dark:bg-violet-400/15 dark:text-violet-200',
    dot: 'bg-violet-500 dark:bg-violet-400',
    glow: 'bg-violet-500/20 dark:bg-violet-400/20',
  },
  knowledge: {
    tile: 'bg-gradient-to-br from-blue-500 to-sky-600 text-white shadow-sm',
    cardWash:
      'bg-gradient-to-br from-blue-500/15 via-blue-500/5 to-transparent dark:from-blue-400/15 dark:via-blue-400/5',
    bar: 'bg-gradient-to-r from-blue-500 via-sky-400 to-transparent',
    pill: 'bg-blue-500/10 text-blue-700 hover:bg-blue-500/25 hover:text-blue-900 dark:bg-blue-400/15 dark:text-blue-200 dark:hover:bg-blue-400/25 dark:hover:text-white',
    chipOn: 'border-transparent bg-gradient-to-r from-blue-600 to-sky-500 text-white shadow-sm',
    hover: 'bg-blue-500/5 hover:bg-blue-500/15 dark:bg-blue-400/10 dark:hover:bg-blue-400/20',
    badge: 'bg-blue-500/15 text-blue-700 dark:bg-blue-400/15 dark:text-blue-200',
    dot: 'bg-blue-500 dark:bg-blue-400',
    glow: 'bg-blue-500/20 dark:bg-blue-400/20',
  },
  create: {
    tile: 'bg-gradient-to-br from-fuchsia-500 to-pink-600 text-white shadow-sm',
    cardWash:
      'bg-gradient-to-br from-fuchsia-500/15 via-fuchsia-500/5 to-transparent dark:from-fuchsia-400/15 dark:via-fuchsia-400/5',
    bar: 'bg-gradient-to-r from-fuchsia-500 via-pink-400 to-transparent',
    pill: 'bg-fuchsia-500/10 text-fuchsia-700 hover:bg-fuchsia-500/25 hover:text-fuchsia-900 dark:bg-fuchsia-400/15 dark:text-fuchsia-200 dark:hover:bg-fuchsia-400/25 dark:hover:text-white',
    chipOn: 'border-transparent bg-gradient-to-r from-fuchsia-600 to-pink-500 text-white shadow-sm',
    hover:
      'bg-fuchsia-500/5 hover:bg-fuchsia-500/15 dark:bg-fuchsia-400/10 dark:hover:bg-fuchsia-400/20',
    badge: 'bg-fuchsia-500/15 text-fuchsia-700 dark:bg-fuchsia-400/15 dark:text-fuchsia-200',
    dot: 'bg-fuchsia-500 dark:bg-fuchsia-400',
    glow: 'bg-fuchsia-500/20 dark:bg-fuchsia-400/20',
  },
  edu: {
    tile: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-sm',
    cardWash:
      'bg-gradient-to-br from-amber-500/15 via-amber-500/5 to-transparent dark:from-amber-400/15 dark:via-amber-400/5',
    bar: 'bg-gradient-to-r from-amber-500 via-orange-400 to-transparent',
    pill: 'bg-amber-500/10 text-amber-800 hover:bg-amber-500/25 hover:text-amber-900 dark:bg-amber-400/15 dark:text-amber-200 dark:hover:bg-amber-400/25 dark:hover:text-white',
    chipOn: 'border-transparent bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm',
    hover: 'bg-amber-500/5 hover:bg-amber-500/15 dark:bg-amber-400/10 dark:hover:bg-amber-400/20',
    badge: 'bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200',
    dot: 'bg-amber-500 dark:bg-amber-400',
    glow: 'bg-amber-500/20 dark:bg-amber-400/20',
  },
  enterprise: {
    tile: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm',
    cardWash:
      'bg-gradient-to-br from-emerald-500/15 via-emerald-500/5 to-transparent dark:from-emerald-400/15 dark:via-emerald-400/5',
    bar: 'bg-gradient-to-r from-emerald-500 via-teal-400 to-transparent',
    pill: 'bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/25 hover:text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200 dark:hover:bg-emerald-400/25 dark:hover:text-white',
    chipOn: 'border-transparent bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-sm',
    hover:
      'bg-emerald-500/5 hover:bg-emerald-500/15 dark:bg-emerald-400/10 dark:hover:bg-emerald-400/20',
    badge: 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-200',
    dot: 'bg-emerald-500 dark:bg-emerald-400',
    glow: 'bg-emerald-500/20 dark:bg-emerald-400/20',
  },
  biz: {
    tile: 'bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-sm',
    cardWash:
      'bg-gradient-to-br from-teal-500/15 via-teal-500/5 to-transparent dark:from-teal-400/15 dark:via-teal-400/5',
    bar: 'bg-gradient-to-r from-teal-500 via-cyan-400 to-transparent',
    pill: 'bg-teal-500/10 text-teal-700 hover:bg-teal-500/25 hover:text-teal-900 dark:bg-teal-400/15 dark:text-teal-200 dark:hover:bg-teal-400/25 dark:hover:text-white',
    chipOn: 'border-transparent bg-gradient-to-r from-teal-600 to-cyan-600 text-white shadow-sm',
    hover: 'bg-teal-500/5 hover:bg-teal-500/15 dark:bg-teal-400/10 dark:hover:bg-teal-400/20',
    badge: 'bg-teal-500/15 text-teal-700 dark:bg-teal-400/15 dark:text-teal-200',
    dot: 'bg-teal-500 dark:bg-teal-400',
    glow: 'bg-teal-500/20 dark:bg-teal-400/20',
  },
  life: {
    tile: 'bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-sm',
    cardWash:
      'bg-gradient-to-br from-rose-500/15 via-rose-500/5 to-transparent dark:from-rose-400/15 dark:via-rose-400/5',
    bar: 'bg-gradient-to-r from-rose-500 via-pink-400 to-transparent',
    pill: 'bg-rose-500/10 text-rose-700 hover:bg-rose-500/25 hover:text-rose-900 dark:bg-rose-400/15 dark:text-rose-200 dark:hover:bg-rose-400/25 dark:hover:text-white',
    chipOn: 'border-transparent bg-gradient-to-r from-rose-600 to-pink-500 text-white shadow-sm',
    hover: 'bg-rose-500/5 hover:bg-rose-500/15 dark:bg-rose-400/10 dark:hover:bg-rose-400/20',
    badge: 'bg-rose-500/15 text-rose-700 dark:bg-rose-400/15 dark:text-rose-200',
    dot: 'bg-rose-500 dark:bg-rose-400',
    glow: 'bg-rose-500/20 dark:bg-rose-400/20',
  },
  community: {
    tile: 'bg-gradient-to-br from-orange-500 to-red-500 text-white shadow-sm',
    cardWash:
      'bg-gradient-to-br from-orange-500/15 via-orange-500/5 to-transparent dark:from-orange-400/15 dark:via-orange-400/5',
    bar: 'bg-gradient-to-r from-orange-500 via-amber-400 to-transparent',
    pill: 'bg-orange-500/10 text-orange-700 hover:bg-orange-500/25 hover:text-orange-900 dark:bg-orange-400/15 dark:text-orange-200 dark:hover:bg-orange-400/25 dark:hover:text-white',
    chipOn: 'border-transparent bg-gradient-to-r from-orange-600 to-red-500 text-white shadow-sm',
    hover:
      'bg-orange-500/5 hover:bg-orange-500/15 dark:bg-orange-400/10 dark:hover:bg-orange-400/20',
    badge: 'bg-orange-500/15 text-orange-700 dark:bg-orange-400/15 dark:text-orange-200',
    dot: 'bg-orange-500 dark:bg-orange-400',
    glow: 'bg-orange-500/20 dark:bg-orange-400/20',
  },
  developer: {
    tile: 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm',
    cardWash:
      'bg-gradient-to-br from-indigo-500/15 via-indigo-500/5 to-transparent dark:from-indigo-400/15 dark:via-indigo-400/5',
    bar: 'bg-gradient-to-r from-indigo-500 via-violet-400 to-transparent',
    pill: 'bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/25 hover:text-indigo-900 dark:bg-indigo-400/15 dark:text-indigo-200 dark:hover:bg-indigo-400/25 dark:hover:text-white',
    chipOn:
      'border-transparent bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm',
    hover:
      'bg-indigo-500/5 hover:bg-indigo-500/15 dark:bg-indigo-400/10 dark:hover:bg-indigo-400/20',
    badge: 'bg-indigo-500/15 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-200',
    dot: 'bg-indigo-500 dark:bg-indigo-400',
    glow: 'bg-indigo-500/20 dark:bg-indigo-400/20',
  },
  platform: {
    tile: 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sm',
    cardWash:
      'bg-gradient-to-br from-sky-500/15 via-sky-500/5 to-transparent dark:from-sky-400/15 dark:via-sky-400/5',
    bar: 'bg-gradient-to-r from-sky-500 via-blue-400 to-transparent',
    pill: 'bg-sky-500/10 text-sky-700 hover:bg-sky-500/25 hover:text-sky-900 dark:bg-sky-400/15 dark:text-sky-200 dark:hover:bg-sky-400/25 dark:hover:text-white',
    chipOn: 'border-transparent bg-gradient-to-r from-sky-600 to-blue-600 text-white shadow-sm',
    hover: 'bg-sky-500/5 hover:bg-sky-500/15 dark:bg-sky-400/10 dark:hover:bg-sky-400/20',
    badge: 'bg-sky-500/15 text-sky-700 dark:bg-sky-400/15 dark:text-sky-200',
    dot: 'bg-sky-500 dark:bg-sky-400',
    glow: 'bg-sky-500/20 dark:bg-sky-400/20',
  },
}

const DEFAULT_ACCENT: DomainAccent = {
  tile: 'bg-gradient-to-br from-primary to-blue-600 text-white shadow-sm',
  cardWash: 'bg-gradient-to-br from-primary/15 via-primary/5 to-transparent',
  bar: 'bg-gradient-to-r from-primary via-sky-400 to-transparent',
  pill: 'bg-primary/10 text-primary hover:bg-primary/20 hover:text-primary',
  chipOn: CHIP_ON,
  hover: 'bg-primary/5 hover:bg-primary/15',
  badge: 'bg-primary/15 text-primary',
  dot: 'bg-primary',
  glow: 'bg-primary/20',
}

function accentOf(domainId: string): DomainAccent {
  return DOMAIN_ACCENTS[domainId] ?? DEFAULT_ACCENT
}

export function HomeCapabilityAtlas() {
  const t = useTranslations('marketing.atlas')
  const [query, setQuery] = React.useState('')
  const [activeDomain, setActiveDomain] = React.useState<string>(ALL)
  const [hovered, setHovered] = React.useState<{ item: CapabilityItem; domainId: string } | null>(
    null,
  )

  const q = query.trim().toLowerCase()
  const domains: { domain: CapabilityDomain; items: CapabilityItem[] }[] = React.useMemo(() => {
    return CAPABILITY_DOMAINS.filter((d) => activeDomain === ALL || d.id === activeDomain)
      .map((domain) => ({
        domain,
        items: domain.items.filter(
          (it) => matchItem(it, q) || (q.length > 0 && domain.name.toLowerCase().includes(q)),
        ),
      }))
      .filter((g) => g.items.length > 0)
  }, [q, activeDomain])

  const matchedCount = domains.reduce((sum, g) => sum + g.items.length, 0)
  const singleDomain = activeDomain !== ALL
  const singleAccent = singleDomain ? accentOf(domains[0]?.domain.id ?? '') : null

  const askAi = () => {
    const text = query.trim()
    useChatStore.setState(
      text ? { draftInput: `帮我用智汇 AI 完成：${text}`, draftAutoSend: false } : {},
    )
    useAiPanelStore.getState().openPanel()
  }

  const clearQuery = () => {
    setQuery('')
    setHovered(null)
  }

  const pickDomain = (id: string) => {
    setActiveDomain((prev) => (prev === id ? ALL : id))
    setHovered(null)
  }

  const bindHover = (item: CapabilityItem, domainId: string) => ({
    onMouseEnter: () => setHovered({ item, domainId }),
    onFocus: () => setHovered({ item, domainId }),
  })

  return (
    <section
      id={HOME_ATLAS_SECTION_ID}
      aria-label={t('title')}
      className="relative mx-auto flex w-full max-w-[1440px] flex-col gap-1.5 min-[768px]:gap-2"
      onMouseLeave={() => setHovered(null)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHovered(null)
      }}
    >
      {/* 标题区：渐变主标题 + 两侧渐隐饰线，紧凑给 96 项能力留出一屏空间 */}
      <div className="flex flex-col items-center gap-0.5 text-center">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-px w-5 bg-gradient-to-r from-transparent to-primary/60 min-[768px]:w-8"
          />
          <p className="font-edix text-size-badge uppercase leading-3 tracking-[0.25em] text-primary">
            {t('titleEn')}
          </p>
          <span
            aria-hidden="true"
            className="h-px w-5 bg-gradient-to-l from-transparent to-primary/60 min-[768px]:w-8"
          />
        </div>
        <h2 className="bg-gradient-to-r from-foreground via-foreground to-primary bg-clip-text text-display-xl font-extrabold tracking-tight text-transparent">
          {t('title')}
        </h2>
        <p className="mx-auto max-w-3xl text-size-caption leading-4 text-muted-foreground min-[768px]:text-label">
          {t('subtitle', { domains: CAPABILITY_DOMAINS.length, total: CAPABILITY_TOTAL })}
        </p>
      </div>

      {/* 搜索 + 领域筛选（≥840px 同排，窄屏自动换行） */}
      <div className="mx-auto flex w-full max-w-5xl flex-col items-center gap-1 min-[840px]:flex-row min-[840px]:justify-center min-[840px]:gap-2">
        <div className="relative w-full min-[840px]:w-52">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setHovered(null)
            }}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchPlaceholder')}
            className="h-8 w-full rounded-lg border-line-divider bg-card pl-8 pr-8 text-size-caption shadow-sm min-[768px]:text-label"
          />
          {query ? (
            <button
              type="button"
              onClick={clearQuery}
              aria-label={t('clear')}
              className="absolute right-1.5 top-1/2 z-10 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-primary/5 hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <div
          className="flex flex-wrap items-center justify-center gap-1 min-[840px]:justify-start"
          role="group"
          aria-label={t('title')}
        >
          <button
            type="button"
            aria-pressed={activeDomain === ALL}
            onClick={() => pickDomain(ALL)}
            className={`${CHIP_BASE} ${activeDomain === ALL ? CHIP_ON : CHIP_OFF}`}
          >
            {t('all')} · {CAPABILITY_TOTAL}
          </button>
          {CAPABILITY_DOMAINS.map((d) => {
            const active = activeDomain === d.id
            const accent = accentOf(d.id)
            return (
              <button
                key={d.id}
                type="button"
                aria-pressed={active}
                onClick={() => pickDomain(d.id)}
                className={`${CHIP_BASE} ${active ? accent.chipOn : CHIP_OFF}`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${active ? 'bg-white' : accent.dot}`}
                />
                {d.name}
              </button>
            )
          })}
        </div>
      </div>
      {q ? (
        <p
          className="-mt-0.5 text-center text-size-caption leading-4 text-muted-foreground"
          aria-live="polite"
        >
          {t('matched', { count: matchedCount })}
        </p>
      ) : null}

      {domains.length > 0 ? (
        singleDomain ? (
          /* 单领域详情：带领域渐变底色与顶部色条，名称 + 一句话说明两列排布仍在一屏内 */
          <div className="relative mx-auto w-full max-w-4xl overflow-hidden rounded-2xl bg-card shadow-md">
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 ${singleAccent?.cardWash ?? ''}`}
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 h-1 ${singleAccent?.bar ?? ''}`}
            />
            <div className="relative p-3 min-[768px]:p-4">
              {domains.map(({ domain, items }) => {
                const Icon = domain.icon
                const accent = accentOf(domain.id)
                return (
                  <div key={domain.id} className="relative flex flex-col gap-2">
                    <div className="relative flex items-start gap-2.5">
                      <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl shadow-md ${accent.tile}`}
                      >
                        <Icon className="h-6 w-6" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="flex items-center gap-1.5 text-heading font-extrabold leading-7 tracking-tight text-foreground">
                          {domain.name}
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-size-caption font-semibold leading-4 ${accent.badge}`}
                          >
                            {items.length}
                            {t('itemsUnit')}
                          </span>
                        </h3>
                        <p className="mt-0.5 text-label leading-5 text-muted-foreground">
                          {domain.tagline}
                        </p>
                      </div>
                    </div>
                    <ul className="relative grid grid-cols-1 gap-x-3 gap-y-1 min-[640px]:grid-cols-2">
                      {items.map((item) => (
                        <li key={item.id}>
                          <Link
                            href={item.href}
                            prefetch={false}
                            title={`${item.name}：${item.desc}`}
                            {...bindHover(item, domain.id)}
                            className={`group flex items-start gap-1 rounded-lg px-2 py-1 transition-colors focus-visible:outline-2 focus-visible:outline-line-focus ${accent.hover}`}
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block text-label font-semibold leading-5 text-foreground">
                                {item.name}
                              </span>
                              <span className="block text-size-caption leading-4 text-muted-foreground">
                                {item.desc}
                              </span>
                            </span>
                            <ArrowUpRight
                              className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
                              aria-hidden="true"
                            />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })}
            </div>
          </div>
        ) : (
          /* 全部：5×2 领域卡片速览，96 项能力名全部列出，一屏放完 */
          <div className="grid w-full grid-cols-2 gap-2 min-[600px]:grid-cols-3 min-[768px]:grid-cols-5 min-[1100px]:gap-2.5">
            {domains.map(({ domain, items }) => {
              const Icon = domain.icon
              const accent = accentOf(domain.id)
              return (
                <div
                  key={domain.id}
                  className="group relative flex min-w-0 flex-col gap-1 overflow-hidden rounded-xl bg-card p-2 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg min-[1100px]:p-2.5"
                >
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 ${accent.cardWash}`}
                  />
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-0 top-0 h-0.5 ${accent.bar}`}
                  />
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute -right-6 -top-6 h-16 w-16 rounded-xl opacity-80 blur-2xl transition-opacity duration-300 group-hover:opacity-100 ${accent.glow}`}
                  />
                  <div className="relative flex items-center gap-1.5">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${accent.tile}`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <h3 className="min-w-0 text-label font-semibold leading-4 text-foreground">
                      {domain.name}
                    </h3>
                    <span className="ml-auto hidden shrink-0 text-size-badge font-medium text-muted-foreground min-[1100px]:inline">
                      {items.length}
                      {t('itemsUnit')}
                    </span>
                  </div>
                  <ul className="relative flex flex-wrap gap-x-0.5 gap-y-0.5">
                    {items.map((item) => (
                      <li key={item.id} className="min-w-0">
                        <Link
                          href={item.href}
                          prefetch={false}
                          title={`${item.name}：${item.desc}`}
                          {...bindHover(item, domain.id)}
                          className={`inline-block rounded-md px-0.5 py-0.5 text-label leading-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-line-focus min-[1100px]:px-1 ${accent.pill}`}
                        >
                          {item.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        )
      ) : (
        <div className="mx-auto flex max-w-xl flex-col items-center gap-2 rounded-xl bg-card px-6 py-6 text-center shadow-sm">
          <Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />
          <p className="text-body font-medium text-foreground">{t('empty', { query })}</p>
          <p className="text-label text-muted-foreground">{t('emptyHint')}</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button variant="outline" size="sm" onClick={clearQuery}>
              {t('clear')}
            </Button>
            <Button size="sm" onClick={askAi}>
              {t('askAi')}
            </Button>
          </div>
        </div>
      )}

      {/* 悬停 / 聚焦提示条：玻璃胶囊悬浮，让 96 项能力的说明都能被看到 */}
      <div className="flex min-h-6 items-center justify-center px-2">
        <div className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-card/90 px-3 py-0.5 text-center text-size-caption leading-5 text-muted-foreground shadow-sm backdrop-blur-sm">
          {hovered ? (
            <>
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${accentOf(hovered.domainId).dot}`}
              />
              <span className="min-w-0">
                <span className="font-semibold text-foreground">{hovered.item.name}</span>：
                {hovered.item.desc}
              </span>
            </>
          ) : (
            <>
              <Sparkles className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
              <span>{t('hint')}</span>
            </>
          )}
        </div>
      </div>

      {/* 底部出口：全部功能目录 + 让 AI 总管来做 */}
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-size-caption leading-5 min-[768px]:text-label">
        <Link
          href="/all"
          prefetch={false}
          className="inline-flex items-center gap-1 font-semibold text-foreground/80 transition-colors hover:text-primary"
        >
          {t('browseAll')}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <span className="text-muted-foreground/40" aria-hidden="true">
          ·
        </span>
        <button
          type="button"
          onClick={askAi}
          className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-primary to-violet-600 px-2.5 py-0.5 font-semibold text-white shadow-sm shadow-primary/20 transition-all hover:-translate-y-0.5 hover:shadow-md"
        >
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          {t('askAi')}
        </button>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
