// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale } from 'next-intl'
import { ArrowLeft, LayoutTemplate, Loader2, Sparkles } from 'lucide-react'

import { Card, CardContent, TapTarget } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'

export interface TemplateGalleryItem {
  id: string
  title: string
  description: string | null
  categoryId: string | null
  createdAt: string
}

export interface TemplateGalleryCategory {
  id: string
  name: string
}

export interface TemplateGalleryData<T extends TemplateGalleryItem> {
  list: T[]
  categories?: TemplateGalleryCategory[]
}

export interface TemplateGalleryPageProps<T extends TemplateGalleryItem> {
  title: string
  description: string
  backHref: string
  backLabel: string
  queryKey: string[]
  fetchData: () => Promise<TemplateGalleryData<T>>
  /** 取模板正文：对话用 content，绘图用 prompt */
  content: (item: T) => string
  /** 点击卡片后的落地动作由各端决定 */
  onUse: (content: string) => void
  authMessage: string
  emptyErrorCode: string
  preview?: (item: T) => React.ReactNode
  gridClassName?: string
}

/**
 * 对话模板 / 绘图提示词模板共用画廊页。
 *
 * 标题、返回、分类筛选、登录门、加载/错误/空态、卡片与日期格式完全同构；
 * 两个业务只提供数据源、正文取值、点击落点和可选预览图。
 */
export function TemplateGalleryPage<T extends TemplateGalleryItem>({
  title,
  description,
  backHref,
  backLabel,
  queryKey,
  fetchData,
  content,
  onUse,
  authMessage,
  emptyErrorCode,
  preview,
  gridClassName = 'grid-cols-1 min-[640px]:grid-cols-2',
}: TemplateGalleryPageProps<T>) {
  const locale = useLocale()
  const { allow } = useAuthGate()
  const [activeCat, setActiveCat] = React.useState('all')

  const { data, isLoading, error } = useQuery({
    queryKey,
    queryFn: fetchData,
    enabled: allow,
  })

  const dateFmt = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const fmt = (v: string) => {
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? '-' : dateFmt.format(d)
  }

  const categories = data?.categories ?? []
  const allTemplates = data?.list ?? []
  const templates =
    activeCat === 'all' ? allTemplates : allTemplates.filter((t) => t.categoryId === activeCat)

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {backLabel}
      </Link>

      <div>
        <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
          <LayoutTemplate className="h-6 w-6 text-primary" />
          {title}
        </h1>
        <p className="mt-1 text-body text-muted-foreground">{description}</p>
      </div>

      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <TapTarget
            onClick={() => setActiveCat('all')}
            className={cn(
              'rounded-md px-3 py-1 text-label font-medium transition-colors',
              activeCat === 'all'
                ? 'bg-cta text-cta-foreground'
                : 'bg-muted text-muted-foreground hover:bg-accent',
            )}
          >
            全部
          </TapTarget>
          {categories.map((c) => (
            <TapTarget
              key={c.id}
              onClick={() => setActiveCat(c.id)}
              className={cn(
                'rounded-md px-3 py-1 text-label font-medium transition-colors',
                activeCat === c.id
                  ? 'bg-cta text-cta-foreground'
                  : 'bg-muted text-muted-foreground hover:bg-accent',
              )}
            >
              {c.name}
            </TapTarget>
          ))}
        </div>
      )}

      {!allow ? (
        <AuthGatePrompt message={authMessage} />
      ) : isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          加载中...
        </div>
      ) : error ? (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-body text-destructive">
          {(error as Error).message}
        </div>
      ) : templates.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-8 text-center text-muted-foreground">
          <LayoutTemplate className="h-8 w-8 opacity-40" />
          <p className="text-body">暂无模板</p>
          <AiAssistButton ctx={{ channel: 'list', errorCode: emptyErrorCode }} />
        </div>
      ) : (
        <div className={`grid gap-3 ${gridClassName}`}>
          {templates.map((tpl) => (
            <Card
              key={tpl.id}
              className="cursor-pointer overflow-hidden transition-colors hover:bg-accent/40"
              onClick={() => onUse(content(tpl))}
            >
              {preview?.(tpl)}
              <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                <div className="flex items-start gap-2">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <h3 className="flex-1 truncate text-body font-medium">{tpl.title}</h3>
                </div>
                {tpl.description && (
                  <p className="line-clamp-2 text-label text-muted-foreground">{tpl.description}</p>
                )}
                <p className="line-clamp-2 rounded bg-muted/50 px-2 py-1 font-mono text-label text-muted-foreground">
                  {content(tpl)}
                </p>
                <div className="flex items-center justify-between text-label text-muted-foreground">
                  <span>点击使用</span>
                  <span>{fmt(tpl.createdAt)}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
