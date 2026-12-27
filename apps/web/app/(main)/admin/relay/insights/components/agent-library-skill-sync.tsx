// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useTranslations } from 'next-intl'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2, RefreshCw, Sparkles } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { Button, Switch } from '@ihui/ui-react'
import {
  LIBRARY_QUERY_KEY,
  libraryRequest,
  type LibrarySkillCheckItem,
  type LibraryStatus,
} from './agent-library-types'

export function AgentLibrarySkillSync({ status }: { status: LibraryStatus }) {
  const t = useTranslations('admin.agentLibrarySkillSync')
  const qc = useQueryClient()
  const [checks, setChecks] = React.useState<LibrarySkillCheckItem[] | null>(null)

  const autoMut = useMutation({
    mutationFn: async (on: boolean) =>
      libraryRequest('/api/admin/relay/library/skills/auto-update', {
        method: 'POST',
        body: JSON.stringify({ on }),
      }),
    onSuccess: (_d, on) => {
      toast.success(
        on ? t('enabled') : t('disabled'),
      )
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('toggleFailed')),
  })

  const checkMut = useMutation({
    mutationFn: async () =>
      libraryRequest<{ skills: LibrarySkillCheckItem[] }>('/api/admin/relay/library/skills/check', {
        method: 'POST',
      }),
    onSuccess: (res) => {
      setChecks(res.skills)
      toast.message(t('checkDone', { count: res.skills.length }))
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('checkFailed')),
  })

  const updateAllMut = useMutation({
    mutationFn: async () =>
      libraryRequest<{ updated: string[]; skipped: { name: string }[]; errors: unknown[] }>(
        '/api/admin/relay/library/skills/update-all',
        { method: 'POST' },
      ),
    onSuccess: (res) => {
      toast.success(
        t('updateDone', { updated: res.updated.length, skipped: res.skipped.length, failed: res.errors.length }),
      )
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
      checkMut.mutate()
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : t('updateFailed')),
  })

  return (
    <div className="space-y-2 rounded-lg bg-muted/30 p-3" data-testid="agent-library-skill-sync">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-body font-medium">{t('title')}</p>
          <p className="text-label text-muted-foreground">
            {t('desc')}
          </p>
        </div>
        <Switch
          checked={status.autoUpdateSkills === true}
          onCheckedChange={(on) => autoMut.mutate(on)}
          disabled={autoMut.isPending}
          aria-label={t('switchAria')}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => checkMut.mutate()}
          disabled={checkMut.isPending}
        >
          {checkMut.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <RefreshCw className="h-4 w-4" aria-hidden />
          )}
          {t('check')}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => updateAllMut.mutate()}
          disabled={updateAllMut.isPending}
        >
          {updateAllMut.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Sparkles className="h-4 w-4" aria-hidden />
          )}
          {t('updateAll')}
        </Button>
      </div>
      {checks && checks.length > 0 && (
        <div className="space-y-1 text-label">
          {checks.map((c) => (
            <p key={c.name} className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium">{c.name}</span>
              <span className="text-muted-foreground">
                {c.status === 'update'
                  ? t('hasUpdate', { commit: c.remoteCommit?.slice(0, 12) ?? '' })
                  : c.status === 'current'
                    ? t('upToDate')
                    : c.status === 'edited-locally'
                      ? t('editedLocally')
                      : t('checkError', { error: c.error ?? '' })}
              </span>
            </p>
          ))}
        </div>
      )}
    </div>
  )
}