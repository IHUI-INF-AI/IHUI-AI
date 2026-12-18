// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * 顶栏 / 底栏悬浮 chrome 结构回归锁。
 *
 * 历史:2026-12-09 真机实拍后曾定案「停靠条不带投影」;2026-12-18 李总改写口径:
 * 「底部菜单栏区域的上下左右透明,页面内容滚到下面时也能看到;顶部标题栏跟底部菜单栏
 * 要做项目统一的悬浮起来的效果」。现行不变量:
 *   ① 静息卡面 BAR_SURFACE 仍只负责底色/圆角/描边,不写投影、不写 overflow:hidden;
 *   ② 顶栏 HeaderSurface 外框与底栏 TabBar 胶囊容器共用 `FLOATING_BAR_ELEVATION`
 *      (design-tokens 唯一源 = ELEVATION_STEPS.md),投影层与圆角裁剪层必须分开;
 *   ③ 顶栏与底栏定位层外围透明:无页面底色板、无实底垫片;但四周补回「透明柔光遮罩」——
 *      顶栏(PageFrame / overlay NavChrome)与底栏(TabBar)共用同一枚 `BarHaloMask`,
 *      页底色封顶 0.68(半透明),内容从遮罩下经过仍可见(2026-12-18 李总「那怎么不透明呢
 *      还有顶部标题栏上下左右也得是啊」);
 *   ④ 提示条仍独占更重的 BAR_FLOAT_SHADOW,不与停靠 chrome 混用。
 */
const ROOT = join(import.meta.dirname, '..')
const read = (rel: string): string => readFileSync(join(ROOT, rel), 'utf8')
const readDesignTokens = (rel: string): string =>
  readFileSync(join(ROOT, '..', '..', 'packages', 'design-tokens', 'src', rel), 'utf8')

function exportedBlock(source: string, name: string): string {
  const start = source.indexOf(`export const ${name}`)
  if (start < 0) return ''
  const end = source.indexOf('\n}', start)
  return end < 0 ? source.slice(start) : source.slice(start, end)
}

