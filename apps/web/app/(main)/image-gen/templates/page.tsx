// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { Loader2, ArrowLeft, LayoutTemplate, Sparkles } from 'lucide-react'

import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt } from '@/components/common'
import { getImageTemplates } from '@ihui/api-client'
import { Card, CardContent, TapTarget } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { AiAssistButton } from '@/components/ai/ai-assist'

interface Template {
  id: string
  title: string
  description: string | null
  prompt: string
  categoryId: string | null
  previewUrl: string | null
  createdAt: string
}

interface Category {
  id: string
  name: string
}

interface TemplatesData {
  list: Template[]
  categories?: Category[]
}

export default function ImageGenTemplatesPage() {
  const router = useRouter()
  const locale = useLocale()
  const tGate = useTranslations('chatHistory')
  const { allow } = useAuthGate()
  const [activeCat, setActiveCat] = React.useState('all')

  const { data, isLoading, error } = useQuery({
    queryKey: ['image-gen', 'templates'],
    queryFn: async (): Promise<TemplatesData> => {
      const res = await getImageTemplates<Template>()
      if (!res.success) throw new Error(res.error || '加载失败')
      return res.data
    },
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

  function applyTemplate(prompt: string) {
    sessionStorage.setItem('image-gen-draft', prompt)
    router.push('/image-gen')
  }

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-4xl space-y-4">
      <Link
        href="/image-gen"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        返回
      </Link>

      <div>
        <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
          <LayoutTemplate className="h-6 w-6 text-primary" />
          提示词模板
        </h1>
        <p className="mt-1 text-body text-muted-foreground">选择模板快速生成图片</p>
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
        <AuthGatePrompt message={tGate('loginRequired')} />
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
          <AiAssistButton ctx={{ channel: 'list', errorCode: 'image_gen.templates_empty' }} />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2 min-[1024px]:grid-cols-3">
          {templates.map((tpl) => (
            <Card
              key={tpl.id}
              className="cursor-pointer overflow-hidden transition-colors hover:bg-accent/40"
              onClick={() => applyTemplate(tpl.prompt)}
            >
              {tpl.previewUrl ? (
                <div className="relative h-32 w-full bg-muted">
                  <Image
                    fill
                    src={tpl.previewUrl}
                    alt={tpl.title}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : null}
              <CardContent className="min-[640px]:p-3 space-y-2 p-3">
                <div className="flex items-start gap-2">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <h3 className="flex-1 truncate text-body font-medium">{tpl.title}</h3>
                </div>
                {tpl.description && (
                  <p className="line-clamp-2 text-label text-muted-foreground">{tpl.description}</p>
                )}
                <p className="line-clamp-2 rounded bg-muted/50 px-2 py-1 font-mono text-label text-muted-foreground">
                  {tpl.prompt}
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
