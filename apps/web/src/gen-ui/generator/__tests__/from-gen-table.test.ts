// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  generateFromGenTable,
  requirementFromGenTable,
  tableHintFromGenTable,
  tableMetaFromGenTable,
  type GenTablePayload,
} from '../from-gen-table'
import { validateSpec } from '../../spec/validate'

/** 形状照抄 GET /api/gen-table/tables/:id 的返回 */
const payload: GenTablePayload = {
  table: { tableName: 'sys_carousel', tableComment: '轮播图', businessName: 'carousel' },
  columns: [
    {
      columnName: 'id',
      columnType: 'uuid',
      isPk: '1',
      isRequired: '1',
      isList: '1',
      isEdit: '0',
      isQuery: '0',
    },
    {
      columnName: 'title',
      columnComment: '标题',
      columnType: 'varchar',
      isRequired: '1',
      isList: '1',
      isEdit: '1',
      isQuery: '1',
    },
    {
      columnName: 'image_url',
      columnComment: '图片地址',
      columnType: 'varchar',
      isRequired: '1',
      isList: '1',
      isEdit: '1',
    },
    {
      columnName: 'status',
      columnComment: '状态',
      columnType: 'varchar',
      isRequired: '1',
      isList: '1',
      isEdit: '1',
      isQuery: '1',
      htmlType: 'select',
      dictType: 'carousel_status',
    },
    {
      columnName: 'sort_order',
      columnComment: '排序',
      columnType: 'int4',
      isRequired: '1',
      isList: '1',
      isEdit: '1',
    },
    {
      columnName: 'is_active',
      columnComment: '是否启用',
      columnType: 'bool',
      isRequired: '1',
      isList: '1',
      isEdit: '1',
    },
    {
      columnName: 'start_at',
      columnComment: '开始时间',
      columnType: 'timestamptz',
      isRequired: '0',
      isList: '1',
      isEdit: '1',
    },
    {
      columnName: 'metadata',
      columnComment: '扩展信息',
      columnType: 'jsonb',
      isRequired: '0',
      isList: '0',
      isEdit: '1',
    },
    {
      columnName: 'created_at',
      columnType: 'timestamptz',
      isRequired: '1',
      isList: '0',
      isEdit: '0',
    },
    {
      columnName: 'updated_at',
      columnType: 'timestamptz',
      isRequired: '1',
      isList: '0',
      isEdit: '0',
    },
  ],
}

describe('tableMetaFromGenTable', () => {
  it('短类型/0-1 标志正确翻译', () => {
    const meta = tableMetaFromGenTable(payload)
    expect(meta.tableName).toBe('sys_carousel')
    expect(meta.comment).toBe('轮播图')

    const byName = new Map(meta.columns.map((column) => [column.name, column]))
    expect(byName.get('id')?.isPrimaryKey).toBe(true)
    expect(byName.get('start_at')?.nullable).toBe(true)
    expect(byName.get('title')?.nullable).toBe(false)
    expect(byName.get('metadata')?.listVisible).toBe(false)
    expect(byName.get('metadata')?.formVisible).toBe(true)
    expect(byName.get('title')?.queryable).toBe(true)
    expect(byName.get('created_at')?.listVisible).toBe(false)
    expect(byName.get('created_at')?.formVisible).toBe(false)
  })

  it('缺 tableName 直接报错', () => {
    expect(() => tableMetaFromGenTable({ table: { tableName: '' }, columns: [] })).toThrow(
      '缺少 tableName',
    )
  })
})

describe('tableHintFromGenTable', () => {
  it('把表名、主键、非空与注释压成一行提示词', () => {
    const hint = tableHintFromGenTable(payload)
    expect(hint).toContain('sys_carousel(id:uuid')
    expect(hint).toContain('// 轮播图')
    expect(hint).toContain('id:uuid [PK, NOT NULL]')
    expect(hint).toContain('title:varchar [NOT NULL] // 标题')
    expect(hint).toContain('start_at:timestamptz')
    expect(hint).toContain('created_at:timestamptz [NOT NULL]')
    expect(hint.split('\n')).toHaveLength(1)
  })

  it('提供字典时把候选值与中文 label 带进表结构提示', () => {
    const hint = tableHintFromGenTable(payload, {
      carousel_status: [
        { value: 'draft', label: '草稿' },
        { value: 'published', label: '已发布' },
      ],
    })
    expect(hint).toContain('status:varchar [NOT NULL] // 状态 {draft=草稿 | published=已发布}')
  })

  it('缺 tableName 直接报错', () => {
    expect(() => tableHintFromGenTable({ table: { tableName: '' }, columns: [] })).toThrow(
      '缺少 tableName',
    )
  })
})

