// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { afterEach, describe, expect, it } from 'vitest'
import {
  consumeVoiceDraft,
  matchesVoiceDraftSnapshot,
  requestVoiceDraft,
  VOICE_DRAFT_CONSUME_EVENT,
  VOICE_DRAFT_QUERY_EVENT,
} from '@/lib/realtime-voice-draft'

const listeners: Array<{ type: string; fn: EventListener }> = []

function listen(type: string, fn: EventListener) {
  window.addEventListener(type, fn)
  listeners.push({ type, fn })
}

afterEach(() => {
  for (const item of listeners.splice(0)) window.removeEventListener(item.type, item.fn)
})

describe('realtime-voice-draft 窄桥', () => {
  it('按窗格查询并同步取回去除首尾空白的草稿', () => {
    let seenPaneId: string | null | undefined
    listen(VOICE_DRAFT_QUERY_EVENT, (event) => {
      const detail = (
        event as CustomEvent<{
          paneId?: string | null
          onDraft?: (text: string) => void
        }>
      ).detail
      seenPaneId = detail.paneId
      detail.onDraft?.('  主输入框里的草稿  ')
    })
    expect(requestVoiceDraft('pane-2')).toBe('主输入框里的草稿')
    expect(seenPaneId).toBe('pane-2')
  })

  it('没有草稿或回调只给空串时返回 null', () => {
    expect(requestVoiceDraft()).toBeNull()
    listen(VOICE_DRAFT_QUERY_EVENT, (event) => {
      const detail = (event as CustomEvent<{ onDraft?: (text: string) => void }>).detail
      detail.onDraft?.('   ')
    })
    expect(requestVoiceDraft(null)).toBeNull()
  })

  it('同窗格多个监听只采纳第一份非空草稿', () => {
    listen(VOICE_DRAFT_QUERY_EVENT, (event) => {
      const detail = (event as CustomEvent<{ onDraft?: (text: string) => void }>).detail
      detail.onDraft?.('第一份')
    })
    listen(VOICE_DRAFT_QUERY_EVENT, (event) => {
      const detail = (event as CustomEvent<{ onDraft?: (text: string) => void }>).detail
      detail.onDraft?.('第二份')
    })
    expect(requestVoiceDraft(null)).toBe('第一份')
  })

  it('草稿发给语音成功后按窗格与原文派发迁走事件', () => {
    let seen: { paneId?: string | null; expectedText?: string } | null = null
    listen(VOICE_DRAFT_CONSUME_EVENT, (event) => {
      const detail = (
        event as CustomEvent<{
          paneId?: string | null
          expectedText?: string
          onConsumed?: () => void
        }>
      ).detail
      seen = { paneId: detail.paneId, expectedText: detail.expectedText }
      detail.onConsumed?.()
    })
    expect(consumeVoiceDraft('pane-3', '  待办清单  ')).toBe(true)
    expect(seen).toEqual({ paneId: 'pane-3', expectedText: '待办清单' })
  })

  it('没有窗格确认清空时返回 false,空原文不派发事件', () => {
    expect(consumeVoiceDraft('pane-3', '主输入框草稿')).toBe(false)
    let dispatched = 0
    listen(VOICE_DRAFT_CONSUME_EVENT, () => {
      dispatched += 1
    })
    expect(consumeVoiceDraft('pane-3', '   ')).toBe(false)
    expect(dispatched).toBe(0)
  })

  it('只有当前草稿与已发送原文一致时才允许清空', () => {
    expect(matchesVoiceDraftSnapshot('  待办清单  ', '待办清单')).toBe(true)
    expect(matchesVoiceDraftSnapshot('待办清单（刚改过）', '待办清单')).toBe(false)
    expect(matchesVoiceDraftSnapshot('   ', '待办清单')).toBe(false)
  })
})
