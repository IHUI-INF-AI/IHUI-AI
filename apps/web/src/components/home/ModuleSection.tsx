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
import { Loader2, FileText, type LucideIcon } from 'lucide-react'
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
      <header className="flex items-center justify-between bg-muted/40 px-5 py-3">
        <div className="flex items-center gap-2">
          <Icon className="h-5 w-5 text-primary" />
          <h2 className="text-base font-semibold">{title}</h2>
          <span className="text-label uppercase tracking-wide text-muted-foreground/50">
            {englishTitle}
          </span>
        </div>
        <ViewMoreLink label={tc('more')} href={href} />
      </header>
      <div className="p-3">
        {!active || isLoading ? (
          <div className="flex h-32 items-center justify-center text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex h-32 items-center justify-center text-body text-muted-foreground">
            {t('noData')}
          </div>
        ) : variant === 'list' ? (
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  className="flex items-center gap-2 py-2.5 transition-colors hover:text-primary"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary/40" />
                  <span className="line-clamp-1 flex-1 text-body">{item.title}</span>
                  {item.meta && (
                    <span className="shrink-0 text-label text-muted-foreground/60">
                      {item.meta}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="grid grid-cols-2 gap-3 tablet-lg:grid-cols-4">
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
      className="group flex flex-col overflow-hidden rounded-lg border border-line-container bg-card transition-colors hover:bg-primary/5"
    >
      <div className="relative aspect-video overflow-hidden bg-muted">
        {item.cover ? (
          <Image
            src={toMediaImageUrl(item.cover)}
            alt={item.title}
            fill
            unoptimized
            fetchPriority="low"
            decoding="async"
            className="object-cover transition-transform group-hover:scale-105"
            sizes="240px"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-primary/10 to-muted text-muted-foreground/30">
            <FileText className="h-8 w-8" />
          </div>
        )}
      </div>
      <div className="space-y-1 p-2.5">
        <h3 className="line-clamp-1 text-body font-medium">{item.title}</h3>
        {item.meta && <p className="line-clamp-1 text-label text-muted-foreground">{item.meta}</p>}
        {item.price && <span className="section-title-sm text-primary">{item.price}</span>}
      </div>
    </Link>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
