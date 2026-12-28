// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 生涯指导页 · Web 原生页行为测试。
 *
 * 覆盖：8 题问卷（含必填项）渲染、必填未齐提交按钮置灰、填齐后按 8 字段请求
 * 并展示结果与导出入口。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, fireEvent, screen } from '@testing-library/react'

import AICareerPage from '../page'

const mocks = vi.hoisted(() => ({
  adviceCalls: [] as Record<string, unknown>[],
}))

const OPTIONS: Record<string, string[]> = {
  'options.school': ['甲校', '乙校'],
  'options.classLevel': ['高一', '高二'],
  'options.difficulty': ['容易', '困难'],
  'options.obstacle': ['基础薄弱', '习惯待改'],
}
const tFn = Object.assign((key: string) => key, {
  raw: (key: string) => OPTIONS[key] ?? ['选项一', '选项二'],
})

vi.mock('next-intl', () => ({ useTranslations: () => tFn }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ back: vi.fn(), push: vi.fn() }) }))

vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return {
    ...actual,
    getCareerAdvice: (form: Record<string, unknown>) => {
      mocks.adviceCalls.push(form)
      return Promise.resolve({ success: true, data: { content: '这是一份学业建议' } })
    },
    exportCareerReport: () => Promise.resolve({ ok: false }),
  }
})

afterEach(cleanup)

beforeEach(() => {
  mocks.adviceCalls = []
})

describe('AI 生涯指导页（Web 原生）', () => {
  it('渲染页头、4 组选择题与必填项，未填齐时提交按钮置灰', () => {
    render(React.createElement(AICareerPage))

    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('title')
    expect(screen.getByText('subtitle')).toBeTruthy()
    expect(screen.getByRole('button', { name: '甲校' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '高一' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '容易' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '基础薄弱' })).toBeTruthy()
    expect((screen.getByRole('button', { name: 'submit' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
  })

  it('填齐必填项后提交，按 8 字段请求并展示结果与导出入口', async () => {
    render(React.createElement(AICareerPage))

    fireEvent.click(screen.getByRole('button', { name: '甲校' }))
    fireEvent.click(screen.getByRole('button', { name: '高一' }))
    fireEvent.click(screen.getByRole('button', { name: '容易' }))
    fireEvent.click(screen.getByRole('button', { name: '基础薄弱' }))
    fireEvent.change(screen.getByPlaceholderText('fields.scoreRangePlaceholder'), {
      target: { value: '600' },
    })
    fireEvent.change(screen.getByPlaceholderText('fields.targetPlaceholder'), {
      target: { value: '冲刺重点大学' },
    })

    const submit = screen.getByRole('button', { name: 'submit' }) as HTMLButtonElement
    await waitFor(() => expect(submit.disabled).toBe(false))
    fireEvent.click(submit)

    await waitFor(() => expect(mocks.adviceCalls.length).toBe(1))
    expect(Object.keys(mocks.adviceCalls[0] ?? {}).sort()).toEqual(
      [
        'classLevel',
        'hobbies',
        'languageDifficulty',
        'learningObstacle',
        'school',
        'scienceCharacteristics',
        'scoreRange',
        'target',
      ].sort(),
    )
    expect(mocks.adviceCalls[0]).toMatchObject({
      school: '甲校',
      classLevel: '高一',
      scoreRange: '600',
      languageDifficulty: '容易',
      learningObstacle: '基础薄弱',
      target: '冲刺重点大学',
    })

    await waitFor(() => expect(screen.getByText('这是一份学业建议')).toBeTruthy())
    expect(screen.getByRole('button', { name: /export\.button/ })).toBeTruthy()
  })

  it('没有结果时不显示导出入口', () => {
    render(React.createElement(AICareerPage))
    expect(screen.queryByRole('button', { name: /export\.button/ })).toBeNull()
  })
})
