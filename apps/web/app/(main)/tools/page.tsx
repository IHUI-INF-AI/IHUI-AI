// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 工具中心（Web 原生版，2026-12-20 收口）。
 *
 * 页面、分类区块与卡片全部使用 Web 端设计系统渲染，不再经 react-native-web
 * 转出 ToolsScreen；工具清单、分类序、跳转逻辑与原有 data-testid 保持不变。
 */

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { ArrowRight, Code, Wrench, Zap } from 'lucide-react'

import { PageShell } from '@/components/common'
import { Card } from '@ihui/ui-react'

type ToolCategory = 'ai' | 'dev' | 'efficiency'

interface ToolRow {
  id: string
  name: string
  description: string
  url: string
  category: ToolCategory
}

const CATEGORIES: {
  key: ToolCategory
  labelKey: 'categoryAi' | 'categoryDev' | 'categoryEfficiency'
  Icon: typeof Zap
}[] = [
  { key: 'ai', labelKey: 'categoryAi', Icon: Zap },
  { key: 'dev', labelKey: 'categoryDev', Icon: Code },
  { key: 'efficiency', labelKey: 'categoryEfficiency', Icon: Wrench },
]

export default function ToolsPage() {
  const t = useTranslations()
  const router = useRouter()

  // 只展示站内已上线的真实工具，避免无效加载态和空列表。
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

  const openTool = (tool: ToolRow) => {
    if (tool.url.startsWith('/')) router.push(tool.url)
    else window.open(tool.url, '_blank', 'noopener,noreferrer')
  }

  return (
    <PageShell back={false} className="mx-auto w-full max-w-5xl space-y-7">
      <div className="space-y-1">
        <h1 className="text-display font-semibold tracking-tight">{t('toolsPage.title')}</h1>
        <p className="text-body text-muted-foreground">{t('toolsPage.subtitle')}</p>
      </div>

      {CATEGORIES.map(({ key, labelKey, Icon }) => {
        const items = tools.filter((item) => item.category === key)
        return (
          <section key={key} data-testid={`tools-section-${key}`} className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-heading font-semibold">{t(`toolsPage.${labelKey}`)}</h2>
            </div>

            {items.length === 0 ? (
              <p className="rounded-lg bg-muted px-4 py-6 text-center text-body text-muted-foreground">
                {t('toolsPage.empty')}
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((tool) => (
                  <Card
                    key={tool.id}
                    role="button"
                    tabIndex={0}
                    data-testid={`tool-card-${tool.id}`}
                    aria-label={tool.name}
                    className="flex cursor-pointer flex-row items-center gap-3 p-4 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-line-focus"
                    onClick={() => openTool(tool)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        openTool(tool)
                      }
                    }}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className="block truncate text-body font-medium">{tool.name}</span>
                      <span className="line-clamp-2 block text-label text-muted-foreground">
                        {tool.description}
                      </span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </Card>
                ))}
              </div>
            )}
          </section>
        )
      })}
    </PageShell>
  )
}