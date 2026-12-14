// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * 停靠玻璃条(顶栏 / 底栏)结构回归锁。
 *
 * 历史:2026-11-27 这里锁的是"四向投影像素几何"(阴影半径锚定停靠留边)。
 * 2026-12-09 真机实拍推翻了那一版 —— 安卓 elevation 8 在 3x 屏上会沿圆角画出一整圈
 * 均匀灰线,和 1px hairline 一样把玻璃读成"描边纸卡"。定案改为:
 *   ① 停靠条**不再带任何投影**,边界只由受光层(顶部 rim / 底部暗边)提供;
 *   ② 投影只留给真正悬浮的提示条(GLASS_FLOAT_SHADOW);
 *   ③ 圆角裁剪仍在独立 GLASS_BAR_CLIP 子层,面层永不 overflow:hidden。
 * 本组用例锁的是这三条现行不变量 —— 谁把投影/elevation 加回停靠条、谁把裁剪切回面层,
 * 都在这里红,而不是等真机再报"像白卡片"。
 */
const ROOT = join(import.meta.dirname, '..')
const read = (rel: string): string => readFileSync(join(ROOT, rel), 'utf8')

function exportedBlock(source: string, name: string): string {
  const start = source.indexOf(`export const ${name}`)
  if (start < 0) return ''
  const end = source.indexOf('\n}', start)
  return end < 0 ? source.slice(start) : source.slice(start, end)
}

describe('停靠玻璃条结构(投影剥离 / 裁剪分层)', () => {
  it('玻璃面不裁内容,也不带任何投影键(投影只属于悬浮件)', () => {
    const src = read('src/theme/glass-bar-surface.ts')
    const surface = exportedBlock(src, 'GLASS_BAR_SURFACE')
    const clip = exportedBlock(src, 'GLASS_BAR_CLIP')

    expect(surface, 'GLASS_BAR_SURFACE 又写回 overflow:hidden,圆角裁内容会牵着面层一起裁').not.toMatch(
      /overflow:\s*'hidden'/,
    )
    // 2026-12-09 定案:停靠条不带 elevation/shadow*,否则安卓会沿圆角画灰线。
    expect(surface, '停靠条又被加回投影键(elevation/shadow*),安卓会在 3x 屏画出圆角灰线').not.toMatch(
      /\b(elevation|shadowOpacity|shadowRadius|shadowOffset):/,
    )
    expect(surface, 'GLASS_BAR_SURFACE 不该引用悬浮投影(GLASS_FLOAT_SHADOW)').not.toMatch(
      /GLASS_FLOAT_SHADOW/,
    )
    expect(clip, 'GLASS_BAR_CLIP 丢失圆角裁剪').toMatch(/overflow:\s*'hidden'/)
    // 2026-12-14:圆角档从裸 rnRadius.xl 统一到角色档 rnRadiusFor.panel(同为 12px,RADIUS_ROLES 单源)。
  // 判据意图不变:裁剪层必须取圆角令牌,不许写裸数字;两种取用形态都认。
  expect(clip, 'GLASS_BAR_CLIP 丢失圆角').toMatch(/borderRadius:\s*rnRadius(?:For)?\.(?:xl|panel)/)
  })

  it('投影只保留给悬浮提示,且仍锚定设计档', () => {
    const src = read('src/theme/glass-bar-surface.ts')
    const floatShadow = exportedBlock(src, 'GLASS_FLOAT_SHADOW')

    expect(floatShadow, 'GLASS_FLOAT_SHADOW 丢了设计档锚点(ELEVATION_STEPS.lg)').toMatch(
      /ELEVATION_STEPS\.lg/,
    )
    expect(floatShadow, 'GLASS_FLOAT_SHADOW 丢了 elevation,安卓上悬浮件不浮').toMatch(/elevation:\s*\d+/)
    // 悬浮件与停靠条必须分家:注释里写"不再给停靠条用",代码上也不许出现引用。
    expect(src, 'GLASS_FLOAT_SHADOW 被停靠条引用回去了').not.toMatch(
      /GLASS_BAR_SURFACE[\s\S]{0,400}GLASS_FLOAT_SHADOW/,
    )
  })

  it('NavChrome 与共享页头共用 GlassHeaderSurface,并抬起层级', () => {
    const src = read('src/components/NavChrome.tsx')
    expect(src, 'NavChrome 没接共享玻璃壳').toMatch(/<GlassHeaderSurface/)
    expect(src, 'NavChrome 又自绘玻璃面(应当只走共享壳)').not.toMatch(/\.\.\.GLASS_BAR_SURFACE/)
    expect(src, 'NavChrome 没把 children 收进共享玻璃壳').toMatch(
      /<GlassHeaderSurface[\s\S]*\{children\}[\s\S]*<\/GlassHeaderSurface>/,
    )
    expect(src, 'NavChrome 没抬 zIndex,下投影会被后续不透明正文盖住').toMatch(/zIndex:\s*2/)
    expect(src, 'NavChrome 没写 position:relative,zIndex 在 Web 不生效').toMatch(
      /position:\s*'relative'/,
    )
    // 投影面自身不能再出现裁剪,否则前两层白拆;圆角裁剪交给 GlassHeaderSurface。
    const wrap = src.match(/wrap:\s*\{[\s\S]*?\n  \},/)?.[0] ?? ''
    expect(wrap, 'NavChrome 的投影面又被加回 overflow:hidden').not.toMatch(/overflow:\s*'hidden'/)
    const header = read('../../packages/app/src/components/GlassHeader.tsx')
    expect(header, '共享玻璃壳丢失圆角裁剪').toMatch(/surface:\s*\{[\s\S]*?overflow:\s*'hidden'/)
  })

  it('TabBar 同样拆层,底栏圆角仍收住 BlurView/受光层', () => {
    const styles = read('src/components/TabBar.styles.ts')
    const view = read('src/components/TabBar.tsx')
    expect(styles, 'TabBar.container 没接共享玻璃面').toMatch(/\.\.\.GLASS_BAR_SURFACE/)
    expect(styles, 'TabBar 没接独立裁剪层').toMatch(/\.\.\.GLASS_BAR_CLIP/)
    expect(styles, 'TabBar.container 又把 overflow 写回外框').not.toMatch(
      /container:\s*\{[\s\S]*?overflow:\s*'hidden'[\s\S]*?\}/,
    )
    // 内联形态是 `style={[tabBarStyleSheet.clip, {...}]}`(要叠 floatGap 与底边直角),
    // 锁"clip 被挂到渲染树"这件事本身,不锁外层是字符串还是数组。
    expect(view, 'TabBar 没把 BlurView/图标行收进 clip 子层').toMatch(/tabBarStyleSheet\.clip/)
    expect(view, 'TabBar 没接玻璃受光层(rim/sheen)').toMatch(/<GlassBarLighting(?:\s+[^>]*)?\/>/)
    expect(view, 'TabBar 没把按压径向受光传给玻璃层').toMatch(/pressGlow=\{pressGlow\}/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
