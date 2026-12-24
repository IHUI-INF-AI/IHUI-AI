// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 实时语音胶囊 ← 主输入框草稿的窄桥。
 *
 * 为什么用同步事件而不是全局 store:草稿正文在 `useMessageInputController` 的局部 state 里,
 * 多个窗格同时存在时各管各的草稿。胶囊派发查询事件、同窗格控制器同步回填,不新开第二份草稿状态。
 */

export const VOICE_DRAFT_QUERY_EVENT = 'ihui:voice-draft-query'

export interface VoiceDraftQueryDetail {
  /** 目标窗格;null/缺省表示根窗格,与 ihui:hud-ask 的门控口径一致 */
  paneId?: string | null
  /** 控制器同步回填当前草稿;空草稿不回调 */
  onDraft?: (text: string) => void
}

/** 取指定窗格主输入框的当前草稿(只读,不清空、不自动发送);取不到返回 null。 */
export function requestVoiceDraft(paneId?: string | null): string | null {
  if (typeof window === 'undefined') return null
  let found: string | null = null
  const onDraft = (text: string) => {
    const next = text.trim()
    if (!next || found) return
    found = next
  }
  window.dispatchEvent(
    new CustomEvent<VoiceDraftQueryDetail>(VOICE_DRAFT_QUERY_EVENT, {
      detail: { paneId: paneId ?? null, onDraft },
    }),
  )
  return found
}
