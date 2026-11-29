// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  discardPageSpecDraft,
  listPageSpecRows,
  loadPageSpec,
  loadPageSpecHistory,
  loadPageSpecMeta,
  loadPageSpecWithFallback,
  normalizeConfigRows,
  PAGE_SPEC_META_KEY_PREFIX,
  pageSpecHistoryKey,
  pageSpecKey,
  publishPageSpec,
  removePageSpec,
  rollbackPageSpec,
  savePageSpec,
  summarizeSpecs,
  type ConfigRow,
  type SpecStoreAdapter,
} from '../store'
import { configsSpec } from '../../demo/configs.page'

function memoryAdapter(initial: ConfigRow[] = []) {
  const rows = [...initial]
  const calls = { create: 0, update: 0, remove: 0 }
  const bodies: Record<string, unknown>[] = []

  const adapter: SpecStoreAdapter & {
    rows: ConfigRow[]
    calls: typeof calls
    bodies: Record<string, unknown>[]
  } = {
    rows,
    calls,
    bodies,
    async list() {
      return { list: rows }
    },
    async create(body) {
      calls.create += 1
      bodies.push(body)
      const id = `row-${rows.length + 1}`
      rows.push({
        id,
        key: String(body['key']),
        value: String(body['value']),
        type: String(body['type'] ?? ''),
      })
      return { id }
    },
    async update(id, body) {
      calls.update += 1
      const row = rows.find((item) => item.id === id)
      if (row) {
        row.key = String(body['key'])
        row.value = String(body['value'])
      }
      return { success: true }
    },
    async remove(id) {
      calls.remove += 1
      const index = rows.findIndex((item) => item.id === id)
      if (index >= 0) rows.splice(index, 1)
      return { success: true }
    },
  }
  return adapter
}

describe('normalizeConfigRows', () => {
  it('数组与 {list} 两种响应都能归一化，坏行被丢弃', () => {
    const rows = normalizeConfigRows([
      { id: '1', key: 'a', value: '1' },
      { key: 'b' },
      null,
    ])
    expect(rows).toHaveLength(1)
    expect(rows[0]?.key).toBe('a')

    expect(normalizeConfigRows({ list: [{ id: '2', key: 'c', value: '2' }] })).toHaveLength(1)
  })
})

describe('listPageSpecRows', () => {
  it('只保留 admin_page_spec. 前缀的行', async () => {
    const adapter = memoryAdapter([
      { id: '1', key: 'home_schema', value: '{}' },
      { id: '2', key: pageSpecKey('admin.configs'), value: '{}' },
    ])
    const rows = await listPageSpecRows(adapter)
    expect(rows.map((row) => row.id)).toEqual(['2'])
  })
})

describe('loadPageSpec', () => {
  it('库里没有 → found=false，交给调用方走 fallback', async () => {
    const result = await loadPageSpec('admin.configs', memoryAdapter())
    expect(result.found).toBe(false)
    expect(result.spec).toBeNull()
    expect(result.errors).toEqual([])
  })

  it('合法 JSON → 返回校验过的 spec', async () => {
    const adapter = memoryAdapter([
      { id: '1', key: pageSpecKey('admin.configs'), value: JSON.stringify(configsSpec) },
    ])
    const result = await loadPageSpec('admin.configs', adapter)
    expect(result.found).toBe(true)
    expect(result.spec?.id).toBe('admin.configs')
    expect(result.errors).toEqual([])
  })

  it('JSON 损坏 → 返回错误而不是抛异常', async () => {
    const adapter = memoryAdapter([{ id: '1', key: pageSpecKey('admin.configs'), value: '{oops' }])
    const result = await loadPageSpec('admin.configs', adapter)
    expect(result.spec).toBeNull()
    expect(result.errors.join()).toContain('不是合法 JSON')
  })

  it('spec 结构非法 → 返回校验错误', async () => {
    const adapter = memoryAdapter([
      { id: '1', key: pageSpecKey('admin.configs'), value: JSON.stringify({ version: '1.0', id: 'x' }) },
    ])
    const result = await loadPageSpec('admin.configs', adapter)
    expect(result.spec).toBeNull()
    expect(result.errors.length).toBeGreaterThan(0)
  })
})

