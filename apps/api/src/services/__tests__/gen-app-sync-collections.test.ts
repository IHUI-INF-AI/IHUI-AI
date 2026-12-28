// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { GenAppSpec } from '@ihui/shared/gen-app'

import { syncCollections } from '../gen-app-helpers.js'

type Tx = Parameters<typeof syncCollections>[0]

function makeTx() {
  // 两个 vi.fn 必须带上参数类型：不带参数的拟函数，mock.calls 会被推成空元组 []，
  // 于是 calls[0]?.[0] 既越界(TS2493)又无法断言(TS2352)。
  const onConflictDoUpdate = vi.fn(async (_arg: { set: Record<string, unknown> }) => undefined)
  const values = vi.fn((_rows: Array<Record<string, unknown>>) => ({ onConflictDoUpdate }))
  const insert = vi.fn(() => ({ values }))
  return { tx: { insert } as unknown as Tx, insert, values, onConflictDoUpdate }
}

function specWithCollections(collections: unknown[]): GenAppSpec {
  return { collections } as unknown as GenAppSpec
}

describe('syncCollections 单一实现', () => {
  it('空集合不触库', async () => {
    const { tx, insert } = makeTx()
    await syncCollections(tx, 'tenant-1', 'app-1', specWithCollections([]))
    expect(insert).not.toHaveBeenCalled()
  })

  it('写入集合元数据并按 (appId, key) 冲突更新', async () => {
    const { tx, insert, values, onConflictDoUpdate } = makeTx()
    const spec = specWithCollections([
      { key: 'orders', name: '订单', description: '订单表', indexes: [{ field: 'no' }] },
    ])
    await syncCollections(tx, 'tenant-1', 'app-1', spec)

    expect(insert).toHaveBeenCalledTimes(1)
    expect(insert).toHaveBeenCalledWith(expect.anything())
    const rows = values.mock.calls[0]?.[0] ?? []
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      tenantId: 'tenant-1',
      appId: 'app-1',
      key: 'orders',
      name: '订单',
      description: '订单表',
      version: 1,
    })
    expect(rows[0]?.indexes).toEqual([{ field: 'no' }])
    expect(onConflictDoUpdate).toHaveBeenCalledTimes(1)
    const conflict = onConflictDoUpdate.mock.calls[0]?.[0] ?? { set: {} }
    expect(Object.keys(conflict.set)).toEqual([
      'name',
      'description',
      'schema',
      'indexes',
      'updatedAt',
    ])
    expect(conflict.set.updatedAt).toBeInstanceOf(Date)
  })

  it('两个 gen-apps 路由不再各留一份实现', () => {
    const repoRoot = join(process.cwd(), '..', '..')
    const routesDir = join(repoRoot, 'apps', 'api', 'src', 'routes')
    const helpers = readFileSync(
      join(repoRoot, 'apps', 'api', 'src', 'services', 'gen-app-helpers.ts'),
      'utf8',
    )
    expect(helpers).toContain('export async function syncCollections(')
    for (const file of ['gen-apps.ts', 'gen-apps-ai.ts']) {
      const text = readFileSync(join(routesDir, file), 'utf8')
      expect(text).not.toMatch(/async function syncCollections\(/)
      expect(text).toContain('syncCollections,')
    }
  })
})
