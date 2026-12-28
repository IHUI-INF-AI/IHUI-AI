// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池最小网关(2026-12-04 立)。
 *
 * 为什么有这一枚:完整 apps/api 需要 Fastify + 全套插件,在本机 node_modules
 * 有多处悬空链接时起不来;而号池真正的转发能力只有 forwardToAccountPool 一条。
 * 本文件把那条能力接成一个 40 行的 OpenAI 兼容 HTTP 端点,供 ai-service /
 * benchmarks 直连,不依赖任何 Fastify 插件。
 *
 * 端口:8812(与 src 内注释提到的"本机 8812 号池网关"同一号位)。
 * 跑法:node <tsx> apps/api/scripts/pool-mini-gateway.ts(工作目录 apps/api)。
 * 非流式优先:先证明链路通;流式按 SSE 原样透传上游 body。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import 'dotenv/config'
import http from 'node:http'
import { forwardToAccountPool } from '../src/services/relay-account-forwarder.js'
import { ensureQoderBridge } from '../src/services/qoder-bridge-client.js'
import {
  isRelayPluginMiddlewareEnabled,
  MiddlewareRejectError,
  runRequestMiddleware,
} from '../src/services/relay-plugin-middleware.js'
import { registerAllRelayAdapters } from '../src/services/upstream-adapters/index.js'

registerAllRelayAdapters()

const PORT = Number(process.env.POOL_GATEWAY_PORT ?? 8813)
// 本地 WorkBuddy / 桌面客户端通道：显式指定号池归属用户，才能选中该用户的个人号
// （豆包免费通道 / WorkBuddy 等），而不是只落到公开运营池。未配置时保持旧匿名行为。
const OWNER_USER_ID = process.env.POOL_GATEWAY_OWNER_USER_ID?.trim() ?? ''

// 全局并发闸：桥的 SDK worker 扛不住多路同时开工（2026-12-04 实测 4 路并发
// 直接把桥打成 exit 1，请求全 fetch failed）。串行化到 1 之后稳定，但总管之外
// 可能还有别处调用，留 2 的余量：多余请求在网关侧排队，而不是压到桥上。
const MAX_GW_CONCURRENCY = Math.max(1, Number(process.env.POOL_GATEWAY_MAX_CONCURRENCY ?? 2))
let gwInflight = 0

async function acquireGwSlot(): Promise<void> {
  while (gwInflight >= MAX_GW_CONCURRENCY) {
    await new Promise((r) => setTimeout(r, 80))
  }
  gwInflight += 1
}

function releaseGwSlot(): void {
  gwInflight = Math.max(0, gwInflight - 1)
}

function normalizeGatewayModel(raw: string): string {
  const value = raw.trim()
  if (value.startsWith('custom-local:')) return value.slice('custom-local:'.length)
  if (value.startsWith('custom:')) return value.slice('custom:'.length)
  return value
}

