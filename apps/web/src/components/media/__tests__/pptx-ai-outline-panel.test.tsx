import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { fetchApiMock } = vi.hoisted(() => ({ fetchApiMock: vi.fn() }))

vi.mock('@/lib/api', () => ({
  fetchApi: (...args: unknown[]) => fetchApiMock(...args),
  fetchRaw: vi.fn(),
}))

vi.mock('next-intl', async () => {
  const mod = await import('@ihui/i18n/messages/web/zh-CN.json')
  const data = (mod.default ?? mod) as Record<string, unknown>
  const lookup = (ns: string, key: string): string => {
    let cur: unknown = data
    for (const part of `${ns}.${key}`.split('.')) {
      if (cur && typeof cur === 'object' && part in cur)
        cur = (cur as Record<string, unknown>)[part]
      else return `${ns}.${key}`
    }
    return typeof cur === 'string' ? cur : `${ns}.${key}`
  }
  return {
    useTranslations: (ns: string) => (key: string, values?: Record<string, unknown>) => {
      const tpl = lookup(ns, key)
      return values
        ? tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? `{${k}}`))
        : tpl
    },
  }
})

import { PptxAiOutlinePanel } from '../pptx-ai-outline-panel'

afterEach(() => {
  cleanup()
})

beforeEach(() => {
  fetchApiMock.mockReset()
})

describe('PptxAiOutlinePanel AI 生成幻灯片面板', () => {
  it('提交主题与页数，展示大纲预览并把结果和插入位置交回编辑器', async () => {
    const onInsert = vi.fn()
    fetchApiMock.mockResolvedValueOnce({
      success: true,
      data: {
        slides: [
          { title: '新品发布', points: ['核心卖点一', '核心卖点二'] },
          { title: '下一步计划', points: ['行动项一'] },
        ],
        slideCount: 2,
      },
    })
    render(<PptxAiOutlinePanel activeSlideNumber={2} onInsert={onInsert} onClose={() => {}} />)

    fireEvent.change(screen.getByTestId('pptx-ai-outline-input'), {
      target: { value: '季度新品发布演示' },
    })
    fireEvent.change(screen.getByTestId('pptx-ai-outline-count'), {
      target: { value: '5' },
    })
    fireEvent.change(screen.getByTestId('pptx-ai-outline-position'), {
      target: { value: 'after' },
    })
    fireEvent.click(screen.getByTestId('pptx-ai-outline-run'))

    await screen.findByTestId('pptx-ai-outline-result')
    expect(screen.getByText('大纲预览（2 页）')).toBeTruthy()
    expect(screen.getByText('1. 新品发布')).toBeTruthy()
    expect(screen.getByText('核心卖点一')).toBeTruthy()
    expect(screen.getByText('2. 下一步计划')).toBeTruthy()

    expect(fetchApiMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchApiMock.mock.calls[0] as [
      string,
      { method: string; body: string; timeoutMs: number; headers: Record<string, string> },
    ]
    expect(url).toBe('/api/office/slides')
    expect(init.method).toBe('POST')
    expect(init.headers['Content-Type']).toBe('application/json')
    expect(init.timeoutMs).toBe(180_000)
    expect(JSON.parse(init.body)).toEqual({ topic: '季度新品发布演示', slideCount: 5 })

    fireEvent.click(screen.getByTestId('pptx-ai-outline-insert'))
    expect(onInsert).toHaveBeenCalledWith(
      [
        { title: '新品发布', points: ['核心卖点一', '核心卖点二'] },
        { title: '下一步计划', points: ['行动项一'] },
      ],
      'after',
    )
  })

  it('生成失败时展示中文错误，不展示插入按钮', async () => {
    fetchApiMock.mockResolvedValueOnce({
      success: false,
      error: 'AI_BAD_SLIDES',
      status: 502,
    })
    render(<PptxAiOutlinePanel activeSlideNumber={1} onInsert={() => {}} onClose={() => {}} />)

    fireEvent.change(screen.getByTestId('pptx-ai-outline-input'), {
      target: { value: '做一个演示' },
    })
    fireEvent.click(screen.getByTestId('pptx-ai-outline-run'))

    await waitFor(() =>
      expect(screen.getByTestId('pptx-ai-outline-error').textContent).toBe('生成失败，请稍后重试'),
    )
    expect(screen.queryByTestId('pptx-ai-outline-result')).toBeNull()

    fetchApiMock.mockResolvedValueOnce({
      success: false,
      error: '演示主题或内容要点请控制在 2000 字以内',
      status: 413,
    })
    fireEvent.click(screen.getByTestId('pptx-ai-outline-run'))
    await waitFor(() =>
      expect(screen.getByTestId('pptx-ai-outline-error').textContent).toBe(
        '演示主题或内容要点请控制在 2000 字以内',
      ),
    )
  })
})
