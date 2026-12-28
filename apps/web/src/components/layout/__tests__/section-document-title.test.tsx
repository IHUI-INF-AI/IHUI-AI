import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'
import { SectionDocumentTitle } from '../SectionDocumentTitle'
import { LEARN_SECTION_TITLE_RULES, STUDENT_SECTION_TITLE_RULES } from '@/lib/section-title-rules'

const pathMock = vi.hoisted(() => ({ current: '/learn/me/notes' }))

vi.mock('next/navigation', () => ({
  usePathname: () => pathMock.current,
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) =>
    ({
      'nav.studyNotes': '学习笔记',
      'nav.studentCenter': '学员中心',
      'nav.learnDailyReview': '今日复习',
    })[key] ?? key,
}))

beforeEach(() => {
  document.title = '工作区 — AI 对话 / Agent / RAG / 内容创作'
  pathMock.current = '/learn/me/notes'
})

describe('SectionDocumentTitle', () => {
  it('沿用工作区标题时按当前子页接管', () => {
    render(<SectionDocumentTitle rules={STUDENT_SECTION_TITLE_RULES} />)
    expect(document.title).toBe('学习笔记 | IHUI AI')
  })

  it('带语言前缀的路径同样命中并随路由刷新', () => {
    pathMock.current = '/en/learn/review'
    const { rerender } = render(<SectionDocumentTitle rules={LEARN_SECTION_TITLE_RULES} />)
    expect(document.title).toBe('今日复习 | IHUI AI')
    pathMock.current = '/learn/me'
    rerender(<SectionDocumentTitle rules={STUDENT_SECTION_TITLE_RULES} />)
    expect(document.title).toBe('学员中心 | IHUI AI')
  })

  it('页面自带标题时不覆盖', () => {
    document.title = '页面自带标题 | IHUI AI'
    render(<SectionDocumentTitle rules={STUDENT_SECTION_TITLE_RULES} />)
    expect(document.title).toBe('页面自带标题 | IHUI AI')
  })
})
