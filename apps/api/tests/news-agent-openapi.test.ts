// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { buildNewsAgentOpenApi } from '../src/utils/news-agent-openapi.js'

describe('news-agent-openapi', () => {
  const spec = buildNewsAgentOpenApi() as {
    openapi: string
    info: { version: string; description: string }
    paths: Record<
      string,
      {
        get?: {
          summary?: string
          parameters?: Array<{ name: string; in?: string }>
          responses?: Record<string, unknown>
        }
        post?: {
          operationId?: string
          responses?: Record<string, unknown>
        }
      }
    >
  }

  it('输出 OpenAPI 3.1 与 3.6.0 版本号', () => {
    expect(spec.openapi).toBe('3.1.0')
    expect(spec.info.version).toBe('3.6.0')
  })

  it('覆盖统一入口、专用短地址、重置监控与 recent 兼容入口、镜像同步、OpenAPI、多流订阅矩阵、公开 MCP、自动成刊与模型榜 Markdown 家族共 44 条路径', () => {
    expect(Object.keys(spec.paths)).toEqual([
      '/api/news/agent',
      '/api/news/agent/guide',
      '/api/news/agent/latest',
      '/api/news/agent/search',
      '/api/news/agent/hot',
      '/api/news/agent/stories/{id}',
      '/api/news/agent/daily',
      '/api/news/agent/daily/{date}',
      '/api/news/agent/weekly',
      '/api/news/agent/weekly/{week}',
      '/api/news/agent/monthly',
      '/api/news/agent/monthly/{month}',
      '/api/news/agent/reports',
      '/api/news/agent/topics',
      '/api/news/agent/free-tokens',
      '/api/news/agent/resets',
      '/api/news/agent/resets/{provider}',
      '/api/news/agent/resets/{provider}/recent',
      '/api/news/agent/codex-resets',
      '/api/news/agent/codex-resets/recent',
      '/api/news/agent/antigravity-resets',
      '/api/news/agent/antigravity-resets/recent',
      '/api/news/agent/claude-resets',
      '/api/news/agent/claude-resets/recent',
      '/api/news/agent/grok-bot-resets',
      '/api/news/agent/grok-bot-resets/recent',
      '/api/news/agent/minimax-resets',
      '/api/news/agent/minimax-resets/recent',
      '/api/news/agent/snapshot',
      '/api/news/agent/ledger',
      '/api/news/selected/snapshot',
      '/api/news/selected/changes',
      '/api/news/agent/openapi',
      '/api/news/feeds',
      '/api/news/feeds.opml',
      '/api/news/feeds/{file}',
      '/api/news/feeds/topic/{file}',
      '/api/news/feed.xml',
      '/api/news/engine/issues',
      '/api/news/engine/issues/{kind}/{period}',
      '/api/news/mcp',
      '/api/model-leaderboard/markdown',
      '/api/model-leaderboard/prices/markdown',
      '/api/model-leaderboard/category/{category}/markdown',
    ])
    const paramsOf = (path: string) => spec.paths[path]?.get?.parameters?.map((p) => p.name) ?? []
    expect(paramsOf('/api/model-leaderboard/category/{category}/markdown')).toEqual(['category'])
    expect(paramsOf('/api/news/agent')).toEqual(
      expect.arrayContaining(['type', 'format', 'since', 'cursor', 'topic', 'selected', 'limit']),
    )
    expect(paramsOf('/api/news/agent/latest')).toEqual(
      expect.arrayContaining(['format', 'window', 'mode', 'sort', 'topic', 'limit']),
    )
    expect(paramsOf('/api/news/agent/search')).toEqual(
      expect.arrayContaining(['format', 'q', 'window', 'scope', 'topic', 'limit']),
    )
    expect(paramsOf('/api/news/agent/hot')).toEqual(expect.arrayContaining(['format', 'limit']))
    expect(paramsOf('/api/news/agent/stories/{id}')).toEqual(
      expect.arrayContaining(['format', 'id', 'limit']),
    )
    expect(paramsOf('/api/news/agent/daily/{date}')).toEqual(
      expect.arrayContaining(['format', 'date']),
    )
    expect(paramsOf('/api/news/agent/weekly/{week}')).toEqual(
      expect.arrayContaining(['format', 'week']),
    )
    expect(paramsOf('/api/news/agent/monthly/{month}')).toEqual(
      expect.arrayContaining(['format', 'month']),
    )
    expect(paramsOf('/api/news/engine/issues')).toEqual(expect.arrayContaining(['kind', 'limit']))
    expect(paramsOf('/api/news/engine/issues/{kind}/{period}')).toEqual(
      expect.arrayContaining(['kind', 'period', 'format']),
    )
    expect(paramsOf('/api/news/agent/reports')).toEqual(
      expect.arrayContaining(['format', 'kind', 'limit']),
    )
    expect(paramsOf('/api/news/agent/topics')).toEqual(expect.arrayContaining(['format']))
    expect(paramsOf('/api/news/agent/snapshot')).toEqual(
      expect.arrayContaining(['limit', 'page', 'fields', 'scope']),
    )
    expect(paramsOf('/api/news/agent/ledger')).toEqual(
      expect.arrayContaining(['limit', 'cursor', 'fields', 'scope']),
    )
    expect(paramsOf('/api/news/selected/snapshot')).toEqual(['limit', 'page', 'fields'])
    expect(paramsOf('/api/news/selected/changes')).toEqual(['limit', 'cursor', 'fields'])
    expect(paramsOf('/api/news/feeds')).toEqual(['format'])
    expect(paramsOf('/api/news/feeds.opml')).toEqual(['format'])
    expect(paramsOf('/api/news/feeds/{file}')).toEqual(expect.arrayContaining(['file', 'limit']))
    expect(paramsOf('/api/news/feeds/topic/{file}')).toEqual(
      expect.arrayContaining(['file', 'limit']),
    )
    for (const path of ['/api/news/feeds/{file}', '/api/news/feeds/topic/{file}']) {
      expect(Object.keys(spec.paths[path]?.get?.responses ?? {})).toEqual(
        expect.arrayContaining(['200', '304', '400', '404']),
      )
    }
    expect(Object.keys(spec.paths['/api/news/feeds']?.get?.responses ?? {})).toEqual(
      expect.arrayContaining(['200', '304', '400']),
    )
    expect(Object.keys(spec.paths['/api/news/feeds.opml']?.get?.responses ?? {})).toEqual(
      expect.arrayContaining(['200', '304', '400']),
    )
    expect(spec.paths['/api/news/mcp']?.get?.responses).toBeDefined()
    expect(spec.paths['/api/news/mcp']?.post?.operationId).toBe('postNewsMcp')
    expect(Object.keys(spec.paths['/api/news/mcp']?.post?.responses ?? {})).toEqual(
      expect.arrayContaining(['200', '202', '400']),
    )
    for (const path of [
      '/api/news/agent/stories/{id}',
      '/api/news/agent/daily',
      '/api/news/agent/daily/{date}',
      '/api/news/agent/weekly',
      '/api/news/agent/weekly/{week}',
      '/api/news/agent/monthly',
      '/api/news/agent/monthly/{month}',
    ]) {
      expect(Object.keys(spec.paths[path]?.get?.responses ?? {})).toEqual(
        expect.arrayContaining(['200', '304', '400', '404']),
      )
    }
  })

  it('文档口径与当前能力一致：20 个 MCP 工具、44 条路径，指南 3.6 列出 recent 与重置工具', () => {
    expect(spec.info.description).toContain('当前 20 个工具')
    expect(spec.info.description).toContain('OpenAPI 共 44 条路径')
    expect(spec.info.description).toContain('/api/model-leaderboard/prices/markdown')
    expect(spec.info.description).not.toContain('16 个工具')
    expect(spec.paths['/api/news/mcp']?.get?.summary).toContain('20 个工具')
    const guideSource = readFileSync(
      fileURLToPath(new URL('../src/routes/news.ts', import.meta.url)),
      'utf8',
    )
    expect(guideSource).toContain('情报接口使用指南（3.6）')
    expect(guideSource).toContain('20 个工具：news_latest')
    expect(guideSource).toContain('news_resets、news_reset')
    expect(guideSource).toContain('/api/news/agent/{provider}-resets/recent')
    expect(guideSource).toContain('/api/news/agent/free-tokens')
    expect(guideSource).toContain('/news/free-tokens.md')
    expect(guideSource).toContain('/news/leaderboard.md')
    expect(guideSource).toContain('/news/leaderboard/prices.md')
    expect(guideSource).toContain('/news/leaderboard/category/coding.md')
    expect(guideSource).not.toContain('18 个工具')
  })
})
