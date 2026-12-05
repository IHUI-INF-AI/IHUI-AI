// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import path from 'node:path'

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
    // 只能出现一次:面板有多条渲染分支(浮窗/侧栏/多窗格),同一段 JSX 被复制到两处
    // 就会在界面上出现两条一模一样的感知条。
    const rendered = src.match(/<PageAssistChip\b/g) ?? []
    expect(rendered.length, '感知条在面板里出现了不止一次').toBe(1)
  })

  // 这一条是给"反复被合并吃掉"上锁:en 包里的 aiChat.pageAssist 在历史上被删过两次
  // (8daf86141 改版本号时顺手回退、5413eaca5 改实时用量时又回退一次),每次都是与 i18n
  // 无关的提交在解决冲突时把整块吃掉。next-intl 对缺失消息默认抛错 ⇒ 英文环境下
  // AI 面板整块渲染失败,不是少一行字。谁再删,这里立刻红。
  it('五语言都有 aiChat.pageAssist 两句,缺一句英文面板就崩', () => {
    const root = path.resolve(process.cwd(), '../../packages/i18n/messages/web')
    for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
      const raw = readFileSync(path.join(root, `${locale}.json`), 'utf8')
      const node = (JSON.parse(raw) as { aiChat?: { pageAssist?: Record<string, string> } })
        .aiChat?.pageAssist
      expect(node, `${locale}.json 缺 aiChat.pageAssist`).toBeTruthy()
      expect(node?.looking, `${locale}.json 缺 looking`).toMatch(/\{page\}/)
      expect(node?.analyze, `${locale}.json 缺 analyze`).toBeTruthy()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
