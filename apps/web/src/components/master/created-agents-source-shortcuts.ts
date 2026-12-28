// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useEffect } from 'react'
import type { Dispatch, SetStateAction } from 'react'

import { masterApi as api } from './master-api'
import type { AgentChatTarget } from './MasterAgentChatDrawer'
import type { AgentDefinitionView } from './created-agents-card-meta'

/** 直达单聊/编辑的四个入口：事件、?edit=、?talk= 与对话流里的智能体名。 */
export function useCreatedAgentsSourceShortcuts({
  setViewingId,
  setChatTarget,
}: {
  setViewingId: Dispatch<SetStateAction<string>>
  setChatTarget: Dispatch<SetStateAction<AgentChatTarget | null>>
}) {
  /**
   * 2026-12-12：对话里的「打开完整配置」不换页，直接把本面板的只读抽屉叫起来。
   * 事件只带定义 id，面板自己按 id 取详情；对话与智能体库因此不需要互相 import。
   */
  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string }>).detail
      const id = detail?.id?.trim()
      if (id) setViewingId(id)
    }
    window.addEventListener('master:open-definition', onOpen)
    return () => window.removeEventListener('master:open-definition', onOpen)
  }, [])

  // 直达链接：/master?edit=<定义 id> 进页就打开只读配置抽屉。
  useEffect(() => {
    if (typeof window === 'undefined') return
    const id = new URLSearchParams(window.location.search).get('edit')?.trim()
    if (id) setViewingId(id)
  }, [])

  // 直达单聊（2026-12-17）：命令面板 Ctrl+K 搜到某只智能体后落 /master?talk=<定义 id>，
  // 进页把这只智能体的单聊抽屉直接叫起来（与列表里点「对话」同一个 chatTarget）。
  // 只认 /definitions/:id，不依赖列表是否已加载；地址上的 talk 用完即摘，
  // 刷新/关掉抽屉之后不会又弹回来。
  useEffect(() => {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    const id = url.searchParams.get('talk')?.trim()
    if (!id) return
    url.searchParams.delete('talk')
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
    let alive = true
    void api<AgentDefinitionView>(`/api/agent-registry/definitions/${encodeURIComponent(id)}`)
      .then((detail) => {
        if (!alive || !detail?.id) return
        setChatTarget({
          id: detail.id,
          name: detail.name,
          displayName: detail.displayName,
          description: detail.description,
          role: detail.role,
        })
      })
      .catch(() => {
        // 读不到这只的详情就不硬开空抽屉；用户仍可在智能体库里找到它。
      })
    return () => {
      alive = false
    }
  }, [])

  // 2026-12-18：对话流里的智能体名（「相关智能体」名字按钮）就地叫起单聊抽屉，
  // 与 `?talk=` 走同一个详情接口与同一个 chatTarget；不刷新整页。
  useEffect(() => {
    if (typeof window === 'undefined') return
    const onTalk = (event: Event) => {
      const id = (event as CustomEvent<{ id?: string }>).detail?.id?.trim()
      if (!id) return
      void api<AgentDefinitionView>(`/api/agent-registry/definitions/${encodeURIComponent(id)}`)
        .then((detail) => {
          if (!detail?.id) return
          setChatTarget({
            id: detail.id,
            name: detail.name,
            displayName: detail.displayName,
            description: detail.description,
            role: detail.role,
          })
        })
        .catch(() => {
          // 读不到详情时保持原状，不弹空抽屉。
        })
    }
    window.addEventListener('master:talk-definition', onTalk)
    return () => window.removeEventListener('master:talk-definition', onTalk)
  }, [])
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
