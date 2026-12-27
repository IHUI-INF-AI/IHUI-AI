// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { formatDateYmd } from '@/lib/format'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, Images } from 'lucide-react'
import Image from 'next/image'

import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt, Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { getImageGallery } from '@ihui/api-client'
import { Loading, Card, CardContent } from '@ihui/ui-react'
import { AiAssistButton } from '@/components/ai/ai-assist'

interface GalleryItem {
  id: string
  prompt: string
  imageUrl: string
  authorName: string | null
  likeCount: number
  createdAt: string
}

interface ListData {
  list: GalleryItem[]
}

export default function ImageGenGalleryPage() {
  const locale = useLocale()
  const t = useTranslations('imageGenGallery')
  const tc = useTranslations('common')
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['image-gen', 'gallery'],
    queryFn: async (): Promise<ListData> => {
      const res = await getImageGallery<GalleryItem>()
      if (!res.success) throw new Error(res.error || t('loadFailed'))
      return res.data
    },
    enabled: allow,
  })

  const items = data?.list ?? []
  const columns: GalleryItem[][] = [[], [], []]
  items.forEach((item, i) => {
    const col = columns[i % 3]
    if (col) col.push(item)
  })

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-5xl space-y-4">
      <Link
        href="/image-gen"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {tc('back')}
      </Link>

      <div>
        <h1 className="flex items-center gap-2 page-title">
          <Images className="h-6 w-6 text-primary" />
          {t('title')}
        </h1>
        <p className="page-subtitle">{t('subtitle')}</p>
      </div>

      {!ready ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('checkingAuth')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} />
      ) : isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {tc('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={t('loadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={tc('retry')}
        />
      ) : items.length === 0 ? (
        <Empty
          icon={Images}
          title={t('empty')}
          action={
            <AiAssistButton ctx={{ channel: 'list', errorCode: 'image_gen.gallery_empty' }} />
          }
          className="rounded-lg border border-line-container border-dashed"
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 min-[640px]:grid-cols-3">
          {columns.map((col, ci) => (
            <div key={ci} className="space-y-3">
              {col.map((item) => (
                <Card
                  key={item.id}
                  className="overflow-hidden transition-colors hover:bg-accent/40"
                >
                  <div className="w-full bg-muted">
                    <Image
                      src={item.imageUrl}
                      alt={item.prompt}
                      width={400}
                      height={300}
                      className="h-auto w-full"
                    />
                  </div>
                  <CardContent className="min-[640px]:p-3 space-y-1 p-3">
                    <p className="line-clamp-2 text-label font-medium">{item.prompt}</p>
                    <div className="flex items-center justify-between text-label text-muted-foreground">
                      <span className="truncate">{item.authorName ?? t('anonymous')}</span>
                      <span>{formatDateYmd(item.createdAt, locale)}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
