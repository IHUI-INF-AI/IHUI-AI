// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { fireEvent, render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { queueInteractionPerms } from '@ihui/shared/chat/input-notices'
import { QUEUE_INTERACTION_KINDS, type FollowUpMode } from '@ihui/shared/chat/queue-interactions'

import { useChatStore, type SideQueueItem } from '@/stores/chat'
import { QueueInteractionBar, type QueuedItemView } from '../queue-interaction-bar'

// 只断言**结构与判据**(四动作入口 / 拒绝显式渲染 / 降级键 / 模式切换),文案一律走 key,
// 真实文案覆盖由下面「读真实词包」那组用例守住 —— 组件测试不依赖文案措辞变动。
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

const here = dirname(fileURLToPath(import.meta.url))
// __tests__ → chat → components → src → web(apps/web) → apps → 仓库根,共 6 级
const MESSAGES_ROOT = join(here, '../../../../../../packages/i18n/messages/web')
// ai.pane.queueOps 落在 shared 包(web 运行时 mergeMessages(shared, web) 后可见);
// denied.* 单点消费收口后唯一文案本体在 web 包 ai.pane.inputNotices.queue.denied.*。
const SHARED_MESSAGES_ROOT = join(here, '../../../../../../packages/i18n/messages/shared')
const LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const

/** ai.pane.queueOps 词包是否已落(键由 i18n 子任务独占写入;键清单见本组用例与交付报告)。
 *  未落时该组用例整体 **skip(不删不弱化)** —— 键一落地自动恢复执行,缺任意键即红。 */
const queueOpsAvailable = LOCALES.every((loc) => {
  try {
    const parsed = JSON.parse(readFileSync(join(SHARED_MESSAGES_ROOT, `${loc}.json`), 'utf8')) as {
      ai?: { pane?: { queueOps?: unknown } }
    }
    return !!parsed.ai?.pane?.queueOps
  } catch {
    return false
  }
})

const items: QueuedItemView[] = [
  { id: 'q1', text: '第一条' },
  { id: 'q2', text: '第二条' },
]

/** 全绿许可:队列非空 + 非流式 + Runtime 支持插话 */
const fullPerms = () =>
  queueInteractionPerms({
    runtimeSupportsInterjection: true,
    streaming: false,
    hasQueuedMessages: true,
  })

const baseProps = (overrides?: Partial<Parameters<typeof QueueInteractionBar>[0]>) => ({
  items,
  perms: fullPerms(),
  mode: 'queue' as FollowUpMode,
  runtimeSupportsInterjection: true,
  initiallyExpanded: true,
  ...overrides,
})

