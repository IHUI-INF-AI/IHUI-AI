// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { isZeroPixelImageSource } from '../Carousel'

/**
 * 轮播 `onLoad` 的「一像素都没画」判据回归锁(2026-12-16 真机实证)。
 *
 * 现场:智能体页首屏顶着一整块白卡 + 半透明标题条,下方列表正常。根因不是没图源,
 * 而是头像源 404 时 RN 仍回调 `onLoad`、`nativeEvent.source` 为 0×0,旧代码无条件
 * 记成"已加载",于是 `loadTimeoutMs` 只追杀"未加载且未失败"的 slide,永远放过它。
 *
 * 这里钉住判据本身:明确的 0 维度必须判死;字段缺失必须放行(交给超时兜底),
 * 免得因为平台少给一个字段就把正常图片摘掉。
 */
describe('Carousel isZeroPixelImageSource', () => {
  it('0×0 回执判死(真机 404 头像的实际形态)', () => {
    expect(isZeroPixelImageSource({ width: 0, height: 0 })).toBe(true)
  })

  it('任一维度明确为 0 即判死', () => {
    expect(isZeroPixelImageSource({ width: 0, height: 480 })).toBe(true)
    expect(isZeroPixelImageSource({ width: 720, height: 0 })).toBe(true)
  })

  it('字符串型 0 同样判死(原生回执类型不保证是 number)', () => {
    expect(isZeroPixelImageSource({ width: '0', height: '0' })).toBe(true)
  })

  it('正常尺寸放行', () => {
    expect(isZeroPixelImageSource({ width: 720, height: 480 })).toBe(false)
    expect(isZeroPixelImageSource({ width: '720', height: '480' })).toBe(false)
  })

  it('字段缺失一律放行,交给 loadTimeoutMs 兜底', () => {
    expect(isZeroPixelImageSource(undefined)).toBe(false)
    expect(isZeroPixelImageSource(null)).toBe(false)
    expect(isZeroPixelImageSource({})).toBe(false)
    expect(isZeroPixelImageSource({ width: undefined, height: undefined })).toBe(false)
    // 只缺一个维度也不算判死依据:另一个维度正常就够了
    expect(isZeroPixelImageSource({ height: 480 })).toBe(false)
    expect(isZeroPixelImageSource({ width: 720 })).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
