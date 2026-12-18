// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 底栏透明区「真背景模糊」回归锁(2026-12-19 李总「底部透内容要有模糊啊」)。
 *
 * 顶栏与胶囊上方 24px 仍走现成 `EdgeFadeMask` 边缘渐变,不接模糊;只有底栏透明区
 * (胶囊顶沿到屏幕底)垫真背景模糊。真模糊必须由 Android 的 `BlurTargetView` +
 * `BlurView` 组成,且 BlurView 拿不到取样目标时会**静默**退化成纯透明(不报错、不红屏),
 * 所以只能靠结构断言把这条链钉死:
 *
 *   1. 取样容器与模糊层都有 Android 变体,且变体里确实接了 expo-blur;
 *   2. 非 Android 变体不得把 expo-blur 拉进 Web / 小程序打包链;
 *   3. 底栏 `BottomFadeMask` 把 blurTarget / blurVersion 透传给模糊层,并保留现成渐变;
 *   4. 强度取自共享表且不超过 dimezis 的 25 上限;
 *   5. 所有挂 TabBar 的屏都把本屏正文取样 ref 交给底栏(漏一个该屏底栏就只剩透明无模糊)。
 */
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  BOTTOM_BAR_BLUR_INTENSITY,
  BOTTOM_BAR_BLUR_REDUCTION,
} from '@ihui/shared/ui/bottom-fade-spec'

/** 仓库根:本文件在 apps/mobile-rn/src/components/__tests__,向上五级 */
const root = resolve(__dirname, '../../../../..')
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8')

const COMP_DIR = 'packages/app/src/components/bar-halo-blur'

describe('底栏透明区真背景模糊', () => {
  it('Android 变体用 BlurTargetView 建立取样目标', () => {
    const src = read(`${COMP_DIR}/BarHaloBlurTarget.android.tsx`)
    expect(src, '正文取样容器又退回普通 View,Android 上将采不到任何像素').toMatch(
      /import \{ BlurTargetView \} from 'expo-blur'/,
    )
    expect(src, '正文取样容器没把 ref 挂到 BlurTargetView').toMatch(
      /<BlurTargetView[\s\S]*?ref=\{targetRef\}/,
    )
    expect(src, '取样容器首帧就绪后没有回报,模糊层永远绑不上宿主').toMatch(
      /onLayout=\{\(\) => readyRef\.current\?\.\(\)\}/,
    )
  })

  it('Android 变体渲染真实 BlurView 并指向取样目标', () => {
    const src = read(`${COMP_DIR}/BarHaloBlurLayer.android.tsx`)
    expect(src, '模糊层又变成空实现,顶底栏只剩渐变').toMatch(/import \{ BlurView \} from 'expo-blur'/)
    expect(src, 'BlurView 没接取样目标(Android 会静默退化为纯半透明)').toMatch(
      /blurTarget=\{target\}/,
    )
    expect(src, '模糊层没用 Android 12+ 原生 RenderEffect 通道').toMatch(
      /blurMethod="dimezisBlurViewSdk31Plus"/,
    )
    expect(src, '模糊层按代次重建的能力丢失(目标晚就绪时永远绑不上)').toMatch(/key=\{version\}/)
  })

  it('非 Android 变体不得把 expo-blur 拉进 Web / 小程序打包链', () => {
    expect(
      read(`${COMP_DIR}/BarHaloBlurLayer.tsx`),
      '默认模糊层引入了原生模块',
    ).not.toMatch(/from 'expo-blur'/)
    expect(
      read(`${COMP_DIR}/BarHaloBlurTarget.tsx`),
      '默认取样容器引入了原生模块',
    ).not.toMatch(/from 'expo-blur'/)
  })

  it('底栏遮罩把取样目标与代次透传给模糊层,并保留现成 24px 边缘渐变', () => {
    const src = read('apps/mobile-rn/src/components/BottomFadeMask.tsx')
    expect(src, 'BottomFadeMask 没接 blurTarget,底栏透出的内容仍是清晰的').toMatch(
      /blurTarget\?: BarHaloBlurTargetRef \| null/,
    )
    expect(src, 'BottomFadeMask 没把 blurTarget 传给模糊层').toMatch(
      /<BarHaloBlurLayer[\s\S]*?target=\{blurTarget\}[\s\S]*?version=\{blurVersion\}/,
    )
    // 模糊层盒 = 胶囊顶沿到屏幕底(只在底栏透明区糊),上方仍挂现成 BarHaloMask 渐变
    expect(src, '模糊层没铺满胶囊顶沿到屏幕底的透明区').toMatch(
      /<BarHaloBlurLayer[\s\S]*?bottom:\s*0[\s\S]*?height:\s*offsetFromBottom/,
    )
    expect(src, '底栏胶囊上方 24px 现成边缘渐变被删').toMatch(
      /<BarHaloMask anchor="bottom" offsetFromBottom=\{offsetFromBottom\}/,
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

  it('模糊强度取自共享表且在库上限内', () => {
    expect(BOTTOM_BAR_BLUR_INTENSITY, '强度必须落在 expo-blur 的 1~100 区间').toBeGreaterThan(0)
    expect(BOTTOM_BAR_BLUR_INTENSITY, '强度必须落在 expo-blur 的 1~100 区间').toBeLessThanOrEqual(
      100,
    )
    // dimezis 库把半径钳到 25;超出只会被截断
    const radius = BOTTOM_BAR_BLUR_INTENSITY / BOTTOM_BAR_BLUR_REDUCTION
    expect(radius, '实际模糊半径超过库上限 25').toBeLessThanOrEqual(25)
    expect(radius, '实际模糊半径太小,肉眼看不到糊开的效果').toBeGreaterThanOrEqual(12)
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
      expect(tabAt, `${f} 的 TabBar 没传 blurVersion(目标晚就绪时绑不上)`).toContain(
        'blurVersion={blurVersion}',
      )
      // 用 PageShell 的屏(顶栏在骨架里)必须把同一个 ref 交给骨架包正文取样宿主
      if (src.includes('<PageShell')) {
        const shellAt = windowNear(src, '<PageShell')
        expect(shellAt, `${f} 的 PageShell 没接 contentBlurRef(底栏取不到正文)`).toContain(
          'contentBlurRef={blurRef}',
        )
        expect(shellAt, `${f} 的 PageShell 没接 onContentBlurReady`).toContain(
          'onContentBlurReady={onBlurReady}',
        )
      } else {
        expect(src, `${f} 正文没包 BarHaloBlurTarget 取样宿主(底栏模糊静默失效)`).toContain(
          '<BarHaloBlurTarget',
        )
      }
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
