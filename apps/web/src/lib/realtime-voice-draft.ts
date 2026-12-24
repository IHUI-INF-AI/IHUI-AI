// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 实时语音胶囊 ← 主输入框草稿的窄桥。
 *
 * 为什么用同步事件而不是全局 store:草稿正文在 `useMessageInputController` 的局部 state 里,
 * 多个窗格同时存在时各管各的草稿。胶囊派发查询事件、同窗格控制器同步回填,不新开第二份草稿状态。
 */

export const VOICE_DRAFT_QUERY_EVENT = 'ihui:voice-draft-query'
export const VOICE_DRAFT_CONSUME_EVENT = 'ihui:voice-draft-consume'

export interface VoiceDraftQueryDetail {
  /** 目标窗格;null/缺省表示根窗格,与 ihui:hud-ask 的门控口径一致 */
  paneId?: string | null
  /** 控制器同步回填当前草稿;空草稿不回调 */
  onDraft?: (text: string) => void
}

export interface VoiceDraftConsumeDetail {
  /** 目标窗格;只允许当前内容与 expectedText 完全一致的窗格清空 */
  paneId?: string | null
  expectedText?: string
  /** 控制器核对并清空当前窗格草稿后同步回调 */
  onConsumed?: () => void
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

/**
 * 草稿成功发给语音后，把它从主输入框移走（按窗格与原文双重校验，避免误清用户刚改的新稿）。
 * 必须在 `voice.sendText` 成功之后调用；返回 true 表示确实有窗格清空了这份草稿。
 */
export function consumeVoiceDraft(
  paneId: string | null | undefined,
  expectedText: string,
): boolean {
  const expected = expectedText.trim()
  if (!expected || typeof window === 'undefined') return false
  let consumed = false
  const onConsumed = () => {
    consumed = true
  }
  window.dispatchEvent(
    new CustomEvent<VoiceDraftConsumeDetail>(VOICE_DRAFT_CONSUME_EVENT, {
      detail: { paneId: paneId ?? null, expectedText: expected, onConsumed },
    }),
  )
  return consumed
}

/** 控制器核对「当前草稿是否仍是刚才那一份」的唯一判据。 */
export function matchesVoiceDraftSnapshot(current: string, expected: string): boolean {
  const currentText = current.trim()
  const expectedText = expected.trim()
  return Boolean(currentText) && currentText === expectedText
}
