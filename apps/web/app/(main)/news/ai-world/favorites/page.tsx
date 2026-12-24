// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { resolveAiWorldCover } from '@ihui/shared/constants'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { Eye, Loader2, Sparkles } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { Button, Card, CardContent } from '@ihui/ui-react'
import { AuthGatePrompt, Empty, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { createDateFormatter } from '@/lib/date-format'

interface AiWorldItem {
  id: string
  title: string
  coverImage: string | null
  kind: string
  viewCount: number
  createdAt: string
}
interface ListData {
  list: AiWorldItem[]
}

/** AI 世界「我的收藏」（Web 原生版，2026-12-20 收口）。 */
export default function AiWorldFavoritesPage() {
  const router = useRouter()
  const { ready, allow } = useAuthGate()
  const t = useTranslations('aiWorldFavoritesPage')
  const tCommon = useTranslations('common')
  const tNav = useTranslations('nav')
  const locale = useLocale()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['ai-world', 'favorites'],
    queryFn: () => apiOrThrow<ListData>('/api/ai-world/favorites'),
    enabled: allow,
  })

  const items = data?.list ?? []

  return (
    <PageShell backFallbackHref="/news/ai-world" className="mx-auto w-full max-w-4xl space-y-5">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => router.push('/news/ai-world')}>
          {tCommon('back')}
        </Button>
      </div>

      <header className="space-y-1">
        <p className="text-label font-medium uppercase tracking-wide text-muted-foreground">
          IHUI AI
        </p>
        <h1 className="text-display font-semibold tracking-tight">{tNav('aiWorldFavorites')}</h1>
        <p className="text-body text-muted-foreground">{t('subtitle')}</p>
      </header>

      {!ready ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          {tCommon('loading')}
        </div>
      ) : !allow ? (
        <AuthGatePrompt message={t('loginRequired')} />
      ) : isLoading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          {tCommon('loading')}
        </div>
      ) : error ? (
        <ErrorState
          message={toFriendlyOr(error, t('fetchFailed'))}
          onRetry={() => void refetch()}
        />
      ) : items.length === 0 ? (
        <Empty
          icon={Sparkles}
          title={t('empty')}
          action={
            <AiAssistButton ctx={{ channel: 'list', errorCode: 'ai_world.favorites_empty' }} />
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 min-[640px]:grid-cols-2">
          {items.map((item) => {
            const cover = resolveAiWorldCover(item.coverImage, item.kind, item.id)
            return (
              <Link key={item.id} href={`/news/ai-world/${item.id}`} className="group block">
                <Card className="h-full transition-colors hover:bg-accent/40">
                  <CardContent className="flex gap-3 p-4">
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-muted/40">
                      <Image
                        src={cover}
                        alt={item.title}
                        fill
                        sizes="64px"
                        unoptimized
                        loading="eager"
                        className={item.kind === 'tool' ? 'object-contain p-2' : 'object-cover'}
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <h2 className="line-clamp-2 text-body font-medium group-hover:text-primary">
                        {item.title}
                      </h2>
                      <div className="flex flex-wrap items-center gap-3 text-label text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          {item.viewCount}
                        </span>
                        <span>
                          {createDateFormatter(locale, 'yearMonthDay').format(
                            new Date(item.createdAt),
                          )}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            )
          })}
        </div>
      )}
    </PageShell>
  )
}
