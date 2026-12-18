// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的智能体」弹层群（2026-12-10 O76 第七刀）：
 * 两个编辑器与对话抽屉留在本文件，三个删除确认框见 created-agents-delete-dialogs。
 */
'use client'

import { MasterAgentChatDrawer } from './MasterAgentChatDrawer'
import { MasterAgentEditor } from './MasterAgentEditor'
import { CreatedAgentsDeleteDialogs } from './created-agents-delete-dialogs'
import { MasterRoleEditDialog } from './master-role-edit-dialog'
import type { CreatedAgentsCtx } from './created-agents-data'

export function CreatedAgentsDialogs({ ctx }: { ctx: CreatedAgentsCtx }) {
  return (
    <>
      {ctx.viewingId && (
        <MasterAgentEditor
          definitionId={ctx.viewingId}
          knownTools={ctx.knownToolOptions}
          knownSkills={[]}
          readOnly
          onClose={() => ctx.setViewingId('')}
          onSaved={() => {}}
        />
      )}

      {ctx.editingId && (
        <MasterAgentEditor
          definitionId={ctx.editingId}
          knownTools={ctx.knownToolOptions}
          knownSkills={[]}
          onClose={() => ctx.setEditingId('')}
          onSaved={(text) => {
            ctx.setNotice(text)
            ctx.setEditingId('')
            void ctx.load(true)
          }}
        />
      )}

      {ctx.workspaceEditingId && (
        <MasterAgentEditor
          definitionId={ctx.workspaceEditingId}
          knownTools={ctx.knownToolOptions}
          knownSkills={[]}
          onClose={() => ctx.setWorkspaceEditingId('')}
          onSaved={(text) => {
            ctx.setNotice(text)
            ctx.setWorkspaceEditingId('')
            void ctx.load(true)
          }}
        />
      )}

      {ctx.chatTarget && (
        <MasterAgentChatDrawer
          agent={{
            id: ctx.chatTarget.id,
            name: ctx.chatTarget.name,
            displayName: ctx.chatTarget.displayName,
            description: ctx.chatTarget.description,
            role: ctx.chatTarget.role,
          }}
          onClose={() => ctx.setChatTarget(null)}
        />
      )}

      {ctx.roleEditTarget && (
        <MasterRoleEditDialog
          target={ctx.roleEditTarget}
          onClose={() => ctx.setRoleEditTarget(null)}
          onSaved={(text) => {
            ctx.setNotice(text)
            ctx.setRoleEditTarget(null)
            void ctx.loadUnified(true)
          }}
        />
      )}

      <CreatedAgentsDeleteDialogs ctx={ctx} />
    </>
  )
}
