// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { useTranslations } from 'next-intl'
import * as React from 'react'
import { useMutation } from '@tanstack/react-query'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Switch,
  Textarea,
} from '@ihui/ui-react'

import type { WechatAccountView } from '@ihui/types'
import { readWechatPushHealth } from './status-badge'
import { wechatHubApi } from './wechat-hub-api'
import { AiAlert } from '@/components/ai/ai-assist'

function readList(value: unknown): string {
  if (!Array.isArray(value)) return ''
  return value.filter((item): item is string => typeof item === 'string').join('\n')
}

function parseList(value: string): string[] {
  return value
    .split(/[\n,，]/)
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
}

export default function SettingsDialog({
  account,
  onClose,
  onSaved,
}: {
  account: WechatAccountView | null
  onClose: () => void
  onSaved: () => void
}) {
  const t = useTranslations('admin.wechatSettingsDialog')
  const [allowlistEnabled, setAllowlistEnabled] = React.useState(true)
  const [masterEnabled, setMasterEnabled] = React.useState(false)
  const [allowedTargets, setAllowedTargets] = React.useState('')
  const [blockedWords, setBlockedWords] = React.useState('')
  const [rateLimit, setRateLimit] = React.useState('20')
  const [outboundWebhookUrl, setOutboundWebhookUrl] = React.useState('')
  const [agentModel, setAgentModel] = React.useState('')
  const [testNotice, setTestNotice] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (!account) return
    setAllowlistEnabled(account.allowlistEnabled)
    const master = account.metadata.master
    setMasterEnabled(
      typeof master === 'object' &&
        master !== null &&
        !Array.isArray(master) &&
        (master as Record<string, unknown>).enabled === true,
    )
    setAllowedTargets(readList(account.metadata.allowedTargets))
    setBlockedWords(readList(account.metadata.blockedWords))
    const rate = account.metadata.rateLimitPerMinute
    setRateLimit(typeof rate === 'number' ? String(rate) : '20')
    const webhook = account.metadata.outboundWebhookUrl
    setOutboundWebhookUrl(typeof webhook === 'string' ? webhook : '')
    const agent = account.metadata.agent
    setAgentModel(
      typeof agent === 'object' && agent !== null && !Array.isArray(agent)
        ? typeof (agent as Record<string, unknown>).model === 'string'
          ? String((agent as Record<string, unknown>).model)
          : ''
        : '',
    )
    setTestNotice(null)
    setError(null)
  }, [account])

  const mutation = useMutation({
    mutationFn: () =>
      wechatHubApi.updateSettings(account?.id ?? '', {
        allowlistEnabled,
        masterEnabled,
        allowedTargets: parseList(allowedTargets),
        blockedWords: parseList(blockedWords),
        rateLimitPerMinute: Number(rateLimit) || 20,
        outboundWebhookUrl: outboundWebhookUrl.trim(),
        agentModel: agentModel.trim(),
      }),
    onSuccess: () => {
      onSaved()
      onClose()
    },
    onError: (e) => setError(toFriendlyOr(e, t('saveFailed'))),
  })

  const testMutation = useMutation({
    mutationFn: () =>
      wechatHubApi.testOutboundWebhook(account?.id ?? '', outboundWebhookUrl.trim()),
    onSuccess: () => {
      setTestNotice(t('testDelivered'))
      setTimeout(() => setTestNotice(null), 4_000)
    },
    onError: (e) => {
      setTestNotice(toFriendlyOr(e, t('testFailed')))
      setTimeout(() => setTestNotice(null), 4_000)
    },
  })

  const pushHealth = account ? readWechatPushHealth(account.metadata) : null
  const master = account?.metadata.master
  const masterBound =
    typeof master === 'object' &&
    master !== null &&
    !Array.isArray(master) &&
    typeof (master as Record<string, unknown>).notifyChatId === 'string' &&
    String((master as Record<string, unknown>).notifyChatId).length > 0

  return (
    <Dialog open={Boolean(account)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('title', { label: account?.label ?? '' })}</DialogTitle>
          <DialogDescription>
            {t('desc')}
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <AiAlert
            ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
            variant="danger"
            title={t('saveFailed')}
            description={error}
          />
        ) : null}
        <div className="space-y-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Switch
                id="wechat-settings-master"
                checked={masterEnabled}
                onCheckedChange={setMasterEnabled}
                size="sm"
              />
              <Label htmlFor="wechat-settings-master">{t('masterLabel')}</Label>
            </div>
            <p className="font-[weight:inherit] text-label text-muted-foreground">
              {t('masterDesc')}
            </p>
            {masterEnabled && !masterBound ? (
              <p className="rounded-md bg-amber-500/10 p-3 text-label text-amber-800 dark:text-amber-200">
                {t('masterUnbound')}
              </p>
            ) : null}
            {masterEnabled && pushHealth && !pushHealth.ready ? (
              <p className="rounded-md bg-amber-500/10 p-3 text-label text-amber-800 dark:text-amber-200">
                {t('pushUnavailable', { reason: pushHealth.reason ?? t('pushReasonDefault') })}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="wechat-settings-allowlist"
              checked={allowlistEnabled}
              onCheckedChange={setAllowlistEnabled}
              size="sm"
            />
            <Label htmlFor="wechat-settings-allowlist">{t('allowlistLabel')}</Label>
          </div>
          <div className="space-y-1">
            <Label htmlFor="wechat-settings-targets">{t('targetsLabel')}</Label>
            <Textarea
              id="wechat-settings-targets"
              value={allowedTargets}
              onChange={(e) => setAllowedTargets(e.target.value)}
              rows={3}
              className="font-[weight:inherit] w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body outline-none focus:border-line-focus"
              placeholder={'wxid_xxx\nroom_xxx'}
            />
            <p className="font-[weight:inherit] text-label text-muted-foreground">
              {t('targetsHint')}
            </p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="wechat-settings-blocked">{t('blockedLabel')}</Label>
            <Textarea
              id="wechat-settings-blocked"
              value={blockedWords}
              onChange={(e) => setBlockedWords(e.target.value)}
              rows={3}
              className="font-[weight:inherit] w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body outline-none focus:border-line-focus"
              placeholder={t('keywordsPlaceholder')}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="wechat-settings-rate">{t('rateLabel')}</Label>
            <Input
              id="wechat-settings-rate"
              type="number"
              min={1}
              max={120}
              value={rateLimit}
              onChange={(e) => setRateLimit(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="wechat-settings-webhook">{t('webhookLabel')}</Label>
            <div className="flex items-center gap-2">
              <Input
                id="wechat-settings-webhook"
                value={outboundWebhookUrl}
                onChange={(e) => setOutboundWebhookUrl(e.target.value)}
                placeholder="https://example.com/webhook/wechat"
                className="flex-1"
              />
              <Button
                size="sm"
                variant="outline"
                disabled={!outboundWebhookUrl.trim() || testMutation.isPending}
                onClick={() => testMutation.mutate()}
              >
                {testMutation.isPending ? t('testing') : t('testBtn')}
              </Button>
            </div>
            {testNotice ? (
              <p className="font-[weight:inherit] text-label text-muted-foreground">{testNotice}</p>
            ) : null}
            <p className="font-[weight:inherit] text-label text-muted-foreground">
              {t('webhookHint')}
            </p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="wechat-settings-agent-model">{t('modelLabel')}</Label>
            <Input
              id="wechat-settings-agent-model"
              value={agentModel}
              onChange={(e) => setAgentModel(e.target.value)}
              placeholder={t('modelPlaceholder')}
            />
            <p className="font-[weight:inherit] text-label text-muted-foreground">
              {t('modelHint')}
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="tertiary" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            {t('save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