// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 学期表单重置口径的单一真相源回归锁。
 *
 * 立因：applyTermToForm 的逻辑（回填 or 清空五个字段）原先在排课页与学期弹层
 * 各写一遍，逐字相同；两处各改各的，一边补了 isCurrent、另一边漏了，
 * 同一学期在列表与弹层里就会显示两种状态。
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { applyTermToForm } from '../../../app/(main)/edu/edu-management/term-form'

const EDU_DIR = join(process.cwd(), 'app', '(main)', 'edu', 'edu-management')
const CONSUMERS = ['schedule/page.tsx', 'study-plan/TermDialog.tsx']

interface Call {
  key: string
  value: unknown
}

function recorder() {
  const calls: Call[] = []
  const setter = (key: string) => (value: unknown) => {
    calls.push({ key, value })
  }
  return {
    calls,
    setters: {
      setName: setter('name'),
      setStartDate: setter('startDate'),
      setEndDate: setter('endDate'),
      setIsCurrent: setter('isCurrent'),
      setEditTerm: setter('editTerm'),
    },
  }
}

const TERM = {
  id: 't1',
  name: '2026 春季',
  startDate: '2026-02-20',
  endDate: '2026-07-10',
  isCurrent: true,
  createdAt: '2026-01-01',
  updatedAt: '2026-02-01',
}

describe('学期表单重置单一真相源', () => {
  it('传入学期时按字段回填五项', () => {
    const { calls, setters } = recorder()
    applyTermToForm(TERM, setters)
    expect(calls).toEqual([
      { key: 'name', value: '2026 春季' },
      { key: 'startDate', value: '2026-02-20' },
      { key: 'endDate', value: '2026-07-10' },
      { key: 'isCurrent', value: true },
      { key: 'editTerm', value: TERM },
    ])
  })

  it('传入空值或 undefined 时清空为空表单', () => {
    for (const empty of [null, undefined]) {
      const { calls, setters } = recorder()
      applyTermToForm(empty, setters)
      expect(calls).toEqual([
        { key: 'name', value: '' },
        { key: 'startDate', value: '' },
        { key: 'endDate', value: '' },
        { key: 'isCurrent', value: false },
        { key: 'editTerm', value: null },
      ])
    }
  })

  it('两个消费方都改为调用共享函数，不再内联五连 setter', () => {
    for (const rel of CONSUMERS) {
      const src = readFileSync(join(EDU_DIR, rel), 'utf8')
      expect(src, `${rel} 未接 term-form`).toContain("from '../term-form'")
      expect(src, `${rel} 仍在内联回填逻辑`).not.toContain('setName(term.name)')
      expect(src).toContain('applyTermToForm(term, {')
    }
  })

  it('排课页不再自带第二份 Term / EduClass 类型', () => {
    const src = readFileSync(join(EDU_DIR, 'schedule/page.tsx'), 'utf8')
    expect(src).not.toContain('interface Term {')
    expect(src).not.toContain('interface EduClass {')
    expect(src).toContain("from '../study-plan/types'")
  })
})
