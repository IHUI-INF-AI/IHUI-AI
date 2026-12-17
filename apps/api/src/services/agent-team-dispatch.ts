// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 团队消息 → 真正派单（2026-12-08 立；2026-12-17 补全队两轮研讨）。
 *
 * 此前 `sendInbox` 只落库：给某个智能体发一句话，它不会动。要把"团队"从能聊推进到能干活，
 * 缺的就是这一格 —— 拿团队成员的 agentId 去单聊入口起一次真实执行，再把回复写回同一条时间线。
 *
 * 三条边界（都在这里固定，不由调用方传）：
 * - 执行面只有一个：ai-service 的单智能体入口 `/api/v1/ai/master/agents/{id}/chat`（人格取注册表、
 *   工具包固定为 subagent 包，不能改注册表、不能再派单）。API 不自己拼 LLM 调用。
 * - 回复恒以该智能体的名义写回人类收件箱，键为 `dispatch:<来源条目>`；重复触发由幂等键挡住。
 * - 失败不静默：写一条 kind='system' 的失败说明回同一条时间线，并把原因带回 HTTP 响应。
 *
 * 全队两轮研讨（`dispatchTeamDiscussion`）复用同一条执行面：
 * - 第 1 轮：任务原文同时交给队内每个智能体，各自按自己岗位独立产出；
 * - 汇总：把第 1 轮成功回复按「成员 1/2/...」压成摘要，回传给每个成员；
 * - 第 2 轮：成员带着摘要接力 —— 接续别人没做完的、补充不同意见或交接下一步，不重复劳动。
 * 每轮回复逐条以该智能体名义写回人类收件箱，界面轮询时能边跑边看到谁交了卷。
 */

import type { FastifyRequest } from 'fastify'
import { signAccessToken } from '@ihui/auth'
import { aiServiceFetch } from '../utils/ai-service-fetch.js'
import { agentTeamService } from './agent-team-service.js'

/** 单次派单的执行上限（等响应头）。与前端 130s 相互留 10s 余量。 */
const DISPATCH_TIMEOUT_MS = 120_000

/** 写回收件箱的正文上限：与收件箱列表渲染的承载量对齐，超出截断并留标记。 */
const MAX_REPLY_CHARS = 20_000

/** 全队研讨最多同时拉几个智能体（与定时任务/团队编排的 9 人上限对齐，防一次点爆成本）。 */
export const MAX_DISCUSSION_AGENTS = 9

/** 全队研讨默认轮数：两轮刚好让摘要回传并产生接力，再多轮会成倍拉长等待。 */
export const DISCUSSION_ROUNDS = 2

/** 写值班汇报的超时上限：汇报是收尾增强项，失败不能拖住研讨结果返回。 */
const REPORT_TIMEOUT_MS = 15_000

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

export interface TeamDiscussionInput {
  request: FastifyRequest | null
  authHeader?: string
  actorUserId: string
  teamId: string
  /** 队内参与研讨的智能体 id（顺序即回复摘要里的「成员 1/2/...」编号） */
  agentIds: string[]
  /** 人类下发的研讨任务正文 */
  text: string
  /** 来源条目 id（人类自己收件箱里那条全队任务），用于幂等键与回溯 */
  sourceEntryId: string
  /** 讨论轮数，缺省 2；夹在 1..2 */
  rounds?: number
}