describe('savePageSpec', () => {
  it('非法 spec 拒绝落库', async () => {
    const adapter = memoryAdapter()
    await expect(savePageSpec('bad', { version: '1.0' }, adapter)).rejects.toThrow('拒绝保存')
    expect(adapter.calls.create).toBe(0)
  })

  it('首次保存走 create，二次保存走 update', async () => {
    const adapter = memoryAdapter()
    const first = await savePageSpec('admin.configs', configsSpec, adapter)
    expect(first.created).toBe(true)
    expect(adapter.calls.create).toBe(1)

    const second = await savePageSpec('admin.configs', configsSpec, adapter)
    expect(second.created).toBe(false)
    expect(adapter.calls.update).toBe(1)
    expect(adapter.rows).toHaveLength(1)
  })

  it('落库内容是补齐默认值后的 spec，且 isPublic=false', async () => {
    const adapter = memoryAdapter()
    await savePageSpec('admin.configs', configsSpec, adapter)
    const stored = JSON.parse(adapter.rows[0]?.value ?? '{}') as Record<string, unknown>
    expect(stored['version']).toBe('1.0')
    expect((stored['columns'] as Array<Record<string, unknown>>)[0]?.['format']).toBe('code')
    expect(adapter.rows[0]?.type).toBe('json')
    // /api/admin/configs 的 category 是枚举，system 会 400；页面 spec 统一走 general。
    expect(adapter.bodies[0]?.['category']).toBe('general')
    expect(adapter.bodies[0]?.['isPublic']).toBe(false)
  })
})

describe('removePageSpec / summarizeSpecs', () => {
  it('删除已存在的 spec', async () => {
    const adapter = memoryAdapter([
      { id: '1', key: pageSpecKey('admin.configs'), value: '{}' },
    ])
    expect(await removePageSpec('admin.configs', adapter)).toBe(true)
    expect(adapter.rows).toHaveLength(0)
    expect(await removePageSpec('missing', adapter)).toBe(false)
  })

  it('汇总列表剥掉前缀', () => {
    const summary = summarizeSpecs([{ id: '1', key: pageSpecKey('admin.configs'), value: '{}' }])
    expect(summary[0]?.id).toBe('admin.configs')
    expect(summary[0]?.variant).toBe('published')
  })
})

