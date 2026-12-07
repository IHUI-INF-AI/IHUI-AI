// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 产物库页 × 共享屏装配钉桩(2026-12-07)。
 *
 * 钉四件事:
 *  ① 渲染体交给 `@ihui/rn-app/pilot` 的 ArtifactsScreen；
 *  ② 首屏走 /api/artifacts?page=1&pageSize=20 并把 total 透给屏；
 *  ③ 下载按 video_ref 矩阵禁用，其余走 /api/artifacts/:id/download；
 *  ④ 预览先换签名 token 再开新窗，会话跳 /chat?conversationId=。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import React from 'react'
import { render, act, cleanup, waitFor } from '@testing-library/react'

import ArtifactsPage from '../page'

interface CapturedProps {
  t: (key: string) => string
  items: { id: string; kind: string; name: string; session_id: string; payload_ref: string }[]
  page: number
  totalPages: number
  total: number
  loading: boolean
  loadingMore: boolean
  error?: string | null
  previewError?: string | null
  onPageChange?: (p: number) => void
  onRefresh?: () => void
  onDownload?: (item: CapturedProps['items'][number]) => void
  downloadingId?: string | null
  onPreview?: (item: CapturedProps['items'][number]) => void
  onViewSession?: (item: CapturedProps['items'][number]) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
  apiCalls: [] as string[],
  opens: [] as string[],
  pushes: [] as string[],
  tokenCalls: [] as string[],
}))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: (p: string) => mocks.pushes.push(p), back: () => {} }),
}))
vi.mock('@/hooks/use-theme', () => ({ useTheme: () => ({ resolvedTheme: 'light' }) }))
vi.mock('@/hooks/use-auth-gate', () => ({ useAuthGate: () => ({ allow: true, ready: true }) }))

vi.mock('@ihui/api-client', () => ({
  fetchApi: (url: string) => {
    mocks.apiCalls.push(url)
    return Promise.resolve({
      success: true,
      data: {
        list: [
          { id: 'x1', kind: 'html_report', name: '报告', version: 1, created_at: '2026-12-01T00:00:00Z', session_id: 's1', payload_ref: 'p1' },
          { id: 'x2', kind: 'video_ref', name: '视频', version: 1, created_at: '2026-12-01T00:00:00Z', session_id: 's1', payload_ref: 'p2' },
        ],
        total: 25,
      },
    })
  },
  fetchAiServiceJson: (url: string, opts: { params?: { file?: string } }) => {
    mocks.tokenCalls.push(`${url}|${opts.params?.file ?? ''}`)
    return Promise.resolve({ success: true, data: { token: 'tk', url: 'https://signed/x1', expires_in: 600 } })
  },
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  ArtifactsScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'artifacts-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 ArtifactsScreen —— 共享屏被绕开了')
  return mocks.captured
}

beforeEach(() => {
  mocks.captured = null
  mocks.apiCalls.length = 0
  mocks.opens.length = 0
  mocks.pushes.length = 0
  mocks.tokenCalls.length = 0
  vi.stubGlobal('open', (url: string) => {
    mocks.opens.push(url)
    return null
  })
  cleanup()
})

describe('产物库页 × ArtifactsScreen 装配', () => {
  it('首屏走 /api/artifacts 并把 total / totalPages 透给屏', async () => {
    render(React.createElement(ArtifactsPage))
    await waitFor(() => {
      expect(lastProps().items).toHaveLength(2)
    })
    expect(mocks.apiCalls[0]).toBe('/api/artifacts?page=1&pageSize=20')
    expect(lastProps().total).toBe(25)
    expect(lastProps().totalPages).toBe(2)
    expect(lastProps().page).toBe(1)
    expect(lastProps().colorScheme).toBe('light')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
