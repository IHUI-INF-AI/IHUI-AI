// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」记忆的取数层（2026-12-11）。
 *
 * 单一数据源：`GET /api/memory/layers`（2027-01-02 收口，与 Web MasterMemoryPanel 同源）。
 * 旧版 `/api/memory` 不再混读：总管只往引擎四层写，混读会把过期或空旧库混进同一张列表。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { MasterRequest } from './master-chat-types'
import type { MasterMemoryGroup, MasterMemoryLayer } from './master-screen-types'
import type { TFunction } from '../../types'
import { resolveMasterT, useMasterT } from './master-i18n'

type LayerItemRow = { id?: string; text?: string; noise?: boolean }
type LayerPayload = {
  layers?: Array<{
    key?: string
    label?: string
    hint?: string
    total?: number
    items?: LayerItemRow[]
  }>
}

const ENGINE_LAYERS: MasterMemoryLayer[] = ['semantic', 'episodic', 'procedural', 'user']

const SCOPE_LABEL_KEYS: Record<string, string> = {
  working: 'master.memory.scope.working',
  episodic: 'master.memory.scope.episodic',
  semantic: 'master.memory.scope.semantic',
  procedural: 'master.memory.scope.procedural',
  user: 'master.memory.scope.user',
  project: 'master.memory.scope.project',
  global: 'master.memory.scope.global',
}

/** 按关键词筛记忆：命中条目原文或分组名即保留；某组被筛空就整组收起。 */
/**
 * 把引擎四层折成与旧分组同形的结构；layer 字段让屏上能直接改/删对应表里的那条。
 * 与 Web MasterMemoryPanel 用同一组接口，手机端不再是"只读旧 Redis 库"。
 */
export function engineGroupsFromLayers(
  layers: NonNullable<LayerPayload['layers']>,
  t?: TFunction,
): MasterMemoryGroup[] {
  const tr = resolveMasterT(t)
  const groups: MasterMemoryGroup[] = []
  for (const layer of layers) {
    const key = String(layer.key ?? '').trim()
    if (!ENGINE_LAYERS.includes(key as MasterMemoryLayer)) continue
    const layerKey = key as MasterMemoryLayer
    const items = (Array.isArray(layer.items) ? layer.items : [])
      .map((item, index) => ({
        id: String(item.id ?? `${layerKey}-${index}`),
        text: String(item.text ?? '').trim(),
        ...(item.noise ? { noise: true } : {}),
      }))
      .filter((item) => item.text.length > 0)
    const labelKey = SCOPE_LABEL_KEYS[layerKey]
    groups.push({
      key: `engine:${layerKey}`,
      scope: layerKey,
      layer: layerKey,
      label: (layer.label ?? '').trim() || (labelKey ? tr(labelKey) : layerKey),
      hint: String(layer.hint ?? '').trim(),
      total: typeof layer.total === 'number' ? layer.total : items.length,
      items,
    })
  }
  return groups
}

export function filterMemoryGroups(
  groups: MasterMemoryGroup[],
  keyword: string,
): MasterMemoryGroup[] {
  const needle = keyword.trim().toLowerCase()
  if (!needle) return groups
  return groups
    .map((group) => {
      const groupHit = group.label.toLowerCase().includes(needle)
      return {
        ...group,
        items: groupHit
          ? group.items
          : group.items.filter((item) => item.text.toLowerCase().includes(needle)),
      }
    })
    .filter((group) => group.items.length > 0)
}

