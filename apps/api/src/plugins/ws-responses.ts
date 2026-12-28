/**
 * OpenAI Responses WebSocket 入口（第 258 批，对标 Magpie `/v1/responses` WebSocket）。
 *
 * 路径：`GET /v1/responses`（Upgrade: websocket）
 * 连接前走 `requireApiKeyAuth`，协议帧 `{type:"response.create", ...}` 通过进程内
 * `server.inject('POST /v1/responses')` 复用既有 HTTP 路由的全部处理与计费；
 * 返回的 SSE 事件按顺序作为 JSON 帧回推，连接可连续承载多轮 response.create。
 */
import type { FastifyPluginAsync } from 'fastify'
import type { WebSocket } from '@fastify/websocket'
import { requireApiKeyAuth } from './api-key-auth.js'
import {
  RESPONSES_WS_MAX_FRAME_BYTES,
  buildResponsesWsForwardPayload,
  parseResponsesSseEvents,
  responsesWsErrorEvent,
  responsesWsErrorFromResponse,
  responsesWsForwardHeaders,
} from '../services/relay-responses-ws.js'

function frameText(raw: unknown): string {
  if (typeof raw === 'string') return raw
  if (Buffer.isBuffer(raw)) return raw.toString('utf8')
  if (Array.isArray(raw)) return Buffer.concat(raw).toString('utf8')
  if (raw instanceof ArrayBuffer) return Buffer.from(raw).toString('utf8')
  if (ArrayBuffer.isView(raw)) {
    return Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength).toString('utf8')
  }
  return ''
}

function safeSend(socket: WebSocket, event: unknown): void {
  if (socket.readyState !== 1) return
  try {
    socket.send(JSON.stringify(event))
  } catch {
    /* 发送竞态：连接已断，忽略 */
  }
}

export const wsResponses: FastifyPluginAsync = async (server) => {
  server.get(
    '/v1/responses',
    { websocket: true, preValidation: [requireApiKeyAuth] },
    (socket, request) => {
      let closed = false
      // 同一连接上的 response.create 顺序处理，避免两个请求的事件帧交叉。
      let chain: Promise<void> = Promise.resolve()

      socket.on('close', () => {
        closed = true
      })

      socket.on('message', (raw) => {
        const text = frameText(raw)
        chain = chain
          .then(async () => {
            if (closed) return
            if (Buffer.byteLength(text, 'utf8') > RESPONSES_WS_MAX_FRAME_BYTES) {
              safeSend(
                socket,
                responsesWsErrorEvent(
                  413,
                  `WebSocket 帧超过上限 ${RESPONSES_WS_MAX_FRAME_BYTES} 字节`,
                  'invalid_request_error',
                  'payload_too_large',
                ),
              )
              return
            }
            let parsed: unknown
            try {
              parsed = JSON.parse(text)
            } catch {
              safeSend(
                socket,
                responsesWsErrorEvent(
                  400,
                  'WebSocket 帧不是合法 JSON',
                  'invalid_request_error',
                  'invalid_json',
                ),
              )
              return
            }
            const built = buildResponsesWsForwardPayload(parsed)
            if (!built.ok) {
              safeSend(socket, built.error)
              return
            }
            try {
              const res = await server.inject({
                method: 'POST',
                url: '/v1/responses',
                headers: responsesWsForwardHeaders(request.headers as Record<string, unknown>),
                payload: built.payload,
              })
              if (res.statusCode >= 400) {
                safeSend(socket, responsesWsErrorFromResponse(res.statusCode, res.body))
                return
              }
              const events = parseResponsesSseEvents(res.body)
              if (events.length === 0) {
                safeSend(
                  socket,
                  responsesWsErrorEvent(
                    502,
                    '上游未返回可解析的 Responses 事件',
                    'server_error',
                    'empty_response',
                  ),
                )
                return
              }
              for (const event of events) {
                if (closed) break
                safeSend(socket, event)
              }
            } catch (error) {
              safeSend(
                socket,
                responsesWsErrorEvent(
                  500,
                  error instanceof Error ? error.message : 'Responses 请求处理失败',
                  'server_error',
                  'proxy_failed',
                ),
              )
            }
          })
          .catch((error) => {
            safeSend(
              socket,
              responsesWsErrorEvent(
                500,
                error instanceof Error ? error.message : 'Responses WebSocket 处理失败',
                'server_error',
                'ws_handler_failed',
              ),
            )
          })
      })
    },
  )
}
