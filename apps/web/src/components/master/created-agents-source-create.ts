// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback } from 'react'
import type { Dispatch, SetStateAction } from 'react'

import { masterAgentSlug } from './master-utils'
import { describeMasterError } from './master-error-text'
import { masterApi as api } from './master-api'
import type { AgentCreateDraft } from './MasterAgentCreateForm'
import type { AgentChatTarget } from './MasterAgentChatDrawer'
import { buildCreateAgentPayload } from './created-agents-source-model'

export function useCreatedAgentsSourceCreate({
  creating,
  setCreating,
  setCreateError,
  setNotice,
  setJustCreated,
  setCreateOpen,
  load,
  loadUnified,
  createFailedText,
}: {
  creating: boolean
  setCreating: Dispatch<SetStateAction<boolean>>
  setCreateError: Dispatch<SetStateAction<string>>
  setNotice: Dispatch<SetStateAction<string>>
  setJustCreated: Dispatch<SetStateAction<AgentChatTarget | null>>
  setCreateOpen: Dispatch<SetStateAction<boolean>>
  load: (silent?: boolean) => Promise<void>
  loadUnified: (silent?: boolean) => Promise<void>
  createFailedText: string
}) {
  /**
   * 新建提交（2026-12-06）：字段与编辑抽屉同一套，机器名由 masterAgentSlug 统一生成。
   * 建完立刻刷新列表与统一视图 —— 用户要的是「建完马上能被总管派活」，不是等他手动刷新。
   */
  return useCallback(
    async (draft: AgentCreateDraft) => {
      if (creating) return
      setCreating(true)
      setCreateError('')
      setNotice('')
      try {
        const displayName = draft.displayName.trim()
        const slug = masterAgentSlug(displayName)
        const created = await api<AgentChatTarget>('/api/agent-registry/definitions', {
          method: 'POST',
          body: JSON.stringify(buildCreateAgentPayload(draft, slug)),
        })
        // O71 建完即派活：接口回的就是新定义，记下它给成功条直达派活用；
        // 个别字段缺省就回落草稿值，保证抽屉拿得到 id 与名字。
        setJustCreated({
          id: created.id,
          name: created.name?.trim() || slug,
          displayName: created.displayName?.trim() || displayName,
          description: created.description ?? (draft.description.trim() || undefined),
          role: created.role ?? (draft.role || 'custom'),
        })
        setCreateOpen(false)
        await load(true)
        await loadUnified(true)
      } catch (err) {
        setCreateError(describeMasterError(err, createFailedText))
      } finally {
        setCreating(false)
      }
    },
    [createFailedText, creating, load, loadUnified],
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
