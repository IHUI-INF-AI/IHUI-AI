// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Send } from 'lucide-react'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Textarea,
} from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import type { WechatMessageKind, WechatSendResult } from '@ihui/types'
import { wechatHubApi } from './wechat-hub-api'
import { AiAlert } from '@/components/ai/ai-assist'

type SendKind = Exclude<WechatMessageKind, 'system' | 'other'>

const KIND_ITEMS = [['text', 'kindText'], ['image', 'kindImage'], ['file', 'kindFile'], ['video', 'kindVideo'], ['voice', 'kindVoice'], ['link', 'kindLink'], ['card', 'kindCard']] as const

export default function SendPanel({ accountId }: { accountId: string }) {
  const t = useTranslations('admin.wechatSendPanel')
  const ResultView = ({ result }: { result: WechatSendResult }) => {
    if (result.ok) {
      return (
        <Alert variant="success" title={t('sendOk')} description={t('receipt', { id: result.platformMessageId ?? t('none'), attempts: result.attempts })} />
      )
    }
    return (
      <AiAlert
        ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
        variant="danger"
        title={t('sendFail', { status: result.status })}
        description={`${result.reason ?? t('unknownReason')}${result.rejectedBy ? t('rule', { rule: result.rejectedBy }) : ''}`}
      />
    )
  }
  const [target, setTarget] = React.useState('')
  const [kind, setKind] = React.useState<SendKind>('text')
  const [text, setText] = React.useState('')
  const [mediaUrl, setMediaUrl] = React.useState('')
  const [replyTo, setReplyTo] = React.useState('')
  const [mentions, setMentions] = React.useState('')
  const [dryRun, setDryRun] = React.useState(false)
  const [result, setResult] = React.useState<WechatSendResult | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  const statusQuery = useQuery({
    queryKey: ['wechat-hub', 'status', accountId],
    queryFn: () => wechatHubApi.status(accountId),
    refetchInterval: 15_000,
  })
  const sendMutation = useMutation({
    mutationFn: () =>
      wechatHubApi.send({
        accountId,
        target: target.trim(),
        kind,
        text: kind === 'text' || kind === 'link' || kind === 'card' ? text : undefined,
        mediaUrl:
          kind !== 'text' && kind !== 'link' && kind !== 'card' ? mediaUrl.trim() : undefined,
        replyToMessageId: replyTo.trim() || undefined,
        mentions: mentions
          .split(/[,，\s]+/)
          .map((item) => item.trim())
          .filter(Boolean),
        dryRun,
      }),
    onSuccess: (data) => setResult(data),
    onError: (e) => {
      setResult(null)
      setError(toFriendlyOr(e, t('sendFailed')))
    },
  })

  const mediaKind = kind !== 'text' && kind !== 'link' && kind !== 'card'
  const online = statusQuery.data?.online ?? false

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-body">{t('title')}</CardTitle>
        <CardDescription>
          {t('desc')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {!online ? (
          <Alert
            variant="warning"
            title={t('offline')}
            description={t('offlineDesc')}
          />
        ) : null}
        <div className="grid grid-cols-1 gap-3 min-[800px]:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="wechat-send-target">{t('target')}</Label>
            <Input
              id="wechat-send-target"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder={t('targetPlaceholder')}
            />
          </div>
          <div className="space-y-1">
            <Label>{t('type')}</Label>
            <Select value={kind} onValueChange={(v) => setKind(v as SendKind)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {KIND_ITEMS.map(([value, key]) => (
                  <SelectItem key={value} value={value}>
                    {t(key)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        {mediaKind ? (
          <div className="space-y-1">
            <Label htmlFor="wechat-send-media">{t('mediaUrl')}</Label>
            <Input
              id="wechat-send-media"
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              placeholder={t('mediaPlaceholder')}
            />
          </div>
        ) : (
          <div className="space-y-1">
            <Label htmlFor="wechat-send-text">{t('body')}</Label>
            <Textarea
              id="wechat-send-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={5}
              className="font-[weight:inherit] w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body outline-none focus:border-line-focus"
              placeholder={t('bodyPlaceholder')}
            />
            <p className="font-[weight:inherit] text-label text-muted-foreground">
              {text.length} / 5000
            </p>
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 min-[800px]:grid-cols-[1fr_1fr_auto]">
          <div className="space-y-1">
            <Label htmlFor="wechat-send-reply">{t('reply')}</Label>
            <Input
              id="wechat-send-reply"
              value={replyTo}
              onChange={(e) => setReplyTo(e.target.value)}
              placeholder="platform_message_id"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="wechat-send-mentions">{t('mentions')}</Label>
            <Input
              id="wechat-send-mentions"
              value={mentions}
              onChange={(e) => setMentions(e.target.value)}
              placeholder={t('mentionsPlaceholder')}
            />
          </div>
          <div className="flex items-end gap-2 pb-1">
            <Switch id="wechat-send-dry" checked={dryRun} onCheckedChange={setDryRun} size="sm" />
            <Label htmlFor="wechat-send-dry">{t('dryRun')}</Label>
          </div>
        </div>
        {result ? <ResultView result={result} /> : null}
        {error ? (
          <AiAlert
            ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
            variant="danger"
            title={t('requestFailed')}
            description={error}
          />
        ) : null}
        <div className="flex items-center gap-2">
          <Button
            onClick={() => {
              setResult(null)
              setError(null)
              sendMutation.mutate()
            }}
            disabled={sendMutation.isPending || !target.trim()}
          >
            {sendMutation.isPending ? (
              <Loading iconOnly size="md" className="mr-1 h-4 w-4" />
            ) : (
              <Send className="mr-1 h-4 w-4" />
            )}
            {dryRun ? t('preview') : t('send')}
          </Button>
          <span className="font-[weight:inherit] text-label text-muted-foreground">
            {t('accountStatus', { status: statusQuery.data?.status ?? t('unknown') })}
          </span>
        </div>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