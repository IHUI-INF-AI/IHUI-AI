// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ArrowLeft, Loader2, MessageSquare, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { generateArticleSchema } from '@/lib/seo/schema-article'
import type { CommunityAsk } from '../../_shared/types'

export function buildAskJsonLd(ask: CommunityAsk, locale: string) {
  return generateArticleSchema({
    headline: ask.title,
    description: ask.content?.slice(0, 160) || ask.title,
    url: `https://www.aizhs.top/community/asks/${ask.id}`,
    datePublished: ask.createdAt,
    authorName: ask.authorName || '智汇 AI 社区',
    keywords: ask.tags && ask.tags.length > 0 ? ask.tags : ['IHUI AI', '问答'],
    articleBody: ask.content?.slice(0, 5000) || '',
    articleSection: '社区问答',
    inLanguage: locale === 'zh-TW' ? 'zh-TW' : 'zh-CN',
  })
}

export function AskDetailHeader({
  askId,
  isOwner,
  isDeleting,
  onDelete,
  onBack,
}: {
  askId: string
  isOwner: boolean
  isDeleting: boolean
  onDelete: () => void
  onBack: () => void
}) {
  const t = useTranslations('askDetail')
  const tc = useTranslations('common')
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeft className="mr-1.5 h-4 w-4" />
        {tc('back')}
      </Button>
      {isOwner ? (
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href={`/community/asks/edit/${askId}`}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              {t('editQuestion')}
            </Link>
          </Button>
          <Button variant="outline" size="sm" onClick={onDelete} disabled={isDeleting}>
            {isDeleting ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            )}
            {t('deleteQuestion')}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

export function AskDetailErrorView({
  error,
  onBack,
  onRetry,
}: {
  error: unknown
  onBack: () => void
  onRetry: () => void
}) {
  const t = useTranslations('askDetail')
  const tc = useTranslations('common')
  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeft className="mr-1.5 h-4 w-4" />
        {tc('back')}
      </Button>
      {error ? (
        <ErrorState
          message={toUserFriendlyMessage(error)}
          onRetry={onRetry}
          retryLabel={tc('retry')}
        />
      ) : (
        <Empty icon={MessageSquare} title={t('empty')} />
      )}
    </div>
  )
}
