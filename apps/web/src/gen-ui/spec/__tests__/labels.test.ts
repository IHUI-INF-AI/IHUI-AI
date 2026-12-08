// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { compileSpec } from '../compile'
import {
  fieldHint,
  fieldPlaceholder,
  localizeFieldLabel,
  localizeFieldNamesInText,
  localizeOptionLabel,
  localizeOptionalText,
  localizeTitle,
} from '../labels'
import type { CrudSpec } from '../schema'
import { generateCrudSpec } from '../../generator/from-table'

const translate = (_key: string, fallback?: string) => fallback ?? ''

describe('界面中文字典', () => {
  it('常见英文列名翻成业务中文', () => {
    expect(localizeFieldLabel('name', 'name')).toBe('名称')
    expect(localizeFieldLabel('status', 'status')).toBe('状态')
    expect(localizeFieldLabel('score', 'score')).toBe('分数')
    expect(localizeFieldLabel('enabled', 'enabled')).toBe('是否启用')
    expect(localizeFieldLabel('remark', 'remark')).toBe('备注')
    expect(localizeFieldLabel('created_at', 'created_at')).toBe('创建时间')
  })

  it('已有中文标签不被覆盖，未知列名不硬翻', () => {
    expect(localizeFieldLabel('name', '商品名称')).toBe('商品名称')
    expect(localizeFieldLabel('foo_bar', 'foo_bar')).not.toBe('foo_bar')
    expect(localizeOptionalText('A sentence we cannot translate')).toBeUndefined()
    expect(localizeOptionalText('e2e_gen_widget')).toBe('端到端测试组件')
  })

  it('枚举值与技术标题翻成能看懂的词', () => {
    expect(localizeOptionLabel('active', 'active')).toBe('启用')
    expect(localizeOptionLabel('pending', 'pending')).toBe('待处理')
    expect(localizeTitle('e2e_gen_widget', 'gen.e2e_widget')).toContain('端到端测试')
    expect(localizeTitle('e2e_gen_widget', 'gen.e2e_widget')).not.toContain('_')
  })

  it('巡检报错里的真实列名也换成中文', () => {
    const spec = {
      id: 'gen.ui_localize_demo',
      columns: [{ key: 'status', label: { key: 'demo.status', fallback: 'status' } }],
      form: { fields: [{ key: 'name', label: { key: 'demo.name', fallback: 'name' } }] },
    } as unknown as CrudSpec
    expect(localizeFieldNamesInText('列 status 在源表中不允许为空，且 name 必填', spec)).toBe(
      '列 状态 在源表中不允许为空，且 名称 必填',
    )
  })

  it('每个字段都有填写说明和可照抄的例子', () => {
    expect(fieldHint('name', '名称', 'text')).toContain('周报自动汇总')
    expect(fieldHint('enabled', '是否启用', 'boolean')).toContain('关闭后')
    expect(fieldHint('unknown_key', '自定义字段', 'text')).toContain('不确定可先留空')
    expect(fieldPlaceholder('name', '名称', 'text')).toBe('例如：周报自动汇总')
    expect(fieldPlaceholder('status', '状态', 'select')).toBe('请选择状态')
  })
})

describe('生成页端到端展示中文', () => {
  const table = {
    tableName: 'e2e_gen_widget',
    columns: [
      { name: 'name', dataType: 'text', nullable: false },
      { name: 'status', dataType: 'text', nullable: true },
      { name: 'score', dataType: 'integer', nullable: true },
      { name: 'enabled', dataType: 'boolean', nullable: true },
      { name: 'remark', dataType: 'text', nullable: true },
    ],
  }
  const generated = generateCrudSpec(table)
  const compiled = compileSpec(generated.spec as unknown as CrudSpec, translate)

  it('表头和表单标签都是中文', () => {
    expect(compiled.columns.map((column) => column.header)).toEqual([
      '名称',
      '状态',
      '分数',
      '是否启用',
      '备注',
    ])
    expect(compiled.form.fields.map((field) => field.label)).toEqual([
      '名称',
      '状态',
      '分数',
      '是否启用',
      '备注',
    ])
    expect(compiled.form.fields.every((field) => Boolean(field.hint))).toBe(true)
  })

  it('新建弹窗标题不带下划线表名', () => {
    expect(compiled.form.createTitle).toMatch(/^新建/)
    expect(compiled.form.createTitle).not.toContain('_')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
