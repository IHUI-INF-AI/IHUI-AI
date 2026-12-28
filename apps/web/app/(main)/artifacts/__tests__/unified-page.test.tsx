// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment happy-dom
/**
 * 产物中心统一页测试（2026-12-27 P6/P11）。
 *
 * 覆盖：G3 + Magpie 同页展示、来源筛选触发统一查询、Magpie 改名对话框调用用户态接口、
 * 清理存储二次确认携带 confirm:true 与 what 选择。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
const api = vi.hoisted(() => ({ fetchApi: vi.fn(), fetchAiServiceJson: vi.fn() }))
vi.mock('@ihui/api-client', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  ...api,
}))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ ready: true, allow: true }) }))
vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))

import ArtifactsPage from '../page'

const G3 = {
  id: 'g3-1',
  kind: 'html_report',
  name: '经营周报',
  version: 2,
  created_at: new Date(Date.now() - 60_000).toISOString(),
  session_id: 'conv-1',
  payload_ref: 'tmp/artifacts/g3-1/v2.html',
}
const MAGPIE = {
  id: 'mg-1',
  source: 'magpie',
  kind: 'web',
  title: '项目看板',
  name: '项目看板',
  description: '销售漏斗看板',
  version: 4,
  created_at: new Date(Date.now() - 120_000).toISOString(),
  updated_at: new Date(Date.now() - 30_000).toISOString(),
  status: 'active',
  pinned: false,
  archived: false,
  folder: '研究',
  size_bytes: 0,
  storage_bytes: 2048,
  version_count: 4,
  open_url: '/a/mg-1/',
  shared_url: 'https://share.example/s/abc',
  shared_version: 4,
  actions: [
    'open',
    'rename',
    'move_folder',
    'pin',
    'archive',
    'duplicate',
    'clear_storage',
    'share',
    'copy_share_link',
    'unshare',
  ],
}

function ok<T>(data: T) {
  return { success: true as const, data, status: 200 }
}

beforeEach(() => {
  vi.clearAllMocks()
  api.fetchApi.mockImplementation((url: string) => {
    if (url.includes('/api/artifacts/magpie/meta')) return Promise.resolve(ok({ item: {} }))
    if (url.includes('/api/artifacts/magpie/clear')) {
      return Promise.resolve(ok({ cleared: 1, stats: {} }))
    }
    return Promise.resolve(
      ok({
        list: [G3, MAGPIE],
        total: 2,
        counts: { all: 2, g3: 1, magpie: 1 },
        folders: ['研究'],
      }),
    )
  })
  if (typeof window !== 'undefined') window.history.replaceState(null, '', '/artifacts')
})

afterEach(() => cleanup())

describe('产物中心统一页（Web 原生）', () => {
  it('同页展示 G3 与 Magpie 行，并渲染 Magpie 用户动作', async () => {
    render(<ArtifactsPage />)
    const g3Row = await screen.findByTestId('artifact-row-g3-1')
    const mgRow = await screen.findByTestId('artifact-row-mg-1')
    expect(g3Row.textContent).toContain('经营周报')
    expect(mgRow.textContent).toContain('项目看板')
    expect(mgRow.textContent).toContain('研究')
    expect(screen.getByTestId('download-artifact-g3-1').getAttribute('href')).toBe(
      '/api/artifacts/g3-1/download',
    )
    expect(screen.getByTestId('magpie-open-mg-1').getAttribute('href')).toBe('/a/mg-1/')
    expect(screen.getByTestId('magpie-action-rename-mg-1')).toBeTruthy()
    expect(screen.getByTestId('magpie-copy-share-mg-1')).toBeTruthy()
    expect(screen.getByTestId('artifacts-source-magpie').textContent).toContain('1')
  })

  it('切换来源筛选后以 source=magpie 重新请求统一列表', async () => {
    render(<ArtifactsPage />)
    await screen.findByTestId('artifact-row-mg-1')
    fireEvent.click(screen.getByTestId('artifacts-source-magpie'))
    await waitFor(() => {
      const urls = api.fetchApi.mock.calls.map((c) => String(c[0]))
      expect(urls.some((u) => u.includes('source=magpie') && u.includes('page=1'))).toBe(true)
    })
  })

  it('改名对话框提交用户态 meta 接口', async () => {
    render(<ArtifactsPage />)
    fireEvent.click(await screen.findByTestId('magpie-action-rename-mg-1'))
    const input = await screen.findByTestId('artifacts-dialog-title')
    fireEvent.change(input, { target: { value: '新标题' } })
    fireEvent.click(screen.getByTestId('artifacts-dialog-confirm'))
    await waitFor(() => {
      const call = api.fetchApi.mock.calls.find((c) =>
        String(c[0]).includes('/api/artifacts/magpie/meta'),
      )
      expect(call).toBeTruthy()
      expect(JSON.parse(String((call![1] as RequestInit).body))).toEqual({
        id: 'mg-1',
        title: '新标题',
      })
    })
  })

  it('清理存储必须先确认，并携带 confirm:true 与所选清理项', async () => {
    render(<ArtifactsPage />)
    fireEvent.click(await screen.findByTestId('magpie-action-clear_storage-mg-1'))
    const dialog = await screen.findByTestId('artifacts-dialog')
    expect(dialog.textContent).toContain('不可恢复')
    const radios = screen.getAllByRole('radio')
    expect(radios.length).toBe(2)
    fireEvent.click(radios[1]!)
    fireEvent.click(screen.getByTestId('artifacts-dialog-confirm'))
    await waitFor(() => {
      const call = api.fetchApi.mock.calls.find((c) =>
        String(c[0]).includes('/api/artifacts/magpie/clear'),
      )
      expect(call).toBeTruthy()
      expect(JSON.parse(String((call![1] as RequestInit).body))).toEqual({
        id: 'mg-1',
        what: 'assets',
        confirm: true,
      })
    })
  })
})
