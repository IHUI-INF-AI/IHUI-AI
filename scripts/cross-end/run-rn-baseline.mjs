#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 登录换票 + 跑 RN 十旅程审计。账号与端口全部可用环境变量覆盖。
//
//   IHUI_RN_BASE=http://127.0.0.1:8892 \
//   IHUI_RN_OUT=... \
//   node scripts/cross-end/run-rn-baseline.mjs
const apiBase = (process.env.IHUI_API_BASE || 'http://127.0.0.1:8802').replace(/\/$/, '')
const base = (process.env.IHUI_RN_BASE || 'http://127.0.0.1:8892').replace(/\/$/, '')
const account = process.env.IHUI_AUDIT_ACCOUNT || 'reviewer'
const password = process.env.IHUI_AUDIT_PASSWORD || 'Ihui@2026'

<<<<<<< HEAD:scripts/cross-end/run-rn-baseline.mjs
const res = await fetch(`${apiBase}/api/auth/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ account, password }),
=======
import { buildPageAssistPrompt } from './page-assist'

describe('buildPageAssistPrompt', () => {
  it('带页面名、路由、标题与可见提示', () => {
    const prompt = buildPageAssistPrompt({
      pageName: '订单',
      pathname: '/orders',
      heading: '我的订单',
      alert: '支付失败,请重试',
      query: { page: '2' },
    })
    expect(prompt).toContain('「订单」')
    expect(prompt).toContain('(/orders)')
    expect(prompt).toContain('页面标题:我的订单')
    expect(prompt).toContain('page=2')
    expect(prompt).toContain('支付失败,请重试')
    expect(prompt).toContain('最多 3 步')
    expect(prompt).toContain('不要凭页面名字猜')
  })

  it('带记录 ID 时要求直接用它查,不反问', () => {
    const prompt = buildPageAssistPrompt({
      pageName: '订单',
      pathname: '/orders/12345',
      entityId: '12345',
    })
    expect(prompt).toContain('当前页面记录 ID:12345')
    expect(prompt).toContain('不要另问我 ID')
  })

  it('没有路由/筛选时不留空壳', () => {
    const prompt = buildPageAssistPrompt({ pageName: '钱包' })
    expect(prompt).toContain('「钱包」页面')
    expect(prompt).not.toContain('(/')
    expect(prompt).not.toContain('当前筛选/查询:')
    expect(prompt).not.toContain('页面标题:')
  })
>>>>>>> origin/main:packages/shared/src/chat/page-assist.test.ts
})
const body = await res.json()
if (!res.ok || !body?.data?.accessToken) throw new Error(`login failed: ${res.status}`)

process.env.IHUI_RN_BASE = base
process.env.IHUI_RN_TOKEN = body.data.accessToken
process.env.IHUI_RN_REFRESH_TOKEN = body.data.refreshToken
process.env.IHUI_RN_USER = JSON.stringify(body.data.user)

await import('./audit-rn-journeys.mjs')
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
