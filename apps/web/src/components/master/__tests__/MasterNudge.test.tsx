// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const nsCache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  const withNs = (ns: string) => {
    const cached = nsCache.get(ns)
    if (cached) return cached
    const fn = (key: string, values?: Record<string, unknown>) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    nsCache.set(ns, fn)
    return fn
  }
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

// 待确认角标走 useMasterPendingCount，其轮询受登录守卫约束；本文件验的是留言条本身，
// 与真实登录态无关。直接放行轮询，避免为了置登录态再动态载入整套 auth store
// （冷启动依赖很重，并行跑单测时会把用例拖到超时）。
vi.mock('@/lib/auth-poll-guard', () => ({
  isPollingLoggedIn: () => true,
  onPollingAuthChange: () => () => {},
}))

import { refreshMasterPendingCount } from '@/hooks/use-master-pending-count'
import { MasterNudge } from '../MasterNudge'

const HOUR = 60 * 60 * 1000
const MINUTE = 60 * 1000
const REPORT_KEY = 'master:run-report-at:s1'

function jsonResponse(data: unknown): Response {
  const body = JSON.stringify({ code: 0, message: 'ok', data })
  return {
    ok: true,
    status: 200,
    text: async () => body,
    json: async () => JSON.parse(body),
  } as Response
}

function run(overrides: Record<string, unknown> = {}) {
  const now = Date.now()
  return {
    id: 'run-1',
    definitionName: 'doc-writer',
    goal: '把本周周报整理成飞书文档',
    status: 'succeeded',
    mode: 'single',
    parentRunId: null,
    createdAt: new Date(now - 8 * MINUTE).toISOString(),
    startedAt: new Date(now - 8 * MINUTE).toISOString(),
    endedAt: new Date(now - 5 * MINUTE).toISOString(),
    artifactCount: 2,
    errorMessage: null,
    metadata: null,
    ...overrides,
  }
}

/**
 * 待确认计数是模块级单例。组件事先静态载入（避免 resetModules 后动态 import 把整套依赖图
 * 重新求值，冷启动在并行单测下会拖过用例超时），每个用例前只清掉单例快照。
 */
const CASE_TIMEOUT = 30_000