describe('顶栏/底栏透明悬浮 chrome 结构(统一投影与裁剪分层)', () => {
  it('静息卡面不裁内容也不自带投影键,投影统一由外层宿承担', () => {
    const src = read('src/theme/bar-surface.ts')
    const surface = exportedBlock(src, 'BAR_SURFACE')
    const clip = exportedBlock(src, 'BAR_CLIP')

    expect(surface, 'BAR_SURFACE 又写回 overflow:hidden,圆角裁内容会牵着面层一起裁').not.toMatch(
      /overflow:\s*'hidden'/,
    )
    expect(surface, 'BAR_SURFACE 又自带投影键,投影应统一走外层 FLOATING_BAR_ELEVATION').not.toMatch(
      /\b(elevation|shadowOpacity|shadowRadius|shadowOffset):/,
    )
    expect(surface, 'BAR_SURFACE 不该引用悬浮投影(BAR_FLOAT_SHADOW)').not.toMatch(
      /BAR_FLOAT_SHADOW/,
    )
    expect(clip, 'BAR_CLIP 丢失圆角裁剪').toMatch(/overflow:\s*'hidden'/)
    expect(clip, 'BAR_CLIP 丢失圆角').toMatch(/borderRadius:\s*rnRadius(?:For)?\.(?:xl|panel)/)
  })

  it('顶栏与底栏共用同一枚 FLOATING_BAR_ELEVATION,且数值出自 ELEVATION_STEPS 唯一源', () => {
    const elevation = readDesignTokens('elevation.ts')
    expect(elevation, 'FLOATING_BAR_ELEVATION 未锚定 ELEVATION_STEPS 档位').toMatch(
      /FLOATING_BAR_ELEVATION[^=]*=\s*ELEVATION_STEPS\.md/,
    )
    const styles = read('src/components/TabBar.styles.ts')
    expect(styles, 'TabBar 胶囊容器未接统一悬浮投影').toMatch(
      /container:\s*\{[\s\S]*?\.\.\.FLOATING_BAR_ELEVATION/,
    )
    expect(styles, 'TabBar 容器投影层又叠了 overflow:hidden,阴影会被圆角硬切').not.toMatch(
      /container:\s*\{[\s\S]*?overflow:\s*'hidden'[\s\S]*?\}/,
    )
    const header = read('../../packages/app/src/components/PageHeader.tsx')
    expect(header, '共享顶栏外框未接统一悬浮投影').toMatch(
      /HeaderSurface[\s\S]*?\.\.\.FLOATING_BAR_ELEVATION/,
    )
    // 投影宿主(外框)与 overflow:hidden 裁剪面必须分层:同一对象同时含两者会裁掉外散阴影
    expect(header, '顶栏投影与圆角裁剪写在同一对象').not.toMatch(
      /style=\{\[[^\]]*\.\.\.FLOATING_BAR_ELEVATION[^\]]*overflow:\s*'hidden'/,
    )
    expect(header, '共享顶栏壳丢失圆角裁剪').toMatch(/surface:\s*\{[\s\S]*?overflow:\s*'hidden'/)
  })

  it('Top/Bottom 共用透明柔光遮罩:禁止铺实底或各自再造一份模糊层', () => {
    const view = read('src/components/TabBar.tsx')
    expect(view, 'TabBar 底部柔光遮罩丢失').toMatch(
      /<BottomFadeMask[\s\S]*?offsetFromBottom=\{capsuleTopOffset\}/,
    )
    // 底栏必须把本屏取样目标透传给遮罩,否则只有渐变、没有真模糊(2026-12-18 李总「模糊呢」)
    expect(view, 'TabBar 未把取样目标交给底部遮罩(模糊会静默失效)').toMatch(
      /<BottomFadeMask[\s\S]*?blurTarget=\{blurTarget\}/,
    )
    expect(view, 'TabBar 又铺回不透明页面底色').not.toMatch(/tokens\.surface\.bg/)
    expect(view, 'TabBar docked 又改回占位高度').not.toMatch(/position:\s*'relative'/)
    expect(view).toMatch(/testID="tabbar-root"/)
    expect(view).toMatch(/testID="tabbar-wrapper"/)
    expect(view).toMatch(/testID="tabbar-capsule"/)
    expect(view, 'TabBar 透明定位根未放行透明区触摸').toMatch(/pointerEvents="box-none"/)

    const mask = read('src/components/BottomFadeMask.tsx')
    expect(mask, '底栏胶囊遮罩又另写 SVG,未走共享 BarHaloMask').toMatch(
      /<BarHaloMask[\s\S]*?anchor="bottom"/,
    )

    const chrome = read('src/components/NavChrome.tsx')
    expect(chrome, 'NavChrome overlay 未挂顶栏四周透明柔光遮罩').toMatch(
      /<BarHaloMask[\s\S]*?anchor="top"[\s\S]*?barPx=\{HEADER_HEIGHT_PX\}/,
    )
    // 顶栏同样要拿到本屏取样目标,否则只有页底色渐变、看不到背后内容被糊开
    expect(chrome, 'NavChrome 未把取样目标交给顶栏遮罩(模糊会静默失效)').toMatch(
      /<BarHaloMask[\s\S]*?blurTarget=\{blurTarget\}/,
    )
    expect(chrome, 'NavChrome 又挂回旧 BottomFadeMask').not.toMatch(/BottomFadeMask/)
    expect(chrome, 'NavChrome 又自铺不透明页面底色').not.toMatch(
      /backgroundColor:\s*tokens\.surface\.bg/,
    )

    const frame = read('../../packages/app/src/components/PageFrame.tsx')
    expect(frame, 'PageFrame 未挂页头四周透明柔光遮罩').toMatch(/<BarHaloMask[\s\S]*?anchor="top"/)
    expect(frame).toMatch(/testID="page-header-halo"/)
    // 2026-12-18 真模糊:正文必须进取样容器,halo 必须拿到同一枚 ref
    expect(frame, 'PageFrame 正文未进模糊取样容器').toMatch(
      /<BarHaloBlurTarget[\s\S]*?targetRef=\{blurRef\}/,
    )
    expect(frame, 'PageFrame 页头 halo 未接取样目标').toMatch(
      /<BarHaloMask[\s\S]*?blurTarget=\{blurRef\}/,
    )
    expect(frame, 'PageFrame 又引用实底 EdgeFadeMask').not.toMatch(/EdgeFadeMask/)
    const shell = read('../../packages/app/src/components/PageShell.tsx')
    expect(shell, 'PageShell 又默认铺页头底色').not.toMatch(/headerLayerBackground=/)
  })

  it('投影只保留给悬浮提示,且仍锚定设计档', () => {
    const src = read('src/theme/bar-surface.ts')
    const floatShadow = exportedBlock(src, 'BAR_FLOAT_SHADOW')

    expect(floatShadow, 'BAR_FLOAT_SHADOW 丢了设计档锚点(ELEVATION_STEPS.lg)').toMatch(
      /ELEVATION_STEPS\.lg/,
    )
    expect(floatShadow, 'BAR_FLOAT_SHADOW 丢了 elevation,安卓上悬浮件不浮').toMatch(
      /elevation:\s*\d+/,
    )
    // 悬浮件与停靠条必须分家:注释里写"不再给停靠条用",代码上也不许出现引用。
    expect(exportedBlock(src, 'BAR_SURFACE'), 'BAR_FLOAT_SHADOW 被停靠条引用回去了').not.toMatch(
      /BAR_FLOAT_SHADOW/,
    )
  })

  it('NavChrome 与共享页头共用 HeaderSurface,并抬起层级', () => {
    const src = read('src/components/NavChrome.tsx')
    expect(src, 'NavChrome 没接共享顶栏壳').toMatch(/<HeaderSurface/)
    expect(src, 'NavChrome 又自绘顶栏面(应当只走共享壳)').not.toMatch(/\.\.\.BAR_SURFACE/)
    expect(src, 'NavChrome 没把 children 收进共享顶栏壳').toMatch(
      /<HeaderSurface[\s\S]*\{children\}[\s\S]*<\/HeaderSurface>/,
    )
    expect(src, 'NavChrome 没抬 zIndex,顶栏会被后续正文盖住').toMatch(/zIndex:\s*2/)
    expect(src, 'NavChrome 没写 position:relative,ZIndex 在 Web 不生效').toMatch(
      /position:\s*'relative'/,
    )
    // 外层定位层不做裁剪,否则会把共享壳外散投影切掉;圆角裁剪交给 HeaderSurface 内层。
    const wrap = src.match(/wrap:\s*\{[\s\S]*?\n  \},/)?.[0] ?? ''
    expect(wrap, 'NavChrome 的悬浮定位层又被加回 overflow:hidden').not.toMatch(
      /overflow:\s*'hidden'/,
    )
    const header = read('../../packages/app/src/components/PageHeader.tsx')
    expect(header, '共享顶栏内层丢失圆角裁剪').toMatch(/surface:\s*\{[\s\S]*?overflow:\s*'hidden'/)
  })

  it('TabBar 同样拆层,底栏圆角仍收住图标行', () => {
    const styles = read('src/components/TabBar.styles.ts')
    const view = read('src/components/TabBar.tsx')
    expect(styles, 'TabBar.container 没接共享停靠面').toMatch(/\.\.\.BAR_SURFACE/)
    expect(styles, 'TabBar 没接独立裁剪层').toMatch(/\.\.\.BAR_CLIP/)
    // 2026-12-18:停靠 chrome 统一透明悬浮,底栏投影落在胶囊容器层,裁剪仍归独立 clip 子层。
    expect(styles, 'TabBar.container 又把 overflow 写回外框').not.toMatch(
      /container:\s*\{[\s\S]*?overflow:\s*'hidden'[\s\S]*?\}/,
    )
    // 内联形态是 `style={[tabBarStyleSheet.clip, {...}]}`(要叠 floatGap 与底边直角),
    // 锁"clip 被挂到渲染树"这件事本身,不锁外层是字符串还是数组。
    expect(view, 'TabBar 没把图标行收进 clip 子层').toMatch(/tabBarStyleSheet\.clip/)
    // 2026-12-14 纯色化:受光层(rim/sheen)与按压径向光已随材质删除,不得回潮。
    expect(view, 'TabBar 又挂回受光层,材质回潮').not.toMatch(/<BarLighting/)
    expect(view, 'TabBar 又挂回按压径向光,材质回潮').not.toMatch(/pressGlow/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
