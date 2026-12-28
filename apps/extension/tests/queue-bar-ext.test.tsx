// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * D38 队列语义完整交互 — extension 端 QueueBar 渲染对账 + 装车证明(H18)。
 *
 * 两类判据:
 *   A. 渲染对账(真词表 oracle):mock 的 t 走 **真 mergeMessages(shared ⊕ extension)
 *      + translate**(与 src/i18n/index.tsx 同一条取词链),因此任何"取词回显键名"
 *      (键在本端消息面不可解析)都会让断言当场变红。
 *      · 默认折叠为一行「消息队列 N」,点击展开后按序看到队列项与轻量动作;
 *      · 多条才出现 ↑/↓ 重排箭头;流式中重排仍可用,不凭空出现 denied.reorder 拒绝行;
 *      · 不再展示旧重面板里的模式下拉、降级句与打断按钮;
 *      · 输出面任何位置都不得出现 "ai.pane." 原始键名。
 *   B. 装车证明(源级反查消费点,守门 57 "造好没装车"同型防线):
 *      ChatPage 必须 import 并渲染 QueueBar、必须经 lib/ext-queue-ops 派发队列动词;
 *      QueueBar 不得绕过适配器直接调共享判定函数;适配器必须真委托共享层七个入口。
 */
import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { ReactNode } from 'react'

// 真词表 oracle:与端内 src/i18n 完全同一条 mergeMessages + translate 链
vi.mock('../src/i18n', async () => {
  const { mergeMessages, translate } = await import('@ihui/i18n/loader')
  type Messages = Record<string, unknown>
  const shared = (await import('@ihui/i18n/messages/shared/zh-CN.json'))
    .default as unknown as Messages
  const ext = (await import('@ihui/i18n/messages/extension/zh-CN.json'))
    .default as unknown as Messages
  const messages = mergeMessages(shared, ext)
  return {
    useI18n: () => ({
      t: (key: string, params?: Record<string, string | number>) =>
        translate(messages, key, { fallback: messages, params }),
      locale: 'zh-CN' as const,
      setLocale: () => {},
    }),
  }
})

// ui-react 桶文件长期被并行会话改造(steer-notice 同法解耦):桩件透传全部属性,
// 被测对象是 QueueBar 自己的许可派发与词键渲染,不是 Button/Input 内部。
vi.mock('@ihui/ui-react', async () => {
  const { createElement } = await import('react')
  const passthrough =
    (tag: string) => (props: Record<string, unknown> & { children?: ReactNode }) =>
      createElement(tag, props)
  return {
    Button: passthrough('button'),
    Input: passthrough('input'),
    NativeSelect: passthrough('select'),
  }
})

import QueueBar from '../entrypoints/sidepanel/components/QueueBar'
import type { ExtQueueItem } from '../lib/ext-queue-ops'

// 与 packages/i18n/messages/extension/zh-CN.json 的 ai.pane.inputNotices.queue.denied.reorder 同值;
// 下方用例同时断言 markup 里**不出现**该键的字面量 ⇒ 这是"解析成功"而不是"回显键名"
const REORDER_DENIED_SENTENCE = '无法调整排队顺序'

const queueItems: ExtQueueItem[] = [
  { id: 'a', text: '第一条排队', createdAt: 1 },
  { id: 'b', text: '第二条排队', createdAt: 2 },
  { id: 'c', text: '第三条排队', createdAt: 3 },
]

function renderBar(over: Partial<React.ComponentProps<typeof QueueBar>> = {}) {
  return renderToStaticMarkup(
    <QueueBar
      items={queueItems}
      streaming={false}
      runtimeSupportsInterjection={false}
      mode="steer"
      onModeChange={() => {}}
      onReorder={() => {}}
      onUndo={() => {}}
      onEdit={() => {}}
      onInterruptAndRun={() => {}}
      {...over}
    />,
  )
}

