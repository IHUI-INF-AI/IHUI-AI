// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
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
        on ? '已开启技能自动更新（启动 2 分钟后首检，之后每 12 小时检查）' : '已关闭技能自动更新',
      )
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '切换失败'),
  })

  const checkMut = useMutation({
    mutationFn: async () =>
      libraryRequest<{ skills: LibrarySkillCheckItem[] }>('/api/admin/relay/library/skills/check', {
        method: 'POST',
      }),
    onSuccess: (res) => {
      setChecks(res.skills)
      toast.message(`检查完成：共 ${res.skills.length} 个可检查来源的技能`)
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '检查更新失败'),
  })

  const updateAllMut = useMutation({
    mutationFn: async () =>
      libraryRequest<{ updated: string[]; skipped: { name: string }[]; errors: unknown[] }>(
        '/api/admin/relay/library/skills/update-all',
        { method: 'POST' },
      ),
    onSuccess: (res) => {
      toast.success(
        `更新完成：已更新 ${res.updated.length} 个，跳过 ${res.skipped.length} 个，失败 ${res.errors.length} 个`,
      )
      void qc.invalidateQueries({ queryKey: LIBRARY_QUERY_KEY })
      checkMut.mutate()
    },
    onError: (e) => toast.error(e instanceof Error ? toUserFriendlyMessage(e) : '更新失败'),
  })

  return (
    <div className="space-y-2 rounded-lg bg-muted/30 p-3" data-testid="agent-library-skill-sync">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-body font-medium">技能自动更新</p>
          <p className="text-label text-muted-foreground">
            开启后网关定时检查 GitHub 来源的新提交；本地已修改的技能会自动跳过。
          </p>
        </div>
        <Switch
          checked={status.autoUpdateSkills === true}
          onCheckedChange={(on) => autoMut.mutate(on)}
          disabled={autoMut.isPending}
          aria-label="开关技能自动更新"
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
          检查更新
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
          全部更新
        </Button>
      </div>
      {checks && checks.length > 0 && (
        <div className="space-y-1 text-label">
          {checks.map((c) => (
            <p key={c.name} className="flex flex-wrap items-center gap-1.5">
              <span className="font-medium">{c.name}</span>
              <span className="text-muted-foreground">
                {c.status === 'update'
                  ? `有新版本 ${c.remoteCommit?.slice(0, 12) ?? ''}`
                  : c.status === 'current'
                    ? '已是最新'
                    : c.status === 'edited-locally'
                      ? '本地已修改（跳过自动覆盖）'
                      : `检查失败：${c.error ?? ''}`}
              </span>
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
