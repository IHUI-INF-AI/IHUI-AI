// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, type Announcement } from '@/lib/content'

/**
 * 公告自动更新(2026-12-19 修通接线)。
 *
 * 根因:2026-10-24 写的 useAnnouncementMarqueeItems 没有任何调用方,Marquee 组件
 * 永远落到 i18n 静态文案(marketing.marquee.items),后台 /admin/announcements
 * 发布/下架公告后官网首页公告栏纹丝不动 —— "公告栏不会自动更新"的成因。
 * 统一由本文件取公开端点 GET /api/announcements(后端按 is_published +
 * published_at + expires_at 过滤,置顶在前、发布时间倒序):
 * - 官网首页跑马灯(Marquee)读 useAnnouncementMarqueeItems,后台发布后最迟
 *   REFETCH_INTERVAL_MS 自动跟随,不需要刷新页面;
 * - 工作台首页公告条读 useLatestAnnouncement,按公告 id 记忆关闭态,新公告会重新出现。
 *
 * 按端定向(李总 2026-10-24 定案):全端统一这一个接口,web 端传 ?platform=web;
 * 登录用户由后端自动附带 isRead 标记(本 hook 不使用,只取标题)。
 */

/** 跑马灯最多展示的公告条数(与 Marquee 视觉密度匹配) */
const MARQUEE_LIMIT = 8

/** 拉取间隔:公告自动更新的节流(公开端点,成本可忽略) */
const REFETCH_INTERVAL_MS = 5 * 60 * 1000

/** web 端公告查询(按端定向,2026-10-24) */
const WEB_ANNOUNCEMENTS_URL = '/api/announcements?platform=web'

/** 同一份公开公告数据,跑马灯与工作台公告条共用一条缓存 */
const WEB_ANNOUNCEMENTS_QUERY_KEY = ['announcements', 'web'] as const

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

/** 跑马灯公告列表(置顶在前、发布时间倒序,最多 MARQUEE_LIMIT 条);无公告返回 null */
export function useAnnouncementMarqueeItems(): { id: string; text: string }[] | null {
  const { data } = useWebAnnouncements()
  return React.useMemo(() => {
    if (!data || data.length === 0) return null
    // 防御性排序:后端已置顶+时间倒序,前端再排一次防数据源变化
    const sorted = [...data].sort((a, b) => {
      if (!!a.isPinned !== !!b.isPinned) return a.isPinned ? -1 : 1
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    })
    return sorted.slice(0, MARQUEE_LIMIT).map((a) => ({ id: a.id, text: a.title }))
  }, [data])
}

/** 最新一条公告(工作台首页公告条用):无公告返回 null */
export function useLatestAnnouncement(): { id: string; title: string } | null {
  const { data } = useWebAnnouncements()
  const first = data?.[0]
  return first ? { id: first.id, title: first.title } : null
}

/** 最新一条公告标题(兼容旧出口);无则 null 走 i18n 兜底 */
export function useLatestAnnouncementTitle(): string | null {
  return useLatestAnnouncement()?.title ?? null
}
