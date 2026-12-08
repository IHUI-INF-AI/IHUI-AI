// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'

import { listHelpArticles } from '@ihui/api-client'
import { HelpScreen } from '@ihui/rn-app/pilot'
import type { HelpListItem } from '@ihui/types'

import { AiAlert } from '@/components/ai/ai-assist'
import { useTheme } from '@/hooks/use-theme'
import { useToast } from '@/hooks/use-toast'

/**
 * 会员帮助中心(web 承载器):渲染体复用 HelpScreen。
 * 本文件只做:取数、搜索词受控状态、locale 日期格式化、分类·日期标签拼接、
 * mailto 客服按钮与详情跳转。共享屏 2026-12-06 补了 subtitle/showSummary/metaOf/footer 四槽。
 */

interface HelpArticle {
  id?: string
  slug: string
  title: string
  content?: string | null
  summary?: string | null
  category?: string | null
  updatedAt?: string | null
}

const SUPPORT_MAILTO = 'mailto:lizong@aizhs.top'

export default function MemberHelpPage() {
  const t = useTranslations('help')
  const tRoot = useTranslations()
  const locale = useLocale()
  const router = useRouter()
  const { resolvedTheme } = useTheme()
  const toast = useToast()
  const [q, setQ] = React.useState('')

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['member', 'help-articles'],
    queryFn: () =>
      listHelpArticles()
        .then((r) => {
          if (!r.success) throw new Error(r.error)
          return (r.data.list ?? []) as HelpArticle[]
        })
        .catch(() => [] as HelpArticle[]),
  })

  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const fmt = (v?: string | null) => {
    if (!v) return '-'
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? '-' : dateFmt.format(d)
  }

  const items: HelpListItem[] = (data ?? []).map((a, i) => ({
    id: a.id ?? a.slug ?? `article-${i}`,
    question: a.title,
    answer: a.content ?? '',
    slug: a.slug,
    summary: a.summary ?? undefined,
    category: a.category ?? undefined,
    updatedAt: a.updatedAt ?? undefined,
  }))

  const metaOf = (item: HelpListItem) => {
    const parts = [item.category, item.updatedAt ? fmt(item.updatedAt) : undefined].filter(Boolean)
    return parts.length > 0 ? parts.join(' · ') : undefined
  }

  return (
    <div className="space-y-3 px-4 py-3">
      {error && (
        <AiAlert
          ctx={{ channel: 'list', errorCode: 'page.member.help.error' }}
          variant="danger"
          description={(error as Error).message}
        />
      )}
      <HelpScreen
        t={tRoot}
        items={items}
        loading={isLoading}
        refreshing={false}
        error={error ? (error as Error).message : ''}
        expandedId={null}
        onRefresh={() => void refetch()}
        onToggle={() => {}}
        onBack={() => router.back()}
        onToast={(message) => toast.success(message)}
        searchValue={q}
        onSearchChange={setQ}
        searchPlaceholder="搜索问题..."
        subtitle={t('subtitle')}
        showSummary
        metaOf={metaOf}
        onOpenArticle={(slug) => router.push(`/help/${slug}`)}
        footerText="联系客服"
        onPressFooter={() => {
          window.location.href = SUPPORT_MAILTO
        }}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
