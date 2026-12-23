import { describe, expect, it } from 'vitest'

import { shouldShowMobileVoiceFab } from '../mobile-voice-fab'

describe('移动端语音悬浮入口可见范围', () => {
  it('会话深链页常驻', () => {
    expect(shouldShowMobileVoiceFab('/chat', false)).toBe(true)
    expect(shouldShowMobileVoiceFab('/chat', true)).toBe(true)
    expect(shouldShowMobileVoiceFab('/chat/abc', false)).toBe(true)
  })

  it('首页打开 AI 面板后显示，关闭时隐藏', () => {
    expect(shouldShowMobileVoiceFab('/', true)).toBe(true)
    expect(shouldShowMobileVoiceFab('/', false)).toBe(false)
    expect(shouldShowMobileVoiceFab('/en', true)).toBe(true)
  })

  it('其他内容页即使面板展开也不占用悬浮位', () => {
    expect(shouldShowMobileVoiceFab('/store', true)).toBe(false)
    expect(shouldShowMobileVoiceFab('/notifications', true)).toBe(false)
    expect(shouldShowMobileVoiceFab(null, true)).toBe(false)
  })
})
