// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ws-voice-stream.ts — 实时语音流式会话的网关入口(2026-12-01 立)。
 *
 * 端点:GET /ws/voice/stream?token=<ws-ticket|access-token>
 *
 * 为什么要有这一层(而不是让客户端直连 ai-service):
 *   RN/小程序的 WS 地址默认取 `API_BASE_URL`(`apps/mobile-rn/src/lib/config.ts` 的
 *   `WS_BASE_URL`),即**主 API**;仓里没有给客户端暴露 ai-service 地址的先例。
 *   实时语音的音频帧不能绕开网关 —— 网关这一层承担鉴权、单用户连接数上限、
 *   与既有 `/ws/*` 一致的 close code 语义。
 *
 * 链路:
 *   客户端 ⇄ WS ⇄ 本插件 ⇄ WS ⇄ ai-service `/api/voice/stream`(voice_stream.py)
 *   上游承担:帧审计(逐帧指纹落账)、VAD 自动断句、whisper 转写、引擎回复、
 *   分句 TTS 逐段下发、打断。本插件**只搬字节**,不解析音频、不改协议。
 *
 * 与既有 `/ws/realtime/pcm`(plugins/ws-ai.ts)的关系 —— 两者不是重复,但分工必须写死:
 *    · `/ws/realtime/pcm`:ASR/TTS **能力通道**(客户端发 PCM,`asr.stop` 拿转写;
 *      `tts.request` 拿分块音频;`tts.interrupt` 停播)。把三段串成"一轮对话"的逻辑
 *      在客户端,而仓里没有这条服务端编排 ⇒ 移动端只能按住说话、等整段回合。
 *    · `/ws/voice/stream`:端到端**编排通道**(一次 commit 走完 转写→引擎→分句合成→
 *      逐段下发,客户端只发音频、只听事件),额外带逐帧审计账本与首响埋点。
 *    · 收敛计划(下一刀):把能力通道的 asr/tts 与编排通道合并成一条,避免两套协议漂移;
 *      合并之前本条通道刻意不暴露 asr.stop / tts.request 这类中间件事件(不让客户端
 *      自己再拼一遍编排)。
 *
 * 关键实现选择(两处,都有原因):
 *   ① 不用 `auth-window-buffer.ts`:`sink(raw: Buffer)` 把 `isBinary` 丢了。语音链路
 *      同一连接上既有二进制音频帧、又有 JSON 文本帧,把文本帧当二进制转发会让上游
 *      `receive()` 拿到 bytes 而不是 text —— 协议直接坏掉。本插件自带带 `isBinary`
 *      的早期缓冲(上限 64 帧),鉴权成功后按序回放。
 *   ② 上游连接透传客户端 token:ai-service 的 `verify_access_token` 与本仓
 *      `@ihui/auth` 同一套 access token。客户端若用 ws-ticket(type='ws'),
 *      上游会 1008 拒绝握手 —— 客户端需按 access token 直连(`WebSocketClient`
 *      默认在换票失败后降级直连,即走这条腿)。
 */
import type { FastifyPluginAsync } from 'fastify'
import WebSocket from 'ws'
import { config } from '../config/index.js'
import {
  WsUserConnectionLimiter,
  WS_CLOSE,
  wsAuth,
  wsUpgradeRequiresCredential,
} from './ws-helpers.js'
import { logger } from '../utils/logger.js'

/** 早期缓冲上限(帧):音频 100ms/帧,64 帧 ≈ 6.4s 的握手窗口,再多属异常 */
const EARLY_BUFFER_LIMIT = 64

/** 结构化发送:(ws 实例在 @fastify/websocket 下的类型与 `ws` 库不同,统一在这里断言) */
type SockLike = {
  readyState: number
  send: (data: Buffer | string, opts?: { binary?: boolean }) => void
  close: (code?: number, reason?: string) => void
}

function safeSend(socket: unknown, payload: unknown): void {
  const s = socket as SockLike
  if (s.readyState !== 1 || typeof s.send !== 'function') return
  try {
    s.send(JSON.stringify(payload))
  } catch {
    /* 发送竞态:连接已断,忽略 */
  }
}

