// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 团队消息 → 真正派单（2026-12-08 立）。
 *
 * 此前 `sendInbox` 只落库：给某个智能体发一句话，它不会动。要把"团队"从能聊推进到能干活，
 * 缺的就是这一格 —— 拿团队成员的 agentId 去单聊入口起一次真实执行，再把回复写回同一条时间线。
 *
 * 三条边界（都在这里固定，不由调用方传）：
 * - 执行面只有一个：ai-service 的单智能体入口 `/api/v1/ai/master/agents/{id}/chat`（人格取注册表、
 *   工具包固定为 subagent 包，不能改注册表、不能再派单）。API 不自己拼 LLM 调用。
 * - 回复恒以该智能体的名义写回人类收件箱，键为 `dispatch:<来源条目>`；重复触发由幂等键挡住。
 * - 失败不静默：写一条 kind='system' 的失败说明回同一条时间线，并把原因带回 HTTP 响应。
 */

import type { FastifyRequest } from 'fastify'
import { signAccessToken } from '@ihui/auth'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { agentTeamService } from './agent-team-service.js'

/** 单次派单的执行上限（等响应头）。与前端 130s 相互留 10s 余量。 */
const DISPATCH_TIMEOUT_MS = 120_000

/** 写回收件箱的正文上限：与收件箱列表渲染的承载量对齐，超出截断并留标记。 */
const MAX_REPLY_CHARS = 20_000

export type TeamDispatchState = 'completed' | 'failed'

export interface TeamDispatchOutcome {
  state: TeamDispatchState
  /** 写回条目的 id；失败时也有（失败说明本身是一条条目） */
  entryId?: string
  error?: string
}

export interface TeamDispatchInput {
  request: FastifyRequest | null
  /** 调用方已抓下来的 Authorization 头（后台执行时 request 已结束，不能再从它身上取） */
  authHeader?: string
  actorUserId: string
  teamId: string
  agentId: string
  /** 派单正文（人类发的那句话） */
  text: string
  /** 触发本次派单的来源条目 id，用于幂等键与回溯 */
  sourceEntryId: string
}

interface ChatBody {
  code?: number
  message?: string
  detail?: unknown
  data?: { final_response?: unknown }
}

function readErrorDetail(body: ChatBody | null, status: number): string {
  if (body) {
    if (typeof body.detail === 'string' && body.detail.trim()) return body.detail.trim()
    if (typeof body.message === 'string' && body.message.trim()) return body.message.trim()
  }
  return `执行入口返回 HTTP ${status}`
}

async function writeFailure(
  input: TeamDispatchInput,
  reason: string,
): Promise<TeamDispatchOutcome> {
  try {
    const written = await agentTeamService.appendAgentReply(input.teamId, {
      agentId: input.agentId,
      toUserId: input.actorUserId,
      text: `派单没有跑完：${reason}`,
      idempotencyKey: `dispatch:${input.sourceEntryId}`,
      dispatchOf: input.sourceEntryId,
      failed: true,
    })
    return { state: 'failed', entryId: written.entry.id, error: reason }
  } catch {
    // 连失败说明都写不进去（团队已解散等）：不回写，但仍把真实原因带回调用方，不静默。
    return { state: 'failed', error: reason }
  }
}

/**
 * 把一条已落库的团队消息派给收件智能体执行，并把结果写回收件箱。
 * 只由服务端调用；`actorUserId` 是触发派单的人类成员（回复就投递到他自己的收件箱）。
 */
export async function dispatchTeamMessage(input: TeamDispatchInput): Promise<TeamDispatchOutcome> {
  const message = input.text.trim()
  if (!message) return writeFailure(input, '消息为空，没有可执行的内容')

  // 同一智能体在同一团队里保持同一条会话线：它记得上一轮派给它的事。
  const sessionId = `team-${input.teamId}-${input.agentId}`

  // 派单用哪个模型由部署面决定（TEAM_DISPATCH_MODEL），缺省不传、跟随 ai-service 自己的默认。
  // 存在的理由：ai-service 的默认是**进程启动时**读的 env，换默认要重启它；而派单这条腿
  // 归 API 管，能就地改一个变量。中继失效时（key 401 / api_base 指向已停的本机端口），
  // 至少团队派单仍可切到可用的免费通道，不至于整条链恒 503。
  const dispatchModel = process.env.TEAM_DISPATCH_MODEL?.trim()

  let response: Response
  try {
    // 后台执行时这次 HTTP 请求早已结束，request 上的凭据不能再依赖（实测会 401 Authentication required）：
    // 调用方在受理那一刻就把 Authorization 抓成字符串传进来；万一没抓到（浏览器只带 cookie 的路径），
    // 就现场按触发人 userId 签一张短票据 —— 主体必须是 UUID，ai-service 的工具链会拿它回打 API，
    // 换成系统主体（sub=system-worker）会被"Verified UUID principal required"挡下。
    let authHeader = input.authHeader?.trim() || input.request?.headers.authorization
    if (!authHeader) {
      const token = await signAccessToken({
        userId: input.actorUserId,
        phone: '',
        familyId: `team-${input.teamId}`,
        roleId: 0,
      })
      authHeader = `Bearer ${token}`
    }
    response = await aiServiceFetch(
      null,
      `/api/v1/ai/master/agents/${encodeURIComponent(input.agentId)}/chat`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(authHeader ? { Authorization: authHeader } : {}),
        },
        body: JSON.stringify({
          message,
          session_id: sessionId,
          max_iterations: 4,
          ...(dispatchModel ? { model: dispatchModel } : {}),
        }),
        timeoutMs: DISPATCH_TIMEOUT_MS,
      },
    )
  } catch (err) {
    const reason = err instanceof Error ? err.message : '执行入口不可达'
    return writeFailure(input, `连接执行入口失败（${reason}）`)
  }

  let body: ChatBody | null = null
  try {
    body = (await response.json()) as ChatBody
  } catch {
    body = null
  }

  if (!response.ok || !body || body.code !== 0) {
    return writeFailure(input, readErrorDetail(body, response.status))
  }

  const rawReply = typeof body.data?.final_response === 'string' ? body.data.final_response.trim() : ''
  if (!rawReply) return writeFailure(input, '智能体返回了空回复')

  const text =
    rawReply.length > MAX_REPLY_CHARS
      ? `${rawReply.slice(0, MAX_REPLY_CHARS)}\n\n（回复过长，已截断）`
      : rawReply

  try {
    const written = await agentTeamService.appendAgentReply(input.teamId, {
      agentId: input.agentId,
      toUserId: input.actorUserId,
      text,
      idempotencyKey: `dispatch:${input.sourceEntryId}`,
      dispatchOf: input.sourceEntryId,
      sessionId,
    })
    return { state: 'completed', entryId: written.entry.id }
  } catch (err) {
    const reason = err instanceof Error ? err.message : '回复写回收件箱失败'
    return { state: 'failed', error: `执行完成但回复没有写回：${reason}` }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
