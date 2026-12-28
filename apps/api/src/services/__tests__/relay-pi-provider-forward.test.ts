// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  clearPiPluginCache,
  listPiGatewayModels,
  piGatewayModelId,
} from '../relay-pi-plugin-service.js'
import {
  forwardToPiProvider,
  parsePiModelName,
  piGatewayModelId as forwardModelId,
} from '../relay-pi-provider-forward.js'
import { forwardToChannel } from '../relay-upstream-forwarder.js'

const originalPluginDir = process.env['RELAY_PLUGIN_DIR']
const originalAuthConfig = process.env['RELAY_PI_AUTH_CONFIG']
const originalOpenAIKey = process.env['PI_OPENAI_KEY']
const originalAnthropicKey = process.env['PI_ANTH_KEY']
const tempRoots: string[] = []

function tempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), prefix))
  tempRoots.push(dir)
  return dir
}

function writePlugin(source: string): void {
  const root = tempDir('ihui-pi-gw-plugins-')
  const dir = path.join(root, 'gw-pi-pkg')
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    path.join(dir, 'package.json'),
    JSON.stringify({ name: 'gw-pi-pkg', keywords: ['pi-package'], pi: { extensions: ['./plugin.mjs'] } }),
  )
  writeFileSync(path.join(dir, 'plugin.mjs'), source)
  process.env['RELAY_PLUGIN_DIR'] = root
}

beforeEach(() => {
  process.env['RELAY_PI_AUTH_CONFIG'] = path.join(tempDir('ihui-pi-gw-auth-'), 'auth.json')
  process.env['PI_OPENAI_KEY'] = 'sk-openai-test'
  process.env['PI_ANTH_KEY'] = 'sk-anth-test'
  clearPiPluginCache()
})

afterEach(() => {
  clearPiPluginCache()
  for (const [key, original] of [
    ['RELAY_PLUGIN_DIR', originalPluginDir],
    ['RELAY_PI_AUTH_CONFIG', originalAuthConfig],
    ['PI_OPENAI_KEY', originalOpenAIKey],
    ['PI_ANTH_KEY', originalAnthropicKey],
  ] as const) {
    if (original === undefined) delete process.env[key]
    else process.env[key] = original
  }
})

afterAll(() => {
  for (const dir of tempRoots) rmSync(dir, { recursive: true, force: true })
})

const OPENAI_PLUGIN = `
export default function (pi) {
  pi.registerProvider("openai-demo", {
    name: "OpenAI Demo",
    baseUrl: "https://pi-openai.test/v1",
    apiKey: "$PI_OPENAI_KEY",
    api: "openai-completions",
    models: [{ id: "gpt-demo", name: "GPT Demo", reasoning: true, contextWindow: 64000 }],
  })
}
`

const ANTH_PLUGIN = `
export default function (pi) {
  pi.registerProvider("anth-demo", {
    name: "Anth Demo",
    baseUrl: "https://pi-anth.test/v1",
    apiKey: "$PI_ANTH_KEY",
    api: "anthropic-messages",
    models: [{ id: "claude/demo", name: "Claude Demo" }],
  })
}
`

