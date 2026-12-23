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
 * - 视觉：黑白极简编辑风，只用语义令牌（foreground / card / secondary / line-* / primary），
 *   卡片无边框、单一圆角与间距令牌；悬停用黑底反白，不使用彩色渐变与发光
 */

const HOME_ATLAS_SECTION_ID = 'home-capability-atlas'

const ALL = 'all'

function matchItem(item: CapabilityItem, q: string): boolean {
  if (!q) return true
  return item.name.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q)
}

const CHIP_BASE =
  'inline-flex items-center justify-center gap-1 rounded-lg border px-1.5 py-0.5 text-size-caption leading-4 shadow-sm transition-all min-[800px]:px-2 min-[760px]:w-[calc((100%_-_1.25rem)/6)] min-[840px]:w-auto'
const CHIP_ON = 'border-transparent bg-foreground text-background'
const CHIP_OFF =
  'border-line-divider bg-card text-muted-foreground hover:border-line-container hover:text-foreground'

export function HomeCapabilityAtlas() {
  const t = useTranslations('marketing.atlas')
  const [query, setQuery] = React.useState('')
  const [activeDomain, setActiveDomain] = React.useState<string>(ALL)
  const [hovered, setHovered] = React.useState<CapabilityItem | null>(null)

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

  const bindHover = (item: CapabilityItem) => ({
    onMouseEnter: () => setHovered(item),
    onFocus: () => setHovered(item),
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
      {/* 标题区：编辑风小眉题 + 大号黑体主标题，紧凑给 96 项能力留出一屏空间 */}
      <div className="flex flex-col items-center gap-0.5 text-center">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="h-px w-5 bg-line-container min-[768px]:w-8" />
          <p className="font-edix text-size-badge uppercase leading-3 tracking-[0.28em] text-muted-foreground">
            {t('titleEn')}
          </p>
          <span aria-hidden="true" className="h-px w-5 bg-line-container min-[768px]:w-8" />
        </div>
        <h2 className="text-display-xl font-extrabold tracking-tight text-foreground">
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
              className="absolute right-1.5 top-1/2 z-10 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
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
            return (
              <button
                key={d.id}
                type="button"
                aria-pressed={active}
                onClick={() => pickDomain(d.id)}
                className={`${CHIP_BASE} ${active ? CHIP_ON : CHIP_OFF}`}
              >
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
          /* 单领域详情：黑色图标 + 浅灰条目底，两列排布仍在一屏内 */
          <div className="relative mx-auto w-full max-w-4xl overflow-hidden rounded-2xl bg-card shadow-sm">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-foreground"
            />
            <div className="relative p-3 min-[768px]:p-4">
              {domains.map(({ domain, items }) => {
                const Icon = domain.icon
                return (
                  <div key={domain.id} className="flex flex-col gap-2">
                    <div className="flex items-start gap-2.5">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-foreground text-background shadow-sm">
                        <Icon className="h-6 w-6" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="flex items-center gap-1.5 text-heading font-extrabold leading-7 tracking-tight text-foreground">
                          {domain.name}
                          <span className="rounded-md bg-secondary px-1.5 py-0.5 text-size-caption font-semibold leading-4 text-foreground">
                            {items.length}
                            {t('itemsUnit')}
                          </span>
                        </h3>
                        <p className="mt-0.5 text-label leading-5 text-muted-foreground">
                          {domain.tagline}
                        </p>
                      </div>
                    </div>
                    <ul className="grid grid-cols-1 gap-x-3 gap-y-1 min-[640px]:grid-cols-2">
                      {items.map((item) => (
                        <li key={item.id}>
                          <Link
                            href={item.href}
                            onClick={
                              item.opensChat
                                ? () => useAiPanelStore.getState().openPanel()
                                : undefined
                            }
                            prefetch={false}
                            title={`${item.name}：${item.desc}`}
                            {...bindHover(item)}
                            className="group flex items-start gap-1 rounded-lg bg-secondary/60 px-2 py-1 transition-colors hover:bg-secondary focus-visible:outline-2 focus-visible:outline-line-focus dark:bg-secondary/40 dark:hover:bg-secondary/70"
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
              return (
                <div
                  key={domain.id}
                  className="group relative flex min-w-0 flex-col gap-1 overflow-hidden rounded-xl bg-card p-2 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md min-[1100px]:p-2.5"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-foreground text-background transition-transform duration-200 group-hover:scale-105">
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
                  <ul className="flex flex-wrap gap-x-0.5 gap-y-0.5">
                    {items.map((item) => (
                      <li key={item.id} className="min-w-0">
                        <Link
                          href={item.href}
                          onClick={
                            item.opensChat
                              ? () => useAiPanelStore.getState().openPanel()
                              : undefined
                          }
                          prefetch={false}
                          title={`${item.name}：${item.desc}`}
                          {...bindHover(item)}
                          className="inline-block rounded-md bg-secondary/70 px-0.5 py-0.5 text-label leading-4 text-foreground/80 transition-colors hover:bg-foreground hover:text-background focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-line-focus min-[1100px]:px-1 dark:bg-secondary/50"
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

      {/* 悬停 / 聚焦提示条：白底轻阴影胶囊，不占格子的同时让 96 项能力的说明都能被看到 */}
      <div className="flex min-h-6 items-center justify-center px-2">
        <div className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-card px-3 py-0.5 text-center text-size-caption leading-5 text-muted-foreground shadow-sm">
          {hovered ? (
            <>
              <Sparkles className="h-3 w-3 shrink-0 text-foreground" aria-hidden="true" />
              <span className="min-w-0">
                <span className="font-semibold text-foreground">{hovered.name}</span>：
                {hovered.desc}
              </span>
            </>
          ) : (
            <>
              <Sparkles className="h-3 w-3 shrink-0 text-foreground" aria-hidden="true" />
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
          className="inline-flex items-center gap-1 font-medium text-foreground transition-colors hover:text-muted-foreground"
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
          className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-0.5 font-semibold text-primary-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
        >
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          {t('askAi')}
        </button>
      </div>
    </section>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