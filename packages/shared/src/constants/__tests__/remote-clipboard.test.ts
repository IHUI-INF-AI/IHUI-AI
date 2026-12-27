import { describe, expect, it } from 'vitest'
import {
  REMOTE_CLIPBOARD_MAX_CHARS,
  isRemoteClipboardTextAllowed,
  isRemoteClipboardTextTooLarge,
  normalizeRemoteClipboardText,
  shouldBroadcastRemoteClipboard,
} from '../remote-clipboard'

describe('remote-clipboard 共享边界', () => {
  it('只接受字符串，空值与超限文本不允许同步', () => {
    expect(normalizeRemoteClipboardText(' a\nb ')).toBe(' a\nb ')
    expect(normalizeRemoteClipboardText(null)).toBe('')
    expect(isRemoteClipboardTextAllowed('')).toBe(false)
    expect(isRemoteClipboardTextAllowed('中文😀\n')).toBe(true)
    expect(isRemoteClipboardTextAllowed('x'.repeat(REMOTE_CLIPBOARD_MAX_CHARS))).toBe(true)
    expect(isRemoteClipboardTextAllowed('x'.repeat(REMOTE_CLIPBOARD_MAX_CHARS + 1))).toBe(false)
    expect(isRemoteClipboardTextTooLarge('x'.repeat(REMOTE_CLIPBOARD_MAX_CHARS))).toBe(false)
    expect(isRemoteClipboardTextTooLarge('x'.repeat(REMOTE_CLIPBOARD_MAX_CHARS + 1))).toBe(true)
  })

  it('相同内容不重复广播，不同内容才广播', () => {
    expect(shouldBroadcastRemoteClipboard('hello', 'hello')).toBe(false)
    expect(shouldBroadcastRemoteClipboard('hello', '')).toBe(true)
    expect(shouldBroadcastRemoteClipboard('', '')).toBe(false)
    expect(shouldBroadcastRemoteClipboard('x'.repeat(REMOTE_CLIPBOARD_MAX_CHARS + 1), '')).toBe(false)
  })
})