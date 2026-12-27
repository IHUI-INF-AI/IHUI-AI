// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Copy, Play, Square, Video } from 'lucide-react'

import { createSrsStream, getSrsStreams, updateSrsStream, type SrsStream } from '@ihui/api-client'
import { Loading, Button, Card, CardContent, Input, Label } from '@ihui/ui-react'
import { toast } from '@/components/common/Toaster'
import { AuthGatePrompt, PageShell } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { copyTextToClipboard } from '@/lib/clipboard'
import { useAuthStore } from '@/stores/auth'

type StreamItem = SrsStream

export default function LiveHostPage() {
  const t = useTranslations('liveHost')
  const qc = useQueryClient()
  const currentUserId = useAuthStore((s) => s.user?.id)
  const [title, setTitle] = React.useState('')
  const [created, setCreated] = React.useState<StreamItem | null>(null)

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()

  const myStreamsQ = useQuery({
    queryKey: ['srs', 'streams'],
    queryFn: async () => {
      const r = await getSrsStreams({ page: 1, pageSize: 50 })
      return unwrapApiResult(r)
    },
    select: (d) => d.list.filter((s) => (s.userId ? s.userId === currentUserId : false)),
    enabled: allow,
  })

  const createQ = useMutation({
    mutationFn: async () => {
      const r = await createSrsStream({ title: title.trim() })
      return unwrapApiResult(r)
    },
    onSuccess: (stream) => {
      setCreated(stream)
      setTitle('')
      toast.success(t('startSuccess'))
      void qc.invalidateQueries({ queryKey: ['srs', 'streams'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('startFailed')),
  })

  const endQ = useMutation({
    mutationFn: async (id: string) => {
      const r = await updateSrsStream(id, { status: 'inactive' })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      toast.success(t('endSuccess'))
      void qc.invalidateQueries({ queryKey: ['srs', 'streams'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e) || t('endFailed')),
  })

  const copyText = async (text: string) => {
    const ok = await copyTextToClipboard(text)
    if (ok) toast.success(t('copied'))
    else toast.error(t('copyFailed'))
  }

  return (
    <PageShell backFallbackHref="/live" className="mx-auto w-full max-w-2xl">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-lg font-medium">{t('title')}</h1>
        <div className="w-10" />
      </div>

      <Card className="mb-4">
        <CardContent className="min-[640px]:p-3 space-y-3 p-3">
          <div className="space-y-1.5">
            <Label htmlFor="live-title">{t('titleLabel')}</Label>
            <Input
              id="live-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              placeholder={t('titlePlaceholder')}
            />
          </div>
          <Button
            className="w-full"
            disabled={createQ.isPending || !title.trim()}
            onClick={() => createQ.mutate()}
          >
            {createQ.isPending ? (
              <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
            ) : (
              <Video className="mr-2 h-4 w-4" />
            )}
            {t('startBtn')}
          </Button>
        </CardContent>
      </Card>

      {created ? (
        <Card className="mb-4">
          <CardContent className="min-[640px]:p-3 space-y-2 p-3">
            <h3 className="text-body font-medium">{t('streamInfo')}</h3>
            {created.pushUrl ? (
              <div className="flex items-center justify-between gap-2 rounded-md bg-secondary/50 px-3 py-2 text-body">
                <span className="truncate font-mono text-label">{created.pushUrl}</span>
                <Button
                  aria-label="复制推流地址"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => void copyText(created.pushUrl!)}
                >
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-2 rounded-md bg-secondary/50 px-3 py-2 text-body">
              <span className="truncate font-mono text-label">
                {t('streamKey')}: {created.streamKey}
              </span>
              <Button
                aria-label="复制推流密钥"
                variant="ghost"
                size="icon-sm"
                onClick={() => void copyText(created.streamKey)}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-label text-muted-foreground">{t('obsHint')}</p>
          </CardContent>
        </Card>
      ) : null}

      {/* 2026-09-30 登录态门:未登录时用登录引导替换个性化数据区 */}
      {!allow ? (
        <AuthGatePrompt />
      ) : (
        <>
          <h3 className="mb-3 text-body font-medium">{t('myStreams')}</h3>

          {myStreamsQ.isLoading ? (
            <div className="empty-state-center">
              <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
              <span>{t('loading')}</span>
            </div>
          ) : (myStreamsQ.data ?? []).length === 0 ? (
            <Card>
              <CardContent className="flex items-center justify-center py-8 text-body text-muted-foreground">
                {t('empty')}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {(myStreamsQ.data ?? []).map((stream) => (
                <Card key={stream.id}>
                  <CardContent className="min-[640px]:p-3 flex items-center justify-between gap-3 p-3">
                    <div className="min-w-0">
                      <h4 className="truncate text-body font-medium">{stream.title}</h4>
                      <p className="mt-0.5 text-label text-muted-foreground">
                        {stream.status === 'active' ? t('statusActive') : t('statusInactive')}
                      </p>
                    </div>
                    {stream.status === 'active' ? (
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={endQ.isPending}
                        onClick={() => endQ.mutate(stream.id)}
                      >
                        {endQ.isPending ? (
                          <Loading iconOnly size="md" className="mr-1.5 h-4 w-4" />
                        ) : (
                          <Square className="mr-1.5 h-4 w-4" />
                        )}
                        {t('endBtn')}
                      </Button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-body text-muted-foreground">
                        <Play className="h-4 w-4" />
                        {t('statusInactive')}
                      </span>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
