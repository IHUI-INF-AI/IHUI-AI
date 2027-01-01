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
import { ArrowLeft, Settings } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { openChatHome } from '@/lib/open-chat-home'
import { Loading, Button, Card, CardContent, Input, Label, Textarea, NativeSelect } from '@ihui/ui-react'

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
// 只展示后端真实配置且启用的模型;空/查询无数据时返回空列表,不再降级到
// 未经探测的静态 FALLBACK 模型(2027-01-01 严格白名单口径)。
function useConfiguredModels(enabled: boolean) {
  const { data } = useQuery({
    queryKey: ['v2-providers'],
    queryFn: () => fetchProvidersV2(),
    staleTime: 60_000,
    enabled,
  })
  return React.useMemo(() => {
    return (data?.groups ?? [])
      .flatMap((g) => g.providers)
      .flatMap((p) => (p.models ?? []).filter((m) => m.enabled))
      .map((m) => ({ value: m.modelId, label: m.displayName ?? m.modelId }))
  }, [data])
}

export default function ChatSettingsPage() {
  const router = useRouter()
  const t = useTranslations('chatSettingsPage')
  const tChat = useTranslations('chat')

  // 2026-09-30 登录态门:未登录不发注定 401 的请求
  const { allow } = useAuthGate()
  const MODELS = useConfiguredModels(allow)

  const [form, setForm] = React.useState<ChatSettings>({
    model: '',
    temperature: '0.7',
    maxTokens: '2048',
    systemPrompt: '',
  })
  const [err, setErr] = React.useState<string | null>(null)

  // 配置列表异步返回后补选默认模型;旧选择已不在列表时回落到第一条可用配置。
  React.useEffect(() => {
    if (MODELS.length === 0) return
    setForm((f) =>
      f.model && MODELS.some((m) => m.value === f.model) ? f : { ...f, model: MODELS[0]!.value },
    )
  }, [MODELS])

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
    if (!form.model) {
      setErr(tChat('modelCatalogEmpty'))
      return
    }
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
          <form onSubmit={submit} className="space-y-4">
          <Card>
            <CardContent className="min-[640px]:p-3 space-y-4 p-3">
              <div className="space-y-2">
                <Label htmlFor="cs-model">{t('model')}</Label>
                <NativeSelect
                  id="cs-model"
                  value={form.model}
                  disabled={MODELS.length === 0}
                  onChange={(e) => update('model', e.target.value)}
                  className="flex h-9 w-full rounded-md border border-line-container bg-transparent px-3 py-1 text-body shadow-elevation-sm transition-colors focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus"
                >
                  {MODELS.length === 0 ? (
                    <option value="">{tChat('modelCatalogEmpty')}</option>
                  ) : null}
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
            <Button type="submit" disabled={saveMut.isPending || MODELS.length === 0}>
              {saveMut.isPending && <Loading iconOnly size="md" className="mr-2 h-4 w-4" />}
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