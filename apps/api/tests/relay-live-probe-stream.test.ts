// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * 探针流式判定回归(2027-01-01):
 * 角色帧/HTTP 200 错误信封等非内容帧不能被占位预览 "(无增量首帧)" 当成 PASS;
 * 必须读到有效内容/finish 帧才算通过,否则按空流失败并保留原始帧摘要。
 */
import { describe, expect, it } from 'vitest'
import {
  chatViaExecuteChat,
  chatViaSingleRequest,
  probePoolModelOnAccount,
} from '../src/services/relay-live-probe.js'
import {
  registerRelayAdapter,
  type AdapterAccountContext,
  type RelayUpstreamAdapter,
} from '../src/services/relay-upstream-adapters.js'
import { registerAllRelayAdapters } from '../src/services/upstream-adapters/index.js'

const ctx = { row: { proxyUrl: null }, credentials: {} } as unknown as AdapterAccountContext

function sseResponse(frames: unknown[]): Response {
  const body = frames
    .map((frame) => `data: ${typeof frame === 'string' ? frame : JSON.stringify(frame)}\n\n`)
    .join('')
  return new Response(body, {
    status: 200,
    headers: { 'content-type': 'text/event-stream' },
  })
}

function fakeFetch(response: Response): typeof fetch {
  return (async () => response) as unknown as typeof fetch
}

function singleRequestAdapter(): RelayUpstreamAdapter {
  return {
    buildChatRequest: () => ({
      url: 'http://probe.test/v1/chat/completions',
      method: 'POST',
      headers: {},
      body: {},
    }),
    translateStreamChunk: (_ctx: AdapterAccountContext, rawFrame: string) => {
      const payload = rawFrame.replace(/^data:\s*/, '')
      return { openaiChunk: JSON.parse(payload) as Record<string, unknown> }
    },
    translateNonStream: (_ctx: AdapterAccountContext, body: unknown) =>
      body as Record<string, unknown>,
  } as unknown as RelayUpstreamAdapter
}

