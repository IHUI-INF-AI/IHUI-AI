// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, vi } from 'vitest'
import {
  NEWS_MCP_LATEST_PROTOCOL_VERSION,
  NEWS_MCP_TOOLS,
  NewsMcpInvalidParamsError,
  NewsMcpToolExecutionError,
  buildNewsMcpServerCard,
  buildNewsMcpToolRequest,
  dispatchNewsMcpMessage,
  dispatchNewsMcpPayload,
  type NewsMcpToolRunner,
} from '../src/utils/news-mcp.js'

describe('news-mcp 工具目录', () => {
  it('提供 20 个只读工具，覆盖 AIHOT 全部 7 类能力并额外提供直答/趋势/全景/镜像/变更/订阅/自动成刊/额度重置工具', () => {
    const names = NEWS_MCP_TOOLS.map((tool) => tool.name)
    expect(names).toHaveLength(20)
    expect(new Set(names).size).toBe(20)
    expect(names).toEqual(
      expect.arrayContaining([
        'news_latest',
        'news_search',
        'news_hot',
        'news_story',
        'news_daily',
        'news_weekly',
        'news_monthly',
        'news_ask',
        'news_trends',
        'news_overview',
        'news_changes',
        'news_snapshot',
        'news_ledger',
        'news_feeds',
        'news_issues',
        'news_issue',
        'news_resets',
        'news_reset',
      ]),
    )
    for (const tool of NEWS_MCP_TOOLS) {
      expect(tool.title.length).toBeGreaterThan(0)
      expect(tool.description.length).toBeGreaterThan(10)
      expect(tool.annotations).toMatchObject({
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      })
      expect(tool.inputSchema).toMatchObject({
        type: 'object',
        additionalProperties: false,
      })
    }
  })
})

