// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * QueueInteractionBar(mobile-rn) D38 收口组件测试
 *
 * 覆盖三条链路:
 * 1. 折叠条:默认只显示一行「消息队列 N」,点击头部展开后看到队列项与轻量动作;
 * 2. 流式中重排允许(队列等待中允许改序,不再被许可门锁死),不渲染 denied 提示;
 * 3. 队列条收口:「打断并执行」入口不再渲染,即使传入回调也不会触发或产生插话拒因。
 *
 * 注:react-native mock 把 Pressable 渲染成 <button>(onPress→onClick),
 * mock 把 accessibilityLabel 归一成 aria-label;RN mock 渲染的 t() 返回键名,断言键路径。
 * '@ihui/shared/chat/*' 走 vitest.config 真实源码别名,无需 mock —— 测的就是真相源。
 */
import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent } from '@testing-library/react'

vi.mock('../src/i18n', () => {
  const t = (key: string) => key
  return { useI18n: () => ({ t, locale: 'zh-CN', setLocale: async () => {} }) }
})

import { QueueInteractionBar } from '../src/components/ai/QueueInteractionBar'

const twoItems = [
  { id: 'sq-1', text: '第一条' },
  { id: 'sq-2', text: '第二条' },
]

describe('QueueInteractionBar 折叠条与流式中重排(D38 收口:不静默吞)', () => {
  it('默认折叠:只渲染头部摘要,点击展开后显示队列项与轻量图标动作', () => {
    const { container } = render(
      <QueueInteractionBar items={twoItems} streaming={false} mode="queue" onGuide={vi.fn()} />,
    )
    expect(container.textContent).toContain('ai.pane.queueOps.queueTitle')
    expect(container.textContent).not.toContain('第一条')
    const toggle = container.querySelector('[aria-label="ai.pane.queueOps.expandQueue"]')
    expect(toggle).not.toBeNull()
    fireEvent.click(toggle!)
    expect(container.textContent).toContain('第一条')
    expect(container.querySelector('[aria-label="ai.pane.queueOps.guideAria"]')).not.toBeNull()
    expect(container.querySelector('[aria-label="ai.pane.queueOps.undo"]')).not.toBeNull()
    expect(container.querySelector('[aria-label="ai.pane.queueOps.edit"]')).not.toBeNull()
  })

  it('流式中按重排(非边界)→ 直接上抛 onReorder,不渲染 denied 提示(流式不锁重排)', () => {
    const onReorder = vi.fn()
    const { container } = render(
      <QueueInteractionBar
        items={twoItems}
        streaming={true}
        mode="queue"
        initiallyExpanded={true}
        onReorder={onReorder}
      />,
    )
    const downButtons = Array.from(
      container.querySelectorAll('[aria-label="ai.pane.queueOps.reorderAria"]'),
    )
    // 每条两个按钮(↑/↓):第 0 条 ↓ 是第 2 个
    fireEvent.click(downButtons[1]!)
    expect(onReorder).toHaveBeenCalledWith(0, 1)
    expect(container.textContent).not.toContain('ai.pane.inputNotices.queue.denied.reorder')
  })

  it('非流式按重排(非边界)→ 直接上抛 onReorder,不渲染 denied 提示', () => {
    const onReorder = vi.fn()
    const { container } = render(
      <QueueInteractionBar
        items={twoItems}
        streaming={false}
        mode="queue"
        initiallyExpanded={true}
        onReorder={onReorder}
      />,
    )
    const downButtons = Array.from(
      container.querySelectorAll('[aria-label="ai.pane.queueOps.reorderAria"]'),
    )
    fireEvent.click(downButtons[1]!)
    expect(onReorder).toHaveBeenCalledWith(0, 1)
    expect(container.textContent).not.toContain('ai.pane.inputNotices.queue.denied.reorder')
  })

  it('队列条不再渲染「打断并执行」入口(传入回调也不出现、不触发、不出插话拒因)', () => {
    const onInterruptAndRun = vi.fn()
    const { container } = render(
      <QueueInteractionBar
        items={[{ id: 'sq-1', text: '补一条测试' }]}
        streaming={true}
        mode="steer"
        initiallyExpanded={true}
        onInterruptAndRun={onInterruptAndRun}
      />,
    )
    expect(container.textContent).not.toContain('ai.pane.queueOps.interruptAndRun')
    expect(container.textContent).not.toContain('ai.pane.queueOps.mode.')
    expect(container.textContent).not.toContain('ai.pane.inputNotices.queue.denied.interject')
    expect(onInterruptAndRun).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
