// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 作品库页契约测试 — 不联网、不启动 CLI。
 * 锁三件事:已授权时渲染作品与互动数;官方文本按需拉取并可带入新建;未授权时给扫码入口。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'

import WorkspacePage from '../page'

const { apiMock } = vi.hoisted(() => ({ apiMock: vi.fn() }))

vi.mock('next-intl', () => {
  const translate = (key: string) => key
  return { useTranslations: () => translate }
})

vi.mock('next/link', () => ({
  default: ({ href, children }: React.PropsWithChildren<{ href: string }>) => (
    <a href={href}>{children}</a>
  ),
}))

vi.mock('lucide-react', () => {
  const Icon = () => <span data-testid="icon" />
  return {
    Loader2: Icon,
    QrCode: Icon,
    RefreshCw: Icon,
    ShieldCheck: Icon,
    ShieldAlert: Icon,
    FileText: Icon,
    Copy: Icon,
    ExternalLink: Icon,
    BookMarked: Icon,
    Download: Icon,
    LogOut: Icon,
    Inbox: Icon,
  }
})

vi.mock('@/lib/api', () => ({
  apiOrThrow: apiMock,
  fetchRaw: vi.fn(),
}))

const { toastMock } = vi.hoisted(() => ({
  toastMock: {
    success: () => undefined,
    error: () => undefined,
    warning: () => undefined,
    info: () => undefined,
  },
}))

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => toastMock,
}))

vi.mock('@/components/common', () => ({
  BackButton: () => <div data-testid="back" />,
  Empty: ({
    title,
    description,
    action,
  }: {
    title?: string
    description?: string
    action?: React.ReactNode
  }) => (
    <div>
      <span>{title}</span>
      <span>{description}</span>
      {action}
    </div>
  ),
}))

vi.mock('@/components/feedback/ConfirmDialog', () => ({
  ConfirmDialog: ({ open, onConfirm }: { open: boolean; onConfirm: () => void }) =>
    open ? (
      <button type="button" onClick={onConfirm}>
        confirm-logout
      </button>
    ) : null,
}))

const VIDEO = {
  itemId: '7712679091123621146',
  title: '智汇AI社区抖音发布链路复核',
  desc: '第一行\n第二行 #智汇AI #发布复核',
  createTimeMs: 1764699577000,
  coverUrl: null,
  digg: 12,
  comment: 3,
  share: 1,
  collect: 4,
  author: '智汇AI社区',
  shareUrl: 'https://www.douyin.com/video/1',
}

function mockStatus(loggedIn: boolean, expiresAt?: string | null): void {
  const expiry =
    expiresAt === undefined ? (loggedIn ? '2026-12-05T09:05:47+08:00' : null) : expiresAt
  apiMock.mockImplementation((url: string) => {
    if (url === '/api/douyin-workspace/status') {
      return Promise.resolve({
        loggedIn,
        credentialStatus: loggedIn ? 'valid' : 'missing',
        expiresAt: expiry,
        openId: loggedIn ? 'open-id' : null,
        missingScopes: [],
        hint: '',
      })
    }
    if (url.startsWith('/api/douyin-workspace/videos')) {
      return Promise.resolve({ items: [VIDEO], nextCursor: 123, hasMore: false })
    }
    if (url.startsWith('/api/douyin-workspace/transcript')) {
      return Promise.resolve({ itemId: VIDEO.itemId, text: '官方逐字稿正文', empty: false })
    }
    if (url === '/api/knowledge/ingest') {
      return Promise.resolve({ chunkCount: 1 })
    }
    if (url === '/api/douyin-workspace/logout') {
      return Promise.resolve({ loggedOut: true })
    }
    return Promise.reject(new Error(`unexpected ${url}`))
  })
}

