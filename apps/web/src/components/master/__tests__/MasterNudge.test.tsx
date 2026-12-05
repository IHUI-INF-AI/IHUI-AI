// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

function jsonResponse(data: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: async () => ({ code: 0, message: 'ok', data }),
  } as Response
}

/** hook 的计数是模块级单例，每个用例重新载入模块，避免上个用例的 total 漏进来。 */
async function importNudge() {
  const mod = await import('../MasterNudge')
  return mod.MasterNudge
}

const CASE_TIMEOUT = 30_000

beforeEach(() => {
  vi.resetModules()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('MasterNudge', () => {
  it(
    '有待确认时先开口说审批',
    async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn((url: string) => {
          if (url.includes('/approvals')) return Promise.resolve(jsonResponse({ total: 2 }))
          return Promise.resolve(jsonResponse({ items: [] }))
        }),
      )
      const Nudge = await importNudge()
      render(<Nudge sessionId="s1" />)

      await waitFor(() => expect(screen.getByText(/压着 2 件删除申请/)).toBeTruthy(), {
        timeout: 10_000,
      })
    },
    CASE_TIMEOUT,
  )

  it(
    '没有待确认时，24 小时内失败过就说失败',
    async () => {
      const now = new Date().toISOString()
      vi.stubGlobal(
        'fetch',
        vi.fn((url: string) => {
          if (url.includes('/approvals')) return Promise.resolve(jsonResponse({ total: 0 }))
          return Promise.resolve(
            jsonResponse({
              items: [
                {
                  id: 'r1',
                  status: 'failed',
                  goal: '把本周周报整理成飞书文档',
                  definitionName: 'doc-writer',
                  createdAt: now,
                  errorMessage: '模型调用超时（120s）',
                },
              ],
            }),
          )
        }),
      )
      const Nudge = await importNudge()
      render(<Nudge sessionId="s1" />)

      await waitFor(() => expect(screen.getByText(/刚才那件没跑成/)).toBeTruthy(), {
        timeout: 10_000,
      })
      expect(screen.getByText(/模型调用超时/)).toBeTruthy()
    },
    CASE_TIMEOUT,
  )

  it(
    '失败超过 24 小时就不再翻旧账',
    async () => {
      const old = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()
      vi.stubGlobal(
        'fetch',
        vi.fn((url: string) => {
          if (url.includes('/approvals')) return Promise.resolve(jsonResponse({ total: 0 }))
          return Promise.resolve(
            jsonResponse({
              items: [{ id: 'r1', status: 'failed', goal: '旧的失败', createdAt: old }],
            }),
          )
        }),
      )
      const Nudge = await importNudge()
      render(<Nudge sessionId="s1" />)

      await waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalled(), { timeout: 10_000 })
      expect(screen.queryByText(/没跑成/)).toBeNull()
      expect(screen.queryByText(/删除申请/)).toBeNull()
    },
    CASE_TIMEOUT,
  )

  it(
    '审批与失败同时存在时，只留审批这一条',
    async () => {
      const now = new Date().toISOString()
      vi.stubGlobal(
        'fetch',
        vi.fn((url: string) => {
          if (url.includes('/approvals')) return Promise.resolve(jsonResponse({ total: 1 }))
          return Promise.resolve(
            jsonResponse({
              items: [{ id: 'r1', status: 'failed', goal: '另一件事', createdAt: now }],
            }),
          )
        }),
      )
      const Nudge = await importNudge()
      render(<Nudge sessionId="s1" />)

      await waitFor(() => expect(screen.getByText(/压着 1 件删除申请/)).toBeTruthy(), {
        timeout: 10_000,
      })
      expect(screen.queryByText(/刚才那件没跑成/)).toBeNull()
    },
    CASE_TIMEOUT,
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
