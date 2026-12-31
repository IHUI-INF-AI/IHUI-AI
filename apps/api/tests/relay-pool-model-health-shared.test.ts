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
})
