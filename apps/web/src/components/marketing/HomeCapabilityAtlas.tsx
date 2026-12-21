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
  'inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-size-caption leading-4 transition-colors min-[800px]:px-2'
const CHIP_ON = 'border-line-focus bg-foreground text-background'
const CHIP_OFF =
  'border-line-container text-muted-foreground hover:border-line-container-strong hover:bg-primary/5 hover:text-foreground'

/** 领域专属色（2026-12-21 美化）：每个领域一个色相，贯穿图标底板、能力药丸、筛选圆点与悬停光晕 */
interface DomainAccent {
  /** 图标底板（浅底 + 同色图标） */
  tile: string
  /** 能力药丸底色与悬停 */
  pill: string
  /** 领域详情条目悬停底色 */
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
    tile: 'bg-violet-500/10 text-violet-600 dark:bg-violet-400/15 dark:text-violet-300',
    pill: 'bg-violet-500/5 hover:bg-violet-500/20 hover:text-foreground dark:bg-violet-400/10 dark:hover:bg-violet-400/20',
    hover: 'hover:bg-violet-500/5 dark:hover:bg-violet-400/10',
    badge: 'bg-violet-500/10 text-violet-600 dark:bg-violet-400/15 dark:text-violet-300',
    dot: 'bg-violet-500 dark:bg-violet-400',
    glow: 'bg-violet-500/10',
  },
  knowledge: {
    tile: 'bg-blue-500/10 text-blue-600 dark:bg-blue-400/15 dark:text-blue-300',
    pill: 'bg-blue-500/5 hover:bg-blue-500/20 hover:text-foreground dark:bg-blue-400/10 dark:hover:bg-blue-400/20',
    hover: 'hover:bg-blue-500/5 dark:hover:bg-blue-400/10',
    badge: 'bg-blue-500/10 text-blue-600 dark:bg-blue-400/15 dark:text-blue-300',
    dot: 'bg-blue-500 dark:bg-blue-400',
    glow: 'bg-blue-500/10',
  },
  create: {
    tile: 'bg-fuchsia-500/10 text-fuchsia-600 dark:bg-fuchsia-400/15 dark:text-fuchsia-300',
    pill: 'bg-fuchsia-500/5 hover:bg-fuchsia-500/20 hover:text-foreground dark:bg-fuchsia-400/10 dark:hover:bg-fuchsia-400/20',
    hover: 'hover:bg-fuchsia-500/5 dark:hover:bg-fuchsia-400/10',
    badge: 'bg-fuchsia-500/10 text-fuchsia-600 dark:bg-fuchsia-400/15 dark:text-fuchsia-300',
    dot: 'bg-fuchsia-500 dark:bg-fuchsia-400',
    glow: 'bg-fuchsia-500/10',
  },
  edu: {
    tile: 'bg-amber-500/10 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300',
    pill: 'bg-amber-500/5 hover:bg-amber-500/20 hover:text-foreground dark:bg-amber-400/10 dark:hover:bg-amber-400/20',
    hover: 'hover:bg-amber-500/5 dark:hover:bg-amber-400/10',
    badge: 'bg-amber-500/10 text-amber-600 dark:bg-amber-400/15 dark:text-amber-300',
    dot: 'bg-amber-500 dark:bg-amber-400',
    glow: 'bg-amber-500/10',
  },
  enterprise: {
    tile: 'bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300',
    pill: 'bg-emerald-500/5 hover:bg-emerald-500/20 hover:text-foreground dark:bg-emerald-400/10 dark:hover:bg-emerald-400/20',
    hover: 'hover:bg-emerald-500/5 dark:hover:bg-emerald-400/10',
    badge: 'bg-emerald-500/10 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300',
    dot: 'bg-emerald-500 dark:bg-emerald-400',
    glow: 'bg-emerald-500/10',
  },
  biz: {
    tile: 'bg-teal-500/10 text-teal-600 dark:bg-teal-400/15 dark:text-teal-300',
    pill: 'bg-teal-500/5 hover:bg-teal-500/20 hover:text-foreground dark:bg-teal-400/10 dark:hover:bg-teal-400/20',
    hover: 'hover:bg-teal-500/5 dark:hover:bg-teal-400/10',
    badge: 'bg-teal-500/10 text-teal-600 dark:bg-teal-400/15 dark:text-teal-300',
    dot: 'bg-teal-500 dark:bg-teal-400',
    glow: 'bg-teal-500/10',
  },
  life: {
    tile: 'bg-rose-500/10 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300',
    pill: 'bg-rose-500/5 hover:bg-rose-500/20 hover:text-foreground dark:bg-rose-400/10 dark:hover:bg-rose-400/20',
    hover: 'hover:bg-rose-500/5 dark:hover:bg-rose-400/10',
    badge: 'bg-rose-500/10 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300',
    dot: 'bg-rose-500 dark:bg-rose-400',
    glow: 'bg-rose-500/10',
  },
  community: {
    tile: 'bg-orange-500/10 text-orange-600 dark:bg-orange-400/15 dark:text-orange-300',
    pill: 'bg-orange-500/5 hover:bg-orange-500/20 hover:text-foreground dark:bg-orange-400/10 dark:hover:bg-orange-400/20',
    hover: 'hover:bg-orange-500/5 dark:hover:bg-orange-400/10',
    badge: 'bg-orange-500/10 text-orange-600 dark:bg-orange-400/15 dark:text-orange-300',
    dot: 'bg-orange-500 dark:bg-orange-400',
    glow: 'bg-orange-500/10',
  },
  developer: {
    tile: 'bg-indigo-500/10 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300',
    pill: 'bg-indigo-500/5 hover:bg-indigo-500/20 hover:text-foreground dark:bg-indigo-400/10 dark:hover:bg-indigo-400/20',
    hover: 'hover:bg-indigo-500/5 dark:hover:bg-indigo-400/10',
    badge: 'bg-indigo-500/10 text-indigo-600 dark:bg-indigo-400/15 dark:text-indigo-300',
    dot: 'bg-indigo-500 dark:bg-indigo-400',
    glow: 'bg-indigo-500/10',
  },
  platform: {
    tile: 'bg-sky-500/10 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300',
    pill: 'bg-sky-500/5 hover:bg-sky-500/20 hover:text-foreground dark:bg-sky-400/10 dark:hover:bg-sky-400/20',
    hover: 'hover:bg-sky-500/5 dark:hover:bg-sky-400/10',
    badge: 'bg-sky-500/10 text-sky-600 dark:bg-sky-400/15 dark:text-sky-300',
    dot: 'bg-sky-500 dark:bg-sky-400',
    glow: 'bg-sky-500/10',
  },
}

