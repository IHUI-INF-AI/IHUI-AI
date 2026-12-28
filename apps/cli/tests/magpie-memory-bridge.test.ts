// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it, vi } from 'vitest'
import { PassThrough } from 'node:stream'
import {
  createMemoryBridge,
  memoryBridgeHeaders,
  parseMemoryBridgeResponse,
  runMemoryStdioBridge,
  type MemoryBridgeOptions,
} from '../src/commands/magpie-memory-bridge.js'
import {
  createStdioFrameDecoder,
  encodeContentLength,
  encodeNdjson,
} from '../src/tools/mcp-stdio-framing.js'

function bridgeOptions(overrides: Partial<MemoryBridgeOptions> = {}): MemoryBridgeOptions {
  return {
    endpoint: 'http://127.0.0.1:8802/mcp/magpie/memory',
    apiKey: 'gateway-secret',
    client: 'codex',
    cwd: 'C:/work/demo',
    ...overrides,
  }
}

describe('Magpie 记忆 MCP stdio 桥', () => {
  it('请求头带鉴权、调用方与项目标识，不伪造浏览器来源', () => {
    const headers = memoryBridgeHeaders(
      bridgeOptions({
        projectKey: 'github.com/acme/demo',
        projectName: 'demo',
        projectRoot: 'C:/work/demo',
      }),
      'session-9',
    )
    expect(headers).toEqual({
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      authorization: 'Bearer gateway-secret',
      'x-magpie-mcp-client': 'codex',
      'x-magpie-cwd': 'C:/work/demo',
      'x-magpie-memory-project-key': 'github.com/acme/demo',
      'x-magpie-memory-project-name': 'demo',
      'x-magpie-memory-project-root': 'C:/work/demo',
      'mcp-session-id': 'session-9',
    })
    const minimal = memoryBridgeHeaders(bridgeOptions())
    expect(minimal['x-magpie-memory-project-key']).toBeUndefined()
    expect(minimal['mcp-session-id']).toBeUndefined()
  })

  it('解析 JSON 与 SSE 响应，空响应不输出', () => {
    expect(
      parseMemoryBridgeResponse(
        '{"jsonrpc":"2.0","id":1,"result":{"ok":true}}',
        'application/json',
      ),
    ).toEqual({ jsonrpc: '2.0', id: 1, result: { ok: true } })
    expect(
      parseMemoryBridgeResponse(
        'event: message\ndata: {"jsonrpc":"2.0","id":2,"result":{"x":1}}\n\n',
        'text/event-stream; charset=utf-8',
      ),
    ).toEqual({ jsonrpc: '2.0', id: 2, result: { x: 1 } })
    expect(
      parseMemoryBridgeResponse(
        'data: {"jsonrpc":"2.0","id":3,"result":{"a":1}}\n\ndata: {"jsonrpc":"2.0","method":"notifications/progress","params":{"progress":1}}\n\n',
        'text/event-stream',
      ),
    ).toEqual([
      { jsonrpc: '2.0', id: 3, result: { a: 1 } },
      { jsonrpc: '2.0', method: 'notifications/progress', params: { progress: 1 } },
    ])
    expect(parseMemoryBridgeResponse('', 'application/json')).toBeNull()
    expect(parseMemoryBridgeResponse('not json', 'application/json')).toBeNull()
  })

  it('NDJSON 双向转发：保留会话头并把第二次请求带到后续消息', async () => {
    const input = new PassThrough()
    const output = new PassThrough()
    const chunks: Buffer[] = []
    output.on('data', (chunk: Buffer) => chunks.push(Buffer.from(chunk)))
    const requests: Array<{ url: string; init: RequestInit }> = []
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { id?: number; method?: string }
      requests.push({ url: String(url), init: init ?? {} })
      if (body.method === 'initialize') {
        return new Response(
          JSON.stringify({
            jsonrpc: '2.0',
            id: body.id,
            result: { protocolVersion: '2025-06-18' },
          }),
          {
            status: 200,
            headers: { 'content-type': 'application/json', 'mcp-session-id': 'session-abc' },
          },
        )
      }
      return new Response(
        `event: message\ndata: ${JSON.stringify({
          jsonrpc: '2.0',
          id: body.id,
          result: { content: [{ type: 'text', text: 'remembered' }] },
        })}\n\n`,
        { status: 200, headers: { 'content-type': 'text/event-stream' } },
      )
    }) as unknown as typeof fetch

    const run = runMemoryStdioBridge(bridgeOptions({ projectKey: 'github.com/acme/demo' }), {
      input,
      output,
      fetchImpl,
    })
    input.write(
      encodeNdjson({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { clientInfo: { name: 'Codex' } },
      }),
    )
    input.write(
      encodeNdjson({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'memory_search', arguments: { query: '偏好' } },
      }),
    )
    input.end()
    await run

    const frames = chunks
      .join('')
      .split(/\r?\n/)
      .filter((line) => line.trim())
      .map((line) => JSON.parse(line) as { id?: number; result?: unknown })
    expect(frames.map((f) => f.id)).toEqual([1, 2])
    expect(frames[1]?.result).toEqual({ content: [{ type: 'text', text: 'remembered' }] })

    expect(requests).toHaveLength(2)
    expect(requests[0]?.url).toBe('http://127.0.0.1:8802/mcp/magpie/memory')
    const firstHeaders = requests[0]?.init.headers as Record<string, string>
    expect(firstHeaders.authorization).toBe('Bearer gateway-secret')
    expect(firstHeaders['x-magpie-mcp-client']).toBe('codex')
    expect(firstHeaders['x-magpie-cwd']).toBe('C:/work/demo')
    expect(firstHeaders['x-magpie-memory-project-key']).toBe('github.com/acme/demo')
    expect(firstHeaders['mcp-session-id']).toBeUndefined()
    const secondHeaders = requests[1]?.init.headers as Record<string, string>
    expect(secondHeaders['mcp-session-id']).toBe('session-abc')
    expect(requests[1]?.init.method).toBe('POST')
  })

  it('Content-Length 分帧可用，通知 202 不产生输出，HTTP 错误转成 JSON-RPC 错误', async () => {
    const input = new PassThrough()
    const output = new PassThrough()
    const chunks: Buffer[] = []
    output.on('data', (chunk: Buffer) => chunks.push(Buffer.from(chunk)))
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 202 }))
      .mockResolvedValueOnce(
        new Response('gateway key forbidden', { status: 403, statusText: 'Forbidden' }),
      ) as unknown as typeof fetch

    const run = runMemoryStdioBridge(bridgeOptions({ framing: 'content-length' }), {
      input,
      output,
      fetchImpl,
    })
    input.write(
      encodeContentLength({
        jsonrpc: '2.0',
        method: 'notifications/initialized',
      }),
    )
    input.write(
      encodeContentLength({
        jsonrpc: '2.0',
        id: 7,
        method: 'tools/list',
      }),
    )
    input.end()
    await run

    const decoded = createStdioFrameDecoder().push(Buffer.concat(chunks))
    expect(decoded).toHaveLength(1)
    expect(decoded[0]).toMatchObject({
      jsonrpc: '2.0',
      id: 7,
      error: { code: -32000 },
    })
    expect(JSON.stringify(decoded[0])).toContain('HTTP 403: gateway key forbidden')
  })

  it('网络不可达时返回 JSON-RPC 错误而不是让桥接退出', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error('connect ECONNREFUSED')
    }) as unknown as typeof fetch
    const bridge = createMemoryBridge(bridgeOptions(), fetchImpl)
    const frame = await bridge.handleMessage({
      jsonrpc: '2.0',
      id: 11,
      method: 'tools/list',
    })
    expect(frame).toContain('"id":11')
    expect(frame).toContain('magpie memory MCP unreachable')
    expect(frame).toContain('ECONNREFUSED')
  })
})
