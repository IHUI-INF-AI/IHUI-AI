// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, vi } from 'vitest'
import React from 'react'
import { render, screen } from '@testing-library/react'

import ResourceDetailPage from '../PageClient'

const RESOURCE = {
  resource: {
    id: 'r1',
    title: '主资源',
    intro: null,
    coverImage: null,
    fileType: 'pdf',
    fileSize: 1024,
    categoryName: '资料',
    viewCount: 3,
    downloadCount: 2,
    createdAt: null,
  },
  related: [
    {
      id: 'r2',
      title: '带封面推荐',
      coverImage: 'https://cdn.example.com/r2.jpg',
      fileType: 'pdf',
      viewCount: 1,
      downloadCount: 1,
    },
    {
      id: 'r3',
      title: '无封面推荐',
      coverImage: null,
      fileType: 'pdf',
      viewCount: 0,
      downloadCount: 0,
    },
  ],
}

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({ useParams: () => ({ id: 'r1' }) }))
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))
vi.mock('next/image', () => ({
  default: ({ src, alt, fill: _fill, ...rest }: { src: string; alt: string; fill?: boolean }) => (
    <img src={src} alt={alt} {...rest} />
  ),
}))
vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: RESOURCE, isLoading: false, error: null, refetch: vi.fn() }),
}))
vi.mock('@/lib/api', () => ({ apiOrThrow: vi.fn() }))
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ isAuthenticated: true }) }))
vi.mock('@/components/common/SafeHtml', () => ({
  SafeHtml: ({ html }: { html: string }) => <div>{html}</div>,
}))
vi.mock('@/components/media/ImageViewer', () => ({ ImageViewer: () => null }))
vi.mock('@/components/media/CodeViewer', () => ({ CodeViewer: () => null }))

describe('资源详情页', () => {
  it('相关推荐展示真实封面图，无封面时回退图标占位', () => {
    render(<ResourceDetailPage />)
    expect(screen.getByAltText('带封面推荐').getAttribute('src')).toBe(
      'https://cdn.example.com/r2.jpg',
    )
    expect(screen.queryByAltText('无封面推荐')).toBeNull()
    expect(screen.getByText('无封面推荐')).toBeTruthy()
  })

  it('已登录时下载按钮走站内下载接口', () => {
    render(<ResourceDetailPage />)
    const hrefs = screen.getAllByRole('link').map((a) => a.getAttribute('href'))
    expect(hrefs).toContain('/api/resources/r1/download')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
