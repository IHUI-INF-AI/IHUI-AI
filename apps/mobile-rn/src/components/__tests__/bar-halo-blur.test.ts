// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * 底栏透明区「去液态玻璃」反向回归锁(2027-01-01 round34)。
 *
 * 历史:2026-12-19 曾为底栏透明区引入自研 Android 原生背景模糊模块
 * `IHUIGlassBlur/GlassBlurView` 与 JS 取样层 `BarHaloBlurTarget/BarHaloBlurLayer`;
 * 2026-12-14 李总已定案「本项目彻底不用液态玻璃」,round34 彻底删除整条原生模糊链:
 * 底栏胶囊下方悬浮空隙改用实色页面背景封闭,保留 `BarHaloMask` 24px 边缘渐变。
 * 本测试把「不得回潮」钉死:
 *   1. 原生模块目录与 JS 取样层目录不得存在,桶文件不得再导出;
 *   2. BottomFadeMask 胶囊模式必须用实色 `bottom-bar-solid` 封底,不得再接任何 blur props;
 *   3. TabBar / PageFrame / 全部挂 TabBar 的屏不得再出现 blurRef / blurTarget / blurVersion;
 *   4. 扫描器必须覆盖 apps/mobile-rn/modules 与 .kt/.java/.swift/.m/.mm/.h 原生扩展名。
 */
const root = resolve(__dirname, '../../../../..')
const readSrc = (p: string): string => readFileSync(resolve(root, p), 'utf8')

