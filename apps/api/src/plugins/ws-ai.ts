// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync, FastifyRequest } from 'fastify';


import fp from 'fastify-plugin';

import { randomUUID } from 'node:crypto';

import { wsAuth, WS_CLOSE, WsUserConnectionLimiter, WsRateLimiter } from './ws-helpers.js';

import { cloneTimbre } from '../routes/ai-vendors.js';

import { getWsAutoRecoveryManager } from './ws-auto-recovery.js';

import { aiServiceFetch, aiServiceFetchStream } from '../utils/ai-service-fetch.js';

import { toUserFriendlyMessage } from '@ihui/shared';

import { logger } from '../utils/logger.js';

import { DEFAULT_MAX_COMPLETION_TOKENS, readMaxCompletionTokens, reserveLlmPoints, settleLlmPointsUsage } from '../services/ai-points-billing.js';

import { releasePointsHold } from '../services/points-service.js';

import { estimateTokens } from '../services/context-manager-service.js';

import { resolveDefaultChatModel } from '../utils/retired-providers.js';

import { findAgentByAgentId } from '../db/agents-queries.js';

import { db } from '../db/index.js';

import { agentChatHistory } from '@ihui/database';

import { sendWsJson as send, touchActivity } from './ws-helpers.js';

import {
  PaidChannelNotAuthorizedError,
  assertPaidChannelRequestAllowed,
  isPaidChannelRequestAllowed,
  paidChannelDeniedResponse,
} from '../services/ai-paid-channel-policy.js';

/** WebSocket 允许把单次同意短票放在 query.paid_consent（浏览器 WS 不能自定义请求头）。 */
function wsPaidRequest(request: FastifyRequest | null, userId: string) {
  const query = (request?.query as Record<string, unknown> | undefined) ?? {};
  const candidate =
    typeof query.paid_consent === 'string'
      ? query.paid_consent
      : typeof query.x_ihui_paid_consent === 'string'
        ? query.x_ihui_paid_consent
        : '';
  return {
    userId,
    headers: candidate
      ? { ...(request?.headers ?? {}), 'x-ihui-paid-consent': candidate }
      : (request?.headers ?? {}),
  };
}

/** 付费拦截异常转成 WS 结构化错误字段，便于前端弹确认弹窗。 */
function paidDeniedFields(e: unknown): Record<string, unknown> {
  if (e instanceof PaidChannelNotAuthorizedError) {
    return {
      errorCode: e.code,
      providerCode: e.providerCode,
      modelId: e.modelId,
    };
  }
  return {};
}


/**
 * 积分预检异常统一降级:只打日志、返回 null,由调用方继续走 fail-closed 的 503 分支。
 * 收成 helper 是为了让「预检异常不阻塞主流程」这一处置只有一处实现(守门 182 的 catch 口径同样受益)。
 */
async function reservePointsOrNull(
  server: FastifyRequest['server'],
  args: Parameters<typeof reserveLlmPoints>[0],
  userId: string,
  label: string,
  provider?: string,
): Promise<Awaited<ReturnType<typeof reserveLlmPoints>> | null> {
  return reserveLlmPoints(args).catch((e: unknown) => {
    server.log.error({ err: e, userId, ...(provider ? { provider } : {}) }, label)
    return null
  })
}

/** 积分占用释放的静默处置:失败不影响主流程,也不把异常抛回 WS 循环。 */
function releasePointsHoldQuietly(args: Parameters<typeof releasePointsHold>[0]): void {
  void releasePointsHold(args).catch(() => undefined)
}

/** 读取上游错误正文的兜底:读不到就当空串,调用方只看 status + 截断正文。 */
function readTextOrEmpty(resp: { text(): Promise<string> }): Promise<string> {
  return resp.text().catch(() => '')
}

/**
 * 2026-11-28 完全弃用 Agent：本地执行模式的对话历史。
 * 按 `${userId}:${botId}` 维护最近 24 条消息（进程内），不再依赖 Agent 的 auto_save_history。
 */
const localChatHistories = new Map<
  string,
  Array<{ role: 'user' | 'assistant'; content: string }>
>()

const DASHSCOPE_TTS =
  'https://dashscope.aliyuncs.com/api/v1/services/aigc/text2audio/audio-synthesis'

/** 免费 TTS 的 DashScope voice → edge-tts voice 映射(未知 voice 用晓晓)。 */
const FREE_TTS_VOICE_MAP: Record<string, string> = {
  longxiaochun: 'zh-CN-XiaoxiaoNeural',
  longxiaoxia: 'zh-CN-YunxiNeural',
  longchuan: 'zh-CN-YunyangNeural',
  aria: 'en-US-AriaNeural',
  guy: 'en-US-GuyNeural',
}

/**
 * TTS 合成(2026-09-01 免费化改造):免费 edge-tts 优先(经 ai-service /api/voice/tts,
 * 零 key 零成本,用户决策),失败时降级 DashScope(需 DASHSCOPE_API_KEY 配置)。
 *
 * 2026-11-08(AIS-092 收口后的连带修复):`/api/voice/tts` 已移出 jwt 白名单并要求
 * 已验证主体(`require_request_user_id`)。此前这里用裸 `fetch` 直连、不带任何凭证,
 * **原来是靠该端点匿名可达才通的**;端点收口后必然 401,而失败又被 catch 静默吞掉、
 * 直接落到 DashScope —— 线上看起来一切正常,实际免费引擎整段不可用。
 *
 * 修法:改走 `aiServiceFetch`(仓内既有服务间调用入口,webSocket 场景自动注入由共享
 * `JWT_SECRET` 现签的系统服务凭证)。不退回匿名放行,也不硬编码 token。
 * 降级策略显式化:任何免费引擎失败都先打结构化告警(带错误码/状态码/userId/降级去向),
 * 再判定是否降级;`DASHSCOPE_API_KEY` 未配置时按失败抛出,不静默返回空音频。
 */
type TtsCallContext = {
  userId: string
  /** 用于 aiServiceFetch 解析 traceparent 与注入服务凭证(WS 场景读 query.token)。 */
  request: FastifyRequest | null
}

/** 免费引擎失败原因码(结构化日志的稳定字段,告警按它聚合)。 */
type TtsFreeEngineFailureCode =
  | 'TTS_FREE_ENGINE_AUTH_FAILED'
  | 'TTS_FREE_ENGINE_UNAVAILABLE'
  | 'TTS_FREE_ENGINE_UNREACHABLE'
  | 'TTS_FREE_ENGINE_BAD_PAYLOAD'

