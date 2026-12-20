// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import { buildNewsAgentOpenApi } from '../src/utils/news-agent-openapi.js'

describe('news-agent-openapi', () => {
  const spec = buildNewsAgentOpenApi() as {
    openapi: string
    info: { version: string }
    paths: Record<string, { get?: { parameters?: Array<{ name: string }> } }>
  }

  it('输出 OpenAPI 3.1 与 3.2.0 版本号', () => {
    expect(spec.openapi).toBe('3.1.0')
    expect(spec.info.version).toBe('3.2.0')
  })

  it('覆盖统一入口、镜像快照、变更账本、OpenAPI 与订阅源五条路径', () => {
    expect(Object.keys(spec.paths)).toEqual([
      '/api/news/agent',
      '/api/news/agent/snapshot',
      '/api/news/agent/ledger',
      '/api/news/agent/openapi',
      '/api/news/feed.xml',
    ])
    const params = spec.paths['/api/news/agent']?.get?.parameters?.map((p) => p.name) ?? []
    expect(params).toEqual(
      expect.arrayContaining(['type', 'format', 'since', 'cursor', 'topic', 'selected', 'limit']),
    )
    const snapshotParams =
      spec.paths['/api/news/agent/snapshot']?.get?.parameters?.map((p) => p.name) ?? []
    expect(snapshotParams).toEqual(expect.arrayContaining(['limit', 'page', 'fields', 'scope']))
    const ledgerParams =
      spec.paths['/api/news/agent/ledger']?.get?.parameters?.map((p) => p.name) ?? []
    expect(ledgerParams).toEqual(expect.arrayContaining(['limit', 'cursor', 'fields', 'scope']))
  })
})
