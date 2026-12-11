// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * 顶栏“悬浮取样”接线锁(2026-12-05)。
 *
 * Android 13–16 的真折射要求玻璃背后有一块独立的 RenderNode 取样源:
 * 顶栏不能和正文一起包在 `BlurTargetView` 里面(否则 `SourceBackdrop.source`
 * 会判定玻璃在自己的源里并返回 null),只能把正文铺到 y=0、顶栏做成绝对
 * 兄弟层。这里锁四件事:
 * 1) 5 个主 Tab 都改成悬浮顶栏,并且顶栏排在取样源之后;
 * 2) 内容区用同一个高度常量让位,不能在五处各写一个 50/44;
 * 3) Android 17 QPR(SDK 37.2)+ 无取样源时也能自动启用原生玻璃;
 * 4) 共享屏只接受顶部留白参数,不把 RN 的布局常量带进跨端组件。
 */
const ROOT = join(import.meta.dirname, '..')
const REPO = join(ROOT, '..', '..')
const read = (rel: string): string => readFileSync(join(ROOT, rel), 'utf8')
const readRepo = (rel: string): string => readFileSync(join(REPO, rel), 'utf8')

const MAIN_TABS = [
  'AgentScreen',
  'PlazaScreen',
  'CommunityMainScreen',
  'NewsScreen',
  'ProfileScreen',
] as const

describe('主 Tab 悬浮顶栏取样', () => {
  it('五主 Tab 都把 NavChrome 放在 BlurTargetView 之后,并使用 overlay', () => {
    for (const screen of MAIN_TABS) {
      const src = read(`src/screens/${screen}.tsx`)
      const bodyOpen = src.indexOf('<BlurTargetView')
      const bodyClose = src.indexOf('</BlurTargetView>', bodyOpen)
      // 2026-12-11:`<NavChrome` 与 `overlay` 常被 prettier 折到两行,
      // 位置判据回到"NavChrome 开标签整体在取样层之后",overlay 用跨行窗口认。
      const nav = src.indexOf('<NavChrome')
      expect(bodyOpen, `${screen} 没有 BlurTargetView`).toBeGreaterThan(-1)
      expect(bodyClose, `${screen} 没有闭合 BlurTargetView`).toBeGreaterThan(bodyOpen)
      expect(nav, `${screen} 没有悬浮顶栏`).toBeGreaterThan(bodyClose)
      expect(
        src.slice(nav, nav + 240),
        `${screen} 的 NavChrome 没开 overlay(悬浮顶栏会退回占位流)`,
      ).toMatch(/\boverlay\b/)
      expect(src, `${screen} 顶栏没有接本屏取样名`).toMatch(
        /<NavChrome[\s\S]{0,240}?backdropSource=\{backdropSourceFor\([^)]*\)\}/,
      )
    }
  })

  it('内容让位高度只在 NavChrome 里定义一次', () => {
    const nav = read('src/components/NavChrome.tsx')
    expect(nav).toMatch(
      /export const NAV_CHROME_OVERLAY_HEIGHT = GLASS_HEADER_HEIGHT_PX \+ TAB_BAR_GAP_TOP_PX/,
    )
    for (const screen of MAIN_TABS) {
      const src = read(`src/screens/${screen}.tsx`)
      expect(src, `${screen} 没有引用统一高度`).toMatch(/NAV_CHROME_OVERLAY_HEIGHT/)
      expect(src, `${screen} 自己写死了顶栏高度`).not.toMatch(/paddingTop:\s*5\d\b/)
    }
  })

  it('共享屏只提供顶部留白参数,不引用 RN 端常量', () => {
    const article = readRepo('packages/types/src/app-content.ts')
    expect(article).toMatch(/contentTopPadding\?: number/)
    expect(article).toMatch(
      /contentTopPadding\?: number[\s\S]*?contentBottomPadding\?: number|contentBottomPadding\?: number[\s\S]*?contentTopPadding\?: number/,
    )

    const articleScreen = readRepo('packages/app/src/features/article-list/ArticleListScreen.tsx')
    expect(articleScreen).toMatch(/contentTopPadding = 0/)
    expect(articleScreen).toMatch(/paddingTop: contentTopPadding/)

    const community = readRepo('packages/app/src/features/community-home/CommunityHomeScreen.tsx')
    expect(community).toMatch(/contentPaddingTop\?: number/)
    expect(community).toMatch(
      /contentPaddingTop === undefined \? null : \{ paddingTop: contentPaddingTop \}/,
    )

    const plaza = readRepo('packages/app/src/features/plaza/PlazaScreen.tsx')
    expect(plaza).toMatch(/contentTopPadding = 0/)
    expect(plaza).toMatch(/paddingTop: contentTopPadding/)
  })

  it('二级页无页面取样源时,共用共享页头的本地环境取样层', () => {
    const nav = read('src/components/NavChrome.tsx')
    expect(nav).toMatch(/<GlassHeaderSurface/)
    // 2026-12-11:原生玻璃分档已收进共享壳(GlassHeaderBackdrop 的 target 分支,
    // 由 shared-header-glass 那组用例锁),NavChrome 不得再自己写一份 nativeGlass 分档。
    expect(nav, 'NavChrome 又自己分档原生玻璃,顶栏会与共享壳分叉').not.toMatch(
      /const nativeGlass = target ===/,
    )

    const header = readRepo('packages/app/src/components/GlassHeader.tsx')
    const backdrop = read('src/components/GlassHeaderBackdrop.tsx')
    expect(header).toMatch(/GlassHeaderSurface/)
    // 2026-12-11 定案:假取样层整族退场 —— NavGlassAmbient 的"环境光渐变"在白底页上
    // 会晕出一圈脏黄,ihui-header-ambient-* 与之同批删除。这里锁"不许回潮"。
    expect(backdrop, '假取样层 NavGlassAmbient 回潮了').not.toMatch(/<NavGlassAmbient/)
    expect(backdrop, '假取样 id(ihui-header-ambient-)回潮了').not.toMatch(/ihui-header-ambient-/)
    // 代码面不得再 import/使用假取样源(文件头注释允许保留历史说明)。
    expect(backdrop, '安卓又去 import GlassBackdropSource 假取样源').not.toMatch(
      /^import[^\n]*GlassBackdropSource/m,
    )
    // 取样源唯一来源 = 本屏 ref 派生的 androidBackdrop(或调用方显式传入)。
    expect(backdrop, '安卓取样源不是由本屏 ref 派生').toMatch(
      /const androidBackdrop = backdropSource \?\? \(blurTarget \? backdropSourceFor\(blurTarget\) : undefined\)/,
    )
    expect(backdrop, '原生玻璃没把 androidBackdrop 传给取样').toMatch(
      /backdropSource=\{androidBackdrop\}/,
    )
    // 本地环境层只铺顶栏自身,不能退化成全屏取样源。
    expect(backdrop).toMatch(/fill: \{[\s\S]*?position: 'absolute'[\s\S]*?bottom: 0/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
