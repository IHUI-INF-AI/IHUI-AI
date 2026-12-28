// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 上架页 × 总管上架草案预填（2026-12-17）。
 *
 * 钉三件事：
 * ① 变现面板写入的草案进来后，名称/简介/价格/免费开关/备注真的进了表单，并给出带入提示；
 * ② 读完立即清掉会话存储，下次新建不会被旧草案覆盖；
 * ③ 「清空带入」把表单还原为空，提示消失。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import * as React from 'react'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}))
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/lib/api', () => ({
  apiOrThrow: vi.fn(() => new Promise(() => {})),
}))

vi.mock('../AgentCreateForm', () => ({
  AgentCreateForm: ({ form }: { form: Record<string, unknown> }) =>
    React.createElement('div', {
      'data-testid': 'form-state',
      'data-name': String(form.name),
      'data-description': String(form.description),
      'data-price': String(form.price),
      'data-is-free': String(form.isFree),
      'data-remark': String(form.remark),
    }),
}))
vi.mock('../CreatedAgentNextSteps', () => ({
  CreatedAgentNextSteps: () => null,
}))

import CreateAgentPage from '../page'
import { LISTING_DRAFT_STORAGE_KEY, saveListingDraftPrefill } from '@/lib/listing-draft-prefill'

const DRAFT = {
  title: '口播稿代写助手',
  summary: '帮不会写文案的店主写口播稿',
  priceMinYuan: 99,
  priceMaxYuan: 299,
  priceBasis: '同类人工代写 200 元起',
  tags: ['口播'],
  copy: '一句话说清你的产品，剩下的交给我。',
  delivery: ['一版口播稿'],
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    React.createElement(QueryClientProvider, { client }, React.createElement(CreateAgentPage)),
  )
}

beforeEach(() => {
  window.sessionStorage.clear()
})

afterEach(() => cleanup())

describe('上架页 × 草案预填', () => {
  it('把草案带进名称/简介/价格/免费开关/备注，并提示核对', async () => {
    saveListingDraftPrefill(DRAFT)
    renderPage()

    const status = await screen.findByRole('status')
    expect(status.textContent).toContain('已带入总管生成的上架草案')
    const form = screen.getByTestId('form-state')
    expect(form.getAttribute('data-name')).toBe('口播稿代写助手')
    expect(form.getAttribute('data-description')).toBe('帮不会写文案的店主写口播稿')
    expect(form.getAttribute('data-price')).toBe('99')
    expect(form.getAttribute('data-is-free')).toBe('false')
    const remark = form.getAttribute('data-remark') ?? ''
    expect(remark).toContain('【发布文案】\n一句话说清你的产品，剩下的交给我。')
    expect(remark).toContain('【交付清单】\n1. 一版口播稿')
  })

  it('读完即清会话存储，避免下次新建被旧草案覆盖', async () => {
    saveListingDraftPrefill(DRAFT)
    renderPage()

    await screen.findByRole('status')
    expect(window.sessionStorage.getItem(LISTING_DRAFT_STORAGE_KEY)).toBeNull()
  })

  it('没有草案进来时不出现带入提示，表单保持默认空值', () => {
    renderPage()
    expect(screen.queryByRole('status')).toBeNull()
    const form = screen.getByTestId('form-state')
    expect(form.getAttribute('data-name')).toBe('')
    expect(form.getAttribute('data-price')).toBe('0')
    expect(form.getAttribute('data-is-free')).toBe('true')
  })

  it('「清空带入」把表单还原为空并收起提示', async () => {
    saveListingDraftPrefill(DRAFT)
    renderPage()
    await screen.findByRole('status')

    fireEvent.click(screen.getByRole('button', { name: '清空带入' }))
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull())
    const form = screen.getByTestId('form-state')
    expect(form.getAttribute('data-name')).toBe('')
    expect(form.getAttribute('data-remark')).toBe('')
    expect(form.getAttribute('data-price')).toBe('0')
    expect(form.getAttribute('data-is-free')).toBe('true')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
