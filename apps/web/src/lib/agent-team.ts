// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 协作团队 Web API client（2026-12-08）。
 *
 * 契约对齐 `apps/api/src/routes/agent-team.ts`：
 *  - GET    /api/agent-teams                    我的团队（owner 或当前成员）
 *  - POST   /api/agent-teams                    建队
 *  - GET    /api/agent-teams/:id                团队详情（含成员）
 *  - DELETE /api/agent-teams/:id                解散
 *  - POST   /api/agent-teams/:id/members        拉成员
 *  - DELETE /api/agent-teams/:id/members/:kind/:id  移出成员
 *  - GET    /api/agent-teams/:id/inbox          团队通讯流水
 *  - POST   /api/agent-teams/:id/inbox          发一条消息
 *  - POST   /api/agent-teams/:id/inbox/:entryId/read  标记已读
 *
 * 不走 `@/lib/api`：这个模块会在页面/测试里被直接 import，避免为了读一个列表
 * 触发全局 token provider 初始化。响应形状与全站一致：`{ code, message, data }`。
 */

/**
 * 类型与纯判据已上收到 `@ihui/shared/agent-teams`(2026-12-08):Web / RN / 小程序
 * 共用同一份数据形状与未读归属口径,端内不再各写一份。这里只留 HTTP 调用。
 */
import type {
  AgentTeam,
  AgentTeamInboxEntry,
  AgentTeamListRow,
  AgentTeamMember,
  AgentTeamMemberKind,
  AgentTeamObservabilitySnapshot,
  AgentTeamRole,
  AgentTeamTreeBroadcastResult,
  AgentTeamTreeView,
  AgentTeamView,
} from '@ihui/shared/agent-teams'

export type {
  AgentTeamInboxEntry,
  AgentTeamListRow,
  AgentTeamMember,
} from '@ihui/shared/agent-teams'

import { apiOrThrow } from '@/lib/api'

/**
 * 统一走 `@/lib/api` 的 `apiOrThrow`，而不是自建 fetch（2026-12-08 真实浏览器实锤）：
 * 自建 fetch 只带 `X-Requested-With`，既没有 Authorization Bearer，也没有 CSRF 令牌，
 * 真实登录态下建队/拉人/发消息全部被 API 的 CSRF 插件 403「CSRF 令牌缺失或无效」
 * （jsdom 单测 mock 了 fetch，所以单测一直是绿的，把这一格盖住了）。
 * `apiOrThrow` 是全站写请求的单一入口：Bearer 注入、401 静默续期、超时、后台接口
 * 返回体解析都在那一层，绕开它就等于静默丢掉这些语义。
 */
async function request<T>(path: string, init?: RequestInit & { timeoutMs?: number }): Promise<T> {
  const method = (init?.method ?? 'GET').toUpperCase() as
    'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  return apiOrThrow<T>(path, {
    method,
    ...(init?.body ? { headers: { 'Content-Type': 'application/json' } } : {}),
    body: typeof init?.body === 'string' ? init.body : undefined,
    ...(init?.timeoutMs ? { timeoutMs: init.timeoutMs } : {}),
  })
}

export function listAgentTeams(
  options: {
    includeDissolved?: boolean
    limit?: number
  } = {},
): Promise<{ items: AgentTeamListRow[] }> {
  const params = new URLSearchParams()
  if (options.includeDissolved) params.set('includeDissolved', '1')
  if (options.limit) params.set('limit', String(options.limit))
  const query = params.toString()
  return request(`/api/agent-teams${query ? `?${query}` : ''}`)
}

export function createAgentTeam(name: string): Promise<AgentTeamView> {
  return request('/api/agent-teams', {
    method: 'POST',
    body: JSON.stringify({ name }),
  })
}

export function getAgentTeam(id: string): Promise<AgentTeamView> {
  return request(`/api/agent-teams/${encodeURIComponent(id)}`)
}