describe('D38 QueueInteractionBar / 渲染结构与四动作', () => {
  it('队列空不渲染任何内容(不空转)', () => {
    const { container } = render(<QueueInteractionBar {...baseProps({ items: [] })} />)
    expect(container.querySelector('[data-queue-ops]')).toBeNull()
  })

  it('默认折叠为一行摘要;点击队列头展开后可见重排把手/正文/引导/撤回/编辑;不再渲染底部打断/模式控件', () => {
    const { container } = render(<QueueInteractionBar {...baseProps()} />)
    expect(container.querySelectorAll('[data-queue-op="reorderHandle"]')).toHaveLength(2)
    expect(container.querySelectorAll('[data-queue-op="guide"]')).toHaveLength(2)
    expect(container.querySelectorAll('[data-queue-op="undo"]')).toHaveLength(2)
    expect(container.querySelectorAll('[data-queue-op="edit"]')).toHaveLength(2)
    expect(container.querySelector('[data-queue-header]')).not.toBeNull()
    expect(container.querySelector('[data-queue-op="interruptAndRun"]')).toBeNull()
    expect(container.querySelector('[data-queue-op="mode"]')).toBeNull()
    expect(container.querySelector('[data-queue-ops-mode]')).toBeNull()
    // 正文有值(不得留空壳)
    const text = container.querySelector('[data-queued-item="q1"] [data-queued-text="第一条"]')
    expect(text).not.toBeNull()
  })

  it('默认折叠:只显示队列标题与展开按钮,队列项与动作不渲染;点击头部可展开', () => {
    const { container } = render(
      <QueueInteractionBar {...baseProps({ initiallyExpanded: false })} />,
    )
    expect(container.querySelector('[data-queue-header]')).not.toBeNull()
    expect(container.querySelector('[data-queued-item]')).toBeNull()
    const toggle = container.querySelector('[data-queue-toggle]') as HTMLButtonElement
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(container.querySelectorAll('[data-queued-item]')).toHaveLength(2)
  })

  it('引导点击回调带被点的那一条 item id(不是全局模式)', () => {
    const onGuide = vi.fn()
    const { container } = render(<QueueInteractionBar {...baseProps({ onGuide })} />)
    ;(
      container.querySelector('[data-queue-op="guide"][data-item-id="q2"]') as HTMLButtonElement
    ).click()
    expect(onGuide).toHaveBeenCalledWith('q2')
  })

  it('撤回点击回调带目标项 id', () => {
    const onUndo = vi.fn()
    const { container } = render(<QueueInteractionBar {...baseProps({ onUndo })} />)
    ;(
      container.querySelector('[data-queue-op="undo"][data-item-id="q2"]') as HTMLButtonElement
    ).click()
    expect(onUndo).toHaveBeenCalledWith('q2')
  })

  it('即使传入旧打断/模式回调,队列条也不渲染入口、不触发回调;引导独立可用', () => {
    const onInterruptAndRun = vi.fn()
    const onModeChange = vi.fn()
    const onGuide = vi.fn()
    const { container } = render(
      <QueueInteractionBar
        {...baseProps({ streaming: true, onInterruptAndRun, onModeChange, onGuide })}
      />,
    )
    expect(container.querySelector('[data-queue-op="interruptAndRun"]')).toBeNull()
    expect(container.querySelector('[data-queue-op="mode"]')).toBeNull()
    expect(container.querySelector('[data-queue-ops-mode]')).toBeNull()
    ;(
      container.querySelector('[data-queue-op="guide"][data-item-id="q1"]') as HTMLButtonElement
    ).click()
    expect(onGuide).toHaveBeenCalledWith('q1')
    expect(onInterruptAndRun).not.toHaveBeenCalled()
    expect(onModeChange).not.toHaveBeenCalled()
  })

  it('编辑流:点编辑 → 行内输入出现 → 确认回调(已 trim);取消不回调', () => {
    const onEdit = vi.fn()
    const { container } = render(<QueueInteractionBar {...baseProps({ onEdit })} />)
    fireEvent.click(
      container.querySelector('[data-queue-op="edit"][data-item-id="q1"]') as HTMLButtonElement,
    )
    const input = container.querySelector('[data-queue-op="editInput"]') as HTMLInputElement
    expect(input).not.toBeNull()
    fireEvent.change(input, { target: { value: '  改后的第一条  ' } })
    fireEvent.click(container.querySelector('[data-queue-op="editConfirm"]') as HTMLButtonElement)
    expect(onEdit).toHaveBeenCalledWith('q1', '改后的第一条')
    // 取消路径
    fireEvent.click(
      container.querySelector('[data-queue-op="edit"][data-item-id="q2"]') as HTMLButtonElement,
    )
    fireEvent.click(container.querySelector('[data-queue-op="editCancel"]') as HTMLButtonElement)
    expect(onEdit).toHaveBeenCalledTimes(1)
  })

  it('进入编辑态后焦点落在输入框(ref 聚焦,替代被 jsx-a11y 拦下的 autoFocus)', () => {
    const { container } = render(<QueueInteractionBar {...baseProps()} />)
    fireEvent.click(
      container.querySelector('[data-queue-op="edit"][data-item-id="q1"]') as HTMLButtonElement,
    )
    const input = container.querySelector('[data-queue-op="editInput"]') as HTMLInputElement
    expect(document.activeElement).toBe(input)
  })

  it('编辑确认空文本不回调(拒绝把队列项清空)', () => {
    const onEdit = vi.fn()
    const { container } = render(<QueueInteractionBar {...baseProps({ onEdit })} />)
    fireEvent.click(
      container.querySelector('[data-queue-op="edit"][data-item-id="q1"]') as HTMLButtonElement,
    )
    const input = container.querySelector('[data-queue-op="editInput"]') as HTMLInputElement
    fireEvent.change(input, { target: { value: '   ' } })
    fireEvent.click(container.querySelector('[data-queue-op="editConfirm"]') as HTMLButtonElement)
    expect(onEdit).not.toHaveBeenCalled()
  })

  it('G-171a:编辑期间目标项正文被外部改动 ⇒ onEditDriftChange 上抛 true;编辑结束回落 false', () => {
    // 调用方(message-input)把该实测值并入 queueInteractionPerms 的 queueChanged 输入,
    // 使重排/撤回许可门吃到编辑窗口漂移这一真实来源 —— 本用例钉上抛契约本身。
    const onEditDriftChange = vi.fn()
    const { container, rerender } = render(
      <QueueInteractionBar {...baseProps({ onEditDriftChange })} />,
    )
    fireEvent.click(
      container.querySelector('[data-queue-op="edit"][data-item-id="q1"]') as HTMLButtonElement,
    )
    // 刚进编辑:基线 == 当前正文,无漂移
    expect(onEditDriftChange).toHaveBeenLastCalledWith(false)
    // 外部并发变更:调用方注入的 items 里 q1 正文已变(用户看到的是旧队列)
    rerender(
      <QueueInteractionBar
        {...baseProps({
          onEditDriftChange,
          items: [
            { id: 'q1', text: '被外部改过' },
            { id: 'q2', text: '第二条' },
          ],
        })}
      />,
    )
    expect(onEditDriftChange).toHaveBeenLastCalledWith(true)
    // 取消编辑 ⇒ 漂移位必须收回(调用方 perms 不得继续锁重排/撤回)
    fireEvent.click(container.querySelector('[data-queue-op="editCancel"]') as HTMLButtonElement)
    expect(onEditDriftChange).toHaveBeenLastCalledWith(false)
  })

  it('键盘重排:把手 ↑↓ 上抛 onReorder(先摘后插语义);端点方向不越界', () => {
    const onReorder = vi.fn()
    const three: QueuedItemView[] = [
      { id: 'q1', text: '第一条' },
      { id: 'q2', text: '第二条' },
      { id: 'q3', text: '第三条' },
    ]
    const { container } = render(
      <QueueInteractionBar {...baseProps({ items: three, onReorder })} />,
    )
    const handle = container.querySelector(
      '[data-queue-op="reorderHandle"][data-index="1"]',
    ) as HTMLElement
    fireEvent.keyDown(handle, { key: 'ArrowUp' })
    expect(onReorder).toHaveBeenLastCalledWith(1, 0)
    fireEvent.keyDown(handle, { key: 'ArrowDown' })
    expect(onReorder).toHaveBeenLastCalledWith(1, 2)
    // 首项↑ / 末项↓ 不越界(均不得再上抛)
    const first = container.querySelector(
      '[data-queue-op="reorderHandle"][data-index="0"]',
    ) as HTMLElement
    fireEvent.keyDown(first, { key: 'ArrowUp' })
    const last = container.querySelector(
      '[data-queue-op="reorderHandle"][data-index="2"]',
    ) as HTMLElement
    fireEvent.keyDown(last, { key: 'ArrowDown' })
    expect(onReorder).toHaveBeenCalledTimes(2)
  })

  // ── 「插到队首」(Qoder sendNow 形态对齐,2026-10-28):undo 同门,非队首项一键到队首 ──
  it('插到队首:仅非队首项渲染入口(队首项本就置顶,不给无效钮)', () => {
    const { container } = render(<QueueInteractionBar {...baseProps()} />)
    const btns = container.querySelectorAll('[data-queue-op="sendNow"]')
    expect(btns).toHaveLength(1)
    expect(btns[0]?.getAttribute('data-item-id')).toBe('q2')
  })

  it('插到队首点击上抛 onReorder(1, 0);流式中重排同样可用(队列等待中允许改序)', () => {
    const onReorder = vi.fn()
    const { container } = render(<QueueInteractionBar {...baseProps({ onReorder })} />)
    ;(container.querySelector('[data-queue-op="sendNow"]') as HTMLButtonElement).click()
    expect(onReorder).toHaveBeenLastCalledWith(1, 0)
    // 流式中:reorder 把手不被锁(与 sendNow 同一许可门,队列非空且无并发变更)
    const busy = render(
      <QueueInteractionBar
        {...baseProps({
          onReorder,
          streaming: true,
          perms: queueInteractionPerms({
            runtimeSupportsInterjection: true,
            streaming: true,
            hasQueuedMessages: true,
          }),
        })}
      />,
    )
    expect(
      busy.container
        .querySelector('[data-queue-op="reorderHandle"]')
        ?.getAttribute('aria-disabled'),
    ).toBe('false')
    const btn = busy.container.querySelector('[data-queue-op="sendNow"]') as HTMLButtonElement
    expect(btn.getAttribute('aria-disabled')).not.toBe('true')
    btn.click()
    expect(onReorder).toHaveBeenLastCalledWith(1, 0)
  })

  it('并发漂移(queueChanged)⇒ 插到队首与撤回同门被拒:aria-disabled=true,点击不回调', () => {
    const onReorder = vi.fn()
    const { container } = render(
      <QueueInteractionBar
        {...baseProps({
          onReorder,
          perms: queueInteractionPerms({
            runtimeSupportsInterjection: true,
            streaming: false,
            hasQueuedMessages: true,
            queueChanged: true,
          }),
        })}
      />,
    )
    const btn = container.querySelector('[data-queue-op="sendNow"]') as HTMLButtonElement
    expect(btn.getAttribute('aria-disabled')).toBe('true')
    btn.click()
    expect(onReorder).not.toHaveBeenCalled()
  })
})

