// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, type Announcement } from '@/lib/content'
import {
  buildHomeTickerItems,
  type TickerActivity,
  type TickerHighlight,
  type TickerItem,
} from '@/lib/home-ticker'

/**
 * 公告/活动实时播报数据源(2026-12-19 修通接线 + 升级「最新动态」播报条)。
 *
 * 根因:2026-10-24 写的 useAnnouncementMarqueeItems 没有任何调用方,Marquee 组件
 * 永远落到 i18n 静态文案(marketing.marquee.items),后台 /admin/announcements
 * 发布/下架公告后官网首页公告栏纹丝不动 —— "公告栏不会自动更新"的成因。
 * 统一由本文件取公开端点(后端按 is_published + published_at + expires_at 过滤):
 * - 官网首页「最新动态」播报条(Marquee)读 useHomeTickerItems:合并后台公告、
 *   后台活动(GET /api/activities),按 REFETCH_INTERVAL_MS 自动刷新 + 切回窗口立即刷新,
 *   后台发布公告/活动/上新通知后无需刷新页面自动上条;
 * - 工作台首页公告条读 useLatestAnnouncement,按公告 id 记忆关闭态,新公告会重新出现。
 *
 * 按端定向(李总 2026-10-24 定案):全端统一这一个接口,web 端传 ?platform=web;
 * 登录用户由后端自动附带 isRead 标记(本 hook 不使用,只取标题)。
 */

/** 拉取间隔:播报条自动更新的节流(公开端点,成本可忽略);从 5 分钟收紧到 60 秒 */
const REFETCH_INTERVAL_MS = 60 * 1000

/** web 端公告查询(按端定向,2026-10-24) */
const WEB_ANNOUNCEMENTS_URL = '/api/announcements?platform=web'
/** 公开活动列表(后端只返回 published;是否进行中/已结束由前端按当前时间算) */
const WEB_ACTIVITIES_URL = '/api/activities'
/** 全自动动态:应用最新版本 + 近 14 天能力上新(后端自动聚合,无需人工维护) */
const WEB_HIGHLIGHTS_URL = '/api/home/highlights'

/** 同一份公开公告数据,跑马灯与工作台公告条共用一条缓存 */
const WEB_ANNOUNCEMENTS_QUERY_KEY = ['announcements', 'web'] as const
const WEB_ACTIVITIES_QUERY_KEY = ['activities', 'web-ticker'] as const
const WEB_HIGHLIGHTS_QUERY_KEY = ['home-highlights', 'web-ticker'] as const

/**
 * 内部研发/联调口径的公告不进入面向用户的首页（后台仍可在公告管理中查看）。
 * 例："平台功能更新：跨端共享屏收编" 属内部研发进展，不是用户需要看的运营通知。
 */
const INTERNAL_ANNOUNCEMENT_PATTERN =
  /跨端共享屏|共享屏收编|收编|E2E|联调|种子数据|接口联调|回滚演练|灰度发布/i

function isPublicAnnouncement(announcement: Announcement): boolean {
  return !INTERNAL_ANNOUNCEMENT_PATTERN.test(announcement.title)
}

function useWebAnnouncements() {
  return useQuery<Announcement[]>({
    queryKey: WEB_ANNOUNCEMENTS_QUERY_KEY,
    queryFn: async () => {
      const d = await api<{ list: Announcement[] }>(WEB_ANNOUNCEMENTS_URL)
      return d.list ?? []
    },
    staleTime: REFETCH_INTERVAL_MS,
    refetchInterval: REFETCH_INTERVAL_MS,
    refetchOnWindowFocus: true,
    retry: 1,
  })
}

function useWebActivities() {
  return useQuery<TickerActivity[]>({
    queryKey: WEB_ACTIVITIES_QUERY_KEY,
    queryFn: async () => {
      const d = await api<{ list: TickerActivity[] }>(WEB_ACTIVITIES_URL)
      return d.list ?? []
    },
    staleTime: REFETCH_INTERVAL_MS,
    refetchInterval: REFETCH_INTERVAL_MS,
    refetchOnWindowFocus: true,
    retry: 1,
  })
}

function useWebHighlights() {
  return useQuery<TickerHighlight[]>({
    queryKey: WEB_HIGHLIGHTS_QUERY_KEY,
    queryFn: async () => {
      const d = await api<{ list: TickerHighlight[] }>(WEB_HIGHLIGHTS_URL)
      return d.list ?? []
    },
    staleTime: REFETCH_INTERVAL_MS,
    refetchInterval: REFETCH_INTERVAL_MS,
    refetchOnWindowFocus: true,
    retry: 1,
  })
}

