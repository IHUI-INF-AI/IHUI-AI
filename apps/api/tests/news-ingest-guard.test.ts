// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  consumeNewsIngestRateLimit,
  isConfiguredNewsIngestTokenValid,
  NEWS_INGEST_RATE_WINDOW_MS,
  resolveNewsIngestRateLimit,
  type NewsIngestRateBucket,
} from '../src/services/news-ingest-guard'

describe('外部推送入口守卫', () => {
  it('令牌至少 16 位才允许外部推送', () => {
    expect(isConfiguredNewsIngestTokenValid('')).toBe(false)
    expect(isConfiguredNewsIngestTokenValid('short-token')).toBe(false)
    expect(isConfiguredNewsIngestTokenValid('123456789012345')).toBe(false)
    expect(isConfiguredNewsIngestTokenValid('1234567890123456')).toBe(true)
    expect(isConfiguredNewsIngestTokenValid('  1234567890123456  ')).toBe(true)
  })

  it('限流配置默认 10，0 表示不限，非法值回落默认', () => {
    expect(resolveNewsIngestRateLimit({} as NodeJS.ProcessEnv)).toBe(10)
    expect(resolveNewsIngestRateLimit({ NEWS_INGEST_RATE_LIMIT: '0' } as NodeJS.ProcessEnv)).toBe(0)
    expect(resolveNewsIngestRateLimit({ NEWS_INGEST_RATE_LIMIT: '25' } as NodeJS.ProcessEnv)).toBe(25)
    expect(resolveNewsIngestRateLimit({ NEWS_INGEST_RATE_LIMIT: '-5' } as NodeJS.ProcessEnv)).toBe(10)
    expect(resolveNewsIngestRateLimit({ NEWS_INGEST_RATE_LIMIT: 'abc' } as NodeJS.ProcessEnv)).toBe(10)
    expect(resolveNewsIngestRateLimit({ NEWS_INGEST_RATE_LIMIT: '9999' } as NodeJS.ProcessEnv)).toBe(1000)
  })

  it('按客户端每分钟限流并给出 Retry-After 秒数', () => {
    const buckets = new Map<string, NewsIngestRateBucket>()
    const first = consumeNewsIngestRateLimit(buckets, '1.2.3.4', 2, 1_000)
    expect(first).toMatchObject({ allowed: true, remaining: 1, retryAfterSec: 0 })
    const second = consumeNewsIngestRateLimit(buckets, '1.2.3.4', 2, 2_000)
    expect(second).toMatchObject({ allowed: true, remaining: 0 })
    const third = consumeNewsIngestRateLimit(buckets, '1.2.3.4', 2, 31_000)
    expect(third).toMatchObject({ allowed: false, remaining: 0, retryAfterSec: 30 })
    expect(consumeNewsIngestRateLimit(buckets, '5.6.7.8', 2, 31_000).allowed).toBe(true)
    const afterWindow = consumeNewsIngestRateLimit(
      buckets,
      '1.2.3.4',
      2,
      1_000 + NEWS_INGEST_RATE_WINDOW_MS,
    )
    expect(afterWindow).toMatchObject({ allowed: true, remaining: 1 })
  })

  it('limit=0 时不限流', () => {
    const buckets = new Map<string, NewsIngestRateBucket>()
    for (let i = 0; i < 50; i += 1) {
      expect(consumeNewsIngestRateLimit(buckets, '1.2.3.4', 0, 1_000).allowed).toBe(true)
    }
    expect(buckets.size).toBe(0)
  })
})
