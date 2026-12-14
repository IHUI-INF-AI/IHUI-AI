// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * 共享屏页头玻璃插槽锁(2026-12-06,二级页边界第二批)。
 *
 * packages/app 同时跑 Web / 小程序,不能直接依赖原生玻璃包;所以共享层只留
 * GlassHeader 插槽,由 RN App 根部注入 GlassHeaderBackdrop。这里锁四件事:
 * 1) 共享层 GlassHeader 只有在 Provider 注入时才铺背景,Web / 小程序保持原样;
 * 2) RN 宿主必须在 ThemedNavigation 外包 Provider,否则全部共享页头拿不到玻璃;
 * 3) GlassHeaderBackdrop 必须与 NavChrome 同一套 NativeGlassSurface + 本地 ambient 取样源;
 * 4) 意见反馈 / 帮助中心这两个代表页头必须真的用 GlassHeader,不能只写组件不接线;
 * 5) 共享页头批量迁移必须保持覆盖量,且 NavChrome 已带页头的两屏不能重复叠玻璃。
 */
const ROOT = join(import.meta.dirname, '..')
const REPO = join(ROOT, '..', '..')
const read = (rel: string): string => readFileSync(join(REPO, rel), 'utf8')

describe('共享屏页头玻璃插槽', () => {
  it('共享层只在 Provider 注入时铺背景,页头布局由组件单点决定', () => {
    const src = read('packages/app/src/components/GlassHeader.tsx')
    expect(src).toMatch(/createContext<GlassHeaderBackdropRenderer \| null>\(null\)/)
    expect(src).toMatch(/renderBackdrop \? \(/)
    expect(src).toMatch(
      /renderBackdrop\(\{ borderRadius: glassRadius, backdropSource, blurTarget \}\)/,
    )
    expect(src).toMatch(/style=\{\[/)
    expect(src).toMatch(/styles\.host/)
    expect(src).toMatch(/minHeight: GLASS_HEADER_HEIGHT_PX/)
    expect(src).toMatch(/paddingHorizontal: rnSpacing\.lg/)
    expect(src).toMatch(/gap: rnSpacing\.md/)
    expect(src).toMatch(/backgroundColor: 'transparent'/)
    expect(src).toMatch(/function normalizeHeaderChildren/)
    expect(src).toMatch(/fontSize: rnType\.subtitle\.size/)
    expect(src).toMatch(/fontWeight: FONT_WEIGHTS\.semibold/)
    expect(src).toMatch(/fontSize: rnType\.label\.size/)
    expect(src).toMatch(/marginTop: rnSpacing\['2xs'\]/)
  })

  it('RN 根部在 ThemedNavigation 外包 GlassHeaderProvider 与页面取样源 Provider', () => {
    const app = read('apps/mobile-rn/App.tsx')
    expect(app).toMatch(
      /import \{ GlassHeaderProvider, GlassScreenBackdropProvider \} from '@ihui\/rn-app'/,
    )
    expect(app).toMatch(/<GlassHeaderProvider renderBackdrop=\{renderGlassHeaderBackdrop\}>/)
    expect(app).toMatch(
      /<GlassScreenBackdropProvider renderBackdropSource=\{renderGlassScreenBackdrop\}>/,
    )
    // 2026-12-12 口径:<ThemedNavigation> 已带 onNavReady 回调(启动屏单实例收口,
    // 通知冷启动要在导航 onReady 后再 flush),不再是无 props 的空标签 —— 这里只锁
    // "根部由它承载"这个不变量,不锁它带不带 props。
    expect(app).toMatch(/<ThemedNavigation[\s\S]*?\/>/)
    expect(app).toMatch(/function renderGlassHeaderBackdrop/)
    expect(app).toMatch(/function renderGlassScreenBackdrop/)
  })

  it('RN 背景器 iOS 走系统材质,安卓统一走静态冷蓝玻璃(不再分叉取样源)', () => {
    const src = read('apps/mobile-rn/src/components/GlassHeaderBackdrop.tsx')
    expect(src).toMatch(/nativeGlassTarget\(\)/)
    expect(src).toMatch(/if \(target === 'ios'\)/)
    expect(src).toMatch(/<NativeGlassSurface/)
    expect(src).toMatch(/variant="clear"/)
    expect(src).toMatch(/blurRadius=\{8\}/)
    expect(src).toMatch(/refraction=\{false\}/)
    // 安卓不再依赖 GlassBackdropSource:和底栏同一套玻璃底 + 受光层。
    // 2026-12-11 口径:底色不再写死字面量,改由 `glassTint = currentRnTheme() === 'dark'
    // ? tokens.surface.dark : tokens.surface.light` 按 App 内生效主题取(明暗同源),
    // 再以 0.985 收成近实底;锁"分档取色 + 0.985 收口"这条不变量。
    expect(src).not.toMatch(/loadAndroidGlassModule\(\)\?\.|const GlassBackdropSource/)
    expect(src, '未按 App 内生效主题分档取玻璃底色').toMatch(
      /glassTint\s*=\s*scheme === 'dark' \? tokens\.surface\.dark : tokens\.surface\.light/,
    )
    expect(src, '近实底玻璃丢了 0.985 收口').toMatch(/withAlpha\(glassTint, 0\.985\)/)
    expect(src).toMatch(/<GlassBarLighting radius=\{borderRadius\} \/>/)
  })

  it('GlassScreen 包住正文取样,页头作为兄弟层压在上面', () => {
    const screen = read('packages/app/src/components/GlassScreen.tsx')
    expect(screen).toMatch(/export function GlassScreenBackdropProvider/)
    // 2026-12-14:调用契约新增 blurTargetRef(取样源要按 ref 回指本屏),
    // 判据只锁"正文 body 交给取样源渲染"这条接线,不锁剩余参数个数。
    expect(screen).toMatch(/renderBackdropSource\(\{ sourceId, children: body/)
    expect(screen).toMatch(/backdropSource: sourceId/)
    expect(screen).toMatch(/<View style=\{\[styles\.root, style\]\} testID=\{testID\}>/)

    const host = read('apps/mobile-rn/src/components/GlassScreenBackdrop.tsx')
    expect(host).toMatch(
      /<GlassBackdropSource name=\{sourceId\} style=\{\[styles\.fill, \{ backgroundColor \}\]\}>/,
    )
    expect(host).toMatch(/fill: \{ flex: 1 \}/)
  })

  it('意见反馈与帮助中心页头已改走 GlassPage', () => {
    const feedback = read('packages/app/src/features/feedback/FeedbackScreen.tsx')
    expect(feedback).toMatch(/import \{ GlassPage \} from '\.\.\/\.\.\/components\/GlassPage'/)
    expect(feedback).toMatch(
      /<GlassPage[\s\S]*?title=\{(?:titleText \?\? )?t\('feedback\.title'\)\}/,
    )
    expect(feedback).not.toMatch(/<View style=\{styles\.header\}>/)

    const help = read('packages/app/src/features/help/HelpScreen.tsx')
    expect(help).toMatch(/import \{ GlassPage \} from '\.\.\/\.\.\/components\/GlassPage'/)
    expect(help.match(/<GlassPage[\s\S]*?title=\{t\('help\.title'\)\}/g)?.length).toBe(2)
    expect(help).not.toMatch(/<View style=\{styles\.header\}>/)
  })

  it('页头背景器不再挂本地环境光,避免白底页晕出脏黄', () => {
    // 2026-12-09:NavGlassAmbient 仍供 GlassScreenBackdrop 的页面底使用,
    // 但页头背景器已彻底摘掉它 —— 那层"环境光渐变"正是顶栏左上脏黄晕的来源。
    const header = read('apps/mobile-rn/src/components/GlassHeaderBackdrop.tsx')
    expect(header).not.toMatch(/<NavGlassAmbient|nav-ambient-prism/)
    expect(header).not.toMatch(/backgroundColor: tk\.surface\.card[,}]/)
  })

  it('共享页头迁移覆盖量没有回退,且 NavChrome 已带页头的两屏不重复叠玻璃', () => {
    const screens = globSync('packages/app/src/features/**/*Screen.tsx', { cwd: REPO })
    const migrated = screens.filter((file) => read(file).includes('<GlassPage'))
    expect(migrated.length).toBeGreaterThanOrEqual(250)

    const circle = read('apps/mobile-rn/src/screens/CircleIndexScreen.tsx')
    expect(circle).toMatch(/hideHeader/)
    const notification = read('apps/mobile-rn/src/screens/NotificationSettingsScreen.tsx')
    expect(notification).toMatch(/showHeader=\{false\}/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
