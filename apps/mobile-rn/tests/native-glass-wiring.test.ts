// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { androidApiLevel } from '../src/theme/native-glass'

/**
 * 原生玻璃接线锁(2026-12-05)。
 *
 * 真折射不是渐变:iOS 26 必须走 expo-glass-effect 的 UIGlassEffect,Android 13+
 * 必须走 expo-android-glass-view 的 RenderNode 取样 + AGSL。这里锁四件事:
 * 1) 两个 native module 必须“运行时 require + try”,不能在模块顶层静态 import
 *    ——否则 Expo Go / 未重打的旧二进制在 TabBar 加载阶段就崩;
 * 2) Android 13–16 的每屏取样源名字必须按 blurTarget ref 唯一,TabBar 用同一枚 ref 取回
 *    ——主 Tab 的 lazy:false 会让多个屏同时挂载,同名 HashMap 会折射到别的屏;
 * 3) 低版本 / 旧二进制必须保留原有 BlurView + GlassBarLighting 兜底,不能删干净;
 * 4) iOS 顶栏与 Android 底栏都要真的接到 NativeGlassSurface,不能只写常量不渲染。
 */
const ROOT = join(import.meta.dirname, '..')
const read = (rel: string): string => readFileSync(join(ROOT, rel), 'utf8')