/**
 * 首页「最新动态」播报条列表(后台公告 + 活动 + 全自动应用更新/能力上新,
 * 装配规则见 lib/home-ticker.ts);三个来源都还没数据/都为空时返回 null,
 * 由 Marquee 回落 i18n 静态兜底。
 */
export function useHomeTickerItems(): TickerItem[] | null {
  const { data: announcements } = useWebAnnouncements()
  const { data: activities } = useWebActivities()
  const { data: highlights } = useWebHighlights()
  return React.useMemo(() => {
    if (!announcements && !activities && !highlights) return null
    const items = buildHomeTickerItems(
      (announcements ?? []).filter(isPublicAnnouncement),
      activities ?? [],
      Date.now(),
      highlights ?? [],
    )
    return items.length > 0 ? items : null
  }, [announcements, activities, highlights])
}

/** 最新一条面向用户的公告(工作台首页公告条用):过滤内部研发公告,无则返回 null */
export function useLatestAnnouncement(): { id: string; title: string } | null {
  const { data } = useWebAnnouncements()
  const first = data?.find(isPublicAnnouncement)
  return first ? { id: first.id, title: first.title } : null
}

/** 最新一条公告标题(兼容旧出口);无则 null 走 i18n 兜底 */
export function useLatestAnnouncementTitle(): string | null {
  return useLatestAnnouncement()?.title ?? null
}

export type PlatformUpdateKind =
  'update' | 'feature' | 'app-update' | 'warning' | 'maintenance' | 'notice'

export interface PlatformUpdateItem {
  id: string
  kind: PlatformUpdateKind
  title: string
  summary?: string
  publishedAt?: string
  href?: string
}

/** 把公告 Markdown 正文压成一行纯文本摘要,供平台动态卡片展示 */
function toPlainExcerpt(text: string | undefined, max = 72): string | undefined {
  if (!text) return undefined
  const plain = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/^[-*+]\s+/gm, '')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!plain) return undefined
  return plain.length > max ? `${plain.slice(0, max).trimEnd()}…` : plain
}

const PLATFORM_ANNOUNCEMENT_KIND: Record<string, PlatformUpdateKind> = {
  update: 'update',
  warning: 'warning',
  maintenance: 'maintenance',
  info: 'notice',
}

/**
 * 官网「平台动态」Tab 数据:不再混用外部新闻,只聚合智汇AI自己的
 * 正式公告(/api/announcements)+ 版本更新/功能上新(/api/home/highlights)。
 */
export function usePlatformUpdates() {
  const announcements = useWebAnnouncements()
  const highlights = useWebHighlights()

  const items = React.useMemo<PlatformUpdateItem[]>(() => {
    const highlightItems: PlatformUpdateItem[] = (highlights.data ?? [])
      .filter((h) => Boolean(h?.id && h?.text))
      .map((h) => ({
        id: `highlight-${h.id}`,
        kind: h.kind === 'app-update' ? 'app-update' : 'feature',
        title: h.text,
        publishedAt: h.publishedAt,
        href: h.href,
      }))

    const announcementItems: PlatformUpdateItem[] = (announcements.data ?? [])
      .filter(isPublicAnnouncement)
      .slice()
      .sort((a, b) => {
        if (!!a.isPinned !== !!b.isPinned) return a.isPinned ? -1 : 1
        return Date.parse(b.publishedAt) - Date.parse(a.publishedAt)
      })
      .map((a) => ({
        id: `announcement-${a.id}`,
        kind: PLATFORM_ANNOUNCEMENT_KIND[a.type] ?? 'notice',
        title: a.title,
        summary: toPlainExcerpt(a.content),
        publishedAt: a.publishedAt,
        href: `/news/announcements/${a.id}`,
      }))

    return [...highlightItems, ...announcementItems]
  }, [announcements.data, highlights.data])

  return {
    items,
    isLoading: items.length === 0 && (announcements.isLoading || highlights.isLoading),
    isError: items.length === 0 && (announcements.isError || highlights.isError),
    isRefetching: announcements.isRefetching || highlights.isRefetching,
    refetch: () => {
      void announcements.refetch()
      void highlights.refetch()
    },
  }
}
