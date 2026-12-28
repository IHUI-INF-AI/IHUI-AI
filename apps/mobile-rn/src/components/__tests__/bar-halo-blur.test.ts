// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BOTTOM_BAR_BLUR_RADIUS_DP } from '@ihui/shared/ui/bottom-fade-spec'

/**
 * 底栏透明区「真背景模糊」回归锁(2026-12-19 李总「底部透内容要有模糊啊」)。
 *
 * 顶栏与胶囊上方 24px 仍走现成 `EdgeFadeMask` 边缘渐变,不接模糊;只有底栏透明区
 * (胶囊底到屏幕底这条可见悬浮空隙)垫真背景模糊(不把胶囊本身拍进采样源)。
 *
 * 2026-12-19 真机取证:expo-blur(BlurView + BlurTargetView)在本机 RN 0.86 / Android 16
 * 上采不到滚动列表内容,只剩固定底色 + 蓝噪声(1.34.8 / 1.34.13 截图与像素统计证实),
 * 因此改为自研本地 Expo 原生视图 `IHUIGlassBlur/GlassBlurView`:每帧 OnPreDraw 把宿主
 * 根视图软件绘制到 1/4 缩小位图(跳过自身),裁本视图矩形做两遍盒式模糊后放大回绘。
 * 结构断言把这条链钉死:
 *
 *   1. Android 模糊层接本地原生视图并取共享半径,不得回潮到 expo-blur;
 *   2. 非 Android 变体不得把原生模块拉进 Web / 小程序打包链;
 *   3. 底栏 `BottomFadeMask` 把 blurTarget / blurVersion 透传给模糊层,并保留现成渐变;
 *   4. 原生模块经 expo autolinking(`nativeModulesDir: ./modules`)接入;
 *   5. 所有挂 TabBar 的屏都把本屏正文取样 ref 交给底栏(漏一个该屏底栏就只剩透明无模糊)。
 */
/** 仓库根:本文件在 apps/mobile-rn/src/components/__tests__,向上五级 */
const root = resolve(__dirname, '../../../../..')
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8')

const COMP_DIR = 'packages/app/src/components/bar-halo-blur'
const NATIVE_DIR = 'apps/mobile-rn/modules/glass-blur'

