// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 产物库页 · Web 原生页首屏取数测试。
 *
 * 钉两件事：首屏按统一分页大小 pageSize=50 请求 `/api/artifacts`；按总数判断是否
 * 还有更多数据并显示「加载更多」入口。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, screen } from '@testing-library/react'

import ArtifactsPage from '../page'

const mocks = vi.hoisted(() => ({
  apiCalls: [] as string[],
}))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}))
vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: true, ready: true }) }))

vi.mock('@ihui/api-client', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>()
  return {
    ...actual,
    fetchApi: (url: string) => {
      mocks.apiCalls.push(url)
      return Promise.resolve({
        success: true,
        data: {
          list: [
            {
              id: 'x1',
              kind: 'html_report',
              name: '报告',
              version: 1,
              created_at: '2026-12-01T00:00:00Z',
              session_id: 's1',
              payload_ref: 'p1',
            },
          ],
          total: 25,
          page: 1,
          pageSize: 50,
        },
      })
    },
    fetchAiServiceJson: () =>
      Promise.resolve({
        success: true,
        data: { token: 'tk', url: 'https://signed/x1', expires_in: 600 },
      }),
  }
})

afterEach(cleanup)

beforeEach(() => {
  mocks.apiCalls.length = 0
})

describe('产物库页（Web 原生）', () => {
  it('首屏按 page=1&pageSize=50 取数，并按总数展示加载更多入口', async () => {
    render(React.createElement(ArtifactsPage))
    await waitFor(() => expect(screen.getByText('报告')).toBeTruthy())
    expect(mocks.apiCalls[0]).toBe('/api/artifacts?page=1&pageSize=50')
    expect(screen.getByTestId('artifacts-load-more')).toBeTruthy()
  })
})
