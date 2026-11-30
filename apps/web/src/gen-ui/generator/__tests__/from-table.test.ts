// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { generateCrudSpec, type TableMeta } from '../from-table'
import { validateSpec } from '../../spec/validate'

const carouselTable: TableMeta = {
  tableName: 'sys_carousel',
  comment: '轮播图',
  columns: [
    { name: 'id', dataType: 'uuid', nullable: false, isPrimaryKey: true },
    { name: 'title', dataType: 'character varying', nullable: false, comment: '标题' },
    { name: 'image_url', dataType: 'character varying', nullable: false, comment: '图片地址' },
    { name: 'link_url', dataType: 'character varying', nullable: true, comment: '跳转链接' },
    {
      name: 'sort_order',
      dataType: 'integer',
      nullable: false,
      defaultValue: '0',
      comment: '排序',
    },
    {
      name: 'is_active',
      dataType: 'boolean',
      nullable: false,
      defaultValue: 'true',
      comment: '是否启用',
    },
    { name: 'start_at', dataType: 'timestamp with time zone', nullable: true, comment: '开始时间' },
    { name: 'metadata', dataType: 'jsonb', nullable: true, comment: '扩展信息' },
    { name: 'created_at', dataType: 'timestamp with time zone', nullable: false },
    { name: 'updated_at', dataType: 'timestamp with time zone', nullable: false },
  ],
}

const statusTable: TableMeta = {
  tableName: 'sys_notice',
  comment: '公告',
  columns: [
    { name: 'id', dataType: 'uuid', nullable: false, isPrimaryKey: true },
    { name: 'title', dataType: 'character varying', nullable: false, comment: '标题' },
    {
      name: 'status',
      dataType: 'character varying',
      nullable: false,
      comment: '状态',
      enumValues: ['draft', 'published', 'archived'],
    },
    { name: 'content', dataType: 'text', nullable: true, comment: '正文' },
    { name: 'created_at', dataType: 'timestamp with time zone', nullable: false },
  ],
}