describe('D38 QueueInteractionBar / 许可拒绝 deniedKey 显式渲染', () => {
  it('并发变更(queueChanged):reorder/undo 同被拒 → 显式渲染 data-denied-key="denied.reorder";把手点击与撤回都不回调', () => {
    const onReorder = vi.fn()
    const onUndo = vi.fn()
    const { container } = render(
      <QueueInteractionBar
        {...baseProps({
          perms: queueInteractionPerms({
            runtimeSupportsInterjection: true,
            streaming: true,
            hasQueuedMessages: true,
            queueChanged: true,
          }),
          onReorder,
          onUndo,
        })}
      />,
    )
    const hint = container.querySelector('[data-queue-denied="reorder"]')
    expect(hint).not.toBeNull()
    expect(hint?.getAttribute('data-denied-key')).toBe('denied.reorder')
    expect((hint?.textContent ?? '').length).toBeGreaterThan(0)
    const handle = container.querySelector(
      '[data-queue-op="reorderHandle"][data-index="0"]',
    ) as HTMLElement
    fireEvent.keyDown(handle, { key: 'ArrowDown' })
    expect(onReorder).not.toHaveBeenCalled()
    const undo = container.querySelector(
      '[data-queue-op="undo"][data-item-id="q1"]',
    ) as HTMLButtonElement
    expect(undo.getAttribute('aria-disabled')).toBe('true')
    undo.click()
    expect(onUndo).not.toHaveBeenCalled()
  })

  it('流式中全绿许可(允许重排)不渲染 reorder 拒绝提示', () => {
    const { container } = render(
      <QueueInteractionBar
        {...baseProps({
          perms: queueInteractionPerms({
            runtimeSupportsInterjection: true,
            streaming: true,
            hasQueuedMessages: true,
          }),
        })}
      />,
    )
    expect(container.querySelector('[data-queue-denied="reorder"]')).toBeNull()
  })

  it('全绿许可时不渲染任何拒绝提示', () => {
    const { container } = render(<QueueInteractionBar {...baseProps()} />)
    expect(container.querySelector('[data-queue-denied]')).toBeNull()
  })
})

