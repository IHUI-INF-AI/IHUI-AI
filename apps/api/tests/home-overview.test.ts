// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { describe, expect, it } from 'vitest'
import {
  countOpenApiOperations,
  resetHomeOverviewCacheForTest,
} from '../src/services/home-overview.js'

describe('首页实时概览统计', () => {
  it('按 OpenAPI paths 统计 HTTP 操作数，忽略 parameters 等非操作键', () => {
    const paths = {
      '/api/demo': {
        parameters: [{ name: 'id', in: 'path' }],
        summary: 'demo',
        get: { responses: {} },
        post: { responses: {} },
      },
      '/api/demo/{id}': {
        get: { responses: {} },
        delete: { responses: {} },
      },
      '/api/empty': {},
    }
    expect(countOpenApiOperations(paths)).toBe(4)
  })

  it('缺少 paths 或条目为空时返回 0', () => {
    expect(countOpenApiOperations(undefined)).toBe(0)
    expect(countOpenApiOperations({})).toBe(0)
    expect(countOpenApiOperations({ '/api/x': null })).toBe(0)
  })

  it('测试缓存重置可重复调用', () => {
    expect(() => resetHomeOverviewCacheForTest()).not.toThrow()
  })
})