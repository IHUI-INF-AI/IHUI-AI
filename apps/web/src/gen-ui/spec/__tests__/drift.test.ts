// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { generateFromGenTable, type GenTablePayload } from '@/gen-ui/generator/from-gen-table'
import type { CrudSpec } from '../schema'
import { checkSpecDrift, sourceTableFromSpec } from '../drift'

function payload(): GenTablePayload {
  return {
    table: { tableName: 'e2e_gen_widget' },
    columns: [
      {
        columnName: 'id',
        columnType: 'int4',
        isPk: '1',
        isRequired: '1',
        isList: '1',
        isEdit: '0',
        isQuery: '0',
      },
      {
        columnName: 'name',
        columnType: 'varchar',
        isRequired: '1',
        isList: '1',
        isEdit: '1',
        isQuery: '1',
      },
      {
        columnName: 'status',
        columnType: 'varchar',
        isRequired: '1',
        isList: '1',
        isEdit: '1',
        isQuery: '1',
      },
    ],
  }
}

function generated(): CrudSpec {
  return generateFromGenTable(payload(), { generic: true }).spec as CrudSpec
}

describe('checkSpecDrift', () => {
  it('来源表一致时通过；新增列只给 warning', () => {
    const spec = generated()
    expect(sourceTableFromSpec(spec)).toBe('e2e_gen_widget')
    const ok = checkSpecDrift(spec, payload())
    expect(ok.applicable).toBe(true)
    expect(ok.status).toBe('ok')
    expect(ok.blocking).toBe(false)

    const next = payload()
    next.columns.push({
      columnName: 'new_col',
      columnType: 'text',
      isRequired: '0',
      isList: '0',
      isEdit: '0',
      isQuery: '0',
    })
    const warning = checkSpecDrift(spec, next)
    expect(warning.status).toBe('warning')
    expect(warning.blocking).toBe(false)
    expect(warning.warnings[0]).toContain('new_col')
  })

  it('列消失、主键消失、只读冲突都会阻断发布', () => {
    const spec = generated()
    const missingColumn = payload()
    missingColumn.columns = missingColumn.columns.filter((column) => column.columnName !== 'name')
    expect(checkSpecDrift(spec, missingColumn)).toMatchObject({
      status: 'error',
      blocking: true,
    })

    const missingPk = payload()
    missingPk.columns = missingPk.columns.filter((column) => column.columnName !== 'id')
    const pk = checkSpecDrift(spec, missingPk)
    expect(pk.errors.join('')).toContain('主键列')

    const readOnly = payload()
    readOnly.readOnly = true
    const ro = checkSpecDrift(spec, readOnly)
    expect(ro.errors.join('')).toContain('只读')
    expect(ro.blocking).toBe(true)
  })

  it('SQL 类型族变化只提示，不阻断', () => {
    const spec = generated()
    const changed = payload()
    const name = changed.columns.find((column) => column.columnName === 'name')
    if (name) name.columnType = 'int4'
    const result = checkSpecDrift(spec, changed)
    expect(result.status).toBe('warning')
    expect(result.blocking).toBe(false)
    expect(result.warnings.join('')).toContain('name')
  })

  it('非 gen.<table> spec 不适用；表结构读不到只提示', () => {
    const spec = generated()
    const nonGeneric = { ...spec, list: { ...spec.list, capability: 'admin.configs.list' } }
    expect(checkSpecDrift(nonGeneric, null)).toMatchObject({
      applicable: false,
      status: 'ok',
      blocking: false,
    })
    expect(checkSpecDrift(spec, null)).toMatchObject({
      applicable: true,
      status: 'unavailable',
      blocking: false,
    })
  })

  it('补查可空性、varchar 长度、数据库默认值与字典候选', () => {
    const spec = generated()
    const nameField = spec.form.fields.find((field) => field.key === 'name')
    expect(nameField).toBeTruthy()

    const next = payload()
    const name = next.columns.find((column) => column.columnName === 'name')!
    name.isNullable = false
    name.characterMaximumLength = 20
    name.columnDefault = "'active'::character varying"
    nameField!.required = false
    nameField!.maxLength = 30

    const result = checkSpecDrift(spec, next)
    expect(result.status).toBe('warning')
    expect(result.blocking).toBe(false)
    expect(result.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(['required_mismatch', 'length_too_long']),
    )

    // 默认值变化只提示，不阻断（spec 里先放一个可比对的静态默认值）
    nameField!.defaultValue = 'active'
    const changedDefault = payload()
    const changedName = changedDefault.columns.find((column) => column.columnName === 'name')!
    changedName.columnDefault = "'blocked'::character varying"
    const defaultResult = checkSpecDrift(spec, changedDefault)
    expect(defaultResult.status).toBe('warning')
    expect(defaultResult.issues.some((issue) => issue.code === 'default_changed')).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
