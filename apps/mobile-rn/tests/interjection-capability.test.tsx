// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 队列条收口 RN 回归测试(2026-12-25):底部「打断并执行 / 模式切换」控件已移除,
// 新增队列标题与每条独立的「引导」按钮(Qoder 口径:点哪条才把哪条作为中途补充,
// 不再用全局「插话优先」模式分流);撤回/编辑仍保留,旧兼容 props 传入也不得渲染。
//
// 注:react-native mock 把 Pressable 渲染成 <button>;RN mock 的 t() 返回键名,
// 故断言走文本(键路径)。React DOM 会丢弃 testID,不按 testID 取元素。
import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'

vi.mock('../src/i18n', () => {
  const t = (key: string) => key
  return { useI18n: () => ({ t, locale: 'zh-CN', setLocale: async () => {} }) }
})

import { QueueInteractionBar } from '../src/components/ai/QueueInteractionBar'

const DENIED_INTERJECT = 'ai.pane.inputNotices.queue.denied.interject'
const DEGRADED = 'ai.pane.queueOps.degraded.runtimeNoInterject'
const FORBIDDEN = [
  'ai.pane.queueOps.interruptAndRun',
  'ai.pane.queueOps.mode.label',
  'ai.pane.queueOps.mode.steer',
  'ai.pane.queueOps.mode.queue',
]

describe('QueueInteractionBar 收口:不再渲染底部打断/模式控件', () => {
  const items = [{ id: 'sq-1', text: '补一条测试' }]

  const assertClean = (container: HTMLElement): void => {
    for (const key of FORBIDDEN) {
      expect(container.textContent).not.toContain(key)
    }
    expect(container.textContent).not.toContain(DENIED_INTERJECT)
    expect(container.textContent).not.toContain(DEGRADED)
    // 队列项本身与其撤回/编辑/引导动作仍保留
    expect(container.textContent).toContain('补一条测试')
    expect(container.textContent).toContain('ai.pane.queueOps.queueTitle')
    expect(container.textContent).toContain('ai.pane.queueOps.guide')
    expect(container.querySelector('[aria-label="ai.pane.queueOps.undo"]')).not.toBeNull()
    expect(container.querySelector('[aria-label="ai.pane.queueOps.edit"]')).not.toBeNull()
  }

  it('③ 传 true ⇒ 引导按钮逐条独立:点击只上抛被点条目的 id,旧打断/模式仍不渲染', () => {
    const onInterruptAndRun = vi.fn()
    const onModeChange = vi.fn()
    const onGuide = vi.fn()
    const { container } = render(
      <QueueInteractionBar
        items={items}
        streaming={true}
        mode="steer"
        runtimeSupportsInterjection={true}
        initiallyExpanded={true}
        onInterruptAndRun={onInterruptAndRun}
        onModeChange={onModeChange}
        onGuide={onGuide}
      />,
    )
    assertClean(container)
    const guide = Array.from(container.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('ai.pane.queueOps.guide'),
    )
    expect(guide).toBeTruthy()
    guide!.click()
    expect(onGuide).toHaveBeenCalledWith('sq-1')
    expect(onInterruptAndRun).not.toHaveBeenCalled()
    expect(onModeChange).not.toHaveBeenCalled()
  })

  it('① 不传 runtimeSupportsInterjection(声明缺失)⇒ 不出现打断/模式控件与降级句', () => {
    const onInterruptAndRun = vi.fn()
    const { container } = render(
      <QueueInteractionBar
        items={items}
        streaming={true}
        mode="steer"
        initiallyExpanded={true}
        onInterruptAndRun={onInterruptAndRun}
      />,
    )
    assertClean(container)
    expect(onInterruptAndRun).not.toHaveBeenCalled()
  })

  it('② 显式传 false ⇒ 同缺失:不出现打断/模式控件与降级句', () => {
    const { container } = render(
      <QueueInteractionBar
        items={items}
        streaming={true}
        mode="steer"
        runtimeSupportsInterjection={false}
        initiallyExpanded={true}
      />,
    )
    assertClean(container)
  })

  it('③ 传 true ⇒ 仍不渲染打断/模式控件,也不渲染降级句', () => {
    const onInterruptAndRun = vi.fn()
    const onModeChange = vi.fn()
    const { container } = render(
      <QueueInteractionBar
        items={items}
        streaming={true}
        mode="steer"
        runtimeSupportsInterjection={true}
        initiallyExpanded={true}
        onInterruptAndRun={onInterruptAndRun}
        onModeChange={onModeChange}
      />,
    )
    assertClean(container)
    expect(onInterruptAndRun).not.toHaveBeenCalled()
    expect(onModeChange).not.toHaveBeenCalled()
  })
})
