'use client'

/**
 * 工作区表格文件实时协同 hook(2026-12-25 立)。
 *
 * 复用设备级 `/ws/broadcast` 单例(`subscribeUserBroadcast`),不新建第二条常连:
 *  - 心跳:`POST /api/workspace/files/:id/collab/heartbeat` 回报本人在线状态并取回快照;
 *  - 增量:服务端把每格改动经 `office:collab` 广播推给项目成员;
 *  - 离开:卸载时调用 `leave`,由服务端剔除在线状态。
 *
 * 边界:只同步工作表单元格的原始输入(值/公式),不协同样式、结构增删、图表。
 * 仅在存在 `fileId`(工作区文件)且已登录时启用,普通预览文件不建立协同。
 */
import * as React from 'react'
import { subscribeUserBroadcast, type UserBroadcastConfig } from '@ihui/api-client'
import type { OfficeCollabEvent } from '@ihui/types'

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
}

export interface UseOfficeCollabResult {
  /** 是否具备协同条件(工作区文件 + 已登录) */
  active: boolean
  connected: boolean
  peers: OfficeCollabPeer[]
  /** 广播本地单元格改动(未启用协同时为空操作) */
  sendCell: (sheetName: string, ref: string, raw: string) => void
}

interface HeartbeatSnapshot {
  seq: number
  peers: Array<{ peerId: string; name: string; sheetName: string | null; ref: string | null }>
  cells: Array<{ sheetName: string; ref: string; raw: string; seq: number; peerId: string }>
}

const PEER_COLORS = ['#2563eb', '#db2777', '#059669', '#d97706', '#7c3aed', '#0891b2']

/** 同一 peerId 始终映射同一色调,避免协作者圆点颜色来回跳 */
export function officeCollabPeerColor(peerId: string): string {
  let hash = 0
  for (let i = 0; i < peerId.length; i++) {
    hash = (hash * 31 + peerId.charCodeAt(i)) >>> 0
  }
  return PEER_COLORS[hash % PEER_COLORS.length] ?? PEER_COLORS[0]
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
  const active = Boolean(fileId && token)

  const onRemoteCellRef = React.useRef(options.onRemoteCell)
  onRemoteCellRef.current = options.onRemoteCell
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
  const fileIdRef = React.useRef(fileId)
  fileIdRef.current = fileId
  const tokenRef = React.useRef(token)
  tokenRef.current = token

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

  // 心跳与初始快照 + 离开通知
  React.useEffect(() => {
    if (!fileId || !token) {
      setPeers([])
      setConnected(false)
      return
    }
    let cancelled = false
    lastSeqRef.current = 0
    initializedRef.current = false
    setPeers([])
    setConnected(false)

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
        if (!cancelled && !result.success) setConnected(false)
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
        if (!first && cell.seq <= prevSeq) continue
        onRemoteCellRef.current?.({
          sheetName: cell.sheetName,
          ref: cell.ref,
          raw: cell.raw,
          peerId: cell.peerId,
          seq: cell.seq,
        })
      }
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
  }, [fileId, token, peerId])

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
  }, [fileId, token, peerId])

  // 卸载时清理未发出的防抖定时器
  React.useEffect(() => {
    return () => {
      if (flushTimerRef.current) {
        clearTimeout(flushTimerRef.current)
        flushTimerRef.current = null
      }
      pendingRef.current.clear()
    }
  }, [])

  return { active, connected, peers, sendCell }
}