export const wsVoiceStream: FastifyPluginAsync = async (server) => {
  /** 单用户同时最多 2 条语音连接(一台设备一条,允许手机+平板) */
  const connLimiter = new WsUserConnectionLimiter(2)

  server.get(
    '/ws/voice/stream',
    { websocket: true, preValidation: wsUpgradeRequiresCredential() },
    async (socket, request) => {
      const token = (request.query as { token?: string }).token
      const pending: Array<{ raw: Buffer; isBinary: boolean }> = []
      let earlyMode = true
      let upstream: WebSocket | null = null
      let closed = false
      const release = (): void => {
        if (closed) return
        closed = true
        pending.length = 0
      }

      socket.on('message', (raw: Buffer, isBinary: boolean) => {
        if (earlyMode) {
          if (pending.length < EARLY_BUFFER_LIMIT) pending.push({ raw, isBinary })
          return
        }
        if (upstream && upstream.readyState === WebSocket.OPEN) {
          try {
            upstream.send(raw, { binary: isBinary })
          } catch {
            /* 上游写竞态,忽略 */
          }
        }
      })

      const userId = await wsAuth(socket, token)
      if (!userId) {
        release()
        return
      }
      if (!connLimiter.acquire(userId)) {
        release()
        safeSend(socket, { type: 'error', stage: 'connection', message: '语音连接数超限' })
        socket.close(WS_CLOSE.TOO_MANY_CONNECTIONS, '语音连接数超限')
        return
      }

      let upstreamUrl: string
      try {
        // 语音走独立精简进程（VOICE_SERVICE_URL，默认 8808）：全功能 ai-service 的后台
        // 任务会把转写拖慢两个数量级，实时对话等不起。留空则回落 AI_SERVICE_URL。
        const url = new URL(config.VOICE_SERVICE_URL || config.AI_SERVICE_URL)
        const proto = url.protocol === 'https:' ? 'wss:' : 'ws:'
        upstreamUrl = `${proto}//${url.host}/api/voice/stream?token=${encodeURIComponent(token ?? '')}`
      } catch {
        connLimiter.release(userId)
        release()
        safeSend(socket, { type: 'error', stage: 'config', message: 'AI_SERVICE_URL 不合法' })
        socket.close(1011, '语音上游未配置')
        return
      }

      upstream = new WebSocket(upstreamUrl)
      upstream.on('open', () => {
        earlyMode = false
        while (pending.length > 0) {
          const frame = pending.shift()
          if (!frame) break
          try {
            upstream?.send(frame.raw, { binary: frame.isBinary })
          } catch {
            /* 回放单帧失败不阻断后续 */
          }
        }
        logger.info(`[ws-voice] 上游已接通 user=${userId}`)
      })
      upstream.on('message', (data: Buffer, isBinary: boolean) => {
        if (socket.readyState !== 1) return
        try {
          ;(socket as unknown as SockLike).send(data, { binary: isBinary })
        } catch {
          /* 客户端已断 */
        }
      })
      upstream.on('error', (err: Error) => {
        logger.warn(`[ws-voice] 上游异常 user=${userId}: ${err.message}`)
        safeSend(socket, { type: 'error', stage: 'upstream', message: err.message })
      })
      upstream.on('close', (code: number, reason: Buffer) => {
        if (closed) return
        release()
        connLimiter.release(userId)
        if (socket.readyState !== 1) return
        // 上游 1008(鉴权失败)原样透给客户端,其余按"上游已结束"处理
        try {
          socket.close(code === 1008 ? 1008 : 1000, String(reason || '上游关闭'))
        } catch {
          /* 已关闭 */
        }
      })

      socket.on('close', () => {
        release()
        connLimiter.release(userId)
        if (upstream && upstream.readyState <= WebSocket.OPEN) {
          try {
            upstream.close(1000, '客户端关闭')
          } catch {
            /* 已关闭 */
          }
        }
      })
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