describe('news-mcp 参数映射到站内 Agent 接口', () => {
  it('news_latest 默认参数与 topic 过滤', () => {
    expect(buildNewsMcpToolRequest('news_latest', {})).toEqual({
      tool: 'news_latest',
      method: 'GET',
      url: '/api/news/agent/latest?format=json&window=24h&mode=auto&sort=latest&limit=10',
    })
    expect(
      buildNewsMcpToolRequest('news_latest', {
        window: '7d',
        mode: 'selected',
        sort: 'score',
        topic: 'openai',
        limit: 5,
      }).url,
    ).toBe(
      '/api/news/agent/latest?format=json&window=7d&mode=selected&sort=score&topic=openai&limit=5',
    )
  })

  it('news_search / news_ask 保留中文与空格编码', () => {
    expect(buildNewsMcpToolRequest('news_search', { q: 'OpenAI 发布', limit: 3 }).url).toBe(
      '/api/news/agent/search?format=json&q=OpenAI+%E5%8F%91%E5%B8%83&window=7d&scope=auto&limit=3',
    )
    expect(buildNewsMcpToolRequest('news_ask', { q: '最近有什么模型' }).url).toBe(
      '/api/news/ask?q=%E6%9C%80%E8%BF%91%E6%9C%89%E4%BB%80%E4%B9%88%E6%A8%A1%E5%9E%8B&limit=5',
    )
  })

  it('news_story / 报告日期路径做白名单形状校验', () => {
    expect(buildNewsMcpToolRequest('news_story', { publicId: 'story_01', limit: 12 }).url).toBe(
      '/api/news/agent/stories/story_01?format=json&limit=12',
    )
    expect(buildNewsMcpToolRequest('news_daily', { date: '2026-12-20' }).url).toBe(
      '/api/news/agent/daily/2026-12-20?format=json',
    )
    expect(buildNewsMcpToolRequest('news_daily', {}).url).toBe('/api/news/agent/daily?format=json')
    expect(buildNewsMcpToolRequest('news_weekly', { week: '2026-W50' }).url).toBe(
      '/api/news/agent/weekly/2026-W50?format=json',
    )
    expect(buildNewsMcpToolRequest('news_monthly', { month: '2026-11' }).url).toBe(
      '/api/news/agent/monthly/2026-11?format=json',
    )
    expect(() => buildNewsMcpToolRequest('news_story', { publicId: '../etc' })).toThrow(
      NewsMcpInvalidParamsError,
    )
    expect(() => buildNewsMcpToolRequest('news_daily', { date: '2026/12/20' })).toThrow(
      NewsMcpInvalidParamsError,
    )
    expect(() => buildNewsMcpToolRequest('news_monthly', { month: '2026-13' })).toThrow(
      NewsMcpInvalidParamsError,
    )
  })

  it('趋势 / 全景 / 增量 / 镜像工具映射', () => {
    expect(buildNewsMcpToolRequest('news_trends', { days: 14 }).url).toBe(
      '/api/news/agent?type=trends&days=14&format=json',
    )
    expect(buildNewsMcpToolRequest('news_overview', { limit: 4 }).url).toBe(
      '/api/news/agent?type=overview&limit=4&format=json',
    )
    expect(
      buildNewsMcpToolRequest('news_changes', {
        topic: 'google',
        selected: false,
        limit: 6,
        since: '2026-12-20T00:00:00.000Z',
      }).url,
    ).toBe(
      '/api/news/agent?type=changes&format=json&since=2026-12-20T00%3A00%3A00.000Z&topic=google&selected=0&limit=6',
    )
    expect(
      buildNewsMcpToolRequest('news_snapshot', {
        limit: 20,
        fields: 'minimal',
        scope: 'all',
        page: 'cursor-1',
      }).url,
    ).toBe('/api/news/agent/snapshot?limit=20&page=cursor-1&fields=minimal&scope=all')
    expect(
      buildNewsMcpToolRequest('news_ledger', {
        cursor: 'water-1',
        limit: 30,
        fields: 'minimal',
        scope: 'selected',
      }).url,
    ).toBe('/api/news/agent/ledger?cursor=water-1&limit=30&fields=minimal&scope=selected')
  })

  it('news_feeds 映射到订阅中心目录并拒绝多余参数', () => {
    expect(buildNewsMcpToolRequest('news_feeds', {})).toEqual({
      tool: 'news_feeds',
      method: 'GET',
      url: '/api/news/feeds',
    })
    expect(() => buildNewsMcpToolRequest('news_feeds', { limit: 5 })).toThrow('不支持的参数')
  })

  it('news_issues / news_issue 映射到公开自动成刊接口并严格校验期号', () => {
    expect(buildNewsMcpToolRequest('news_issues', {})).toEqual({
      tool: 'news_issues',
      method: 'GET',
      url: '/api/news/engine/issues?limit=10',
    })
    expect(buildNewsMcpToolRequest('news_issues', { kind: 'weekly', limit: 5 }).url).toBe(
      '/api/news/engine/issues?kind=weekly&limit=5',
    )
    expect(
      buildNewsMcpToolRequest('news_issue', { kind: 'daily', period: '2026-12-21' }).url,
    ).toBe('/api/news/engine/issues/daily/2026-12-21')
    expect(
      buildNewsMcpToolRequest('news_issue', { kind: 'weekly', period: '2026-W51' }).url,
    ).toBe('/api/news/engine/issues/weekly/2026-W51')
    expect(() => buildNewsMcpToolRequest('news_issue', { period: '2026-W51' })).toThrow(
      '参数 period 格式无效',
    )
    expect(() => buildNewsMcpToolRequest('news_issues', { kind: 'hourly' })).toThrow(
      NewsMcpInvalidParamsError,
    )
    expect(() => buildNewsMcpToolRequest('news_issue', { kind: 'weekly', period: '2026-12-21' })).toThrow(
      '参数 period 格式无效',
    )
    expect(() => buildNewsMcpToolRequest('news_issue', { kind: 'monthly' })).toThrow(
      '缺少必填参数: period',
    )
    expect(() => buildNewsMcpToolRequest('news_issues', { period: '2026-12-21' })).toThrow(
      '不支持的参数',
    )
  })

  it('news_resets / news_reset 映射到 Agent 重置监控接口并校验五家服务标识', () => {
    expect(buildNewsMcpToolRequest('news_resets', {})).toEqual({
      tool: 'news_resets',
      method: 'GET',
      url: '/api/news/agent/resets?format=json',
    })
    expect(buildNewsMcpToolRequest('news_reset', { provider: 'codex' }).url).toBe(
      '/api/news/agent/resets/codex?format=json',
    )
    expect(buildNewsMcpToolRequest('news_reset', { provider: 'grok-bot' }).url).toBe(
      '/api/news/agent/resets/grok-bot?format=json',
    )
    expect(() => buildNewsMcpToolRequest('news_reset', {})).toThrow('缺少必填参数: provider')
    expect(() => buildNewsMcpToolRequest('news_reset', { provider: 'unknown' })).toThrow(
      '参数 provider 仅支持',
    )
    expect(() => buildNewsMcpToolRequest('news_resets', { provider: 'codex' })).toThrow(
      '不支持的参数',
    )
  })

  it('拒绝未知工具、未知参数、越界数值与非法枚举', () => {
    expect(() => buildNewsMcpToolRequest('news_unknown', {})).toThrow('未知工具')
    expect(() => buildNewsMcpToolRequest('news_latest', { foo: 'bar' })).toThrow('不支持的参数')
    expect(() => buildNewsMcpToolRequest('news_search', { q: 'AI', limit: 9 })).toThrow(
      '参数 limit 必须是 1-8 的整数',
    )
    expect(() => buildNewsMcpToolRequest('news_trends', { days: 9 })).toThrow('仅支持 7 / 14 / 30')
    expect(buildNewsMcpToolRequest('news_daily', { date: '2026-02-31' }).url).toBe(
      '/api/news/agent/daily/2026-02-31?format=json',
    )
    expect(() => buildNewsMcpToolRequest('news_latest', 'bad-args')).toThrow('arguments 必须是对象')
  })
})