function json(res: http.ServerResponse, status: number, payload: unknown): void {
  // 流式转发已经开始后不能再写头：ERR_HTTP_HEADERS_SENT 会掀翻整个网关进程
  // （2026-12-04 实测：上游流式中断 → catch 回 500 → 进程崩，12 个号池全线不可用）。
  if (res.headersSent || res.writableEnded) {
    try {
      if (!res.writableEnded) res.end()
    } catch {
      /* 连接已断，忽略 */
    }
    return
  }
  const body = JSON.stringify(payload)
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
  res.end(body)
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url?.startsWith('/health')) {
    json(res, 200, { status: 'ok', service: 'pool-mini-gateway' })
    return
  }
  // OpenAI 兼容的模型清单探针（LiteLLM / 各客户端启动时会先拉它，404 会被当成网关不可用）。
  if (req.method === 'GET' && req.url?.startsWith('/v1/models')) {
    json(res, 200, {
      object: 'list',
      data: [
        { id: 'doubao/person-deepseek-v4-1-flash-261017', object: 'model', owned_by: 'doubao-pool' },
        { id: 'trae/deepseek-v4.1-flash-1214', object: 'model', owned_by: 'trae-pool' },
        { id: 'qoder/qmodel_latest', object: 'model', owned_by: 'qoder-pool' },
        { id: 'qoder/qmodel_38max', object: 'model', owned_by: 'qoder-pool' },
        { id: 'qoder/qfmodel', object: 'model', owned_by: 'qoder-pool' },
        { id: 'qoder/mmodel_latest', object: 'model', owned_by: 'qoder-pool' },
      ],
    })
    return
  }
  if (req.method !== 'POST' || !req.url?.startsWith('/v1/chat/completions')) {
    json(res, 404, { error: { message: 'only POST /v1/chat/completions' } })
    return
  }
  let raw = ''
  try {
    for await (const chunk of req) raw += chunk
  } catch {
    json(res, 400, { error: { message: 'read body failed' } })
    return
  }
  let body: Record<string, unknown>
  try {
    body = JSON.parse(raw) as Record<string, unknown>
  } catch {
    json(res, 400, { error: { message: 'invalid json' } })
    return
  }
  const model = normalizeGatewayModel(String(body.model ?? ''))
  if (!model) {
    json(res, 400, { error: { message: 'model required' } })
    return
  }
  const stream = body.stream === true
  // 插件 JS 中间件 onRequest（2026-12-23）：迷你网关此前直连 forwardToAccountPool，
  // 绕过了 forwardToChannel 的插件链；这里复用同一套 relay-plugin-middleware，
  // 让 18815 豆包号池链路与主网关一样执行插件（如 prompt-override 的提示词预设）。
  let outboundBody: Record<string, unknown> = { model, messages: body.messages, stream }
  for (const key of [
    'temperature',
    'top_p',
    'tools',
    'tool_choice',
    'response_format',
    'stop',
    'reasoning_effort',
  ] as const) {
    if (body[key] !== undefined) outboundBody[key] = body[key]
  }
  const maxTokens = body.max_tokens ?? body.maxTokens
  if (maxTokens !== undefined) outboundBody.max_tokens = maxTokens
  let middlewareState: Record<string, unknown> | undefined
  if (isRelayPluginMiddlewareEnabled()) {
    middlewareState = {}
    try {
      const mw = await runRequestMiddleware({
        body: outboundBody,
        model,
        endpoint: 'chat',
        stream,
        state: middlewareState,
      })
      outboundBody = mw.value.body
    } catch (err) {
      if (err instanceof MiddlewareRejectError) {
        json(res, err.status, { error: { message: err.message, type: 'middleware_rejected' } })
        return
      }
      middlewareState = undefined
      console.warn('[pool-mini-gateway] 插件中间件执行异常，已跳过:', errorMessage(err))
    }
  }
  await acquireGwSlot()
  try {
    const callOnce = () =>
      forwardToAccountPool(
        {
          model,
          messages: outboundBody.messages as Array<{ role: string; content?: unknown }>,
          stream,
          ...(OWNER_USER_ID ? { userId: OWNER_USER_ID } : {}),
          temperature: outboundBody.temperature as number | undefined,
          maxTokens: outboundBody.max_tokens as number | undefined,
          topP: outboundBody.top_p as number | undefined,
          tools: outboundBody.tools as unknown[] | undefined,
          toolChoice: outboundBody.tool_choice,
          responseFormat: outboundBody.response_format,
          stop: outboundBody.stop as string | string[] | undefined,
          reasoningEffort: outboundBody.reasoning_effort as string | number | undefined,
          ...(middlewareState ? { bodyOverride: outboundBody } : {}),
        },
        model,
        middlewareState ? { middlewareState } : undefined,
      )
    let result = await callOnce()
    // Trae 类上游同一账号一次只允许一个会话,并发/连发会回 409 operation_in_progress
    // 并给出 retry_after_seconds。这里按上游提示重试,不改变业务语义。
    // 2026-12-04 追加:桥进程被回收/重建的那几秒,请求会撞 fetch failed / ECONNREFUSED
    // (连接级,请求没到达模型、没花钱)。这类"上游暂时不在"按 1.8s/3s/7s 退避重试,
    // 否则每个冷启动的第一个请求必然失败。terminated(流式半包)不在此列 —— 它已经
    // 花掉了一次生成,重发等于双倍扣分,交给 ai-service 的降级链处理。
    const RETRYABLE = /operation_in_progress|HTTP 409|fetch failed|ECONNREFUSED|socket hang up/i
    const delays = [1800, 3000, 7000]
    for (const delay of delays) {
      if (!result || result.ok || !RETRYABLE.test(result.reason)) break
      await new Promise((r) => setTimeout(r, delay))
      result = await callOnce()
    }
    if (!result) {
      json(res, 404, {
        error: { message: `no pool route for model: ${model}`, type: 'pool_no_route' },
      })
      return
    }
    if (!result.ok) {
      json(res, result.lastHttpStatus ?? 502, {
        error: { message: result.reason, type: 'pool_failed' },
        lastHttpStatus: result.lastHttpStatus ?? null,
      })
      return
    }
    if (stream && result.response.body) {
      res.writeHead(200, {
        'content-type':
          result.response.headers.get('content-type') ?? 'text/event-stream; charset=utf-8',
        'cache-control': 'no-cache',
        connection: 'keep-alive',
      })
      const reader = result.response.body.getReader()
      try {
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          res.write(value)
        }
      } catch (streamErr) {
        // 上游中途断流（undici 的 "terminated"）：把这一轮如实收尾，交给
        // ai-service 的降级链接管；绝不能向上抛，否则整个网关陪葬。
        console.warn('[pool-mini-gateway] 上游流式中断:', errorMessage(streamErr))
      }
      try {
        res.end()
      } catch {
        /* 客户端已断开 */
      }
      return
    }
    const text = await result.response.text()
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' })
    res.end(text)
  } catch (err) {
    const message = errorMessage(err)
    if (res.headersSent) {
      // 头已发出：只能收尾，不能再追加 JSON 错误体
      console.error('[pool-mini-gateway] 流式已开始后异常:', message)
      try {
        res.end()
      } catch {
        /* 忽略 */
      }
      return
    }
    json(res, 500, { error: { message, type: 'gateway_error' } })
  } finally {
    releaseGwSlot()
  }
})