describe('作品库页', () => {
  beforeEach(() => {
    apiMock.mockReset()
  })
  afterEach(() => {
    cleanup()
  })

  it('已授权时渲染作品标题与互动数', async () => {
    mockStatus(true)
    render(<WorkspacePage />)
    expect(await screen.findByText(VIDEO.title)).toBeTruthy()
    expect(screen.getByText('智汇AI社区抖音发布链路复核')).toBeTruthy()
    expect(screen.getByText(/statDigg/)).toBeTruthy()
    expect(screen.getByText('isolatedHint')).toBeTruthy()
    const exportButton = screen.getByText('exportCsv').closest('button')
    expect(exportButton).toBeTruthy()
    expect(exportButton?.disabled).toBe(false)
  })

  it('授权将在 30 分钟内到期时给出提醒', async () => {
    mockStatus(true, new Date(Date.now() + 10 * 60 * 1000).toISOString())
    render(<WorkspacePage />)
    await screen.findByText(VIDEO.title)
    expect(await screen.findByText('expiresSoon')).toBeTruthy()
  })

  it('点官方文本按需拉取,并能带入新建任务', async () => {
    mockStatus(true)
    render(<WorkspacePage />)
    await screen.findByText(VIDEO.title)

    fireEvent.click(screen.getByText('transcriptTitle'))
    expect(await screen.findByText('官方逐字稿正文')).toBeTruthy()

    const link = screen.getByText('useAsDraft').closest('a')
    expect(link).toBeTruthy()
    expect(link?.getAttribute('href')).toContain(
      '/publish/new?prefillTitle=%E6%99%BA%E6%B1%87AI%E7%A4%BE%E5%8C%BA%E6%8A%96%E9%9F%B3%E5%8F%91%E5%B8%83%E9%93%BE%E8%B7%AF%E5%A4%8D%E6%A0%B8',
    )
    expect(link?.getAttribute('href')).toContain(
      'prefillText=%E5%AE%98%E6%96%B9%E9%80%90%E5%AD%97%E7%A8%BF%E6%AD%A3%E6%96%87',
    )
    expect(link?.getAttribute('href')).toContain(
      'prefillTags=%E6%99%BA%E6%B1%87AI%2C%E5%8F%91%E5%B8%83%E5%A4%8D%E6%A0%B8',
    )

    fireEvent.click(screen.getByText('saveToKnowledge'))
    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith(
        '/api/knowledge/ingest',
        expect.objectContaining({ method: 'POST' }),
      ),
    )
    expect(await screen.findByText('savedToKnowledge')).toBeTruthy()
  })

  it('未授权时显示扫码入口与提示', async () => {
    mockStatus(false)
    render(<WorkspacePage />)
    await waitFor(() => expect(screen.getAllByText('login').length).toBeGreaterThan(0))
    expect(screen.getAllByText('statusLoggedOut').length).toBeGreaterThan(0)
    expect(screen.getAllByText('expiresHint').length).toBeGreaterThan(0)
  })

  it('退出登录需确认，成功后清空登录态与作品', async () => {
    mockStatus(true)
    render(<WorkspacePage />)
    await screen.findByText(VIDEO.title)

    fireEvent.click(screen.getByText('logout'))
    fireEvent.click(screen.getByText('confirm-logout'))

    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith(
        '/api/douyin-workspace/logout',
        expect.objectContaining({ method: 'POST' }),
      ),
    )
    expect(await screen.findAllByText('statusLoggedOut')).toBeTruthy()
    expect(screen.queryByText(VIDEO.title)).toBeNull()
  })

  it('导出全部时翻完剩余分页再生成 CSV', async () => {
    const status = {
      loggedIn: true,
      credentialStatus: 'valid',
      expiresAt: '2026-12-05T09:05:47+08:00',
      openId: 'open-id',
      missingScopes: [],
      hint: '',
    }
    apiMock.mockImplementation((url: string) => {
      if (url === '/api/douyin-workspace/status') return Promise.resolve(status)
      if (url.startsWith('/api/douyin-workspace/videos')) {
        if (url.includes('cursor=2')) {
          return Promise.resolve({
            items: [{ ...VIDEO, itemId: '2', title: '第二条作品' }],
            nextCursor: null,
            hasMore: false,
          })
        }
        return Promise.resolve({ items: [VIDEO], nextCursor: 2, hasMore: true })
      }
      return Promise.reject(new Error(`unexpected ${url}`))
    })
    const createObjectURL = vi.fn(() => 'blob:csv')
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURL })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    render(<WorkspacePage />)
    await screen.findByText(VIDEO.title)
    fireEvent.click(screen.getByText('exportCsv'))

    await waitFor(() => expect(createObjectURL).toHaveBeenCalledTimes(1))
    expect(apiMock.mock.calls.some((call) => String(call[0]).includes('cursor=2'))).toBe(true)
    expect(click).toHaveBeenCalled()
    click.mockRestore()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