describe('D38 QueueBar 渲染对账(真词表,禁回显键名)', () => {
  it('默认折叠:只渲染一行「消息队列 3」摘要与展开按钮,不渲染队列项与动作', () => {
    const markup = renderBar()
    expect(markup).toContain('data-testid="ext-queue-bar"')
    expect(markup).toContain('data-testid="ext-queue-toggle"')
    expect(markup).toContain('aria-expanded="false"')
    expect(markup).toContain('消息队列 3')
    expect(markup).not.toContain('第一条排队')
    expect(markup).not.toContain('ext-queue-up-a')
    expect(markup).not.toContain('ext-queue-undo-a')
  })

  it('展开后每行:单行正文 + 撤回/编辑图标按钮;多条时出现上下重排箭头;不再展示模式下拉与打断按钮', () => {
    const markup = renderBar({ initiallyExpanded: true })
    expect(markup).toContain('aria-expanded="true"')
    for (const text of ['第一条排队', '第二条排队', '第三条排队']) {
      expect(markup).toContain(text)
    }
    expect(markup).toContain('data-testid="ext-queue-up-a"')
    expect(markup).toContain('data-testid="ext-queue-down-a"')
    expect(markup).toContain('data-testid="ext-queue-undo-a"')
    expect(markup).toContain('data-testid="ext-queue-edit-a"')
    expect(markup).toContain('aria-label="上移"')
    expect(markup).toContain('aria-label="下移"')
    expect(markup).not.toContain('ext-queue-mode')
    expect(markup).not.toContain('ext-queue-interrupt')
    expect(markup).not.toContain('ext-queue-degraded')
  })

  it('单条队列不渲染重排箭头(无可调整顺序),仍保留撤回/编辑图标按钮', () => {
    const singleItem: ExtQueueItem = { id: 'a', text: '第一条排队', createdAt: 1 }
    const markup = renderBar({ items: [singleItem], initiallyExpanded: true })
    expect(markup).not.toContain('ext-queue-up-a')
    expect(markup).not.toContain('ext-queue-down-a')
    expect(markup).toContain('data-testid="ext-queue-undo-a"')
    expect(markup).toContain('data-testid="ext-queue-edit-a"')
  })

  it('流式中不锁重排:非队首项上移箭头仍可用,不渲染 denied.reorder', () => {
    const markup = renderBar({ streaming: true, initiallyExpanded: true })
    expect(markup).not.toContain('ext-queue-denied-reorder')
    expect(markup).not.toContain(REORDER_DENIED_SENTENCE)
    expect(markup).not.toContain('ai.pane.inputNotices')
    expect(markup).toMatch(/aria-disabled="false"[^>]*data-testid="ext-queue-up-b"/)
  })

  it('任何渲染分支都不得把词键原样打给用户', () => {
    for (const markup of [
      renderBar(),
      renderBar({ initiallyExpanded: true }),
      renderBar({ streaming: true, initiallyExpanded: true }),
      renderBar({ mode: 'queue', initiallyExpanded: true }),
    ]) {
      expect(markup).not.toContain('ai.pane.')
    }
  })
})

describe('D38 装车证明(消费点反查,防"造好没装车")', () => {
  const root = resolve(__dirname, '..')
  const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')
  const chatPage = read('entrypoints/sidepanel/pages/ChatPage.tsx')
  const queueBar = read('entrypoints/sidepanel/components/QueueBar.tsx')
  const adapter = read('lib/ext-queue-ops.ts')

  it('ChatPage 必须 import 并渲染 QueueBar,且队列动词经端内适配器派发', () => {
    expect(chatPage).toContain("import QueueBar from '../components/QueueBar'")
    expect(chatPage).toContain('<QueueBar')
    expect(chatPage).toContain("from '../../../lib/ext-queue-ops'")
    // 五动词消费点逐一在场
    expect(chatPage).toContain('extReorderQueue(')
    expect(chatPage).toContain('extRemoveQueueItem(')
    expect(chatPage).toContain('extEditQueueItem(')
    expect(chatPage).toContain('extInterruptRunPlan(')
    expect(chatPage).toContain('handleModeChange')
    // 打断走 W2 既有 abort 通道,不新建第二种停流语义
    expect(chatPage).toContain('abortRef.current?.abort()')
  })

  it('QueueBar 只经适配器取判据,不得绕过端内唯一出口直调共享判定函数', () => {
    expect(queueBar).toContain("from '../../../lib/ext-queue-ops'")
    expect(queueBar).toContain('extQueueInteractionAllowed(')
    expect(queueBar).toContain('extDeniedNoticeKey(')
    // 折叠轻量形态:保留折叠头,不再渲染旧重面板里的模式下拉与打断按钮
    expect(queueBar).toContain('data-queue-toggle')
    expect(queueBar).not.toContain('ext-queue-mode')
    expect(queueBar).not.toContain('ext-queue-interrupt')
    // 判定入口一个都不允许在组件里直调(那是第二套消费面,许可门必须单点)
    for (const banned of [
      'queueInteractionPerms(',
      'interactionAllowed(',
      'reorderQueue(',
      'applyQueueEdit(',
      'interruptPlan(',
    ]) {
      expect(queueBar).not.toContain(banned)
    }
  })

  it('适配器必须真委托共享层七个判据入口(端内零第二套判定)', () => {
    expect(adapter).toContain("from '@ihui/shared/chat/queue-interactions'")
    expect(adapter).toContain("from '@ihui/shared/chat/input-notices'")
    for (const delegated of [
      'queueInteractionPerms(',
      'interactionAllowed(',
      'reorderQueue(',
      'applyQueueEdit(',
      'interruptPlan(',
      'effectiveMode(',
      'isFollowUpMode(',
    ]) {
      expect(adapter).toContain(delegated)
    }
    // 队列项形状复用共享类型,不在端内重定义
    expect(adapter).toContain('type ExtQueueItem = EditableQueueItem')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
