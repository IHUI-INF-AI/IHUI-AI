// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildInitialValues,
  compileSpec,
  formValuesToPayload,
  pickItems,
  rowToFormValues,
  type CompiledField,
} from '../compile'
import { resolveCapabilityRequest } from '../capabilities'
import { lookupMessage, validateSpec } from '../validate'
import { configsSpec } from '../../demo/configs.page'
import fs from 'node:fs'
import path from 'node:path'

function loadCatalog(): Record<string, unknown> {
  const cwd = process.cwd()
  const candidates = [
    path.resolve(cwd, '../../packages/i18n/messages/web/zh-CN.json'),
    path.resolve(cwd, 'packages/i18n/messages/web/zh-CN.json'),
  ]
  const hit = candidates.find((candidate) => fs.existsSync(candidate))
  if (!hit) throw new Error('未找到 zh-CN 语言包')
  return JSON.parse(fs.readFileSync(hit, 'utf8')) as Record<string, unknown>
}

const catalog = loadCatalog()
const translate = (key: string, fallback?: string) => lookupMessage(catalog, key) ?? fallback ?? key
const spec = validateSpec(configsSpec, { catalog }).spec
if (!spec) throw new Error('demo spec 校验失败')

const compiled = compileSpec(spec, translate)

describe('compileSpec', () => {
  it('primaryKey 缺省为 id，可显式覆盖', () => {
    expect(compiled.primaryKey).toBe('id')
    const customSpec = validateSpec({ ...configsSpec, primaryKey: 'config_key' }, { catalog }).spec
    expect(customSpec).not.toBeNull()
    if (customSpec) expect(compileSpec(customSpec, translate).primaryKey).toBe('config_key')
  })

  it('列头与表单标签解析成中文', () => {
    const headers = compiled.columns.map((column) => column.header)
    expect(headers).toEqual(['键', '值', '类型', '分类', '公开'])
    expect(compiled.form.createTitle).toBe('新建配置')
    expect(compiled.form.submit).toBe('保存')
    expect(compiled.texts.empty).toBe('暂无配置数据')
  })

  it('缺失的 categories key 用 fallback 兜底，不是 key 字符串', () => {
    const categoryColumn = compiled.columns.find((column) => column.key === 'category')
    expect(categoryColumn?.valueLabels?.['general']).toBe('通用')
    expect(categoryColumn?.valueLabels?.['system']).toBe('系统')
  })

  it('布尔列用 public/private 映射', () => {
    const column = compiled.columns.find((item) => item.key === 'isPublic')
    expect(column?.valueLabels?.['true']).toBe('公开')
    expect(column?.valueLabels?.['false']).toBe('私有')
  })

  it('表单默认值来自 spec.defaultValue', () => {
    expect(buildInitialValues(compiled.form.fields)).toEqual({
      key: '',
      value: '',
      type: 'string',
      category: 'general',
      description: '',
      isPublic: false,
    })
  })

  it('编辑回填：布尔保持布尔，其余转字符串', () => {
    const values = rowToFormValues(compiled.form.fields, {
      key: 'site.name',
      value: '智汇AI',
      type: 'string',
      category: 'general',
      description: null,
      isPublic: true,
    })
    expect(values['key']).toBe('site.name')
    expect(values['isPublic']).toBe(true)
    expect(values['description']).toBe('')
  })
})

describe('formValuesToPayload', () => {
  const numberField: CompiledField = {
    key: 'age',
    label: '年龄',
    kind: 'number',
    required: false,
    options: [],
    defaultValue: '',
    mono: false,
    colSpan: 1,
  }

  it('number 字段收窄为数字，空串收成 null', () => {
    expect(formValuesToPayload([numberField], { age: '42' })).toEqual({ age: 42 })
    expect(formValuesToPayload([numberField], { age: '' })).toEqual({ age: null })
  })

  it('boolean 字段兼容字符串 true', () => {
    const boolField: CompiledField = { ...numberField, key: 'enabled', kind: 'boolean' }
    expect(formValuesToPayload([boolField], { enabled: 'true' })).toEqual({ enabled: true })
    expect(formValuesToPayload([boolField], { enabled: false })).toEqual({ enabled: false })
  })
})

describe('pickItems', () => {
  it('数组 / list / data 三种响应都能取出', () => {
    expect(pickItems([{ a: 1 }])).toEqual([{ a: 1 }])
    expect(pickItems({ list: [{ a: 2 }] })).toEqual([{ a: 2 }])
    expect(pickItems({ data: [{ a: 3 }] })).toEqual([{ a: 3 }])
    expect(pickItems({ foo: 1 })).toEqual([])
  })

  it('itemsPath 优先于兜底探测', () => {
    expect(pickItems({ rows: [{ a: 1 }], list: [{ a: 2 }] }, 'rows')).toEqual([{ a: 1 }])
  })
})

describe('resolveCapabilityRequest', () => {
  it('GET 把非路径参数拼进 query', () => {
    const request = resolveCapabilityRequest('admin.configs.list', { category: 'ai' })
    expect(request.method).toBe('GET')
    expect(request.path).toBe('/api/admin/configs?category=ai')
    expect(request.payload).toBeUndefined()
  })

  it('PATCH 替换路径参数，其余进 body', () => {
    const request = resolveCapabilityRequest('admin.configs.update', { id: 'c1', value: 'x' })
    expect(request.method).toBe('PATCH')
    expect(request.path).toBe('/api/admin/configs/c1')
    expect(request.payload).toEqual({ value: 'x' })
  })

  it('缺路径参数直接抛错，不拼坏 URL', () => {
    expect(() => resolveCapabilityRequest('admin.configs.update', { value: 'x' })).toThrow(
      '缺少路径参数 id',
    )
  })

  it('未注册能力抛错', () => {
    expect(() => resolveCapabilityRequest('evil.read', {})).toThrow('不在白名单内')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
