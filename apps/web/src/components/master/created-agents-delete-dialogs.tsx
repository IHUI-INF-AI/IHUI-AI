// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的智能体」三个删除确认框（2026-12-10 O76 第十刀）：
 * 注册表删除、子智能体角色删除、工作台智能体删除，从 dialogs 原样搬出，文案与判定不变。
 */
'use client'

import { useRef } from 'react'
import { Loader2, Trash2 } from 'lucide-react'

import { MasterButton } from './master-button'
import { MasterInlineNotice } from './master-inline-notice'
import { useMasterOverlayTrap } from './use-master-overlay-trap'
import type { CreatedAgentsCtx } from './created-agents-data'

export function CreatedAgentsDeleteDialogs({ ctx }: { ctx: CreatedAgentsCtx }) {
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
          <button
            type="button"
            aria-label="关闭删除确认"
            className="absolute inset-0 bg-black/35"
            onClick={() => {
              if (!ctx.deleteBusy) ctx.setDeleteTarget(null)
            }}
          />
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
                  删除「{ctx.deleteTarget.displayName?.trim() || '未命名智能体'}」？
                </h3>
                <p className="mt-1 text-size-label leading-5 text-master-ink-muted">
                  删除后 30 天内可恢复；正在跑的任务、未收口的审批可能阻断删除。
                </p>
              </div>
            </div>

            <p className="mt-4 rounded-md bg-master-canvas px-3 py-2.5 text-size-label leading-5 text-master-ink-muted">
              你只需要确认一次。删除前系统会自动检查这个智能体是否还被任务、会话或审批占用。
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
                取消
              </MasterButton>
              <MasterButton tone="dangerSolid" size="label" type="submit" disabled={ctx.deleteBusy}>
                {ctx.deleteBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {ctx.deleteBusy ? '正在删除…' : '确认删除'}
              </MasterButton>
            </div>
          </form>
        </div>
      )}
      {ctx.roleDeleteTarget && (
        <div className="fixed inset-0 z-modal flex items-center justify-center px-4">
          <button
            type="button"
            aria-label="关闭角色删除确认"
            className="absolute inset-0 bg-black/35"
            onClick={() => {
              if (!ctx.roleDeleteBusy) ctx.setRoleDeleteTarget(null)
            }}
          />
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
                  删除角色「{ctx.roleDeleteTarget.displayName}」？
                </h3>
                <p className="mt-1 text-size-label leading-5 text-master-ink-muted">
                  子智能体角色没有回收站，删掉不能恢复；需要时只能重新创建。正在用这个角色的派单可能中断。
                </p>
              </div>
            </div>

            <p className="mt-4 rounded-md bg-master-canvas px-3 py-2.5 text-size-label leading-5 text-master-ink-muted">
              只删除这一个角色，不影响其他智能体；已经跑过的任务记录和产物都保留。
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
                取消
              </MasterButton>
              <MasterButton
                tone="dangerSolid"
                size="label"
                type="button"
                onClick={() => void ctx.confirmRoleDelete()}
                disabled={ctx.roleDeleteBusy}
              >
                {ctx.roleDeleteBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {ctx.roleDeleteBusy ? '正在删除…' : '确认删除角色'}
              </MasterButton>
            </div>
          </div>
        </div>
      )}
      {ctx.workspaceDeleteTarget && (
        <div className="fixed inset-0 z-modal flex items-center justify-center px-4">
          <button
            type="button"
            aria-label="关闭工作台智能体删除确认"
            className="absolute inset-0 bg-black/35"
            onClick={() => {
              if (!ctx.workspaceDeleteBusy) ctx.setWorkspaceDeleteTarget(null)
            }}
          />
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
                  删除智能体「{ctx.workspaceDeleteTarget.displayName}」？
                </h3>
                <p className="mt-1 text-size-label leading-5 text-master-ink-muted">
                  这是物理删除，删掉不能恢复。分类归档和任务记录会一并清理；已接进总管的调度定义会一并停用，总管不会再找到它派活。
                </p>
              </div>
            </div>

            <p className="mt-4 rounded-md bg-master-canvas px-3 py-2.5 text-size-label leading-5 text-master-ink-muted">
              只删除这一个智能体，其他智能体和定义不受影响。如果它有结算记录，服务端会直接拒绝，不会部分删除。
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
                取消
              </MasterButton>
              <MasterButton
                tone="dangerSolid"
                size="label"
                type="button"
                onClick={() => void ctx.confirmWorkspaceDelete()}
                disabled={ctx.workspaceDeleteBusy}
              >
                {ctx.workspaceDeleteBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {ctx.workspaceDeleteBusy ? '正在删除…' : '确认删除智能体'}
              </MasterButton>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
