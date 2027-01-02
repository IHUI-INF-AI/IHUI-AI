// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, LayoutTemplate, Sparkles } from 'lucide-react'

import { Button, Loading, Card, CardContent } from '@ihui/ui-react'
import { formatDateTimeFields } from '@/lib/format'
import { cn } from '@/lib/utils'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { AuthGatePrompt, Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'

export interface TemplateGalleryItem {
  id: string
  title: string
  description: string | null
  categoryId: string | null
  createdAt: string
}

interface TemplateGalleryCategory {
  id: string
  name: string
}

export interface TemplateGalleryData<T extends TemplateGalleryItem> {
  list: T[]
  categories?: TemplateGalleryCategory[]
}

interface TemplateGalleryPageProps<T extends TemplateGalleryItem> {
  title: string
  description: string
  backHref: string
  backLabel: string
  /** 返回链接的附加点击动作(如对话模板返回时展开 AI 面板) */
  onBack?: () => void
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
  onBack,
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
  const tc = useTranslations('common')
  const tg = useTranslations('templateGallery')
  const { ready, allow } = useAuthGate()
  const [activeCat, setActiveCat] = React.useState('all')

  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: fetchData,
    enabled: allow,
  })

  const fmt = (v: string) =>
    formatDateTimeFields(
      v,
      { year: 'numeric', month: '2-digit', day: '2-digit' },
      { locale, empty: '-' },
    )

  const categories = data?.categories ?? []
  const allTemplates = data?.list ?? []
  const templates =
    activeCat === 'all' ? allTemplates : allTemplates.filter((t) => t.categoryId === activeCat)

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      <Link
        href={backHref}
        onClick={onBack}
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {backLabel}
      </Link>

      <div>
        <h1 className="flex items-center gap-2 page-title">
          <LayoutTemplate className="h-6 w-6 text-primary" />
          {title}
        </h1>
        <p className="page-subtitle">{description}</p>
      </div>

      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="ghost" size="auto" padX="3" padY="1"
            onClick={() => setActiveCat('all')}
            className={'hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal ' + (cn( 'rounded-md text-label font-medium transition-colors', activeCat === 'all' ? 'bg-cta text-cta-foreground' : 'bg-muted text-muted-foreground hover:bg-accent', ))}
          >
            {tc('all')}
          </Button>
          {categories.map((c) => (
            <Button type="button" variant="ghost" size="auto" padX="3" padY="1"
              key={c.id}
              onClick={() => setActiveCat(c.id)}
              className={'hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal ' + (cn( 'rounded-md text-label font-medium transition-colors', activeCat === c.id ? 'bg-cta text-cta-foreground' : 'bg-muted text-muted-foreground hover:bg-accent', ))}
            >
              {c.name}
            </Button>
          ))}
        </div>
      )}

      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {tg('checkingAuth')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={authMessage} />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {tc('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={tg('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : templates.length === 0 ? (
        <Empty
          icon={LayoutTemplate}
          title={tg('emptyTemplates')}
          action={<AiAssistButton ctx={{ channel: 'list', errorCode: emptyErrorCode }} />}
          className="rounded-lg border border-line-container border-dashed"
        />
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
                <p className="line-clamp-2 rounded bg-muted-soft px-2 py-1 font-mono text-label text-muted-foreground">
                  {content(tpl)}
                </p>
                <div className="flex items-center justify-between text-label text-muted-foreground">
                  <span>{tg('clickToUse')}</span>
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
