// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'

import {
  appendHudAsk,
  HUD_ASK_EVENT,
  requestHudAskDraft,
  storePendingHudAsk,
  takePendingHudAskRequest,
} from '@/lib/desktop-hud-ask'

describe('HUD 未命中口令 → 对话输入框草稿', () => {
  it('空输入框直接填入,已有草稿则追加', () => {
    expect(appendHudAsk('', '把页面摘要整理一下')).toBe('把页面摘要整理一下')
    expect(appendHudAsk('先看这段', '再总结一下')).toBe('先看这段 再总结一下')
  })

  it('空内容不覆盖草稿,同一句不重复追加', () => {
    expect(appendHudAsk('已有内容', '   ')).toBe('已有内容')
    expect(appendHudAsk('已放入 总结一下', '总结一下')).toBe('已放入 总结一下')
  })

  it('语音转写作成对话框草稿:复用 ihui:hud-ask 事件,空内容不投递', () => {
    const received: string[] = []
    const onAsk = (event: Event) => {
      received.push((event as CustomEvent<{ text: string }>).detail.text)
    }
    window.addEventListener(HUD_ASK_EVENT, onAsk)
    try {
      expect(requestHudAskDraft('  把会议纪要整理成三条要点  ')).toBe(true)
      expect(requestHudAskDraft('   ')).toBe(false)
    } finally {
      window.removeEventListener(HUD_ASK_EVENT, onAsk)
    }
    expect(received).toEqual(['把会议纪要整理成三条要点'])
  })

  it('待命打字开场的 autoSend 标记跨页面只随这一条请求暂存,取出即清', () => {
    storePendingHudAsk('帮我整理桌面上的文件', true)
    expect(takePendingHudAskRequest()).toEqual({ text: '帮我整理桌面上的文件', autoSend: true })
    expect(takePendingHudAskRequest()).toBeNull()

    // 普通口令/语音转写仍只转草稿,不继承上一次的自动发送标记。
    storePendingHudAsk('把三条要点整理成待办', false)
    expect(takePendingHudAskRequest()).toEqual({ text: '把三条要点整理成待办', autoSend: false })
    expect(takePendingHudAskRequest()).toBeNull()
  })
})
