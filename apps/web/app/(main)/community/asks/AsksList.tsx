// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { HelpCircle, Loader2, MessageSquare, Eye, CheckCircle2 } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Card, CardHeader, CardTitle, CardContent } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import type { AskItem } from './types'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface Props {
  list: AskItem[]
  isLoading: boolean
  error: Error | null
  onRetry?: () => void
}

export function AsksList({ list, isLoading, error, onRetry }: Props) {
  const t = useTranslations('asks')
  const tc = useTranslations('common')
  if (isLoading)
    return (
      <div className="empty-state-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t('loading')}
      </div>
    )
  if (error)
    return (
      // 身份必须走到文案这一层:helpers.api() 交出的 Error 带着 status/errorCode,
      // 而这里若直读 `error.message` 就把服务端原文(如 "Invalid or expired token")直接摊给用户;
      // 判序唯一出口 = toUserFriendlyMessage(与 /community/plaza 的 AsksPanel、RN 端 PlazaScreen 同一份)。
      <ErrorState
        message={toUserFriendlyMessage(error)}
        onRetry={onRetry}
        retryLabel={tc('retry')}
      />
    )
  if (list.length === 0) return <Empty icon={HelpCircle} title={t('empty')} />
  return (
<<<<<<<< HEAD:apps/web/app/(main)/community/asks/AsksList.tsx
    <div className="space-y-3">
      {list.map((a) => (
        <Link key={a.id} href={`/community/asks/${a.id}`}>
          <Card className="transition-colors hover:bg-accent">
            <CardHeader className="p-3 pb-2">
              <div className="flex items-start justify-between gap-3">
                <CardTitle className="text-base">{a.title}</CardTitle>
                <span
                  className={cn(
                    'flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-label font-medium',
                    a.isResolved
                      ? 'bg-emerald-500/10 text-emerald-600'
                      : 'bg-amber-500/10 text-amber-600',
                  )}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {a.isResolved ? t('resolved') : t('unresolved')}
                </span>
              </div>
              {a.tags && a.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {a.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded bg-muted px-1.5 py-0.5 text-label text-muted-foreground"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </CardHeader>
            <CardContent className="min-[640px]:p-3 flex items-center gap-4 p-3 pt-0 text-label text-muted-foreground">
              <span className="flex items-center gap-1">
                <MessageSquare className="h-3.5 w-3.5" />
                {t('answerCount', { count: a.answerCount })}
              </span>
              <span className="flex items-center gap-1">
                <Eye className="h-3.5 w-3.5" />
                {t('viewCount', { count: a.viewCount })}
              </span>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
========
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="h-4 w-4" />
          {t('askQuestion')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{t('askQuestion')}</DialogTitle>
            <DialogDescription>{t('subtitle')}</DialogDescription>
          </DialogHeader>
          {formError && <div className="form-error">{formError}</div>}
          <div className="space-y-2">
            <Label htmlFor="ask-title">{t('title')}</Label>
            <Input
              id="ask-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('titlePlaceholder')}
              maxLength={120}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ask-content">{t('content')}</Label>
            <Textarea
              id="ask-content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={t('contentPlaceholder')}
              rows={4}
              className="flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body shadow-elevation-sm placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="tertiary"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              {tc('cancel')}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t('askQuestion')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
>>>>>>>> origin/main:apps/web/app/(main)/asks/AsksDialog.tsx
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
