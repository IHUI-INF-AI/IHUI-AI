// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ViewMoreLink } from '@/components/common/view-more-link'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { FileText, type LucideIcon } from 'lucide-react'
import { Card } from '@ihui/ui-react'
import { toMediaImageUrl } from '@/lib/media-proxy'

export interface HomeItem {
  id: string
  title: string
  cover?: string
  meta?: string
  price?: string
  href: string
}

interface ModuleSectionProps {
  title: string
  englishTitle: string
  icon: LucideIcon
  href: string
  queryKey: readonly unknown[]
  queryFn: () => Promise<HomeItem[]>
  variant?: 'card' | 'list'
}

export function ModuleSection({
  title,
  englishTitle,
  icon: Icon,
  href,
  queryKey,
  queryFn,
  variant = 'card',
}: ModuleSectionProps) {
  const t = useTranslations('home.moduleSection')
  const tc = useTranslations('common')
  // 性能:工作台首屏下方有 10 个模块卡片,全部在 hydration 瞬间同时发请求会挤占首屏带宽与主线程。
  // 卡片滚动进入视口时才真正取数;未滚动的留 6 秒兜底,保证直接深链/测试等待也能看到数据。
  const cardRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(false)
  useEffect(() => {
    if (active) return
    const el = cardRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setActive(true)
      return
    }
    let done = false
    const activate = () => {
      if (done) return
      done = true
      setActive(true)
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          activate()
          observer.disconnect()
        }
      },
      { rootMargin: '0px' },
    )
    observer.observe(el)
    const fallback = window.setTimeout(activate, 6000)
    return () => {
      observer.disconnect()
      window.clearTimeout(fallback)
    }
  }, [active])
  const { data: items = [], isLoading } = useQuery({
    queryKey,
    queryFn,
    enabled: active,
    retry: false,
    staleTime: 5 * 60 * 1000,
  })

  return (
    <Card ref={cardRef} className="overflow-hidden">
      <header className="flex items-center justify-between gap-3 px-5 pb-3 pt-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/5 text-primary">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="flex min-w-0 items-baseline gap-2">
            <h2 className="truncate text-base font-semibold">{title}</h2>
            {englishTitle && /[A-Za-z]/.test(englishTitle) && englishTitle !== title && (
              <span className="hidden truncate text-label uppercase tracking-wide text-muted-foreground/50 min-[520px]:inline">
                {englishTitle}
              </span>
            )}
          </div>
        </div>
        <ViewMoreLink label={tc('more')} href={href} />
      </header>
      <div className="px-5 pb-5">
        {!active || isLoading ? (
          variant === 'list' ? (
            <div className="space-y-3 py-1" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-3.5 w-1/2 animate-pulse rounded-md bg-muted" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="space-y-2">
                  <div className="aspect-video animate-pulse rounded-md bg-muted" />
                  <div className="h-3.5 w-3/4 animate-pulse rounded-md bg-muted" />
                </div>
              ))}
            </div>
          )
        ) : items.length === 0 ? (
          <div className="flex h-32 flex-col items-center justify-center gap-2 rounded-lg bg-muted/30 text-body text-muted-foreground">
            <Icon className="h-5 w-5 opacity-50" aria-hidden="true" />
            <span>{t('noData')}</span>
          </div>
        ) : variant === 'list' ? (
          <ul className="space-y-0.5">
            {items.map((item, index) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  className="group flex items-center gap-3 rounded-md px-2.5 py-2.5 transition-colors hover:bg-muted/40"
                >
                  <span className="w-5 shrink-0 text-label font-medium tabular-nums text-muted-foreground/60">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="line-clamp-1 flex-1 text-body font-medium text-foreground group-hover:text-primary">
                    {item.title}
                  </span>
                  {item.meta && (
                    <span className="shrink-0 text-label text-muted-foreground/70">
                      {item.meta}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {items.map((item) => (
              <ModuleItemCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>
    </Card>
  )
}

function ModuleItemCard({ item }: { item: HomeItem }) {
  return (
    <Link
      href={item.href}
      className="group flex flex-col gap-2.5 rounded-lg bg-muted/30 p-2 transition-colors hover:bg-muted/50"
    >
      <div className="relative aspect-video overflow-hidden rounded-md bg-muted">
        {item.cover ? (
          <Image
            src={toMediaImageUrl(item.cover)}
            alt={item.title}
            fill
            unoptimized
            fetchPriority="low"
            decoding="async"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            sizes="(max-width: 640px) 45vw, 260px"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-primary/5 via-muted/40 to-muted text-muted-foreground/45">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-card/70 shadow-elevation-sm">
              <FileText className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
        )}
      </div>
      <div className="min-w-0 space-y-1 px-1 pb-1">
        <h3 className="line-clamp-2 min-h-10 text-body font-medium leading-5 text-foreground group-hover:text-primary">
          {item.title}
        </h3>
        {item.meta && <p className="line-clamp-1 text-label text-muted-foreground">{item.meta}</p>}
        {item.price && <span className="section-title-sm text-primary">{item.price}</span>}
      </div>
    </Link>
  )
}