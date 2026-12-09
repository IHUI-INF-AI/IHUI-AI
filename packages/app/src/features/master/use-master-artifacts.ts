// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * AI 总管 ·「会话产物」取数（2026-12-09 立）。
 *
 * 为什么不把 fetch 写进屏里：三端取数口径不同（Web 走 `/api/master/artifacts`，
 * RN 走 `${WEB_BASE_URL}/api/...`，小程序走 `${BASE_URL}/...`），但**状态机完全一样**。
 * 这里只收「加载函数」一种依赖，屏不碰任何平台件，宿主只写 5 行。
 *
 * 与 Web `MasterConversationArtifactsPanel` 的差异：那边直接吃 Node 层的 snake_case
 * 字段；移动端在共享层收敛成 camelCase 视图契约，屏内不再逐字段判空。
 */

/** 后端 `/api/master/artifacts` 的原始行（字段形状以 Node 路由为准）。 */
export interface RawMasterArtifactRow {
  id: string
  kind?: string | null
  name: string
  version?: number | null
  created_at?: string | null
  updated_at?: string | null
  status?: string | null
  agent_name?: string | null
  run_id?: string | null
  parent_run_id?: string | null
  session_id?: string | null
}

export interface MasterArtifactApiPayload {
  items?: RawMasterArtifactRow[]
  total?: number
  run_count?: number
  runCount?: number
}

/** 屏内视图契约：字段全部可选归一，缺字段不给 `undefined` 弄崩布局。 */
export interface MasterArtifactView {
  id: string
  kind: string
  name: string
  version: number
  createdAt: string
  updatedAt: string
  status: 'draft' | 'published' | 'other'
  agentName: string
  /** 由哪个子运行产出；空 = 总管直出。 */
  runId: string | null
}

export function toMasterArtifactView(row: RawMasterArtifactRow): MasterArtifactView {
  const status = row.status === 'published' || row.status === 'draft' ? row.status : 'other'
  return {
    id: row.id,
    kind: (row.kind || 'file').toLowerCase(),
    name: row.name || row.id,
    version: typeof row.version === 'number' ? row.version : 0,
    createdAt: row.created_at ?? '',
    updatedAt: row.updated_at ?? row.created_at ?? '',
    status,
    agentName: row.agent_name || '',
    runId: row.run_id || null,
  }
}

export interface UseMasterArtifactsOptions {
  /** 按会话 id 拉一页产物；宿主负责拼自己端的 api 基址。 */
  load: (sessionId: string) => Promise<MasterArtifactApiPayload>
}

export interface UseMasterArtifactsResult {
  sessionId: string | null
  items: MasterArtifactView[]
  runCount: number
  loading: boolean
  error: string | null
  /** 切会话或首次进入时调用；传 null 只清空，不发请求。 */
  sync: (sessionId: string | null) => Promise<void>
  /** 刷新当前会话；没有会话时是空操作。 */
  refresh: () => Promise<void>
}

export function useMasterArtifacts({
  load,
}: UseMasterArtifactsOptions): UseMasterArtifactsResult {
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [items, setItems] = useState<MasterArtifactView[]>([])
  const [runCount, setRunCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /**
   * 宿主多半传内联函数（依赖本端 i18n / api 基址），每次 render 都是新引用。
   * 直接进 useCallback 依赖会让 sync 也每次变化，宿主 effect 跟着无限重跑；
   * 用 ref 收住「最新实现」，对外回调保持稳定。
   */
  const loadRef = useRef(load)
  loadRef.current = load

  const aliveRef = useRef(true)
  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  /** 同一会话的并发请求只认最后一次，避免切会话时旧响应覆盖新会话。 */
  const requestSeq = useRef(0)

  const sync = useCallback(async (nextSessionId: string | null) => {
    setSessionId(nextSessionId)
    if (!nextSessionId) {
      requestSeq.current += 1
      setItems([])
      setRunCount(0)
      setError(null)
      setLoading(false)
      return
    }
    const seq = (requestSeq.current += 1)
    setLoading(true)
    setError(null)
    try {
      const payload = await loadRef.current(nextSessionId)
      if (!aliveRef.current || seq !== requestSeq.current) return
      setItems((payload.items ?? []).map(toMasterArtifactView))
      setRunCount(payload.run_count ?? payload.runCount ?? 0)
    } catch {
      if (!aliveRef.current || seq !== requestSeq.current) return
      setItems([])
      setRunCount(0)
      setError('load-failed')
    } finally {
      if (aliveRef.current && seq === requestSeq.current) setLoading(false)
    }
  }, [])

  const refresh = useCallback(async () => {
    if (!sessionId) return
    await sync(sessionId)
  }, [sessionId, sync])

  return { sessionId, items, runCount, loading, error, sync, refresh }
}
