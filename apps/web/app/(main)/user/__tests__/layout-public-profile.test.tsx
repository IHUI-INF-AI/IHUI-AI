// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import React from 'react'

const mockPathname = vi.hoisted(() => ({ value: '/user/profile' }))
vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname.value,
}))
vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => (ns ? `${ns}.${key}` : key),
}))
vi.mock('@/components/layout', () => ({
  CategoryShell: ({ children, title }: { children: React.ReactNode; title: string }) => (
    <div data-testid="category-shell" data-title={title}>
      {children}
    </div>
  ),
}))

import UserLayout from '../layout'

describe('UserLayout 公开用户主页与个人中心分治', () => {
  beforeEach(() => {
    document.title = '工作区 — AI 对话 / Agent / RAG / 内容创作'
  })
  afterEach(() => {
    cleanup()
  })

  it('/user/<id> 公开用户主页不挂个人中心头卡与私人侧栏', () => {
    mockPathname.value = '/user/u_abc123'
    const { queryByTestId, getByTestId } = render(
      <UserLayout>
        <div data-testid="public-profile">公开主页</div>
      </UserLayout>,
    )
    expect(queryByTestId('category-shell')).toBeNull()
    expect(getByTestId('public-profile').textContent).toBe('公开主页')
    expect(document.title).toBe('用户主页 · IHUI AI')
  })

  it('/user/profile 仍由个人中心分类壳承载并显示对应浏览器标题', () => {
    mockPathname.value = '/user/profile'
    const { getByTestId } = render(
      <UserLayout>
        <div>资料正文</div>
      </UserLayout>,
    )
    expect(getByTestId('category-shell').getAttribute('data-title')).toBe('user.title')
    expect(document.title).toBe('个人资料 · 个人中心 | IHUI AI')
  })

  it('/user/qr-code 仍归个人中心，浏览器标题为「我的二维码」而非通用兜底', () => {
    mockPathname.value = '/user/qr-code'
    const { getByTestId } = render(
      <UserLayout>
        <div>二维码正文</div>
      </UserLayout>,
    )
    expect(getByTestId('category-shell')).not.toBeNull()
    expect(document.title).toBe('我的二维码 · 个人中心 | IHUI AI')
  })
})