describe('草稿 / 发布三态', () => {
  it('pageSpecKey 的草稿后缀与生产 key 分开', () => {
    expect(pageSpecKey('admin.configs')).toBe('admin_page_spec.admin.configs')
    expect(pageSpecKey('admin.configs', 'draft')).toBe('admin_page_spec.admin.configs_draft')
  })

  it('保存草稿不覆盖生产，保存生产不覆盖草稿', async () => {
    const adapter = memoryAdapter()
    await savePageSpec('admin.configs', configsSpec, adapter, 'draft')
    await savePageSpec('admin.configs', configsSpec, adapter, 'published')

    expect(adapter.rows.map((row) => row.key).sort()).toEqual([
      'admin_page_spec.admin.configs',
      'admin_page_spec.admin.configs_draft',
    ])
  })

  it('preferDraft=true 且草稿存在 → 命中草稿', async () => {
    const adapter = memoryAdapter([
      { id: '1', key: pageSpecKey('admin.configs'), value: JSON.stringify(configsSpec) },
      { id: '2', key: pageSpecKey('admin.configs', 'draft'), value: JSON.stringify(configsSpec) },
    ])
    const loaded = await loadPageSpecWithFallback('admin.configs', adapter, { preferDraft: true })
    expect(loaded.source).toBe('draft')
    expect(loaded.spec?.id).toBe('admin.configs')
  })

  it('preferDraft=true 草稿缺失 → 回退生产', async () => {
    const adapter = memoryAdapter([
      { id: '1', key: pageSpecKey('admin.configs'), value: JSON.stringify(configsSpec) },
    ])
    const loaded = await loadPageSpecWithFallback('admin.configs', adapter, { preferDraft: true })
    expect(loaded.source).toBe('published')
  })

  it('preferDraft=true 草稿损坏 → 回退生产并带出错误', async () => {
    const adapter = memoryAdapter([
      { id: '1', key: pageSpecKey('admin.configs'), value: JSON.stringify(configsSpec) },
      { id: '2', key: pageSpecKey('admin.configs', 'draft'), value: '{broken' },
    ])
    const loaded = await loadPageSpecWithFallback('admin.configs', adapter, { preferDraft: true })
    expect(loaded.source).toBe('published')
    expect(loaded.errors.join()).toContain('不是合法 JSON')
  })

  it('发布把草稿内容整体拷到生产 key', async () => {
    const adapter = memoryAdapter()
    await savePageSpec('admin.configs', configsSpec, adapter, 'draft')
    const result = await publishPageSpec('admin.configs', adapter)

    expect(result.published).toBe(true)
    const published = adapter.rows.find((row) => row.key === pageSpecKey('admin.configs'))
    const draft = adapter.rows.find((row) => row.key === pageSpecKey('admin.configs', 'draft'))
    expect(published?.value).toBe(draft?.value)
  })

  it('没有草稿时发布报错，不凭空造生产版本', async () => {
    const adapter = memoryAdapter()
    await expect(publishPageSpec('admin.configs', adapter)).rejects.toThrow('草稿不存在')
    expect(adapter.rows).toHaveLength(0)
  })

  it('丢弃草稿只删草稿行，生产不动', async () => {
    const adapter = memoryAdapter([
      { id: '1', key: pageSpecKey('admin.configs'), value: JSON.stringify(configsSpec) },
      { id: '2', key: pageSpecKey('admin.configs', 'draft'), value: JSON.stringify(configsSpec) },
    ])
    expect(await discardPageSpecDraft('admin.configs', adapter)).toBe(true)
    expect(adapter.rows.map((row) => row.id)).toEqual(['1'])
  })

  it('汇总时草稿行单独标记 variant', () => {
    const rows: ConfigRow[] = [
      { id: '1', key: pageSpecKey('admin.configs'), value: '{}' },
      { id: '2', key: pageSpecKey('admin.configs', 'draft'), value: '{}' },
    ]
    const summary = summarizeSpecs(rows)
    expect(summary.map((item) => item.variant)).toEqual(['published', 'draft'])
    expect(summary[1]?.id).toBe('admin.configs')
  })
})