async function synthesizeTTS(
  text: string,
  voice: string,
  signal: AbortSignal | undefined,
  ctx: TtsCallContext,
): Promise<Buffer> {
  let freeFailureCode: TtsFreeEngineFailureCode | null = null
  let freeFailureDetail = ''

  // 1. 免费 TTS 优先(edge-tts,经 ai-service;凭证由 aiServiceFetch 注入)
  try {
    const freeVoice = FREE_TTS_VOICE_MAP[voice] ?? 'zh-CN-XiaoxiaoNeural'
    const resp = await aiServiceFetch(ctx.request, '/api/voice/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voice: freeVoice, rate: '+0%' }),
      signal,
    })
    if (resp.ok) {
      const ct = resp.headers.get('content-type') ?? ''
      if (ct.includes('audio')) {
        return Buffer.from(await resp.arrayBuffer())
      }
      freeFailureCode = 'TTS_FREE_ENGINE_BAD_PAYLOAD'
      freeFailureDetail = `status=200 content-type=${ct || '空'}`
    } else {
      // 401/403 = 服务间凭证缺失/过期/错误;其余按引擎不可用。两种都不得静默。
      freeFailureCode =
        resp.status === 401 || resp.status === 403
          ? 'TTS_FREE_ENGINE_AUTH_FAILED'
          : 'TTS_FREE_ENGINE_UNAVAILABLE'
      freeFailureDetail = `status=${resp.status} ${(await readTextOrEmpty(resp)).slice(0, 120)}`
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw e
    freeFailureCode = 'TTS_FREE_ENGINE_UNREACHABLE'
    freeFailureDetail = (e as Error)?.message ?? String(e)
  }

  // 免费引擎失败:先告警再判降级,日志里必须能看出"降级了、为什么降级"
  const dashscopeKey = process.env.DASHSCOPE_API_KEY
  logger.warn('ws-ai TTS 免费引擎失败,进入降级判定', {
    code: freeFailureCode,
    endpoint: '/api/voice/tts',
    userId: ctx.userId,
    detail: freeFailureDetail,
    degraded: Boolean(dashscopeKey),
    fallback: dashscopeKey ? 'dashscope' : 'none',
  })

  // 2. DashScope fallback(需 DASHSCOPE_API_KEY)
  if (!dashscopeKey) {
    throw new Error(`TTS 不可用:免费引擎失败(${freeFailureCode ?? 'UNKNOWN'})且 DashScope 未配置`)
  }
  // 免费引擎失败后兜底到 DashScope 会产生真实付费：必须先过管理员授权门（或本次同意短票），
  // 未授权直接抛结构化拦截异常，绝不能先出站再补授权。
  await assertPaidChannelRequestAllowed(
    wsPaidRequest(ctx.request, ctx.userId),
    'dashscope',
    'cosyvoice-v2',
  )
  const resp = await fetch(DASHSCOPE_TTS, {
    method: 'POST',
    headers: { Authorization: `Bearer ${dashscopeKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'cosyvoice-v2',
      input: { text, voice },
      parameters: { text_type: 'PlainText' },
    }),
    signal,
  })
  const ct = resp.headers.get('content-type') ?? ''
  if (!resp.ok || !(ct.includes('audio') || ct.includes('octet-stream'))) {
    const err = await readTextOrEmpty(resp)
    throw new Error(`TTS 失败 ${resp.status}: ${err.slice(0, 120)}`)
  }
  // 降级成功同样留痕:免费引擎故障不能被"用户听到声音"掩盖
  logger.warn('ws-ai TTS 已降级 DashScope(免费引擎不可用,产生付费成本)', {
    code: 'TTS_DEGRADED_TO_DASHSCOPE',
    endpoint: '/api/voice/tts',
    userId: ctx.userId,
    cause: freeFailureCode,
    detail: freeFailureDetail,
  })
  return Buffer.from(await resp.arrayBuffer())
}

// P1 修复(2026-08-06):实时 ASR PCM 缓冲上限(50MB),防无上限累积导致内存 DoS。
const MAX_ASR_BUFFER_BYTES = 50 * 1024 * 1024

/**
 * F-112(2026-11-08):把服务端解析出的身份合并进出站 metadata。
 * 顺序必须「客户端值先、服务端值后」—— 反过来客户端就能用 metadata.userId 覆盖认证主体,
 * 让 ai-service 以他人身份扣费/落库(同型缺陷见 /chat/stream 的 F-02)。
 */
export function mergeServerMetadata(
  metadata: Record<string, unknown> | undefined,
  serverValues: Record<string, unknown>,
): Record<string, unknown> {
  return { ...(metadata ?? {}), ...serverValues }
}

/**
 * F-112:Agent 会话的 bot/user 只认连接态。客户端消息体里的 bot_id/user_id 可整写,
 * 采信即等于允许把会话挂到任意 bot 或伪造任意用户身份。
 */
export function resolveAgentIdentity(ctx: { botId: string; userId: string }): {
  botId: string
  userId: string
} {
  return { botId: ctx.botId, userId: ctx.userId }
}

/**
 * WebSocket AI 能力插件:agent_stream / tts_stream / realtime_pcm.
 *
 * 三者均为 1:1 流式连接(单用户独占),不需要 Redis Pub/Sub 广播;
 * 多实例广播需求由 ws-chat.ts 的聊天室承担.
 *
 * 端点:
 *   - /ws/agent/stream  Agent 流式输出(步骤/工具调用/思考),支持 interrupt/continue/cancel
 *   - /ws/tts/stream     TTS 流式合成(文本输入,音频流式输出,支持中断)
 *   - /ws/realtime/pcm   双向实时音频(ASR 输入 + TTS 输出,PCM16 16kHz)
 */
const wsAiPlugin: FastifyPluginAsync = async (server) => {
  // 2026-08-02 P1 安全审计:单用户并发连接数限制(防资源耗尽,AI 端点 1:1 流式)
  // 风险:单用户开多连接同时发起 AI 调用 → AI 服务成本爆炸 / 资源占用
  // 防护:每用户最多 16 个并发 ws 连接(AI 端点较多,阈值放宽),超限 close(4005)
  const userConnectionLimiter = new WsUserConnectionLimiter(16)
  // 2026-08-02 P1 安全审计:AI 调用速率限制(防滥用,20 次/分钟/用户)
  // 风险:单连接高频发 synthesize/capability.start/chat.message → AI 服务成本爆炸
  // 防护:每用户 20 次 AI 调用/分钟,超限 close(4002)
  const aiCallRateLimiter = new WsRateLimiter(20, 60_000)

  // ==========================================================================
  // 1. /ws/agent/stream — Agent 流式输出
  //    客户端发送: {"text":"..."} 或 {"command":"interrupt"|"continue"|"cancel"}
  //    服务端推送: ready / start / delta / done / error / interrupted / resumed / cancelled
  // ==========================================================================
  server.get('/ws/agent/stream', { websocket: true }, (socket, request) => {
    const query = request.query as { token?: string; bot_id?: string }
    const botId = query.bot_id ?? 'default'
    ;(async () => {
      const userId = await wsAuth(socket, query.token)
      if (!userId) return
      // 2026-08-02 P1 安全审计:单用户并发连接数限制
      if (!userConnectionLimiter.acquire(userId)) {
        server.log.warn({ userId }, 'ws-ai(agent/stream)拒绝连接:单用户连接数超限')
        socket.close(WS_CLOSE.TOO_MANY_CONNECTIONS, '单用户连接数超限')
        return
      }
      send(socket, { event: 'ready', bot_id: botId, user: userId })

      let controller: AbortController | null = null
      let paused = false

      socket.on('message', async (data: Buffer) => {
        touchActivity()
        const raw = data.toString()
        if (raw === 'ping') {
          socket.send('pong')
          return
        }
        let msg: Record<string, unknown>
        try {
          msg = JSON.parse(raw) as Record<string, unknown>
        } catch {
          return
        }

        // 控制指令:interrupt(暂停当前流) / continue(恢复) / cancel(取消)
        const cmd = msg.command as string | undefined
        if (cmd === 'cancel') {
          controller?.abort()
          send(socket, { event: 'cancelled' })
          return
        }
        if (cmd === 'interrupt') {
          paused = true
          controller?.abort()
          send(socket, { event: 'interrupted' })
          return
        }
        if (cmd === 'continue') {
          paused = false
          send(socket, { event: 'resumed' })
          return
        }

        // 文本输入:启动 Agent 流式调用
        const text = msg.text as string | undefined
        if (!text) return
        if (paused) {
          send(socket, { event: 'error', msg: '已暂停,请先发送 continue' })
          return
        }
        // 2026-08-02 P1 安全审计:AI 调用速率限制(防滥用)
        if (!aiCallRateLimiter.allow(userId)) {
          send(socket, { event: 'error', msg: 'AI 调用频率超限,请稍后重试' })
          return
        }
        // 多 agent 多路复用:透传客户端 agentId,start/delta/done 携带该字段,
        // 前端据此把 chunk 分流到对应 subagent 卡片;缺失时降级为单 agent 模式
        const streamAgentId = msg.agentId as string | undefined

        controller?.abort()
        controller = new AbortController()
        send(socket, { event: 'start', ts: Date.now(), agentId: streamAgentId })

        try {
          const resp = await aiServiceFetchStream(request, '/api/agent-runtime/execute/stream', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            // 对齐 ai-service agent_runtime.ExecuteRequest 契约(message 必填,
            // mode/botId/sessionId 可选)。原 /agent/stream 路径在 ai-service 中根本
            // 不存在(所有 router 挂于 /api 前缀),代理后收到 404;此处改为真实端点。
            body: JSON.stringify({ message: text, botId, sessionId: undefined, mode: 'default' }),
            signal: controller.signal,
          })
          if (!resp.ok || !resp.body) {
            send(socket, { event: 'error', msg: `AI service ${resp.status}` })
            return
          }
          const reader = resp.body.getReader()
          const decoder = new TextDecoder()
          let buffer = ''
          let eventName = ''
          for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            buffer += decoder.decode(value, { stream: true })
            // SSE 以空行(\n\n)分隔事件块
            const blocks = buffer.split('\n\n')
            buffer = blocks.pop() ?? ''
            for (const block of blocks) {
              let dataJson: Record<string, unknown> | null = null
              for (const line of block.split('\n')) {
                if (line.startsWith('event:')) {
                  eventName = line.slice(6).trim()
                } else if (line.startsWith('data:')) {
                  const jsonStr = line.slice(5).trim()
                  if (jsonStr) {
                    try {
                      dataJson = JSON.parse(jsonStr) as Record<string, unknown>
                    } catch {
                      dataJson = null
                    }
                  }
                }
              }
              if (!dataJson) continue
              switch (eventName) {
                case 'session':
                  send(socket, { event: 'session', ...dataJson, agentId: streamAgentId })
                  break
                case 'plan':
                  send(socket, { event: 'plan', ...dataJson, agentId: streamAgentId })
                  break
                case 'delta':
                  send(socket, {
                    event: 'delta',
                    content: (dataJson.content as string) ?? '',
                    agentId: streamAgentId,
                  })
                  break
                case 'done':
                  send(socket, {
                    event: 'done',
                    summary: dataJson.summary,
                    sessionId: dataJson.sessionId,
                    agentId: streamAgentId,
                  })
                  break
                case 'permission':
                  send(socket, { event: 'permission', ...dataJson, agentId: streamAgentId })
                  break
                case 'error':
                  send(socket, {
                    event: 'error',
                    msg: (dataJson.message as string) ?? 'AI service error',
                    agentId: streamAgentId,
                  })
                  break
                default:
                  break
              }
            }
          }
        } catch (e) {
          // interrupt/cancel 触发的 AbortError 已发送对应事件,此处不重复报错
          if ((e as Error).name !== 'AbortError') {
            send(socket, { event: 'error', msg: toUserFriendlyMessage(e) })
          }
        } finally {
          send(socket, { event: 'done', agentId: streamAgentId })
          controller = null
        }
      })

      socket.on('close', () => {
        controller?.abort()
        // 2026-08-02 P1 安全审计:释放连接槽位 + 清除速率窗口
        userConnectionLimiter.release(userId)
        aiCallRateLimiter.reset(userId)
      })
    })()
  })

  // ==========================================================================
  // 2. /ws/tts/stream — TTS 流式合成
  //    客户端发送: {"action":"synthesize","text":"...","voice":"longxiaochun"}
  //                {"action":"interrupt"}  中断当前合成
  //    服务端推送: task.start / audio.chunk(base64) / audio.done / task.error / interrupted
  // ==========================================================================
  server.get('/ws/tts/stream', { websocket: true }, (socket, request) => {
    const query = request.query as { token?: string }
    ;(async () => {
      const userId = await wsAuth(socket, query.token)
      if (!userId) return
      // 2026-08-02 P1 安全审计:单用户并发连接数限制
      if (!userConnectionLimiter.acquire(userId)) {
        server.log.warn({ userId }, 'ws-ai(tts/stream)拒绝连接:单用户连接数超限')
        socket.close(WS_CLOSE.TOO_MANY_CONNECTIONS, '单用户连接数超限')
        return
      }
      let aborted = false
      socket.on('close', () => {
        aborted = true
        // 2026-08-02 P1 安全审计:释放连接槽位 + 清除速率窗口
        userConnectionLimiter.release(userId)
        aiCallRateLimiter.reset(userId)
      })

      socket.on('message', async (data: Buffer) => {
        touchActivity()
        const raw = data.toString()
        if (raw === 'ping') {
          socket.send('pong')
          return
        }
        let msg: Record<string, unknown>
        try {
          msg = JSON.parse(raw) as Record<string, unknown>
        } catch {
          return
        }
        const action = msg.action as string | undefined
        if (action === 'interrupt') {
          aborted = true
          send(socket, { event: 'interrupted' })
          return
        }
        if (action === 'ping') {
          send(socket, { event: 'pong', ts: Date.now() })
          return
        }
        if (action !== 'synthesize') return

        const text = msg.text as string | undefined
        if (!text) {
          send(socket, { code: 400, event: 'error', message: '缺少 text' })
          return
        }
        // 2026-08-02 P1 安全审计:AI 调用速率限制(防滥用)
        if (!aiCallRateLimiter.allow(userId)) {
          send(socket, { code: 429, event: 'task.error', message: 'AI 调用频率超限,请稍后重试' })
          return
        }
        aborted = false
        send(socket, { code: 0, event: 'task.start', ts: Date.now() })
        try {
          const audio = await synthesizeTTS(
            text,
            (msg.voice as string) ?? 'longxiaochun',
            undefined,
            {
              userId,
              request,
            },
          )
          const CHUNK = 8192
          for (let i = 0; i < audio.length; i += CHUNK) {
            if (aborted) {
              send(socket, { event: 'interrupted' })
              return
            }
            send(socket, {
              code: 0,
              event: 'audio.chunk',
              data: audio.subarray(i, i + CHUNK).toString('base64'),
              format: 'pcm',
              sample_rate: 16000,
            })
          }
          send(socket, { code: 0, event: 'audio.done', size: audio.length })
        } catch (e) {
          send(socket, {
            code: e instanceof PaidChannelNotAuthorizedError ? 403 : 500,
            event: 'task.error',
            message: toUserFriendlyMessage(e),
            ...paidDeniedFields(e),
          })
        }
      })
    })()
  })

  // ==========================================================================
  // 3. /ws/realtime/pcm — 双向实时音频(ASR 输入 + TTS 输出,PCM16 16kHz)
  //    客户端发送: 二进制 PCM 帧(ASR 输入,累积至 asr.stop)
  //                {"type":"asr.stop"}      提交累积 PCM 做识别
  //                {"type":"asr.cancel"}    清空 ASR 缓冲
  //                {"type":"tts.request","text":"...","voice":"..."}  请求 TTS 输出
  //                {"type":"tts.interrupt"} 中断 TTS 输出
  //    服务端推送: ready / asr.result / pcm.chunk(base64) / tts.done / tts.interrupted / error
  // ==========================================================================
  server.get('/ws/realtime/pcm', { websocket: true }, (socket, request) => {
    const query = request.query as { token?: string }
    ;(async () => {
      const userId = await wsAuth(socket, query.token)
      if (!userId) return
      // 2026-08-02 P1 安全审计:单用户并发连接数限制
      if (!userConnectionLimiter.acquire(userId)) {
        server.log.warn({ userId }, 'ws-ai(realtime/pcm)拒绝连接:单用户连接数超限')
        socket.close(WS_CLOSE.TOO_MANY_CONNECTIONS, '单用户连接数超限')
        return
      }
      send(socket, {
        event: 'ready',
        user: userId,
        audio: { sample_rate: 16000, sample_width: 2, channels: 1 },
      })

      let ttsController: AbortController | null = null
      let asrBuffer = Buffer.alloc(0)

      socket.on('message', async (data: Buffer) => {
        touchActivity()
        // 优先解析为 JSON 控制消息;解析失败则视为二进制 PCM 帧(ASR 输入)
        let msg: Record<string, unknown> | null = null
        try {
          msg = JSON.parse(data.toString()) as Record<string, unknown>
        } catch {
          // P1 修复(2026-08-06):PCM 帧无上限累积 → 恶意客户端可持续发送二进制
          // 撑爆内存(内存 DoS)。加上限 50MB,超限清空缓冲并通知客户端。
          if (asrBuffer.length + data.length > MAX_ASR_BUFFER_BYTES) {
            asrBuffer = Buffer.alloc(0)
            send(socket, { event: 'error', msg: '音频输入超过大小上限(50MB),已清空缓冲' })
            return
          }
          asrBuffer = Buffer.concat([asrBuffer, data])
          return
        }

        const type = msg.type as string | undefined
        if (type === 'asr.stop') {
          const pcm = asrBuffer
          asrBuffer = Buffer.alloc(0)
          if (pcm.length === 0) {
            send(socket, { event: 'asr.result', text: '' })
            return
          }
          try {
            const resp = await aiServiceFetch(request, '/asr/pcm', {
              method: 'POST',
              headers: { 'Content-Type': 'application/octet-stream', 'X-User-Id': userId },
              body: pcm,
            })
            const result = (await resp.json().catch(() => ({}))) as { text?: string }
            send(socket, { event: 'asr.result', text: result.text ?? '' })
          } catch (e) {
            send(socket, { event: 'error', msg: `ASR 失败: ${toUserFriendlyMessage(e)}` })
          }
          return
        }
        if (type === 'asr.cancel') {
          asrBuffer = Buffer.alloc(0)
          return
        }
        if (type === 'tts.interrupt') {
          ttsController?.abort()
          send(socket, { event: 'tts.interrupted' })
          return
        }
        if (type === 'tts.request') {
          const text = msg.text as string | undefined
          if (!text) return
          // 2026-08-02 P1 安全审计:AI 调用速率限制(防滥用)
          if (!aiCallRateLimiter.allow(userId)) {
            send(socket, { event: 'error', msg: 'AI 调用频率超限,请稍后重试' })
            return
          }
          ttsController?.abort()
          ttsController = new AbortController()
          try {
            const audio = await synthesizeTTS(
              text,
              (msg.voice as string) ?? 'longxiaochun',
              ttsController.signal,
              { userId, request },
            )
            const CHUNK = 4096
            for (let i = 0; i < audio.length; i += CHUNK) {
              if (ttsController.signal.aborted) return
              send(socket, {
                event: 'pcm.chunk',
                data: audio.subarray(i, i + CHUNK).toString('base64'),
                sample_rate: 16000,
                sample_width: 2,
                channels: 1,
              })
            }
            send(socket, { event: 'tts.done', size: audio.length })
          } catch (e) {
            if ((e as Error).name !== 'AbortError') {
              send(
                socket,
                e instanceof PaidChannelNotAuthorizedError
                  ? { code: 403, event: 'error', msg: (e as Error).message, ...paidDeniedFields(e) }
                  : { event: 'error', msg: (e as Error).message },
              )
            }
          } finally {
            ttsController = null
          }
        }
      })

      socket.on('close', () => {
        ttsController?.abort()
        // 2026-08-02 P1 安全审计:释放连接槽位 + 清除速率窗口
        userConnectionLimiter.release(userId)
        aiCallRateLimiter.reset(userId)
      })
    })()
  })

  // ==========================================================================
  // 6. /v1/ai/capabilities/ws/stream — 通用 AI 能力 WebSocket 流
  //    客户端发送: {"type":"capability.start","prompt":"...","model":"...","capabilityName":"..."}
  //                {"type":"capability.cancel"}  取消当前调用
  //                {"type":"ping"}               心跳
  //    服务端推送: ready / capability.start / capability.delta / capability.done
  //                / capability.error / cancelled
  //    内部实现:代理到 AI-service /api/llm/complete/stream(SSE 透传为 WS 事件)
  // ==========================================================================
  server.get('/v1/ai/capabilities/ws/stream', { websocket: true }, (socket, request) => {
    const query = request.query as { token?: string }
    ;(async () => {
      const userId = await wsAuth(socket, query.token)
      if (!userId) return
      // 2026-08-02 P1 安全审计:单用户并发连接数限制
      if (!userConnectionLimiter.acquire(userId)) {
        server.log.warn({ userId }, 'ws-ai(capabilities/stream)拒绝连接:单用户连接数超限')
        socket.close(WS_CLOSE.TOO_MANY_CONNECTIONS, '单用户连接数超限')
        return
      }
      send(socket, { event: 'ready', user: userId })

      let controller: AbortController | null = null

      socket.on('message', async (data: Buffer) => {
        touchActivity()
        const raw = data.toString()
        if (raw === 'ping') {
          socket.send('pong')
          return
        }
        let msg: Record<string, unknown>
        try {
          msg = JSON.parse(raw) as Record<string, unknown>
        } catch {
          return
        }

        const type = msg.type as string | undefined

        if (type === 'capability.cancel') {
          controller?.abort()
          send(socket, { event: 'cancelled' })
          return
        }

        if (type !== 'capability.start') return

        const prompt = msg.prompt as string | undefined
        if (!prompt) {
          send(socket, { event: 'capability.error', message: '缺少 prompt' })
          return
        }
        const model = msg.model as string | undefined
        const capabilityName = (msg.capabilityName as string | undefined) ?? 'generic'
        const metadata = (msg.metadata as Record<string, unknown> | undefined) ?? {}

        // 2026-08-02 P1 安全审计:AI 调用速率限制(防滥用)
        if (!aiCallRateLimiter.allow(userId)) {
          send(socket, { event: 'capability.error', message: 'AI 调用频率超限,请稍后重试' })
          return
        }
        controller?.abort()
        controller = new AbortController()
        // 2026-11-26:WS capability 也是 LLM 真实调用,必须与 HTTP 聊天同口径预扣;
        // 否则 /v1/ai/capabilities/ws/stream 就是绕过 /chat/stream 计费的免费口子。
        const billingModel = model?.trim() || resolveDefaultChatModel()
        const billingReference = `ws-capability:${userId}:${randomUUID()}`
        const billing = await reservePointsOrNull(
          server,
          {
            userId,
            modelId: billingModel,
            promptTokens: Math.max(1, estimateTokens(prompt)),
            maxCompletionTokens: readMaxCompletionTokens(msg, DEFAULT_MAX_COMPLETION_TOKENS),
            source: 'llm_chat',
            referenceId: billingReference,
          },
          userId,
          'ws-capability 积分预检异常',
        )
        if (!billing?.ok) {
          send(socket, {
            event: 'capability.error',
            code: billing?.status ?? 503,
            errorCode: billing?.errorCode ?? 'POINTS_SERVICE_UNAVAILABLE',
            message: billing?.message ?? '智汇值服务暂不可用,请稍后重试',
            data: billing?.data,
          })
          return
        }
        const startTs = Date.now()
        send(socket, { event: 'capability.start', capabilityName, ts: startTs })

        let accumulated = ''
        let settledUsage: {
          prompt_tokens?: number
          completion_tokens?: number
          total_tokens?: number
        } | null = null
        try {
          const resp = await aiServiceFetchStream(request, '/api/llm/complete/stream', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              messages: [{ role: 'user', content: prompt }],
              model,
              // F-112:服务端主体最后展开,客户端 metadata.userId 不得覆盖。
              metadata: mergeServerMetadata(metadata, { userId }),
            }),
            signal: controller.signal,
          })
          if (!resp.ok || !resp.body) {
            const errText = await readTextOrEmpty(resp)
            await releasePointsHoldQuietly({
              userId,
              source: 'llm_chat',
              referenceId: billingReference,
            })
            send(socket, {
              event: 'capability.error',
              message: `AI service ${resp.status}`,
              data: { error: errText.slice(0, 200) },
            })
            return
          }
          const reader = resp.body.getReader()
          const decoder = new TextDecoder()
          let buffer = ''
          for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            buffer += decoder.decode(value, { stream: true })
            const lines = buffer.split('\n')
            buffer = lines.pop() ?? ''
            for (const line of lines) {
              if (!line.startsWith('data:')) continue
              const jsonStr = line.slice(5).trim()
              if (!jsonStr) continue
              try {
                const ev = JSON.parse(jsonStr) as Record<string, unknown>
                const evType = ev.type as string | undefined
                const evAgentId = ev.agentId as string | undefined
                if (evType === 'chunk' && typeof ev.content === 'string') {
                  accumulated += ev.content
                  send(socket, {
                    event: 'capability.delta',
                    content: ev.content,
                    agentId: evAgentId,
                    data: { content: ev.content },
                  })
                } else if (evType === 'done') {
                  if (typeof ev.usage === 'object' && ev.usage !== null) {
                    settledUsage = ev.usage as {
                      prompt_tokens?: number
                      completion_tokens?: number
                      total_tokens?: number
                    }
                  }
                  send(socket, {
                    event: 'capability.done',
                    model: ev.model,
                    usage: ev.usage,
                    stub: ev.stub,
                    agentId: evAgentId,
                    data: { fullContent: accumulated },
                  })
                } else if (evType === 'error') {
                  send(socket, {
                    event: 'capability.error',
                    message: (ev.message as string) ?? 'unknown',
                    agentId: evAgentId,
                    data: { error: ev.message },
                  })
                }
              } catch {
                /* skip non-JSON SSE line */
              }
            }
          }
          if (settledUsage) {
            const promptUsed = Math.max(
              0,
              Number(settledUsage.prompt_tokens ?? Math.max(1, estimateTokens(prompt))) ||
                Math.max(1, estimateTokens(prompt)),
            )
            const completionUsed = Math.max(
              0,
              Number(settledUsage.completion_tokens ?? 0) ||
                (settledUsage.total_tokens
                  ? Math.max(0, Number(settledUsage.total_tokens) - promptUsed)
                  : 0) ||
                Math.max(1, estimateTokens(accumulated)),
            )
            try {
              await settleLlmPointsUsage({
                userId,
                modelId: billingModel,
                promptTokens: promptUsed,
                completionTokens: completionUsed,
                source: 'llm_chat',
                description: `WS capability ${billingModel}`,
                referenceId: billingReference,
                holdReferenceId: billingReference,
              })
            } catch (e) {
              server.log.error({ err: e, userId, billingReference }, 'ws-capability 积分结算失败')
            }
          } else {
            await releasePointsHoldQuietly({
              userId,
              source: 'llm_chat',
              referenceId: billingReference,
            })
          }
        } catch (e) {
          await releasePointsHoldQuietly({
            userId,
            source: 'llm_chat',
            referenceId: billingReference,
          })
          if ((e as Error).name !== 'AbortError') {
            send(socket, {
              event: 'capability.error',
              message: toUserFriendlyMessage(e),
              data: { error: toUserFriendlyMessage(e) },
            })
          }
        } finally {
          controller = null
        }
      })

      socket.on('close', () => {
        controller?.abort()
        // 2026-08-02 P1 安全审计:释放连接槽位 + 清除速率窗口
        userConnectionLimiter.release(userId)
        aiCallRateLimiter.reset(userId)
      })
    })()
  })

  // ==========================================================================
  // 7. Provider 专属 WS 端点(qwen/zhipu/deepseek/doubao)
  //    4 个端点共享 capability.start/cancel/ping 协议,通过 path 区分 provider,
  //    代理到 AI-service /api/llm/complete/stream,LiteLLM 根据 model 自动路由.
  // ==========================================================================
  function registerLlmProviderWs(path: string, provider: string): void {
    server.get(path, { websocket: true }, (socket, request) => {
      const query = request.query as { token?: string }
      ;(async () => {
        const userId = await wsAuth(socket, query.token)
        if (!userId) return
        // 2026-08-02 P1 安全审计:单用户并发连接数限制
        if (!userConnectionLimiter.acquire(userId)) {
          server.log.warn({ userId, provider }, 'ws-ai(provider)拒绝连接:单用户连接数超限')
          socket.close(WS_CLOSE.TOO_MANY_CONNECTIONS, '单用户连接数超限')
          return
        }
        send(socket, { event: 'ready', user: userId, provider })

        let controller: AbortController | null = null

        socket.on('message', async (data: Buffer) => {
          touchActivity()
          const raw = data.toString()
          if (raw === 'ping') {
            socket.send('pong')
            return
          }
          let msg: Record<string, unknown>
          try {
            msg = JSON.parse(raw) as Record<string, unknown>
          } catch {
            return
          }

          const type = msg.type as string | undefined

          if (type === 'capability.cancel') {
            controller?.abort()
            send(socket, { event: 'cancelled', provider })
            return
          }

          if (type !== 'capability.start') return

          const prompt = msg.prompt as string | undefined
          if (!prompt) {
            send(socket, { event: 'capability.error', provider, message: '缺少 prompt' })
            return
          }
          const model = msg.model as string | undefined
          const capabilityName = (msg.capabilityName as string | undefined) ?? provider
          const metadata = (msg.metadata as Record<string, unknown> | undefined) ?? {}

          // 2026-08-02 P1 安全审计:AI 调用速率限制(防滥用)
          if (!aiCallRateLimiter.allow(userId)) {
            send(socket, {
              event: 'capability.error',
              provider,
              message: 'AI 调用频率超限,请稍后重试',
            })
            return
          }
          controller?.abort()
          controller = new AbortController()
          // 2026-11-26:Provider WS 同样是 LLM 真实调用,按 capability 通道同口径预扣。
          const billingModel = model?.trim() || resolveDefaultChatModel()
          const billingReference = `ws-provider:${provider}:${userId}:${randomUUID()}`
          const billing = await reservePointsOrNull(
            server,
            {
              userId,
              modelId: billingModel,
              promptTokens: Math.max(1, estimateTokens(prompt)),
              maxCompletionTokens: readMaxCompletionTokens(msg, DEFAULT_MAX_COMPLETION_TOKENS),
              source: 'llm_chat',
              referenceId: billingReference,
            },
            userId,
            'ws-provider 积分预检异常',
            provider,
          )
          if (!billing?.ok) {
            send(socket, {
              event: 'capability.error',
              provider,
              code: billing?.status ?? 503,
              errorCode: billing?.errorCode ?? 'POINTS_SERVICE_UNAVAILABLE',
              message: billing?.message ?? '智汇值服务暂不可用,请稍后重试',
              data: billing?.data,
            })
            return
          }
          const startTs = Date.now()
          send(socket, { event: 'capability.start', capabilityName, provider, ts: startTs })

          let accumulated = ''
          let settledUsage: {
            prompt_tokens?: number
            completion_tokens?: number
            total_tokens?: number
          } | null = null
          try {
            const resp = await aiServiceFetchStream(request, '/api/llm/complete/stream', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(wsPaidRequest(request, userId).headers['x-ihui-paid-consent']
                  ? {
                      'x-ihui-paid-consent': String(
                        wsPaidRequest(request, userId).headers['x-ihui-paid-consent'],
                      ),
                    }
                  : {}),
              },
              body: JSON.stringify({
                messages: [{ role: 'user', content: prompt }],
                model,
                // F-112:同上,主体与 provider 以服务端解析结果为准。
                metadata: mergeServerMetadata(metadata, { userId, provider }),
              }),
              signal: controller.signal,
            })
            if (!resp.ok || !resp.body) {
              const errText = await readTextOrEmpty(resp)
              await releasePointsHoldQuietly({
                userId,
                source: 'llm_chat',
                referenceId: billingReference,
              })
              let parsedErr: Record<string, unknown> = {}
              try {
                const parsed: unknown = JSON.parse(errText)
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                  parsedErr = parsed as Record<string, unknown>
                }
              } catch {
                /* 非 JSON 错误正文只按状态码返回 */
              }
              const errorCode =
                typeof parsedErr.errorCode === 'string'
                  ? parsedErr.errorCode
                  : typeof parsedErr.error_code === 'string'
                    ? parsedErr.error_code
                    : ''
              const providerCode =
                typeof parsedErr.providerCode === 'string'
                  ? parsedErr.providerCode
                  : typeof parsedErr.provider_code === 'string'
                    ? parsedErr.provider_code
                    : provider
              const modelId =
                typeof parsedErr.modelId === 'string'
                  ? parsedErr.modelId
                  : typeof parsedErr.model_id === 'string'
                    ? parsedErr.model_id
                    : (model ?? '')
              send(socket, {
                event: 'capability.error',
                provider,
                code: resp.status,
                ...(errorCode ? { errorCode } : {}),
                ...(errorCode === 'PAID_CHANNEL_NOT_AUTHORIZED' ? { providerCode, modelId } : {}),
                message:
                  errorCode === 'PAID_CHANNEL_NOT_AUTHORIZED'
                    ? String(parsedErr.message ?? '平台付费模型尚未获得管理员授权，已拦截')
                    : `AI service ${resp.status}`,
                data: { error: errText.slice(0, 500) },
              })
              return
            }
            const reader = resp.body.getReader()
            const decoder = new TextDecoder()
            let buffer = ''
            for (;;) {
              const { done, value } = await reader.read()
              if (done) break
              buffer += decoder.decode(value, { stream: true })
              const lines = buffer.split('\n')
              buffer = lines.pop() ?? ''
              for (const line of lines) {
                if (!line.startsWith('data:')) continue
                const jsonStr = line.slice(5).trim()
                if (!jsonStr) continue
                try {
                  const ev = JSON.parse(jsonStr) as Record<string, unknown>
                  const evType = ev.type as string | undefined
                  const evAgentId = ev.agentId as string | undefined
                  if (evType === 'chunk' && typeof ev.content === 'string') {
                    accumulated += ev.content
                    send(socket, {
                      event: 'capability.delta',
                      provider,
                      content: ev.content,
                      agentId: evAgentId,
                      data: { content: ev.content },
                    })
                  } else if (evType === 'done') {
                    if (typeof ev.usage === 'object' && ev.usage !== null) {
                      settledUsage = ev.usage as {
                        prompt_tokens?: number
                        completion_tokens?: number
                        total_tokens?: number
                      }
                    }
                    send(socket, {
                      event: 'capability.done',
                      provider,
                      model: ev.model,
                      usage: ev.usage,
                      stub: ev.stub,
                      agentId: evAgentId,
                      data: { fullContent: accumulated },
                    })
                  } else if (evType === 'error') {
                    send(socket, {
                      event: 'capability.error',
                      provider,
                      message: (ev.message as string) ?? 'unknown',
                      agentId: evAgentId,
                      data: { error: ev.message },
                    })
                  }
                } catch {
                  /* skip non-JSON SSE line */
                }
              }
            }
            if (settledUsage) {
              const promptUsed = Math.max(
                0,
                Number(settledUsage.prompt_tokens ?? Math.max(1, estimateTokens(prompt))) ||
                  Math.max(1, estimateTokens(prompt)),
              )
              const completionUsed = Math.max(
                0,
                Number(settledUsage.completion_tokens ?? 0) ||
                  (settledUsage.total_tokens
                    ? Math.max(0, Number(settledUsage.total_tokens) - promptUsed)
                    : 0) ||
                  Math.max(1, estimateTokens(accumulated)),
              )
              try {
                await settleLlmPointsUsage({
                  userId,
                  modelId: billingModel,
                  promptTokens: promptUsed,
                  completionTokens: completionUsed,
                  source: 'llm_chat',
                  description: `WS provider ${provider} ${billingModel}`,
                  referenceId: billingReference,
                  holdReferenceId: billingReference,
                })
              } catch (e) {
                server.log.error(
                  { err: e, userId, provider, billingReference },
                  'ws-provider 积分结算失败',
                )
              }
            } else {
              await releasePointsHoldQuietly({
                userId,
                source: 'llm_chat',
                referenceId: billingReference,
              })
            }
          } catch (e) {
            await releasePointsHoldQuietly({
              userId,
              source: 'llm_chat',
              referenceId: billingReference,
            })
            if ((e as Error).name !== 'AbortError') {
              send(socket, {
                event: 'capability.error',
                provider,
                message: toUserFriendlyMessage(e),
                data: { error: toUserFriendlyMessage(e) },
              })
            }
          } finally {
            controller = null
          }
        })

        socket.on('close', () => {
          controller?.abort()
          // 2026-08-02 P1 安全审计:释放连接槽位 + 清除速率窗口
          userConnectionLimiter.release(userId)
          aiCallRateLimiter.reset(userId)
        })
      })()
    })
  }

  registerLlmProviderWs('/agentZhsApi/ws/qwen/stream', 'qwen')
  registerLlmProviderWs('/agentZhsApi/ws/zhipu/stream', 'zhipu')
  registerLlmProviderWs('/agentZhsApi/ws/chatdeepseek/stream', 'deepseek')
  registerLlmProviderWs('/agentZhsApi/ws/doubao/streamDou', 'doubao')

  // ==========================================================================
  // 4. /ws/stock/stream — Stock 流式分析
  //    客户端发送: {"symbol":"600519","question":"最近走势如何?"}
  //    服务端推送: ready / start / delta(分段分析文本) / done / error
  // ==========================================================================
  server.get('/ws/stock/stream', { websocket: true }, (socket, request) => {
    const query = request.query as { token?: string }
    ;(async () => {
      const userId = await wsAuth(socket, query.token)
      if (!userId) return
      // 2026-08-02 P1 安全审计:单用户并发连接数限制
      if (!userConnectionLimiter.acquire(userId)) {
        server.log.warn({ userId }, 'ws-ai(stock/stream)拒绝连接:单用户连接数超限')
        socket.close(WS_CLOSE.TOO_MANY_CONNECTIONS, '单用户连接数超限')
        return
      }
      send(socket, { event: 'ready', user: userId })

      socket.on('message', async (data: Buffer) => {
        touchActivity()
        const raw = data.toString()
        if (raw === 'ping') {
          socket.send('pong')
          return
        }
        let msg: Record<string, unknown>
        try {
          msg = JSON.parse(raw) as Record<string, unknown>
        } catch {
          return
        }

        const symbol = msg.symbol as string | undefined
        const question = msg.question as string | undefined
        if (!symbol || !question) {
          send(socket, { event: 'error', msg: '缺少 symbol 或 question' })
          return
        }

        // 2026-08-02 P1 安全审计:AI 调用速率限制(防滥用)
        if (!aiCallRateLimiter.allow(userId)) {
          send(socket, { event: 'error', msg: 'AI 调用频率超限,请稍后重试' })
          return
        }

        send(socket, { event: 'start', symbol, ts: Date.now() })

        // 简化实现：返回固定分析结果，分段流式推送
        const sections = [
          `【${symbol}】分析报告\n\n`,
          `问题：${question}\n\n`,
          '1. 技术指标分析\n' +
            '   - 建议关注均线系统、MACD、RSI 等关键技术指标\n' +
            '   - 重点观察近期成交量变化与价格突破/跌破关键位\n\n',
          '2. 基本面评估\n' +
            '   - 留意最新财报数据、营收与利润增长趋势\n' +
            '   - 关注行业景气度与公司在行业中的竞争地位\n\n',
          '3. 市场情绪判断\n' +
            '   - 观察主力资金流向与北向/南向资金动向\n' +
            '   - 留意市场热点轮动与板块效应\n\n',
          '4. 风险提示\n' +
            '   - 以上为框架性分析，具体操作请结合实时数据\n' +
            '   - 股市有风险，投资需谨慎\n',
        ]

        for (const section of sections) {
          send(socket, { event: 'delta', content: section })
          await new Promise((resolve) => setTimeout(resolve, 100))
        }

        send(socket, { event: 'done', symbol, ts: Date.now() })
      })

      // 2026-08-02 P1 安全审计:释放连接槽位 + 清除速率窗口
      socket.on('close', () => {
        userConnectionLimiter.release(userId)
        aiCallRateLimiter.reset(userId)
      })
    })()
  })

  // ==========================================================================
  // 5. /ws/timbre/generate — 实时音色生成（迁移自旧架构 ws/timbre_generate.py）
  //    客户端发送: {"action":"auth","token":"..."} 完成认证
  //                {"action":"generate","voiceName":"...","audioUrl":"...","vendor":"doubao"}
  //    服务端推送: auth.ok / auth.fail / task.start / task.done / task.error
  // ==========================================================================
  server.get('/ws/timbre/generate', { websocket: true }, (socket, request) => {
    const query = request.query as { token?: string }
    ;(async () => {
      const userId = await wsAuth(socket, query.token)
      if (!userId) return
      // 2026-08-02 P1 安全审计:单用户并发连接数限制
      if (!userConnectionLimiter.acquire(userId)) {
        server.log.warn({ userId }, 'ws-ai(timbre/generate)拒绝连接:单用户连接数超限')
        socket.close(WS_CLOSE.TOO_MANY_CONNECTIONS, '单用户连接数超限')
        return
      }
      send(socket, { code: 0, event: 'auth.ok', user: userId })

      socket.on('message', async (data: Buffer) => {
        touchActivity()
        const raw = data.toString()
        if (raw === 'ping') {
          send(socket, { code: 0, event: 'pong', ts: Date.now() })
          return
        }
        let msg: Record<string, unknown>
        try {
          msg = JSON.parse(raw) as Record<string, unknown>
        } catch {
          send(socket, { code: 400, event: 'error', message: 'JSON 格式错误' })
          return
        }

        const action = msg.action as string | undefined
        if (action === 'auth') {
          send(socket, { code: 0, event: 'auth.ok', user: userId })
          return
        }
        if (action !== 'generate') {
          send(socket, { code: 400, event: 'error', message: `未知 action: ${action}` })
          return
        }

        const voiceName = msg.voiceName as string | undefined
        const audioUrl = msg.audioUrl as string | undefined
        if (!voiceName || !audioUrl) {
          send(socket, { code: 400, event: 'error', message: '缺少 voiceName 或 audioUrl' })
          return
        }
        const vendor = String(msg.vendor ?? 'doubao').trim().toLowerCase() || 'doubao'
        const taskId = `timbre_${Date.now()}_${userId.slice(0, 8)}`
        // 2026-08-02 P1 安全审计:AI 调用速率限制(防滥用)
        if (!aiCallRateLimiter.allow(userId)) {
          send(socket, { code: 429, event: 'task.error', message: 'AI 调用频率超限,请稍后重试' })
          return
        }
        // 音色克隆会调用外部厂商平台 Key，属于真实付费能力，出站前必须先过管理员授权门。
        const cloneAllowed = await isPaidChannelRequestAllowed(
          wsPaidRequest(request, userId),
          vendor,
          'voice-clone',
        )
        if (!cloneAllowed) {
          send(socket, {
            event: 'task.error',
            taskId,
            ...paidChannelDeniedResponse(vendor, 'voice-clone'),
          })
          return
        }
        send(socket, { code: 0, event: 'task.start', taskId })

        const result = await cloneTimbre(userId, voiceName, audioUrl, vendor)
        if (result.error) {
          send(socket, { code: 500, event: 'task.error', taskId, message: result.error })
        } else {
          send(socket, { code: 0, event: 'task.done', taskId, data: result.timbre })
        }
      })

      // 2026-08-02 P1 安全审计:释放连接槽位 + 清除速率窗口
      socket.on('close', () => {
        userConnectionLimiter.release(userId)
        aiCallRateLimiter.reset(userId)
      })
    })()
  })

  // ==========================================================================
  // 6. /ws/agent/chat — 智能体 WebSocket 聊天（迁移自 agent_zhs_py/api/websocket.py）
  //    协议事件:
  //      客户端 → 服务端: chat.start / chat.message / chat.stop / chat.clear
  //      服务端 → 客户端: chat.created / conversation.chat.created /
  //                       conversation.message.delta / conversation.chat.completed /
  //                       conversation.chat.failed / error / system
  //    功能: conversation_id 自动管理 + 心跳保活
  // ==========================================================================
  server.get('/ws/agent/chat', { websocket: true }, (socket, request) => {
    const query = request.query as { token?: string; bot_id?: string; agent_id?: string }
    let botId = query.bot_id ?? ''
    ;(async () => {
      const userId = await wsAuth(socket, query.token)
      if (!userId) return
      // 2026-11-28:公开面不暴露 botId，前端按社区 agentId 接入；
      // 服务端解析到 botId 后再交给 Agent，客户端仍可通过 bot_id 走兼容旧链路。
      let agentMeta: Awaited<ReturnType<typeof findAgentByAgentId>> | undefined
      if (query.agent_id) {
        const agent = await findAgentByAgentId(query.agent_id)
        // 2026-11-28 完全弃用 Agent：不再要求 botId，本地自建智能体（无 bot_id）同样可对话。
        if (!agent || agent.status !== 'published') {
          send(socket, { code: 404, event: 'error', message: '智能体不存在或未发布' })
          socket.close(1008, '智能体不存在或未发布')
          return
        }
        agentMeta = agent
        botId = agent.botId ?? agent.agentId
      }
      if (!botId) {
        send(socket, { code: 400, event: 'error', message: '缺少 agent_id 或 bot_id' })
        socket.close(1008, '缺少智能体标识')
        return
      }
      // 2026-08-02 P1 安全审计:单用户并发连接数限制
      if (!userConnectionLimiter.acquire(userId)) {
        server.log.warn({ userId }, 'ws-ai(agent/chat)拒绝连接:单用户连接数超限')
        socket.close(WS_CLOSE.TOO_MANY_CONNECTIONS, '单用户连接数超限')
        return
      }
      send(socket, { code: 0, msg: 'success', event: 'ready', user: userId, bot_id: botId })

      // 2026-11-28 完全弃用 Agent：不再签发 Agent token、不再访问 api.agent.cn。
      // 对话由本地 LLM 承接（/api/llm/complete/stream），人格取自 agents.agent_prompt。

      let conversationId = ''
      let heartbeatTimer: NodeJS.Timeout | null = null

      function startHeartbeat(): void {
        if (heartbeatTimer) clearInterval(heartbeatTimer)
        heartbeatTimer = setInterval(() => {
          send(socket, {
            code: 200,
            msg: 'success',
            data: {
              id: `heartbeat_${Date.now()}`,
              conversation_id: conversationId,
              bot_id: botId,
              role: 'assistant',
              type: 'answer',
              content: '的',
              content_type: '智能体正在努力工作中,请您稍等片刻。。。\n',
              chat_id: '',
              section_id: '',
            },
            detail: null,
            event: 'conversation.message.delta',
            urlType: null,
          })
        }, 3000)
      }

      function stopHeartbeat(): void {
        if (heartbeatTimer) {
          clearInterval(heartbeatTimer)
          heartbeatTimer = null
        }
      }

      socket.on('message', async (data: Buffer) => {
        touchActivity()
        const raw = data.toString()
        if (raw === 'ping') {
          socket.send('pong')
          return
        }
        let msg: Record<string, unknown>
        try {
          msg = JSON.parse(raw) as Record<string, unknown>
        } catch {
          send(socket, { code: 400, event: 'error', message: 'JSON 格式错误' })
          return
        }

        const eventType = msg.type as string | undefined

        // chat.start — 初始化会话
        if (eventType === 'chat.start') {
          // F-112:bot_id/user_id 以连接态为准(忽略消息体里的可写同名键)。
          const { botId: reqBotId, userId: reqUserId } = resolveAgentIdentity({ botId, userId })
          send(socket, {
            code: 200,
            msg: 'success',
            event: 'chat.created',
            // F-112(2026-11-08):Agent user_id 一律用服务端鉴权身份,不采信客户端自报。
            data: { bot_id: reqBotId, user_id: reqUserId, conversation_id: conversationId },
          })
          return
        }

        // chat.message — 发送消息并流式接收回复
        if (eventType === 'chat.message') {
          const queryText = msg.content as string | undefined
          // F-112:同 chat.start,忽略消息体里的 bot_id/user_id。
          const { botId: reqBotId } = resolveAgentIdentity({ botId, userId })
          if (!queryText) {
            send(socket, { code: 400, event: 'error', message: '缺少 content' })
            return
          }

          // 2026-08-02 P1 安全审计:AI 调用速率限制(防滥用)
          if (!aiCallRateLimiter.allow(userId)) {
            send(socket, { code: 429, event: 'error', message: 'AI 调用频率超限,请稍后重试' })
            return
          }

          send(socket, {
            code: 200,
            msg: 'success',
            event: 'conversation.chat.created',
            data: { conversation_id: conversationId, bot_id: reqBotId },
          })

          startHeartbeat()

          // 计费引用必须在 try 外声明，catch 里的 releasePointsHold 才能拿到同一引用。
          const billingReference = `ws-agent:${userId}:${randomUUID()}`
          try {
            // ============================================================
            // 2026-11-28 完全弃用 Agent：本地 LLM 执行。
            // 人格 = agents.agent_prompt（Agent 全量配置已落库为 agent_config_raw）；
            // 模型 = agent_model → 默认 chat 模型；会话历史维护在 localChatHistories。
            // 事件协议保持 conversation.*，前端（agent-agent-panel）零改动。
            // ============================================================
            const meta = agentMeta
            const basePrompt = String(meta?.agentPrompt ?? '').trim()
            const botName = String(meta?.name ?? '').trim()
            // Agent 时代的人格 = bot 名称 + 描述/指令（Agent 运行时默认把名称注入 system），
            // 本地化后必须显式拼装，否则模型只会看到一句能力描述而自称底层模型。
            // 身份声明放末尾：长 prompt（几千字角色设定）在前时会淹没前置指令（lost-in-the-middle），
            // 把「你叫谁」放到最后一行，指令遵循度最高。
            const systemPrompt = botName
              ? `${basePrompt ? `${basePrompt}\n\n` : ''}你的名字是「${botName}」。回答时始终以「${botName}」的身份和口吻，不要自称其他 AI 产品或模型名。`
              : basePrompt
            const localModel =
              String(meta?.agentModel ?? '').trim() || resolveDefaultChatModel()
            if (!conversationId) conversationId = `local_${randomUUID()}`
            const historyKey = `${userId}:${reqBotId}`
            const history = localChatHistories.get(historyKey) ?? []
            // 2026-11-28 完全弃用 Agent 后的本地计费：与 /chat/stream、WS capability 同口径预扣，
            // 避免 /ws/agent/chat 成为绕过计费的免费口子。
            // system 人格双写：messages[0] + system_prompt 字段（两条路都验证过 ai-service 生效），
            // 另打一条结构化日志便于线上核对 prompt 是否取到。
            const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = []
            if (systemPrompt) messages.push({ role: 'system', content: systemPrompt })
            for (const h of history.slice(-12)) messages.push(h)
            // 2026-11-28 实测：把同一段人格再塞进 user 首段（【角色设定】xxx）会让长提示词
            // （≥700 字）的人格整段失效、模型退回自称底层模型；保留 messages[0] system +
            // system_prompt 两路即可（两条通道都验证过生效）。user 消息只放真实问题。
            messages.push({ role: 'user', content: queryText })
            server.log.info(
              `ws-agent 本地执行 agentId=${meta?.agentId ?? 'none'} promptLen=${systemPrompt.length} model=${localModel}`,
            )

            // 预扣积分（同 provider 通道口径）
            const billing = await reservePointsOrNull(
              server,
              {
                userId,
                modelId: localModel,
                promptTokens: Math.max(1, estimateTokens(messages.map((m) => m.content).join('\n'))),
                maxCompletionTokens: DEFAULT_MAX_COMPLETION_TOKENS,
                source: 'llm_chat',
                referenceId: billingReference,
              },
              userId,
              'ws-agent 积分预检异常',
            )
            if (!billing?.ok) {
              stopHeartbeat()
              send(socket, {
                code: billing?.status ?? 503,
                event: 'conversation.chat.failed',
                message: billing?.message ?? '智汇值服务暂不可用,请稍后重试',
              })
              return
            }

            // 传 null 让 aiServiceFetchStream 注入内部系统票据：agnes/ 等模型在 ai-service
            // 属于「受限模型，仅系统管理员可用」，透传普通用户 JWT 会被 403；WS 的鉴权已在
            // wsAuth 完成，计费/身份仍按 userId 走本地逻辑（与 /api/chat/agent/stream 同口径）。
            const resp = await aiServiceFetchStream(null, '/api/llm/complete/stream', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                messages,
                model: localModel,
                // 2026-11-28:人格走官方 system_prompt（置顶注入优先级最高），不再塞 messages.system。
                system_prompt: systemPrompt || undefined,
                metadata: { userId, provider: 'local' },
              }),
            })
            if (!resp.ok || !resp.body) {
              stopHeartbeat()
              const errText = await readTextOrEmpty(resp)
              send(socket, {
                code: 502,
                event: 'conversation.chat.failed',
                message: `本地模型服务 ${resp.status}: ${errText.slice(0, 200)}`,
              })
              return
            }
            let fullAnswer = ''
            const reader = resp.body.getReader()
            const decoder = new TextDecoder()
            let buffer = ''
            for (;;) {
              const { done, value } = await reader.read()
              if (done) break
              buffer += decoder.decode(value, { stream: true })
              const lines = buffer.split('\n')
              buffer = lines.pop() ?? ''
              for (const line of lines) {
                const s = line.endsWith('\r') ? line.slice(0, -1) : line
                if (!s.startsWith('data:')) continue
                const jsonStr = s.slice(5).trim()
                if (!jsonStr) continue
                let ev: Record<string, unknown>
                try {
                  ev = JSON.parse(jsonStr) as Record<string, unknown>
                } catch {
                  continue
                }
                if (ev.type === 'chunk' && typeof ev.content === 'string' && ev.content) {
                  fullAnswer += ev.content
                  send(socket, {
                    code: 200,
                    msg: 'success',
                    data: {
                      id: `local_${Date.now()}`,
                      conversation_id: conversationId,
                      bot_id: reqBotId,
                      role: 'assistant',
                      type: 'answer',
                      content: ev.content,
                      content_type: 'text',
                    },
                    detail: null,
                    event: 'conversation.message.delta',
                    urlType: null,
                  })
                } else if (ev.type === 'error') {
                  stopHeartbeat()
                  send(socket, {
                    code: 500,
                    event: 'conversation.chat.failed',
                    message: String(ev.message ?? '本地模型服务异常'),
                  })
                  return
                }
              }
            }
            stopHeartbeat()
            history.push({ role: 'user', content: queryText })
            if (fullAnswer) history.push({ role: 'assistant', content: fullAnswer })
            localChatHistories.set(historyKey, history.slice(-24))
            // 2026-11-28:会话历史落库（进程重启不再丢），并结算本轮积分（同 provider 通道口径）
            try {
              await db.insert(agentChatHistory).values([
                { botId: reqBotId, conversationId, role: 'user', content: queryText },
                { botId: reqBotId, conversationId, role: 'assistant', content: fullAnswer || '(empty)' },
              ])
            } catch (e) {
              server.log.warn({ err: e, userId, conversationId }, 'ws-agent 会话历史落库失败(已忽略)')
            }
            try {
              await settleLlmPointsUsage({
                userId,
                modelId: localModel,
                promptTokens: Math.max(1, estimateTokens(messages.map((m) => m.content).join('\n'))),
                completionTokens: Math.max(1, estimateTokens(fullAnswer)),
                source: 'llm_chat',
                description: `WS agent-local ${localModel}`,
                referenceId: billingReference,
                holdReferenceId: billingReference,
              })
            } catch (e) {
              server.log.error({ err: e, userId, billingReference }, 'ws-agent 积分结算失败')
            }
            send(socket, {
              code: 200,
              msg: 'success',
              event: 'conversation.chat.completed',
              data: { conversation_id: conversationId, bot_id: reqBotId },
            })
          } catch (e) {
            stopHeartbeat()
            await releasePointsHoldQuietly({
              userId,
              source: 'llm_chat',
              referenceId: billingReference,
            })
            send(socket, {
              code: 500,
              event: 'conversation.chat.failed',
              message: toUserFriendlyMessage(e),
            })
          }
          return
        }

        // chat.stop — 停止当前对话
        if (eventType === 'chat.stop') {
          stopHeartbeat()
          send(socket, { code: 200, event: 'system', message: '聊天已停止' })
          return
        }

        // chat.clear — 清除会话历史
        if (eventType === 'chat.clear') {
          conversationId = ''
          send(socket, { code: 200, event: 'system', message: '会话已清除' })
          return
        }

        send(socket, { code: 400, event: 'error', message: `未知事件类型: ${eventType}` })
      })

      socket.on('close', () => {
        stopHeartbeat()
        // 2026-08-02 P1 安全审计:释放连接槽位 + 清除速率窗口
        userConnectionLimiter.release(userId)
        aiCallRateLimiter.reset(userId)
      })
    })()
  })

  getWsAutoRecoveryManager().setFastify(server)
  getWsAutoRecoveryManager().registerPlugin('ws-ai', {
    getConnections: () => new Map(),
    removeConnection: async () => {},
  })
}

export const wsAi = fp(wsAiPlugin, {
  name: 'ws-ai',
  fastify: '5.x',
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