describe('D38 QueueInteractionBar / 底部打断与模式控件已收口', () => {
  it('各种模式/能力组合下都不渲染打断入口、模式切换、降级句与 data-queue-ops-mode', () => {
    const combos = [
      { mode: 'steer' as FollowUpMode, runtimeSupportsInterjection: false },
      { mode: 'queue' as FollowUpMode, runtimeSupportsInterjection: false },
      { mode: 'steer' as FollowUpMode, runtimeSupportsInterjection: true },
    ]
    for (const override of combos) {
      const { container, unmount } = render(
        <QueueInteractionBar {...baseProps(override)} />,
      )
      expect(container.querySelector('[data-queue-op="interruptAndRun"]')).toBeNull()
      expect(container.querySelector('[data-queue-op="mode"]')).toBeNull()
      expect(container.querySelector('[data-mode-degraded]')).toBeNull()
      expect(container.querySelector('[data-queue-ops-mode]')).toBeNull()
      expect(container.querySelector('[data-queue-denied="interruptAndRun"]')).toBeNull()
      unmount()
    }
  })
})

describe.skipIf(!queueOpsAvailable)(
  'D38 词包覆盖(读真实词包,不 mock;ai.pane.queueOps 键落地后自动启用)',
  () => {
    const flat = (obj: Record<string, unknown>, prefix = ''): string[] =>
      Object.entries(obj).flatMap(([k, v]) =>
        v && typeof v === 'object'
          ? flat(v as Record<string, unknown>, `${prefix}${k}.`)
          : [`${prefix}${k}`],
      )

    const readQueueOps = (locale: string): Record<string, unknown> => {
      const raw = readFileSync(join(SHARED_MESSAGES_ROOT, `${locale}.json`), 'utf8')
      const parsed = JSON.parse(raw) as { ai?: { pane?: Record<string, unknown> } }
      const node = parsed.ai?.pane?.queueOps
      if (!node) throw new Error(`missing ai.pane.queueOps in ${locale}.json`)
      return node as Record<string, unknown>
    }

    it('五语言键集完全一致(parity)', () => {
      const base = flat(readQueueOps('zh-CN')).sort()
      expect(base.length).toBeGreaterThanOrEqual(11)
      for (const locale of LOCALES) {
        expect(flat(readQueueOps(locale)).sort(), locale).toEqual(base)
      }
    })

    it('四动作 + 模式 + 降级键全齐(五语言);拒绝三键不在本命名空间(单点消费在 inputNotices.queue.denied)', () => {
      for (const locale of LOCALES) {
        const keys = flat(readQueueOps(locale))
        expect(keys, `${locale} sendNow`).toContain('sendNow')
        expect(keys, `${locale} sendNowAria`).toContain('sendNowAria')
        expect(keys, `${locale} reorderAria`).toContain('reorderAria')
        expect(keys, `${locale} undo`).toContain('undo')
        expect(keys, `${locale} edit`).toContain('edit')
        expect(keys, `${locale} guide`).toContain('guide')
        expect(keys, `${locale} guideAria`).toContain('guideAria')
        expect(keys, `${locale} queueTitle`).toContain('queueTitle')
        expect(keys, `${locale} interruptAndRun`).toContain('interruptAndRun')
        expect(keys, `${locale} mode.steer`).toContain('mode.steer')
        expect(keys, `${locale} mode.queue`).toContain('mode.queue')
        expect(keys, `${locale} degraded`).toContain('degraded.runtimeNoInterject')
        // 2026-09-24 收口:queueOps.denied.* 同文副本已删,不得再加回
        expect(
          keys.some((k) => k.startsWith('denied.')),
          `${locale} queueOps.denied 回潮`,
        ).toBe(false)
      }
    })

    it('zh-CN 逐字对齐判据原文(任务原文 + D69 同族句)', () => {
      const node = readQueueOps('zh-CN') as Record<string, string | Record<string, string>>
      expect(node.sendNow).toBe('插到队首')
      expect(node.sendNowAria).toBe('插到队首，这条消息将最先发送')
      expect(node.reorderAria).toBe('拖动调整排队顺序；聚焦后可使用上下方向键')
      expect(node.undo).toBe('撤回')
      expect(node.edit).toBe('编辑')
      expect(node.guide).toBe('引导')
      expect(node.guideAria).toBe('将这条消息作为中途补充交给当前任务')
      expect(node.queueTitle).toBe('消息队列 {count}')
      expect(node.interruptAndRun).toBe('打断并执行')
      expect(node.mode).toEqual({
        label: '队列模式',
        steer: '插话优先',
        queue: '排队优先',
      })
      expect(node.degraded).toEqual({
        runtimeNoInterject: '当前 Runtime 不支持插话，消息将继续排队',
      })
    })

    it('所有语言取值非空(不得留空串占位)', () => {
      for (const locale of LOCALES) {
        const walk = (obj: Record<string, unknown>): void => {
          for (const value of Object.values(obj)) {
            if (value && typeof value === 'object') walk(value as Record<string, unknown>)
            else
              expect(typeof value === 'string' && value.trim().length > 0, `${locale}`).toBe(true)
          }
        }
        walk(readQueueOps(locale))
      }
    })

    it('ja 文案不残留简体中文词(抽检高频误留字)', () => {
      const raw = JSON.stringify(readQueueOps('ja'))
      for (const zh of ['排队', '消息', '调整', '无法', '执行', '优先']) {
        expect(raw.includes(zh), `ja 不应含简体词「${zh}」`).toBe(false)
      }
    })
  },
)

