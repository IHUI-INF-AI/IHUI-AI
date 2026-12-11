// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的考试记录 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉四件事:
 *  ① 后端无 title ⇒ 标题退回 paperId 前 8 位;numeric 分数经 JSON 是字符串,进屏前归一成 number;
 *  ② 四档状态徽章由 renderBadge 注入(pending→statusDraft / graded→statusCompleted);
 *  ③ 分数与时间行由 renderMeta 注入,无分数时不渲染分数字段;
 *  ④ 只有 pending 才出「继续考试」,终态不出。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup } from '@testing-library/react'

import UserExamPage from '../page'

interface HistoryItemLike {
  id: string
  examTitle: string
  score: number
  totalScore?: number
  passed: boolean
  submittedAt: string
}

interface CapturedProps {
  t: (key: string) => string
  items: HistoryItemLike[]
  loading: boolean
  titleText?: string
  renderBadge?: (item: HistoryItemLike) => React.ReactNode
  renderMeta?: (item: HistoryItemLike) => React.ReactNode
  renderAction?: (item: HistoryItemLike) => React.ReactNode
}

const mocks = vi.hoisted(() => {
  const baseList = [
    {
      id: 'r1',
      paperId: 'abcdef1234567890',
      score: '82.5',
      status: 'graded',
      createdAt: '2026-12-01T10:00:00Z',
    },
    {
      id: 'r2',
      paperId: 'ffffeeee11112222',
      score: null as null | string,
      status: 'pending',
      createdAt: '2026-12-02T09:00:00Z',
    },
  ]
  return {
    captured: null as CapturedProps | null,
    allow: true,
    baseList,
    list: baseList as unknown as Array<Record<string, unknown>>,
  }
})

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'zh-CN',
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}))

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) =>
    React.createElement('a', { href }, children),
}))

vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: mocks.allow }) }))
vi.mock('@/stores/auth', () => ({
  useAuthStore: (sel: (s: { user: { id: string } }) => unknown) => sel({ user: { id: 'u1' } }),
}))
vi.mock('@/components/common', () => ({
  AuthGatePrompt: () => React.createElement('div', { 'data-testid': 'auth-gate' }),
}))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: mocks.list, isLoading: false }),
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  ExamHistoryScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'exam-history-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 ExamHistoryScreen —— 共享屏被绕开了')
  return mocks.captured
}

function item(index: number): HistoryItemLike {
  const it = lastProps().items[index]
  if (!it) throw new Error(`items[${index}] 不存在`)
  return it
}

afterEach(cleanup)

beforeEach(() => {
  mocks.captured = null
  mocks.allow = true
  mocks.list = mocks.baseList.slice() as unknown as Array<Record<string, unknown>>
})

describe('我的考试记录 × ExamHistoryScreen 装配', () => {
  it('标题退回 paperId 前 8 位,字符串分数归一成 number', () => {
    const { getByTestId } = render(React.createElement(UserExamPage))
    expect(getByTestId('exam-history-screen')).toBeTruthy()
    const first = item(0)
    expect(first.examTitle).toBe('abcdef12')
    expect(first.score).toBe(82.5)
    expect(typeof first.score).toBe('number')
    expect(lastProps().titleText).toBe('title')
  })

  it('四档状态徽章走 renderBadge:已评出 statusCompleted、待交出 statusDraft', () => {
    render(React.createElement(UserExamPage))
    const renderBadge = lastProps().renderBadge
    if (!renderBadge) throw new Error('页面没有注入 renderBadge')
    const graded = render(renderBadge(item(0)) as React.ReactElement)
    expect(graded.container.textContent).toContain('statusCompleted')
    cleanup()
    render(React.createElement(UserExamPage))
    const again = lastProps().renderBadge
    if (!again) throw new Error('页面没有注入 renderBadge')
    const pending = render(again(item(1)) as React.ReactElement)
    expect(pending.container.textContent).toContain('statusDraft')
  })

  it('分数行:有分数才渲染分数,继续考试只在 pending 出现', () => {
    render(React.createElement(UserExamPage))
    const renderMeta = lastProps().renderMeta
    const renderAction = lastProps().renderAction
    if (!renderMeta || !renderAction) throw new Error('页面没有注入 renderMeta/renderAction')
    const withScore = render(renderMeta(item(0)) as React.ReactElement)
    expect(withScore.container.textContent).toContain('score')
    cleanup()
    render(React.createElement(UserExamPage))
    const meta2 = lastProps().renderMeta
    const action2 = lastProps().renderAction
    if (!meta2 || !action2) throw new Error('页面没有注入 renderMeta/renderAction')
    const noScore = render(meta2(item(1)) as React.ReactElement)
    expect(noScore.container.textContent).not.toContain('score')
    cleanup()
    const gradedAction = action2(item(0))
    expect(gradedAction).toBeNull()
    const pendingAction = render(action2(item(1)) as React.ReactElement)
    expect(pendingAction.container.querySelector('a')?.getAttribute('href')).toBe(
      '/exam/ffffeeee11112222',
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
