// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 会话目标本地缓存 + 服务端下行帧落点(RN)。
//
// 与 Web `apps/web/src/stores/goal.ts` 同语义:六档状态取自 `@ihui/types` 的
// `GOAL_STATUSES`,端内不另写字面量;服务端 `goal_updated` 帧到达即覆盖本地缓存,
// 但 progress / blockers 是端内维度,服务端不承载 —— 同目标继续时保留,换目标才归零。
//
// 存储按会话分区:未绑定会话落 draft 键;首条消息拿到 conversationId 后把 draft
// 目标迁移到该会话键,不把 A 会话的目标带进 B 会话。

import AsyncStorage from '@react-native-async-storage/async-storage'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { GoalUpdateEvent } from '@ihui/api-client'
import { GOAL_STATUSES, type GoalStatus } from '@ihui/types'
import { clampPercent } from '@ihui/shared/utils/clamp-percent'

export interface ChatGoal {
  id: string
  /** 目标描述(用户输入原文;下行帧 objective 覆盖) */
  text: string
  status: GoalStatus
  /** 进度百分比 0-100(端内自算) */
  progress: number
  /** 阻塞原因(非空时通常 status=blocked) */
  blockers: string[]
  createdAt: number
  updatedAt: number
  /** 累计耗时 ms(服务端计量) */
  elapsedMs?: number
  /** 累计 token 用量(服务端计量) */
  tokenUsage?: number
  /** 归属会话 id(下行帧带来) */
  sessionId?: string
}

const DRAFT_SCOPE = 'draft'
const KEY_PREFIX = 'ihui-chat-goal:v1:'

function storageKey(scope: string): string {
  return `${KEY_PREFIX}${scope}`
}

