// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * 号池模型健康态共享持久化单测(2027-01-01):
 * 重启/切流后 down 结论不丢、成功清除会同步删除、复测计时落共享态、
 * Redis 不可用或数据损坏时保留内存兜底、不误清空。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  flushPoolModelHealthPersistence,
  isModelDown,
  listDueDownPoolModelEntries,
  markDownModelRecheckAttempt,
  POOL_MODEL_DOWN_RECHECK_AFTER_MS,
  recordModelNotFound,
  recordModelSuccess,
  resetPoolModelHealthForTest,
  resetPoolModelHealthMemoryForTest,
  setPoolModelHealthPersistenceForTest,
  syncPoolModelHealthFromSharedState,
  type PoolModelHealthPersistence,
} from '../src/services/relay-pool-model-health.js'
import { createRedisPoolModelHealthPersistence } from '../src/services/relay-pool-model-health-store.js'

function makeSharedStore(): {
  store: PoolModelHealthPersistence
  fields: Map<string, string>
  setAvailable: (v: boolean) => void
} {
  const fields = new Map<string, string>()
  const updatedAtByField = new Map<string, number>()
  let available = true
  const store: PoolModelHealthPersistence = {
    async loadAll() {
      if (!available) return undefined
      return Object.fromEntries(fields)
    },
    async save(field, raw) {
      if (!available) throw new Error('redis down')
      fields.set(field, raw)
    },
    async delete(field) {
      if (!available) throw new Error('redis down')
      fields.delete(field)
    },
    async applyIfNewer(field, raw, updatedAt) {
      if (!available) throw new Error('redis down')
      const prev = updatedAtByField.get(field)
      if (prev !== undefined && prev >= updatedAt) return
      if (raw === null) fields.delete(field)
      else fields.set(field, raw)
      updatedAtByField.set(field, updatedAt)
    },
  }
  return {
    store,
    fields,
    setAvailable: (v) => {
      available = v
    },
  }
}

function markDown(providerCode: string, model: string): void {
  recordModelNotFound(providerCode, model)
  recordModelNotFound(providerCode, model)
}

beforeEach(() => {
  resetPoolModelHealthForTest()
})

afterEach(() => {
  setPoolModelHealthPersistenceForTest(null)
  resetPoolModelHealthForTest()
  vi.useRealTimers()
})

