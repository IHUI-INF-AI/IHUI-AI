// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 顶/底悬浮栏「真背景模糊」回归锁(2026-12-18 李总「模糊呢?没模糊效果吗」)。
 *
 * 背景:上一轮只把页底色渐变调到 0.68,李总一眼看出"没有模糊" —— 因为渐变只是把内容
 * 变淡,不会把内容糊开。真模糊必须由 Android 的 `BlurTargetView` + `BlurView` 组成,
 * 且 BlurView 拿不到取样目标时会**静默**退化成纯半透明(不报错、不红屏),所以只能靠
 * 结构断言把这条链钉死:
 *
 *   1. 取样容器与模糊层都有 Android 变体,且变体里确实接了 expo-blur;
 *   2. 非 Android 变体不得把 expo-blur 拉进 Web / 小程序打包链;
 *   3. 遮罩本体把 blurTarget / blurVersion 透传给模糊层;
 *   4. 强度取自共享表且不超过 dimezis 的 25 上限(超了会被库截断,顶底栏就不再同步)。
 */
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  BAR_HALO_BLUR_INTENSITY,
  BAR_HALO_BLUR_REDUCTION,
} from '@ihui/shared/ui/bottom-fade-spec'

/** 仓库根:本文件在 apps/mobile-rn/src/components/__tests__,向上五级 */
const root = resolve(__dirname, '../../../../..')
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8')

const COMP_DIR = 'packages/app/src/components/bar-halo-blur'

describe('顶/底栏真背景模糊', () => {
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

  it('遮罩本体把取样目标与代次透传给模糊层', () => {
    const src = read('packages/app/src/components/BarHaloMask.tsx')
    expect(src, 'BarHaloMask 没接 blurTarget,顶底栏无法真模糊').toMatch(
      /blurTarget\?: BarHaloBlurTargetRef \| null/,
    )
    expect(src, 'BarHaloMask 没把 blurTarget 传给模糊层').toMatch(
      /<BarHaloBlurLayer[\s\S]*?target=\{blurTarget\}[\s\S]*?version=\{blurVersion\}/,
    )
    // 模糊层必须在渐变之前挂载(先糊背景,再压底色),顺序反了会把模糊整片盖住
    const layerAt = src.indexOf('<BarHaloBlurLayer')
    const svgAt = src.indexOf('<Svg')
    expect(layerAt, '模糊层不在遮罩内').toBeGreaterThan(0)
    expect(layerAt, '模糊层被压到渐变之后,视觉上等于没有模糊').toBeLessThan(svgAt)
  })

  it('模糊强度取自共享表且在库上限内', () => {
    expect(BAR_HALO_BLUR_INTENSITY, '强度必须落在 expo-blur 的 1~100 区间').toBeGreaterThan(0)
    expect(BAR_HALO_BLUR_INTENSITY, '强度必须落在 expo-blur 的 1~100 区间').toBeLessThanOrEqual(100)
    // dimezis 库把半径钳到 25;超出只会被截断,顶底栏就会"看起来不同步"
    const radius = BAR_HALO_BLUR_INTENSITY / BAR_HALO_BLUR_REDUCTION
    expect(radius, '实际模糊半径超过库上限 25,顶底栏会不同步').toBeLessThanOrEqual(25)
    expect(radius, '实际模糊半径太小,肉眼看不到糊开的效果').toBeGreaterThanOrEqual(12)
  })

  it('所有挂 TabBar 的屏都把本屏正文取样 ref 交给底栏(漏一个该屏底栏就只剩渐变)', () => {
    const screensDir = 'apps/mobile-rn/src/screens'
    const files = readdirSync(resolve(root, screensDir)).filter((f) => f.endsWith('.tsx'))
    const withTabBar = files.filter((f) => read(`${screensDir}/${f}`).includes('<TabBar'))
    expect(withTabBar.length, '一个挂 TabBar 的屏都没扫到,判据失效').toBeGreaterThan(0)
    const windowNear = (src: string, needle: string): string => {
      const at = src.indexOf(needle)
      return at < 0 ? '' : src.slice(at, at + 600)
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
      // 用 PageShell 的屏(顶栏在骨架里)必须把同一个 ref 交给骨架,顶栏才能一起糊
      if (src.includes('<PageShell')) {
        const shellAt = windowNear(src, '<PageShell')
        expect(shellAt, `${f} 的 PageShell 没接 haloBlurRef(顶栏模糊静默失效)`).toContain(
          'haloBlurRef={blurRef}',
        )
        expect(shellAt, `${f} 的 PageShell 没接 onHaloBlurReady`).toContain(
          'onHaloBlurReady={onBlurReady}',
        )
      }
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
