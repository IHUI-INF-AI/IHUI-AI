// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { validateSpec } from '../validate'
import { configsSpec } from '../../demo/configs.page'

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

const minimalSpec = {
  version: '1.0',
  id: 'test.page',
  title: { key: 'page.title' },
  list: { capability: 'admin.configs.list' },
  columns: [{ key: 'name', label: { key: 'page.name' } }],
  filters: [],
  form: {
    fields: [{ key: 'name', label: { key: 'page.name' } }],
    createTitle: { key: 'page.create' },
    editTitle: { key: 'page.edit' },
    submit: { key: 'page.save' },
  },
  actions: [],
  texts: {
    loading: { key: 'page.loading' },
    empty: { key: 'page.empty' },
    error: { key: 'page.error' },
  },
}

describe('validateSpec 结构层', () => {
  it('demo spec 通过（不带 catalog 时零错误）', () => {
    const result = validateSpec(configsSpec)
    expect(result.ok).toBe(true)
    expect(result.spec?.id).toBe('admin.configs')
    expect(result.spec?.pagination?.pageSize).toBe(20)
  })

  it('非法列格式被 zod 拦下', () => {
    const spec = clone(configsSpec) as Record<string, unknown>
    const columns = spec['columns'] as Record<string, unknown>[]
    columns[0]!['format'] = 'iframe'
    const result = validateSpec(spec)
    expect(result.ok).toBe(false)
    expect(result.errors.join('\n')).toContain('format')
  })

  it('id 非法时拒绝', () => {
    const spec = { ...minimalSpec, id: 'Admin Configs!' }
    const result = validateSpec(spec)
    expect(result.ok).toBe(false)
  })
})

describe('validateSpec 规则层', () => {
  it('未注册的能力 ID 一律拒绝（spec 不能自带 URL）', () => {
    const spec = { ...minimalSpec, list: { capability: 'https://evil.example.com/configs' } }
    const result = validateSpec(spec)
    expect(result.ok).toBe(false)
    expect(result.errors.join('\n')).toContain('不在能力注册表内')
  })

  it('select / radio 缺 options 报错', () => {
    const spec = clone(minimalSpec) as Record<string, unknown>
    const form = spec['form'] as Record<string, unknown>
    const fields = form['fields'] as Record<string, unknown>[]
    fields[0]!['kind'] = 'select'
    const result = validateSpec(spec)
    expect(result.ok).toBe(false)
    expect(result.errors.join('\n')).toContain('必须提供 options')
  })

  it('列字段重复报错', () => {
    const spec = clone(minimalSpec) as Record<string, unknown>
    const columns = spec['columns'] as Record<string, unknown>[]
    columns.push({ key: 'name', label: { key: 'page.name' } })
    const result = validateSpec(spec)
    expect(result.ok).toBe(false)
    expect(result.errors.join('\n')).toContain('重复')
  })

  it('badge 列缺 valueLabels 只告警不拦', () => {
    const spec = clone(minimalSpec) as Record<string, unknown>
    const columns = spec['columns'] as Record<string, unknown>[]
    columns[0]!['format'] = 'badge'
    const result = validateSpec(spec)
    expect(result.ok).toBe(true)
    expect(result.warnings.join('\n')).toContain('valueLabels')
  })
})

describe('validateSpec i18n 闸门', () => {
  const catalog = {
    page: {
      title: '测试页',
      name: '名称',
      create: '新建',
      edit: '编辑',
      save: '保存',
      loading: '加载中',
      empty: '暂无数据',
      error: '加载失败',
    },
  }

  it('key 存在则通过', () => {
    const result = validateSpec(minimalSpec, { catalog })
    expect(result.ok).toBe(true)
    expect(result.warnings).toHaveLength(0)
  })

  it('key 缺失且无 fallback → 错误', () => {
    const spec = clone(minimalSpec) as Record<string, unknown>
    spec['title'] = { key: 'page.missing' }
    const result = validateSpec(spec, { catalog })
    expect(result.ok).toBe(false)
    expect(result.errors.join('\n')).toContain('page.missing')
  })

  it('key 缺失但有 fallback → 警告（降级可见）', () => {
    const spec = clone(minimalSpec) as Record<string, unknown>
    spec['title'] = { key: 'page.missing', fallback: '降级标题' }
    const result = validateSpec(spec, { catalog })
    expect(result.ok).toBe(true)
    expect(result.warnings.join('\n')).toContain('降级标题')
  })

  it('strictI18n 下带 fallback 的缺失也升级为错误', () => {
    const spec = clone(minimalSpec) as Record<string, unknown>
    spec['title'] = { key: 'page.missing', fallback: '降级标题' }
    const result = validateSpec(spec, { catalog, strictI18n: true })
    expect(result.ok).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
