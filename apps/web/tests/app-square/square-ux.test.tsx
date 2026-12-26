// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as fs from 'node:fs'
import * as path from 'node:path'
import type { ReactNode } from 'react'

const paramsMock = vi.hoisted(() => ({ value: {} as Record<string, string> }))
const getSquareAuthorMock = vi.hoisted(() => vi.fn())
const toggleFavoriteMock = vi.hoisted(() => vi.fn())
const toastErrorMock = vi.hoisted(() => vi.fn())

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: { href: string; children?: ReactNode } & Record<string, unknown>) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

vi.mock('next/navigation', () => ({
  useParams: () => paramsMock.value,
}))

vi.mock('@/components/feedback', () => ({
  Tooltip: ({ children }: { children?: ReactNode }) => <>{children}</>,
}))

vi.mock('@/components/data/Avatar', () => ({
  Avatar: () => <span data-testid="avatar" />,
}))

vi.mock('@/components/common/Toaster', () => ({
  toast: { error: toastErrorMock, success: vi.fn() },
}))

vi.mock('@ihui/ui-react', () => ({
  Button: ({ children, ...rest }: { children?: ReactNode } & Record<string, unknown>) => (
    <button type="button" {...rest}>
      {children}
    </button>
  ),
}))

vi.mock('@/gen-app/client', () => ({
  getSquareAuthor: getSquareAuthorMock,
  toggleFavorite: toggleFavoriteMock,
}))

import { SquareAppCard } from '@/gen-app/square-app-card'
import { AppSquareAuthorPage } from '@/gen-app/square-author'
import type { GenAppSquareItem } from '@/gen-app/types'

const baseItem: GenAppSquareItem = {
  id: 'app-1',
  name: '示例应用',
  slug: 'demo',
  shortCode: 'demo',
  shortDescription: '一句话简介',
  category: '工具',
  tags: ['办公'],
  viewsCount: 10,
  favoritesCount: 2,
  submissionsCount: 3,
  rankScore: 1,
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  paramsMock.value = {}
})

describe('应用广场统一卡片', () => {
  it('缺少 ownerId 时显示作者名而不是生成空作者断链', () => {
    const onFavorite = vi.fn()
    const { container } = render(
      <SquareAppCard item={{ ...baseItem, ownerName: '作者甲' }} onFavorite={onFavorite} />,
    )

    expect(screen.getByText('作者甲')).toBeTruthy()
    expect(container.querySelector('a[href^="/app-square/authors"]')).toBeNull()
    expect(container.querySelector('a[href="/app-square/authors/"]')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '收藏' }))
    expect(onFavorite).toHaveBeenCalledTimes(1)
  })

  it('有 ownerId 时生成正确作者链接并支持举报回调', () => {
    const onReport = vi.fn()
    const { container } = render(
      <SquareAppCard
        item={{ ...baseItem, ownerId: 'user-1', ownerName: '作者乙' }}
        onFavorite={vi.fn()}
        onReport={onReport}
      />,
    )

    const link = container.querySelector('a[href="/app-square/authors/user-1"]')
    expect(link).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '举报应用' }))
    expect(onReport).toHaveBeenCalledTimes(1)
  })

  it('封面地址失效时回落到占位图而不是裂图', () => {
    const { container } = render(
      <SquareAppCard
        item={{ ...baseItem, cover: 'https://example.invalid/broken.png' }}
        onFavorite={vi.fn()}
      />,
    )

    const image = container.querySelector('img')
    expect(image).toBeTruthy()
    fireEvent.error(image as HTMLImageElement)
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByTestId('square-card-cover-fallback')).toBeTruthy()
  })
})

describe('应用广场作者主页', () => {
  it('缺少 userId 时立即给出错误提示，不永久转圈', async () => {
    render(<AppSquareAuthorPage />)

    expect(await screen.findByText(/作者信息缺失/)).toBeTruthy()
    expect(getSquareAuthorMock).not.toHaveBeenCalled()
  })

  it('作者没有公开应用时显示空态与返回广场入口', async () => {
    paramsMock.value = { userId: 'user-1' }
    getSquareAuthorMock.mockResolvedValue({
      user: { id: 'user-1', name: '作者甲', avatar: null },
      items: [],
      total: 0,
    })

    render(<AppSquareAuthorPage />)

    expect(await screen.findByText('这个作者还没有公开应用。')).toBeTruthy()
    expect(screen.getByText('去应用广场看看其他应用')).toBeTruthy()
  })

  it('作者页收藏失败时给出可见提示而不是静默吞错', async () => {
    paramsMock.value = { userId: 'user-1' }
    getSquareAuthorMock.mockResolvedValue({
      user: { id: 'user-1', name: '作者甲', avatar: null },
      items: [baseItem],
      total: 1,
    })
    toggleFavoriteMock.mockRejectedValue(new Error('网络异常'))

    render(<AppSquareAuthorPage />)

    fireEvent.click(await screen.findByRole('button', { name: '收藏' }))
    await waitFor(() => expect(toastErrorMock).toHaveBeenCalled())
  })
})

describe('应用广场结构守卫', () => {
  const root = path.resolve(__dirname, '../..')

  it('列表支持加载更多且不再生成可选作者值的空路径', () => {
    const page = fs.readFileSync(
      path.join(root, 'app/(main)/app-square/page.tsx'),
      'utf8',
    )
    const card = fs.readFileSync(path.join(root, 'src/gen-app/square-app-card.tsx'), 'utf8')
    const author = fs.readFileSync(path.join(root, 'src/gen-app/square-author.tsx'), 'utf8')

    expect(page).toContain('page: targetPage')
    expect(page).toContain('page + 1')
    expect(page).toContain('加载更多')
    expect(card).not.toContain("ownerId ?? ''")
    expect(author).not.toContain('if (!userId) return')
    expect(author).toContain('这个作者还没有公开应用')
  })
})