describe('news-mcp JSON-RPC 协议分发', () => {
  const okRunner = vi.fn(async (name: any) => ({
    content: [{ type: 'text', text: JSON.stringify({ tool: name }) }],
    structuredContent: { tool: name },
    isError: false,
  })) as unknown as NewsMcpToolRunner

  it('initialize 协商受支持协议版本并返回工具能力', async () => {
    const response = await dispatchNewsMcpMessage(
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test' } },
      },
      okRunner,
    )
    expect(response?.result).toMatchObject({
      protocolVersion: '2025-03-26',
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: 'ihui-ai-news', version: '1.0.0' },
    })
    expect((response?.result as { instructions: string }).instructions).toContain('只读')

    const fallback = await dispatchNewsMcpMessage(
      { jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '2099-01-01' } },
      okRunner,
    )
    expect((fallback?.result as { protocolVersion: string }).protocolVersion).toBe(
      NEWS_MCP_LATEST_PROTOCOL_VERSION,
    )
  })

  it('通知返回 null，ping 与 tools/list 正常响应', async () => {
    expect(
      await dispatchNewsMcpMessage(
        { jsonrpc: '2.0', method: 'notifications/initialized' },
        okRunner,
      ),
    ).toBeNull()
    expect(
      await dispatchNewsMcpMessage({ jsonrpc: '2.0', id: 'p', method: 'ping' }, okRunner),
    ).toEqual({
      jsonrpc: '2.0',
      id: 'p',
      result: {},
    })
    const list = await dispatchNewsMcpMessage(
      { jsonrpc: '2.0', id: 3, method: 'tools/list' },
      okRunner,
    )
    expect((list?.result as { tools: unknown[] }).tools).toHaveLength(20)
  })

  it('tools/call 调用 runner 并返回 content + structuredContent', async () => {
    const runner = vi.fn<NewsMcpToolRunner>(async () => ({
      content: [{ type: 'text', text: '{"ok":true}' }],
      structuredContent: { ok: true },
      isError: false,
    }))
    const response = await dispatchNewsMcpMessage(
      {
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: { name: 'news_latest', arguments: { window: '7d', limit: 2 } },
      },
      runner,
    )
    expect(runner).toHaveBeenCalledWith('news_latest', { window: '7d', limit: 2 })
    expect(response?.result).toEqual({
      content: [{ type: 'text', text: '{"ok":true}' }],
      structuredContent: { ok: true },
      isError: false,
    })
  })

  it('参数错误返回 -32602，工具执行失败返回 isError 结果，未知方法 -32601', async () => {
    const runner = vi.fn<NewsMcpToolRunner>(async () => {
      throw new NewsMcpToolExecutionError('上游资讯接口 404: 事件不存在')
    })
    const invalid = await dispatchNewsMcpMessage(
      {
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: { name: 'news_search', arguments: { q: 'AI', limit: 99 } },
      },
      runner,
    )
    expect(invalid?.error?.code).toBe(-32602)
    expect(runner).not.toHaveBeenCalled()

    const failed = await dispatchNewsMcpMessage(
      {
        jsonrpc: '2.0',
        id: 6,
        method: 'tools/call',
        params: { name: 'news_story', arguments: { publicId: 'abc' } },
      },
      runner,
    )
    expect(failed?.result).toMatchObject({
      isError: true,
      content: [{ type: 'text', text: '上游资讯接口 404: 事件不存在' }],
    })

    const unknownTool = await dispatchNewsMcpMessage(
      { jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'nope' } },
      runner,
    )
    expect(unknownTool?.error?.code).toBe(-32602)

    const unknownMethod = await dispatchNewsMcpMessage(
      { jsonrpc: '2.0', id: 8, method: 'resources/list' },
      okRunner,
    )
    expect(unknownMethod?.error?.code).toBe(-32601)

    const badRequest = await dispatchNewsMcpMessage(
      { jsonrpc: '1.0', id: 9, method: 'ping' },
      okRunner,
    )
    expect(badRequest?.error?.code).toBe(-32600)
  })

  it('批处理丢弃通知响应；纯通知返回 202 空体；空批返回无效请求', async () => {
    const batch = await dispatchNewsMcpPayload(
      [
        { jsonrpc: '2.0', method: 'notifications/initialized' },
        { jsonrpc: '2.0', id: 1, method: 'ping' },
        { jsonrpc: '2.0', id: 2, method: 'tools/list' },
      ],
      okRunner,
    )
    expect(batch.status).toBe(200)
    expect(Array.isArray(batch.body)).toBe(true)
    expect((batch.body as Array<{ id: number }>).map((item) => item.id)).toEqual([1, 2])

    const onlyNotifications = await dispatchNewsMcpPayload(
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      okRunner,
    )
    expect(onlyNotifications).toEqual({ status: 202, body: null })

    const emptyBatch = await dispatchNewsMcpPayload([], okRunner)
    expect(emptyBatch.status).toBe(200)
    expect((emptyBatch.body as { error?: { code: number } }).error?.code).toBe(-32600)
  })
})

describe('news-mcp 服务自描述卡片', () => {
  it('暴露匿名只读端点、20 个工具与客户端接入示例', () => {
    const card = buildNewsMcpServerCard()
    expect(card).toMatchObject({
      name: 'ihui-ai-news',
      version: '1.0.0',
      transport: {
        type: 'streamable-http',
        method: 'POST',
        endpoint: '/api/news/mcp',
        authentication: 'none',
        readOnly: true,
      },
      capabilities: { tools: { listChanged: false } },
      toolCount: 20,
    })
    expect((card.tools as unknown[]).length).toBe(20)
    expect((card.quickstart as Array<{ client: string }>)[0]?.client).toBe('Claude Code')
    expect(card.notice).toContain('外部资讯内容仅作情报')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