describe('requirementFromGenTable', () => {
  it('生成指向通用能力的需求草稿，并排除主键/审计列', () => {
    const requirement = requirementFromGenTable(payload)
    expect(requirement).toContain('表 sys_carousel，主键 id')
    expect(requirement).toContain('页面 id 使用 gen.sys_carousel')
    expect(requirement).toContain('gen.sys_carousel.list/create/update/delete')
    expect(requirement).toContain('列表展示：title（标题）')
    expect(requirement).toContain('表单字段：title（标题，必填）')
    expect(requirement).not.toContain('created_at')
    expect(requirement).not.toContain('updated_at')
    expect(requirement).not.toContain('id（')
  })

  it('提供字典时把可选值写进表单字段说明', () => {
    const requirement = requirementFromGenTable(payload, {
      carousel_status: [
        { value: 'draft', label: '草稿' },
        { value: 'published', label: '已发布' },
      ],
    })
    expect(requirement).toContain('status（状态，必填，可选值：draft=草稿/published=已发布）')
  })

  it('没有可编辑列时也不产出空表单文案', () => {
    const readOnly: GenTablePayload = {
      table: { tableName: 'sys_log' },
      columns: [
        { columnName: 'id', columnType: 'uuid', isPk: '1', isList: '1', isEdit: '0' },
        { columnName: 'created_at', columnType: 'timestamptz', isList: '1', isEdit: '0' },
      ],
    }
    const requirement = requirementFromGenTable(readOnly)
    expect(requirement).not.toContain('表单字段')
    expect(requirement).toContain('列表展示：created_at')
  })
})

describe('generateFromGenTable', () => {
  it('is_list=0 的列只进表单，不进列表', () => {
    const generated = generateFromGenTable(payload)
    const columnKeys = generated.spec.columns.map((column) => column.key)
    expect(columnKeys).not.toContain('metadata')
    expect(columnKeys).not.toContain('created_at')
    expect(columnKeys).toEqual([
      'title',
      'image_url',
      'status',
      'sort_order',
      'is_active',
      'start_at',
    ])

    const fieldKeys = generated.spec.form.fields.map((field) => field.key)
    expect(fieldKeys).toContain('metadata')
    expect(fieldKeys).not.toContain('created_at')
    expect(fieldKeys).not.toContain('id')
  })

  it('is_query=1 的 varchar 列退化成 search 筛选', () => {
    const generated = generateFromGenTable({
      ...payload,
      columns: payload.columns.filter((column) => column.columnName !== 'status'),
    })
    expect(generated.spec.filters).toHaveLength(1)
    expect(generated.spec.filters?.[0]?.kind).toBe('search')
    expect(generated.spec.filters?.[0]?.key).toBe('title')
  })

  it('默认 apiBase 从表名推导，生成的能力可注册后过校验', () => {
    const generated = generateFromGenTable(payload)
    expect(generated.capabilities[0]?.pathTemplate).toBe('/api/admin/carousel')

    const result = validateSpec(generated.spec, {
      extraCapabilities: generated.capabilities.map((capability) => capability.id),
    })
    expect(result.ok).toBe(true)
  })

  it('is_edit 全为 0 时明确报错，不产出无法编辑的页面', () => {
    const readOnly: GenTablePayload = {
      table: { tableName: 'sys_log' },
      columns: payload.columns.map((column) => ({ ...column, isEdit: '0' })),
    }
    expect(() => generateFromGenTable(readOnly)).toThrow('没有可编辑的列')
  })

  it('dict_type 有字典时映射成枚举：badge 列 + tabs 筛选 + select 控件', () => {
    const generated = generateFromGenTable({
      ...payload,
      dictionaries: {
        carousel_status: [
          { value: 'draft', label: '草稿' },
          { value: 'published', label: '已发布' },
          { value: 'archived', label: '已归档' },
        ],
      },
    })
    const statusColumn = generated.spec.columns.find((column) => column.key === 'status')
    expect(statusColumn?.format).toBe('badge')
    expect(statusColumn?.valueLabels?.draft?.fallback).toBe('草稿')

    const statusFilter = generated.spec.filters?.[0]
    expect(statusFilter?.kind).toBe('tabs')
    expect(statusFilter?.options?.map((option) => option.value)).toEqual([
      'draft',
      'published',
      'archived',
    ])

    const statusField = generated.spec.form.fields.find((field) => field.key === 'status')
    expect(statusField?.kind).toBe('select')
    expect(statusField?.options?.map((option) => option.value)).toEqual([
      'draft',
      'published',
      'archived',
    ])
    expect(statusField?.options?.[0]?.label.fallback).toBe('草稿')
  })

  it('readOnly 透传到生成器：仅 list 能力、actions 为空', () => {
    const generated = generateFromGenTable({ ...payload, readOnly: true }, { generic: true })
    expect(generated.capabilities).toHaveLength(1)
    expect(generated.capabilities[0]?.id).toBe('gen.sys_carousel.list')
    expect(generated.spec.actions).toEqual([])
    expect(generated.notes.join('；')).toContain('只读保护')
  })

  it('dict_type 未提供字典时留痕，不静默当成普通文本', () => {
    const generated = generateFromGenTable(payload)
    expect(generated.notes.join('；')).toContain('carousel_status')
    expect(generated.notes.join('；')).toContain('按普通文本处理')
  })

  it('generic 模式：spec id 为 gen.<table>，能力指向通用数据接口且无需额外注册', () => {
    const generated = generateFromGenTable(payload, { generic: true })
    expect(generated.spec.id).toBe('gen.sys_carousel')
    expect(generated.spec.primaryKey).toBe('id')
    expect(generated.capabilities.map((capability) => capability.id)).toEqual([
      'gen.sys_carousel.list',
      'gen.sys_carousel.create',
      'gen.sys_carousel.update',
      'gen.sys_carousel.delete',
    ])
    expect(generated.capabilities[0]?.pathTemplate).toBe('/api/gen-data/sys_carousel')
    expect(generated.capabilities[2]?.pathTemplate).toBe('/api/gen-data/sys_carousel/:id')

    // 不需要 extraCapabilities，校验器通过动态能力解析放行
    const result = validateSpec(generated.spec)
    expect(result.ok).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
