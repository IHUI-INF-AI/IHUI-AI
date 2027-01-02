// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const { default: sharedZh } = await import('@ihui/i18n/messages/shared/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    for (const dict of [zh, sharedZh]) {
      let node: unknown = dict
      for (const part of (ns ? `${ns}.${key}` : key).split('.')) {
        node = (node as Record<string, unknown> | undefined)?.[part]
      }
      if (typeof node === 'string') return node
    }
    return key
  }
  // 真实的 next-intl 对同一命名空间返回稳定引用的翻译函数；mock 若每次渲染都新建函数，
  // 会把 useSessionTasks 里依赖 [sessionId, load] 的轮询 effect 每渲染重跑一次 → 取数→setState→
  // 再渲染→再取数…死循环，vitest worker 几分钟内把堆撑爆（2026-12-19 实测 OOM 的真凶）。
  const cache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  const withNs = (ns: string) => {
    const hit = cache.get(ns)
    if (hit) return hit
    const translate = (key: string, values?: Record<string, unknown>) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    cache.set(ns, translate)
    return translate
  }
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

import { useMasterFollowupStore } from '@/stores/master-followup'
import { MasterSessionTasks } from '../MasterSessionTasks'

function jsonResponse(data: unknown): Response {
  return {
    ok: true,
    status: 200,
    json: async () => ({ code: 0, message: 'ok', data }),
  } as Response
}

