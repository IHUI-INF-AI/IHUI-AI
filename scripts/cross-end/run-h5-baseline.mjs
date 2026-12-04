#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 登录换票 + 跑小程序 Taro H5 十旅程审计。账号与端口全部可用环境变量覆盖。
//
//   IHUI_H5_BASE=http://127.0.0.1:8900 \
//   IHUI_H5_OUT=... \
//   node scripts/cross-end/run-h5-baseline.mjs
const apiBase = (process.env.IHUI_API_BASE || 'http://127.0.0.1:8802').replace(/\/$/, '')
const base = (process.env.IHUI_H5_BASE || 'http://127.0.0.1:8900').replace(/\/$/, '')
const account = process.env.IHUI_AUDIT_ACCOUNT || 'reviewer'
const password = process.env.IHUI_AUDIT_PASSWORD || 'Ihui@2026'

<<<<<<< HEAD:scripts/cross-end/run-h5-baseline.mjs
const res = await fetch(`${apiBase}/api/auth/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ account, password }),
=======
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

const routeState = vi.hoisted(() => ({ pathname: '/orders' }))

vi.mock('next/navigation', () => ({
  usePathname: () => routeState.pathname,
}))

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, string | number>) => {
    if (key === 'pageAssist.looking') return `AI 正在看:${values?.page ?? ''}`
    if (key === 'pageAssist.analyze') return '分析本页'
    return key
  },
}))

import { PageAssistChip } from '@/components/ai/page-assist-chip'

afterEach(cleanup)

describe('PageAssistChip', () => {
  it('把当前路由名摆在面板上', () => {
    render(<PageAssistChip onAnalyze={() => undefined} />)
    const chip = screen.getByTestId('page-assist-chip')
    expect(chip.getAttribute('data-page')).toBe('/orders')
    expect(chip.textContent).toContain('AI 正在看:订单')
    expect(screen.getByTestId('page-assist-analyze').textContent).toBe('分析本页')
  })

  it('点击后交出的提示词带页面名与路径', () => {
    const onAnalyze = vi.fn()
    render(<PageAssistChip onAnalyze={onAnalyze} />)
    fireEvent.click(screen.getByTestId('page-assist-analyze'))
    expect(onAnalyze).toHaveBeenCalledTimes(1)
    const prompt = onAnalyze.mock.calls[0]?.[0] as string
    expect(prompt).toContain('「订单」')
    expect(prompt).toContain('/orders')
    expect(prompt).toContain('不要凭页面名字猜')
  })

  it('详情页把记录号一起摆出来,用户能确认看的是哪一条', () => {
    routeState.pathname = '/orders/12345'
    render(<PageAssistChip onAnalyze={() => undefined} />)
    expect(screen.getByTestId('page-assist-chip').textContent).toContain('AI 正在看:订单 #12345')
    routeState.pathname = '/orders'
  })

  it('AI 面板已接线:渲染感知条并把提示词写进输入框草稿', () => {
    const src = readFileSync(
      path.resolve(process.cwd(), 'src/components/ai/ai-side-panel.tsx'),
      'utf8',
    )
    expect(src).toContain("import { PageAssistChip } from '@/components/ai/page-assist-chip'")
    expect(src).toContain('<PageAssistChip')
    expect(src).toContain('useChatStore.setState({ draftInput: prompt })')
  })
>>>>>>> origin/main:apps/web/src/components/ai/__tests__/page-assist-chip.test.tsx
})
const body = await res.json()
if (!res.ok || !body?.data?.accessToken) throw new Error(`login failed: ${res.status}`)

process.env.IHUI_H5_BASE = base
process.env.IHUI_H5_TOKEN = body.data.accessToken
process.env.IHUI_H5_REFRESH_TOKEN = body.data.refreshToken
process.env.IHUI_H5_USER = JSON.stringify(body.data.user)

await import('./audit-h5-journeys.mjs')
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
