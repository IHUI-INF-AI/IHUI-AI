// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 移动端办公文档实时协同会话（2027-01-02）。
 *
 * 与网页端 use-office-collab 使用同一套服务端协议与同一张设备级广播连接：
 *  - 心跳：POST /api/workspace/files/:id/collab/heartbeat（在线成员 + 快照状态）；
 *  - 状态补丁：POST /api/workspace/files/:id/collab/state（去抖合并、失败退避重试）；
 *  - 离开：POST /api/workspace/files/:id/collab/leave；
 *  - 广播：复用共享出口 subscribeUserBroadcast 的 office:collab 事件（不新建第二条常连）。
 *
 * 本文件无 React / RN 依赖，可直接在 vitest 下驱动；RN 编辑屏通过
 * `hooks/use-office-collab-document` 接入。
 */
import { subscribeUserBroadcast } from '@ihui/api-client'
import type { OfficeCollabScope } from '@ihui/types'

export interface OfficeCollabPeerInfo {
  readonly peerId: string
  readonly name: string
  readonly sheetName: string | null
  readonly ref: string | null
  readonly isSelf: boolean
}

type SubscribeImpl = (
  config: Record<string, unknown>,
  handlers: Record<string, (evt: unknown) => void>,
) => { readonly close: () => void } | null | undefined

export interface OfficeCollabSessionOptions {
  readonly fileId: string
  readonly scope: OfficeCollabScope
  readonly peerId: string
  readonly userName: string
  readonly baseUrl: string
  readonly wsBaseUrl: string
  readonly tokenProvider: () => string | null
  readonly onRemoteFields: (fields: Record<string, unknown>) => void
  readonly onConflict?: (keys: string[]) => void
  readonly onPeers?: (peers: OfficeCollabPeerInfo[]) => void
  readonly onStatus?: (status: { readonly connected: boolean; readonly synced: boolean }) => void
  readonly fetchImpl?: typeof fetch
  readonly subscribeImpl?: SubscribeImpl
  readonly wsOptions?: Record<string, unknown>
  readonly heartbeatIntervalMs?: number
  readonly stateDebounceMs?: number
}

export interface OfficeCollabSession {
  readonly start: () => void
  readonly stop: () => void
  readonly sendState: (fields: Record<string, unknown>) => void
}

interface HeartbeatSnapshot {
  readonly seq: number
  readonly peers: readonly {
    readonly peerId: string
    readonly name: string
    readonly sheetName: string | null
    readonly ref: string | null
  }[]
  readonly states?: Partial<Record<OfficeCollabScope, Record<string, unknown>>>
}

const HEARTBEAT_INTERVAL_MS = 4000
const STATE_SEND_DEBOUNCE_MS = 150

