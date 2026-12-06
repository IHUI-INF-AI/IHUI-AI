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
      const nav = src.indexOf('<NavChrome overlay')
      expect(bodyOpen, `${screen} 没有 BlurTargetView`).toBeGreaterThan(-1)
      expect(bodyClose, `${screen} 没有闭合 BlurTargetView`).toBeGreaterThan(bodyOpen)
      expect(nav, `${screen} 没有悬浮顶栏`).toBeGreaterThan(bodyClose)
      expect(src, `${screen} 顶栏没有接本屏取样名`).toMatch(
        /<NavChrome overlay backdropSource=\{backdropSourceFor\([^)]*\)\}>/,
      )
    }
  })

  it('内容让位高度只在 NavChrome 里定义一次', () => {
    const nav = read('src/components/NavChrome.tsx')
    expect(nav).toMatch(
      /export const NAV_CHROME_OVERLAY_HEIGHT = NAVBAR_ROW_HEIGHT_PX \+ TAB_BAR_GAP_TOP_PX/,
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

  it('二级页无页面取样源时,共用 NavChrome 的本地环境取样层', () => {
    const nav = read('src/components/NavChrome.tsx')
    expect(nav).toMatch(/const nativeGlass = target === 'ios' \|\| target === 'android'/)
    expect(nav).toMatch(/ihui-nav-ambient-/)
    expect(nav).toMatch(/GlassBackdropSource/)
    expect(nav).toMatch(/<NavGlassAmbient \/>/)
    expect(nav).toMatch(
      /backdropSource=\{\s*backdropSource \?\? \(localAmbient && target === 'android' \?\s*ambientSource : undefined\)\s*\}/,
    )
    // 本地环境层只铺顶栏自身,不能退化成全屏取样源。
    expect(nav).toMatch(/ambient: \{[\s\S]*?position: 'absolute'[\s\S]*?bottom: 0/)
    // 老二进制 / Android 12 以下仍保留原受光层。
    expect(nav).toMatch(/<GlassBarLighting \/>/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
