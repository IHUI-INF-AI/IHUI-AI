// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 基准专用：把 OpenAI Chat Completions 协议映射到 ai-service 的 /api/llm/complete。
// 仅监听 127.0.0.1，令牌只从环境变量读取；不进入生产链路。
import http from 'node:http'

const PORT = Number(process.env.IHUI_BENCH_SHIM_PORT || 8812)
const AI_BASE = (process.env.IHUI_BENCH_AI_BASE || 'http://127.0.0.1:8803').replace(/\/+$/, '')
const TOKEN = process.env.IHUI_BENCH_TOKEN || ''

const INVISIBLE = /[\u200B-\u200F\u2060-\u2064\uFEFF\u00AD]/g
const sanitize = (value) => {
  if (typeof value === 'string') return value.replace(INVISIBLE, '')
  if (Array.isArray(value)) return value.map(sanitize)
  if (value && typeof value === 'object') {
    const out = {}
    for (const [key, val] of Object.entries(value)) out[key] = sanitize(val)
    return out
  }
  return value
}

const chunk = (model, delta, finishReason = null) => ({
  id: 'chatcmpl-bench-shim',
  object: 'chat.completion.chunk',
  created: Math.floor(Date.now() / 1000),
  model,
  choices: [{ index: 0, delta, finish_reason: finishReason }],
})

const readBody = (req) =>
  new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', (part) => {
      raw += part
      if (raw.length > 8_000_000) reject(new Error('request too large'))
    })
    req.on('end', () => resolve(raw))
    req.on('error', reject)
  })

const writeJson = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/v1/models') {
    return writeJson(res, 200, { object: 'list', data: [] })
  }
  if (req.method !== 'POST' || !req.url?.startsWith('/v1/chat/completions')) {
    return writeJson(res, 404, { error: { message: 'not found' } })
  }
  if (!TOKEN) return writeJson(res, 500, { error: { message: 'IHUI_BENCH_TOKEN missing' } })

  let body
  try {
    body = sanitize(JSON.parse(await readBody(req)))
  } catch (error) {
    return writeJson(res, 400, { error: { message: `bad request: ${error.message}` } })
  }

  const upstreamBody = {
    model: body.model,
    messages: body.messages,
    stream: false,
    ...(body.tools ? { tools: body.tools } : {}),
    ...(body.tool_choice ? { tool_choice: body.tool_choice } : {}),
    ...(body.temperature !== undefined ? { temperature: body.temperature } : {}),
    ...(body.max_tokens !== undefined ? { max_tokens: body.max_tokens } : {}),
  }

  let upstream
  try {
    upstream = await fetch(`${AI_BASE}/api/llm/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
      body: JSON.stringify(upstreamBody),
      signal: AbortSignal.timeout(300_000),
    })
  } catch (error) {
    return writeJson(res, 502, { error: { message: `ai-service unreachable: ${error.message}` } })
  }

  const text = await upstream.text()
  let result
  try {
    result = JSON.parse(text)
  } catch {
    return writeJson(res, 502, { error: { message: text.slice(0, 500) || `HTTP ${upstream.status}` } })
  }
  if (!upstream.ok || result.error) {
    return writeJson(res, upstream.status || 502, {
      error: { message: result.error_message || result.error || `HTTP ${upstream.status}` },
    })
  }

  const model = result.model || body.model || 'unknown'
  const content = typeof result.content === 'string' ? result.content : ''
  const toolCalls = Array.isArray(result.tool_calls) ? result.tool_calls : []
  const finishReason = result.finish_reason || (toolCalls.length ? 'tool_calls' : 'stop')
  console.log(
    `[bench-shim] req=${body.model || '-'} actual=${model} tier=${result._ihui_tier || '-'} combo=${result.combo_used || '-'} tools=${toolCalls.length}`,
  )

  if (body.stream !== true) {
    return writeJson(res, 200, {
      id: 'chatcmpl-bench-shim',
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model,
      choices: [
        {
          index: 0,
          message: {
            role: 'assistant',
            content,
            ...(toolCalls.length ? { tool_calls: toolCalls } : {}),
          },
          finish_reason: finishReason,
        },
      ],
      usage: result.usage,
    })
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  })
  const send = (payload) => res.write(`data: ${JSON.stringify(payload)}\n\n`)
  send(chunk(model, { role: 'assistant' }))
  if (content) send(chunk(model, { content }))
  toolCalls.forEach((call, index) => {
    send(
      chunk(model, {
        tool_calls: [
          {
            index,
            id: call.id || `call_bench_${index}`,
            type: 'function',
            function: {
              name: call.function?.name || '',
              arguments: call.function?.arguments || '{}',
            },
          },
        ],
      }),
    )
  })
  send(chunk(model, {}, finishReason))
  res.write('data: [DONE]\n\n')
  res.end()
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[bench-shim] listening 127.0.0.1:${PORT} -> ${AI_BASE}/api/llm/complete`)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
