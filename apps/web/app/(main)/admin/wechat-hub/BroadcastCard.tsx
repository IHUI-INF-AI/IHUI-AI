// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 群发卡：按标签或全部未拉黑联系人群发，单次上限 100，逐条走出站策略。
 */

'use client'

import { useTranslations } from 'next-intl'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useMutation } from '@tanstack/react-query'
import { Megaphone } from 'lucide-react'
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
  Switch,
  Textarea,
} from '@ihui/ui-react'
import { Alert } from '@/components/feedback'
import type { WechatBroadcastResult } from '@ihui/types'
import { wechatHubApi } from './wechat-hub-api'
import { AiAlert } from '@/components/ai/ai-assist'

type TFn = (key: string, values?: Record<string, string | number>) => string

export default function BroadcastCard({ accountId }: { accountId: string }) {
  const t = useTranslations('admin.wechatBroadcast') as unknown as TFn
  const [text, setText] = React.useState('')
  const [tags, setTags] = React.useState('')
  const [dryRun, setDryRun] = React.useState(false)
  const [result, setResult] = React.useState<WechatBroadcastResult | null>(null)

  const mutation = useMutation({
    mutationFn: () =>
      wechatHubApi.broadcast(accountId, {
        text: text.trim(),
        tags: tags
          .split(/[,，\s]+/)
          .map((item) => item.trim())
          .filter(Boolean),
        dryRun,
      }),
    onSuccess: (data) => setResult(data),
  })

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-body">
          <Megaphone className="h-4 w-4" />
          <span>{t('title')}</span>
        </CardTitle>
        <CardDescription>
          {t('desc')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1">
          <Label htmlFor="wechat-broadcast-text">{t('bodyLabel')}</Label>
          <Textarea
            id="wechat-broadcast-text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            className="font-[weight:inherit] w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body outline-none focus:border-line-focus"
            placeholder={t('placeholder')}
          />
          <p className="font-[weight:inherit] text-label text-muted-foreground">
            {text.length} / 5000
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 min-[800px]:grid-cols-[1fr_auto]">
          <div className="space-y-1">
            <Label htmlFor="wechat-broadcast-tags">{t('tagsLabel')}</Label>
            <Input
              id="wechat-broadcast-tags"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder={t('tagsPlaceholder')}
            />
          </div>
          <div className="flex items-end gap-2 pb-1">
            <Switch
              id="wechat-broadcast-dry"
              checked={dryRun}
              onCheckedChange={setDryRun}
              size="sm"
            />
            <Label htmlFor="wechat-broadcast-dry">{t('dryRun')}</Label>
          </div>
        </div>
        {result ? (
          <Alert
            variant={result.failed === 0 ? 'success' : 'warning'}
            title={t('doneTitle', { sent: result.sent, total: result.total })}
            description={
              result.failed > 0
                ? result.results
                    .filter((item) => !item.ok)
                    .slice(0, 5)
                    .map((item) => `${item.target}: ${item.reason ?? item.status}`)
                    .join(t('listSep'))
                : t('allDelivered')
            }
          />
        ) : null}
        {mutation.isError ? (
          <AiAlert
            ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
            variant="danger"
            title={t('failedTitle')}
            description={toFriendlyOr(mutation.error, t('unknownError'))}
          />
        ) : null}
        <Button
          onClick={() => {
            setResult(null)
            mutation.mutate()
          }}
          disabled={mutation.isPending || !text.trim()}
        >
          {mutation.isPending ? <Loading iconOnly size="md" className="mr-2 h-4 w-4" /> : null}
          <span>{t('start')}</span>
        </Button>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