// 网关是无状态代理：单个请求的异常不允许拖垮整条号池（12 个账号共用一个进程）。
process.on('uncaughtException', (err) => {
  console.error('[pool-mini-gateway] uncaughtException:', err)
})
process.on('unhandledRejection', (reason) => {
  console.error('[pool-mini-gateway] unhandledRejection:', reason)
})

server.on('clientError', (_err, socket) => {
  try {
    socket.destroy()
  } catch {
    /* 忽略 */
  }
})

// 桥主动巡检（2026-12-05）：桥是外部 Electron 进程，空闲期也会 exit=1（实测 33 次）。
// 懒重启要等下一次真实请求才发现，冷启动要多等 10-15 秒。这里把 ensure 变成
// 周期动作：ensureQoderBridge 内部先 ping /healthz，活着直接返回、死了就地重建，
// 于是"下一次请求"永远落在已就绪的桥上。定时器 unref，不阻止进程退出。
const BRIDGE_KEEPALIVE_MS = Math.max(
  5000,
  Number(process.env.POOL_GATEWAY_BRIDGE_KEEPALIVE_MS ?? 30_000),
)

function startBridgeKeeper(): void {
  const timer = setInterval(() => {
    void ensureQoderBridge()
      .then((ep) => {
        if (!ep?.pid) console.warn('[pool-mini-gateway] 桥巡检：未取到端点，等待下一轮')
      })
      .catch((e) => {
        // 重建失败按退避留给下一轮，这里只留痕：连续失败会每分钟刷一条，便于定位
        console.warn('[pool-mini-gateway] 桥巡检重建失败:', e instanceof Error ? e.message : e)
      })
  }, BRIDGE_KEEPALIVE_MS)
  timer.unref?.()
}

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[pool-mini-gateway] listening on http://127.0.0.1:${PORT}`)
  startBridgeKeeper()
  // 预热桥：Electron 起来要 10-15 秒。等第一个真实请求再拉，会把那次请求拖进
  // 冷启动窗口（虽然有连接级重试兜底，但没必要让用户等）。这里只起进程，不花积分。
  void ensureQoderBridge()
    .then((ep) => console.log(`[pool-mini-gateway] 桥已预热 pid=${ep?.pid ?? 'unknown'}`))
    .catch((e) =>
      console.warn('[pool-mini-gateway] 桥预热失败:', e instanceof Error ? e.message : e),
    )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
