// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import { useParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Bot, Check, ChevronRight, Link2 } from 'lucide-react'
import { ChevronDown } from '@/components/icons/lucide-safe'

import { fetchShareContent, type ShareContent } from '@ihui/api-client'
import { cn } from '@/lib/utils'
import { copyTextToClipboard } from '@/lib/clipboard'
import { shareOnWeb } from '@/lib/share'
import { buildSiteShareUrl } from '@ihui/shared/share'
import { formatDate } from '@/lib/date-utils'
import { Loading, Avatar, Button, Card, CardContent, ShareButton } from '@ihui/ui-react'
import { PageShell, toast } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

/** 分享正文 Markdown 栈、轨迹回放与报告导出按需拆包,首屏骨架不再下载整包 Markdown 依赖。 */
const TraceReplay = dynamic(
  () => import('@/components/ai/trace-replay').then((m) => m.TraceReplay),
  { loading: () => null },
)
const ExportAuditReport = dynamic(
  () => import('./export-audit-report').then((m) => m.ExportAuditReport),
  { loading: () => null },
)
const ShareText = dynamic(() => import('./ShareText').then((m) => m.ShareText), {
  loading: () => null,
})

interface ShareVideo {
  url: string
  cover?: string
  width?: number
  height?: number
}

interface ShareAudio {
  url: string
  duration?: number
}

interface ShareListItem {
  type: 'text' | 'image' | 'video' | 'audio'
  content: string
}

interface ShareToolCall {
  id: string
  toolName: string
  status: 'running' | 'success' | 'error' | 'cancelled'
  isError?: boolean
  iteration?: number
  durationMs?: number
}

interface ShareAnswer {
  thinking?: string
  text?: string
  images?: string[]
  video?: ShareVideo
  audio?: ShareAudio
  lists?: ShareListItem[]
  toolCalls?: ShareToolCall[]
}

function answerOf(data: ShareContent | undefined): ShareAnswer {
  const raw = (data?.answer ?? {}) as ShareAnswer
  return raw
}