describe('generateCrudSpec', () => {
  it('从表结构推出规格骨架（跳过主键/审计列）', () => {
    const generated = generateCrudSpec(carouselTable)
    expect(generated.spec.id).toBe('admin.carousel')
    expect(generated.spec.title?.fallback).toBe('轮播图')

    const columnKeys = generated.spec.columns.map((column) => column.key)
    expect(columnKeys).toEqual([
      'title',
      'image_url',
      'link_url',
      'sort_order',
      'is_active',
      'start_at',
      'metadata',
    ])
    expect(generated.skipped.map((item) => item.column)).toEqual(['id', 'created_at', 'updated_at'])
    expect(generated.spec.primaryKey).toBe('id')
  })

  it('类型映射：布尔→boolean、时间列→datetime、数值→number、json→code', () => {
    const generated = generateCrudSpec(carouselTable)
    const byKey = new Map(generated.spec.columns.map((column) => [column.key, column]))
    expect(byKey.get('is_active')?.format).toBe('boolean')
    expect(byKey.get('start_at')?.format).toBe('datetime')
    expect(byKey.get('sort_order')?.format).toBe('number')
    expect(byKey.get('sort_order')?.align).toBe('right')
    expect(byKey.get('metadata')?.format).toBe('code')
    expect(byKey.get('sort_order')?.sortable).toBe(true)
  })

  it('表单必填判定：非空且无默认值才算必填', () => {
    const generated = generateCrudSpec(carouselTable)
    const byKey = new Map(generated.spec.form.fields.map((field) => [field.key, field]))
    expect(byKey.get('title')?.required).toBe(true)
    expect(byKey.get('is_active')?.required).toBe(false)
    expect(byKey.get('sort_order')?.required).toBe(false)
    expect(byKey.get('metadata')?.kind).toBe('json')
  })

  it('DB 静态默认值回填到表单，运行时表达式不预填', () => {
    const generated = generateCrudSpec({
      tableName: 'sys_widget',
      comment: '组件',
      columns: [
        { name: 'id', dataType: 'int4', nullable: false, isPrimaryKey: true },
        {
          name: 'status',
          dataType: 'varchar',
          nullable: false,
          defaultValue: "'active'::character varying",
          comment: '状态',
        },
        { name: 'score', dataType: 'int4', nullable: false, defaultValue: '0', comment: '分数' },
        {
          name: 'enabled',
          dataType: 'bool',
          nullable: false,
          defaultValue: 'true',
          comment: '启用',
        },
        {
          name: 'published_at',
          dataType: 'timestamptz',
          nullable: true,
          defaultValue: 'now()',
          comment: '发布时间',
        },
        { name: 'name', dataType: 'varchar', nullable: false, comment: '名称' },
      ],
    })
    const fields = new Map(generated.spec.form.fields.map((field) => [field.key, field]))
    expect(fields.get('status')?.defaultValue).toBe('active')
    expect(fields.get('score')?.defaultValue).toBe(0)
    expect(fields.get('enabled')?.defaultValue).toBe(true)
    expect(fields.get('published_at')?.defaultValue).toBeUndefined()
    expect(generated.notes.join('；')).toContain('published_at')
  })

  it('timestamp 用 datetime-local、time 用 time 控件，静态默认值转成控件可接受格式', () => {
    const generated = generateCrudSpec({
      tableName: 'sys_schedule',
      comment: '日程',
      columns: [
        { name: 'id', dataType: 'uuid', nullable: false, isPrimaryKey: true },
        {
          name: 'publish_at',
          dataType: 'timestamp with time zone',
          nullable: true,
          defaultValue: "'2026-01-01 08:30:00'::timestamp with time zone",
          comment: '发布时间',
        },
        {
          name: 'deadline',
          dataType: 'timestamp without time zone',
          nullable: true,
          defaultValue: "'2026-01-01'::timestamp without time zone",
          comment: '截止时间',
        },
        {
          name: 'zoned_at',
          dataType: 'timestamptz',
          nullable: true,
          defaultValue: "'2026-01-01 08:30:00+08'::timestamptz",
          comment: '带时区时间',
        },
        {
          name: 'open_at',
          dataType: 'time without time zone',
          nullable: true,
          defaultValue: "'08:30:00'::time without time zone",
          comment: '开始时间',
        },
        {
          name: 'zoned_time',
          dataType: 'time with time zone',
          nullable: true,
          defaultValue: "'08:30:00+08'::time with time zone",
          comment: '带时区时间',
        },
      ],
    })
    const fields = new Map(generated.spec.form.fields.map((field) => [field.key, field]))
    const columns = new Map(generated.spec.columns.map((column) => [column.key, column]))
    expect(fields.get('publish_at')?.kind).toBe('datetime')
    expect(fields.get('publish_at')?.defaultValue).toBe('2026-01-01T08:30')
    expect(fields.get('deadline')?.defaultValue).toBe('2026-01-01T00:00')
    expect(fields.get('zoned_at')?.defaultValue).toBeUndefined()
    expect(fields.get('open_at')?.kind).toBe('time')
    expect(fields.get('open_at')?.defaultValue).toBe('08:30:00')
    expect(fields.get('zoned_time')?.defaultValue).toBeUndefined()
    expect(columns.get('open_at')?.format).toBe('time')
    expect(columns.get('publish_at')?.format).toBe('datetime')
    expect(generated.notes.join('；')).toContain('zoned_at')
    expect(generated.notes.join('；')).toContain('zoned_time')
  })

  it('纯 time 列用 time 控件与 time 列表格式，秒默认值保留', () => {
    const generated = generateCrudSpec({
      tableName: 'sys_shift',
      comment: '排班',
      columns: [
        { name: 'id', dataType: 'int4', nullable: false, isPrimaryKey: true },
        { name: 'title', dataType: 'varchar', nullable: false, comment: '班次' },
        {
          name: 'start_time',
          dataType: 'time without time zone',
          nullable: true,
          defaultValue: "'08:30:00'::time without time zone",
          comment: '开始时间',
        },
        {
          name: 'end_time',
          dataType: 'time without time zone',
          nullable: true,
          defaultValue: "'17:30'::time without time zone",
          comment: '结束时间',
        },
      ],
    })
    const fields = new Map(generated.spec.form.fields.map((field) => [field.key, field]))
    const columns = new Map(generated.spec.columns.map((column) => [column.key, column]))
    expect(fields.get('start_time')?.kind).toBe('time')
    expect(fields.get('start_time')?.defaultValue).toBe('08:30:00')
    expect(fields.get('end_time')?.kind).toBe('time')
    expect(fields.get('end_time')?.defaultValue).toBe('17:30')
    expect(columns.get('start_time')?.format).toBe('time')
    expect(columns.get('end_time')?.format).toBe('time')
  })

  it('只读保护只生成 list 能力与空动作，不再生成写动作', () => {
    const generated = generateCrudSpec(
      {
        tableName: 'sys_config',
        comment: '系统配置',
        columns: [
          { name: 'config_id', dataType: 'int4', nullable: false, isPrimaryKey: true },
          { name: 'config_key', dataType: 'varchar', nullable: false, comment: '键' },
          { name: 'config_value', dataType: 'text', nullable: true, comment: '值' },
        ],
      },
      { readOnly: true },
    )
    expect(generated.capabilities).toHaveLength(1)
    expect(generated.capabilities[0]?.id.endsWith('.list')).toBe(true)
    expect(generated.spec.actions).toEqual([])
    expect(generated.notes.join('；')).toContain('只读保护')
    expect(generated.spec.form.fields.length).toBeGreaterThan(0)
  })

  it('枚举列生成 badge 列 + tabs 筛选 + select 控件', () => {
    const generated = generateCrudSpec(statusTable)
    const statusColumn = generated.spec.columns.find((column) => column.key === 'status')
    expect(statusColumn?.format).toBe('badge')
    expect(generated.spec.filters).toHaveLength(1)
    expect(generated.spec.filters?.[0]?.options).toHaveLength(3)
    const statusField = generated.spec.form.fields.find((field) => field.key === 'status')
    expect(statusField?.kind).toBe('select')
  })

  it('同时产出 4 个能力定义，注册后 spec 才能过校验', () => {
    const generated = generateCrudSpec(carouselTable)
    expect(generated.capabilities.map((capability) => capability.id)).toEqual([
      'admin.carousel.list',
      'admin.carousel.create',
      'admin.carousel.update',
      'admin.carousel.delete',
    ])
    expect(generated.capabilities[2]?.pathTemplate).toBe('/api/admin/carousel/:id')

    // 没注册能力 → 拒绝
    expect(validateSpec(generated.spec).ok).toBe(false)

    // 注册后 → 通过
    const result = validateSpec(generated.spec, {
      extraCapabilities: generated.capabilities.map((capability) => capability.id),
    })
    expect(result.ok).toBe(true)
    expect(result.errors).toEqual([])
  })

  it('表里只有审计列时直接报错，不产出空页面', () => {
    expect(() =>
      generateCrudSpec({
        tableName: 'sys_empty',
        columns: [{ name: 'id', dataType: 'uuid', nullable: false, isPrimaryKey: true }],
      }),
    ).toThrow('没有可用于列表/表单的业务列')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
