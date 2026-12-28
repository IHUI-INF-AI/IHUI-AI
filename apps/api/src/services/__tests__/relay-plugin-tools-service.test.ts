// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { afterAll, describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  buildPluginToolsMcpConfig,
  buildPluginToolsServerCard,
  listPluginTools,
  normalizeToolArgs,
  pluginShortName,
  runPluginTool,
} from '../relay-plugin-tools-service.js'
import { McpToolExecutionError } from '../../utils/mcp-streamable.js'

const roots: string[] = []
function makeDir() {
  const root = mkdtempSync(path.join(tmpdir(), 'ihui-plugin-tools-'))
  roots.push(root)
  const dir = path.join(root, 'plugins')
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    path.join(dir, 'weather-tools.mjs'),
    `export const WeatherTools = async () => ({
  name: 'weather-tools',
  tool: {
    now: {
      description: '查天气',
      args: { type: 'object', properties: { city: { type: 'string' }, days: { type: 'integer', minimum: 1, maximum: 7 } }, required: ['city'] },
      async execute({ city, days }, ctx) {
        return { city, days: days ?? 1, aborted: ctx.abort instanceof AbortSignal }
      },
    },
    echo: {
      description: '原样返回',
      args: { text: { type: 'string' } },
      execute: ({ text }) => text,
    },
    image: {
      description: '返回图片块',
      args: {},
      execute: () => ({ output: { ok: true }, content: [{ type: 'image', data: 'QUJD', mimeType: 'image/png' }] }),
    },
    boom: { description: '出错', args: {}, execute: () => { throw new Error('explode') } },
  },
})`,
  )
  writeFileSync(
    path.join(dir, 'plain-tool.mjs'),
    `export default { name: 'magpie-plugin-plain', tool: { ping: { args: {}, execute: () => 'pong' } } }`,
  )
  return dir
}

afterAll(() => {
  for (const dir of roots) rmSync(dir, { recursive: true, force: true })
})

describe('插件 tool 钩子运行时与 /mcp/magpie/tools 配置', () => {
  it('收集已启用插件工具并规范命名、去重、跳过无 execute 定义', async () => {
    const dir = makeDir()
    const list = await listPluginTools({ dir })
    const names = list.tools.map((t) => t.name).sort()
    expect(names).toEqual([
      'plain_ping',
      'weather-tools_boom',
      'weather-tools_echo',
      'weather-tools_image',
      'weather-tools_now',
    ])
    expect(list.plugins.map((p) => p.shortName).sort()).toEqual(['plain', 'weather-tools'])
    const card = buildPluginToolsServerCard(list)
    expect(card.tools).toHaveLength(5)
    expect(card.description).toContain('插件')
    expect(pluginShortName('@magpie-community/weather-tools', 'x')).toBe('weather-tools')
  })

  it('参数校验报字段名，正常执行返回文本/结构化/图片块，抛错转 isError', async () => {
    const dir = makeDir()
    const list = await listPluginTools({ dir })
    const now = list.runtimes.get('weather-tools_now')!
    const missing = await runPluginTool(now, {})
    expect(missing.isError).toBe(true)
    expect(missing.content[0]?.text).toContain('city')
    const badType = await runPluginTool(now, { city: '长春', days: 0 })
    expect(badType.isError).toBe(true)
    expect(badType.content[0]?.text).toContain('days')

    const ok = await runPluginTool(now, { city: '长春', days: 2 })
    expect(ok.isError).toBeUndefined()
    expect(ok.structuredContent).toEqual({ city: '长春', days: 2, aborted: true })

    const text = await runPluginTool(list.runtimes.get('weather-tools_echo')!, { text: '你好' })
    expect(text.content).toEqual([{ type: 'text', text: '你好' }])

    const image = await runPluginTool(list.runtimes.get('weather-tools_image')!, {})
    expect(image.structuredContent).toEqual({ ok: true })
    expect(image.content).toEqual([{ type: 'image', data: 'QUJD', mimeType: 'image/png' }])

    const boom = await runPluginTool(list.runtimes.get('weather-tools_boom')!, {})
    expect(boom.isError).toBe(true)
    expect(boom.content[0]?.text).toContain('explode')
  })

  it('协议配置：未知工具/参数非法抛错，无工具时给出关闭说明', async () => {
    const dir = makeDir()
    const list = await listPluginTools({ dir })
    const cfg = buildPluginToolsMcpConfig(list)
    expect(() => cfg.validateCall!('weather-tools_echo', { text: 123 })).toThrow(McpToolExecutionError)
    expect(() => cfg.validateCall!('nope', {})).toThrow(/未知插件工具/)
    const init = cfg.buildInitializeResult({ protocolVersion: '2025-03-26' }) as {
      protocolVersion: string
    }
    expect(init.protocolVersion).toBe('2025-03-26')
    const res = await cfg.runTool('weather-tools_echo', { text: 'hi' })
    expect(res.content[0]?.text).toBe('hi')

    const empty = buildPluginToolsMcpConfig({ tools: [], runtimes: new Map(), plugins: [] })
    expect(() => empty.validateCall!('x', {})).toThrow(/已关闭/)
    const emptyRes = await empty.runTool('x', {})
    expect(emptyRes.isError).toBe(true)
    expect(emptyRes.content[0]?.text).toContain('已关闭')
    const emptyInit = empty.buildInitializeResult({}) as { instructions: string }
    expect(emptyInit.instructions).toContain('已关闭')
  })

  it('normalizeToolArgs 支持 JSON Schema 与字段表', () => {
    expect(normalizeToolArgs({ city: { type: 'string' } }).inputSchema).toMatchObject({
      type: 'object',
      properties: { city: { type: 'string' } },
      additionalProperties: false,
    })
    expect(
      normalizeToolArgs({ type: 'object', properties: { a: { type: 'number' } }, required: ['a'] })
        .inputSchema,
    ).toMatchObject({
      required: ['a'],
      properties: { a: { type: 'number' } },
    })
  })
})
