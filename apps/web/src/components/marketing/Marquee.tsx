// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect, useRef, useState } from 'react'
import type { ComponentType } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  AlertTriangle,
  CalendarClock,
  ChevronRight,
  Download,
  Info,
  Megaphone,
  Sparkles,
  Wrench,
} from 'lucide-react'
import { Flame } from '@/components/icons/lucide-safe'
import { cn } from '@/lib/utils'
import type { TickerKind } from '@/lib/home-ticker'
import { useHomeTickerItems } from '@/hooks/use-announcements'

interface MarqueeItem {
  id: string
  text: string
  kind?: TickerKind
  href?: string
  isNew?: boolean
}

interface MarqueeProps {
  items?: MarqueeItem[]
}

type KindBadgeKey =
  | 'kinds.update'
  | 'kinds.appUpdate'
  | 'kinds.activityLive'
  | 'kinds.activitySoon'
  | 'kinds.notice'
  | 'kinds.warning'
  | 'kinds.maintenance'

/**
 * 播报条徽标:类别色只走全站语义状态 token(浅底色 + 状态色文字 + 图标),
 * 不画描边、不用渐变、不用 Tailwind 原始色板(描边系统/设计 token 统一规则)。
 */
type KindIcon = ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>

const KIND_META: Record<
  TickerKind,
  { badgeKey: KindBadgeKey; icon: KindIcon; className: string }
> = {
  update: {
    badgeKey: 'kinds.update',
    icon: Sparkles,
    className: 'bg-success-tint text-success-text',
  },
  'app-update': {
    badgeKey: 'kinds.appUpdate',
    icon: Download,
    className: 'bg-info-tint text-info-text',
  },
  'activity-live': {
    badgeKey: 'kinds.activityLive',
    icon: Flame,
    className: 'bg-danger-tint text-danger-text',
  },
  'activity-soon': {
    badgeKey: 'kinds.activitySoon',
    icon: CalendarClock,
    className: 'bg-warning-tint text-warning-text',
  },
  notice: {
    badgeKey: 'kinds.notice',
    icon: Info,
    className: 'bg-muted text-muted-foreground',
  },
  warning: {
    badgeKey: 'kinds.warning',
    icon: AlertTriangle,
    className: 'bg-warning-tint text-warning-text',
  },
  maintenance: {
    badgeKey: 'kinds.maintenance',
    icon: Wrench,
    className: 'bg-warning-tint text-warning-text',
  },
}

/**
 * 官网首页「最新动态」播报条(2026-12-19 升级为自动更新 + 最吸睛版)。
 *
 * 数据优先级:显式 items prop > useHomeTickerItems(后台公告 + 活动 + 全自动应用更新/能力上新) >
 * i18n 静态兜底(marketing.marquee.items,仅在接口无数据/失败时出现)。
 * 条目带彩色类别徽标(上新/更新/活动/预告/公告/提醒/维护),可点击直达详情页或下载页;
 * 多条时无缝滚动、悬停暂停,系统开启「减少动效」时静止展示。
 */
export function Marquee({ items }: MarqueeProps) {
  const t = useTranslations('marketing.marquee')
  // 后台公告/活动实时数据(60 秒自动刷新 + 切回窗口立即刷新);无数据才落到 i18n 静态兜底
  const live = useHomeTickerItems()
  // 2026-07-25 修复:next-intl 在 key 缺失时 t.raw 返回 undefined/对象 而非数组,
  // 旧代码 fallback.map 会报 "fallback.map is not a function",加 Array.isArray 保护 + 空数组兜底。
  const raw = t.raw('items') as unknown
  const fallback: string[] = Array.isArray(raw) ? (raw as string[]) : []
  const list: MarqueeItem[] =
    items && items.length > 0
      ? items
      : live && live.length > 0
        ? live
        : fallback.map((text, i) => ({ id: String(i), text }))

  const looped = list.length > 1
  // 2026-12-23 性能：播报条是无限滚动动画，页面在后台、窗口失焦或滚出屏幕时仍在逐帧合成
  // （实测桌面端空闲时 WebView2 显卡进程每 10 秒空耗约 0.65 秒 CPU）。不可见时暂停，回到前台自动继续。
  const trackRef = useRef<HTMLDivElement | null>(null)
  const [frozen, setFrozen] = useState(false)
  useEffect(() => {
    const el = trackRef.current
    if (!looped || !el) return
    let onScreen = true
    const sync = () => {
      setFrozen(document.visibilityState !== 'visible' || !document.hasFocus() || !onScreen)
    }
    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              onScreen = entries[0]?.isIntersecting ?? true
              sync()
            },
            { threshold: 0 },
          )
        : null
    io?.observe(el)
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('focus', sync)
    window.addEventListener('blur', sync)
    sync()
    return () => {
      io?.disconnect()
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('focus', sync)
      window.removeEventListener('blur', sync)
    }
  }, [looped])

  if (list.length === 0) return null
  const rendered = looped ? [...list, ...list] : list

  return (
    // 2026-07-20 改:加 w-full 让 marquee 容器撑满父容器
    // (父容器已无 max-w-7xl 限制,撑满营销区域 1962/2449px;
    // marquee 容器之前无 w-full,按内容收缩,导致右侧 25% 黑地)
    <div
      className="relative flex w-full items-center gap-2 overflow-hidden rounded-lg bg-card px-2.5 py-2 text-card-foreground shadow-elevation-md ring-1 ring-line-divider sm:gap-2.5 sm:px-3"
      aria-label={t('ariaLabel')}
    >
      <Link
        href="/news/announcements"
        aria-label={t('viewAll')}
        className="flex shrink-0 items-center gap-1.5 rounded-md bg-cta px-2 py-1 text-label font-semibold text-cta-foreground transition-colors hover:bg-cta/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-line-focus"
      >
        <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
        {t('label')}
      </Link>
      <div className="relative min-w-0 flex-1 overflow-hidden">
        <div
          ref={trackRef}
          style={frozen ? { animationPlayState: 'paused' } : undefined}
          className={cn(
            'flex w-max items-center whitespace-nowrap will-change-transform',
            looped && 'animate-marquee-pausable motion-reduce:animate-none',
          )}
        >
          {rendered.map((item, idx) => {
            const isClone = looped && idx >= list.length
            const meta = item.kind ? KIND_META[item.kind] : null
            const Icon = meta?.icon
            const itemClass =
              'mx-3 inline-flex items-center gap-1.5 text-label text-foreground transition-colors'
            const inner = (
              <>
                {meta && Icon ? (
                  <span
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1 rounded-xs px-1.5 py-0.5 text-size-caption font-medium',
                      meta.className,
                    )}
                  >
                    <Icon className="h-3 w-3" aria-hidden="true" />
                    {t(meta.badgeKey)}
                  </span>
                ) : (
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-xs bg-primary"
                    aria-hidden="true"
                  />
                )}
                <span className="font-medium">{item.text}</span>
                {item.href ? (
                  <ChevronRight
                    className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                ) : null}
              </>
            )
            return item.href ? (
              <Link
                key={`${item.id}-${idx}`}
                href={item.href}
                tabIndex={isClone ? -1 : undefined}
                aria-hidden={isClone || undefined}
                className={cn(itemClass, 'hover:text-primary')}
              >
                {inner}
              </Link>
            ) : (
              <span
                key={`${item.id}-${idx}`}
                aria-hidden={isClone || undefined}
                className={itemClass}
              >
                {inner}
              </span>
            )
          })}
        </div>
      </div>
    </div>
  )
}
