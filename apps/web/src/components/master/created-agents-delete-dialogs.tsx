// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的智能体」三个删除确认框（2026-12-10 O76 第十刀）：
 * 注册表删除、子智能体角色删除、工作台智能体删除，从 dialogs 原样搬出，文案与判定不变。
 */
'use client'

import { useRef } from 'react'
import { useTranslations } from 'next-intl'
import { Trash2 } from 'lucide-react'
import { TapTarget, Loading } from '@ihui/ui-react'

import { MasterButton } from './master-button'
import { MasterInlineNotice } from './master-inline-notice'
import { useMasterOverlayTrap } from './use-master-overlay-trap'
import type { CreatedAgentsCtx } from './created-agents-data'

export function CreatedAgentsDeleteDialogs({ ctx }: { ctx: CreatedAgentsCtx }) {
  const t = useTranslations('createdAgentsOps')
  // 三个删除确认框都按模态浮层管：Tab 圈在框内、Esc 只退这一层、关闭后焦点归还原按钮；删除中不打断。
  const deletePanelRef = useRef<HTMLFormElement>(null)
  const roleDeletePanelRef = useRef<HTMLDivElement>(null)
  const workspaceDeletePanelRef = useRef<HTMLDivElement>(null)
  useMasterOverlayTrap(
    'created-agents-delete:agent',
    deletePanelRef,
    () => {
      if (!ctx.deleteBusy) ctx.setDeleteTarget(null)
    },
    undefined,
    Boolean(ctx.deleteTarget),
  )
  useMasterOverlayTrap(
    'created-agents-delete:role',
    roleDeletePanelRef,
    () => {
      if (!ctx.roleDeleteBusy) ctx.setRoleDeleteTarget(null)
    },
    undefined,
    Boolean(ctx.roleDeleteTarget),
  )
  useMasterOverlayTrap(
    'created-agents-delete:workspace',
    workspaceDeletePanelRef,
    () => {
      if (!ctx.workspaceDeleteBusy) ctx.setWorkspaceDeleteTarget(null)
    },
    undefined,
    Boolean(ctx.workspaceDeleteTarget),
  )
  return (
    <>
      {ctx.deleteTarget && (
        <div className="fixed inset-0 z-modal flex items-center justify-center px-4">
          <TapTarget asChild><button
            
            
            type="button"
            aria-label={t('closeDelete')}
            className="absolute inset-0 rounded-none bg-black/35"
            onClick={() => {
              if (!ctx.deleteBusy) ctx.setDeleteTarget(null)
            }}
          /></TapTarget>
          <form
            ref={deletePanelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-agent-title"
            onSubmit={ctx.confirmDelete}
            className="relative w-full max-w-[440px] rounded-xl border border-line-divider bg-master-surface p-5 shadow-elevation-xl"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-master-red-soft">
                <Trash2 className="h-4 w-4 text-master-red" />
              </span>
              <div className="min-w-0">
                <h3
                  id="delete-agent-title"
                  className="text-size-title font-semibold text-master-ink"
                >
                  {t('deleteTitle', {
                    name: ctx.deleteTarget.displayName?.trim() || t('untitled'),
                  })}
                </h3>
                <p className="mt-1 text-size-label leading-5 text-master-ink-muted">
                  {t('deleteBody')}
                </p>
              </div>
            </div>

            <p className="mt-4 rounded-md bg-master-canvas px-3 py-2.5 text-size-label leading-5 text-master-ink-muted">
              {t('deleteHint')}
            </p>

            {ctx.deleteError && (
              <MasterInlineNotice tone="error" className="mt-2">
                {ctx.deleteError}
              </MasterInlineNotice>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <MasterButton
                size="label"
                onClick={() => ctx.setDeleteTarget(null)}
                disabled={ctx.deleteBusy}
                className="disabled:opacity-50"
              >
                {t('cancel')}
              </MasterButton>
              <MasterButton tone="dangerSolid" size="label" type="submit" disabled={ctx.deleteBusy}>
                {ctx.deleteBusy && <Loading iconOnly size="md" className="h-3.5 w-3.5" />}
                {ctx.deleteBusy ? t('deleting') : t('confirmDelete')}
              </MasterButton>
            </div>
          </form>
        </div>
      )}
      {ctx.roleDeleteTarget && (
        <div className="fixed inset-0 z-modal flex items-center justify-center px-4">
          <TapTarget asChild><button
            
            
            type="button"
            aria-label={t('closeRoleDelete')}
            className="absolute inset-0 rounded-none bg-black/35"
            onClick={() => {
              if (!ctx.roleDeleteBusy) ctx.setRoleDeleteTarget(null)
            }}
          /></TapTarget>
          <div
            ref={roleDeletePanelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-role-title"
            className="relative w-full max-w-[440px] rounded-xl border border-line-divider bg-master-surface p-5 shadow-elevation-xl"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-master-red-soft">
                <Trash2 className="h-4 w-4 text-master-red" />
              </span>
              <div className="min-w-0">
                <h3
                  id="delete-role-title"
                  className="text-size-title font-semibold text-master-ink"
                >
                  {t('roleDeleteTitle', { name: ctx.roleDeleteTarget.displayName })}
                </h3>
                <p className="mt-1 text-size-label leading-5 text-master-ink-muted">
                  {t('roleDeleteBody')}
                </p>
              </div>
            </div>

            <p className="mt-4 rounded-md bg-master-canvas px-3 py-2.5 text-size-label leading-5 text-master-ink-muted">
              {t('roleDeleteHint')}
            </p>

            {ctx.roleDeleteError && (
              <MasterInlineNotice tone="error" className="mt-2">
                {ctx.roleDeleteError}
              </MasterInlineNotice>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <MasterButton
                size="label"
                onClick={() => ctx.setRoleDeleteTarget(null)}
                disabled={ctx.roleDeleteBusy}
                className="disabled:opacity-50"
              >
                {t('cancel')}
              </MasterButton>
              <MasterButton
                tone="dangerSolid"
                size="label"
                type="button"
                onClick={() => void ctx.confirmRoleDelete()}
                disabled={ctx.roleDeleteBusy}
              >
                {ctx.roleDeleteBusy && <Loading iconOnly size="md" className="h-3.5 w-3.5" />}
                {ctx.roleDeleteBusy ? t('deleting') : t('confirmRoleDelete')}
              </MasterButton>
            </div>
          </div>
        </div>
      )}
      {ctx.workspaceDeleteTarget && (
        <div className="fixed inset-0 z-modal flex items-center justify-center px-4">
          <TapTarget asChild><button
            
            
            type="button"
            aria-label={t('closeWorkspaceDelete')}
            className="absolute inset-0 rounded-none bg-black/35"
            onClick={() => {
              if (!ctx.workspaceDeleteBusy) ctx.setWorkspaceDeleteTarget(null)
            }}
          /></TapTarget>
          <div
            ref={workspaceDeletePanelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-workspace-title"
            className="relative w-full max-w-[440px] rounded-xl border border-line-divider bg-master-surface p-5 shadow-elevation-xl"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-master-red-soft">
                <Trash2 className="h-4 w-4 text-master-red" />
              </span>
              <div className="min-w-0">
                <h3
                  id="delete-workspace-title"
                  className="text-size-title font-semibold text-master-ink"
                >
                  {t('workspaceDeleteTitle', { name: ctx.workspaceDeleteTarget.displayName })}
                </h3>
                <p className="mt-1 text-size-label leading-5 text-master-ink-muted">
                  {t('workspaceDeleteBody')}
                </p>
              </div>
            </div>

            <p className="mt-4 rounded-md bg-master-canvas px-3 py-2.5 text-size-label leading-5 text-master-ink-muted">
              {t('workspaceDeleteHint')}
            </p>

            {ctx.workspaceDeleteError && (
              <MasterInlineNotice tone="error" className="mt-2">
                {ctx.workspaceDeleteError}
              </MasterInlineNotice>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <MasterButton
                size="label"
                onClick={() => ctx.setWorkspaceDeleteTarget(null)}
                disabled={ctx.workspaceDeleteBusy}
                className="disabled:opacity-50"
              >
                {t('cancel')}
              </MasterButton>
              <MasterButton
                tone="dangerSolid"
                size="label"
                type="button"
                onClick={() => void ctx.confirmWorkspaceDelete()}
                disabled={ctx.workspaceDeleteBusy}
              >
                {ctx.workspaceDeleteBusy && <Loading iconOnly size="md" className="h-3.5 w-3.5" />}
                {ctx.workspaceDeleteBusy ? t('deleting') : t('confirmWorkspaceDelete')}
              </MasterButton>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
