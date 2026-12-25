// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { useQuery } from '@tanstack/react-query'
import { fetchProvidersV2 } from '../../settings/llm/helpers-v2'
import { toast } from 'sonner'
import { ArrowLeft, Loader2, Settings } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { openChatHome } from '@/lib/open-chat-home'
import { useChatStore } from '@/stores/chat'
import { FOLLOW_UP_MODE_UI_ORDER, type FollowUpMode } from '@ihui/shared/chat/queue-interactions'
import { FALLBACK_MODELS } from '@ihui/shared'
import { Button, Card, CardContent, Input, Label, Textarea, NativeSelect, SelectableCard } from '@ihui/ui-react'

import { AuthGatePrompt } from '@/components/common'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AiAlert } from '@/components/ai/ai-assist'

interface ChatSettings {
  model: string
  temperature: string
  maxTokens: string
  systemPrompt: string
}

// 用户已配置的模型列表(settings/llm v2-providers)。
// configured 非空 → 只返回后端配置(可用且有配额)的模型,不合并任何硬编码;
// 空/查询无数据 → 降级共享已验证兜底 FALLBACK_MODELS(仅后端不可达时使用)。
function useConfiguredModels(enabled: boolean) {
  const { data } = useQuery({
    queryKey: ['v2-providers'],
    queryFn: () => fetchProvidersV2(),
    staleTime: 60_000,
    enabled,
  })
  return React.useMemo(() => {
    const configured = (data?.groups ?? [])
      .flatMap((g) => g.providers)
      .flatMap((p) => (p.models ?? []).filter((m) => m.enabled))
      .map((m) => ({ value: m.modelId, label: m.displayName ?? m.modelId }))
    if (configured.length > 0) return configured
    return FALLBACK_MODELS.map((f) => ({ value: f.value, label: f.label }))
  }, [data])
}

export default function ChatSettingsPage() {
  const router = useRouter()
  const t = useTranslations('chatSettingsPage')
  const followUpMode = useChatStore((s) => s.followUpQueueMode)
  const setFollowUpMode = useChatStore((s) => s.setFollowUpQueueMode)

  const followUpModeCopy: Record<FollowUpMode, { label: string; description: string }> = {
    queue: { label: t('followUpMode.queue'), description: t('followUpMode.queueDesc') },
    steer: { label: t('followUpMode.steer'), description: t('followUpMode.steerDesc') },
  }

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()
  const MODELS = useConfiguredModels(allow)

  const [form, setForm] = React.useState<ChatSettings>({
    model: MODELS[0]?.value ?? FALLBACK_MODELS[0]?.value ?? '',
    temperature: '0.7',
    maxTokens: '2048',
    systemPrompt: '',
  })
  const [err, setErr] = React.useState<string | null>(null)

  const saveMut = useMutation({
    mutationFn: () => {
      const body = {
        model: form.model,
        temperature: Number(form.temperature) || 0.7,
        maxTokens: Number(form.maxTokens) || 2048,
        systemPrompt: form.systemPrompt.trim() || undefined,
      }
      return apiOrThrow<unknown>('/api/chat/settings', {
        method: 'PUT',
        body: JSON.stringify(body),
      })
    },
    onSuccess: () => {
      toast.success(t('saved'))
      openChatHome(router)
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  function update<K extends keyof ChatSettings>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    const temp = Number(form.temperature)
    const maxT = Number(form.maxTokens)
    if (Number.isNaN(temp) || temp < 0 || temp > 2) {
      setErr(t('errorTempRange'))
      return
    }
    if (Number.isNaN(maxT) || maxT < 1 || maxT > 32768) {
      setErr(t('errorMaxTokensRange'))
      return
    }
    saveMut.mutate()
  }

  const inputClass =
    'flex w-full rounded-md border border-line-container bg-transparent px-3 py-2 text-sm shadow-elevation-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus'

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 px-4 py-4">
      <Button variant="ghost" size="sm" onClick={() => openChatHome(router)}>
        <ArrowLeft className="h-4 w-4" />
        {t('back')}
      </Button>

      <div>
        <h1 className="flex items-center gap-2 page-title">
          <Settings className="h-6 w-6 text-primary" />
          {t('title')}
        </h1>
        <p className="page-subtitle">{t('subtitle')}</p>
      </div>

      {!allow ? (
        <AuthGatePrompt />
      ) : (
        <>
          <Card>
            <CardContent className="space-y-3 p-3">
              <div className="space-y-1">
                <div className="text-body font-medium">{t('followUpMode.title')}</div>
                <p className="text-caption text-muted-foreground">{t('followUpMode.subtitle')}</p>
              </div>
              <div
                className="grid grid-cols-1 gap-2 min-[640px]:grid-cols-2"
                role="group"
                aria-label={t('followUpMode.title')}
              >
                {FOLLOW_UP_MODE_UI_ORDER.map((mode) => {
                  const copy = followUpModeCopy[mode]
                  return (
                    <SelectableCard
                      key={mode}
                      selected={followUpMode === mode}
                      onClick={() => setFollowUpMode(mode)}
                      variant="outline"
                      layout="block"
                      className="space-y-1"
                      data-testid={`chat-settings-follow-up-${mode}`}
                    >
                      <span className="block text-body font-medium">{copy.label}</span>
                      <span className="block text-caption text-muted-foreground">
                        {copy.description}
                      </span>
                    </SelectableCard>
                  )
                })}
              </div>
              <p className="text-caption text-muted-foreground">{t('followUpMode.localHint')}</p>
            </CardContent>
          </Card>

          <form onSubmit={submit} className="space-y-4">
          <Card>
            <CardContent className="min-[640px]:p-3 space-y-4 p-3">
              <div className="space-y-2">
                <Label htmlFor="cs-model">{t('model')}</Label>
                <NativeSelect
                  id="cs-model"
                  value={form.model}
                  onChange={(e) => update('model', e.target.value)}
                  className="flex h-9 w-full rounded-md border border-line-container bg-transparent px-3 py-1 text-body shadow-elevation-sm transition-colors focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                >
                  {MODELS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="cs-temp">{t('temperature')}</Label>
                  <Input
                    id="cs-temp"
                    type="number"
                    min={0}
                    max={2}
                    step={0.1}
                    value={form.temperature}
                    onChange={(e) => update('temperature', e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cs-max">{t('maxTokens')}</Label>
                  <Input
                    id="cs-max"
                    type="number"
                    min={1}
                    max={32768}
                    value={form.maxTokens}
                    onChange={(e) => update('maxTokens', e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="cs-prompt">{t('systemPrompt')}</Label>
                <Textarea
                  id="cs-prompt"
                  value={form.systemPrompt}
                  onChange={(e) => update('systemPrompt', e.target.value)}
                  placeholder={t('systemPromptPlaceholder')}
                  rows={5}
                  className={inputClass}
                />
              </div>
            </CardContent>
          </Card>

          {err && (
            <AiAlert
              ctx={{ channel: 'list', errorCode: 'page.chat.settings.error' }}
              variant="danger"
              description={err}
            />
          )}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => openChatHome(router)}
              disabled={saveMut.isPending}
            >
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={saveMut.isPending}>
              {saveMut.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {saveMut.isPending ? t('saving') : t('save')}
            </Button>
          </div>
        </form>
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
