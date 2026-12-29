// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 重放存储解析的单一真相源回归锁（2026-12-15 立）。
 *
 * 缺陷：internal-secret-auth.ts 与 internal-service-token.ts 各带一份逐字相同的
 * resolveReplayStore。这层判据决定「没 Redis 时是拒票还是放行」，两边分居就迟早
 * 一边补了防御、另一边没补。现在只在 internal-service-ticket.ts 留一份。
 */
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, it, expect } from 'vitest'

import { resolveReplayStore } from '../internal-service-ticket.js'

const HERE = dirname(fileURLToPath(import.meta.url))

function fakeRedis() {
  const seen = new Set<string>()
  return {
    calls: 0,
    async set(key: string) {
      this.calls += 1
      if (seen.has(key)) return null
      seen.add(key)
      return 'OK'
    },
  }
}

describe('resolveReplayStore', () => {
  it('请求上没有 redis ⇒ null（调用方按 fail-closed 拒票）', () => {
    expect(resolveReplayStore({ server: {} })).toBeNull()
    expect(resolveReplayStore({ server: { redis: undefined } })).toBeNull()
  })

  it('redis 形状不对（没有 set）⇒ null，而不是抛错', () => {
    expect(resolveReplayStore({ server: { redis: { get: () => null } } })).toBeNull()
  })

  it('redis 正常 ⇒ 同一个 jti 首次 consumed、二次 replayed', async () => {
    const redis = fakeRedis()
    const store = resolveReplayStore({ server: { redis } })
    expect(store).not.toBeNull()
    await expect(store!.consume('jti-1', 60)).resolves.toBe('consumed')
    await expect(store!.consume('jti-1', 60)).resolves.toBe('replayed')
    expect(redis.calls).toBe(2)
  })

  it('两个内部鉴权插件都不再自带本地实现（防回潮）', () => {
    for (const f of ['internal-secret-auth.ts', 'internal-service-token.ts']) {
      const src = readFileSync(join(HERE, '..', f), 'utf8')
      expect(src).not.toMatch(/function resolveReplayStore/)
      expect(src).toMatch(/resolveReplayStore,/)
    }
  })
})