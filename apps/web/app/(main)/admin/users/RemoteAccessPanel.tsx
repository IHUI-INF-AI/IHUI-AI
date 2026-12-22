// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 远程终端权限面板(2026-12-09)。
 *
 * 为什么放在「用户管理」列表下方而不是塞进表格列:主表是排序/拖拽/列状态一整套
 * react-table 体系,再插一列要动列定义与鉴权提示的既有布局;而"远程终端"是**按账号
 * 逐个开通**的高风险开关,单独一块更容易看清"谁开了、谁没开",也不影响主表的排序体验。
 *
 * 口径:管理员(roleId>=1)恒可用,不列开关;普通账号默认全关,点一下开通/收回,
 * 每次变更都写审计(remote-terminal-audit.jsonl),可追到操作人与时间。
 */

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, ShieldCheck } from 'lucide-react'
import { toast } from '@/components/common/Toaster'

import { Button } from '@ihui/ui-react'

import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'

import type { AdminUser } from './types'

interface Props {
  users: AdminUser[]
}

export function RemoteAccessPanel({ users }: Props) {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['remote', 'access', 'list'],
    queryFn: () => apiOrThrow<{ granted: Array<{ userId: string }> }>('/api/remote/access/list'),
  })

  const mut = useMutation({
    mutationFn: (p: { userId: string; enabled: boolean }) =>
      apiOrThrow('/api/remote/access/grant', { method: 'POST', body: JSON.stringify(p) }),
    onSuccess: () => {
      toast.success('远程终端权限已更新')
      qc.invalidateQueries({ queryKey: ['remote', 'access', 'list'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const granted = React.useMemo(() => new Set((data?.granted ?? []).map((g) => g.userId)), [data])

  const rows = users.slice(0, 300)

  return (
    <section className="mt-4 rounded-lg bg-card">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-t-lg bg-muted/40 px-4 py-3">
        <ShieldCheck className="h-4 w-4 text-primary" />
        <h2 className="text-title font-semibold">远程终端权限</h2>
        <span className="text-label text-muted-foreground">
          这是生产服务器上的一条真 shell:默认全关,开通后该账号可用「远程终端」页,每次会话都留审计
        </span>
      </div>
      <div className="max-h-60 overflow-auto px-4 py-2">
        {isLoading ? (
          <div className="py-8 text-center text-label text-muted-foreground">
            <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
            正在读取开通清单
          </div>
        ) : rows.length === 0 ? (
          <div className="py-8 text-center text-label text-muted-foreground">本页暂无用户</div>
        ) : (
          rows.map((u) => {
            const isAdmin = (u.roleId ?? 0) >= 1
            const on = granted.has(u.id)
            return (
              <div key={u.id} className="flex items-center justify-between gap-3 py-1.5">
                <div className="min-w-0">
                  <div className="truncate text-body">
                    {u.nickname || u.phone || u.email || u.id}
                  </div>
                  <div className="truncate text-label text-muted-foreground">
                    {u.phone || u.email || '-'}
                  </div>
                </div>
                {isAdmin ? (
                  <span className="shrink-0 text-label text-emerald-600">管理员恒可用</span>
                ) : (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={mut.isPending}
                    onClick={() => mut.mutate({ userId: u.id, enabled: !on })}
                    className={cn('shrink-0', on ? 'text-emerald-600' : 'text-muted-foreground')}
                  >
                    {on ? '已开通' : '未开通'}
                  </Button>
                )}
              </div>
            )
          })
        )}
      </div>
    </section>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
