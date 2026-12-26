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

import { PptxSlideRewritePanel, type PptxSlideRewriteResult } from '../pptx-slide-rewrite-panel'

const baseProps = {
  slideKey: 'orig-1',
  slideNumber: 2,
  getPayload: () => ({
    slideNumber: 2,
    slideTitle: '三季度经营回顾',
    points: ['销量同比增长 20%', '重点市场仍有提升空间'],
  }),
  onApply: vi.fn<(result: PptxSlideRewriteResult) => void>(),
  onClose: vi.fn(),
}

afterEach(() => {
  cleanup()
  fetchApiMock.mockReset()
  baseProps.onApply.mockReset()
  baseProps.onClose.mockReset()
})

beforeEach(() => {
  fetchApiMock.mockReset()
})

describe('PptxSlideRewritePanel AI 改写本页面板', () => {
  it('提交当前页内容、风格与补充要求，展示改写结果并交回应用动作', async () => {
    fetchApiMock.mockResolvedValueOnce({
      success: true,
      data: {
        title: '三季度经营：增长与机会并存',
        points: ['销量同比增长 20%', '重点市场仍有提升空间'],
      },
    })
    render(<PptxSlideRewritePanel {...baseProps} />)

    expect(screen.getByText(/第 2 页/)).toBeTruthy()
    fireEvent.change(screen.getByTestId('pptx-rewrite-tone'), {
      target: { value: 'formal' },
    })
    fireEvent.change(screen.getByTestId('pptx-rewrite-instruction'), {
      target: { value: '更正式一些，突出增长' },
    })
    fireEvent.click(screen.getByTestId('pptx-rewrite-run'))

    await screen.findByTestId('pptx-rewrite-result')
    expect(screen.getByTestId('pptx-rewrite-title').textContent).toBe(
      '三季度经营：增长与机会并存',
    )
    expect(screen.getByTestId('pptx-rewrite-points').textContent).toContain('销量同比增长 20%')

    expect(fetchApiMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchApiMock.mock.calls[0] as [
      string,
      { method: string; body: string; timeoutMs: number; headers: Record<string, string> },
    ]
    expect(url).toBe('/api/office/slide-rewrite')
    expect(init.method).toBe('POST')
    expect(init.headers['Content-Type']).toBe('application/json')
    expect(init.timeoutMs).toBe(180_000)
    expect(JSON.parse(init.body)).toEqual({
      slideNumber: 2,
      title: '三季度经营回顾',
      points: ['销量同比增长 20%', '重点市场仍有提升空间'],
      tone: 'formal',
      instruction: '更正式一些，突出增长',
    })

    fireEvent.click(screen.getByTestId('pptx-rewrite-apply'))
    expect(baseProps.onApply).toHaveBeenCalledWith({
      title: '三季度经营：增长与机会并存',
      points: ['销量同比增长 20%', '重点市场仍有提升空间'],
    })
  })

  it('原页只有标题时允许改写结果没有要点，放弃后清空预览', async () => {
    fetchApiMock.mockResolvedValueOnce({
      success: true,
      data: { title: '精炼后的标题', points: [] },
    })
    render(
      <PptxSlideRewritePanel
        {...baseProps}
        getPayload={() => ({ slideNumber: 2, slideTitle: '原始标题', points: [] })}
      />,
    )
    fireEvent.click(screen.getByTestId('pptx-rewrite-run'))
    await screen.findByTestId('pptx-rewrite-result')
    expect(screen.getByTestId('pptx-rewrite-title').textContent).toBe('精炼后的标题')
    expect(screen.queryByTestId('pptx-rewrite-points')).toBeNull()

    fireEvent.click(screen.getByTestId('pptx-rewrite-discard'))
    expect(screen.queryByTestId('pptx-rewrite-result')).toBeNull()
    expect(baseProps.onApply).not.toHaveBeenCalled()
  })

  it('当前页没有内容时直接提示，不调用接口', async () => {
    render(<PptxSlideRewritePanel {...baseProps} getPayload={() => null} />)
    fireEvent.click(screen.getByTestId('pptx-rewrite-run'))
    expect((await screen.findByTestId('pptx-rewrite-error')).textContent).toBe(
      '当前幻灯片还没有可改写的内容。',
    )
    expect(fetchApiMock).not.toHaveBeenCalled()
    expect(screen.queryByTestId('pptx-rewrite-result')).toBeNull()
  })

  it('接口失败时展示中文错误，内部错误码回落为通用提示', async () => {
    fetchApiMock.mockResolvedValueOnce({
      success: false,
      error: 'AI 没有返回可用的改写结果，请重试',
      status: 502,
    })
    render(<PptxSlideRewritePanel {...baseProps} />)
    fireEvent.click(screen.getByTestId('pptx-rewrite-run'))
    await waitFor(() =>
      expect(screen.getByTestId('pptx-rewrite-error').textContent).toBe(
        'AI 没有返回可用的改写结果，请重试',
      ),
    )

    fetchApiMock.mockResolvedValueOnce({
      success: false,
      error: 'AI_BAD_SLIDE_REWRITE',
      status: 502,
    })
    fireEvent.click(screen.getByTestId('pptx-rewrite-run'))
    await waitFor(() =>
      expect(screen.getByTestId('pptx-rewrite-error').textContent).toBe(
        'AI 改写本页失败，请稍后重试或换个风格。',
      ),
    )
    expect(screen.queryByTestId('pptx-rewrite-result')).toBeNull()
  })
})