describe('版本历史 / 回滚', () => {
  const baseSpec = {
    ...configsSpec,
    title: { key: 'admin.configs.title', fallback: '旧版配置中心' },
  }
  const nextSpec = {
    ...configsSpec,
    title: { ...baseSpec.title, fallback: '新版配置中心' },
  }

  it('历史 key 与页面 key 分开，不会被管理台当成一个页面', async () => {
    const adapter = memoryAdapter([
      { id: '1', key: pageSpecKey('admin.configs'), value: JSON.stringify(configsSpec) },
      {
        id: '2',
        key: pageSpecHistoryKey('admin.configs'),
        value: JSON.stringify([
          { version: 1, savedAt: '2026-01-01T00:00:00.000Z', action: 'publish', spec: configsSpec },
        ]),
      },
    ])
    const rows = await listPageSpecRows(adapter)
    expect(rows.map((row) => row.id)).toEqual(['1'])
    expect(summarizeSpecs(rows)).toHaveLength(1)
  })

  it('第二次发布归档上一版；同一版重复发布不重复追加', async () => {
    const adapter = memoryAdapter()
    await savePageSpec('admin.configs', baseSpec, adapter, 'draft')
    await publishPageSpec('admin.configs', adapter)
    expect(await loadPageSpecHistory('admin.configs', adapter)).toEqual({
      entries: [],
      errors: [],
    })

    await savePageSpec('admin.configs', nextSpec, adapter, 'draft')
    await publishPageSpec('admin.configs', adapter, { now: '2026-11-27T01:02:03.000Z' })
    const history = await loadPageSpecHistory('admin.configs', adapter)
    expect(history.errors).toEqual([])
    expect(history.entries).toHaveLength(1)
    expect(history.entries[0]?.version).toBe(1)
    expect(history.entries[0]?.savedAt).toBe('2026-11-27T01:02:03.000Z')
    expect(history.entries[0]?.action).toBe('publish')
    expect(history.entries[0]?.spec.title).toMatchObject({ fallback: '旧版配置中心' })

    // 草稿/prod 都是新版时再发布，不应把同一个版本再写一遍历史
    await savePageSpec('admin.configs', nextSpec, adapter, 'published')
    await publishPageSpec('admin.configs', adapter)
    expect((await loadPageSpecHistory('admin.configs', adapter)).entries).toHaveLength(1)
  })

  it('回滚把当前生产版归档，再发布目标版本', async () => {
    const adapter = memoryAdapter([
      { id: '1', key: pageSpecKey('admin.configs'), value: JSON.stringify(nextSpec) },
    ])
    const result = await rollbackPageSpec('admin.configs', baseSpec, adapter, {
      now: '2026-11-27T02:03:04.000Z',
    })
    expect(result.published).toBe(true)

    const history = await loadPageSpecHistory('admin.configs', adapter)
    expect(history.entries).toHaveLength(1)
    expect(history.entries[0]?.action).toBe('rollback')
    expect(history.entries[0]?.spec.title).toMatchObject({ fallback: '新版配置中心' })

    const published = await loadPageSpec('admin.configs', adapter)
    expect(published.spec?.title.fallback).toBe(baseSpec.title.fallback)
  })

  it('历史里损坏的条目跳过，合法条目仍可读', async () => {
    const adapter = memoryAdapter([
      {
        id: '1',
        key: pageSpecHistoryKey('admin.configs'),
        value: JSON.stringify([
          { version: 2, savedAt: '2026-11-27T00:00:00.000Z', action: 'publish', spec: configsSpec },
          { version: 1, savedAt: 'bad', action: 'publish', spec: { version: '1.0' } },
        ]),
      },
    ])
    const history = await loadPageSpecHistory('admin.configs', adapter)
    expect(history.entries).toHaveLength(1)
    expect(history.entries[0]?.version).toBe(2)
    expect(history.errors.length).toBe(1)
  })

  it('来源记录随旧版归档，当前生产版换成新来源', async () => {
    const adapter = memoryAdapter()
    await savePageSpec('admin.configs', baseSpec, adapter, 'draft')
    const first = await publishPageSpec('admin.configs', adapter, {
      now: '2026-11-27T03:00:00.000Z',
      meta: {
        source: 'ai-generate',
        actor: '测试管理员',
        model: 'agnes-3.0-flash',
      },
    })
    expect(first.meta).toMatchObject({
      source: 'ai-generate',
      actor: '测试管理员',
      model: 'agnes-3.0-flash',
    })
    expect(await loadPageSpecMeta('admin.configs', adapter)).toMatchObject({
      source: 'ai-generate',
      model: 'agnes-3.0-flash',
    })
    // meta key 也不能被当成页面
    expect(await listPageSpecRows(adapter)).toHaveLength(2)

    await savePageSpec('admin.configs', nextSpec, adapter, 'draft')
    const second = await publishPageSpec('admin.configs', adapter, {
      now: '2026-11-27T04:00:00.000Z',
      meta: {
        source: 'ai-revise',
        actor: '测试管理员',
        model: 'agnes-3.0-flash',
        instruction: '只把标题改成新版',
      },
    })
    expect(second.metaError).toBeUndefined()

    const history = await loadPageSpecHistory('admin.configs', adapter)
    expect(history.entries[0]?.meta).toMatchObject({
      source: 'ai-generate',
      actor: '测试管理员',
      model: 'agnes-3.0-flash',
    })
    expect(await loadPageSpecMeta('admin.configs', adapter)).toMatchObject({
      source: 'ai-revise',
      instruction: '只把标题改成新版',
    })
  })

  it('回滚把旧生产版来源归档，并写入 rollback 来源', async () => {
    const adapter = memoryAdapter([
      { id: '1', key: pageSpecKey('admin.configs'), value: JSON.stringify(nextSpec) },
      {
        id: '2',
        key: `${PAGE_SPEC_META_KEY_PREFIX}admin.configs`,
        value: JSON.stringify({
          source: 'ai-revise',
          actor: '测试管理员',
          at: '2026-11-27T04:00:00.000Z',
          model: 'agnes-3.0-flash',
          instruction: '只把标题改成新版',
        }),
      },
    ])

    const result = await rollbackPageSpec('admin.configs', baseSpec, adapter, {
      now: '2026-11-27T05:00:00.000Z',
      meta: {
        source: 'rollback',
        actor: '测试管理员',
        baseVersion: 7,
        note: '回滚到 v7',
      },
    })
    expect(result.metaError).toBeUndefined()

    const history = await loadPageSpecHistory('admin.configs', adapter)
    expect(history.entries[0]?.meta).toMatchObject({
      source: 'ai-revise',
      instruction: '只把标题改成新版',
    })
    expect(await loadPageSpecMeta('admin.configs', adapter)).toMatchObject({
      source: 'rollback',
      baseVersion: 7,
      note: '回滚到 v7',
    })
    expect((await loadPageSpec('admin.configs', adapter)).spec?.title.fallback).toBe(
      baseSpec.title.fallback,
    )
  })

  it('来源记录写失败不阻断发布，但带回错误', async () => {
    const adapter = memoryAdapter()
    const update = adapter.update.bind(adapter)
    const create = adapter.create.bind(adapter)
    adapter.update = async (id, body) => {
      if (String(body['key'] ?? '').startsWith(PAGE_SPEC_META_KEY_PREFIX)) {
        throw new Error('meta write failed')
      }
      return update(id, body)
    }
    adapter.create = async (body) => {
      if (String(body['key'] ?? '').startsWith(PAGE_SPEC_META_KEY_PREFIX)) {
        throw new Error('meta write failed')
      }
      return create(body)
    }
    await savePageSpec('admin.configs', baseSpec, adapter, 'draft')

    const result = await publishPageSpec('admin.configs', adapter, {
      meta: { source: 'manual', actor: '测试管理员' },
    })
    expect(result.published).toBe(true)
    expect(result.metaError).toContain('meta write failed')
    expect((await loadPageSpec('admin.configs', adapter)).spec).not.toBeNull()
  })

  it('损坏的来源记录降级为未记录，不阻断历史读取', async () => {
    const adapter = memoryAdapter([
      {
        id: '1',
        key: pageSpecHistoryKey('admin.configs'),
        value: JSON.stringify([
          {
            version: 1,
            savedAt: '2026-11-27T00:00:00.000Z',
            action: 'publish',
            spec: configsSpec,
            meta: 'bad-meta',
          },
        ]),
      },
      {
        id: '2',
        key: `${PAGE_SPEC_META_KEY_PREFIX}admin.configs`,
        value: '{broken',
      },
    ])
    const history = await loadPageSpecHistory('admin.configs', adapter)
    expect(history.entries).toHaveLength(1)
    expect(history.entries[0]?.meta).toBeUndefined()
    expect(await loadPageSpecMeta('admin.configs', adapter)).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
