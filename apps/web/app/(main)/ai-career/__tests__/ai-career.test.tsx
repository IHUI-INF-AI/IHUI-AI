// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 生涯指导页 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 8 题问卷(含 web 独有的 target)传给共享屏,页头/按钮文案走槽注入;
 *  ② 必填未齐时提交按钮置灰;填齐后提交按 8 字段调用 getCareerAdvice;
 *  ③ 有结果才给 onExport(共享屏据此渲染导出区)。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, act } from '@testing-library/react'

import AICareerPage from '../page'

interface CapturedProps {
  t: unknown
  titleText?: string
  subtitleText?: string
  submitLabel?: string
  resultTitle?: string
  exportLabel?: string
  questions: { key: string; title: string; required: boolean; type: string; options?: unknown[] }[]
  formData: Record<string, string>
  error: string | null
  submitting: boolean
  result?: string
  submitDisabled?: boolean
  onSelectOption: (key: string, value: string) => void
  onInputChange: (key: string, value: string) => void
  onSubmit: () => void
  onExport?: () => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  adviceCalls: [] as Record<string, unknown>[],
}))

const tFn = Object.assign((key: string) => key, {
  raw: () => ['选项一', '选项二'],
})

vi.mock('next-intl', () => ({ useTranslations: () => tFn }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ back: vi.fn(), push: vi.fn() }) }))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

vi.mock('@ihui/api-client', () => ({
  getCareerAdvice: (form: Record<string, unknown>) => {
    mocks.adviceCalls.push(form)
    return Promise.resolve({ success: true, data: { content: '这是一份学业建议' } })
  },
  exportCareerReport: () => Promise.resolve({ ok: false }),
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  AiCareerScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'career-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 AiCareerScreen —— 共享屏被绕开了')
  return mocks.captured
}

afterEach(cleanup)
beforeEach(() => {
  mocks.captured = null
  mocks.adviceCalls = []
})

describe('AI 生涯指导页 × AiCareerScreen 装配', () => {
  it('8 题问卷传给共享屏,target 在列,文案走槽', () => {
    render(React.createElement(AICareerPage))
    const props = lastProps()
    expect(props.questions.length).toBe(8)
    expect(props.questions.map((q) => q.key)).toContain('target')
    expect(props.questions.filter((q) => q.type === 'choice').length).toBe(4)
    expect(props.titleText).toBe('title')
    expect(props.subtitleText).toBe('subtitle')
    expect(props.submitLabel).toBe('submit')
    expect(props.exportLabel).toBe('export.button')
  })

  it('必填未齐置灰,填齐后按 8 字段提交并注入结果', async () => {
    render(React.createElement(AICareerPage))
    expect(lastProps().submitDisabled).toBe(true)

    const keys = ['school', 'classLevel', 'scoreRange', 'languageDifficulty', 'learningObstacle', 'target']
    for (const key of keys) {
      act(() => lastProps().onInputChange(key, `值-${key}`))
    }
    await waitFor(() => expect(lastProps().submitDisabled).toBe(false))

    await act(async () => {
      lastProps().onSubmit()
    })
    await waitFor(() => expect(mocks.adviceCalls.length).toBe(1))
    const payload = mocks.adviceCalls[0] ?? {}
    expect(Object.keys(payload).sort()).toEqual(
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
    await waitFor(() => expect(lastProps().result).toBe('这是一份学业建议'))
    expect(typeof lastProps().onExport).toBe('function')
  })

  it('没有结果时不给导出回调', () => {
    render(React.createElement(AICareerPage))
    expect(lastProps().result).toBeUndefined()
    expect(lastProps().onExport).toBeUndefined()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
