'use client'

/**
 * 工作区办公文件实时协同 hook(2026-12-25 立,同日升级 v2)。
 *
 * 复用设备级 `/ws/broadcast` 单例(`subscribeUserBroadcast`),不新建第二条常连:
 *  - 心跳:`POST /api/workspace/files/:id/collab/heartbeat` 回报本人在线状态并取回快照;
 *  - 单元格增量:服务端把每格改动经 `office:collab`(kind=op)广播推给项目成员;
 *  - 文档状态补丁:样式/结构/图表、Word 正文、PPT 全套编辑态经同一事件(kind=state)广播;
 *  - 离开:卸载时调用 `leave`,由服务端剔除在线状态。
 *
 * 仅在存在 `fileId`(工作区文件)且已登录时启用,普通预览文件不建立协同。
 */
import * as React from 'react'
import { subscribeUserBroadcast, type UserBroadcastConfig } from '@ihui/api-client'
import type { OfficeCollabEvent, OfficeCollabScope } from '@ihui/types'

import { fetchApi } from '@/lib/api'
import { resolveWsApiBaseUrl } from '@/lib/api-base-url'
import { useAuthStore } from '@/stores/auth'

export interface OfficeCollabPeer {
  peerId: string
  name: string
  sheetName: string | null
  ref: string | null
  isSelf: boolean
  color: string
}

export interface OfficeCollabRemoteCell {
  sheetName: string
  ref: string
  raw: string
  peerId: string
  seq: number
}

export interface UseOfficeCollabOptions {
  /** 读取当前光标所在位置(可选),用于让其他协作者看到我正在哪一格 */
  getLocation?: () => { sheetName: string; ref: string } | null
  /** 收到远端单元格改动或加入房间时的快照 */
  onRemoteCell?: (cell: OfficeCollabRemoteCell) => void
  /** 收到远端文档状态补丁(加入快照或实时广播) */
  onRemoteState?: (scope: OfficeCollabScope, fields: Record<string, unknown>) => void
  /** 远端状态补丁命中本地待发字段时触发：本地值优先保留，由面板提示冲突 */
  onConflict?: (scope: OfficeCollabScope, keys: string[]) => void
}

export interface UseOfficeCollabResult {
  /** 是否具备协同条件(工作区文件 + 已登录) */
  active: boolean
  connected: boolean
  /** 首次心跳快照已同步完成(客户端据此建立本地基线,避免回放旧编辑) */
  synced: boolean
  peers: OfficeCollabPeer[]
  /** 广播本地单元格改动(未启用协同时为空操作) */
  sendCell: (sheetName: string, ref: string, raw: string) => void
  /** 广播本地文档状态字段补丁(未启用协同或未同步时为空操作) */
  sendState: (scope: OfficeCollabScope, fields: Record<string, unknown>) => void
}

interface HeartbeatSnapshot {
  seq: number
  peers: Array<{ peerId: string; name: string; sheetName: string | null; ref: string | null }>
  cells: Array<{ sheetName: string; ref: string; raw: string; seq: number; peerId: string }>
  states?: Partial<Record<OfficeCollabScope, Record<string, unknown>>>
}

const PEER_COLORS = ['#2563eb', '#db2777', '#059669', '#d97706', '#7c3aed', '#0891b2']

/** 同一 peerId 始终映射同一色调,避免协作者圆点颜色来回跳 */
export function officeCollabPeerColor(peerId: string): string {
  let hash = 0
  for (let i = 0; i < peerId.length; i++) {
    hash = (hash * 31 + peerId.charCodeAt(i)) >>> 0
  }
  return PEER_COLORS[hash % PEER_COLORS.length] ?? '#2563eb'
}

