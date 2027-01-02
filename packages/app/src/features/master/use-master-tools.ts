// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 总管工作台 · 工具包数据层（2027-01-02 Y1-Q4-01 补）。
 *
 * 对应 tool_pack 四个动作：list（工具包目录）、search（搜工具）、schema（看入参结构）、
 * call（调用工具）。全部走 `/api/master/tool-pack`，执行与角色门槛留在 ai-service 单一真相源。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { MasterRequest } from './master-chat-types'
import { resolveMasterT } from './master-i18n'

export type ToolPackOutcome<T> = { ok: true; value: T } | { ok: false; message: string }

export interface ToolPackSummary {
  name: string
  count: number
  tools: string[]
}

export interface ToolPackSearchItem {
  tool: string
  packs: string[]
  description: string
}

export interface ToolPackSchemaView {
  name: string
  description: string
  inputSchema: unknown
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function errorText(res: { message?: string }, fallbackKey: string): string {
  return res.message || resolveMasterT()(fallbackKey)
}

function mapSchema(raw: unknown): ToolPackSchemaView {
  const row = asRecord(raw)
  return {
    name: text(row.name),
    description: text(row.description),
    inputSchema: row.input_schema ?? row.inputSchema ?? {},
  }
}

export function useMasterToolPack(request?: MasterRequest) {
  const [packs, setPacks] = useState<ToolPackSummary[]>([])
  const [total, setTotal] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [searchItems, setSearchItems] = useState<ToolPackSearchItem[]>([])
  const [searchTotal, setSearchTotal] = useState<number | null>(null)
  const [searchTruncated, setSearchTruncated] = useState(false)
  const [schemaLoading, setSchemaLoading] = useState(false)
  const [schemaError, setSchemaError] = useState('')
  const [schemaTools, setSchemaTools] = useState<ToolPackSchemaView[]>([])
  const [schemaTool, setSchemaTool] = useState<ToolPackSchemaView | null>(null)
  const [schemaPack, setSchemaPack] = useState('')
  const [calling, setCalling] = useState(false)
  const [callError, setCallError] = useState('')
  const [callResult, setCallResult] = useState<unknown>(null)
  const refreshSeq = useRef(0)
  const searchSeq = useRef(0)
  const schemaSeq = useRef(0)
  const callSeq = useRef(0)

  const refresh = useCallback(async () => {
    if (!request) return
    const seq = ++refreshSeq.current
    setLoading(true)
    setError('')
    try {
      const res = await request<Record<string, unknown>>('/api/master/tool-pack', {
        method: 'POST',
        body: JSON.stringify({ action: 'list' }),
      })
      if (seq !== refreshSeq.current) return
      if (!res.success || !res.data) {
        setError(errorText(res, 'master.opsHub.common.loadFailed'))
        return
      }
      const data = asRecord(res.data)
      const packMap = asRecord(data.packs)
      const list: ToolPackSummary[] = Object.entries(packMap).map(([name, raw]) => {
        const row = asRecord(raw)
        return {
          name,
          count: typeof row.count === 'number' ? row.count : 0,
          tools: asArray(row.tools).filter((item): item is string => typeof item === 'string'),
        }
      })
      const all = asRecord(data.all)
      setPacks(list)
      setTotal(typeof all.count === 'number' ? all.count : null)
    } catch {
      if (seq === refreshSeq.current) setError(resolveMasterT()('master.opsHub.common.loadFailed'))
    } finally {
      if (seq === refreshSeq.current) setLoading(false)
    }
  }, [request])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const search = useCallback(
    async (query: string): Promise<void> => {
      if (!request) return
      const keyword = query.trim()
      if (!keyword) {
        setSearchError(resolveMasterT()('master.opsHub.tools.queryRequired'))
        return
      }
      const seq = ++searchSeq.current
      setSearching(true)
      setSearchError('')
      setSearchItems([])
      setSearchTotal(null)
      setSearchTruncated(false)
      try {
        const res = await request<Record<string, unknown>>('/api/master/tool-pack', {
          method: 'POST',
          body: JSON.stringify({ action: 'search', query: keyword }),
        })
        if (seq !== searchSeq.current) return
        if (!res.success || !res.data) {
          setSearchError(errorText(res, 'master.opsHub.tools.searchFailed'))
          return
        }
        const data = asRecord(res.data)
        setSearchItems(
          asArray(data.tools).map((raw) => {
            const row = asRecord(raw)
            return {
              tool: text(row.tool),
              packs: asArray(row.packs).filter((item): item is string => typeof item === 'string'),
              description: text(row.description),
            }
          }),
        )
        setSearchTotal(typeof data.total === 'number' ? data.total : null)
        setSearchTruncated(data.truncated === true)
      } catch {
        if (seq === searchSeq.current) {
          setSearchError(resolveMasterT()('master.opsHub.tools.searchFailed'))
        }
      } finally {
        if (seq === searchSeq.current) setSearching(false)
      }
    },
    [request],
  )

  const loadSchema = useCallback(
    async (input: { pack?: string; tool?: string }): Promise<void> => {
      if (!request) return
      const seq = ++schemaSeq.current
      setSchemaLoading(true)
      setSchemaError('')
      setSchemaTool(null)
      setSchemaTools([])
      setSchemaPack('')
      try {
        const res = await request<Record<string, unknown>>('/api/master/tool-pack', {
          method: 'POST',
          body: JSON.stringify({ action: 'schema', ...input }),
        })
        if (seq !== schemaSeq.current) return
        if (!res.success || !res.data) {
          setSchemaError(errorText(res, 'master.opsHub.tools.schemaFailed'))
          return
        }
        const data = asRecord(res.data)
        if (data.tool) {
          setSchemaTool(mapSchema(data.tool))
          setSchemaTools([])
          setSchemaPack('')
        } else {
          setSchemaTools(asArray(data.tools).map(mapSchema))
          setSchemaTool(null)
          setSchemaPack(text(data.pack))
        }
      } catch {
        if (seq === schemaSeq.current) {
          setSchemaError(resolveMasterT()('master.opsHub.tools.schemaFailed'))
        }
      } finally {
        if (seq === schemaSeq.current) setSchemaLoading(false)
      }
    },
    [request],
  )

  const runCall = useCallback(
    async (tool: string, args: Record<string, unknown>): Promise<ToolPackOutcome<unknown>> => {
      if (!request) {
        return { ok: false, message: resolveMasterT()('master.opsHub.common.loadFailed') }
      }
      const name = tool.trim()
      if (!name) {
        return { ok: false, message: resolveMasterT()('master.opsHub.tools.toolRequired') }
      }
      const seq = ++callSeq.current
      setCalling(true)
      setCallError('')
      setCallResult(null)
      try {
        const res = await request<unknown>('/api/master/tool-pack', {
          method: 'POST',
          body: JSON.stringify({ action: 'call', tool: name, arguments: args }),
        })
        if (seq !== callSeq.current) {
          return { ok: false, message: resolveMasterT()('master.opsHub.tools.callFailed') }
        }
        if (!res.success || res.data === undefined) {
          const message = errorText(res, 'master.opsHub.tools.callFailed')
          setCallError(message)
          return { ok: false, message }
        }
        setCallResult(res.data)
        return { ok: true, value: res.data }
      } catch {
        const message = resolveMasterT()('master.opsHub.tools.callFailed')
        if (seq === callSeq.current) setCallError(message)
        return { ok: false, message }
      } finally {
        if (seq === callSeq.current) setCalling(false)
      }
    },
    [request],
  )

  return {
    packs,
    total,
    loading,
    error,
    refresh,
    searching,
    searchError,
    searchItems,
    searchTotal,
    searchTruncated,
    search,
    schemaLoading,
    schemaError,
    schemaTools,
    schemaTool,
    schemaPack,
    loadSchema,
    calling,
    callError,
    callResult,
    runCall,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
