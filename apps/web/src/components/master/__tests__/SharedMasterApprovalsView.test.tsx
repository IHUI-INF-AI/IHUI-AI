// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Web 原生「待你确认」审批视图契约测试（2026-12-20 重写）。
 *
 * 守的是三件事：① 取数走 /api/agent-registry/approvals；② 批准前必须逐字输入名称；
 * ③ 批准打 /approve（带 typedName）并刷新列表。
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) => {
    if (values && typeof values.name === 'string') return `${key}:${values.name}`
    return key
  },
}))

import { SharedMasterApprovalsView } from '../SharedMasterApprovalsView'

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function jsonResponse(data: unknown) {
  const body = JSON.stringify({ code: 0, message: 'ok', data })
  return {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => body,
    json: async () => JSON.parse(body),
  }
}

describe('SharedMasterApprovalsView（Web 原生）', () => {
  it('取到待确认后按条渲染', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        items: [
          { id: 'a1', status: 'pending', definitionName: '小周', reason: '长期不用' },
          { id: 'a2', status: 'pending', definitionName: '旧助手' },
        ],
      }),
    )
    render(<SharedMasterApprovalsView />)

    await waitFor(() => {
      expect(screen.getAllByText('masterApprovals.deleteTitle:小周')).toHaveLength(1)
    })
    expect(screen.getByText('masterApprovals.deleteTitle:旧助手')).toBeTruthy()
  })

  it('逐字输入名称后批准，带 typedName 打 /approve 并刷新列表', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({ items: [{ id: 'a1', status: 'pending', definitionName: '小周' }] }),
      )
      .mockResolvedValueOnce(jsonResponse({}))
      .mockResolvedValueOnce(jsonResponse({ items: [] }))

    render(<SharedMasterApprovalsView />)
    await waitFor(() => expect(screen.getByText('masterApprovals.deleteTitle:小周')).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: 'masterApprovals.review' }))
    const approveButton = screen.getByRole('button', { name: 'masterApprovals.approve' })
    expect((approveButton as HTMLButtonElement).disabled).toBe(true)

    fireEvent.change(screen.getByPlaceholderText('小周'), { target: { value: '小周' } })
    expect((approveButton as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(approveButton)

    await waitFor(() => {
      const calls = fetchMock.mock.calls as Array<[string, RequestInit?]>
      expect(calls.some(([url]) => String(url).endsWith('/a1/approve'))).toBe(true)
      expect(
        calls.some(
          ([url, init]) =>
            String(url).endsWith('/a1/approve') &&
            String(init?.body).includes('"typedName":"小周"'),
        ),
      ).toBe(true)
    })
    await waitFor(() =>
      expect(screen.queryByText('masterApprovals.deleteTitle:小周')).toBeNull(),
    )
  })
})