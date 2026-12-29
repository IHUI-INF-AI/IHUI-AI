// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'
import {
  MAGPIE_IMAGE_MCP_TOOLS,
  MAGPIE_SEARCH_MCP_TOOLS,
  buildMagpieMcpDispatchConfig,
  buildMagpieMcpServerCard,
  mapMagpieToolCall,
  toMagpieMcpToolResult,
} from '../magpie-tools-mcp.js'
import { McpInvalidParamsError, dispatchMcpPayload } from '../mcp-streamable.js'

describe('Magpie 工具 MCP 目录与参数映射', () => {
  it('搜索服务暴露 web_search 与 web_fetch', () => {
    expect(MAGPIE_SEARCH_MCP_TOOLS.map((t) => t.name)).toEqual(['web_search', 'web_fetch'])
    expect(MAGPIE_IMAGE_MCP_TOOLS.map((t) => t.name)).toEqual([
      'generate_image',
      'analyze_image',
      'generate_video',
      'generation_result',
    ])
  })

  it('web_search 支持 query/queries 并透传 max_results', () => {
    expect(mapMagpieToolCall('search', 'web_search', { query: '长春天气', max_results: 8 })).toEqual({
      internalTool: 'web_search',
      internalArgs: { query: '长春天气', max_results: 8 },
    })
    expect(mapMagpieToolCall('search', 'web_search', { queries: ['a', 'b'] }).internalArgs).toEqual({
      queries: ['a', 'b'],
      max_results: 5,
    })
    expect(() => mapMagpieToolCall('search', 'web_search', {})).toThrow(McpInvalidParamsError)
  })

  it('web_fetch 映射到 fetch_url，拒绝非 http/https 与未知参数', () => {
    expect(
      mapMagpieToolCall('search', 'web_fetch', { url: 'https://example.com/a', max_chars: 1200, query: '价格' }),
    ).toEqual({
      internalTool: 'fetch_url',
      internalArgs: { url: 'https://example.com/a', mode: 'text', max_chars: 1200, query: '价格' },
    })
    expect(() => mapMagpieToolCall('search', 'web_fetch', { url: 'ftp://example.com' })).toThrow(
      McpInvalidParamsError,
    )
    expect(() =>
      mapMagpieToolCall('search', 'web_fetch', { url: 'https://example.com', extra: 1 }),
    ).toThrow(McpInvalidParamsError)
  })

  it('generate_image 支持 n 展开，analyze_image 兼容四种图片入参', () => {
    const img = mapMagpieToolCall('image', 'generate_image', { prompt: '猫', provider: 'agnes', n: 3 })
    expect(img).toEqual({
      internalTool: 'image_generation',
      internalArgs: { prompt: '猫', size: '1024x1024', provider: 'agnes' },
      repeat: 3,
    })
    expect(
      mapMagpieToolCall('image', 'analyze_image', {
        prompt: '识别图中文字',
        image_url: 'https://example.com/x.png',
      }),
    ).toEqual({
      internalTool: 'vision_analyze',
      internalArgs: { task: '识别图中文字', image_url: 'https://example.com/x.png' },
    })
    expect(() => mapMagpieToolCall('image', 'analyze_image', { prompt: '识别' })).toThrow(
      McpInvalidParamsError,
    )
  })

  it('generate_video 与 generation_result 复用 video_generation', () => {
    expect(
      mapMagpieToolCall('image', 'generate_video', {
        prompt: '海边日落',
        provider: 'agnes',
        duration: 5,
        aspect_ratio: '16:9',
      }),
    ).toEqual({
      internalTool: 'video_generation',
      internalArgs: { prompt: '海边日落', provider: 'agnes', duration: 5, aspect_ratio: '16:9' },
    })
    expect(mapMagpieToolCall('image', 'generation_result', { task_id: 'task-1' })).toEqual({
      internalTool: 'video_generation',
      internalArgs: { task_id: 'task-1' },
    })
    expect(() => mapMagpieToolCall('image', 'generate_video', {})).toThrow(McpInvalidParamsError)
  })

  it('data:image 结果附带 image 内容块，ok=false 标 isError', () => {
    const ok = toMagpieMcpToolResult({
      ok: true,
      image_url: 'data:image/png;base64,AAAA',
    })
    expect(ok.isError).toBeUndefined()
    expect(ok.content.map((c) => c.type)).toEqual(['text', 'image'])
    const fail = toMagpieMcpToolResult({ ok: false, message: '未配置 provider' })
    expect(fail.isError).toBe(true)
  })
})

describe('Magpie 工具 MCP JSON-RPC 分发', () => {
  const cfg = buildMagpieMcpDispatchConfig('search', async (name, args) => ({
    content: [{ type: 'text', text: JSON.stringify({ name, args }) }],
    structuredContent: { name, args },
  }))

  it('initialize / tools/list 正常返回且未知工具参数错误为 -32602', async () => {
    const init = await dispatchMcpPayload(
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } },
      cfg,
    )
    expect(init.status).toBe(200)
    expect((init.body as { result: { serverInfo: { name: string } } }).result.serverInfo.name).toBe(
      'ihui-magpie-search',
    )
    const bad = await dispatchMcpPayload(
      { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'web_search', arguments: {} } },
      cfg,
    )
    expect((bad.body as { error: { code: number } }).error.code).toBe(-32602)
  })

  it('通知返回 202，正常调用透传映射结果', async () => {
    const note = await dispatchMcpPayload(
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      cfg,
    )
    expect(note.status).toBe(202)
    const call = await dispatchMcpPayload(
      {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'web_search', arguments: { query: 'AI', max_results: 3 } },
      },
      cfg,
    )
    const result = (call.body as { result: { structuredContent: { name: string } } }).result
    expect(result.structuredContent.name).toBe('web_search')
  })

  it('服务卡片列出端点与工具', () => {
    const card = buildMagpieMcpServerCard('image')
    expect(card.transport).toMatchObject({ type: 'streamable-http', endpoint: '/mcp/magpie/image' })
    expect((card.tools as Array<{ name: string }>).map((t) => t.name)).toContain('generate_video')
  })
})