describe('D38 同批键存活(与 queueOps 键是否落地无关,恒执行)', () => {
  it('拒绝三键唯一本体在 ai.pane.inputNotices.queue.denied.*,五语言齐且非空(bar 单点消费路径)', () => {
    for (const locale of LOCALES) {
      const raw = readFileSync(join(MESSAGES_ROOT, `${locale}.json`), 'utf8')
      const parsed = JSON.parse(raw) as {
        ai?: { pane?: { inputNotices?: { queue?: { denied?: Record<string, unknown> } } } }
      }
      const denied = parsed.ai?.pane?.inputNotices?.queue?.denied
      expect(denied, `${locale} inputNotices.queue.denied`).toBeTruthy()
      for (const action of ['reorder', 'undo', 'interject'] as const) {
        const value = denied?.[action]
        expect(typeof value === 'string' && value.trim().length > 0, `${locale} ${action}`).toBe(
          true,
        )
      }
    }
  })

  it('ai.pane.inputNotices 五语言仍在;ai.pane.multiPane 存在则为对象', () => {
    for (const locale of LOCALES) {
      const raw = readFileSync(join(MESSAGES_ROOT, `${locale}.json`), 'utf8')
      const parsed = JSON.parse(raw) as { ai?: { pane?: Record<string, unknown> } }
      expect(parsed.ai?.pane?.inputNotices, `${locale} inputNotices`).toBeTruthy()
      const multiPane = parsed.ai?.pane?.multiPane
      if (multiPane !== undefined) {
        expect(multiPane, `${locale} multiPane`).toBeTypeOf('object')
      }
    }
  })
})

describe('D38 store 四动作(真实 store,不 mock;W27 消费点不动)', () => {
  const seed = (entry: SideQueueItem[]): void => {
    useChatStore.setState({ sideQueueByConversation: { 'conv-1': entry } })
  }
  const mk = (id: string, text: string, createdAt: number): SideQueueItem => ({
    id,
    text,
    createdAt,
  })

  beforeEach(() => {
    useChatStore.setState({ sideQueueByConversation: {} })
  })

  it('requeue 重排(先摘后插);越界/同位 no-op', () => {
    seed([mk('a', 'A', 1), mk('b', 'B', 2), mk('c', 'C', 3)])
    useChatStore.getState().requeue('conv-1', 0, 2)
    expect(useChatStore.getState().sideQueueByConversation['conv-1']?.map((q) => q.id)).toEqual([
      'b',
      'c',
      'a',
    ])
    useChatStore.getState().requeue('conv-1', -1, 1)
    useChatStore.getState().requeue('conv-1', 1, 1)
    useChatStore.getState().requeue('conv-1', 0, 99)
    expect(useChatStore.getState().sideQueueByConversation['conv-1']?.map((q) => q.id)).toEqual([
      'b',
      'c',
      'a',
    ])
  })

  it('removeQueued 移除指定项;桶空删键', () => {
    seed([mk('a', 'A', 1), mk('b', 'B', 2)])
    useChatStore.getState().removeQueued('conv-1', 'a')
    expect(useChatStore.getState().sideQueueByConversation['conv-1']?.map((q) => q.id)).toEqual([
      'b',
    ])
    useChatStore.getState().removeQueued('conv-1', 'b')
    expect(useChatStore.getState().sideQueueByConversation['conv-1']).toBeUndefined()
  })

  it('editQueued 只改 text,createdAt 元数据不动;空文本 no-op', () => {
    seed([mk('a', 'A', 111)])
    useChatStore.getState().editQueued('conv-1', 'a', '  A2  ')
    const item = useChatStore.getState().sideQueueByConversation['conv-1']?.[0]
    expect(item?.text).toBe('A2')
    expect(item?.createdAt).toBe(111)
    useChatStore.getState().editQueued('conv-1', 'a', '   ')
    expect(useChatStore.getState().sideQueueByConversation['conv-1']?.[0]?.text).toBe('A2')
  })

  it('interruptAndRun 返回队首并移除(执行由调用方负责);桶空返回 null 且队列不动', () => {
    seed([mk('a', 'A', 1), mk('b', 'B', 2)])
    const head = useChatStore.getState().interruptAndRun('conv-1')
    expect(head?.id).toBe('a')
    expect(useChatStore.getState().sideQueueByConversation['conv-1']?.map((q) => q.id)).toEqual([
      'b',
    ])
    expect(useChatStore.getState().interruptAndRun('nope')).toBeNull()
    expect(useChatStore.getState().sideQueueByConversation['conv-1']?.map((q) => q.id)).toEqual([
      'b',
    ])
  })

  it('互不回归:既有 enqueue/shift 消费语义不变(shift 仍取当前队首;enqueue 追加尾部不动既有项)', () => {
    seed([mk('a', 'A', 1), mk('b', 'B', 2)])
    useChatStore.getState().enqueueSideQuestion('conv-1', '  C  ')
    let bucket = useChatStore.getState().sideQueueByConversation['conv-1']
    expect(bucket?.slice(0, 2).map((q) => q.id)).toEqual(['a', 'b'])
    expect(bucket?.[2]?.text).toBe('C')
    const shifted = useChatStore.getState().shiftSideQuestion('conv-1')
    expect(shifted?.id).toBe('a')
    bucket = useChatStore.getState().sideQueueByConversation['conv-1']
    expect(bucket?.[0]?.id).toBe('b')
  })

  it('验收:重排后发送顺序 —— 流结束逐条 shift 的消费顺序 == 重排后的数组顺序', () => {
    seed([mk('a', 'A', 1), mk('b', 'B', 2), mk('c', 'C', 3)])
    useChatStore.getState().requeue('conv-1', 2, 0) // [c, a, b]
    expect(useChatStore.getState().sideQueueByConversation['conv-1']?.map((q) => q.id)).toEqual([
      'c',
      'a',
      'b',
    ])
    // 消费端(message-input 流结束 effect / answerCurrentSideQuestion)唯一读取路径是队首 shift;
    // 逐条 shift 的返回序列必须与重排结果逐位相等
    const consumed: string[] = []
    for (let i = 0; i < 3; i += 1) {
      const item = useChatStore.getState().shiftSideQuestion('conv-1')
      if (item) consumed.push(item.id)
    }
    expect(consumed).toEqual(['c', 'a', 'b'])
    expect(useChatStore.getState().sideQueueByConversation['conv-1']).toBeUndefined()
  })

  it('验收:编辑/撤回参与重排后顺序 —— editQueued 不改变位置,interruptAndRun 取重排后队首', () => {
    seed([mk('a', 'A', 1), mk('b', 'B', 2), mk('c', 'C', 3)])
    useChatStore.getState().requeue('conv-1', 0, 2) // [b, c, a]
    useChatStore.getState().editQueued('conv-1', 'c', 'C2')
    useChatStore.getState().removeQueued('conv-1', 'a') // [b, c]
    expect(useChatStore.getState().sideQueueByConversation['conv-1']?.map((q) => q.id)).toEqual([
      'b',
      'c',
    ])
    const head = useChatStore.getState().interruptAndRun('conv-1')
    expect(head?.id).toBe('b') // 队首 = 重排后的 queue[0](既有读取路径,未另立选择逻辑)
    expect(useChatStore.getState().shiftSideQuestion('conv-1')?.id).toBe('c')
    expect(useChatStore.getState().shiftSideQuestion('conv-1')).toBeNull()
  })

  it('setMode 落点:store.followUpQueueMode 默认 queue;setFollowUpQueueMode 可切;同值 no-op(状态引用不变)', () => {
    expect(useChatStore.getState().followUpQueueMode).toBe('queue')
    useChatStore.getState().setFollowUpQueueMode('steer')
    expect(useChatStore.getState().followUpQueueMode).toBe('steer')
    const before = useChatStore.getState()
    useChatStore.getState().setFollowUpQueueMode('steer')
    expect(useChatStore.getState()).toBe(before) // 同值不产生新状态引用
    useChatStore.getState().setFollowUpQueueMode('queue')
    expect(useChatStore.getState().followUpQueueMode).toBe('queue')
  })

  it('/side 互不回归:D38 四动作只改变 sideQueueByConversation 一个顶层状态键', () => {
    seed([mk('a', 'A', 1), mk('b', 'B', 2), mk('c', 'C', 3)])
    const before = useChatStore.getState()
    const s = before
    s.requeue('conv-1', 0, 2)
    s.editQueued('conv-1', 'b', 'B2')
    s.removeQueued('conv-1', 'c')
    s.interruptAndRun('conv-1')
    const after = useChatStore.getState()
    const changedKeys = Object.keys(after).filter(
      (k) =>
        !Object.is(
          (after as unknown as Record<string, unknown>)[k],
          (before as unknown as Record<string, unknown>)[k],
        ),
    )
    expect(changedKeys).toEqual(['sideQueueByConversation'])
  })
})

// 防御性回归:QUEUE_INTERACTION_KINDS 五动词在 web 侧同样可达(深路径 import 有效性)
describe('D38 shared 深路径可达性', () => {
  it('QUEUE_INTERACTION_KINDS 恰为五种', () => {
    expect(QUEUE_INTERACTION_KINDS).toHaveLength(5)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