describe('号池模型健康态共享持久化', () => {
  it('进程重启清空内存后,能从共享存储恢复 down 结论', async () => {
    const { store, fields } = makeSharedStore()
    setPoolModelHealthPersistenceForTest(store)
    markDown('trae', 'trae/GLM-4')
    await flushPoolModelHealthPersistence()
    expect(fields.size).toBe(1)

    resetPoolModelHealthMemoryForTest()
    expect(isModelDown('trae', 'glm-4')).toBe(false)
    expect(await syncPoolModelHealthFromSharedState()).toBe(true)
    expect(isModelDown('trae', 'glm-4')).toBe(true)
    expect(await syncPoolModelHealthFromSharedState()).toBe(true)
    expect(isModelDown('trae', 'glm-4')).toBe(true)
  })

  it('成功清除后共享存储同步删除,重启后不会再误隐藏', async () => {
    const { store, fields } = makeSharedStore()
    setPoolModelHealthPersistenceForTest(store)
    markDown('trae', 'glm-4')
    await flushPoolModelHealthPersistence()
    expect(fields.size).toBe(1)

    recordModelSuccess('trae', 'trae/GLM-4')
    await flushPoolModelHealthPersistence()
    expect(fields.size).toBe(0)

    resetPoolModelHealthMemoryForTest()
    expect(await syncPoolModelHealthFromSharedState()).toBe(true)
    expect(isModelDown('trae', 'glm-4')).toBe(false)
  })

  it('本实例成功请求能清除另一实例刚写入的共享 down 结论(本地此前无该键)', async () => {
    const { store, fields } = makeSharedStore()
    setPoolModelHealthPersistenceForTest(store)
    // 本实例已完成首次同步,本地没有任何 down 记录
    expect(await syncPoolModelHealthFromSharedState()).toBe(true)
    expect(isModelDown('trae', 'glm-4')).toBe(false)

    // 另一实例刚把该模型标记为 down 并写入共享存储;本实例尚未同步到它
    const field = Buffer.from('trae\u0000glm-4', 'utf8').toString('base64url')
    fields.set(
      field,
      JSON.stringify({
        v: 1,
        key: 'trae\u0000glm-4',
        state: {
          consecutiveNotFound: 2,
          down: true,
          checkedAt: Date.now(),
          probeModel: 'glm-4',
          providerCode: 'trae',
        },
      }),
    )

    // 本实例这次真实请求成功,必须把共享 down 删掉,不能因本地无状态而跳过
    recordModelSuccess('trae', 'trae/GLM-4')
    await flushPoolModelHealthPersistence()
    expect(fields.has(field)).toBe(false)

    resetPoolModelHealthMemoryForTest()
    expect(await syncPoolModelHealthFromSharedState()).toBe(true)
    expect(isModelDown('trae', 'glm-4')).toBe(false)
  })

  it('复测尝试的新计时也落共享态,重启后不会在原时刻重复打上游', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2027-01-01T00:00:00.000Z'))
    const { store } = makeSharedStore()
    setPoolModelHealthPersistenceForTest(store)
    markDown('trae', 'trae/Still-Dead')
    await flushPoolModelHealthPersistence()

    const dueAt = Date.now() + POOL_MODEL_DOWN_RECHECK_AFTER_MS
    markDownModelRecheckAttempt('trae', 'trae/Still-Dead', dueAt)
    await flushPoolModelHealthPersistence()

    resetPoolModelHealthMemoryForTest()
    expect(await syncPoolModelHealthFromSharedState()).toBe(true)
    expect(isModelDown('trae', 'still-dead')).toBe(true)
    expect(listDueDownPoolModelEntries(dueAt)).toHaveLength(0)
    expect(listDueDownPoolModelEntries(dueAt + POOL_MODEL_DOWN_RECHECK_AFTER_MS)).toHaveLength(1)
  })

  it('短重试计时 nextRecheckAt 也随共享态持久化,重启后仍按 5 分钟到期', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2027-01-01T00:00:00.000Z'))
    const { store } = makeSharedStore()
    setPoolModelHealthPersistenceForTest(store)
    markDown('trae', 'trae/Short-Retry')
    await flushPoolModelHealthPersistence()

    const dueAt = Date.now() + POOL_MODEL_DOWN_RECHECK_AFTER_MS
    markDownModelRecheckAttempt('trae', 'trae/Short-Retry', dueAt, 5 * 60 * 1000)
    await flushPoolModelHealthPersistence()

    resetPoolModelHealthMemoryForTest()
    expect(await syncPoolModelHealthFromSharedState()).toBe(true)
    expect(isModelDown('trae', 'short-retry')).toBe(true)
    expect(listDueDownPoolModelEntries(dueAt + 5 * 60 * 1000 - 1)).toHaveLength(0)
    expect(listDueDownPoolModelEntries(dueAt + 5 * 60 * 1000)).toHaveLength(1)
  })

  it('新增 down 写入失败后,恢复同步不会被共享旧值抹掉,并自动补写', async () => {
    const { store, fields, setAvailable } = makeSharedStore()
    setPoolModelHealthPersistenceForTest(store)
    setAvailable(false)
    markDown('trae', 'glm-4')
    await flushPoolModelHealthPersistence()
    expect(isModelDown('trae', 'glm-4')).toBe(true)
    expect(fields.size).toBe(0)

    setAvailable(true)
    expect(await syncPoolModelHealthFromSharedState()).toBe(true)
    expect(isModelDown('trae', 'glm-4')).toBe(true)
    await flushPoolModelHealthPersistence()
    expect(fields.size).toBe(1)
  })

  it('成功清除写入失败后,共享旧 down 不会把本实例已看到的可用模型再藏起来', async () => {
    const { store, fields, setAvailable } = makeSharedStore()
    setPoolModelHealthPersistenceForTest(store)
    markDown('trae', 'glm-4')
    await flushPoolModelHealthPersistence()
    expect(fields.size).toBe(1)

    setAvailable(false)
    recordModelSuccess('trae', 'trae/GLM-4')
    await flushPoolModelHealthPersistence()
    expect(isModelDown('trae', 'glm-4')).toBe(false)
    expect(fields.size).toBe(1)

    setAvailable(true)
    expect(await syncPoolModelHealthFromSharedState()).toBe(true)
    expect(isModelDown('trae', 'glm-4')).toBe(false)
    await flushPoolModelHealthPersistence()
    expect(fields.size).toBe(0)
  })

  it('共享存储不可用时保留内存结论,不把 down 清空', async () => {
    const { store, setAvailable } = makeSharedStore()
    setPoolModelHealthPersistenceForTest(store)
    markDown('trae', 'glm-4')
    await flushPoolModelHealthPersistence()

    setAvailable(false)
    expect(await syncPoolModelHealthFromSharedState()).toBe(false)
    expect(isModelDown('trae', 'glm-4')).toBe(true)
  })

  it('共享数据含损坏条目时跳过坏条目,有效 down 结论照常保留', async () => {
    const { store, fields } = makeSharedStore()
    setPoolModelHealthPersistenceForTest(store)
    markDown('trae', 'glm-4')
    await flushPoolModelHealthPersistence()

    fields.set('broken', '{not-json')
    expect(await syncPoolModelHealthFromSharedState()).toBe(true)
    expect(isModelDown('trae', 'glm-4')).toBe(true)
  })

  it('Redis 存储适配器 HSET/HGETALL/HDEL 闭环', async () => {
    const store = createRedisPoolModelHealthPersistence()
    expect(await store.loadAll()).toEqual({})
    await store.save('field-1', '{"v":1}')
    expect(await store.loadAll()).toEqual({ 'field-1': '{"v":1}' })
    await store.delete('field-1')
    expect(await store.loadAll()).toEqual({})
  })

  it('共享写入按事件时间原子比较:乱序晚到的旧写入不能复活已清除的 down', async () => {
    const store = createRedisPoolModelHealthPersistence()
    const field = `order-test-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`
    const older = '{"v":1,"updatedAt":1000,"state":"older"}'
    const newer = '{"v":1,"updatedAt":2000,"state":"newer"}'
    const resurrect = '{"v":1,"updatedAt":2400,"state":"resurrect"}'
    try {
      await store.applyIfNewer(field, older, 1000)
      await store.applyIfNewer(field, newer, 2000)
      expect((await store.loadAll())?.[field]).toBe(newer)
      // 旧成功清除晚到:不能删掉更新时间更晚的 down
      await store.applyIfNewer(field, null, 1500)
      expect((await store.loadAll())?.[field]).toBe(newer)
      // 更新的成功清除生效
      await store.applyIfNewer(field, null, 2500)
      expect((await store.loadAll())?.[field]).toBeUndefined()
      // 更早的旧 down 写入晚到:不能复活已清除结论
      await store.applyIfNewer(field, resurrect, 2400)
      expect((await store.loadAll())?.[field]).toBeUndefined()
    } finally {
      await store.delete(field)
    }
  })
})
