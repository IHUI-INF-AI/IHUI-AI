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
 * Web 侧只保留站内工具静态清单与站内/站外跳转。
 */

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { ToolsScreen, type ToolRow } from '@ihui/rn-app/pilot'

import { useTheme } from '@/hooks/use-theme'

export default function ToolsPage() {
  const t = useTranslations()
  const router = useRouter()
  const { resolvedTheme } = useTheme()

  // 2026-12-17 页面治理：GET /api/tools 后端从未实现，移除该未完成入口与恒空请求，
  // 只展示站内已上线的真实工具，避免用户看到无效加载态和空列表。
  const tools = React.useMemo<ToolRow[]>(
    () => [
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
        name: t('toolsPage.exchangeRatesTitle'),
        description: t('toolsPage.exchangeRatesDesc'),
        url: '/tools/exchange-rates',
        category: 'efficiency',
      },
    ],
    [t],
  )

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 pb-4 pt-5">
      {/* 页头由 Web 画:口径对齐回滚前版本(text-display 标题 + text-label 副标题) */}
      <div>
        <h1 className="page-title">{t('toolsPage.title')}</h1>
        <p className="text-label text-muted-foreground">{t('toolsPage.subtitle')}</p>
      </div>
      <ToolsScreen
        t={t}
        colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
        onBack={() => router.back()}
        loading={false}
        error={null}
        tools={tools}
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
