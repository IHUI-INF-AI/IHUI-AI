// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 社区 banner「无图兜底装饰」三端同源守护（2026-11-30 立）。
 *
 * 立因：同一套同心圆环 + ✦ 纹理此前在 web / RN / 小程序各写了一份数字，而且**互不相同**——
 *   web 走 Tailwind 档（h-24 w-24 = 96、h-12 w-12 = 48、h-9 w-9 = 36）
 *   RN 走 StyleSheet 字面量（88/46、44/23、36）
 *   小程序走 JSX 内联 px/rpx（88/46、44/23、72rpx=36、36rpx、18rpx）
 * 三端屏幕上是三个大小/位置不同的装饰。守门 128 只比 miniapp↔RN 的 Carousel 一对，
 * web 那腿不在射程 ⇒ 差异一直没人报（"判据没照到的地方，就会一直安静"）。
 *
 * 该族已收口到 packages/shared/src/ui/carousel-spec.ts 的
 * communityBannerRingStyle / communityBannerSparkleStyle。本测试守的就是"不要又各写一份"：
 * 端内一旦重新出现这些装饰数字，或端内不再引用共享出口，立即报红。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

const SPEC = 'packages/shared/src/ui/carousel-spec.ts'
const WEB = 'apps/web/app/(main)/community/PageClient.tsx'
const RN = 'packages/app/src/features/community-home/CommunityHomeScreen.tsx'
const MINIAPP = 'apps/miniapp-taro/src/components/Carousel.tsx'

const read = (rel) => readFileSync(join(ROOT, rel), 'utf8')

test('D1 共享出口存在，且两环 + ✦ 的几何常量只在这一处持有', () => {
  const src = read(SPEC)
  assert.match(src, /export function communityBannerRingStyle/, '缺 communityBannerRingStyle')
  assert.match(src, /export function communityBannerSparkleStyle/, '缺 communityBannerSparkleStyle')
  // 88 / 46 是两环直径，44 / 23 是半径，36 是 ✦ 字号
  for (const n of ['88', '46', '44', '23']) {
    assert.match(
      src,
      new RegExp(`(size: ${n}|radius: ${n}|offset[A-Za-z]*: [-]?${n})`),
      `spec 里应持有 ${n} 这一档`,
    )
  }
  assert.match(src, /size: 36/, 'spec 里应持有 ✦ 的 36 档')
})

test('D2 三端都从共享出口取装饰几何（引用共同体，不是各自复制函数体）', () => {
  for (const [rel, names] of [
    [WEB, /communityBannerRingStyle/],
    [RN, /communityBannerRingStyle/],
    [MINIAPP, /communityBannerRingStyle/],
  ]) {
    assert.ok(existsSync(join(ROOT, rel)), `${rel} 不存在 ⇒ 取材面变了，本测试需同步`)
    const src = read(rel)
    assert.match(src, names, `${rel} 未引用共享出口`)
    assert.match(src, /communityBannerSparkleStyle/, `${rel} 未引用 ✦ 的共享出口`)
  }
})

test('D3 web 侧不得再自持 Tailwind 档装饰尺寸（h-24 w-24 / h-12 w-12 / h-9 w-9）', () => {
  const src = read(WEB)
  for (const cls of ['h-24 w-24', 'h-12 w-12', 'h-9 w-9', '-right-6', '-top-7']) {
    assert.ok(!src.includes(cls), `web 又出现自持装饰档 "${cls}"，应改回 spec 出口`)
  }
})

test('D4 RN 侧装饰 StyleSheet 不得再写字面量（width: 88 / borderRadius: 44 …）', () => {
  const src = read(RN)
  for (const lit of [
    'width: 88',
    'height: 88',
    'borderRadius: 44',
    'width: 46',
    'height: 46',
    'borderRadius: 23',
    'fontSize: 36',
  ]) {
    assert.ok(!src.includes(lit), `RN 又出现装饰字面量 "${lit}"，应改回 spec 出口`)
  }
})

test('D5 小程序侧装饰不得再写 px/rpx 字面量（88px / 44px / 72rpx …）', () => {
  const src = read(MINIAPP)
  for (const lit of ["'88px'", "'46px'", "'44px'", "'23px'", "'72rpx'", "'36rpx'", "'18rpx'"]) {
    assert.ok(!src.includes(lit), `小程序又出现装饰字面量 ${lit}，应改回 spec 出口`)
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
