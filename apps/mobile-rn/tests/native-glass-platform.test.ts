// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  androidGlassAvailableFromInfo,
  iosGlassAvailableFromFlags,
  platformBackdropFromInfo,
} from '../src/theme/native-glass'

/**
 * 原生玻璃平台能力判据(2026-12-05)。
 *
 * 三个纯函数是 `hasAndroidNativeGlass` / `hasAndroidPlatformBackdrop` /
 * `hasIosNativeGlass` 的唯一判定核。这里直接喂平台返回值,锁死三档:
 * - Android 37.2 QPR 的 `supported=true` 必须放行,37.0 的 false 必须拦住;
 * - Android 12(API 31)不得启用 AGSL 真玻璃;
 * - iOS 26 的系统双判任一 false 必须回落。
 */
describe('原生玻璃平台能力判据', () => {
  it('Android 37.2 QPR:supported=true 才允许无取样源启用', () => {
    expect(platformBackdropFromInfo({ supported: true, sdkIntFull: 3_720_000 })).toBe(true)
    expect(platformBackdropFromInfo({ supported: false, sdkIntFull: 3_720_000 })).toBe(false)
    expect(platformBackdropFromInfo({ supported: false, sdkIntFull: 3_700_000 })).toBe(false)
    expect(platformBackdropFromInfo(null)).toBe(false)
  })

  it('Android 13+ 才启用 AGSL,12 及以下回落', () => {
    expect(androidGlassAvailableFromInfo({ sdkIntFull: 3_300_000 })).toBe(true)
    expect(androidGlassAvailableFromInfo({ sdkIntFull: 3_700_000 })).toBe(true)
    expect(androidGlassAvailableFromInfo({ sdkIntFull: 3_100_000 })).toBe(false)
    expect(androidGlassAvailableFromInfo({ sdkIntFull: 33 })).toBe(true)
    expect(androidGlassAvailableFromInfo({ sdkIntFull: 0 })).toBe(false)
    expect(androidGlassAvailableFromInfo(null)).toBe(false)
  })

  it('iOS 26 系统玻璃双判:任一 false 必须回落', () => {
    expect(iosGlassAvailableFromFlags(true, true)).toBe(true)
    expect(iosGlassAvailableFromFlags(true, false)).toBe(false)
    expect(iosGlassAvailableFromFlags(false, true)).toBe(false)
    expect(iosGlassAvailableFromFlags(false, false)).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
