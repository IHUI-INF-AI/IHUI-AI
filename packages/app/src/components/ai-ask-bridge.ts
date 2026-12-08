// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 全局「问 AI」打开器桥（三端共享层唯一实现，2026-12-08 立）。
 *
 * 解决的问题：共享屏（packages/app）的空态/错误态想给用户一个「问 AI」出口，
 * 但共享层不能直接调 Web 的 AI 面板 store、RN 的导航或小程序的 Taro.navigateTo ——
 * 此前只能靠每个宿主壳逐屏包 AiAskScope，19 个历史屏因此漏接（门 337 存量未覆盖）。
 *
 * 方案：三端启动各注册一次「打开 AI」的实现，共享层组件在既无显式 onAskAi、
 * 又无 AiAskScope 作用域时自动落到这个桥。显式 props / 作用域优先级永远更高，
 * 桥只是兜底，不会抢掉宿主定制的行为。
 *
 * 纪律：未注册时 hasAiAskOpener() 为 false，组件不渲染按钮 —— 宁可没有，
 * 不可渲染一个点了没反应的死按钮（AGENTS §0b 禁死胡同）。
 */

export type AiAskOpener = (prompt: string) => boolean | void

/** 兜底按钮文案（共享层无 i18n 上下文；三端均已接受中文兜底先例） */
export const AI_ASK_FALLBACK_LABEL = '问 AI'

let opener: AiAskOpener | null = null
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) listener()
}

/** 注册打开器，返回注销函数（宿主卸载时调用，避免热更新后指向旧闭包） */
export function registerAiAskOpener(fn: AiAskOpener): () => void {
  opener = fn
  emit()
  return () => {
    if (opener === fn) {
      opener = null
      emit()
    }
  }
}

export function hasAiAskOpener(): boolean {
  return opener !== null
}

/**
 * 订阅注册状态变化（配合 useSyncExternalStore）。
 * 宿主 opener 多在挂载后的 effect 里注册，首帧 hasAiAskOpener() 为 false；
 * 没有订阅，按钮就永远不出现（"注册了但没人知道"）。
 */
export function subscribeAiAsk(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** 调起 AI；返回 false 表示未注册（调用方应已先判 hasAiAskOpener） */
export function openAiAsk(prompt: string): boolean {
  if (!opener) return false
  return opener(prompt) !== false
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
