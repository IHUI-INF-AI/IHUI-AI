// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * 号池上游模型目录共享存储单测(2027-01-01):
 * 快照读写闭环 + 按 fetchedAt 原子比较,防多实例/蓝绿预热时旧快照晚到覆盖新清单。
 */
import { describe, expect, it } from 'vitest'
import { createRedisPoolProviderCatalogPersistence } from '../src/services/relay-pool-provider-catalog-store.js'

function uniqueField(tag: string): string {
  return `${tag}-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

describe('号池上游模型目录共享存储', () => {
  it('Redis 存储适配器 save/load 闭环', async () => {
    const store = createRedisPoolProviderCatalogPersistence()
    const field = uniqueField('catalog-roundtrip')
    const raw = JSON.stringify({
      v: 1,
      expiresAt: 10_000,
      ok: true,
      ids: ['Doubao-A'],
      fetchedAt: 1_000,
    })
    await store.save(field, raw)
    expect((await store.loadAll())?.[field]).toBe(raw)
  })

  it('saveIfNewer 按 fetchedAt 原子比较:旧快照晚到不能覆盖更新的清单', async () => {
    const store = createRedisPoolProviderCatalogPersistence()
    const field = uniqueField('catalog-order')
    const older = JSON.stringify({
      v: 1,
      expiresAt: 10_000,
      ok: true,
      ids: ['Doubao-A'],
      fetchedAt: 1_000,
    })
    const newer = JSON.stringify({
      v: 1,
      expiresAt: 11_000,
      ok: true,
      ids: ['Doubao-A', 'New-Model'],
      fetchedAt: 2_000,
    })
    const latest = JSON.stringify({
      v: 1,
      expiresAt: 12_000,
      ok: true,
      ids: ['Doubao-A', 'New-Model', 'Newer-Model'],
      fetchedAt: 2_500,
    })
    await store.saveIfNewer(field, older, 1_000)
    await store.saveIfNewer(field, newer, 2_000)
    expect((await store.loadAll())?.[field]).toBe(newer)
    // 另一实例较早抓到的旧快照晚到:不能把已经写入的新模型覆盖回去
    await store.saveIfNewer(field, older, 1_500)
    expect((await store.loadAll())?.[field]).toBe(newer)
    // 更新的快照正常覆盖
    await store.saveIfNewer(field, latest, 2_500)
    expect((await store.loadAll())?.[field]).toBe(latest)
  })
})