function createPeerId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID()
    }
  } catch {
    // 非安全上下文无 randomUUID,回落到随机串
  }
  return `peer-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

const HEARTBEAT_INTERVAL_MS = 4000
const SEND_DEBOUNCE_MS = 120
const STATE_SEND_DEBOUNCE_MS = 150

export function useOfficeCollab(
  fileId: string | undefined,
  options: UseOfficeCollabOptions = {},
): UseOfficeCollabResult {
  const token = useAuthStore((s) => s.token)
  const userName = useAuthStore(
    (s) => s.user?.nickname || s.user?.username || s.user?.email || '协作者',
  )
  const [peerId] = React.useState(createPeerId)
  const [peers, setPeers] = React.useState<OfficeCollabPeer[]>([])
  const [connected, setConnected] = React.useState(false)
  const [synced, setSynced] = React.useState(false)
  const active = Boolean(fileId && token)

  const onRemoteCellRef = React.useRef(options.onRemoteCell)
  onRemoteCellRef.current = options.onRemoteCell
  const onRemoteStateRef = React.useRef(options.onRemoteState)
  onRemoteStateRef.current = options.onRemoteState
  const onConflictRef = React.useRef(options.onConflict)
  onConflictRef.current = options.onConflict
  const lastConflictRef = React.useRef<{ scope: string; keys: string; at: number } | null>(null)
  const getLocationRef = React.useRef(options.getLocation)
  getLocationRef.current = options.getLocation
  const userNameRef = React.useRef(userName)
  userNameRef.current = userName

  const lastSeqRef = React.useRef(0)
  const initializedRef = React.useRef(false)
  const pendingRef = React.useRef(
    new Map<string, { sheetName: string; ref: string; raw: string }>(),
  )
  const flushTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingStateRef = React.useRef(new Map<OfficeCollabScope, Record<string, unknown>>())
  const stateTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const stateRetryCountRef = React.useRef(new Map<OfficeCollabScope, number>())
  const flushStateRef = React.useRef<() => void>(() => {})
  const mountedRef = React.useRef(true)
  const fileIdRef = React.useRef(fileId)
  fileIdRef.current = fileId
  const tokenRef = React.useRef(token)
  tokenRef.current = token

  React.useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const scheduleStateFlush = React.useCallback((delay: number) => {
    if (stateTimerRef.current) clearTimeout(stateTimerRef.current)
    stateTimerRef.current = setTimeout(() => {
      stateTimerRef.current = null
      flushStateRef.current()
    }, delay)
  }, [])

  const sendCell = React.useCallback(
    (sheetName: string, ref: string, raw: string) => {
      if (!fileIdRef.current || !tokenRef.current) return
      const key = `${sheetName}\u0000${ref}`
      pendingRef.current.set(key, { sheetName, ref, raw })
      if (flushTimerRef.current) return
      flushTimerRef.current = setTimeout(() => {
        flushTimerRef.current = null
        const id = fileIdRef.current
        if (!id || !tokenRef.current) {
          pendingRef.current.clear()
          return
        }
        const batch = Array.from(pendingRef.current.values())
        pendingRef.current.clear()
        for (const item of batch) {
          void fetchApi(`/api/workspace/files/${id}/collab/op`, {
            method: 'POST',
            body: JSON.stringify({
              peerId,
              name: userNameRef.current,
              sheetName: item.sheetName,
              ref: item.ref,
              raw: item.raw,
            }),
          })
        }
      }, SEND_DEBOUNCE_MS)
    },
    [peerId],
  )

  const sendState = React.useCallback(
    (scope: OfficeCollabScope, fields: Record<string, unknown>) => {
      if (!fileIdRef.current || !tokenRef.current) return
      const keys = Object.keys(fields)
      if (keys.length === 0) return
      const pending = pendingStateRef.current.get(scope) ?? {}
      pendingStateRef.current.set(scope, { ...pending, ...fields })
      stateRetryCountRef.current.delete(scope)
      scheduleStateFlush(STATE_SEND_DEBOUNCE_MS)
    },
    [scheduleStateFlush],
  )

  // 状态补丁确认成功前一直留在待发队列:期间远端旧帧/旧快照不能盖回本地编辑;
  // 发送失败自动退避重试最多 3 次,新编辑会合并到同一队列并重新计时。
  const flushState = React.useCallback(() => {
    const id = fileIdRef.current
    if (!id || !tokenRef.current) {
      pendingStateRef.current.clear()
      return
    }
    const batch = Array.from(pendingStateRef.current.entries()).filter(
      ([, patch]) => Object.keys(patch).length > 0,
    )
    for (const [targetScope, patch] of batch) {
      const sent = { ...patch }
      void fetchApi(`/api/workspace/files/${id}/collab/state`, {
        method: 'POST',
        body: JSON.stringify({
          peerId,
          name: userNameRef.current,
          scope: targetScope,
          fields: sent,
        }),
      })
        .then((result) => {
          if (!result?.success) throw new Error('state send failed')
          const current = pendingStateRef.current.get(targetScope)
          if (current) {
            for (const [key, value] of Object.entries(sent)) {
              if (key in current && Object.is(current[key], value)) delete current[key]
            }
            if (Object.keys(current).length === 0) pendingStateRef.current.delete(targetScope)
          }
          stateRetryCountRef.current.delete(targetScope)
        })
        .catch(() => {
          if (!mountedRef.current || fileIdRef.current !== id) return
          const retry = (stateRetryCountRef.current.get(targetScope) ?? 0) + 1
          if (retry > 3) {
            stateRetryCountRef.current.delete(targetScope)
            return
          }
          stateRetryCountRef.current.set(targetScope, retry)
          if (!stateTimerRef.current) scheduleStateFlush(600 * retry)
        })
    }
  }, [peerId, scheduleStateFlush])
  flushStateRef.current = flushState

  // 尚未发出的本地字段优先于远端快照/广播,避免用户正在输入的内容被旧状态盖回。
  const filterPendingState = React.useCallback(
    (scope: OfficeCollabScope, fields: Record<string, unknown>) => {
      const pending = pendingStateRef.current.get(scope)
      if (!pending) return fields
      const filtered: Record<string, unknown> = {}
      const conflicted: string[] = []
      for (const [key, value] of Object.entries(fields)) {
        if (key in pending) {
          conflicted.push(key)
          continue
        }
        filtered[key] = value
      }
      if (conflicted.length > 0) {
        const now = Date.now()
        const keys = conflicted.slice().sort().join(',')
        const last = lastConflictRef.current
        if (!last || last.scope !== scope || last.keys !== keys || now - last.at > 5000) {
          lastConflictRef.current = { scope, keys, at: now }
          onConflictRef.current?.(scope, conflicted)
        }
      }
      return filtered
    },
    [],
  )

  // 心跳与初始快照 + 离开通知
  React.useEffect(() => {
    if (!fileId || !token) {
      setPeers([])
      setConnected(false)
      setSynced(false)
      return
    }
    let cancelled = false
    lastSeqRef.current = 0
    initializedRef.current = false
    setPeers([])
    setConnected(false)
    setSynced(false)

    const applySnapshotStates = (states: HeartbeatSnapshot['states']) => {
      if (!states) return
      for (const [scope, fields] of Object.entries(states) as Array<
        [OfficeCollabScope, Record<string, unknown>]
      >) {
        if (!fields || typeof fields !== 'object') continue
        // 尚未发出的本地字段优先级更高,不让心跳旧快照盖回去。
        const filtered = filterPendingState(scope, fields)
        if (Object.keys(filtered).length > 0) {
          onRemoteStateRef.current?.(scope, filtered)
        }
      }
    }

    const heartbeat = async () => {
      const location = getLocationRef.current?.() ?? null
      const result = await fetchApi<HeartbeatSnapshot>(
        `/api/workspace/files/${fileId}/collab/heartbeat`,
        {
          method: 'POST',
          body: JSON.stringify({
            peerId,
            name: userNameRef.current,
            sheetName: location?.sheetName ?? null,
            ref: location?.ref ?? null,
          }),
        },
      )
      if (cancelled || !result.success) {
        if (!cancelled && !result.success) {
          setConnected(false)
          setSynced(false)
        }
        return
      }
      setConnected(true)
      const snapshot = result.data
      setPeers(
        snapshot.peers.map((p) => ({
          ...p,
          isSelf: p.peerId === peerId,
          color: officeCollabPeerColor(p.peerId),
        })),
      )
      const first = !initializedRef.current
      initializedRef.current = true
      const prevSeq = lastSeqRef.current
      lastSeqRef.current = Math.max(prevSeq, snapshot.seq)
      for (const cell of snapshot.cells) {
        if (cell.peerId === peerId) continue
        // 首次心跳响应可能早于已收到的 WebSocket 增量发出,只应用序号更新的快照内容。
        if (cell.seq <= prevSeq) continue
        onRemoteCellRef.current?.({
          sheetName: cell.sheetName,
          ref: cell.ref,
          raw: cell.raw,
          peerId: cell.peerId,
          seq: cell.seq,
        })
      }
      if (snapshot.seq > prevSeq) {
        // 快照序号前进时补漏(覆盖首次加入与 WebSocket 断线期间积压)。
        applySnapshotStates(snapshot.states)
      }
      if (first) setSynced(true)
    }

    void heartbeat()
    const timer = setInterval(() => {
      void heartbeat()
    }, HEARTBEAT_INTERVAL_MS)

    return () => {
      cancelled = true
      clearInterval(timer)
      void fetchApi(`/api/workspace/files/${fileId}/collab/leave`, {
        method: 'POST',
        body: JSON.stringify({ peerId }),
      }).catch(() => undefined)
    }
  }, [fileId, token, peerId, filterPendingState])

  // 订阅设备级用户广播,只取当前文件的 office:collab 增量
  React.useEffect(() => {
    if (!fileId || !token) return
    const config: UserBroadcastConfig = {
      baseUrl: resolveWsApiBaseUrl(),
      tokenProvider: () => useAuthStore.getState().token,
    }
    const sub = subscribeUserBroadcast(config, {
      'office:collab': (evt) => {
        const event = evt as OfficeCollabEvent
        const data = event.data
        if (data.fileId !== fileId) return
        // 快照已覆盖过的旧帧直接丢弃,避免乱序到达的旧值覆盖新值。
        if (initializedRef.current && data.seq <= lastSeqRef.current) return
        if (data.seq > lastSeqRef.current) lastSeqRef.current = data.seq
        if (data.peerId === peerId) return
        if (data.kind === 'state') {
          const filtered = filterPendingState(data.scope, data.fields)
          if (Object.keys(filtered).length > 0) {
            onRemoteStateRef.current?.(data.scope, filtered)
          }
          return
        }
        onRemoteCellRef.current?.({
          sheetName: data.sheetName,
          ref: data.ref,
          raw: data.raw,
          peerId: data.peerId,
          seq: data.seq,
        })
      },
    })
    return () => sub.close()
  }, [fileId, token, peerId, filterPendingState])

  // 切换文件时丢弃上一个文件尚未发出的去抖改动,避免发到新文件。
  React.useEffect(() => {
    return () => {
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current)
        flushTimerRef.current = null
      }
      pendingRef.current.clear()
      if (stateTimerRef.current) {
        clearTimeout(stateTimerRef.current)
        stateTimerRef.current = null
      }
      pendingStateRef.current.clear()
      stateRetryCountRef.current.clear()
    }
  }, [fileId])

  // 卸载时清理未发出的防抖定时器
  React.useEffect(() => {
    return () => {
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current)
        flushTimerRef.current = null
      }
      pendingRef.current.clear()
      if (stateTimerRef.current) {
        clearTimeout(stateTimerRef.current)
        stateTimerRef.current = null
      }
      pendingStateRef.current.clear()
      stateRetryCountRef.current.clear()
    }
  }, [])

  return { active, connected, synced, peers, sendCell, sendState }
}