export function createOfficeCollabSession(options: OfficeCollabSessionOptions): OfficeCollabSession {
  const fetchImpl: typeof fetch =
    options.fetchImpl ?? ((input, init) => globalThis.fetch(input, init))
  const heartbeatMs = options.heartbeatIntervalMs ?? HEARTBEAT_INTERVAL_MS
  const debounceMs = options.stateDebounceMs ?? STATE_SEND_DEBOUNCE_MS
  let running = false
  let lastSeq = 0
  let initialized = false
  let synced = false
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null
  let stateTimer: ReturnType<typeof setTimeout> | null = null
  let subscription: { readonly close: () => void } | null = null
  const pendingState: Record<string, unknown> = {}
  let retryCount = 0
  let lastConflictKey = ''
  let lastConflictAt = 0

  const authHeaders = (): Record<string, string> => {
    const token = options.tokenProvider()
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (token) headers.Authorization = `Bearer ${token}`
    return headers
  }

  const filterPending = (fields: Record<string, unknown>): Record<string, unknown> => {
    const accepted: Record<string, unknown> = {}
    const conflicted: string[] = []
    for (const [key, value] of Object.entries(fields)) {
      if (key in pendingState) {
        conflicted.push(key)
        continue
      }
      accepted[key] = value
    }
    if (conflicted.length > 0) {
      const key = conflicted.slice().sort().join(',')
      const now = Date.now()
      if (key !== lastConflictKey || now - lastConflictAt > 5000) {
        lastConflictKey = key
        lastConflictAt = now
        options.onConflict?.(conflicted)
      }
    }
    return accepted
  }

  const applyRemoteFields = (fields: unknown): void => {
    if (!fields || typeof fields !== 'object' || Array.isArray(fields)) return
    const accepted = filterPending(fields as Record<string, unknown>)
    if (Object.keys(accepted).length > 0) options.onRemoteFields(accepted)
  }

  const flushState = (): void => {
    stateTimer = null
    const token = options.tokenProvider()
    const fields = { ...pendingState }
    const keys = Object.keys(fields)
    if (!running || keys.length === 0) return
    if (!token) {
      for (const key of keys) delete pendingState[key]
      return
    }
    void (async () => {
      try {
        const res = await fetchImpl(
          `${options.baseUrl}/api/workspace/files/${encodeURIComponent(options.fileId)}/collab/state`,
          {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({
              peerId: options.peerId,
              name: options.userName,
              scope: options.scope,
              fields,
            }),
          },
        )
        if (!res.ok) throw new Error('state send failed')
        const result = (await res.json()) as { success?: boolean }
        if (!result?.success) throw new Error('state send failed')
        for (const key of keys) {
          if (key in pendingState && Object.is(pendingState[key], fields[key])) {
            delete pendingState[key]
          }
        }
        retryCount = 0
      } catch {
        if (!running) return
        retryCount += 1
        if (retryCount <= 3) scheduleFlush(600 * retryCount)
      }
    })()
  }

  const scheduleFlush = (delay: number): void => {
    if (stateTimer) clearTimeout(stateTimer)
    stateTimer = setTimeout(flushState, delay)
  }

  const sendState = (fields: Record<string, unknown>): void => {
    if (!running) return
    const entries = Object.entries(fields)
    if (entries.length === 0) return
    for (const [key, value] of entries) pendingState[key] = value
    retryCount = 0
    scheduleFlush(debounceMs)
  }

  const heartbeat = async (): Promise<void> => {
    if (!running) return
    try {
      const res = await fetchImpl(
        `${options.baseUrl}/api/workspace/files/${encodeURIComponent(options.fileId)}/collab/heartbeat`,
        {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            peerId: options.peerId,
            name: options.userName,
            sheetName: null,
            ref: null,
          }),
        },
      )
      if (!res.ok) {
        if (running) {
          synced = false
          options.onStatus?.({ connected: false, synced: false })
        }
        return
      }
      const result = (await res.json()) as { success?: boolean; data?: HeartbeatSnapshot }
      if (!running) return
      if (!result?.success || !result.data) {
        synced = false
        options.onStatus?.({ connected: false, synced: false })
        return
      }
      const snapshot = result.data
      options.onStatus?.({ connected: true, synced })
      options.onPeers?.(
        (snapshot.peers ?? []).map((peer) => ({
          peerId: peer.peerId,
          name: peer.name,
          sheetName: peer.sheetName ?? null,
          ref: peer.ref ?? null,
          isSelf: peer.peerId === options.peerId,
        })),
      )
      const first = !initialized
      initialized = true
      const prevSeq = lastSeq
      const seq = typeof snapshot.seq === 'number' ? snapshot.seq : prevSeq
      lastSeq = Math.max(prevSeq, seq)
      if (seq > prevSeq) {
        const scoped = snapshot.states?.[options.scope]
        if (scoped && typeof scoped === 'object' && !Array.isArray(scoped)) {
          applyRemoteFields(scoped)
        }
      }
      if (first) {
        synced = true
        options.onStatus?.({ connected: true, synced: true })
      }
    } catch {
      if (running) {
        synced = false
        options.onStatus?.({ connected: false, synced: false })
      }
    }
  }

  const start = (): void => {
    if (running) return
    if (!options.tokenProvider()) return
    running = true
    lastSeq = 0
    initialized = false
    synced = false
    pendingStateClear()
    void heartbeat()
    heartbeatTimer = setInterval(() => {
      void heartbeat()
    }, heartbeatMs)
    const subscribe = options.subscribeImpl ?? subscribeUserBroadcast
    try {
      const handle = subscribe(
        {
          baseUrl: options.wsBaseUrl,
          tokenProvider: options.tokenProvider,
          ...(options.wsOptions ?? {}),
        },
        {
          'office:collab': (evt: unknown) => {
            const event = evt as { data?: Record<string, unknown> }
            const data = event?.data
            if (!running || !data || data.fileId !== options.fileId) return
            const seq = typeof data.seq === 'number' ? data.seq : 0
            if (initialized && seq <= lastSeq) return
            if (seq > lastSeq) lastSeq = seq
            if (data.peerId === options.peerId) return
            if (data.kind === 'state' && data.scope === options.scope) {
              applyRemoteFields(data.fields)
            }
          },
        },
      )
      subscription = handle ?? null
    } catch {
      subscription = null
    }
  }

  function pendingStateClear(): void {
    for (const key of Object.keys(pendingState)) delete pendingState[key]
    retryCount = 0
  }

  const stop = (): void => {
    if (!running) return
    running = false
    synced = false
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer)
      heartbeatTimer = null
    }
    if (stateTimer) {
      clearTimeout(stateTimer)
      stateTimer = null
    }
    try {
      subscription?.close?.()
    } catch {
      // 关闭失败时仍继续清理本地会话
    }
    subscription = null
    pendingStateClear()
    try {
      if (options.tokenProvider()) {
        void Promise.resolve(
          fetchImpl(
            `${options.baseUrl}/api/workspace/files/${encodeURIComponent(options.fileId)}/collab/leave`,
            {
              method: 'POST',
              headers: authHeaders(),
              body: JSON.stringify({ peerId: options.peerId }),
            },
          ),
        ).catch(() => undefined)
      }
    } catch {
      // 离开通知失败不影响本地清理
    }
  }

  return { start, stop, sendState }
}