beforeEach(() => {
  refreshMasterPendingCount()
  window.localStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('MasterNudge', () => {
  it(
    '有待确认时先说审批',
    async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn((url: string) => {
          if (url.includes('/approvals')) return Promise.resolve(jsonResponse({ total: 2 }))
          return Promise.resolve(jsonResponse({ items: [] }))
        }),
      )
      const Nudge = MasterNudge
      render(<Nudge sessionId="s1" />)

      await waitFor(() => expect(screen.getByText(/压着 2 件删除申请/)).toBeTruthy(), {
        timeout: 10_000,
      })
    },
    CASE_TIMEOUT,
  )

  it(
    '页面开着时跑完的任务，总管主动报结果',
    async () => {
      // 水位在两小时前：这条 5 分钟前完成的任务属于「新结果」。
      window.localStorage.setItem(REPORT_KEY, new Date(Date.now() - 2 * HOUR).toISOString())
      vi.stubGlobal(
        'fetch',
        vi.fn((url: string) => {
          if (url.includes('/approvals')) return Promise.resolve(jsonResponse({ total: 0 }))
          return Promise.resolve(jsonResponse({ items: [run()] }))
        }),
      )
      const Nudge = MasterNudge
      render(<Nudge sessionId="s1" />)

      await waitFor(() => expect(screen.getByText('你让我做的事有结果了')).toBeTruthy(), {
        timeout: 10_000,
      })
      expect(screen.getByText(/产物 2 个/)).toBeTruthy()
      expect(screen.getByText(/整理成飞书文档/)).toBeTruthy()
    },
    CASE_TIMEOUT,
  )

  it(
    '关页面这段时间跑完的，回来仍会补报一次',
    async () => {
      // 水位比 endedAt 更早，模拟「离开时还没跑完」。
      window.localStorage.setItem(REPORT_KEY, new Date(Date.now() - 30 * MINUTE).toISOString())
      vi.stubGlobal(
        'fetch',
        vi.fn((url: string) => {
          if (url.includes('/approvals')) return Promise.resolve(jsonResponse({ total: 0 }))
          return Promise.resolve(jsonResponse({ items: [run()] }))
        }),
      )
      const Nudge = MasterNudge
      render(<Nudge sessionId="s1" />)

      await waitFor(() => expect(screen.getByText('你让我做的事有结果了')).toBeTruthy(), {
        timeout: 10_000,
      })
    },
    CASE_TIMEOUT,
  )

  it(
    '第一次进某个会话不翻旧账',
    async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn((url: string) => {
          if (url.includes('/approvals')) return Promise.resolve(jsonResponse({ total: 0 }))
          return Promise.resolve(jsonResponse({ items: [run()] }))
        }),
      )
      const Nudge = MasterNudge
      const { container } = render(<Nudge sessionId="s1" />)

      // 首次进入要落下水位，供下一次比较；没落水位就等不到。
      await waitFor(() => expect(window.localStorage.getItem(REPORT_KEY)).toBeTruthy(), {
        timeout: 10_000,
      })
      expect(screen.queryByText('你让我做的事有结果了')).toBeNull()
      expect(container.firstChild).toBeNull()
    },
    CASE_TIMEOUT,
  )

  it(
    '当次没播报到的失败，24 小时内兜底提醒',
    async () => {
      // 水位比失败的结束时间更晚 ⇒ 播报分支跳过，走兜底。
      window.localStorage.setItem(REPORT_KEY, new Date(Date.now() - 1 * MINUTE).toISOString())
      vi.stubGlobal(
        'fetch',
        vi.fn((url: string) => {
          if (url.includes('/approvals')) return Promise.resolve(jsonResponse({ total: 0 }))
          return Promise.resolve(
            jsonResponse({
              items: [
                run({
                  status: 'failed',
                  errorMessage: '模型调用超时（120s）',
                  endedAt: new Date(Date.now() - 30 * MINUTE).toISOString(),
                  artifactCount: 0,
                }),
              ],
            }),
          )
        }),
      )
      const Nudge = MasterNudge
      render(<Nudge sessionId="s1" />)

      await waitFor(() => expect(screen.getByText(/刚才那件没跑成/)).toBeTruthy(), {
        timeout: 10_000,
      })
      expect(screen.getByText(/模型调用超时/)).toBeTruthy()
    },
    CASE_TIMEOUT,
  )

  it(
    '兜底提醒里的历史脏报错也要说人话',
    async () => {
      window.localStorage.setItem(REPORT_KEY, new Date(Date.now() - 1 * MINUTE).toISOString())
      vi.stubGlobal(
        'fetch',
        vi.fn((url: string) => {
          if (url.includes('/approvals')) return Promise.resolve(jsonResponse({ total: 0 }))
          return Promise.resolve(
            jsonResponse({
              items: [
                run({
                  status: 'failed',
                  errorMessage: '子智能体没有产出结果：True 0f3c2a9e-1111-2222-3333-444455556666',
                  endedAt: new Date(Date.now() - 30 * MINUTE).toISOString(),
                  artifactCount: 0,
                }),
              ],
            }),
          )
        }),
      )
      const Nudge = MasterNudge
      const { container } = render(<Nudge sessionId="s1" />)

      await waitFor(() => expect(screen.getByText(/刚才那件没跑成/)).toBeTruthy(), {
        timeout: 10_000,
      })
      const text = container.textContent ?? ''
      expect(text).toContain('上游只回了失败标记')
      expect(text).not.toContain('True')
      expect(text).not.toContain('0f3c2a9e')
    },
    CASE_TIMEOUT,
  )

  it(
    '失败超过 24 小时就不再翻旧账',
    async () => {
      window.localStorage.setItem(REPORT_KEY, new Date().toISOString())
      vi.stubGlobal(
        'fetch',
        vi.fn((url: string) => {
          if (url.includes('/approvals')) return Promise.resolve(jsonResponse({ total: 0 }))
          return Promise.resolve(
            jsonResponse({
              items: [
                run({
                  status: 'failed',
                  endedAt: new Date(Date.now() - 48 * HOUR).toISOString(),
                  createdAt: new Date(Date.now() - 48 * HOUR).toISOString(),
                }),
              ],
            }),
          )
        }),
      )
      const Nudge = MasterNudge
      const { container } = render(<Nudge sessionId="s1" />)

      await waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalled(), { timeout: 10_000 })
      expect(container.firstChild).toBeNull()
    },
    CASE_TIMEOUT,
  )
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
