// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的智能体」弹层群（2026-12-10 O76 第七刀）：
 * 两个编辑器与对话抽屉留在本文件，三个删除确认框见 created-agents-delete-dialogs。
 */
'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useState } from 'react'
import dynamic from 'next/dynamic'
import { Copy, History, PauseCircle, Pencil, PlayCircle, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { Eye } from '@/components/icons/lucide-safe'
import { toast } from '@/components/common/Toaster'
import { isMasterAgent } from './created-agents-unified-label'
import type { AgentChatManageItem } from './agent-chat-manage-menu'
import type { CreatedAgentsCtx } from './created-agents-data'
import type { UnifiedAgentItem } from './master-types'

/** 这些弹层只在用户点开查看/编辑/单聊/删除时渲染:异步分包,避免单聊流 Markdown 栈等进入总管首屏入口。 */
const MasterAgentBriefDrawer = dynamic(
  () => import('./MasterAgentBriefDrawer').then((m) => m.MasterAgentBriefDrawer),
  { loading: () => null },
)
const MasterAgentChatDrawer = dynamic(
  () => import('./MasterAgentChatDrawer').then((m) => m.MasterAgentChatDrawer),
  { loading: () => null },
)
const MasterAgentEditor = dynamic(
  () => import('./MasterAgentEditor').then((m) => m.MasterAgentEditor),
  { loading: () => null },
)
const CreatedAgentsDeleteDialogs = dynamic(
  () => import('./created-agents-delete-dialogs').then((m) => m.CreatedAgentsDeleteDialogs),
  { loading: () => null },
)
const MasterRoleEditDialog = dynamic(
  () => import('./master-role-edit-dialog').then((m) => m.MasterRoleEditDialog),
  { loading: () => null },
)

export function CreatedAgentsDialogs({ ctx }: { ctx: CreatedAgentsCtx }) {
  const t = useTranslations('createdAgentsOps')
  // 2026-12-18：单聊抽屉头部「管理」——看履历要先把单聊关掉再开履历抽屉，避免三层面板叠罗汉。
  const [chatBriefItem, setChatBriefItem] = useState<UnifiedAgentItem | null>(null)
  const chatTarget = ctx.chatTarget
  const chatManageItems: AgentChatManageItem[] = []
  if (chatTarget) {
    const def = ctx.defById.get(chatTarget.id)
    const unifiedItems = ctx.unified?.items ?? []
    const unifiedItem =
      unifiedItems.find((item) => item.source === 'registry' && item.id === chatTarget.id) ??
      unifiedItems.find((item) => item.definitionId === chatTarget.id) ??
      null
    const isMaster = isMasterAgent({ name: def?.name ?? chatTarget.name ?? '' })
    if (unifiedItem) {
      chatManageItems.push({
        key: 'brief',
        label: t('manageBrief'),
        testId: 'agent-chat-manage-brief',
        icon: History,
        onSelect: () => {
          ctx.setChatTarget(null)
          setChatBriefItem(unifiedItem)
        },
      })
    }
    if (def) {
      chatManageItems.push({
        key: 'config',
        label: def.isBuiltin ? t('manageConfigView') : t('manageConfigEdit'),
        testId: 'agent-chat-manage-config',
        icon: def.isBuiltin ? Eye : Pencil,
        onSelect: () => {
          ctx.setChatTarget(null)
          if (def.isBuiltin) ctx.setViewingId(def.id)
          else ctx.setEditingId(def.id)
        },
      })
      chatManageItems.push({
        key: 'copy',
        label: t('manageCopy'),
        testId: 'agent-chat-manage-copy',
        icon: Copy,
        onSelect: () => {
          // 复制不打断当前单聊；结果用全局提示当场回执（后方面板里的提示条被抽屉挡着）。
          void ctx.copyDefinition(def).then((result) => {
            if (result.ok) toast.success(result.message)
            else toast.error(t('copyFailed'), { description: toUserFriendlyMessage(result) })
          })
        },
      })
    }
    if (def && !isMaster) {
      const active = def.status === 'active'
      chatManageItems.push({
        key: 'toggle',
        label: active ? t('manageDisable') : t('manageEnable'),
        testId: 'agent-chat-manage-toggle',
        icon: active ? PauseCircle : PlayCircle,
        onSelect: () => {
          // 抽屉盖着工作区，结果必须当场回执，不然点了没反应似的。
          void ctx.toggleDefinition(def).then((result) => {
            if (result.ok) toast.success(result.message)
            else toast.error(t('toggleFailed'), { description: toUserFriendlyMessage(result) })
          })
        },
      })
    }
    if (def && !def.isBuiltin) {
      chatManageItems.push({
        key: 'delete',
        label: t('manageDelete'),
        testId: 'agent-chat-manage-delete',
        icon: Trash2,
        tone: 'danger',
        onSelect: () => {
          ctx.setChatTarget(null)
          ctx.openDelete(def)
        },
      })
    }
  }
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
          manageItems={chatManageItems}
        />
      )}

      {chatBriefItem && (
        <MasterAgentBriefDrawer
          item={chatBriefItem}
          ctx={ctx}
          onClose={() => setChatBriefItem(null)}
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