function genGoalId(): string {
  return `goal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function clampRoundedPercent(value: number): number {
  return clampPercent(Math.round(value))
}

/** 读盘形状校验:坏条目按无目标处理,不把半截 JSON 当目标渲染 */
function parseStoredGoal(raw: string | null): ChatGoal | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Partial<ChatGoal> | null
    if (!value || typeof value !== 'object') return null
    if (typeof value.text !== 'string' || !value.text.trim()) return null
    if (!GOAL_STATUSES.includes(value.status as GoalStatus)) return null
    return {
      id: typeof value.id === 'string' ? value.id : genGoalId(),
      text: value.text,
      status: value.status as GoalStatus,
      progress: clampRoundedPercent(typeof value.progress === 'number' ? value.progress : 0),
      blockers: Array.isArray(value.blockers)
        ? value.blockers.filter((b): b is string => typeof b === 'string' && b.trim() !== '')
        : [],
      createdAt: typeof value.createdAt === 'number' ? value.createdAt : Date.now(),
      updatedAt: typeof value.updatedAt === 'number' ? value.updatedAt : Date.now(),
      ...(typeof value.elapsedMs === 'number' ? { elapsedMs: value.elapsedMs } : {}),
      ...(typeof value.tokenUsage === 'number' ? { tokenUsage: value.tokenUsage } : {}),
      ...(typeof value.sessionId === 'string' && value.sessionId
        ? { sessionId: value.sessionId }
        : {}),
    }
  } catch {
    return null
  }
}

/** 服务端帧的纯落点(导出供单测;hook 只负责读写与调度) */
export function applyGoalFrame(prev: ChatGoal | null, frame: GoalUpdateEvent): ChatGoal | null {
  if (frame.status === 'cleared') return null
  if (!GOAL_STATUSES.includes(frame.status as GoalStatus)) return prev
  // 服务端 updatedAt 是 epoch 秒,端内毫秒
  const serverMs =
    typeof frame.updatedAt === 'number' ? Math.round(frame.updatedAt * 1000) : undefined
  const text = frame.objective ?? ''
  const sameObjective = prev !== null && (text === '' || text === prev.text)
  if (prev && sameObjective) {
    return {
      ...prev,
      text: text || prev.text,
      status: frame.status as GoalStatus,
      ...(typeof frame.elapsedMs === 'number' ? { elapsedMs: frame.elapsedMs } : {}),
      ...(typeof frame.tokenUsage === 'number' ? { tokenUsage: frame.tokenUsage } : {}),
      ...(frame.sessionId ? { sessionId: frame.sessionId } : {}),
      ...(serverMs !== undefined ? { updatedAt: serverMs } : { updatedAt: Date.now() }),
    }
  }
  if (!text) return prev
  const now = Date.now()
  return {
    id: genGoalId(),
    text,
    status: frame.status as GoalStatus,
    progress: 0,
    blockers: [],
    createdAt: serverMs ?? now,
    updatedAt: serverMs ?? now,
    ...(typeof frame.elapsedMs === 'number' ? { elapsedMs: frame.elapsedMs } : {}),
    ...(typeof frame.tokenUsage === 'number' ? { tokenUsage: frame.tokenUsage } : {}),
    ...(frame.sessionId ? { sessionId: frame.sessionId } : {}),
  }
}

export interface ChatGoalApi {
  goal: ChatGoal | null
  setGoal: (text: string) => void
  renameGoal: (text: string) => void
  setProgress: (progress: number) => void
  advance: (delta: number) => void
  addBlocker: (text: string) => void
  removeBlocker: (index: number) => void
  setStatus: (status: GoalStatus) => void
  clear: () => void
  applyServerGoal: (frame: GoalUpdateEvent) => void
}

export function useChatGoal(conversationId: string | null): ChatGoalApi {
  const scope = conversationId || DRAFT_SCOPE
  const [goal, setGoalState] = useState<ChatGoal | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const goalRef = useRef<ChatGoal | null>(null)
  goalRef.current = goal
  const scopeRef = useRef(scope)

  // 切会话:读该会话的键。draft → 真实会话时把当前目标带过去(首条消息刚拿到 id)。
  useEffect(() => {
    let alive = true
    const previousScope = scopeRef.current
    setHydrated(false)
    void (async () => {
      const raw = await AsyncStorage.getItem(storageKey(scope))
      if (!alive) return
      if (raw) {
        setGoalState(parseStoredGoal(raw))
      } else if (previousScope === DRAFT_SCOPE && goalRef.current) {
        // 同一次聊天从「未绑定」升级成「已绑定」:目标跟着走,不丢
        setGoalState(goalRef.current)
      } else {
        setGoalState(null)
      }
      scopeRef.current = scope
      setHydrated(true)
    })().catch(() => {
      if (!alive) return
      scopeRef.current = scope
      setGoalState(null)
      setHydrated(true)
    })
    return () => {
      alive = false
    }
  }, [scope])

  // 写盘必须等该作用域读完:否则切会话首帧的空态会把目标键清掉
  useEffect(() => {
    if (!hydrated || scopeRef.current !== scope) return
    void AsyncStorage.setItem(storageKey(scope), JSON.stringify(goal)).catch(() => {})
  }, [goal, hydrated, scope])

  const setGoal = useCallback((text: string) => {
    const trimmed = text.trim()
    if (!trimmed) return
    setGoalState((prev) => {
      const now = Date.now()
      if (prev) return { ...prev, text: trimmed, status: 'active', updatedAt: now }
      return {
        id: genGoalId(),
        text: trimmed,
        status: 'active',
        progress: 0,
        blockers: [],
        createdAt: now,
        updatedAt: now,
      }
    })
  }, [])

  const renameGoal = useCallback((text: string) => {
    const trimmed = text.trim()
    if (!trimmed) return
    setGoalState((prev) => {
      if (!prev || prev.text === trimmed) return prev
      return { ...prev, text: trimmed, updatedAt: Date.now() }
    })
  }, [])

  const setProgress = useCallback((progress: number) => {
    setGoalState((prev) =>
      prev ? { ...prev, progress: clampRoundedPercent(progress), updatedAt: Date.now() } : prev,
    )
  }, [])

  const advance = useCallback((delta: number) => {
    setGoalState((prev) =>
      prev
        ? { ...prev, progress: clampRoundedPercent(prev.progress + delta), updatedAt: Date.now() }
        : prev,
    )
  }, [])

  const addBlocker = useCallback((text: string) => {
    const trimmed = text.trim()
    if (!trimmed) return
    setGoalState((prev) =>
      prev
        ? {
            ...prev,
            blockers: [...prev.blockers, trimmed],
            status: 'blocked',
            updatedAt: Date.now(),
          }
        : prev,
    )
  }, [])

  const removeBlocker = useCallback((index: number) => {
    setGoalState((prev) => {
      if (!prev) return prev
      const blockers = prev.blockers.filter((_, i) => i !== index)
      const status: GoalStatus =
        prev.status === 'blocked' && blockers.length === 0 ? 'active' : prev.status
      return { ...prev, blockers, status, updatedAt: Date.now() }
    })
  }, [])

  const setStatus = useCallback((status: GoalStatus) => {
    setGoalState((prev) => (prev ? { ...prev, status, updatedAt: Date.now() } : prev))
  }, [])

  const clear = useCallback(() => setGoalState(null), [])

  const applyServerGoal = useCallback((frame: GoalUpdateEvent) => {
    setGoalState((prev) => applyGoalFrame(prev, frame))
  }, [])

  return {
    goal,
    setGoal,
    renameGoal,
    setProgress,
    advance,
    addBlocker,
    removeBlocker,
    setStatus,
    clear,
    applyServerGoal,
  }
}
