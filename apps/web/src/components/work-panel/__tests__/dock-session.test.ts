// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it } from 'vitest'
import {
  DOCK_SESSION_KEY,
  DOCK_SESSION_KEY_LEGACY,
  isRestorableDockUrl,
  persistDockSessionEntries,
  pickMissingSessionEntries,
  prioritizeActiveSessionEntry,
  readDockSessionEntries,
  restoredTabReady,
} from '../dock-session'

afterEach(() => {
  window.localStorage.clear()
})

describe('dock-session 会话持久化与恢复', () => {
  it('v2 保存固定/静音/激活状态与标题，并按上限截断', () => {
    const tabs = Array.from({ length: 14 }, (_, i) => ({
      url: `https://example.com/${i}`,
      title: `第 ${i} 页`,
      pinned: i === 0,
      muted: i === 1,
      active: i === 13,
    }))
    persistDockSessionEntries(tabs)
    const raw = JSON.parse(window.localStorage.getItem(DOCK_SESSION_KEY) || '[]') as unknown[]
    expect(raw).toHaveLength(12)
    const read = readDockSessionEntries()
    expect(read).toHaveLength(12)
    expect(read[0]).toMatchObject({
      url: 'https://example.com/0',
      title: '第 0 页',
      pinned: true,
      muted: false,
    })
    expect(read[1]?.muted).toBe(true)
  })

  it('v2 缺失时兼容读取 v1 URL 数组并过滤非 http(s)', () => {
    window.localStorage.setItem(
      DOCK_SESSION_KEY_LEGACY,
      JSON.stringify(['https://a.example/', 'about:blank', 'http://b.example/x']),
    )
    expect(readDockSessionEntries()).toEqual([
      { url: 'https://a.example/' },
      { url: 'http://b.example/x' },
    ])
  })

  it('补回会话跳过已有 URL，并严格受停靠标签上限约束', () => {
    const saved = [
      { url: 'https://a.example/', active: true },
      { url: 'https://b.example/', pinned: true },
      { url: 'https://c.example/' },
    ]
    expect(pickMissingSessionEntries(saved, ['about:blank', 'https://b.example/'], 6)).toEqual([
      { url: 'https://a.example/', active: true },
      { url: 'https://c.example/' },
    ])
    expect(pickMissingSessionEntries(saved, ['about:blank'], 2)).toHaveLength(2)
    expect(pickMissingSessionEntries(saved, ['https://a.example/'], 1)).toEqual([])
  })

  it('恢复时先建上次激活标签，且不改变其余标签的相对顺序', () => {
    const entries = [
      { url: 'https://a.example/' },
      { url: 'https://b.example/' },
      { url: 'https://c.example/', active: true },
      { url: 'https://d.example/' },
    ]
    expect(prioritizeActiveSessionEntry(entries).map((e) => e.url)).toEqual([
      'https://c.example/',
      'https://a.example/',
      'https://b.example/',
      'https://d.example/',
    ])
    expect(prioritizeActiveSessionEntry(entries.slice(0, 2))).toEqual(entries.slice(0, 2))
  })

  it('激活标签出现真实标题后才算就绪，避免后台标签提前抢占首绘', () => {
    expect(restoredTabReady({ url: 'https://a.example/', title: 'https://a.example/' })).toBe(false)
    expect(restoredTabReady({ url: 'https://a.example/', title: 'about:blank' })).toBe(false)
    expect(restoredTabReady({ url: 'about:blank', title: '新标签页' })).toBe(false)
    expect(restoredTabReady({ url: 'https://a.example/', title: '已加载页面' })).toBe(true)
  })

  it('桌面壳内部效果预览页不进入会话恢复，避免冷启动抢占首屏', () => {
    expect(isRestorableDockUrl('http://127.0.0.1:8765/desktop-cursor.html?preview=click')).toBe(false)
    expect(isRestorableDockUrl('http://localhost:8765/desktop-annotation.html')).toBe(false)
    expect(isRestorableDockUrl('http://127.0.0.1:8765/desktop-hud.html')).toBe(false)
    expect(isRestorableDockUrl('https://fast.aizhs.top:8443/download/desktop')).toBe(true)
    expect(isRestorableDockUrl('http://127.0.0.1:8765/user-page.html')).toBe(true)
    persistDockSessionEntries([
      { url: 'https://fast.aizhs.top:8443/download/desktop', title: '下载客户端', active: true },
      { url: 'http://127.0.0.1:8765/desktop-cursor.html?preview=click', title: '指针预览', active: false },
    ])
    expect(readDockSessionEntries()).toEqual([
      {
        url: 'https://fast.aizhs.top:8443/download/desktop',
        title: '下载客户端',
        pinned: false,
        muted: false,
        active: true,
      },
    ])
  })

  it('损坏的会话 JSON 按空会话处理', () => {
    window.localStorage.setItem(DOCK_SESSION_KEY, '{broken')
    expect(readDockSessionEntries()).toEqual([])
  })
})