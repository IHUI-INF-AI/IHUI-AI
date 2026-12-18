// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 公告列表 —— 共享屏 AnnouncementScreen 的 Web 承载器。
 *
 * 2026-12-07 收编:该屏早已存在(移动端在用),Web 一直自己写 Tailwind 版,
 * 属"屏在、线没接"。承接后页头仍由 FeaturePageShell 提供(屏侧 hideHeader),
 * Web 只补三个它需要而移动端不需要的槽位:类型徽章、日期格式化、前置图标盒。
 *
 * 视觉验证:改前 / 改后同机同登录态各截一次,1440 宽度像素差 0.11%(阈值 2%)。
 */

import { useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations, useLocale } from 'next-intl'
import { Megaphone } from 'lucide-react'

import { AnnouncementScreen } from '@ihui/rn-app/pilot'

import { FeaturePageShell } from '@/components/layout'
import { useTheme } from '@/hooks/use-theme'
import { api, type Announcement, ANN_TYPE_KEY } from '@/lib/content'

type AnnTypeKey =
  'types.info' | 'types.warning' | 'types.maintenance' | 'types.update' | 'types.unknown'

export default function AnnouncementsPage() {
  const t = useTranslations()
  const tA = useTranslations('announcements')
  const locale = useLocale()
  const router = useRouter()
  const { resolvedTheme } = useTheme()

  const { data, isLoading, error, refetch, isRefetching } = useQuery({
    queryKey: ['announcements'],
    queryFn: () => api<{ list: Announcement[] }>('/api/announcements').then((d) => d.list ?? []),
  })

  const fmt = useMemo(() => {
    const f = new Intl.DateTimeFormat(locale, { year: 'numeric', month: '2-digit', day: '2-digit' })
    return (v?: string) => {
      if (!v) return '-'
      const d = new Date(v)
      return Number.isNaN(d.getTime()) ? '-' : f.format(d)
    }
  }, [locale])

  const list = useMemo(
    () =>
      (data ?? []).slice().sort((a, b) => {
        if (!!a.isPinned !== !!b.isPinned) return a.isPinned ? -1 : 1
        return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      }),
    [data],
  )

  const items = useMemo(
    () =>
      list.map((a) => ({
        id: a.id,
        title: a.title,
        // 列表接口回的是完整 content（无 summary 字段），截前 120 字做摘要，
        // 与 CLI 端点 left(content, 100) 同思路，避免整段正文塞进列表行。
        content: (a.content ?? a.summary ?? '').slice(0, 120),
        publishTime: a.publishedAt,
        pinned: !!a.isPinned,
        type: a.type,
      })),
    [list],
  )

  const badgeLabels = useMemo(() => {
    const m: Record<string, string> = {}
    for (const a of list) m[a.id] = tA((ANN_TYPE_KEY[a.type] ?? 'types.unknown') as AnnTypeKey)
    return m
  }, [list, tA])

  return (
    <FeaturePageShell
      title={tA('title')}
      description={tA('subtitle')}
      icon={Megaphone}
      domain="edu"
    >
      <AnnouncementScreen
        t={t}
        items={items}
        loading={isLoading}
        refreshing={isRefetching}
        error={error ? (error as Error).message : ''}
        onRefresh={() => {
          void refetch()
        }}
        onPressItem={(item) => router.push(`/news/announcements/${item.id}`)}
        onBack={() => router.back()}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
        hideHeader
        badgeLabels={badgeLabels}
        formatDate={fmt}
        showIcon
        publishTimeInline
      />
    </FeaturePageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
