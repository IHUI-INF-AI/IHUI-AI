// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Subagent 派单 + Swarm 拓扑 Web 端 API client。
 * 契约对齐 apps/api/src/routes/subagent-dispatch.ts(11 个端点)。
 */
import { apiOrThrow } from '@/lib/api'
import type {
  SubagentDispatchInput,
  SubagentDispatch,
  SubagentDispatchResult,
  SubagentResumeResult,
  SwarmTopology,
  SubagentGlobalStats,
  SubagentQueueEntry,
  SubagentDispatchStats,
  DagDefinition,
  QuotaUsage,
  AgentMessage,
} from '@ihui/shared/subagents'

export function fetchActiveDispatches(): Promise<{ dispatches: SubagentDispatch[] }> {
  return apiOrThrow('/api/subagents/active')
}

export function createDispatch(input: SubagentDispatchInput): Promise<SubagentDispatchResult> {
  return apiOrThrow('/api/subagents/dispatch', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function cancelDispatch(id: string): Promise<{ cancelled: boolean }> {
  return apiOrThrow(`/api/subagents/${encodeURIComponent(id)}/cancel`, { method: 'POST' })
}

export function resumeDispatch(id: string): Promise<SubagentResumeResult> {
  return apiOrThrow(`/api/subagents/${encodeURIComponent(id)}/resume`, { method: 'POST' })
}

export function fetchTopology(): Promise<{ topology: SwarmTopology }> {
  return apiOrThrow('/api/subagents/topology')
}

export function fetchStats(): Promise<SubagentGlobalStats> {
  return apiOrThrow('/api/subagents/stats')
}

export function fetchQueue(): Promise<{ queue: SubagentQueueEntry[] }> {
  return apiOrThrow('/api/subagents/queue')
}

export function fetchDispatchStats(id: string): Promise<SubagentDispatchStats> {
  return apiOrThrow(`/api/subagents/${encodeURIComponent(id)}/stats`)
}

export function fetchDispatchDag(id: string): Promise<DagDefinition> {
  return apiOrThrow(`/api/subagents/${encodeURIComponent(id)}/dag`)
}

export function fetchDispatchQuotas(id: string): Promise<QuotaUsage> {
  return apiOrThrow(`/api/subagents/${encodeURIComponent(id)}/quotas`)
}

export function fetchDispatchMessages(id: string): Promise<{ messages: AgentMessage[] }> {
  return apiOrThrow(`/api/subagents/${encodeURIComponent(id)}/messages`)
}

/**
 * 智能体注册表 · 运行事件日志（2026-12-07 接通：后端早已有端点，前端一直没有入口）。
 *
 * 契约见 `apps/api/src/routes/agent-registry.ts` 的 `GET /runs/:runId/logs`：
 * 事件按 seq 升序，`afterSeq` 用于续读，`nextSeq === null` 表示已经到底。
 * 注意 runId 是 `agent_runs.id`（任务详情里那个任务编号），不是 subagent 派单 id。
 */
export interface AgentRunLogItem {
  seq: number
  type: string
  payload: Record<string, unknown> | null
  createdAt: string
}

export function fetchRunLogs(
  runId: string,
  opts: { afterSeq?: number; limit?: number } = {},
): Promise<{ items: AgentRunLogItem[]; nextSeq: number | null; truncated: boolean }> {
  const params = new URLSearchParams()
  if (opts.afterSeq !== undefined) params.set('afterSeq', String(opts.afterSeq))
  params.set('limit', String(opts.limit ?? 100))
  return apiOrThrow(
    `/api/agent-registry/runs/${encodeURIComponent(runId)}/logs?${params.toString()}`,
  )
}

/**
 * 订阅派单实况（真 SSE，2026-12-07）。
 *
 * 契约见 `apps/api/src/routes/subagent-dispatch.ts` 的 `/messages/stream`：
 * `update` 推全量 messages + status，`done`/`gone` 表示这条流该收口了。
 *
 * 断线不交给 EventSource 自动重连：默认重连会无限打后端，这里主动 close 并由调用方
 * 回落 `useSmartPoll`（用户的实况还是一样新鲜，只是退回轮询）。
 * 返回关闭函数，组件卸载时必须调用。
 */
export function openDispatchMessagesStream(
  id: string,
  handlers: {
    onMessages: (messages: AgentMessage[]) => void
    onStatus?: (status: string) => void
    onDone?: () => void
  },
): () => void {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
    return () => {}
  }
  const source = new EventSource(`/api/subagents/${encodeURIComponent(id)}/messages/stream`, {
    withCredentials: true,
  })
  let closed = false
  const close = () => {
    if (closed) return
    closed = true
    source.close()
  }

  source.addEventListener('update', (event) => {
    try {
      const data = JSON.parse((event as MessageEvent).data) as {
        status?: string
        messages?: AgentMessage[]
      }
      if (Array.isArray(data.messages)) handlers.onMessages(data.messages)
      if (typeof data.status === 'string') handlers.onStatus?.(data.status)
    } catch {
      // 坏帧忽略：服务端每帧都给全量 messages，下一帧自然修复
    }
  })
  source.addEventListener('done', () => {
    close()
    handlers.onDone?.()
  })
  source.addEventListener('gone', () => {
    close()
    handlers.onDone?.()
  })
  source.onerror = () => {
    close()
    handlers.onDone?.()
  }

  return close
}

export type {
  SubagentDispatchInput,
  SubagentDispatch,
  SubagentDispatchResult,
  SubagentResumeResult,
  SwarmTopology,
  SubagentGlobalStats,
  SubagentQueueEntry,
  SubagentDispatchStats,
  DagDefinition,
  QuotaUsage,
  AgentMessage,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
