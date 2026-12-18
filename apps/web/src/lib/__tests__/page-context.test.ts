// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'

import {
  buildPageAssistPrompt,
  collectPageContext,
  entityIdFromPath,
  pageNameFromPath,
} from '@/lib/page-context'

function docFrom(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html')
}

describe('pageNameFromPath', () => {
  it('精确命中业务路由', () => {
    expect(pageNameFromPath('/')).toBe('首页')
    expect(pageNameFromPath('/settings/devices')).toBe('设备与派单')
    expect(pageNameFromPath('/orders')).toBe('订单')
  })

  it('管理台子路由按最长前缀归到对应页名,公告等新登记路由可命中', () => {
    // 2026-12-05 共享词典已细化到 /admin/system/tasks,深子页取更精确的页名;未登记目录回落管理台
    expect(pageNameFromPath('/admin/system/tasks/log/today')).toBe('系统任务')
    expect(pageNameFromPath('/admin/system/unknown/x')).toBe('管理台')
    expect(pageNameFromPath('/news/announcements')).toBe('公告')
    expect(pageNameFromPath('/news/announcements/abc12345')).toBe('公告')
  })

  it('动态段不当作页名,退回上一段的名字', () => {
    expect(pageNameFromPath('/orders/123')).toBe('订单')
    expect(pageNameFromPath('/chat/8f14e45f-ceea-467f-a1b2-abcdef123456')).toBe('AI 对话')
  })

  it('未知路由退化为可读末段', () => {
    expect(pageNameFromPath('/some-new-page')).toBe('some new page')
  })
})

describe('entityIdFromPath', () => {
  it('详情页取记录 ID,列表页与普通路径不取', () => {
    expect(entityIdFromPath('/orders/12345')).toBe('12345')
    expect(entityIdFromPath('/chat/8f14e45f-ceea-467f-a1b2-abcdef123456')).toBe(
      '8f14e45f-ceea-467f-a1b2-abcdef123456',
    )
    expect(entityIdFromPath('/admin/users/123')).toBe('123')
    expect(entityIdFromPath('/orders')).toBeNull()
    expect(entityIdFromPath('/settings/devices')).toBeNull()
    expect(entityIdFromPath('/some-new-page')).toBeNull()
  })

  it('详情页上下文带记录 ID,提示词要求直接用它查', () => {
    const ctx = collectPageContext('/orders/12345', docFrom('<main><h1>订单详情</h1></main>'), '')
    expect(ctx.entityId).toBe('12345')
    expect(buildPageAssistPrompt(ctx)).toContain('当前页面记录 ID:12345')
  })
})

describe('collectPageContext', () => {
  it('读取 main 内标题与页面可见提示', () => {
    const doc = docFrom(
      '<html><body><main><h1>我的订单</h1><div role="alert">支付失败,请重试</div></main></body></html>',
    )
    const ctx = collectPageContext('/orders', doc, '?page=2&q=%E5%BE%85%E4%BB%98%E6%AC%BE')
    expect(ctx.pageName).toBe('订单')
    expect(ctx.heading).toBe('我的订单')
    expect(ctx.alert).toBe('支付失败,请重试')
    expect(ctx.query).toEqual({ page: '2', q: '待付款' })
  })

  it('敏感查询参数一律不进上下文', () => {
    const ctx = collectPageContext(
      '/callback',
      docFrom('<main></main>'),
      '?token=secret-token&code=abc&auth=1&tab=orders',
    )
    expect(ctx.query).toEqual({ tab: 'orders' })
    expect(JSON.stringify(ctx)).not.toContain('secret-token')
    expect(JSON.stringify(ctx)).not.toContain('abc')
  })

  it('长文本截断,不把整页塞进提示词', () => {
    const long = 'x'.repeat(600)
    const ctx = collectPageContext('/orders', docFrom(`<main><h1>${long}</h1></main>`), '')
    expect(ctx.heading?.endsWith('…')).toBe(true)
    expect(ctx.heading?.length).toBeLessThan(140)
  })
})

describe('管理台子页页名', () => {
  it('子页命中细化名,带记录 ID 也认', () => {
    expect(pageNameFromPath('/admin/users')).toBe('用户管理')
    expect(pageNameFromPath('/admin/users/12345')).toBe('用户管理')
    expect(pageNameFromPath('/admin/distribution')).toBe('分销中心')
  })

  it('第二批自动提取的页名(词条/页内标题)可命中', () => {
    // 2026-12-05 第二批 160 条:来源是 zh-CN.json 的 admin.<ns>.title 或页内 h1。
    expect(pageNameFromPath('/admin/ai-feed')).toBe('AI 资讯采集健康看板')
    expect(pageNameFromPath('/admin/distribution/orders')).toBe('分销订单')
    expect(pageNameFromPath('/admin/edu/course/audit')).toBe('课程审核')
    expect(pageNameFromPath('/admin/edu/student')).toBe('学员管理')
  })

  it('深子页走最长前缀,不会退成"管理台"', () => {
    expect(pageNameFromPath('/admin/edu/course/audit/some-id')).toBe('课程审核')
  })

  it('模型中转站与人事域逐页有名', () => {
    expect(pageNameFromPath('/admin/relay')).toBe('模型中转站')
    expect(pageNameFromPath('/admin/relay/account-pool')).toBe('账号池管理')
    expect(pageNameFromPath('/admin/relay/logs/2026-12-05')).toBe('调用日志')
    expect(pageNameFromPath('/admin/hr-data')).toBe('人事数据')
  })
})

describe('buildPageAssistPrompt', () => {
  it('带页面名/路径/标题/错误,并要求缺数据去查工具', () => {
    const ctx = collectPageContext(
      '/orders',
      docFrom('<main><h1>我的订单</h1><div role="alert">网络错误</div></main>'),
      '?page=1',
    )
    const prompt = buildPageAssistPrompt(ctx)
    expect(prompt).toContain('「订单」')
    expect(prompt).toContain('/orders')
    expect(prompt).toContain('我的订单')
    expect(prompt).toContain('网络错误')
    expect(prompt).toContain('不要凭页面名字猜')
    expect(prompt).toContain('最多 3 步')
  })

  it('无标题无提示时不留空壳句子', () => {
    const ctx = collectPageContext('/assets', docFrom('<main></main>'), '')
    const prompt = buildPageAssistPrompt(ctx)
    expect(prompt).toContain('「资产」')
    expect(prompt).not.toContain('页面标题:')
    expect(prompt).not.toContain('正在显示的提示或错误:')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
