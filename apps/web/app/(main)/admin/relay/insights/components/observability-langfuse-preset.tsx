// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍‌​​​​​‌‍‍​‌​​‌‌‌​‍‍‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import { toast } from '@/components/common/Toaster'
import { Button, Input, Label } from '@ihui/ui-react'
import { fetchApi } from '@/lib/api'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import type { OtelStatus } from './observability-types'

interface Props {
  onApplied: (status: OtelStatus) => void
  disabled?: boolean
}

/** Langfuse 一键预设（平台独占：Web 管理端） */
export function ObservabilityLangfusePreset({ onApplied, disabled }: Props) {
  const t = useTranslations('admin.relayObservabilityLangfuse')
  const MagicIcon = semanticIconComponent('aiMagic')
  const qc = useQueryClient()
  const [host, setHost] = React.useState('https://cloud.langfuse.com')
  const [publicKey, setPublicKey] = React.useState('')
  const [secretKey, setSecretKey] = React.useState('')

  const mut = useMutation({
    mutationFn: async () => {
      const r = await fetchApi<OtelStatus>('/api/admin/relay/observability/langfuse-preset', {
        method: 'POST',
        body: JSON.stringify({
          host: host.trim(),
          publicKey: publicKey.trim(),
          secretKey: secretKey.trim(),
        }),
      })
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
    onSuccess: (data) => {
      qc.setQueryData(['admin', 'relay', 'observability'], data)
      onApplied(data)
      setSecretKey('')
      toast.success(t('applied'))
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('saveFailed')),
  })

  const busy = mut.isPending || disabled

  return (
    <div className="space-y-2 rounded-xs bg-muted/40 p-2">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <span className="text-body font-medium">{t('title')}</span>
        <span className="text-label text-muted-foreground">{t('exclusive')}</span>
      </div>
      <p className="text-label text-muted-foreground">{t('desc')}</p>
      <div className="grid gap-2 md:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="langfuse-host">{t('host')}</Label>
          <Input
            id="langfuse-host"
            value={host}
            onChange={(e) => setHost(e.target.value)}
            placeholder="https://cloud.langfuse.com"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="langfuse-public-key">{t('publicKey')}</Label>
          <Input
            id="langfuse-public-key"
            value={publicKey}
            onChange={(e) => setPublicKey(e.target.value)}
            placeholder="pk-lf-..."
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="langfuse-secret-key">{t('secretKey')}</Label>
          <Input
            id="langfuse-secret-key"
            type="password"
            value={secretKey}
            onChange={(e) => setSecretKey(e.target.value)}
            placeholder="sk-lf-..."
            autoComplete="off"
          />
        </div>
      </div>
      <Button
        size="sm"
        variant="outline"
        onClick={() => mut.mutate()}
        disabled={busy || !publicKey.trim() || !secretKey.trim()}
      >
        {mut.isPending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <MagicIcon className="h-3.5 w-3.5" />
        )}
        {t('apply')}
      </Button>
    </div>
  )
}
