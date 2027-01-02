// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 空态平台口号契约(2026-12-01 立)
 *
 * 口径:欢迎空态(emptyKind=welcome)在提示文案下方多一行平台口号
 * 「智汇AI · 不止于办公」;锚点失败等异常空态不传 brandSlogan,不冒品牌话术。
 * 本文件只钉 EmptyState 的渲染闸;「只在 welcome 传」在 MessageList 一处裁决。
 */
import { afterEach, describe, it, expect, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { ChatEmptyState, emptyStateLayout } from '../../ChatEmptyState'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

afterEach(cleanup)

const BASE = {
  emptyTitle: '开始新的任务',
  emptyHint: '在下方输入消息，与 AI 开始任务',
  t: (key: string) => key,
}

describe('ChatEmptyState · 平台口号', () => {
  it('brandSlogan 存在时渲染口号', () => {
    render(<ChatEmptyState {...BASE} brandSlogan="智汇AI · 不止于办公" showTemplates={false} />)
    expect(screen.getByRole('img', { name: '智汇AI · 不止于办公' })).toBeTruthy()
  })

  it('未传 brandSlogan 时不渲染口号(异常空态不冒品牌话术)', () => {
    render(<ChatEmptyState {...BASE} showTemplates={false} />)
    expect(screen.queryByRole('img', { name: '智汇AI · 不止于办公' })).toBeNull()
  })

  it('通用空态不渲染总结/翻译/解释/代码/润色五个提示词按钮', () => {
    render(<ChatEmptyState {...BASE} onTemplateSelect={() => {}} />)
    for (const label of ['总结', '翻译', '解释', '代码', '润色']) {
      expect(screen.queryByRole('button', { name: label })).toBeNull()
    }
  })
})

/**
 * 空态三档布局(2026-12-10):88% 浮窗的消息区约 700 高,纯居中会让上下各留 180px 空洞,
 * 欢迎块改贴上方 10% 起步;矮容器仍居中,360 档仍 compact。
 */
describe('ChatEmptyState · 高度三档布局', () => {
  it('矮容器(360)→ compact,隐去吉祥物档', () => {
    expect(emptyStateLayout(360)).toEqual({ compact: false, tall: false, padTop: 0 })
    expect(emptyStateLayout(300)).toEqual({ compact: true, tall: false, padTop: 0 })
  })

  it('常规高度(600)→ 仍居中', () => {
    expect(emptyStateLayout(600)).toEqual({ compact: false, tall: false, padTop: 0 })
  })

  it('高容器(700 / 880)→ tall,上边距取 10%', () => {
    expect(emptyStateLayout(700)).toEqual({ compact: false, tall: true, padTop: 70 })
    expect(emptyStateLayout(880)).toEqual({ compact: false, tall: true, padTop: 88 })
  })

  it('取不到高度(NaN / 0)→ 走居中,不擅自上移', () => {
    expect(emptyStateLayout(Number.NaN)).toEqual({ compact: false, tall: false, padTop: 0 })
    expect(emptyStateLayout(0)).toEqual({ compact: false, tall: false, padTop: 0 })
  })
})

/** 2026-12-22：总管开屏（今日总账 + 欢迎语）在中等高度下要走紧凑富内容档，别把正文裁半行。 */
describe('ChatEmptyState · denseExtra 富内容档', () => {
  it('denseExtra + extra 时挂 ihui-empty-rich 类', () => {
    const { container } = render(
      <ChatEmptyState {...BASE} showTemplates={false} denseExtra extra={<div>富内容</div>} />,
    )
    expect(container.querySelector('[data-testid="empty-state-box"]')?.className).toContain(
      'ihui-empty-rich',
    )
  })

  it('不传 denseExtra 时不挂类，其他调用方样式不受影响', () => {
    const { container } = render(
      <ChatEmptyState {...BASE} showTemplates={false} extra={<div>富内容</div>} />,
    )
    expect(container.querySelector('[data-testid="empty-state-box"]')?.className).not.toContain(
      'ihui-empty-rich',
    )
  })

  it('加载中即使传了 denseExtra 也不挂类（保留加载态原有装饰）', () => {
    const { container } = render(
      <ChatEmptyState
        {...BASE}
        isLoading
        loadingLabel="加载中"
        showTemplates={false}
        denseExtra
        extra={<div>富内容</div>}
      />,
    )
    expect(container.querySelector('[data-testid="empty-state-box"]')?.className).not.toContain(
      'ihui-empty-rich',
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
