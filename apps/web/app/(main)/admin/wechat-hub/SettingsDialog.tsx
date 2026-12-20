// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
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
    onError: (e) => setError(errorMessageOr(e, '保存失败')),
  })

  const testMutation = useMutation({
    mutationFn: () =>
      wechatHubApi.testOutboundWebhook(account?.id ?? '', outboundWebhookUrl.trim()),
    onSuccess: () => {
      setTestNotice('测试事件已送达')
      setTimeout(() => setTestNotice(null), 4_000)
    },
    onError: (e) => {
      setTestNotice(errorMessageOr(e, '测试失败'))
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
          <DialogTitle>发送策略 · {account?.label}</DialogTitle>
          <DialogDescription>
            白名单开启后只允许向清单内目标发送；敏感词命中直接本地拒绝；限流按分钟计数。 出站
            Webhook 可把每条入站消息转发给 Dify / 自建系统。
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <AiAlert
            ctx={{ channel: 'list', errorCode: 'page.admin.wechat-hub.error' }}
            variant="danger"
            title="保存失败"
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
              <Label htmlFor="wechat-settings-master">接入 AI 总管（微信私人秘书）</Label>
            </div>
            <p className="font-[weight:inherit] text-label text-muted-foreground">
              开启后，这个微信账号的私聊由 AI 总管接管：直接发消息就能派活、查进度、要交付物；
              项目业务通知、总管审批提醒和每日 AI 资讯也会推到你最近一次跟总管对话的微信会话。
              在微信里发「/master off」让当前会话退出总管，发「/master on」重新接入；
              关闭本开关会取消收件会话的总管绑定，新的私聊不再交给总管。
              哪些项目功能要汇报、以及免打扰时段，请在页面顶部「总管秘书 · 汇报设置」里调整；
              微信里发「/汇报」也能查看或临时开关某一类。
            </p>
            {masterEnabled && !masterBound ? (
              <p className="rounded-md bg-amber-500/10 p-3 text-label text-amber-800 dark:text-amber-200">
                开关已开，但还没绑定收件会话：请在微信里打开「微信ClawBot」，给总管发一句「/master」。
                绑定后项目通知、审批提醒和每日 AI 资讯才会推到这个微信会话。
              </p>
            ) : null}
            {masterEnabled && pushHealth && !pushHealth.ready ? (
              <p className="rounded-md bg-amber-500/10 p-3 text-label text-amber-800 dark:text-amber-200">
                当前主动推送暂不可用：{pushHealth.reason ?? '主动推送上下文已过期。'}
                这不是开关失效——微信 iLink 的主动消息要求复用你最近发来的消息上下文，
                请在微信里给总管发任意一句话刷新，之后通知和日报会恢复推送。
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
            <Label htmlFor="wechat-settings-allowlist">启用目标白名单</Label>
          </div>
          <div className="space-y-1">
            <Label htmlFor="wechat-settings-targets">允许的接收方（一行一个）</Label>
            <Textarea
              id="wechat-settings-targets"
              value={allowedTargets}
              onChange={(e) => setAllowedTargets(e.target.value)}
              rows={3}
              className="font-[weight:inherit] w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body outline-none focus:border-line-focus"
              placeholder={'wxid_xxx\nroom_xxx'}
            />
            <p className="font-[weight:inherit] text-label text-muted-foreground">
              白名单开启但清单为空时当前实现会放行，建议先把常用目标填进来。
            </p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="wechat-settings-blocked">敏感词（一行一个）</Label>
            <Textarea
              id="wechat-settings-blocked"
              value={blockedWords}
              onChange={(e) => setBlockedWords(e.target.value)}
              rows={3}
              className="font-[weight:inherit] w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-body outline-none focus:border-line-focus"
              placeholder="刷单&#10;返利"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="wechat-settings-rate">每分钟发送上限</Label>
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
            <Label htmlFor="wechat-settings-webhook">出站 Webhook（入站消息转发）</Label>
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
                {testMutation.isPending ? '测试中…' : '测试'}
              </Button>
            </div>
            {testNotice ? (
              <p className="font-[weight:inherit] text-label text-muted-foreground">{testNotice}</p>
            ) : null}
            <p className="font-[weight:inherit] text-label text-muted-foreground">
              只允许公网 HTTPS；留空关闭。若账号已配置 bridge webhookSecret，会附带 HMAC-SHA256
              签名头，接收方可按时间戳 + 原始 body 验签。
            </p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="wechat-settings-agent-model">自动回复模型（可留空）</Label>
            <Input
              id="wechat-settings-agent-model"
              value={agentModel}
              onChange={(e) => setAgentModel(e.target.value)}
              placeholder="如 doubao-pro-32k；留空用全局 WECHAT_HUB_AGENT_MODEL"
            />
            <p className="font-[weight:inherit] text-label text-muted-foreground">
              只影响本账号的 AI 自动回复（agent 规则）；群聊怕烧额度可以单独换成小模型。
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="tertiary" onClick={onClose}>
            取消
          </Button>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            保存
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
