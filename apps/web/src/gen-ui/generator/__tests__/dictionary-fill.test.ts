// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { expect, it } from 'vitest'
import { fillDictionaryOptions } from '../dictionary-fill'
import type { GenTablePayload } from '../from-gen-table'

const payload: GenTablePayload = {
  table: { tableName: 'e2e_gen_widget' },
  columns: [
    { columnName: 'id', columnType: 'int4', isPk: '1' },
    {
      columnName: 'status',
      columnType: 'varchar',
      isList: '1',
      isEdit: '1',
      dictType: 'status',
    },
  ],
  dictionaries: {
    status: [
      { value: 'active', label: '启用' },
      { value: 'paused', label: '暂停' },
    ],
  },
}

it('给缺 options 的 select 补字典候选，并补列 valueLabels', () => {
  const raw = {
    id: 'ai.e2e_gen_widget',
    columns: [{ key: 'status', format: 'badge' }],
    form: {
      fields: [{ key: 'status', kind: 'select', required: false }],
    },
  }
  const filled = fillDictionaryOptions(raw, payload) as typeof raw & {
    form: { fields: Array<{ options?: Array<{ value: string; label: { fallback: string } }> }> }
    columns: Array<{ valueLabels?: Record<string, { fallback: string }> }>
  }

  expect(filled.form.fields[0]!.options?.map((option) => option.value)).toEqual([
    'active',
    'paused',
  ])
  expect(filled.form.fields[0]!.options?.[0]?.label.fallback).toBe('启用')
  expect(filled.columns[0]!.valueLabels?.active?.fallback).toBe('启用')

  // 不修改模型原始对象，避免页面上「模型输出」被悄悄改写
  expect(raw.form.fields[0]!).not.toHaveProperty('options')
})

it('模型已经给了 options 时原样保留，不覆盖人工/模型选择', () => {
  const raw = {
    id: 'ai.e2e_gen_widget',
    form: {
      fields: [
        {
          key: 'status',
          kind: 'select',
          options: [{ value: 'custom', label: { key: 'x', fallback: '自定义' } }],
        },
      ],
    },
  }
  const filled = fillDictionaryOptions(raw, payload) as {
    form: { fields: Array<{ options?: Array<{ value: string }> }> }
  }
  expect(filled.form.fields[0]!.options?.map((option) => option.value)).toEqual(['custom'])
})

it('表没有字典时完全不动 raw', () => {
  const raw = { id: 'ai.plain', form: { fields: [{ key: 'name', kind: 'text' }] } }
  expect(fillDictionaryOptions(raw, { table: { tableName: 'plain' }, columns: [] })).toEqual(raw)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