export function useMasterMemory(request?: MasterRequest) {
  const t = useMasterT()
  const tRef = useRef(t)
  tRef.current = t
  const [groups, setGroups] = useState<MasterMemoryGroup[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const refreshSeq = useRef(0)

  const refresh = useCallback(async () => {
    if (!request) return
    const seq = ++refreshSeq.current
    setLoading(true)
    setError('')
    try {
      const layersRes = await request<LayerPayload>('/api/memory/layers?limit=100', {
        method: 'GET',
      }).catch(() => null)
      if (seq !== refreshSeq.current) return
      const engineGroups =
        layersRes?.success && layersRes.data && Array.isArray(layersRes.data.layers)
          ? engineGroupsFromLayers(layersRes.data.layers, tRef.current)
          : []
      setGroups(engineGroups)
      if (layersRes && !layersRes.success) {
        setError(layersRes.message || tRef.current('master.memory.loadFailedShort'))
      } else if (!layersRes) {
        setError(tRef.current('master.memory.loadNetwork'))
      }
    } catch {
      if (seq === refreshSeq.current) setError(tRef.current('master.memory.loadNetwork'))
    } finally {
      if (seq === refreshSeq.current) setLoading(false)
    }
  }, [request])

  // 屏一挂载就先取一次 —— 抽屉打开时才取会让第一个打开的动作看起来卡了一下。
  useEffect(() => {
    void refresh()
  }, [refresh])

  const write = useCallback(
    async (rawText: string): Promise<boolean> => {
      if (!request) return false
      const text = rawText.trim()
      if (!text) {
        setActionError(tRef.current('master.memory.writeEmpty'))
        return false
      }
      setActionBusy(true)
      setActionError('')
      try {
        const res = await request('/api/memory/layers', {
          method: 'POST',
          body: JSON.stringify({ text }),
        })
        if (!res.success) {
          setActionError(res.message || tRef.current('master.memory.writeFailed'))
          return false
        }
        await refresh()
        return true
      } catch {
        setActionError(tRef.current('master.memory.writeFailed'))
        return false
      } finally {
        setActionBusy(false)
      }
    },
    [request, refresh],
  )

  const update = useCallback(
    async (layer: string, id: string, rawText: string): Promise<boolean> => {
      if (!request) return false
      const text = rawText.trim()
      if (!text) {
        setActionError(tRef.current('master.memory.editEmpty'))
        return false
      }
      setActionBusy(true)
      setActionError('')
      try {
        const res = await request<{ noise?: boolean }>(
          `/api/memory/layers/${encodeURIComponent(layer)}/${encodeURIComponent(id)}`,
          { method: 'PATCH', body: JSON.stringify({ text }) },
        )
        if (!res.success) {
          setActionError(res.message || tRef.current('master.memory.editFailed'))
          return false
        }
        const noise = typeof res.data?.noise === 'boolean' ? res.data.noise : undefined
        setGroups((prev) =>
          prev.map((group) =>
            group.layer !== layer
              ? group
              : {
                  ...group,
                  items: group.items.map((item) =>
                    item.id === id
                      ? { ...item, text, noise: typeof noise === 'boolean' ? noise : item.noise }
                      : item,
                  ),
                },
          ),
        )
        return true
      } catch {
        setActionError(tRef.current('master.memory.editFailed'))
        return false
      } finally {
        setActionBusy(false)
      }
    },
    [request],
  )

  const forget = useCallback(
    async (layer: string, id: string): Promise<boolean> => {
      if (!request) return false
      setActionBusy(true)
      setActionError('')
      try {
        const res = await request(
          `/api/memory/layers/${encodeURIComponent(layer)}/${encodeURIComponent(id)}`,
          { method: 'DELETE' },
        )
        if (!res.success) {
          setActionError(res.message || tRef.current('master.memory.forgetFailed'))
          return false
        }
        setGroups((prev) =>
          prev
            .map((group) => {
              const groupMatches = group.layer === layer
              if (!groupMatches || !group.items.some((item) => item.id === id)) return group
              return {
                ...group,
                total: Math.max(0, (group.total ?? group.items.length) - 1),
                items: group.items.filter((item) => item.id !== id),
              }
            })
            .filter((group) => group.items.length > 0),
        )
        return true
      } catch {
        setActionError(tRef.current('master.memory.forgetFailed'))
        return false
      } finally {
        setActionBusy(false)
      }
    },
    [request],
  )

  return { groups, loading, error, refresh, write, update, forget, actionBusy, actionError }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
