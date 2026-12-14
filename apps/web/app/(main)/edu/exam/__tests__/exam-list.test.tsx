// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 教育域考试列表 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 ExamScreen,列表字段逐项映射,
 *    数据面没有的次数字段不臆造(不传 attemptCount/maxAttempts);
 *  ② 成绩徽章槽:已考且达线出「通过」、未达线出「未通过」、未考不出徽章;
 *  ③ 操作槽文案:已考「重考」、未考「开始」。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup } from '@testing-library/react'

import EduExamPage from '../page'

interface ExamItemLike {
  id: string
  title: string
  description?: string
  duration: number
  totalScore: number
  passScore: number
  questionCount: number
  attemptCount?: number
  maxAttempts?: number
}

interface CapturedProps {
  t: (key: string, values?: Record<string, unknown>) => string
  items: ExamItemLike[]
  getStatus: (exam: ExamItemLike) => string
  loading: boolean
  error: string
  titleText?: string
  subtitleText?: string
  hideAttempts?: boolean
  renderBadge?: (exam: ExamItemLike) => React.ReactNode
  renderExtra?: (exam: ExamItemLike) => React.ReactNode
  renderAction?: (exam: ExamItemLike, canStart: boolean) => React.ReactNode
}

const mocks = vi.hoisted(() => {
  const baseList = [
    {
      id: 'e1',
      title: '期末测验',
      description: '覆盖全学期知识点',
      questionCount: 20,
      totalScore: 100,
      passScore: 60,
      duration: 45,
      attempted: true,
      bestScore: 82,
    },
    {
      id: 'e2',
      title: '单元小测',
      questionCount: 10,
      totalScore: 50,
      passScore: 30,
      duration: 20,
    },
  ]
  return {
    captured: null as CapturedProps | null,
    allow: true,
    baseList,
    list: baseList as Array<Record<string, unknown>>,
  }
})

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}))

vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: mocks.allow }) }))
vi.mock('@/lib/api', () => ({ apiOrThrow: () => Promise.resolve({ list: mocks.list, total: 2 }) }))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: { list: mocks.list, total: 2 }, isLoading: false, error: null }),
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  ExamScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'exam-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 ExamScreen —— 共享屏被绕开了')
  return mocks.captured
}

function firstItem(): ExamItemLike {
  const item = lastProps().items[0]
  if (!item) throw new Error('items 为空,映射没跑')
  return item
}

afterEach(cleanup)

beforeEach(() => {
  mocks.captured = null
  mocks.allow = true
  mocks.list = mocks.baseList.slice()
})

describe('教育考试列表 × ExamScreen 装配', () => {
  it('列表字段逐项映射,次数字段占位 0 且约定隐去该行', () => {
    const { getByTestId } = render(React.createElement(EduExamPage))
    expect(getByTestId('exam-screen')).toBeTruthy()
    const props = lastProps()
    expect(props.items).toHaveLength(2)
    const item = firstItem()
    expect(item).toMatchObject({
      id: 'e1',
      title: '期末测验',
      description: '覆盖全学期知识点',
      duration: 45,
      totalScore: 100,
      passScore: 60,
      questionCount: 20,
      attemptCount: 0,
      maxAttempts: 0,
    })
    expect(props.hideAttempts).toBe(true)
    expect(props.titleText).toBe('title')
    expect(props.subtitleText).toBe('subtitle')
  })

  it('成绩徽章:达线出通过、未达线出未通过、未考不出', () => {
    render(React.createElement(EduExamPage))
    const renderBadge = lastProps().renderBadge
    if (!renderBadge) throw new Error('页面没有注入 renderBadge')
    const passed = render(renderBadge(firstItem()) as React.ReactElement)
    expect(passed.container.textContent).toBe('passed')
    cleanup()

    mocks.list = [{ ...mocks.list[0]!, bestScore: 40 }, mocks.list[1]!]
    render(React.createElement(EduExamPage))
    const again = lastProps().renderBadge
    if (!again) throw new Error('页面没有注入 renderBadge')
    const failed = render(again(firstItem()) as React.ReactElement)
    expect(failed.container.textContent).toBe('notPassed')
    cleanup()

    const notAttempted = again({ ...firstItem(), id: 'e2' })
    expect(notAttempted).toBeNull()
  })

  it('操作槽:已考出重考、未考出开始', () => {
    render(React.createElement(EduExamPage))
    const renderAction = lastProps().renderAction
    if (!renderAction) throw new Error('页面没有注入 renderAction')
    const retake = String(render(renderAction(firstItem(), true) as React.ReactElement).container.textContent)
    expect(retake).toContain('retake')
    cleanup()
    const start = String(
      render(renderAction({ ...firstItem(), id: 'e2' }, true) as React.ReactElement).container.textContent,
    )
    expect(start).toContain('start')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
