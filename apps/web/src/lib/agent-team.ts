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

export type AgentTeamStatus = 'active' | 'dissolved'
export type AgentTeamMemberKind = 'agent' | 'human'
export type AgentTeamRole = 'lead' | 'member'
export type AgentTeamInboxKind = 'message' | 'handoff' | 'system'

export interface AgentTeam {
  id: string
  ownerId: string
  name: string
  status: AgentTeamStatus
  createdAt: string
  dissolvedAt: string | null
}

export interface AgentTeamMember {
  id: string
  teamId: string
  memberKind: AgentTeamMemberKind
  memberId: string
  role: AgentTeamRole
  joinedAt: string
  leftAt: string | null
}

export interface AgentTeamView {
  team: AgentTeam
  members: AgentTeamMember[]
}

export interface AgentTeamListRow {
  team: AgentTeam
  memberCount: number
}

/** 收件箱条目：文本消息、产物转交（handoff）、系统消息三种都落在这张表。 */
export interface AgentTeamInboxEntry {
  id: string
  teamId: string
  fromMemberKind: AgentTeamMemberKind
  fromMemberId: string
  toMemberKind: AgentTeamMemberKind
  toMemberId: string
  kind: AgentTeamInboxKind
  payload: Record<string, unknown>
  readAt: string | null
  createdAt: string
}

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
export interface TeamDispatchResult {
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
