// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useTranslations } from 'next-intl'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ShieldCheck } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Switch } from '@ihui/ui-react'
import { LIBRARY_QUERY_KEY, libraryRequest, type LibraryStatus } from './agent-library-types'

type TFn = (key: string, values?: Record<string, string | number>) => string

export function AgentLibraryCheckSetting({ status }: { status: LibraryStatus }) {
  const t = useTranslations('admin.agentLibraryCheckSetting') as unknown as TFn
  const qc = useQueryClient()
  const off = status.skillCheckOff === true
  const mut = useMutation({
    mutationFn: async (on: boolean) =>
      libraryRequest('/api/admin/relay/library/settings/skill-check', {
        method: 'POST',
        body: JSON.stringify({ on }),
      }),
    onSuccess: (_d, on) => {
      toast.success(
        on ? t('enabledToast') : t('disabledToast'),
      )
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
      void qc.invalidateQueries({ queryKey: ['admin', 'relay', 'library', 'scan'] })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('toggleFailed')),
  })
  return (
    <div className="space-y-2 rounded-lg bg-muted-soft p-3" data-testid="agent-library-check-setting">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-body font-medium">
            <ShieldCheck className="h-4 w-4" aria-hidden />
            {t('title')}
          </h3>
          <p className="text-label text-muted-foreground">
            {t('desc')}
          </p>
        </div>
        <Switch
          checked={!off}
          onCheckedChange={(on) => mut.mutate(on)}
          disabled={mut.isPending}
          aria-label={t('aria')}
        />
      </div>
    </div>
  )
}