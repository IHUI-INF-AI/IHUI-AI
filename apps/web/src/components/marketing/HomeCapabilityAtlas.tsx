// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowUpRight, Search, Sparkles, X } from 'lucide-react'
import { Button, Input } from '@ihui/ui-react'
import { RevealOnView } from '@/components/common/RevealOnView'
import {
  CAPABILITY_DOMAINS,
  CAPABILITY_TOTAL,
  type CapabilityDomain,
  type CapabilityItem,
} from '@/components/marketing/home-capability-atlas'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useChatStore } from '@/stores/chat'

/**
 * 第 2 屏：能力全景（2026-12-21 首页改版核心）
 *
 * 一屏把「智汇 AI 能干的全部实用能力」摊开：10 大领域 / 96 项能力，
 * 每一项都是可点击的真实功能入口（不是宣传词）。支持：
 * - 关键词即时过滤（名称 + 描述 + 领域名）
 * - 领域筛选（点击领域 chip 只看该领域，条目更宽松可读）
 * - 首屏能力速览胶囊派发 `home-atlas-focus` 事件，定位到对应领域
 */

export const HOME_ATLAS_FOCUS_EVENT = 'home-atlas-focus'
export const HOME_ATLAS_SECTION_ID = 'home-capability-atlas'

/** 首屏能力速览 → 能力全景：切换到指定领域并滚到本屏 */
export function focusAtlasDomain(domainId: string): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(HOME_ATLAS_FOCUS_EVENT, { detail: { domainId } }))
  document.getElementById(HOME_ATLAS_SECTION_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const ALL = 'all'

function matchItem(item: CapabilityItem, q: string): boolean {
  if (!q) return true
  return item.name.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q)
}

export function HomeCapabilityAtlas() {
  const t = useTranslations('marketing.atlas')
  const [query, setQuery] = React.useState('')
  const [activeDomain, setActiveDomain] = React.useState<string>(ALL)

  // 监听首屏胶囊的定位事件
  React.useEffect(() => {
    const handler = (e: Event) => {
      const id = (e as CustomEvent<{ domainId?: string }>).detail?.domainId
      if (id && CAPABILITY_DOMAINS.some((d) => d.id === id)) {
        setQuery('')
        setActiveDomain(id)
      }
    }
    window.addEventListener(HOME_ATLAS_FOCUS_EVENT, handler)
    return () => window.removeEventListener(HOME_ATLAS_FOCUS_EVENT, handler)
  }, [])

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

  const askAi = () => {
    const text = query.trim()
    useChatStore.setState(
      text ? { draftInput: `帮我用智汇 AI 完成：${text}`, draftAutoSend: false } : {},
    )
    useAiPanelStore.getState().openPanel()
  }

  return (
    <section
      id={HOME_ATLAS_SECTION_ID}
      aria-label={t('title')}
      className="relative mx-auto w-full max-w-[1440px] space-y-4"
    >
      <RevealOnView as="div" className="text-center">
        <p className="font-edix text-size-badge uppercase tracking-[0.25em] text-primary/70">
          {t('titleEn')}
        </p>
        <h2 className="page-title mt-1 min-[640px]:text-3xl">{t('title')}</h2>
        <p className="mx-auto mt-2 max-w-3xl text-label text-muted-foreground min-[768px]:text-body">
          {t('subtitle', { domains: CAPABILITY_DOMAINS.length, total: CAPABILITY_TOTAL })}
        </p>
      </RevealOnView>

      {/* 搜索 + 领域筛选 */}
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-2.5">
        <div className="relative w-full">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
            aria-label={t('searchPlaceholder')}
            className="h-11 w-full pl-9 pr-10 text-body"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t('clear')}
              className="absolute right-2 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-primary/5 hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>
        <div
          className="flex w-full flex-wrap items-center justify-center gap-1.5"
          role="group"
          aria-label={t('title')}
        >
          <button
            type="button"
            aria-pressed={activeDomain === ALL}
            onClick={() => setActiveDomain(ALL)}
            className={`rounded-md border px-2.5 py-1 text-size-caption transition-colors min-[768px]:text-label ${
              activeDomain === ALL
                ? 'border-line-focus bg-foreground text-background'
                : 'border-line-container text-muted-foreground hover:bg-primary/5 hover:text-foreground'
            }`}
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
                onClick={() => setActiveDomain(active ? ALL : d.id)}
                className={`rounded-md border px-2.5 py-1 text-size-caption transition-colors min-[768px]:text-label ${
                  active
                    ? 'border-line-focus bg-foreground text-background'
                    : 'border-line-container text-muted-foreground hover:bg-primary/5 hover:text-foreground'
                }`}
              >
                {d.name}
              </button>
            )
          })}
        </div>
        {q ? (
          <p className="text-size-caption text-muted-foreground" aria-live="polite">
            {t('matched', { count: matchedCount })}
          </p>
        ) : null}
      </div>

      {/* 领域卡片网格 */}
      {domains.length > 0 ? (
        <div
          className={`grid gap-2.5 ${
            activeDomain === ALL
              ? 'grid-cols-1 min-[600px]:grid-cols-2 min-[1024px]:grid-cols-3 min-[1280px]:grid-cols-4 min-[1600px]:grid-cols-5'
              : 'mx-auto max-w-4xl grid-cols-1 min-[640px]:grid-cols-2'
          }`}
        >
          {domains.map(({ domain, items }, gi) => {
            const Icon = domain.icon
            return (
              <RevealOnView
                key={domain.id}
                delay={Math.min(gi * 0.04, 0.2)}
                className="flex flex-col gap-1.5 rounded-xl bg-card p-3 shadow-sm"
              >
                <div className="flex items-start gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="flex items-baseline gap-1.5 text-label font-semibold text-foreground min-[768px]:text-body">
                      <span className="truncate">{domain.name}</span>
                      <span className="shrink-0 text-size-badge font-normal text-muted-foreground">
                        {items.length}
                        {t('itemsUnit')}
                      </span>
                    </h3>
                    <p className="truncate text-size-badge text-muted-foreground min-[768px]:text-size-caption">
                      {domain.tagline}
                    </p>
                  </div>
                </div>
                <ul className="flex flex-col">
                  {items.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        title={`${item.name}：${item.desc}`}
                        className="group -mx-1 flex items-start gap-1 rounded-md px-1 py-1 transition-colors hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-line-focus"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-label font-medium leading-5 text-foreground">
                            {item.name}
                          </span>
                          <span className="block truncate text-size-badge leading-4 text-muted-foreground min-[768px]:text-size-caption">
                            {item.desc}
                          </span>
                        </span>
                        <ArrowUpRight
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </RevealOnView>
            )
          })}
        </div>
      ) : (
        <div className="mx-auto flex max-w-xl flex-col items-center gap-3 rounded-xl bg-card px-6 py-8 text-center shadow-sm">
          <Sparkles className="h-6 w-6 text-primary" aria-hidden="true" />
          <p className="text-body font-medium text-foreground">{t('empty', { query })}</p>
          <p className="text-label text-muted-foreground">{t('emptyHint')}</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setQuery('')}>
              {t('clear')}
            </Button>
            <Button size="sm" onClick={askAi}>
              {t('askAi')}
            </Button>
          </div>
        </div>
      )}

      {/* 底部出口：全部功能目录 + 让 AI 总管来做 */}
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pb-1 text-label">
        <Link
          href="/all"
          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          {t('browseAll')}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <span className="text-muted-foreground">·</span>
        <button
          type="button"
          onClick={askAi}
          className="font-medium text-primary hover:underline"
        >
          {t('askAi')}
        </button>
      </div>
    </section>
  )
}