describe('pi Provider 网关转发与模型目录', () => {
  it('解析 pi/<provider>/<model> 并生成目录条目（模型 ID 可含斜杠）', async () => {
    expect(parsePiModelName('pi/anth-demo/claude/demo')).toEqual({ providerId: 'anth-demo', modelId: 'claude/demo' })
    expect(parsePiModelName('gpt-4o')).toBeNull()
    expect(parsePiModelName('pi/only-provider')).toBeNull()
    expect(forwardModelId('p', 'm')).toBe(piGatewayModelId('p', 'm'))
    writePlugin(OPENAI_PLUGIN)
    const entries = await listPiGatewayModels(1_700_000_000_000)
    expect(entries).toEqual([
      expect.objectContaining({
        id: 'pi/openai-demo/gpt-demo',
        object: 'model',
        owned_by: 'pi:openai-demo',
        available: true,
        x_pi_provider: 'openai-demo',
        x_pi_model: 'gpt-demo',
        context_length: 64000,
        reasoning: true,
      }),
    ])
  })

  it('openai-completions 走统一转发并回放为流式 SSE', async () => {
    writePlugin(OPENAI_PLUGIN)
    let captured: { url: string; body: Record<string, unknown> } | null = null
    const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
      captured = { url: String(input), body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown> }
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () =>
          JSON.stringify({
            id: 'cmpl-pi',
            object: 'chat.completion',
            choices: [{ index: 0, message: { role: 'assistant', content: '你好' }, finish_reason: 'stop' }],
            usage: { prompt_tokens: 3, completion_tokens: 2, total_tokens: 5 },
          }),
      } as Response
    }) as unknown as typeof fetch
    const result = await forwardToPiProvider(
      {
        model: 'pi/openai-demo/gpt-demo',
        messages: [{ role: 'user', content: 'hi' }],
        temperature: 0.2,
        stream: true,
      },
      { fetchImpl },
    )
    expect(result).not.toBeNull()
    expect(result!.ok).toBe(true)
    expect(captured!.url).toBe('https://pi-openai.test/v1/chat/completions')
    expect(captured!.body).toMatchObject({ model: 'gpt-demo', stream: false, temperature: 0.2 })
    if (!result || !result.ok) return
    expect(result!.channel).toMatchObject({ keyPoolId: 'pi:openai-demo', providerCode: 'pi-openai-demo', groupId: 'pi-plugin' })
    expect(result!.response.headers.get('content-type')).toContain('text/event-stream')
    const text = await result!.response.text()
    expect(text).toContain('data: ')
    expect(text).toContain('"content":"你好"')
    expect(text).toContain('data: [DONE]')
  })

  it('anthropic-messages 转换请求与回包（thinking/tool_use/usage）', async () => {
    writePlugin(ANTH_PLUGIN)
    let captured: { url: string; body: Record<string, unknown> } | null = null
    const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
      captured = { url: String(input), body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown> }
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        text: async () =>
          JSON.stringify({
            id: 'msg-pi',
            content: [
              { type: 'thinking', thinking: '先查天气' },
              { type: 'text', text: '好的' },
              { type: 'tool_use', id: 'tu1', name: 'get_weather', input: { city: '长春' } },
            ],
            stop_reason: 'tool_use',
            usage: { input_tokens: 10, output_tokens: 4 },
          }),
      } as Response
    }) as unknown as typeof fetch
    const result = await forwardToPiProvider(
      {
        model: 'pi/anth-demo/claude/demo',
        messages: [
          { role: 'system', content: '你是助手' },
          { role: 'user', content: '天气' },
        ],
        tools: [{ type: 'function', function: { name: 'get_weather', description: '查天气', parameters: { type: 'object', properties: { city: { type: 'string' } } } } }],
        maxTokens: 512,
        stream: false,
      },
      { fetchImpl },
    )
    expect(result?.ok).toBe(true)
    expect(captured!.url).toBe('https://pi-anth.test/v1/messages')
    expect(captured!.body).toMatchObject({
      model: 'claude/demo',
      max_tokens: 512,
      system: '你是助手',
      stream: false,
      messages: [{ role: 'user', content: [{ type: 'text', text: '天气' }] }],
      tools: [{ name: 'get_weather', description: '查天气', input_schema: { type: 'object' } }],
    })
    if (!result || !result.ok) return
    const body = (await result!.response.json()) as Record<string, unknown>
    expect(body['choices']).toEqual([
      expect.objectContaining({
        finish_reason: 'tool_calls',
        message: expect.objectContaining({
          content: '好的',
          reasoning_content: '先查天气',
          tool_calls: [
            expect.objectContaining({
              id: 'tu1',
              function: { name: 'get_weather', arguments: JSON.stringify({ city: '长春' }) },
            }),
          ],
        }),
      }),
    ])
    expect(body['usage']).toEqual({ prompt_tokens: 10, completion_tokens: 4, total_tokens: 14 })
  })

  it('非 pi 模型返回 null；不存在的 Provider 返回明确失败原因', async () => {
    writePlugin(OPENAI_PLUGIN)
    expect(await forwardToPiProvider({ model: 'gpt-4o', messages: [], stream: false })).toBeNull()
    const missing = await forwardToPiProvider({ model: 'pi/nope/gpt', messages: [], stream: false })
    expect(missing).toMatchObject({ ok: false })
    if (missing && !missing.ok) expect(missing.reason).toContain('未找到 pi Provider')
  })

  it('forwardToChannel 在查渠道表之前接住 pi 模型', async () => {
    writePlugin(OPENAI_PLUGIN)
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      text: async () =>
        JSON.stringify({
          id: 'cmpl-gw',
          choices: [{ index: 0, message: { role: 'assistant', content: 'gateway-ok' }, finish_reason: 'stop' }],
        }),
    }))
    vi.stubGlobal('fetch', fetchMock)
    try {
      const result = await forwardToChannel({
        model: 'pi/openai-demo/gpt-demo',
        messages: [{ role: 'user', content: 'ping' }],
        stream: false,
      })
      expect(result?.ok).toBe(true)
      expect(fetchMock).toHaveBeenCalledTimes(1)
      if (!result || !result.ok) return
      const body = (await result!.response.json()) as { choices: Array<{ message: { content: string } }> }
      expect(body.choices[0]!.message.content).toBe('gateway-ok')
      expect(result.channel.providerCode).toBe('pi-openai-demo')
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
