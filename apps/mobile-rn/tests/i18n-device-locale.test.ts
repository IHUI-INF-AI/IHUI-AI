// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 设备/App 语言标签 → 本端 Locale 的映射锁。
 *
 * 2026-12-13 真机实测:只设 app locale=en-US 时启动屏已英文,登录页仍中文 ——
 * Provider 只读 AsyncStorage,没存偏好的新装设备永远回落中文。本套钉住映射表,
 * 保证 en/ja/ko/zh-TW 都按标签落到对应语言,未知语言回落默认中文。
 */
import { describe, expect, it } from 'vitest'
import { resolveLocaleTag } from '../src/i18n'

describe('resolveLocaleTag(设备/App 语言标签)', () => {
  it.each([
    ['en-US', 'en'],
    ['en_GB', 'en'],
    ['ja-JP', 'ja'],
    ['ko-KR', 'ko'],
    ['zh-CN', 'zh-CN'],
    ['zh-Hans-CN', 'zh-CN'],
    ['zh', 'zh-CN'],
    ['zh-TW', 'zh-TW'],
    ['zh-HK', 'zh-TW'],
    ['zh-MO', 'zh-TW'],
    ['zh-Hant-CN', 'zh-TW'],
    ['fr-FR', 'zh-CN'],
    [undefined, 'zh-CN'],
    [null, 'zh-CN'],
  ])('%s → %s', (raw, expected) => {
    expect(resolveLocaleTag(raw)).toBe(expected)
  })
})
