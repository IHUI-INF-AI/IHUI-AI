// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 算法备案查询 · Web 原生页行为测试。
 *
 * 覆盖：挂载即按 page=1 / pageSize=20 查询并渲染结果；切类型下拉时本次请求
 * 就带新 kind；翻页带 page；复制备案号写入剪贴板。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, fireEvent, screen } from '@testing-library/react'

import ModelRecordPage from '../page'

const mocks = vi.hoisted(() => ({
  calls: [] as string[],
  writeText: [] as string[],
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}))

vi.mock('@/lib/api', () => ({
  fetchApi: (url: string) => {
    mocks.calls.push(url)
    return Promise.resolve({
      success: true,
      data: {
        items: [
          {
            id: 'm1',
            kind: 'deep_synthesis',
            algName: '示例算法',
            category: '文本生成',
            provider: '吉林省爱智汇人工智能科技有限公司',
            product: null,
            purpose: null,
            recordNo: '2026000001',
            batch: '2026-01',
            sourceUrl: null,
          },
        ],
        total: 25,
        stats: { totalAll: 25, updatedAt: null },
        kindCounts: [{ kind: 'deep_synthesis', count: 25 }],
        batches: ['2026-01'],
      },
    })
  },
}))

afterEach(cleanup)

beforeEach(() => {
  mocks.calls = []
  mocks.writeText = []
  Object.defineProperty(globalThis.navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: (text: string) => {
        mocks.writeText.push(text)
        return Promise.resolve()
      },
    },
  })
})

describe('算法备案查询（Web 原生）', () => {
  it('挂载即查一次，并展示标题、统计与结果行', async () => {
    render(React.createElement(ModelRecordPage))
    await waitFor(() => expect(mocks.calls.length).toBe(1))
    const url = mocks.calls[0] ?? ''
    expect(url).toContain('/algorithm-record/search')
    expect(url).toContain('page=1')
    expect(url).toContain('pageSize=20')

    await waitFor(() => expect(screen.getByText('示例算法')).toBeTruthy())
    expect(screen.getByText('2026000001')).toBeTruthy()
    expect(screen.getByText('modelRecordCardTitle')).toBeTruthy()
  })

  it('切类型：本次请求就带新 kind', async () => {
    render(React.createElement(ModelRecordPage))
    await waitFor(() => expect(mocks.calls.length).toBe(1))

    fireEvent.change(screen.getByLabelText('modelRecordAlgorithmType'), {
      target: { value: 'deep_synthesis' },
    })
    await waitFor(() => expect(mocks.calls.length).toBe(2))
    expect(mocks.calls[1] ?? '').toContain('kind=deep_synthesis')
  })

  it('翻页带 page，复制备案号写入剪贴板', async () => {
    render(React.createElement(ModelRecordPage))
    await waitFor(() => expect(screen.getByText('示例算法')).toBeTruthy())

    fireEvent.click(screen.getByRole('button', { name: /modelRecordNext/ }))
    await waitFor(() => expect(mocks.calls.length).toBe(2))
    expect(mocks.calls[1] ?? '').toContain('page=2')

    fireEvent.click(screen.getByRole('button', { name: 'modelRecordCopy' }))
    await waitFor(() => expect(mocks.writeText).toEqual(['2026000001']))
  })
})
