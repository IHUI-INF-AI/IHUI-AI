// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 算法备案查询 × 共享屏装配钉桩(2026-12-06)。
 *
 * 钉三件事:
 *  ① 挂载即发一次查询(page=1、pageSize=20),结果原样注入共享屏;
 *  ② 切类型下拉时本次请求就带新值 —— 修掉原页「setState 后用旧闭包查、筛选看着不生效」的 bug;
 *  ③ 翻页走 onPageChange,复制走 navigator.clipboard。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor } from '@testing-library/react'

import ModelRecordPage from '../page'

interface CapturedProps {
  t: (key: string) => string
  title?: string
  subtitle?: string
  query: { keyword: string; kind: string; batch: string }
  result: { items: unknown[]; total: number; stats: unknown; kindCounts: unknown[]; batches: string[] }
  page: number
  pageSize: number
  loading: boolean
  error: string
  onKeywordChange: (v: string) => void
  onKindChange: (v: string) => void
  onBatchChange: (v: string) => void
  onSearch: () => void
  onPageChange: (p: number) => void
  onCopy: (t: string) => void
}

const mocks = vi.hoisted(() => ({
  captured: null as CapturedProps | null,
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
        total: 1,
        stats: { totalAll: 1, updatedAt: null },
        kindCounts: [{ kind: 'deep_synthesis', count: 1 }],
        batches: ['2026-01'],
      },
    })
  },
}))

vi.mock('@ihui/rn-app/pilot', () => ({
  ModelRecordScreen: (props: CapturedProps) => {
    mocks.captured = props
    return React.createElement('div', { 'data-testid': 'model-record-screen' })
  },
}))

function lastProps(): CapturedProps {
  if (!mocks.captured) throw new Error('页面没有渲染 ModelRecordScreen —— 共享屏被绕开了')
  return mocks.captured
}

afterEach(cleanup)

beforeEach(() => {
  mocks.captured = null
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

describe('算法备案查询 × ModelRecordScreen 装配', () => {
  it('挂载即查一次,结果与标题槽注入共享屏', async () => {
    const { getByTestId } = render(React.createElement(ModelRecordPage))
    expect(getByTestId('model-record-screen')).toBeTruthy()
    await waitFor(() => expect(mocks.calls.length).toBe(1))
    const url = mocks.calls[0] ?? ''
    expect(url).toContain('/algorithm-record/search')
    expect(url).toContain('page=1')
    expect(url).toContain('pageSize=20')
    const props = lastProps()
    expect(props.title).toBe('modelRecordCardTitle')
    expect(props.subtitle).toBe('modelRecordDesc')
    expect(props.pageSize).toBe(20)
    await waitFor(() => expect(lastProps().result.items.length).toBe(1))
    expect(lastProps().page).toBe(1)
  })

  it('切类型:本次请求就带新 kind,不等下一次', async () => {
    render(React.createElement(ModelRecordPage))
    await waitFor(() => expect(mocks.calls.length).toBe(1))
    lastProps().onKindChange('deep_synthesis')
    await waitFor(() => expect(mocks.calls.length).toBe(2))
    expect(mocks.calls[1] ?? '').toContain('kind=deep_synthesis')
    await waitFor(() => expect(lastProps().query.kind).toBe('deep_synthesis'))
  })

  it('翻页带 page,复制写进剪贴板', async () => {
    render(React.createElement(ModelRecordPage))
    await waitFor(() => expect(mocks.calls.length).toBe(1))
    lastProps().onPageChange(2)
    await waitFor(() => expect(mocks.calls.length).toBe(2))
    expect(mocks.calls[1] ?? '').toContain('page=2')
    lastProps().onCopy('2026000001')
    await waitFor(() => expect(mocks.writeText).toEqual(['2026000001']))
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
