// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 工具中心 —— 共享屏 ToolsScreen 的 Web 承载器。
 *
 * 屏本来就直接对齐本页:三类(ai/dev/efficiency)同一套 Zap/Code/Wrench 图标,
 * ToolRow 与 ToolItem 字段一致(id/name/description/url/category),连空态文案都同源。
 * 唯一差异是列数,屏新增 numColumns 后由这里传 3,对齐原页面
 * min-[640px]:2 / min-[1024px]:3。
 * Web 侧只保留 /api/tools 取数、加载态、站内/站外跳转。
 */

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { ToolsScreen, type ToolRow } from '@ihui/rn-app/pilot'

import { fetchApi } from '@/lib/api'
import { useTheme } from '@/hooks/use-theme'

interface ToolItem {
  id: string
  name: string
  description: string
  category: 'ai' | 'dev' | 'efficiency'
  url: string
}

async function fetchTools(): Promise<ToolItem[]> {
  const r = await fetchApi<{ list: ToolItem[] }>('/api/tools')
  if (r.success && r.data && Array.isArray(r.data.list)) return r.data.list
  return []
}

export default function ToolsPage() {
  const t = useTranslations()
  const router = useRouter()
  const { resolvedTheme } = useTheme()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['tools'],
    queryFn: fetchTools,
  })

  // 2026-12-10 页面治理：GET /api/tools 后端尚未实现，接口恒回空列表，
  // 导致「工具中心」有入口无内容。这里用站内已上线的真实工具兜底，
  // 保证 FamilyNavBar「工具中心」点进来可用；接口一旦有数据，自动以接口为准。
  const tools = React.useMemo<ToolRow[]>(() => {
    const remote = (data ?? []).map((item) => ({
      id: item.id,
      name: item.name,
      description: item.description,
      url: item.url,
      category: item.category,
    }))
    if (remote.length > 0) return remote
    return [
      {
        id: 'builtin-pdf',
        name: t('nav.pdfTools'),
        description: t('toolsPage.pdfDesc'),
        url: '/tools/pdf',
        category: 'efficiency',
      },
      {
        id: 'builtin-stt',
        name: t('nav.eduAiStt'),
        description: t('toolsPage.sttDesc'),
        url: '/tools/voice-stt',
        category: 'ai',
      },
      {
        id: 'builtin-fx',
        name: '汇率参考与换算',
        description: '25 个法币 + USDT 参考汇率、中文名与金额换算',
        url: '/tools/exchange-rates',
        category: 'efficiency',
      },
    ]
  }, [data, t])

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 pb-4 pt-5">
      {/* 页头由 Web 画:口径对齐回滚前版本(text-display 标题 + text-label 副标题) */}
      <div>
        <h1 className="text-display font-bold tracking-tight">{t('toolsPage.title')}</h1>
        <p className="text-label text-muted-foreground">{t('toolsPage.subtitle')}</p>
      </div>
      <ToolsScreen
        t={t}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
        onBack={() => router.back()}
        loading={isLoading}
        error={tools.length > 0 ? null : error ? (error as Error).message : null}
        tools={tools}
        onRefresh={() => {
          void refetch()
        }}
        onOpenTool={(tool) => {
          if (tool.url.startsWith('/')) router.push(tool.url)
          else window.open(tool.url, '_blank', 'noopener,noreferrer')
        }}
        numColumns={3}
        hideHeader
        hideBackground
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