export function dissolveAgentTeam(id: string): Promise<AgentTeam> {
  return request(`/api/agent-teams/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function addAgentTeamMember(
  id: string,
  input: { memberKind: AgentTeamMemberKind; memberId: string; role?: AgentTeamRole },
): Promise<AgentTeamMember> {
  return request(`/api/agent-teams/${encodeURIComponent(id)}/members`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function removeAgentTeamMember(
  id: string,
  memberKind: AgentTeamMemberKind,
  memberId: string,
): Promise<AgentTeamMember> {
  return request(
    `/api/agent-teams/${encodeURIComponent(id)}/members/${memberKind}/${encodeURIComponent(memberId)}`,
    { method: 'DELETE' },
  )
}

/** 团队通讯流水；不传收件人时读全团队（后端只放行 active 成员）。 */
export function listTeamInbox(
  id: string,
  to?: { memberKind: AgentTeamMemberKind; memberId: string },
): Promise<{ entries: AgentTeamInboxEntry[] }> {
  const params = new URLSearchParams()
  if (to) {
    params.set('toMemberKind', to.memberKind)
    params.set('toMemberId', to.memberId)
  }
  const query = params.toString()
  return request(`/api/agent-teams/${encodeURIComponent(id)}/inbox${query ? `?${query}` : ''}`)
}

/** 一次派单的返回：成功写回的条目 id，或失败/跳过的原因（永远不静默）。 */
interface TeamDispatchResult {
  /**
   * `pending` = 已交给智能体、它正在后台跑（2026-12-08 起服务端不再把长任务压在请求里）。
   * 回复会在几十秒内以它的名义落进时间线，调用方应当轮询 inbox 取回。
   */
  state: 'pending' | 'completed' | 'failed' | 'skipped'
  entryId?: string
  error?: string
  reason?: string
}

/**
 * 发一条团队消息。幂等键由调用方生成：同一条重试不应发第二条。
 *
 * `dispatch=true` = 让收件智能体立刻执行这条正文（2026-12-08）：服务端受理后立即回
 * `dispatch.state='pending'`，真实执行在后台跑、回复由它以自己名义写回收件箱。
 * 因此这条请求不再需要分钟级超时——超过 30 秒还没受理，就是服务端有问题，早点报错更好。
 */
export function sendTeamMessage(
  id: string,
  input: {
    toMemberKind: AgentTeamMemberKind
    toMemberId: string
    text: string
    idempotencyKey: string
    dispatch?: boolean
  },
): Promise<{
  entry: AgentTeamInboxEntry
  duplicated: boolean
  dispatch?: TeamDispatchResult
}> {
  return request(`/api/agent-teams/${encodeURIComponent(id)}/inbox`, {
    method: 'POST',
    body: JSON.stringify({
      // 公共接口要求带 fromMember 字段；服务层只认当前登录人做发件人，
      // 这里传占位值，不冒充任何具体用户，也不影响落库的发件人身份。
      fromMember: { memberKind: 'human', memberId: 'self' },
      toMember: { memberKind: input.toMemberKind, memberId: input.toMemberId },
      kind: 'message',
      payload: { text: input.text },
      idempotencyKey: input.idempotencyKey,
      dispatch: input.dispatch === true,
    }),
  })
}

/** 全队研讨的受理结果：pending 表示后台两轮接力已启动，回复会逐条落进团队通讯。 */
interface TeamDiscussionResult {
  discussion?: {
    state: 'pending' | 'skipped' | 'failed'
    reason?: string
    agents?: number
    rounds?: number
  }
}

/**
 * 把一条任务交给全队智能体做两轮研讨（2026-12-17 立）。
 * 第 1 轮各自独立产出，服务端汇总后第 2 轮带着摘要接力；受理即返回，回复后台写入通讯。
 */
export function discussTeam(
  id: string,
  input: { text: string; idempotencyKey: string },
): Promise<TeamDiscussionResult> {
  return request(`/api/agent-teams/${encodeURIComponent(id)}/discuss`, {
    method: 'POST',
    body: JSON.stringify({ text: input.text, idempotencyKey: input.idempotencyKey }),
  })
}

/** 把指定一条团队通讯标为已读。 */
export function markTeamInboxRead(id: string, entryId: string): Promise<AgentTeamInboxEntry> {
  return request(
    `/api/agent-teams/${encodeURIComponent(id)}/inbox/${encodeURIComponent(entryId)}/read`,
    { method: 'POST' },
  )
}

/** 一次把投给自己的未读清空，返回实际清掉的条数。 */
export function markAllTeamInboxRead(id: string): Promise<{ marked: number }> {
  return request(`/api/agent-teams/${encodeURIComponent(id)}/inbox/read-all`, { method: 'POST' })
}

/** AT6-P2-04 运行观测快照：在线席位 / 吞吐 / p50-p95-p99 / 积压 / 死信。 */
export function getAgentTeamObservability(
  windowSec?: number,
): Promise<AgentTeamObservabilitySnapshot> {
  const query = windowSec ? `?windowSec=${encodeURIComponent(String(windowSec))}` : ''
  return request(`/api/agent-teams/observability${query}`)
}

/** AT6-P2-01 团队树视图：当前团队 + 直接下级团队。 */
export function getAgentTeamTree(id: string): Promise<AgentTeamTreeView> {
  return request(`/api/agent-teams/${encodeURIComponent(id)}/tree`)
}

/** AT6-P2-01 全树广播：仅本团队 lead 可发，幂等键由调用方生成。 */
export function broadcastAgentTeamTree(
  id: string,
  input: { text: string; idempotencyKey: string },
): Promise<AgentTeamTreeBroadcastResult> {
  return request(`/api/agent-teams/${encodeURIComponent(id)}/broadcast-tree`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 产物转交（2026-01-02 补原生入口）：POST /api/agent-teams/:id/handoffs。
 * 发件人省略时由后端按当前登录人补齐；sha256 省略时后端对同一文件现算并写进回执。
 */
export function handoffAgentTeam(
  id: string,
  input: {
    artifactPath: string
    toMember: { memberKind: 'agent' | 'human'; memberId: string }
    sha256?: string
    fromMember?: { memberKind: 'agent' | 'human'; memberId: string }
    idempotencyKey: string
  },
): Promise<AgentTeamInboxEntry> {
  return request(`/api/agent-teams/${encodeURIComponent(id)}/handoffs`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}