describe('relay live probe stream判定', () => {
  it('单请求流式:先收到角色帧不提前判通过,读到内容帧才返回', async () => {
    const response = sseResponse([
      { choices: [{ delta: { role: 'assistant' }, finish_reason: null }] },
      { choices: [{ delta: { content: 'pong' }, finish_reason: null }] },
      '[DONE]',
    ])
    await expect(
      chatViaSingleRequest(
        singleRequestAdapter(),
        ctx,
        'm',
        true,
        1000,
        undefined,
        fakeFetch(response),
      ),
    ).resolves.toBe('首帧 content="pong"')
  })

  it('单请求流式:只有 HTTP 200 错误信封帧时必须失败并保留原始帧', async () => {
    const response = sseResponse([{ code: 11102, msg: 'model not found' }, '[DONE]'])
    await expect(
      chatViaSingleRequest(
        singleRequestAdapter(),
        ctx,
        'm',
        true,
        1000,
        undefined,
        fakeFetch(response),
      ),
    ).rejects.toThrow(/未产生有效内容帧.*11102/)
  })

  it('单请求流式:只有 usage 帧没有内容/finish 时必须失败', async () => {
    const response = sseResponse([
      { choices: [], usage: { prompt_tokens: 1, completion_tokens: 0, total_tokens: 1 } },
      '[DONE]',
    ])
    await expect(
      chatViaSingleRequest(
        singleRequestAdapter(),
        ctx,
        'm',
        true,
        1000,
        undefined,
        fakeFetch(response),
      ),
    ).rejects.toThrow(/未产生有效内容帧/)
  })

  it('单请求非流式:空 choices + 适配器补出的 usage:{} 不能冒充有效 completion', async () => {
    const response = new Response(
      JSON.stringify({
        id: 'chatcmpl-probe',
        object: 'chat.completion',
        choices: [],
        usage: {},
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    )
    await expect(
      chatViaSingleRequest(
        singleRequestAdapter(),
        ctx,
        'm',
        false,
        1000,
        undefined,
        fakeFetch(response),
      ),
    ).rejects.toThrow(/空 completion/)
  })

  it('单请求非流式:HTTP 200 错误信封必须失败,模型不存在归 not_found', async () => {
    const response = new Response(
      JSON.stringify({ error: { message: 'model: claude-3 not found', type: 'not_found_error' } }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    )
    await expect(
      chatViaSingleRequest(
        singleRequestAdapter(),
        ctx,
        'm',
        false,
        1000,
        undefined,
        fakeFetch(response),
      ),
    ).rejects.toMatchObject({ kind: 'not_found' })
  })

  it('单请求非流式:上游强制流式返回 error finish_reason 必须失败', async () => {
    const response = sseResponse([{ choices: [{ delta: {}, finish_reason: 'error' }] }, '[DONE]'])
    await expect(
      chatViaSingleRequest(
        singleRequestAdapter(),
        ctx,
        'm',
        false,
        1000,
        undefined,
        fakeFetch(response),
      ),
    ).rejects.toThrow(/error finish_reason/)
  })

  it('单请求流式:带 error 字段但夹带 content 的错误帧也必须失败', async () => {
    const response = sseResponse([
      { error: { message: 'model not found' }, choices: [{ delta: { content: 'err' } }] },
      '[DONE]',
    ])
    await expect(
      chatViaSingleRequest(
        singleRequestAdapter(),
        ctx,
        'm',
        true,
        1000,
        undefined,
        fakeFetch(response),
      ),
    ).rejects.toMatchObject({ kind: 'not_found' })
  })

  it('executeChat 非流式:错误帧 completion 必须失败', async () => {
    const adapter = {
      executeChat: async () => ({
        completion: { error: { message: 'model not found' } },
      }),
    } as unknown as RelayUpstreamAdapter
    await expect(
      chatViaExecuteChat(adapter, ctx, 'm', false, 1000, undefined, fakeFetch(sseResponse([]))),
    ).rejects.toMatchObject({ kind: 'not_found' })
  })

  it('executeChat 流式:角色帧后无内容帧判失败,读到内容帧才通过', async () => {
    const roleOnly = {
      executeChat: async () => ({
        stream: (async function* () {
          yield { choices: [{ delta: { role: 'assistant' }, finish_reason: null }] }
        })(),
      }),
    } as unknown as RelayUpstreamAdapter
    await expect(
      chatViaExecuteChat(roleOnly, ctx, 'm', true, 1000, undefined, fakeFetch(sseResponse([]))),
    ).rejects.toThrow(/未产生有效内容帧/)

    const withContent = {
      executeChat: async () => ({
        stream: (async function* () {
          yield { choices: [{ delta: { role: 'assistant' }, finish_reason: null }] }
          yield { choices: [{ delta: { content: 'pong' }, finish_reason: null }] }
        })(),
      }),
    } as unknown as RelayUpstreamAdapter
    await expect(
      chatViaExecuteChat(withContent, ctx, 'm', true, 1000, undefined, fakeFetch(sseResponse([]))),
    ).resolves.toBe('首帧 content="pong"')
  })

  it('号池复测:适配器抛出的模型不存在文本归 not_found,不误判成临时网络', async () => {
    registerAllRelayAdapters()
    registerRelayAdapter({
      providerCode: 'trae',
      buildChatRequest: () => {
        throw new Error('unused')
      },
      translateStreamChunk: () => null,
      translateNonStream: (_c: AdapterAccountContext, body: unknown) =>
        body as Record<string, unknown>,
      checkHealth: async () => ({ ok: true }),
      isAuthFailure: () => false,
      executeChat: async () => {
        throw new Error('model [trae/Ghost] service info not found')
      },
    } as unknown as RelayUpstreamAdapter)
    const outcome = await probePoolModelOnAccount(
      'trae',
      { id: 'probe-acc', proxyUrl: null } as never,
      {} as never,
      'Ghost',
      { fetchImpl: fakeFetch(new Response('')) },
    )
    expect(outcome).toMatchObject({ ok: false, kind: 'not_found' })
  })

  it('号池复测:裸 404/HTML 网关错误页不算模型不存在,按临时 server 归类', async () => {
    registerAllRelayAdapters()
    registerRelayAdapter({
      ...singleRequestAdapter(),
      providerCode: 'trae',
      isAuthFailure: () => false,
      checkHealth: async () => ({ ok: true }),
    } as unknown as RelayUpstreamAdapter)
    const outcome = await probePoolModelOnAccount(
      'trae',
      { id: 'probe-gw', proxyUrl: null } as never,
      {} as never,
      'Any',
      {
        fetchImpl: fakeFetch(
          new Response('<html><body>404 Not Found</body></html>', { status: 404 }),
        ),
      },
    )
    expect(outcome).toMatchObject({ ok: false, kind: 'server' })
  })
})
