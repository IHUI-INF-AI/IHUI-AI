// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { RowDeleteButton } from '@/components/common/row-delete-button'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import {
  Compass,
  ChevronLeft,
  Shield,
  ShieldAlert,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'

import { Loading, Button } from '@ihui/ui-react'
import {
  useAllWorkspacePermissions,
  useDeleteWorkspacePermission,
} from '@/hooks/use-workspace-permissions'
import { WorkspacePermissionDialog } from '@/components/workspace/workspace-permission-dialog'
import { useConfirm } from '@/hooks/use-confirm'
import type {
  WorkspacePermission,
  WorkspacePermissionMode,
} from '@ihui/api-client/endpoints/workspace'
import { cn } from '@/lib/utils'
import { permissionTierText } from '@/lib/permission-tier-text'
// 权限档取词(G-166):档位归一与词表键的共享真相源,见 packages/shared/src/chat/permission-tier.ts

// G-164:补 plan 档 —— 本表键类型就是 WorkspacePermissionMode 本身,少一档就编译不过
// (上一版正是这样让 plan "类型里有、界面上永远没有")。
// 档名不在这里(G-166):一律经 permissionTierText() 走跨端共享词表。
const MODE_LABEL: Record<WorkspacePermissionMode, { icon: LucideIcon; color: string }> = {
  plan: { icon: Compass, color: 'text-sky-500' },
  default: { icon: ShieldAlert, color: 'text-muted-foreground' },
  'accept-edits': { icon: ShieldCheck, color: 'text-emerald-500' },
  'bypass-permissions': { icon: Shield, color: 'text-amber-500' },
}

export default function WorkspacePermissionsPage() {
  const t = useTranslations('workspace.permissionsPage')
  const { confirm, ConfirmDialogRenderer } = useConfirm()
  // G-166:档位名走跨端共享词表(permissionTier),不再用 workspace.permission.mode.*
  const tTier = useTranslations()
  const { data: permissions, isLoading } = useAllWorkspacePermissions()
  const deleteMutation = useDeleteWorkspacePermission()
  const [editing, setEditing] = React.useState<WorkspacePermission | null>(null)

  const handleDelete = (path: string) => {
    void confirm({ title: t('confirmDelete'), variant: 'destructive' }).then((ok) => {
      if (ok) {
        deleteMutation.mutate(path)
      }
    })
  }

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-4xl space-y-4">
      <div className="flex items-center gap-3">
        <Link
          href="/workspace"
          aria-label="返回工作区"
          className="text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="page-heading">{t('title')}</h1>
          <p className="page-subtitle">{t('subtitle')}</p>
        </div>
      </div>

      {isLoading ? (
        <div className="empty-state-center">
          <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
          {t('loading')}
        </div>
      ) : !permissions || permissions.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg py-8 text-center">
          <Shield className="h-8 w-8 text-muted-foreground" />
          <p className="text-body text-muted-foreground">{t('empty')}</p>
          <Link href="/workspace">
            <Button variant="outline" size="sm" className="mt-2">
              {t('goToWorkspace')}
            </Button>
          </Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {permissions.map((perm) => {
            const Mode = MODE_LABEL[perm.mode]
            const ModeIcon = Mode.icon
            return (
              <li
                key={perm.id}
                className="flex items-center gap-3 rounded-lg border border-line-container bg-card p-3 transition-colors hover:bg-muted/30"
              >
                <ModeIcon className={cn('h-5 w-5 shrink-0', Mode.color)} />
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <p className="text-body font-medium truncate">{perm.name}</p>
                    <span
                      className={cn(
                        'rounded-md px-1.5 py-0.5 text-size-badge font-medium',
                        perm.mode === 'bypass-permissions'
                          ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                          : perm.mode === 'accept-edits'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'bg-muted text-muted-foreground',
                      )}
                    >
                      {permissionTierText(perm.mode, tTier).title}
                    </span>
                  </div>
                  <p className="font-mono text-label text-muted-foreground truncate">
                    {perm.workspacePath}
                  </p>
                  {perm.techStack && (
                    <p className="text-label text-muted-foreground">
                      {perm.techStack.split(',').join(' / ')}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setEditing(perm)}>
                    {t('edit')}
                  </Button>
                  <RowDeleteButton
                    aria-label="删除工作区权限"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(perm.workspacePath)}
                    disabled={deleteMutation.isPending}
                    tone="default"
                    iconClassName="h-3 w-3 text-destructive"
                  />
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {editing && (
        <WorkspacePermissionDialog
          open={true}
          onOpenChange={(next) => {
            if (!next) setEditing(null)
          }}
          workspacePath={editing.workspacePath}
          workspaceName={editing.name}
          techStack={editing.techStack ? editing.techStack.split(',') : undefined}
          existingPermission={editing}
        />
      )}

      <ConfirmDialogRenderer />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