describe('底栏透明区真背景模糊(自研 Android 原生视图)', () => {
  it('Android 模糊层接本地 Expo 原生视图,不再依赖 expo-blur', () => {
    const src = read(`${COMP_DIR}/BarHaloBlurLayer.android.tsx`)
    expect(src, '模糊层又变成空实现,底栏只剩渐变').toMatch(
      /requireNativeViewManager<NativeGlassBlurProps>\(\s*'IHUIGlassBlur',\s*'GlassBlurView'/,
    )
    expect(src, '模糊半径没取自共享表').toMatch(/blurRadius=\{BOTTOM_BAR_BLUR_RADIUS_DP\}/)
    expect(src, '不得回潮到 expo-blur(真机实测采不到滚动内容)').not.toMatch(/from 'expo-blur'/)
    expect(src, 'JS 侧不得叠半透明白(会被拍进采样源造成双重泛白)').not.toMatch(/backgroundColor/)
  })

  it('取样容器退回普通 View,不再有 Android 专用 expo-blur 变体', () => {
    expect(
      existsSync(resolve(root, `${COMP_DIR}/BarHaloBlurTarget.android.tsx`)),
      'Android 专用 BlurTargetView 宿主应已删除',
    ).toBe(false)
    const src = read(`${COMP_DIR}/BarHaloBlurTarget.tsx`)
    expect(src, '取样容器又引入了 expo-blur').not.toMatch(/from 'expo-blur'/)
    expect(src, '取样容器没把 ref 挂到普通 View').toMatch(/<View[\s\S]*?ref=\{targetRef\}/)
    expect(src, '取样容器首帧就绪后没有回报').toMatch(/onLayout=\{\(\) => readyRef\.current\?\.\(\)\}/)
  })

  it('非 Android 变体不得把原生模块拉进 Web / 小程序打包链', () => {
    expect(
      read(`${COMP_DIR}/BarHaloBlurLayer.tsx`),
      '默认模糊层引入了原生模块',
    ).not.toMatch(/expo-modules-core|requireNativeViewManager|from 'expo-blur'/)
  })

  it('底栏遮罩把取样开关透传给模糊层,并保留现成 24px 边缘渐变', () => {
    const src = read('apps/mobile-rn/src/components/BottomFadeMask.tsx')
    expect(src, 'BottomFadeMask 没接 blurTarget,底栏透出的内容仍是清晰的').toMatch(
      /blurTarget\?: BarHaloBlurTargetRef \| null/,
    )
    expect(src, 'BottomFadeMask 没把 blurTarget 传给模糊层').toMatch(
      /<BarHaloBlurLayer[\s\S]*?target=\{blurTarget\}[\s\S]*?version=\{blurVersion\}/,
    )
    // 模糊层铺「胶囊底 → 屏幕底」的可见空隙,上沿再抬高一个胶囊圆角,把底角圆角外的
    // 缺口一并包住;采样时原生按胶囊圆角轮廓抠掉胶囊本体(不把白底糊进缝隙)。
    expect(src, '模糊层没取胶囊下方悬浮空隙').toMatch(
      /const blurGap = blurStripHeightPx \?\? offsetFromBottom/,
    )
    expect(src, '模糊层高度没算上胶囊圆角外扩量').toMatch(/const blurHeight = blurGap \+ radius/)
    expect(src, '模糊层没按胶囊几何透传遮罩参数').toMatch(
      /<BarHaloBlurLayer[\s\S]*?maskInsetX=\{insetX\}[\s\S]*?maskRadius=\{radius\}[\s\S]*?maskBottomGap=\{blurGap\}/,
    )
    expect(src, '模糊层没把高度设为可见空隙 + 圆角外扩').toMatch(
      /<BarHaloBlurLayer[\s\S]*?bottom:\s*0[\s\S]*?height:\s*blurHeight/,
    )
    const tabBar = read('apps/mobile-rn/src/components/TabBar.tsx')
    expect(tabBar, 'TabBar 没把胶囊下方悬浮空隙 floatGap 交给模糊带').toMatch(
      /<BottomFadeMask[\s\S]*?offsetFromBottom=\{capsuleTopOffset\}[\s\S]*?blurStripHeightPx=\{floatGap\}/,
    )
    expect(tabBar, 'TabBar 没把胶囊留边/圆角交给遮罩层').toMatch(
      /<BottomFadeMask[\s\S]*?capsuleInsetPx=\{TAB_BAR_FLOAT_MARGIN_H\}[\s\S]*?capsuleRadiusPx=\{TAB_BAR_RADIUS\}/,
    )
    expect(src, '底栏胶囊上方 24px 现成边缘渐变被删').toMatch(
      /<BarHaloMask[\s\S]*?anchor="bottom"[\s\S]*?offsetFromBottom=\{offsetFromBottom\}[\s\S]*?sideInset=\{insetX\}[\s\S]*?cornerRadius=\{radius\}/,
    )
    const layerAt = src.indexOf('<BarHaloBlurLayer')
    const maskAt = src.indexOf('<BarHaloMask')
    expect(layerAt, '模糊层不在遮罩内').toBeGreaterThan(0)
    expect(maskAt, '边缘渐变被压到模糊层之后,会把下方透出内容盖住').toBeGreaterThan(layerAt)
  })

  it('顶栏不接模糊取样(顶栏仍只走现成边缘渐变)', () => {
    for (const p of [
      'apps/mobile-rn/src/components/NavChrome.tsx',
      'packages/app/src/components/BarHaloMask.tsx',
    ]) {
      expect(read(p), `${p} 不该接 blur 取样`).not.toMatch(/blurTarget|blurVersion|BarHaloBlur/)
    }
  })

  it('模糊半径取自共享表且落在可辨认模糊区间', () => {
    expect(BOTTOM_BAR_BLUR_RADIUS_DP, '半径太小,肉眼看不到糊开的效果').toBeGreaterThanOrEqual(5)
    // 8dp 在 2x 真机实拍被李总反馈「有点大」,上限收回 8,最优档 6dp(位图 3px 半径)
    expect(BOTTOM_BAR_BLUR_RADIUS_DP, '半径过快会把正文糊成一片灰雾').toBeLessThanOrEqual(8)
  })

  it('原生模块经 expo autolinking 接入,视图每帧采样根视图并盒式模糊', () => {
    expect(JSON.parse(read(`${NATIVE_DIR}/package.json`)).name).toBe('ihui-glass-blur')
    const cfg = JSON.parse(read(`${NATIVE_DIR}/expo-module.config.json`)) as {
      platforms: string[]
      android: { modules: string[] }
    }
    expect(cfg.platforms).toContain('android')
    expect(cfg.android.modules).toContain('zh.ai.sq.glassblur.GlassBlurModule')
    const appPkg = JSON.parse(read('apps/mobile-rn/package.json')) as {
      expo?: { autolinking?: { nativeModulesDir?: string } }
    }
    expect(appPkg.expo?.autolinking?.nativeModulesDir, 'autolinking 没指向本地 modules 目录').toBe(
      './modules',
    )
    const ktDir = `${NATIVE_DIR}/android/src/main/java/zh/ai/sq/glassblur`
    const moduleKt = read(`${ktDir}/GlassBlurModule.kt`)
    expect(moduleKt).toMatch(/Name\("IHUIGlassBlur"\)/)
    expect(moduleKt).toMatch(/Name\("GlassBlurView"\)/)
    expect(moduleKt).toMatch(/Prop\("blurRadius"\)/)
    expect(moduleKt, '原生模块未接胶囊几何 props(采样无法抠掉胶囊圆角轮廓)').toMatch(
      /Prop\("maskInsetX"\)[\s\S]*?Prop\("maskRadius"\)[\s\S]*?Prop\("maskBottomGap"\)/,
    )
    const viewKt = read(`${ktDir}/GlassBlurView.kt`)
    expect(viewKt, '必须注册 OnPreDrawListener 逐帧采样').toMatch(/OnPreDrawListener/)
    expect(viewKt, '必须从根视图软件绘制采样').toMatch(/root\.draw\(/)
    expect(viewKt, '采样后必须按胶囊圆角轮廓抠掉胶囊本体(否则圆角缺口泛白)').toMatch(
      /maskCapsuleFromSource\(bw, bh, w, h\)/,
    )
    expect(viewKt, '抠轮廓必须按圆角方程算左右边界').toMatch(
      /sqrt\(max\(0f, radius \* radius - dy \* dy\)\)/,
    )
    expect(viewKt, '必须两遍可分离盒式模糊').toMatch(/boxPassH[\s\S]*boxPassV/)
    expect(viewKt, '采样期间必须跳过自身 draw 避免反馈').toMatch(/if \(capturing\) return/)
    expect(viewKt, '必须用 FILTER_BITMAP_FLAG 放大贴回').toMatch(/FILTER_BITMAP_FLAG/)
    expect(viewKt, '静态内容不得无限 invalidate').toMatch(/hash == lastHash/)
    expect(viewKt, '原生默认半径必须与 JS 共享表同值(防止两处漂移)').toContain(
      `DEFAULT_RADIUS_DP = ${BOTTOM_BAR_BLUR_RADIUS_DP}f`,
    )
    expect(viewKt, '半径换算须四舍五入,避免低一档被截断').toMatch(/roundToInt\(\)/)
  })

  it('所有挂 TabBar 的屏都把本屏正文取样 ref 交给底栏(漏一个该屏底栏就只剩透明无模糊)', () => {
    const screensDir = 'apps/mobile-rn/src/screens'
    const files = readdirSync(resolve(root, screensDir)).filter((f) => f.endsWith('.tsx'))
    const withTabBar = files.filter((f) => read(`${screensDir}/${f}`).includes('<TabBar'))
    expect(withTabBar.length, '一个挂 TabBar 的屏都没扫到,判据失效').toBeGreaterThan(8)
    const windowNear = (src: string, needle: string): string => {
      const at = src.indexOf(needle)
      return at < 0 ? '' : src.slice(at, at + 400)
    }
    for (const f of withTabBar) {
      const src = read(`${screensDir}/${f}`)
      const tabAt = windowNear(src, '<TabBar')
      expect(tabAt, `${f} 的 TabBar 没传 blurTarget(底栏模糊静默失效)`).toContain(
        'blurTarget={blurRef}',
      )
      expect(tabAt, `${f} 的 TabBar 没传 blurVersion`).toContain('blurVersion={blurVersion}')
      // 用 PageShell 的屏(顶栏在骨架里)必须把同一个 ref 交给骨架包正文取样宿主
      if (src.includes('<PageShell')) {
        const shellAt = windowNear(src, '<PageShell')
        expect(shellAt, `${f} 的 PageShell 没接 contentBlurRef`).toContain(
          'contentBlurRef={blurRef}',
        )
        expect(shellAt, `${f} 的 PageShell 没接 onContentBlurReady`).toContain(
          'onContentBlurReady={onBlurReady}',
        )
      } else {
        expect(src, `${f} 正文没包 BarHaloBlurTarget 取样宿主`).toContain('<BarHaloBlurTarget')
      }
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