/** H5 分享落地页（Web 原生版，2026-12-20 收口）。 */
export default function H5SharePage(): React.JSX.Element {
  const params = useParams<{ code: string }>()
  const code = params?.code ?? ''
  const shareUrl = code ? buildSiteShareUrl(`/h5/share/${encodeURIComponent(code)}`) : ''
  const th = useTranslations('h5SharePage')
  const ts = useTranslations('share')
  const tc = useTranslations('common')
  const [copied, setCopied] = React.useState(false)
  const [thinkingOpen, setThinkingOpen] = React.useState(false)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['share', 'h5', code],
    queryFn: () => fetchShareContent(code),
    enabled: !!code,
    retry: 1,
  })

  const copyLink = async () => {
    const ok = await copyTextToClipboard(shareUrl)
    if (!ok) {
      toast.error(th('copyFail'))
      return
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const handleShare = async () => {
    if (!data) return
    await shareOnWeb(
      {
        title: data.userName
          ? th('shareTitleWithUser', { user: data.userName })
          : th('shareTitleDefault'),
        text: data.question,
        url: shareUrl,
      },
      { copiedMessage: th('copied'), failedMessage: th('copyFail') },
    )
  }

  const answer = answerOf(data)
  const images = answer.images ?? []
  const lists = answer.lists ?? []
  const toolCalls = answer.toolCalls ?? []

  return (
    <main className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-gradient-to-b from-muted/40 to-background px-4 py-4">
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col">
        <PageShell backFallbackHref="/" className="space-y-4">
          <header className="space-y-1">
            <p className="text-label font-medium uppercase tracking-wide text-muted-foreground">
              IHUI AI
            </p>
            <h1 className="text-display font-semibold tracking-tight">{th('shareTitleDefault')}</h1>
          </header>

          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
              {th('loading')}
            </div>
          ) : error || !data ? (
            <ErrorState
              message={toUserFriendlyMessage(error) || th('errorDefault')}
              onRetry={() => void refetch()}
              retryLabel={tc('retry')}
            />
          ) : (
            <>
              <Card>
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-center gap-3">
                    {data.modelIcon ? (
                      <Image
                        src={data.modelIcon}
                        alt={data.modelName || 'AI'}
                        width={32}
                        height={32}
                        unoptimized
                        className="h-8 w-8 rounded-lg object-contain"
                      />
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted">
                        <Bot className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate section-title-sm">{data.modelName || 'AI'}</p>
                      {data.createdAt ? (
                        <p className="text-label text-muted-foreground">
                          {formatDate(data.createdAt)}
                        </p>
                      ) : null}
                    </div>
                    {data.tokenCost ? (
                      <span className="text-label text-muted-foreground">
                        {data.tokenCost} tokens
                      </span>
                    ) : null}
                  </div>

                  {data.userName ? (
                    <div className="flex items-center gap-2 text-label text-muted-foreground">
                      {data.userAvatar ? (
                        <Avatar src={data.userAvatar} name={data.userName} size="xs" />
                      ) : null}
                      <span className="truncate">{data.userName}</span>
                    </div>
                  ) : null}

                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl bg-cta px-3.5 py-2 text-body text-cta-foreground">
                      {data.question}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-4 p-4">
                  {answer.thinking ? (
                    <div className="rounded-xl bg-muted/50 p-3">
                      <Button
                        variant="bare"
                        size="auto"
                        type="button"
                        className="flex w-full items-center justify-between text-label text-muted-foreground"
                        onClick={() => setThinkingOpen((open) => !open)}
                        aria-expanded={thinkingOpen}
                      >
                        <span>{th('thinkingLabel')}</span>
                        {thinkingOpen ? (
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        )}
                      </Button>
                      {thinkingOpen ? (
                        <p className="mt-2 whitespace-pre-wrap text-label leading-relaxed text-muted-foreground">
                          {answer.thinking}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  {answer.text ? <ShareText text={answer.text} /> : null}

                  {images.length > 0 ? (
                    <div className="grid grid-cols-3 gap-2">
                      {images.map((url, index) => (
                        <Button
                          variant="bare"
                          size="icon-3xs"
                          key={`${url}-${index}`}
                          type="button"
                          onClick={() => window.open(url, '_blank', 'noopener')}
                          className="aspect-square overflow-hidden bg-muted"
                          aria-label={`${th('imageAlt', { n: index + 1 })}`}
                        >
                          <Image
                            src={url}
                            alt={th('imageAlt', { n: index + 1 })}
                            width={200}
                            height={200}
                            unoptimized
                            className="h-full w-full object-cover"
                          />
                        </Button>
                      ))}
                    </div>
                  ) : null}

                  {answer.video?.url ? (
                    <video
                      src={answer.video.url}
                      poster={answer.video.cover}
                      controls
                      className="w-full rounded-lg"
                    >
                      <track default kind="captions" srcLang="zh" src="" />
                    </video>
                  ) : null}

                  {answer.audio?.url ? (
                    <audio src={answer.audio.url} controls className="w-full">
                      <track default kind="captions" srcLang="zh" src="" />
                    </audio>
                  ) : null}

                  {lists.map((item, index) => (
                    <div key={`${item.type}-${index}`} className="space-y-2">
                      {item.type === 'image' ? (
                        <Image
                          src={item.content}
                          alt={th('imageAlt', { n: index + 1 })}
                          width={640}
                          height={360}
                          unoptimized
                          className="w-full rounded-lg object-contain"
                        />
                      ) : item.type === 'video' ? (
                        <video src={item.content} controls className="w-full rounded-lg">
                          <track default kind="captions" srcLang="zh" src="" />
                        </video>
                      ) : item.type === 'audio' ? (
                        <audio src={item.content} controls className="w-full">
                          <track default kind="captions" srcLang="zh" src="" />
                        </audio>
                      ) : (
                        <p className="whitespace-pre-wrap text-body leading-relaxed">
                          {item.content}
                        </p>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>

              {toolCalls.length >= 2 ? (
                <TraceReplay toolCalls={toolCalls.map((c) => ({ ...c, args: {} }))} />
              ) : null}

              {toolCalls.length > 0 ? (
                <ExportAuditReport question={data.question} toolCalls={toolCalls} />
              ) : null}

              <div className="flex gap-2 pb-2">
                <Button
                  variant="outline"
                  type="button"
                  onClick={copyLink}
                  className={cn('flex-1', copied ? 'text-emerald-500' : '')}
                >
                  {copied ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Link2 className="h-4 w-4" aria-hidden="true" />
                  )}
                  {copied ? th('copied') : th('copyLink')}
                </Button>
                <ShareButton
                  label={ts('title')}
                  iconClassName="h-4 w-4"
                  onClick={handleShare}
                  className="flex-1"
                />
              </div>
            </>
          )}
        </PageShell>
      </div>
    </main>
  )
}
