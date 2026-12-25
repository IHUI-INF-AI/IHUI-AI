// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 健康板块 · 结构解读 + 健康智能体对话：点选 3D 结构后带上下文提问（/api/health/chat）。

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { toast } from '@/components/common/Toaster'
import { Bot, Loader2, Send, Stethoscope, X } from 'lucide-react'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { healthChat } from '@ihui/api-client'
import {
  buildHealthFallbackReply,
  isTransientHealthChatError,
  resolveStructureBrief,
  type AnatomySelection,
} from '@ihui/shared/health'
import { Textarea } from '@/components/form'
import { cn } from '@/lib/utils'

interface StructureChatProps {
  selection: AnatomySelection | null
  onSelect: (selection: AnatomySelection | null) => void
  authRequired?: boolean
  onLogin?: () => void
  onSaved?: () => void
}

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

const QUICK_IDS = [
  'liver',
  'stomach',
  'heart-left-ventricle',
  'thyroid-gland',
  'spleen',
  'rectus-abdominis',
]

function selectionKey(sel: AnatomySelection | null): string {
  return sel ? `${sel.kind}:${sel.id}` : 'none'
}

export function StructureChat({
  selection,
  onSelect,
  authRequired,
  onLogin,
  onSaved,
}: StructureChatProps) {
  const t = useTranslations('healthPage')
  const tChat = useTranslations('chat')
  const tAuth = useTranslations('auth')
  const brief = React.useMemo(
    () => (selection ? resolveStructureBrief(selection) : null),
    [selection],
  )
  const [messages, setMessages] = React.useState<ChatMessage[]>([])
  const [input, setInput] = React.useState('')
  const [sending, setSending] = React.useState(false)
  const [error, setError] = React.useState('')
  const [loginExpired, setLoginExpired] = React.useState(false)
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const key = selectionKey(selection)
  const needLogin = !!authRequired || loginExpired

  React.useEffect(() => {
    setMessages([])
    setError('')
    setLoginExpired(false)
  }, [key])

  React.useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, sending])

  const quickBriefs = React.useMemo(
    () => QUICK_IDS.map((id) => resolveStructureBrief({ kind: 'anatomy', id })).filter(Boolean),
    [],
  )

  const send = async (text?: string) => {
    const content = (text ?? input).trim()
    if (!content || sending) return
    if (authRequired) {
      onLogin?.()
      return
    }
    if (!text) setInput('')
    setError('')
    setLoginExpired(false)
    const userMsg: ChatMessage = { role: 'user', content }
    const nextMessages = [...messages, userMsg]
    setMessages(nextMessages)
    setSending(true)
    try {
      const res = await healthChat({
        message: content,
        selection: selection ?? null,
        history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
      })
      if (!res.success) {
        if (res.status === 401) {
          setLoginExpired(true)
          onLogin?.()
          return
        }
        if (isTransientHealthChatError(res.error, res.status)) {
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', content: buildHealthFallbackReply(brief) },
          ])
          return
        }
        setError(res.error || t('chatFailed'))
        return
      }
      setMessages((prev) => [...prev, { role: 'assistant', content: res.data.content }])
      if (res.data.autoRecorded || res.data.autoReported) {
        toast.success(t(res.data.autoReported ? 'autoSavedReport' : 'autoSaved'))
        onSaved?.()
      }
    } catch (e) {
      const raw = toFriendlyOr(e, '')
      if (isTransientHealthChatError(raw)) {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: buildHealthFallbackReply(brief) },
        ])
        return
      }
      setError(raw || t('chatFailed'))
    } finally {
      setSending(false)
    }
  }

  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <div className="flex items-center gap-2">
          <Bot className="h-4 w-4 text-primary" aria-hidden />
          <CardTitle className="text-base">{t('chatTitle')}</CardTitle>
        </div>
        {brief ? (
          <Button
            variant="bare"
            type="button"
            onClick={() => onSelect(null)}
            className="font-[weight:inherit] inline-flex items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 text-label text-primary hover:bg-primary/15"
            data-tooltip={t('clearSelection')}
          >
            {brief.zhName}
            <X className="h-3 w-3" aria-hidden />
          </Button>
        ) : null}
      </CardHeader>

      <CardContent className="flex min-h-0 flex-1 flex-col gap-3">
        <div
          ref={scrollRef}
          className="max-h-[380px] min-h-[140px] flex-1 space-y-3 overflow-y-auto pr-1"
        >
          {!brief && messages.length === 0 ? (
            <div className="space-y-2 rounded-lg bg-muted/40 p-3">
              <div className="flex items-center gap-2 text-body font-medium">
                <Stethoscope className="h-4 w-4 text-primary" aria-hidden />
                {t('chatEmptyTitle')}
              </div>
              <p className="font-[weight:inherit] text-label leading-5 text-muted-foreground">
                {t('chatEmptyDesc')}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {quickBriefs.map((b) =>
                  b ? (
                    <Button
                      variant="bare"
                      key={b.id}
                      type="button"
                      onClick={() => onSelect({ kind: 'anatomy', id: b.id })}
                      className="font-[weight:inherit] rounded-md bg-background px-2 py-1 text-label text-foreground hover:bg-muted"
                    >
                      {b.zhName}
                    </Button>
                  ) : null,
                )}
              </div>
            </div>
          ) : null}

          {brief ? (
            <div className="font-[weight:inherit] space-y-2 rounded-lg bg-muted/40 p-3 text-label leading-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="section-title-sm text-foreground">{brief.zhName}</span>
                {brief.enName ? (
                  <span className="text-muted-foreground">{brief.enName}</span>
                ) : null}
                <span className="rounded bg-primary/10 px-1.5 py-0.5 text-size-caption text-primary">
                  {brief.systemZh}
                </span>
              </div>
              <p className="text-muted-foreground">{brief.summary}</p>
              {brief.functions.length ? (
                <div>
                  <div className="font-medium text-foreground">{t('briefFunctions')}</div>
                  <ul className="list-disc space-y-0.5 pl-4 text-muted-foreground">
                    {brief.functions.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {brief.commonIssues.length ? (
                <div>
                  <div className="font-medium text-foreground">{t('briefIssues')}</div>
                  <ul className="list-disc space-y-0.5 pl-4 text-muted-foreground">
                    {brief.commonIssues.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {brief.careTips.length ? (
                <div>
                  <div className="font-medium text-foreground">{t('briefCare')}</div>
                  <ul className="list-disc space-y-0.5 pl-4 text-muted-foreground">
                    {brief.careTips.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {brief.acupoints?.length ? (
                <div>
                  <div className="font-medium text-foreground">{t('briefAcupoints')}</div>
                  <ul className="space-y-0.5 text-muted-foreground">
                    {brief.acupoints.map((a) => (
                      <li key={a.code}>
                        {a.name}（{a.code}）· {a.location}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {brief.questions.length ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {brief.questions.map((q) => (
                    <Button
                      variant="bare"
                      key={q}
                      type="button"
                      disabled={sending}
                      onClick={() => void send(q)}
                      className="rounded-md bg-background px-2 py-1 text-left text-size-caption text-foreground hover:bg-muted disabled:opacity-50"
                    >
                      {q}
                    </Button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {needLogin ? (
            <div className="font-[weight:inherit] flex items-center justify-between gap-2 rounded-md bg-muted/50 px-2.5 py-1.5 text-label text-muted-foreground">
              <span>{tChat('loginRequired')}</span>
              <Button size="xs" variant="outline" onClick={onLogin}>
                {tAuth('loginBtn')}
              </Button>
            </div>
          ) : null}

          {messages.map((m, i) => (
            <div
              key={i}
              className={cn(
                'font-[weight:inherit] max-w-[92%] whitespace-pre-wrap rounded-lg px-3 py-2 text-label leading-5',
                m.role === 'user'
                  ? 'ml-auto bg-cta text-cta-foreground'
                  : 'bg-muted/60 text-foreground',
              )}
            >
              {m.content}
            </div>
          ))}
          {sending ? (
            <div className="font-[weight:inherit] flex items-center gap-1.5 text-label text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              {t('thinking')}
            </div>
          ) : null}
          {error ? (
            <div className="font-[weight:inherit] rounded-md bg-destructive/10 px-2.5 py-1.5 text-label text-destructive">
              {error}
            </div>
          ) : null}
        </div>

        <div className="space-y-2">
          <Textarea
            rows={2}
            value={input}
            placeholder={t('chatPlaceholder')}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') void send()
            }}
          />
          <div className="flex items-center justify-between gap-2">
            <div className="space-y-0.5">
              <span className="block text-size-caption text-muted-foreground">
                {t('autoSaveHint')}
              </span>
              <span className="block text-size-caption text-muted-foreground">
                {t('chatDisclaimer')}
              </span>
            </div>
            <Button size="sm" disabled={sending || !input.trim()} onClick={() => void send()}>
              {sending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              {t('send')}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