const DEFAULT_ACCENT: DomainAccent = {
  tile: 'bg-primary/10 text-primary',
  pill: 'bg-primary/5 hover:bg-primary/15 hover:text-foreground',
  hover: 'hover:bg-primary/5',
  badge: 'bg-primary/10 text-primary',
  dot: 'bg-primary',
  glow: 'bg-primary/10',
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
      {/* 标题区：紧凑，给 96 项能力留出一屏内的空间 */}
      <div className="text-center">
        <p className="font-edix text-size-badge uppercase leading-3 tracking-[0.25em] text-primary/70">
          {t('titleEn')}
        </p>
        <h2 className="mt-0.5 justify-center text-headline font-bold text-foreground">
          {t('title')}
        </h2>
        <p className="mx-auto mt-0.5 max-w-3xl text-size-caption leading-4 text-muted-foreground min-[768px]:text-label">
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
            className="h-8 w-full pl-8 pr-8 text-size-caption min-[768px]:text-label"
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
                className={`${CHIP_BASE} ${active ? CHIP_ON : CHIP_OFF}`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${active ? 'bg-background' : accent.dot}`}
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
          /* 单领域详情：名称 + 一句话说明换行完整显示，两列排布仍在一屏内 */
          <div className="relative mx-auto w-full max-w-4xl overflow-hidden rounded-xl bg-card p-3 shadow-sm min-[768px]:p-4">
            {domains.map(({ domain, items }) => {
              const Icon = domain.icon
              const accent = accentOf(domain.id)
              return (
                <div key={domain.id} className="relative flex flex-col gap-2">
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute -right-4 -top-6 h-24 w-24 rounded-2xl opacity-70 blur-2xl ${accent.glow}`}
                  />
                  <div className="relative flex items-start gap-2.5">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${accent.tile}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="flex items-center gap-1.5 text-heading font-bold leading-7 text-foreground">
                        {domain.name}
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-size-caption font-medium leading-4 ${accent.badge}`}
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
                  <ul className="relative grid grid-cols-1 gap-x-4 gap-y-0.5 min-[640px]:grid-cols-2">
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
        ) : (
          /* 全部：5×2 领域卡片速览，96 项能力名全部列出，一屏放完 */
          <div className="grid w-full grid-cols-2 gap-2 min-[600px]:grid-cols-3 min-[768px]:grid-cols-5 min-[1100px]:gap-2.5">
            {domains.map(({ domain, items }) => {
              const Icon = domain.icon
              const accent = accentOf(domain.id)
              return (
                <div
                  key={domain.id}
                  className="group relative flex min-w-0 flex-col gap-1 overflow-hidden rounded-lg bg-card p-2 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md min-[1100px]:rounded-xl min-[1100px]:p-2.5"
                >
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute -right-6 -top-6 h-16 w-16 rounded-xl opacity-70 blur-2xl transition-opacity duration-300 group-hover:opacity-100 ${accent.glow}`}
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
                          className={`inline-block rounded-md px-0.5 py-0.5 text-label leading-4 text-foreground/85 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-line-focus min-[1100px]:px-1 ${accent.pill}`}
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

      {/* 悬停 / 聚焦提示条：不占格子的同时让 96 项能力的说明都能被看到 */}
      <div className="flex min-h-6 items-center justify-center px-2">
        <div className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-foreground/5 px-3 py-0.5 text-center text-size-caption leading-5 text-muted-foreground">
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
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          {t('browseAll')}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <span className="text-muted-foreground/50" aria-hidden="true">
          ·
        </span>
        <button
          type="button"
          onClick={askAi}
          className="inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 font-medium text-primary transition-colors hover:bg-primary/15"
        >
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          {t('askAi')}
        </button>
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
