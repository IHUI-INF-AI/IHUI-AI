// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, History, Loader2 } from 'lucide-react'

import { getImageHistory } from '@ihui/api-client'
import { AuthGatePrompt } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { createDateFormatter, formatWithDateFormatterOrRaw } from '@/lib/date-format'
import { ImageRecordGrid } from '../_components/ImageRecordGrid'

interface GenItem {
  id: string
  prompt: string
  imageUrl: string
  size: string | null
  createdAt: string
}

interface ListData {
  list: GenItem[]
}

export default function ImageGenHistoryPage() {
  const locale = useLocale()
  const t = useTranslations('imageGenPage')
  const tc = useTranslations('common')

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['image-gen', 'history'],
    queryFn: async (): Promise<ListData> => {
      const res = await getImageHistory<GenItem>()
      if (!res.success) throw new Error(res.error || t('loadFailed'))
      return res.data
    },
    enabled: allow,
  })

  const dateFmt = createDateFormatter(locale, 'yearMonthDayTime')
  const items = data?.list ?? []

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-4xl space-y-4">
      <Link
        href="/image-gen"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('back')}
      </Link>

      <div>
        <h1 className="flex items-center gap-2 page-title">
          <History className="h-6 w-6 text-primary" />
          {t('historyTitle')}
        </h1>
        <p className="page-subtitle">{t('historySubtitle')}</p>
      </div>

      {!ready ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {tc('loading')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequiredHistory')} />
      ) : isLoading ? (
        <div className="flex items-center justify-center py-8 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          {tc('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
          dense
        />
      ) : (
        <ImageRecordGrid
          items={items}
          formatDate={(item) => formatWithDateFormatterOrRaw(item.createdAt, dateFmt)}
          emptyTitle={t('historyEmpty')}
          emptyIcon={History}
          emptyAction={
            <AiAssistButton ctx={{ channel: 'list', errorCode: 'image_gen.history_empty' }} />
          }
        />
      )}
    </div>
  )
}