export interface TeamDiscussionOutcome {
  state: TeamDispatchState
  rounds: number
  agentCount: number
  /** 两轮合计成功写回的回复条数 */
  replies: number
  /** 研讨结束后自动写回时间线的汇总条目 id（写汇总失败时缺省，但不把已完成的研讨判失败） */
  summaryEntryId?: string
  error?: string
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

/** 取调用凭据：优先抓下来的 Authorization，其次请求头，最后按触发人 userId 现签短票据。 */
async function resolveAuthHeader(input: {
  request: FastifyRequest | null
  authHeader?: string
  actorUserId: string
  teamId: string
}): Promise<string> {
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
  return authHeader
}

interface AgentCallResult {
  ok: boolean
  text: string
  error: string
}

/** 调一次单智能体执行入口；不写库、不抛异常，把成功正文或失败原因原样带回。 */
async function callAgentChat(
  agentId: string,
  message: string,
  sessionId: string,
  authHeader: string,
): Promise<AgentCallResult> {
  // 派单用哪个模型由部署面决定（TEAM_DISPATCH_MODEL），缺省不传、跟随 ai-service 自己的默认。
  // 存在的理由：ai-service 的默认是**进程启动时**读的 env，换默认要重启它；而派单这条腿
  // 归 API 管，能就地改一个变量。中继失效时（key 401 / api_base 指向已停的本机端口），
  // 至少团队派单仍可切到可用的免费通道，不至于整条链恒 503。
  const dispatchModel = process.env.TEAM_DISPATCH_MODEL?.trim()

  let response: Response
  try {
    response = await aiServiceFetch(
      null,
      `/api/v1/ai/master/agents/${encodeURIComponent(agentId)}/chat`,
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
    return { ok: false, text: '', error: `连接执行入口失败（${reason}）` }
  }

  let body: ChatBody | null = null
  try {
    body = (await response.json()) as ChatBody
  } catch {
    body = null
  }

  if (!response.ok || !body || body.code !== 0) {
    return { ok: false, text: '', error: readErrorDetail(body, response.status) }
  }

  const rawReply =
    typeof body.data?.final_response === 'string' ? body.data.final_response.trim() : ''
  if (!rawReply) return { ok: false, text: '', error: '智能体返回了空回复' }

  const text =
    rawReply.length > MAX_REPLY_CHARS
      ? `${rawReply.slice(0, MAX_REPLY_CHARS)}\n\n（回复过长，已截断）`
      : rawReply
  return { ok: true, text, error: '' }
}

async function writeFailure(
  input: Pick<TeamDispatchInput, 'actorUserId' | 'teamId' | 'agentId' | 'sourceEntryId'>,
  reason: string,
  idempotencyKey = `dispatch:${input.sourceEntryId}`,
): Promise<TeamDispatchOutcome> {
  try {
    const written = await agentTeamService.appendAgentReply(input.teamId, {
      agentId: input.agentId,
      toUserId: input.actorUserId,
      text: `派单没有跑完：${reason}`,
      idempotencyKey,
      dispatchOf: input.sourceEntryId,
      failed: true,
    })
    return { state: 'failed', entryId: written.entry.id, error: reason }
  } catch {
    // 连失败说明都写不进去（团队已解散等）：不回写，但仍把真实原因带回调用方，不静默。
    return { state: 'failed', error: reason }
  }
}

async function writeReply(
  input: Pick<TeamDispatchInput, 'actorUserId' | 'teamId' | 'agentId' | 'sourceEntryId'>,
  text: string,
  idempotencyKey: string,
  sessionId: string,
): Promise<{ entryId?: string; error?: string }> {
  try {
    const written = await agentTeamService.appendAgentReply(input.teamId, {
      agentId: input.agentId,
      toUserId: input.actorUserId,
      text,
      idempotencyKey,
      dispatchOf: input.sourceEntryId,
      sessionId,
    })
    return { entryId: written.entry.id }
  } catch (err) {
    const reason = err instanceof Error ? err.message : '回复写回收件箱失败'
    return { error: `执行完成但回复没有写回：${reason}` }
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
  let authHeader: string
  try {
    authHeader = await resolveAuthHeader(input)
  } catch (err) {
    const reason = err instanceof Error ? err.message : '签发调用凭据失败'
    return writeFailure(input, `签发调用凭据失败（${reason}）`)
  }

  const result = await callAgentChat(input.agentId, message, sessionId, authHeader)
  if (!result.ok) return writeFailure(input, result.error)

  const written = await writeReply(input, result.text, `dispatch:${input.sourceEntryId}`, sessionId)
  if (written.error) return { state: 'failed', error: written.error }
  return { state: 'completed', entryId: written.entryId }
}

/** 把上一轮成功回复压成可回传的摘要；按成员编号展示，避免把长 UUID 塞进提示词。 */
function buildRoundSummary(replies: Array<{ label: string; text: string }>): string {
  const perReply = 1500
  const totalBudget = 12000
  const parts: string[] = []
  let used = 0
  for (const reply of replies) {
    const snippet =
      reply.text.length > perReply ? `${reply.text.slice(0, perReply)}\n（已截断）` : reply.text
    const block = `【${reply.label}】\n${snippet}`
    if (used + block.length > totalBudget) break
    parts.push(block)
    used += block.length
  }
  return parts.join('\n\n')
}

/** 第 2 轮提示词：保留原任务 + 上一轮全队摘要 + 明确的接力要求。 */
export function buildDiscussionRoundPrompt(
  original: string,
  summary: string,
  round: number,
): string {
  return [
    original,
    '',
    `【上一轮全队结论摘要（第 ${round - 1} 轮）】`,
    summary || '（上一轮没有可用回复）',
    '',
    `这是第 ${round} 轮团队研讨：请先看其他成员上一轮的结论，接续别人没做完的事、补充不同意见或交接下一步，不要重复别人已经说过的内容。回复要能直接用于推进任务，并写清下一步交给谁。`,
  ].join('\n')
}

/** 全队研讨收尾摘要：一眼看清几轮、几人、最终结论要点，给人和总管 list_inbox 共用。 */
export function buildDiscussionDigest(
  rounds: number,
  agentCount: number,
  replyCount: number,
  finalReplies: Array<{ label: string; text: string }>,
): string {
  const lines = [
    `全队研讨汇总：${rounds} 轮 · ${agentCount} 名成员 · 共写回 ${replyCount} 条回复。`,
  ]
  if (finalReplies.length === 0) {
    lines.push('', '最终结论：（没有可用回复）')
    return lines.join('\n')
  }
  lines.push('', '最终结论摘要：')
  const perReply = 600
  const totalBudget = 8000
  let used = 0
  for (const reply of finalReplies) {
    const snippet =
      reply.text.length > perReply ? `${reply.text.slice(0, perReply)}\n（已截断）` : reply.text
    const block = `【${reply.label}】${snippet}`
    if (used + block.length > totalBudget) {
      lines.push('（其余成员结论较长，完整正文见上方各自回复）')
      break
    }
    lines.push(block)
    used += block.length
  }
  return lines.join('\n')
}

function compactTask(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > 120 ? `${clean.slice(0, 120)}…` : clean
}

export interface DiscussionReportInput {
  ok: boolean
  task: string
  rounds: number
  agentCount: number
  replies: number
  finalReplies?: Array<{ label: string; text: string }>
  error?: string
}

/** 写进总管值班汇报的正文：控制长度，让值班汇报摘要一眼能看清结论。 */
export function buildDiscussionReportText(input: DiscussionReportInput): string {
  const task = compactTask(input.task)
  if (!input.ok) {
    const reason = (input.error || '未知原因').replace(/\s+/g, ' ').trim()
    return [
      `全队研讨没跑成：${reason}`,
      `任务「${task}」：${input.rounds} 轮、${input.agentCount} 名成员，没写出可用回复。`,
      '失败说明已写进协作团队通讯；完整过程在协作团队里能看。',
    ].join('\n')
  }
  const lines = [
    '全队研讨收口了（completed）。',
    `任务「${task}」：${input.rounds} 轮研讨、${input.agentCount} 名成员、共写回 ${input.replies} 条回复。`,
  ]
  let used = 0
  for (const reply of input.finalReplies ?? []) {
    const clean = reply.text.replace(/\s+/g, ' ').trim()
    const cut = clean.length > 300 ? `${clean.slice(0, 300)}…` : clean
    const block = `【${reply.label}】${cut}`
    if (used + block.length > 1800) break
    lines.push(block)
    used += block.length
  }
  lines.push('', '完整成员回复与汇总在协作团队通讯里能看。')
  return lines.join('\n')
}

/** 全队研讨收口后写一条总管值班汇报（+ 绑定 IM 推送）；失败静默，不影响研讨结果。 */
async function postDiscussionReport(input: {
  authHeader: string
  actorUserId: string
  teamId: string
  sourceEntryId: string
  ok: boolean
  task: string
  rounds: number
  agentCount: number
  replies: number
  finalReplies?: Array<{ label: string; text: string }>
  error?: string
}): Promise<boolean> {
  let title = '全队研讨'
  try {
    const view = await agentTeamService.getTeam(input.actorUserId, input.teamId)
    const name = view.team.name?.trim()
    if (name) title = `全队研讨 · ${name}`.slice(0, 120)
  } catch {
    // 团队已解散或读不到名字时仍用通用标题回报，不丢这条结果。
  }
  try {
    const response = await aiServiceFetch(null, '/api/v1/ai/master/chat/reports', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        Authorization: input.authHeader,
      },
      body: JSON.stringify({
        title,
        text: buildDiscussionReportText(input),
        source: 'team_discussion',
        metadata: {
          teamId: input.teamId,
          sourceEntryId: input.sourceEntryId,
          ok: input.ok,
          rounds: input.rounds,
          agentCount: input.agentCount,
          replies: input.replies,
        },
        push_im: true,
        // 研讨成功收口后让总管在后台先想一步（只写建议回报，不自动调工具以免循环派活）。
        auto_followup: input.ok,
      }),
      timeoutMs: REPORT_TIMEOUT_MS,
    })
    return response.ok
  } catch {
    return false
  }
}

/**
 * 全队两轮研讨：把同一个任务交给队内每个智能体，第 1 轮各自产出，汇总后第 2 轮带着摘要接力。
 * 所有回复都以各自智能体名义写回人类收件箱；单次失败不拖垮全队。
 */
export async function dispatchTeamDiscussion(
  input: TeamDiscussionInput,
): Promise<TeamDiscussionOutcome> {
  const message = input.text.trim()
  const agentIds = Array.from(new Set(input.agentIds.filter(Boolean))).slice(
    0,
    MAX_DISCUSSION_AGENTS,
  )
  const rounds = Math.min(
    DISCUSSION_ROUNDS,
    Math.max(1, Math.floor(input.rounds ?? DISCUSSION_ROUNDS)),
  )
  if (!message) {
    return {
      state: 'failed',
      rounds: 0,
      agentCount: agentIds.length,
      replies: 0,
      error: '任务正文为空',
    }
  }
  if (agentIds.length === 0) {
    return {
      state: 'failed',
      rounds: 0,
      agentCount: 0,
      replies: 0,
      error: '团队里没有可参与研讨的智能体',
    }
  }

  let authHeader: string
  try {
    authHeader = await resolveAuthHeader(input)
  } catch (err) {
    const reason = err instanceof Error ? err.message : '签发调用凭据失败'
    return { state: 'failed', rounds: 0, agentCount: agentIds.length, replies: 0, error: reason }
  }

  let replies = 0
  let totalPlanned = 0
  let lastRoundReplies: Array<{ label: string; text: string }> = []
  let finalReplies: Array<{ label: string; text: string }> = []
  let completedRounds = 0

  for (let round = 1; round <= rounds; round += 1) {
    const summary = round === 1 ? '' : buildRoundSummary(lastRoundReplies)
    const prompts = agentIds.map((agentId, index) => ({
      agentId,
      index,
      message:
        round === 1
          ? `${message}\n\n（这是全队研讨第 1 轮：先按你的岗位独立给出可执行方案，下一轮会带着全队摘要继续接力。）`
          : buildDiscussionRoundPrompt(message, summary, round),
    }))
    totalPlanned = prompts.length

    const outcomes = await Promise.all(
      prompts.map(async (item) => {
        const label = `成员 ${item.index + 1}`
        const sessionId = `team-${input.teamId}-${item.agentId}`
        const replyKey = `dispatch:${input.sourceEntryId}:r${round}:a${item.index}`
        const result = await callAgentChat(item.agentId, item.message, sessionId, authHeader)
        const ref = {
          actorUserId: input.actorUserId,
          teamId: input.teamId,
          agentId: item.agentId,
          sourceEntryId: input.sourceEntryId,
        }
        if (!result.ok) {
          await writeFailure(ref, result.error, replyKey)
          return { label, agentId: item.agentId, ok: false, text: '' }
        }
        const written = await writeReply(ref, result.text, replyKey, sessionId)
        if (written.error) {
          // 回复写不进去时至少保留一条失败说明，和普通派单同样不静默。
          await writeFailure(ref, written.error, `${replyKey}:failed`)
          return { label, agentId: item.agentId, ok: false, text: '' }
        }
        return { label, agentId: item.agentId, ok: true, text: result.text }
      }),
    )

    const succeeded = outcomes.filter(
      (item): item is { label: string; agentId: string; ok: true; text: string } => item.ok,
    )
    replies += succeeded.length
    lastRoundReplies = succeeded.map((item) => ({ label: item.label, text: item.text }))
    if (lastRoundReplies.length > 0) {
      finalReplies = lastRoundReplies
      completedRounds = round
    }
    // 一轮全挂就没有可回传的摘要，继续下一轮只会空转。
    if (lastRoundReplies.length === 0) break
  }

  if (replies === 0) {
    const reason = `全队 ${totalPlanned} 次执行都没有产出回复`
    await postDiscussionReport({
      authHeader,
      actorUserId: input.actorUserId,
      teamId: input.teamId,
      sourceEntryId: input.sourceEntryId,
      ok: false,
      task: message,
      rounds,
      agentCount: agentIds.length,
      replies: 0,
      error: reason,
    })
    return {
      state: 'failed',
      rounds,
      agentCount: agentIds.length,
      replies: 0,
      error: `${reason}，失败说明已写进团队通讯`,
    }
  }

  // 研讨结束自动把最终结论压成一条系统汇总写回时间线：人不用翻十几条回复，总管也不用自己拼。
  let summaryEntryId: string | undefined
  try {
    const digest = buildDiscussionDigest(
      completedRounds || rounds,
      agentIds.length,
      replies,
      finalReplies,
    )
    const summary = await agentTeamService.appendTeamSummary(input.teamId, {
      toUserId: input.actorUserId,
      text: digest,
      idempotencyKey: `discussion-summary:${input.sourceEntryId}`,
      discussionOf: input.sourceEntryId,
    })
    summaryEntryId = summary.entry.id
  } catch {
    // 汇总写不进去不影响已经完成的研讨与已写回的回复，只是少一条小结。
  }

  // 再写一条总管值班汇报：团队屏、值班汇报收件箱和绑定 IM 都能收到这次研讨结果，
  // 人不用守着团队屏等；写汇报失败不回滚已经完成的研讨。
  await postDiscussionReport({
    authHeader,
    actorUserId: input.actorUserId,
    teamId: input.teamId,
    sourceEntryId: input.sourceEntryId,
    ok: true,
    task: message,
    rounds: completedRounds || rounds,
    agentCount: agentIds.length,
    replies,
    finalReplies,
  })

  return {
    state: 'completed',
    rounds,
    agentCount: agentIds.length,
    replies,
    ...(summaryEntryId ? { summaryEntryId } : {}),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
