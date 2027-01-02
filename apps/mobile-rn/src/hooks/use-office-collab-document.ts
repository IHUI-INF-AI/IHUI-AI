// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 移动端办公文档字段级实时协同 hook（2027-01-02）。
 *
 * 与网页端 use-office-collab-document 同一约定：编辑屏把整份文档对象组成 `fields`，
 * 远端补丁经 `onRemoteFields` 回写；本地字段变化只在首次同步建立后按顶层字段差异广播，
 * 首次挂载字段作为基线不发送；待发字段命中远端补丁时保留本机值并提示冲突。
 */
import { useEffect, useRef, useState } from 'react'
import { getBaseUrl, getToken } from '@ihui/api-client'
import type { OfficeCollabScope } from '@ihui/types'
import {
  createOfficeCollabSession,
  type OfficeCollabPeerInfo,
  type OfficeCollabSession,
} from '../lib/office-collab'

export interface UseRnOfficeCollabDocumentOptions {
  readonly fileId?: string
  readonly scope: OfficeCollabScope
  readonly fields: Record<string, unknown>
  readonly onRemoteFields: (fields: Record<string, unknown>) => void
  readonly onConflict?: (keys: string[]) => void
  readonly userName?: string
}

export interface UseRnOfficeCollabDocumentResult {
  readonly active: boolean
  readonly connected: boolean
  readonly synced: boolean
  readonly peers: readonly OfficeCollabPeerInfo[]
}

function serializeField(value: unknown): string {
  try {
    return JSON.stringify(value) ?? 'undefined'
  } catch {
    return `__unserializable__:${String(value)}`
  }
}

function createPeerId(): string {
  const cryptoApi = globalThis.crypto as { randomUUID?: () => string } | undefined
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID()
  return `peer-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function useRnOfficeCollabDocument(
  options: UseRnOfficeCollabDocumentOptions,
): UseRnOfficeCollabDocumentResult {
  const { fileId, scope, fields, userName } = options
  const fieldsRef = useRef(fields)
  fieldsRef.current = fields
  const onRemoteFieldsRef = useRef(options.onRemoteFields)
  onRemoteFieldsRef.current = options.onRemoteFields
  const onConflictRef = useRef(options.onConflict)
  onConflictRef.current = options.onConflict
  const [peers, setPeers] = useState<OfficeCollabPeerInfo[]>([])
  const [connected, setConnected] = useState(false)
  const [synced, setSynced] = useState(false)
  const baselineRef = useRef<Map<string, string> | null>(null)
  const sessionRef = useRef<OfficeCollabSession | null>(null)

  useEffect(() => {
    baselineRef.current = null
    setPeers([])
    setConnected(false)
    setSynced(false)
    if (!fileId) return
    if (!getToken()) return
    const session = createOfficeCollabSession({
      fileId,
      scope,
      peerId: createPeerId(),
      userName: userName || '协作者',
      baseUrl: getBaseUrl(),
      // RN 端 WS_BASE_URL 默认与 REST API_BASE_URL 同源（见 lib/config），这里直接复用 getBaseUrl()，
      // 避免把依赖 react-native 的配置模块引入可被测试直接加载的 hook。
      wsBaseUrl: getBaseUrl(),
      tokenProvider: getToken,
      onRemoteFields: (remoteFields) => {
        const baseline = baselineRef.current
        if (baseline) {
          for (const [key, value] of Object.entries(remoteFields)) {
            baseline.set(key, serializeField(value))
          }
        }
        onRemoteFieldsRef.current(remoteFields)
      },
      onConflict: (keys) => onConflictRef.current?.(keys),
      onPeers: (nextPeers) => setPeers([...nextPeers]),
      onStatus: (status) => {
        setConnected(status.connected)
        setSynced(status.synced)
      },
    })
    sessionRef.current = session
    session.start()
    return () => {
      session.stop()
      if (sessionRef.current === session) sessionRef.current = null
      setPeers([])
      setConnected(false)
      setSynced(false)
    }
  }, [fileId, scope, userName])

  useEffect(() => {
    const next = new Map<string, string>()
    for (const [key, value] of Object.entries(fields)) next.set(key, serializeField(value))
    const baseline = baselineRef.current
    if (!baseline) {
      baselineRef.current = next
      return
    }
    const patch: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(fields)) {
      if (baseline.get(key) !== next.get(key)) patch[key] = value
    }
    if (Object.keys(patch).length === 0) {
      baselineRef.current = next
      return
    }
    if (!synced || !fileId) return
    baselineRef.current = next
    sessionRef.current?.sendState(patch)
  }, [fields, synced, fileId, scope])

  return { active: Boolean(fileId), connected, synced, peers }
}