describe('底栏透明区已实底化(去背景模糊反向回归锁 round34)', () => {
  it('自研 Android 原生玻璃模糊模块与 JS 模糊取样层已彻底删除', () => {
    expect(
      existsSync(resolve(root, 'apps/mobile-rn/modules/glass-blur')),
      'apps/mobile-rn/modules/glass-blur 不得回潮',
    ).toBe(false)
    expect(
      existsSync(resolve(root, 'packages/app/src/components/bar-halo-blur')),
      'packages/app/src/components/bar-halo-blur 不得回潮',
    ).toBe(false)
    expect(
      existsSync(resolve(root, 'apps/mobile-rn/tests/__mocks__/expo-blur.ts')),
      'expo-blur 测试替身应随模糊链删除',
    ).toBe(false)
    const modulesDir = resolve(root, 'apps/mobile-rn/modules')
    if (existsSync(modulesDir)) {
      const names = readdirSync(modulesDir)
      expect(names, 'modules 目录仍残留 glass-blur').not.toContain('glass-blur')
      expect(names, '健康数据模块被误删').toContain('health-data')
    }
  })

  it('桶文件、共享契约与测试工具链不再导出/引用模糊取样件', () => {
    for (const p of [
      'packages/app/src/components/index.ts',
      'packages/app/src/index.ts',
      'packages/shared/src/ui/bottom-fade-spec.ts',
      'apps/mobile-rn/vitest.config.ts',
      'apps/mobile-rn/tests/__mocks__/ihui-rn-app.ts',
    ]) {
      expect(readSrc(p), `${p} 仍引用已删除的模糊取样链`).not.toMatch(
        /BarHaloBlur|IHUIGlassBlur|GlassBlurView|BOTTOM_BAR_BLUR_RADIUS_DP|blurStripHeightPx|blurTarget|blurVersion/,
      )
    }
    const spec = readSrc('packages/shared/src/ui/bottom-fade-spec.ts')
    expect(spec, '共享契约仍残留泛型模糊目标参数').not.toMatch(/TBlurTarget/)
    expect(spec, '共享契约必须提供胶囊下方空隙实底填充高度 fillGapPx').toMatch(/fillGapPx\?: number/)
  })

  it('BottomFadeMask 胶囊模式改用实色页面背景封底并保留 BarHaloMask 渐变', () => {
    const src = readSrc('apps/mobile-rn/src/components/BottomFadeMask.tsx')
    expect(src, 'BottomFadeMask 又接回背景模糊').not.toMatch(
      /BarHaloBlur|blurTarget|blurVersion|blurStripHeightPx|blurHeight|blurGap/,
    )
    expect(src, 'BottomFadeMask 没铺实色页面背景封住胶囊下方空隙').toMatch(
      /testID="bottom-bar-solid"[\s\S]*?backgroundColor:\s*bg/,
    )
    expect(src, '实底填充没按空隙 + 圆角半径计算高度').toMatch(
      /const fillGap = fillGapPx \?\? offsetFromBottom[\s\S]*?const fillHeight = fillGap \+ radius/,
    )
    expect(src, '底栏胶囊上方 24px 现成边缘渐变被删').toMatch(
      /<BarHaloMask[\s\S]*?anchor="bottom"[\s\S]*?offsetFromBottom=\{offsetFromBottom\}[\s\S]*?sideInset=\{insetX\}[\s\S]*?cornerRadius=\{radius\}/,
    )
    expect(
      src.indexOf('testID="bottom-bar-solid"'),
      '实底填充必须在边缘渐变遮罩之前挂载',
    ).toBeLessThan(src.indexOf('<BarHaloMask'))
  })

  it('TabBar 不再接收模糊取样参数,改把 floatGap 交给实底填充', () => {
    const src = readSrc('apps/mobile-rn/src/components/TabBar.tsx')
    expect(src, 'TabBar 又接回模糊取样 props').not.toMatch(
      /BarHaloBlur|blurTarget|blurVersion|blurStripHeightPx/,
    )
    expect(src, 'TabBar 没把胶囊下方悬浮空隙 floatGap 交给实底填充').toMatch(
      /<BottomFadeMask[\s\S]*?offsetFromBottom=\{capsuleTopOffset\}[\s\S]*?fillGapPx=\{floatGap\}/,
    )
    expect(src, 'TabBar 没把胶囊留边/圆角交给遮罩层').toMatch(
      /<BottomFadeMask[\s\S]*?capsuleInsetPx=\{TAB_BAR_FLOAT_MARGIN_H\}[\s\S]*?capsuleRadiusPx=\{TAB_BAR_RADIUS\}/,
    )
  })

  it('TabBar 胶囊层必须压在实底遮罩层之上,不能被底部封底横切下沿', () => {
    const styles = readSrc('apps/mobile-rn/src/components/TabBar.styles.ts')
    const mask = readSrc('apps/mobile-rn/src/components/BottomFadeMask.tsx')
    const maskZIndex = Number(mask.match(/zIndex\s*=\s*(\d+)/)?.[1] ?? Number.NaN)
    const wrapperBlock = styles.match(/wrapper:\s*\{([\s\S]*?)\}\s*satisfies ViewStyle/)
    const wrapperBody = wrapperBlock?.[1] ?? ''
    const wrapperZIndex = Number(wrapperBody.match(/zIndex:\s*(\d+)/)?.[1] ?? Number.NaN)
    expect(maskZIndex, 'BottomFadeMask 默认 zIndex 解析失败').toBeGreaterThan(0)
    expect(
      wrapperZIndex,
      'TabBar 胶囊 wrapper 的 zIndex 必须高于 BottomFadeMask 默认 zIndex,否则实底封底会盖住胶囊下沿(1.48.0 模拟器实测裁切)',
    ).toBeGreaterThan(maskZIndex)
  })

  it('PageFrame 与全部挂 TabBar 的屏不再包取样宿主或传 blur props', () => {
    const frame = readSrc('packages/app/src/components/PageFrame.tsx')
    expect(frame, 'PageFrame 又接回正文取样宿主').not.toMatch(
      /BarHaloBlur|contentBlurRef|onContentBlurReady/,
    )
    const screensDir = 'apps/mobile-rn/src/screens'
    const files = readdirSync(resolve(root, screensDir)).filter((f) => f.endsWith('.tsx'))
    const withTabBar = files.filter((f) => readSrc(`${screensDir}/${f}`).includes('<TabBar'))
    expect(withTabBar.length, '一个挂 TabBar 的屏都没扫到,判据失效').toBeGreaterThan(8)
    for (const f of files) {
      expect(readSrc(`${screensDir}/${f}`), `${f} 仍残留底栏模糊接线`).not.toMatch(
        /BarHaloBlur|blurRef|blurVersion|onBlurReady|contentBlurRef|onContentBlurReady/,
      )
    }
  })

  it('顶栏仍只走现成边缘渐变,不接灰阶 blur 取样', () => {
    for (const p of [
      'apps/mobile-rn/src/components/NavChrome.tsx',
      'packages/app/src/components/BarHaloMask.tsx',
    ]) {
      expect(readSrc(p), `${p} 不该接 blur 取样`).not.toMatch(
        /blurTarget|blurVersion|BarHaloBlur/,
      )
    }
  })

  it('全站扫描器补上原生模块目录与原生扩展名,并拦下原生模糊 API', () => {
    const scanner = readSrc('scripts/lib/no-glass-scan.mjs')
    expect(scanner, '扫描根未覆盖 apps/mobile-rn/modules').toContain(
      "'apps/mobile-rn/modules'",
    )
    expect(scanner, '扫描扩展名未覆盖 .kt/.java/.swift 等原生源码').toMatch(
      /kt\|java\|swift|swift\|.*kt/s,
    )
    expect(scanner, '原生背景模糊规则未覆盖 GlassBlur 系列').toMatch(
      /GlassBlurView|IHUIGlassBlur/,
    )
    expect(scanner, '原生背景模糊规则未覆盖 iOS / Windows 原生模糊 API').toMatch(
      /UIBlurEffect/,
    )
  })
})