describe('原生玻璃接线', () => {
  it('Android sdkIntFull 按 major*100000+minor 解码', () => {
    expect(androidApiLevel(3_300_000)).toBe(33)
    expect(androidApiLevel(3_200_000)).toBe(32)
    expect(androidApiLevel(3_720_000)).toBe(37)
    // 旧包若给裸 API 号,不能被 floor 成 0。
    expect(androidApiLevel(33)).toBe(33)
    expect(androidApiLevel(0)).toBe(0)
  })

  it('两个 native module 都延迟 require,且失败时静默回落', () => {
    const src = read('src/theme/native-glass.ts')
    expect(src).toMatch(/loadIosGlassModule\(\): IosGlassModule \| null/)
    expect(src).toMatch(/loadAndroidGlassModule\(\): AndroidGlassModule \| null/)
    expect(src).toMatch(/require\('expo-glass-effect'\)/)
    expect(src).toMatch(/require\('expo-android-glass-view'\)/)
    expect(src).toMatch(/catch \{[\s\S]*?= null/)
    // 模块顶层不得出现静态 import:两个包在 *.ios.js / *.android.js 顶层就 requireNativeView。
    expect(src, 'native-glass 顶层又静态 import 了原生包').not.toMatch(
      /import\s+\{[^}]*\}\s+from\s+'expo-(?:glass-effect|android-glass-view)'/,
    )
  })

  it('Android 13+ 才启用,低版本保留兜底', () => {
    const src = read('src/theme/native-glass.ts')
    // sdkIntFull 是 major*100000+minor:必须先解码,不能拿 33 直接比。
    expect(src).toMatch(/androidGlassAvailableFromInfo/)
    // 2026-12-14 起启用条件不再看 API 33 下限(真机 hiddenapi denied),
    // 改由平台公共 backdrop 的 supported 决定 —— 判据跟着唯一真相源走。
    expect(src).toMatch(/platformBackdropFromInfo\(info\)/)
    expect(src).toMatch(/Platform\.OS !== 'android'/)

    const tabBar = read('src/components/TabBar.tsx')
    expect(tabBar, 'TabBar 没有原生玻璃优先分支').toMatch(/nativeGlass\s*\?/)
    expect(tabBar, 'TabBar 没有保留 BlurView 兜底').toMatch(
      /<BlurView[\s\S]*?<GlassBarLighting pressGlow=\{pressGlow\} radius=\{TAB_BAR_RADIUS\} \/>/,
    )
    expect(tabBar, 'TabBar 没有把本屏取样名传给 AndroidGlassView').toMatch(
      /backdropSource=\{nativeBackdrop\}/,
    )
    // 材质走 CLEAR(自身 0 alpha),底栏另补不透明 tint + 24px 模糊保证可读性。
    // 2026-12-09 二修(真机实测):"页面底色 32% + 14px"在白页面与页面融成一片,
    // 改冷蓝 #c7e0f5 52% + 16px;
    // 2026-12-10 二轮真机定谳(资讯页卡片/我的页整行文字透上来与标签叠字):暗 0.90 / 亮 0.84;
    // 2026-12-13 常量归位到 theme/glass-bar-surface 的 GLASS_TAB_SCRIM_DARK / GLASS_TAB_SCRIM_LIGHT
    // (与遮罩同源,原 GLASS_TAB_TINT_LIGHT 改名并随同族收口)。
    // 锁的是"可读性 tint 仍在 + 亮档取那枚 scrim 常量 + 24px 模糊",不锁三元表达式的排版。
    expect(tabBar, '底栏原生玻璃没用 CLEAR 材质').toMatch(/variant="clear"/)
    expect(tabBar, '底栏原生玻璃丢了可读性 tint').toMatch(/tintColor=\{withAlpha\(/)
    expect(tabBar, '底栏原生玻璃的亮档 scrim 常量丢了(GLASS_TAB_SCRIM_LIGHT)').toMatch(
      /GLASS_TAB_SCRIM_LIGHT/,
    )
    expect(tabBar, '亮档 tint 不得再退回 52% —— 会与页面内容叠字').not.toMatch(/,\s*0\.52,?\s*\)/)
    expect(tabBar, '底栏原生玻璃丢了 24px 模糊').toMatch(/blurRadius=\{24\}/)
    // 原生材质已自带 rim/sheen;底栏只叠一层轻量受光层(1px 高光 + 底暗边),
    // 2026-12-09 二修把"只补按压径向光(pressOnly)"改成"轻量受光层 + radius",
    // 真机上 pressOnly 的径向光在浅色底栏几乎不可见,且会与选中图标裁切打架。
    const nativeBranch = tabBar.match(/nativeGlass \? \([\s\S]*?\) : \(/)?.[0] ?? ''
    expect(nativeBranch, '原生底栏没有接受光层').toMatch(
      /<GlassBarLighting pressGlow=\{pressGlow\} radius=\{TAB_BAR_RADIUS\} \/>/,
    )
  })

  it('每屏取样名按 ref 唯一,TabBar 用同一枚 ref 取回', () => {
    const blur = read('src/platform/blur.tsx')
    expect(blur).toMatch(/backdropNames = new WeakMap<object, string>\(\)/)
    expect(blur).toMatch(/backdropSourceFor\(ref: unknown\): string/)
    expect(blur).toMatch(/backdropNames\.set\(key, name\)/)
    expect(blur).toMatch(/backdropSourceFor\(ref\)/)

    const tabBar = read('src/components/TabBar.tsx')
    expect(tabBar).toMatch(/backdropSourceFor\(blurTarget\)/)
    expect(tabBar, 'TabBar 仍写死共享名,多屏会互相覆盖').not.toMatch(
      /backdropSource=\{TAB_BAR_GLASS_BACKDROP_SOURCE\}/,
    )
  })

  it('共享页头玻璃壳与原生顶栏都真的渲染 NativeGlassSurface', () => {
    const nav = read('src/components/NavChrome.tsx')
    expect(nav, 'NavChrome 没有接共享玻璃壳').toMatch(/<GlassHeaderSurface/)
    expect(nav, 'NavChrome 又自绘了第二层玻璃').not.toMatch(/<NativeGlassSurface/)
    const shared = read('../../packages/app/src/components/GlassHeader.tsx')
    expect(shared, '共享层没有可复用的玻璃壳').toMatch(/export function GlassHeaderSurface/)
    expect(shared, '共享玻璃壳没有注入原生玻璃').toMatch(
      /renderBackdrop\(\{ borderRadius: glassRadius, backdropSource, blurTarget \}\)/,
    )

    const backdrop = read('src/components/GlassHeaderBackdrop.tsx')
    expect(backdrop, '共享页头没有原生玻璃分支').toMatch(
      /nativeGlassTarget\(\)[\s\S]*?<NativeGlassSurface/,
    )
    expect(backdrop, '顶栏原生玻璃没用 CLEAR 材质').toMatch(/variant="clear"/)
    expect(backdrop, '顶栏原生玻璃丢了 8px 模糊').toMatch(/blurRadius=\{8\}/)
    // 2026-12-09:取样源壳已从页头背景器挪到 GlassScreenBackdrop(包住正文),
    // 页头背景器只消费 sourceId;NavGlassAmbient 不再挂在页头。
    const host = read('src/components/GlassScreenBackdrop.tsx')
    expect(host, '二级页正文没有接到 Android GlassBackdropSource').toMatch(
      /<GlassBackdropSource[\s\S]*?name=\{sourceId\}/,
    )
    expect(backdrop, '页头背景器又挂回了本地环境光').not.toMatch(/<NavGlassAmbient/)

    const surface = read('src/components/NativeGlassSurface.tsx')
    expect(surface).toMatch(/target === 'ios'[\s\S]*?loadIosGlassModule\(\)\?\.GlassView/)
    expect(surface).toMatch(
      /target === 'android'[\s\S]*?loadAndroidGlassModule\(\)\?\.AndroidGlassView/,
    )
    expect(surface, 'NativeGlassSurface 用静态 import 会在旧二进制崩').not.toMatch(
      /import\s+\{[^}]*\}\s+from\s+'expo-(?:glass-effect|android-glass-view)'/,
    )
    // Android 2.0.0 公开类型里的 AGSL 参数必须真的透传,否则“可调折射”只是声明。
    for (const prop of ['blurRadius', 'refraction']) {
      expect(surface, `NativeGlassSurface 没有透传 ${prop}`).toMatch(
        new RegExp(`${prop}=\\{${prop}\\}`),
      )
    }
  })

  it('package.json 两个依赖都在,且 Android 包带 expo module 配置', () => {
    const pkg = JSON.parse(read('package.json')) as {
      dependencies: Record<string, string>
    }
    expect(pkg.dependencies['expo-glass-effect']).toBeTruthy()
    expect(pkg.dependencies['expo-android-glass-view']).toBe('2.0.0')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
