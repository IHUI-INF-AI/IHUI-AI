// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment happy-dom
/**
 * 产物中心页（共享屏 Web 承载）回归：列表/空态/预览/错误/分页。
 * 共享屏的 DOM 契约用 testID 固定，动作走 Web 薄壳的 open/router 回调。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'

const tFor = vi.hoisted(() => ({ t: (key: string) => key }))

vi.mock('next-intl', () => ({ useTranslations: () => tFor.t }))

const router = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  refresh: vi.fn(),
}))
vi.mock('next/navigation', () => ({ useRouter: () => router }))

const api = vi.hoisted(() => ({ fetchApi: vi.fn(), fetchAiServiceJson: vi.fn() }))
vi.mock('@ihui/api-client', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  ...api,
}))

vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ ready: true, allow: true }) }))
vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))

import ArtifactsPage from '../page'

const ART_HTML = {
  id: 'art-html-1',
  kind: 'html_report' as const,
  name: '市场分析报告',
  version: 2,
  created_at: new Date(Date.now() - 120_000).toISOString(),
  session_id: 'conv-9',
  payload_ref: 'tmp/artifacts/art-html-1/v2.html',
}
const ART_SHEET = {
  id: 'art-sheet-1',
  kind: 'sheet' as const,
  name: '销售数据表',
  version: 1,
  created_at: new Date(Date.now() - 3_600_000 * 5).toISOString(),
  session_id: 'conv-8',
  payload_ref: 'tmp/artifacts/art-sheet-1/v1.csv',
}
const ART_VIDEO = {
  id: 'art-video-1',
  kind: 'video_ref' as const,
  name: '宣传视频',
  version: 3,
  created_at: new Date(Date.now() - 86_400_000 * 2).toISOString(),
  session_id: 'conv-7',
  payload_ref: 'tmp/artifacts/art-video-1/v3.json',
}

function ok<T>(data: T) {
  return { success: true as const, data, status: 200 }
}

let openSpy: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  vi.clearAllMocks()
  api.fetchApi.mockResolvedValue(ok({ list: [ART_HTML, ART_SHEET, ART_VIDEO], total: 3 }))
  api.fetchAiServiceJson.mockResolvedValue(
    ok({ token: 'tok-abc', url: '/api/artifacts/f/tok-abc', expires_in: 1800 }),
  )
  openSpy = vi.spyOn(window, 'open').mockImplementation(() => null)
})

afterEach(() => {
  openSpy.mockRestore()
  cleanup()
})

describe('产物中心页（共享屏承载）', () => {
  it('列表渲染 + 下载/会话动作', async () => {
    render(<ArtifactsPage />)
    await waitFor(() =>
      expect(api.fetchApi).toHaveBeenCalledWith('/api/artifacts?page=1&pageSize=20'),
    )

    const rowHtml = await screen.findByTestId('artifact-row-art-html-1')
    expect(rowHtml.textContent).toContain('市场分析报告')
    expect(rowHtml.textContent).toContain('artifacts.kindHtmlReport')
    expect(rowHtml.textContent).toContain('v2')
    expect(rowHtml.textContent).toContain('artifacts.minutesAgo')

    fireEvent.click(screen.getByTestId('download-artifact-art-html-1'))
    expect(openSpy).toHaveBeenCalledWith('/api/artifacts/art-html-1/download', '_blank', 'noopener')

    fireEvent.click(screen.getByTestId('session-link-art-html-1'))
    expect(router.push).toHaveBeenCalledWith('/chat?conversationId=conv-9')

    expect(screen.getByTestId('artifact-row-art-sheet-1').textContent).toContain('artifacts.kindSheet')
    expect(screen.getByTestId('artifact-row-art-video-1').textContent).toContain('artifacts.daysAgo')
  })

  it('空态：零产物显示 empty 文案', async () => {
    api.fetchApi.mockResolvedValue(ok({ list: [], total: 0 }))
    render(<ArtifactsPage />)
    expect(await screen.findByText('artifacts.empty')).toBeTruthy()
    expect(screen.queryByTestId('artifact-row-art-html-1')).toBeNull()
  })

  it('html 预览换签名 URL；非 html 无预览；video 下载禁用', async () => {
    render(<ArtifactsPage />)
    fireEvent.click(await screen.findByTestId('preview-artifact-art-html-1'))

    await waitFor(() =>
      expect(api.fetchAiServiceJson).toHaveBeenCalledWith('/api/artifacts/token', {
        params: { file: 'tmp/artifacts/art-html-1/v2.html' },
      }),
    )
    await waitFor(() =>
      expect(openSpy).toHaveBeenCalledWith('/api/artifacts/f/tok-abc', '_blank', 'noopener'),
    )

    expect(screen.queryByTestId('preview-artifact-art-sheet-1')).toBeNull()
    expect(screen.queryByTestId('preview-artifact-art-video-1')).toBeNull()
    expect(
      screen.getByTestId('download-artifact-art-video-1').getAttribute('aria-disabled'),
    ).toBe('true')
  })

  it('预览失败：token 非 success 显示 previewFailed', async () => {
    api.fetchAiServiceJson.mockResolvedValue({ success: false, error: 'forbidden', status: 403 })
    render(<ArtifactsPage />)
    fireEvent.click(await screen.findByTestId('preview-artifact-art-html-1'))
    expect(await screen.findByText('artifacts.previewFailed')).toBeTruthy()
    expect(openSpy).not.toHaveBeenCalled()
  })

  it('列表加载失败：显示 loadFailed 且不出行', async () => {
    api.fetchApi.mockResolvedValue({ success: false, error: '', status: 500 })
    render(<ArtifactsPage />)
    expect(await screen.findByText('artifacts.loadFailed')).toBeTruthy()
    expect(screen.queryByTestId('artifact-row-art-html-1')).toBeNull()
  })

  it('翻页：page=2 追加行，到末页 next 禁用', async () => {
    const many = Array.from({ length: 50 }, (_, i) => ({ ...ART_HTML, id: `art-${i}` }))
    api.fetchApi.mockImplementation((url: string) =>
      Promise.resolve(
        url.includes('page=2')
          ? ok({ list: [ART_SHEET], total: 21 })
          : ok({ list: many, total: 21 }),
      ),
    )
    render(<ArtifactsPage />)
    await screen.findByTestId('artifact-row-art-0')
    expect(screen.queryByTestId('artifact-row-art-sheet-1')).toBeNull()

    fireEvent.click(screen.getByLabelText('studentPage.next'))
    await waitFor(() =>
      expect(api.fetchApi).toHaveBeenCalledWith('/api/artifacts?page=2&pageSize=20'),
    )
    await screen.findByTestId('artifact-row-art-sheet-1')
    expect(screen.getByLabelText('studentPage.next').getAttribute('aria-disabled')).toBe('true')
  })
})
