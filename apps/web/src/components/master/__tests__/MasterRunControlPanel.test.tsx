// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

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

import { MasterRunControlPanel } from '../MasterRunControlPanel'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

/** 统一包络应答：text() 与 json() 同源，满足 fetchApi 的响应契约校验。 */
function envelopeResponse(init: { ok: boolean; status?: number; payload: unknown }): Response {
  const body = JSON.stringify(init.payload)
  return {
    ok: init.ok,
    status: init.status ?? 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    text: async () => body,
    json: async () => JSON.parse(body),
  } as Response
}

describe('MasterRunControlPanel', () => {
  it('按 runId 暂停，并显示真实 outcome/状态', async () => {
    const calls: Array<{ url: string; body?: string }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        calls.push({ url, body: init?.body as string | undefined })
        return Promise.resolve(
          envelopeResponse({
            ok: true,
            payload: {
              code: 0,
              message: 'ok',
              data: { outcome: 'paused', runStatus: 'paused', checkpointId: 'ckpt-1' },
            },
          }),
        )
      }),
    )

    render(<MasterRunControlPanel />)
    fireEvent.change(screen.getByLabelText('任务编号'), { target: { value: 'run-1' } })
    fireEvent.click(screen.getByRole('button', { name: '暂停' }))

    const result = await screen.findByTestId('run-control-result')
    expect(result.textContent).toContain('已暂停')
    expect(calls[0]?.url).toBe('/api/master/runs/run-1/pause')
    expect(calls[0]?.body).toBeUndefined()
  })

  it('注入提示时只提交 message，并带同源凭证', async () => {
    const calls: Array<{ url: string; body?: string; credentials?: RequestCredentials }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        calls.push({
          url,
          body: init?.body as string | undefined,
          credentials: init?.credentials,
        })
        return Promise.resolve(
          envelopeResponse({
            ok: true,
            payload: {
              code: 0,
              message: 'ok',
              data: { outcome: 'steered', delivery: 'next_iteration' },
            },
          }),
        )
      }),
    )

    render(<MasterRunControlPanel />)
    fireEvent.change(screen.getByLabelText('任务编号'), { target: { value: 'run 2' } })
    fireEvent.change(screen.getByLabelText('中途提示'), {
      target: { value: '补充风险点' },
    })
    fireEvent.click(screen.getByRole('button', { name: '发送' }))

    const result = await screen.findByTestId('run-control-result')
    expect(result.textContent).toContain('话已经带到了')
    expect(calls[0]?.url).toBe('/api/master/runs/run%202/talk')
    expect(JSON.parse(calls[0]?.body ?? '{}')).toEqual({ message: '补充风险点' })
    expect(calls[0]?.credentials).toBe('include')
  })

  it('终态暂停失败时显示人话原因并附后端错误码，不伪造成功', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          envelopeResponse({
            ok: false,
            status: 409,
            payload: { detail: { code: 'AGENT_RUN_ALREADY_TERMINAL', message: 'run 已终态' } },
          }),
        ),
      ),
    )

    render(<MasterRunControlPanel />)
    fireEvent.change(screen.getByLabelText('任务编号'), { target: { value: 'run-3' } })
    fireEvent.click(screen.getByRole('button', { name: '暂停' }))

    await screen.findByText(/这条任务已经结束了.*AGENT_RUN_ALREADY_TERMINAL/)
  })

  it('团队协作类任务暂停被拒时，翻成人话说明「只能补话调方向或停止」', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          envelopeResponse({
            ok: false,
            status: 409,
            payload: {
              detail: {
                code: 'AGENT_RUN_PAUSE_UNSUPPORTED',
                message: '团队协作（team）与分段递归（recursive）没有可暂停的安全边界',
              },
            },
          }),
        ),
      ),
    )

    render(<MasterRunControlPanel />)
    fireEvent.change(screen.getByLabelText('任务编号'), { target: { value: 'run-4' } })
    fireEvent.click(screen.getByRole('button', { name: '暂停' }))

    await screen.findByText(/没有可暂停的中间点.*AGENT_RUN_PAUSE_UNSUPPORTED/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
