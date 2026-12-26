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

import { PptxSpeakerNotesPanel } from '../pptx-speaker-notes-panel'

const baseProps = {
  slideKey: 'orig-1',
  slideNumber: 2,
  hasExistingNotes: false,
  getPayload: () => ({
    slideNumber: 2,
    slideTitle: '三季度经营回顾',
    points: ['销量同比增长 20%', '重点市场仍有提升空间'],
  }),
  onApply: vi.fn(),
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

describe('PptxSpeakerNotesPanel AI 演讲稿面板', () => {
  it('提交当前页内容、风格与时长，展示稿件和提示并交回写入动作', async () => {
    fetchApiMock.mockResolvedValueOnce({
      success: true,
      data: {
        script: '各位好，这一页来看三季度经营回顾。\n先看销量，再看市场机会。',
        deliveryTips: ['开场停顿一秒', '最后一句放慢'],
      },
    })
    render(<PptxSpeakerNotesPanel {...baseProps} />)

    expect(screen.getByText(/第 2 页/)).toBeTruthy()
    fireEvent.change(screen.getByTestId('pptx-speaker-style'), {
      target: { value: 'professional' },
    })
    fireEvent.change(screen.getByTestId('pptx-speaker-duration'), {
      target: { value: '90' },
    })
    fireEvent.click(screen.getByTestId('pptx-speaker-run'))

    await screen.findByTestId('pptx-speaker-result')
    expect(screen.getByTestId('pptx-speaker-script').textContent).toContain('三季度经营回顾')
    expect(screen.getByTestId('pptx-speaker-tips').textContent).toContain('开场停顿一秒')
    expect(screen.queryByTestId('pptx-speaker-replace')).toBeNull()

    expect(fetchApiMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchApiMock.mock.calls[0] as [
      string,
      { method: string; body: string; timeoutMs: number; headers: Record<string, string> },
    ]
    expect(url).toBe('/api/office/speaker-notes')
    expect(init.method).toBe('POST')
    expect(init.headers['Content-Type']).toBe('application/json')
    expect(init.timeoutMs).toBe(180_000)
    expect(JSON.parse(init.body)).toEqual({
      slideNumber: 2,
      slideTitle: '三季度经营回顾',
      points: ['销量同比增长 20%', '重点市场仍有提升空间'],
      style: 'professional',
      durationSeconds: 90,
    })

    fireEvent.click(screen.getByTestId('pptx-speaker-append'))
    expect(baseProps.onApply).toHaveBeenCalledWith(
      '各位好，这一页来看三季度经营回顾。\n先看销量，再看市场机会。',
      'append',
    )
  })

  it('已有备注时同时提供追加与替换两种写入方式', async () => {
    fetchApiMock.mockResolvedValueOnce({
      success: true,
      data: { script: '新的演讲稿', deliveryTips: [] },
    })
    render(<PptxSpeakerNotesPanel {...baseProps} hasExistingNotes />)
    fireEvent.click(screen.getByTestId('pptx-speaker-run'))
    await screen.findByTestId('pptx-speaker-result')

    expect(screen.getByTestId('pptx-speaker-append').textContent).toBe('追加到备注')
    expect(screen.getByTestId('pptx-speaker-replace').textContent).toBe('替换现有备注')
    fireEvent.click(screen.getByTestId('pptx-speaker-replace'))
    expect(baseProps.onApply).toHaveBeenCalledWith('新的演讲稿', 'replace')
  })

  it('当前页没有内容时直接提示，不调用接口', async () => {
    render(<PptxSpeakerNotesPanel {...baseProps} getPayload={() => null} />)
    fireEvent.click(screen.getByTestId('pptx-speaker-run'))
    expect((await screen.findByTestId('pptx-speaker-error')).textContent).toBe(
      '当前幻灯片还没有可生成演讲稿的内容。',
    )
    expect(fetchApiMock).not.toHaveBeenCalled()
    expect(screen.queryByTestId('pptx-speaker-result')).toBeNull()
  })

  it('接口失败时展示中文错误，内部错误码回落为通用提示', async () => {
    fetchApiMock.mockResolvedValueOnce({
      success: false,
      error: 'AI 没有返回可用的演讲稿，请重试',
      status: 502,
    })
    render(<PptxSpeakerNotesPanel {...baseProps} />)
    fireEvent.click(screen.getByTestId('pptx-speaker-run'))
    await waitFor(() =>
      expect(screen.getByTestId('pptx-speaker-error').textContent).toBe(
        'AI 没有返回可用的演讲稿，请重试',
      ),
    )

    fetchApiMock.mockResolvedValueOnce({
      success: false,
      error: 'AI_BAD_SPEAKER_NOTES',
      status: 502,
    })
    fireEvent.click(screen.getByTestId('pptx-speaker-run'))
    await waitFor(() =>
      expect(screen.getByTestId('pptx-speaker-error').textContent).toBe(
        'AI 生成演讲稿失败，请稍后重试或换个风格。',
      ),
    )
    expect(screen.queryByTestId('pptx-speaker-result')).toBeNull()
  })
})
