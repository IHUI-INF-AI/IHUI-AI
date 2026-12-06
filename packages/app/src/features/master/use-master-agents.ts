// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 「AI 总管」智能体清单 —— RN 端与小程序端共用的一份数据层(2026-12-06 立)。
 *
 * Web 端的总管面板能看/删全部智能体,移动端此前只有聊天 —— 两端能力不对等。
 * 本 hook 把"取统一清单、删工作台智能体"这两件事收在共享层,屏只负责画,
 * 让 RN 与小程序直渲同一份,不各抄一遍请求逻辑。
 *
 * 口径:
 * - 清单走 /api/agent-registry/unified,含 source/actions/dispatchable,
 *   与 Web 面板同一个后端投影;
 * - 删除只对工作台条目开放(actions 含 'delete'),角色/定义走各自的删除链,
 *   不在这里冒充;
 * - 删除后本地幂等移除,不整表重拉 —— 少一次闪烁。
 */

import { useCallback, useState } from 'react'
import type { MasterRequest } from './use-master-chat'
import type { MasterAgentSummary } from './MasterScreen'

interface UnifiedResponse {
  items?: Array<{
    id?: string
    source?: string
    sourceLabel?: string
    name?: string
    displayName?: string
    description?: string
    status?: string
    updatedAt?: string
    dispatchable?: boolean | null
    definitionName?: string | null
    actions?: string[]
  }>
}

export interface UseMasterAgentsOptions {
  request: MasterRequest
}

export interface UseMasterAgentsResult {
  items: MasterAgentSummary[]
  loading: boolean
  errorText: string
  /** 正在删的那条 id(按钮转圈/禁用),null 表示空闲 */
  deletingId: string | null
  refresh: () => Promise<void>
  remove: (agentId: string) => Promise<boolean>
}

/** 把后端可能缺字段的行折成屏能直接渲染的形状,缺省值只在这一处定。 */
function normalize(raw: NonNullable<UnifiedResponse['items']>[number]): MasterAgentSummary {
  return {
    id: String(raw.id ?? ''),
    source: String(raw.source ?? 'workspace'),
    sourceLabel: String(raw.sourceLabel ?? '智能体'),
    name: String(raw.displayName ?? raw.name ?? '未命名智能体'),
    description: String(raw.description ?? ''),
    status: String(raw.status ?? 'active'),
    dispatchable: raw.dispatchable ?? null,
    definitionName: raw.definitionName ?? null,
    actions: Array.isArray(raw.actions) ? raw.actions : [],
  }
}

export function useMasterAgents(options: UseMasterAgentsOptions): UseMasterAgentsResult {
  const { request } = options
  const [items, setItems] = useState<MasterAgentSummary[]>([])
  const [loading, setLoading] = useState(false)
  const [errorText, setErrorText] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setErrorText('')
    try {
      const res = await request<UnifiedResponse>('/api/agent-registry/unified', {
        method: 'GET',
      })
      if (!res.success || !res.data) {
        setErrorText(res.message || '智能体清单没取回来,稍后再试。')
        return
      }
      const list = Array.isArray(res.data.items) ? res.data.items : []
      setItems(list.map((row) => normalize(row)))
    } catch {
      setErrorText('网络不通,智能体清单没取回来。')
    } finally {
      setLoading(false)
    }
  }, [request])

  /**
   * 删除工作台智能体。后端会一并停用它的调度定义(防"删了还能派活"),
   * 这里成功后只做本地移除 —— 不重拉清单,避免抽屉闪一下。
   */
  const remove = useCallback(
    async (agentId: string): Promise<boolean> => {
      setDeletingId(agentId)
      setErrorText('')
      try {
        const res = await request(`/api/agents/${encodeURIComponent(agentId)}`, {
          method: 'DELETE',
        })
        if (!res.success) {
          setErrorText(res.message || '删除没成功,稍后再试。')
          return false
        }
        setItems((prev) => prev.filter((row) => row.id !== agentId))
        return true
      } catch {
        setErrorText('网络不通,删除没成功。')
        return false
      } finally {
        setDeletingId(null)
      }
    },
    [request],
  )

  return { items, loading, errorText, deletingId, refresh, remove }
}