function run(overrides: Record<string, unknown> = {}) {
  return {
    id: 'run-1',
    definitionName: 'coder',
    goal: '把接口接上',
    status: 'running',
    mode: 'single',
    parentRunId: null,
    createdAt: '2026-12-05T05:00:00.000Z',
    startedAt: '2026-12-05T05:00:01.000Z',
    endedAt: null,
    artifactCount: 0,
    errorMessage: null,
    metadata: null,
    ...overrides,
  }
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('MasterSessionTasks', () => {
  it('没有会话时不请求、不占位置', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const { container } = render(<MasterSessionTasks />)
    expect(container.firstChild).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('按会话拉任务，只算顶层，展开后标题与状态都在', async () => {
    const calls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        calls.push(url)
        return Promise.resolve(
          jsonResponse({
            items: [
              run({ id: 'run-1', status: 'running', goal: '把接口接上' }),
              run({ id: 'run-2', status: 'succeeded', goal: '写测试', parentRunId: 'run-1' }),
              run({ id: 'run-3', status: 'paused', goal: '整理文档' }),
            ],
          }),
        )
      }),
    )

    render(<MasterSessionTasks sessionId="session-abc" />)

    await waitFor(() => expect(screen.getByText('2 个任务')).toBeTruthy())
    expect(calls[0]).toContain('sessionId=session-abc')
    expect(screen.getByText('2 个在跑')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { expanded: false }))
    expect(screen.getByText('把接口接上')).toBeTruthy()
    expect(screen.getByText('整理文档')).toBeTruthy()
    expect(screen.queryByText('写测试')).toBeNull()
  })

  it('暂停按钮打控制面，成功后给出明确回执', async () => {
    const posts: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (init?.method === 'POST') {
          posts.push(url)
          return Promise.resolve(jsonResponse({ outcome: 'paused' }))
        }
        return Promise.resolve(jsonResponse({ items: [run({ status: 'running' })] }))
      }),
    )

    render(<MasterSessionTasks sessionId="session-abc" />)
    await waitFor(() => expect(screen.getByText('1 个任务')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { expanded: false }))
    fireEvent.click(screen.getByRole('button', { name: '暂停' }))

    await waitFor(() => expect(screen.getByText(/已发出暂停请求/)).toBeTruthy())
    expect(posts[0]).toBe('/api/master/runs/run-1/pause')
  })

  it('成功的条目可以在会话任务坞里直接补一句话（2026-12-19）', async () => {
    const posts: Array<{ url: string; body?: string }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (init?.method === 'POST') {
          posts.push({ url, body: init.body as string })
          return Promise.resolve(jsonResponse({ outcome: 'steered' }))
        }
        return Promise.resolve(jsonResponse({ items: [run({ status: 'running' })] }))
      }),
    )

    render(<MasterSessionTasks sessionId="session-abc" />)
    await waitFor(() => expect(screen.getByText('1 个任务')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { expanded: false }))
    fireEvent.click(screen.getByRole('button', { name: '补一句话' }))
    fireEvent.change(screen.getByLabelText('补一句话，比如：先别改样式，把接口接上'), {
      target: { value: '先别动样式，把接口接上' },
    })
    fireEvent.click(screen.getByRole('button', { name: '发出去' }))

    await waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]?.url).toBe('/api/master/runs/run-1/talk')
    expect(JSON.parse(posts[0]?.body ?? '{}')).toEqual({ message: '先别动样式，把接口接上' })
    await waitFor(() => expect(screen.getByText(/话已经带到了/)).toBeTruthy())
  })

  it('在跑的任务可在会话任务坞两步确认停止，不会误触立即停掉', async () => {
    const posts: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (init?.method === 'POST') {
          posts.push(url)
          return Promise.resolve(jsonResponse({ outcome: 'stopped' }))
        }
        return Promise.resolve(jsonResponse({ items: [run({ status: 'running' })] }))
      }),
    )

    render(<MasterSessionTasks sessionId="session-abc" />)
    await waitFor(() => expect(screen.getByText('1 个任务')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { expanded: false }))
    fireEvent.click(screen.getByRole('button', { name: '停止' }))

    expect(posts).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: '确认停止' }))

    await waitFor(() => expect(posts).toEqual(['/api/master/runs/run-1/stop']))
    await waitFor(() => expect(screen.getByText(/已发出停止请求/)).toBeTruthy())
  })

  it('暂停中的任务同时给继续与停止，不会卡在暂停态只能继续', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse({ items: [run({ status: 'paused' })] }))),
    )

    render(<MasterSessionTasks sessionId="session-abc" />)
    await waitFor(() => expect(screen.getByText('1 个任务')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { expanded: false }))

    expect(screen.getByRole('button', { name: '继续' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '停止' })).toBeTruthy()
  })

  it('团队协作类任务没有暂停键，只留补一句话并说明原因（2026-12-19）', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(jsonResponse({ items: [run({ status: 'running', mode: 'team' })] })),
      ),
    )

    render(<MasterSessionTasks sessionId="session-abc" />)
    await waitFor(() => expect(screen.getByText('1 个任务')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { expanded: false }))

    expect(screen.queryByRole('button', { name: '暂停' })).toBeNull()
    expect(screen.getByText('这类任务不能暂停，可补一句话调方向或直接停止')).toBeTruthy()
    expect(screen.getByRole('button', { name: '补一句话' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '停止' })).toBeTruthy()
  })

  it('取不到任务时不渲染，不拿空数组冒充「没有任务」', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve({ ok: false, status: 503, json: async () => ({}) } as Response)),
    )
    const { container } = render(<MasterSessionTasks sessionId="session-abc" />)
    await waitFor(() => expect(container.firstChild).toBeNull())
  })

  it('失败的条目给「原样重试 / 换人重跑 / 改要求」三选一：前两条直连控制面，改要求进总管队列', async () => {
    useMasterFollowupStore.setState({ pending: null })
    const calls: Array<{ url: string; method: string; body: string }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input)
        const method = String(init?.method ?? 'GET').toUpperCase()
        calls.push({ url, method, body: typeof init?.body === 'string' ? init.body : '' })
        if (url.includes('/retry')) {
          return Promise.resolve(jsonResponse({ outcome: 'requeued', runStatus: 'running' }))
        }
        return Promise.resolve(
          jsonResponse({
            items: [
              run({
                id: 'run-fail-1',
                status: 'failed',
                goal: '把接口接上',
                errorMessage: '超时',
              }),
            ],
          }),
        )
      }),
    )

    render(<MasterSessionTasks sessionId="session-abc" />)
    await waitFor(() => expect(screen.getByText('1 个任务')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { expanded: false }))

    expect(screen.getByRole('button', { name: '原样重试' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '换人重跑' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '改要求' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '原样重试' }))
    await waitFor(() =>
      expect(calls.some((call) => call.url.includes('/api/master/runs/run-fail-1/retry') && call.method === 'POST')).toBe(true),
    )

    await waitFor(() =>
      expect((screen.getByTestId('master-recovery-reassign') as HTMLButtonElement).disabled).toBe(false),
    )
    fireEvent.click(screen.getByRole('button', { name: '换人重跑' }))
    const input = screen.getByTestId('master-recovery-reassign-input') as HTMLInputElement
    fireEvent.change(input, { target: { value: '分析员' } })
    fireEvent.click(screen.getByTestId('master-recovery-reassign-submit'))
    await waitFor(() =>
      expect(
        calls.some(
          (call) => call.url.includes('/retry') && call.body.includes('"reassignTo":"分析员"'),
        ),
      ).toBe(true),
    )

    fireEvent.click(screen.getByRole('button', { name: '改要求' }))
    const modifyInput = screen.getByPlaceholderText('写清新的要求') as HTMLInputElement
    expect(modifyInput.value).toBe('把接口接上')
    fireEvent.change(modifyInput, { target: { value: '只把登录接口接上，先不接订单' } })
    fireEvent.click(screen.getByRole('button', { name: '按新要求重跑' }))
    const pending = useMasterFollowupStore.getState().pending ?? ''
    expect(pending).toContain('只把登录接口接上，先不接订单')
    expect(pending).toContain('我改了要求')
  })

  it('成功 / 在跑的条目不出现失败三选一', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse({ items: [run({ status: 'succeeded' })] }))),
    )

    render(<MasterSessionTasks sessionId="session-abc" />)
    await waitFor(() => expect(screen.getByText('1 个任务')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { expanded: false }))

    expect(screen.queryByRole('button', { name: '原样重试' })).toBeNull()
  })

  it('任务多时给「查看全部」，每条标题可直达我的任务详情', async () => {
    const items = Array.from({ length: 10 }, (_, index) =>
      run({ id: `run-${index + 1}`, goal: `任务 ${index + 1}` }),
    )
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse({ items }))),
    )

    render(<MasterSessionTasks sessionId="session-abc" />)
    await waitFor(() => expect(screen.getByText('10 个任务')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { expanded: false }))

    const detail = screen.getByRole('link', { name: '查看任务详情：任务 1' })
    expect(detail.getAttribute('href')).toBe('/master?view=tasks&run=run-1')
    const viewAll = screen.getByRole('link', { name: '查看全部 10 项' })
    expect(viewAll.getAttribute('href')).toBe('/master?view=tasks')
    expect(screen.queryByText('任务 10')).toBeNull()
  })

  it('点开日志把步骤画成派活进度时间线：智能体名、状态词、耗时都在', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.includes('/logs')) {
          return Promise.resolve(
            jsonResponse({
              items: [
                {
                  type: 'step',
                  payload: { agent: 'coder', status: 'succeeded', durationMs: 12_000 },
                },
                { type: 'note', payload: { status: 'running' } },
                { type: 'step', payload: { agent: '审核员', status: 'running' } },
              ],
            }),
          )
        }
        return Promise.resolve(jsonResponse({ items: [run({ id: 'run-1', status: 'running' })] }))
      }),
    )

    render(<MasterSessionTasks sessionId="session-abc" />)
    await waitFor(() => expect(screen.getByText('1 个任务')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { expanded: false }))
    fireEvent.click(screen.getByRole('button', { name: '日志' }))

    const timeline = await screen.findByTestId('master-run-step-timeline')
    expect(timeline.querySelectorAll('li')).toHaveLength(2)
    expect(timeline.textContent).toContain('开发工程师')
    expect(timeline.textContent).toContain('已成功')
    expect(timeline.textContent).toContain('12 秒')
    expect(timeline.textContent).toContain('审核员')
    expect(timeline.textContent).toContain('进行中')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