// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 消息选区追踪器(2026-12-17 对标 Chrome 性能):
 *
 * 旧实现每条 AI 消息各自在 document 上挂一个 selectionchange 监听器，并各自调用
 * window.getSelection() + contentAreaRef.contains(anchor)。长会话里 500 条消息就有
 * 500 个监听器：用户拖选正文时每次 selectionchange 都要跑 500 次 getSelection 与
 * DOM contains 判定，然后对 499 条无关消息各 setState(null) 一次（虽被 React bail，
 * 但整条监听链仍同步执行），拖选明显发涩。
 *
 * 这里改成全局单监听 + 祖先链直查：selectionchange 只取一次 Selection，从 anchorNode
 * 向上走 parentNode 命中已注册的正文容器（O(深度) 而非 O(消息数)），只通知上一个
 * 选区归属(清空)与当前归属(更新文本)。没有选区落点时完全不触碰任何消息状态。
 */
export type MessageSelectionListener = (text: string | null) => void

const listeners = new Map<HTMLElement, MessageSelectionListener>()

let activeOwner: { node: HTMLElement; text: string | null } | null = null

function handleSelectionChange(): void {
  const sel = typeof window === 'undefined' ? null : window.getSelection()
  const anchor = sel?.anchorNode ?? null

  let owner: HTMLElement | null = null
  if (sel && !sel.isCollapsed && anchor) {
    let current: Node | null = anchor
    while (current) {
      if (listeners.has(current as HTMLElement)) {
        owner = current as HTMLElement
        break
      }
      current = current.parentNode
    }
  }

  const rawText = owner && sel ? sel.toString().trim() : ''
  const nextText = rawText || null

  if (activeOwner) {
    if (activeOwner.node === owner) {
      if (activeOwner.text !== nextText) {
        activeOwner.text = nextText
        listeners.get(owner)?.(nextText)
      }
      return
    }
    const previous = listeners.get(activeOwner.node)
    activeOwner = null
    previous?.(null)
  }

  if (owner && nextText !== null) {
    activeOwner = { node: owner, text: nextText }
    listeners.get(owner)?.(nextText)
  }
}

/**
 * 注册一条消息的正文容器与其选区文本回调。返回注销函数。
 * 全局只在存在订阅者时挂载一个 document selectionchange 监听器。
 */
export function registerMessageSelectionListener(
  node: HTMLElement,
  listener: MessageSelectionListener,
): () => void {
  listeners.set(node, listener)
  if (listeners.size === 1 && typeof document !== 'undefined') {
    document.addEventListener('selectionchange', handleSelectionChange)
  }
  return () => {
    listeners.delete(node)
    if (activeOwner?.node === node) activeOwner = null
    if (listeners.size === 0 && typeof document !== 'undefined') {
      document.removeEventListener('selectionchange', handleSelectionChange)
      activeOwner = null
    }
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
