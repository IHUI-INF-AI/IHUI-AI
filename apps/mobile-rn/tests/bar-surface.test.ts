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
 *   ③ 顶栏与底栏定位层外围透明:无页面底色地板、无实底垫片;遮罩直接复用左侧侧边栏
 *      那套现成的边缘渐变——顶栏(PageFrame / overlay NavChrome)与底栏(TabBar)共用同一枚
 *      `BarHaloMask`(顶栏 = 页底色实底 + `EdgeFadeMask` 24px 边缘渐隐;底栏 = 只有胶囊
 *      顶沿往上 24px 渐隐带;单一源 bottom-fade-spec,2026-12-18 李总「现成的左侧侧边栏
 *      上下都有渐变遮罩啊」「底部菜单栏的下方能透吗」);2026-12-19 曾于底栏透明区垫真背景
 *      模糊,2027-01-01 round34 全产品去液态玻璃后改由实色页面背景封闭,顶栏与 24px 渐隐带不动;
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
  it('顶底共用有厚度圆角壳:卡面让出厚度 + 同圆角底座 + 外轮廓描边', () => {
    const appearance = readFileSync(
      join(ROOT, '..', '..', 'packages', 'ui-native', 'src', 'card-appearance.ts'),
      'utf8',
    )
    expect(appearance, '卡面未让出实体厚度层').toMatch(
      /floatingBarFace[\s\S]*?marginBottom:\s*FLOATING_BAR_THICKNESS/,
    )
    expect(appearance, '卡面丢了圆角裁剪').toMatch(/floatingBarFace[\s\S]*?overflow:\s*'hidden'/)
    expect(appearance, '厚度底座未同圆角下移').toMatch(
      /floatingBarThicknessBase[\s\S]*?top:\s*FLOATING_BAR_THICKNESS[\s\S]*?borderRadius:\s*radius/,
    )
    expect(appearance, '外轮廓描边未罩住卡面与厚度并集').toMatch(
      /floatingBarOutline[\s\S]*?borderRadius:\s*radius[\s\S]*?borderWidth:\s*STROKE_WIDTH\.base/,
    )
    expect(appearance, '旧的直角矩形厚度条不得回潮').not.toMatch(/floatingBarThicknessEdge/)
    expect(appearance, '可见灰唇未固定为 2dp').toMatch(
      /FLOATING_BAR_THICKNESS_VISIBLE\s*=\s*rnSpacing\['2xs'\]/,
    )
    expect(appearance, '总下探量未按「可见灰唇 2dp + 外描边 1dp」计算').toMatch(
      /FLOATING_BAR_THICKNESS\s*=\s*FLOATING_BAR_THICKNESS_VISIBLE\s*\+\s*STROKE_WIDTH\.base/,
    )

    const header = read('../../packages/app/src/components/PageHeader.tsx')
    expect(header, '顶栏未用共享圆角卡面').toMatch(/floatingBarFace\(tk, shellRadius\)/)
    expect(header, '顶栏未用共享同圆角厚度底座').toMatch(
      /floatingBarThicknessBase\(tk, shellRadius\)/,
    )
    expect(header, '顶栏未用共享外轮廓描边').toMatch(/floatingBarOutline\(tk, shellRadius\)/)
    expect(header, '顶栏旧直角厚度条不得回潮').not.toMatch(/header-surface-thickness-edge/)

    const styles = read('src/components/TabBar.styles.ts')
    expect(styles, '底栏未用共享厚度壳几何').toMatch(
      /container:\s*\{[\s\S]*?\.\.\.floatingBarShell\(tk, TAB_BAR_RADIUS\)/,
    )
    expect(styles, '底栏裁剪面未接共享圆角卡面').toMatch(
      /clip:\s*\{[\s\S]*?\.\.\.floatingBarFace\(tk, TAB_BAR_RADIUS\)/,
    )
    expect(styles, '底栏未接共享厚度底座').toMatch(
      /thicknessBase:\s*floatingBarThicknessBase\(tk, TAB_BAR_RADIUS\)/,
    )
    expect(styles, '底栏未接共享外轮廓描边').toMatch(
      /outline:\s*floatingBarOutline\(tk, TAB_BAR_RADIUS\)/,
    )
  })

  it('静息卡面不裁内容也不自带投影键,投影统一由外层宿承担', () => {
    const src = read('src/theme/bar-surface.ts')
    const surface = exportedBlock(src, 'BAR_SURFACE')

    expect(surface, 'BAR_SURFACE 又写回 overflow:hidden,圆角裁内容会牵着面层一起裁').not.toMatch(
      /overflow:\s*'hidden'/,
    )
    expect(surface, 'BAR_SURFACE 又自带投影键,投影应统一走外层 FLOATING_BAR_ELEVATION').not.toMatch(
      /\b(elevation|shadowOpacity|shadowRadius|shadowOffset):/,
    )
    expect(surface, 'BAR_SURFACE 不该引用悬浮投影(BAR_FLOAT_SHADOW)').not.toMatch(
      /BAR_FLOAT_SHADOW/,
    )
  })

  it('顶栏与底栏共用同一枚 FLOATING_BAR_ELEVATION,且数值出自 ELEVATION_STEPS 唯一源', () => {
    const elevation = readDesignTokens('elevation.ts')
    expect(elevation, 'FLOATING_BAR_ELEVATION 未锚定 ELEVATION_STEPS 档位').toMatch(
      /FLOATING_BAR_ELEVATION[^=]*=\s*ELEVATION_STEPS\.md/,
    )
    const appearance = readFileSync(
      join(ROOT, '..', '..', 'packages', 'ui-native', 'src', 'card-appearance.ts'),
      'utf8',
    )
    expect(appearance, '共享悬浮壳未挂统一悬浮投影').toMatch(
      /floatingBarShell[\s\S]*?\.\.\.FLOATING_BAR_ELEVATION/,
    )
    const styles = read('src/components/TabBar.styles.ts')
    expect(styles, 'TabBar 胶囊容器未接共享悬浮壳(含统一投影)').toMatch(
      /container:\s*\{[\s\S]*?\.\.\.floatingBarShell\(tk, TAB_BAR_RADIUS\)/,
    )
    expect(styles, 'TabBar 容器投影层又叠了 overflow:hidden,阴影会被圆角硬切').not.toMatch(
      /container:\s*\{[^}]*overflow:\s*'hidden'/,
    )
    const header = read('../../packages/app/src/components/PageHeader.tsx')
    expect(header, '共享顶栏外框未接共享悬浮壳(含统一投影)').toMatch(
      /HeaderSurface[\s\S]*?floatingBarShell\(tk, shellRadius\)/,
    )
    // 投影宿主(外框)与 overflow:hidden 裁剪面必须分层:同一对象同时含两者会裁掉外散阴影
    expect(header, '顶栏投影与圆角裁剪写在同一对象').not.toMatch(
      /style=\{\[[^\]]*\.\.\.FLOATING_BAR_ELEVATION[^\]]*overflow:\s*'hidden'/,
    )
    expect(header, '共享顶栏壳丢失圆角裁剪').toMatch(/surface:\s*\{[\s\S]*?overflow:\s*'hidden'/)
  })

  it('Top/Bottom 共用现成边缘渐变遮罩;底栏悬浮空隙用实色封闭,不再做背景模糊', () => {
    const view = read('src/components/TabBar.tsx')
    expect(view, 'TabBar 底部四周遮罩丢失').toMatch(
      /<BottomFadeMask[\s\S]*?offsetFromBottom=\{capsuleTopOffset\}/,
    )
    // 2027-01-01 round34:全产品去液态玻璃/背景模糊,胶囊下方空隙改由实色页面背景封闭。
    expect(view, 'TabBar 不得再接正文取样/模糊参数').not.toMatch(
      /blurTarget|blurVersion|BarHaloBlur/,
    )
    expect(view, 'TabBar 没把胶囊下方悬浮空隙交给实底填充').toMatch(
      /<BottomFadeMask[\s\S]*?fillGapPx=\{floatGap\}/,
    )
    expect(view, 'TabBar 没把胶囊留边/圆角交给遮罩层(圆角缺口会被直角盖住)').toMatch(
      /<BottomFadeMask[\s\S]*?capsuleInsetPx=\{TAB_BAR_FLOAT_MARGIN_H\}[\s\S]*?capsuleRadiusPx=\{TAB_BAR_RADIUS\}/,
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
    expect(mask, 'BottomFadeMask 不得再走真背景模糊').not.toMatch(
      /BarHaloBlur|blurTarget|blurVersion|blurStripHeightPx/,
    )
    expect(mask, 'BottomFadeMask 没铺实色页面背景封住胶囊下方空隙').toMatch(
      /testID="bottom-bar-solid"[\s\S]*?backgroundColor:\s*bg/,
    )
    expect(mask.indexOf('testID="bottom-bar-solid"')).toBeGreaterThan(0)
    expect(mask.indexOf('<BarHaloMask')).toBeGreaterThan(mask.indexOf('testID="bottom-bar-solid"'))

    const chrome = read('src/components/NavChrome.tsx')
    expect(chrome, 'NavChrome overlay 未挂顶栏四周遮罩').toMatch(
      /<BarHaloMask[\s\S]*?anchor="top"[\s\S]*?barPx=\{HEADER_HEIGHT_PX\}[\s\S]*?sideInset=\{HEADER_INSET_PX\}/,
    )
    expect(chrome, 'NavChrome 顶栏不该接模糊取样(顶栏只走现成边缘渐变)').not.toMatch(
      /blurTarget|blurVersion|BarHaloBlur/,
    )
    expect(chrome, 'NavChrome 又挂回旧 BottomFadeMask').not.toMatch(/BottomFadeMask/)
    expect(chrome, 'NavChrome 又自铺不透明页面底色').not.toMatch(
      /backgroundColor:\s*tokens\.surface\.bg/,
    )

    const frame = read('../../packages/app/src/components/PageFrame.tsx')
    expect(frame, 'PageFrame 未挂页头四周遮罩').toMatch(/<BarHaloMask[\s\S]*?anchor="top"/)
    expect(frame, 'PageFrame 页头遮罩未按实测页头高度取几何').toMatch(
      /<BarHaloMask[\s\S]*?barPx=\{effectiveHeaderHeight\}[\s\S]*?sideInset=\{headerHaloInset\}/,
    )
    expect(frame).toMatch(/testID="page-header-halo"/)
    expect(frame, 'PageFrame 不得再接正文取样/模糊宿主').not.toMatch(
      /BarHaloBlur|contentBlurRef|onContentBlurReady/,
    )
    expect(frame, 'PageFrame 页头遮罩不该接 blur 取样').not.toMatch(/<BarHaloMask[^>]*blurTarget/)
    const shell = read('../../packages/app/src/components/PageShell.tsx')
    expect(shell, 'PageShell 又默认铺页头底色').not.toMatch(/headerLayerBackground=/)

    // 共享遮罩本体 = 顶栏页底色实底+渐隐、底栏 24px 渐隐带 + 圆角外扩的同色实底
    // (胶囊下方悬浮空隙由 BottomFadeMask 的实色页底 View 封闭);复用现成 EdgeFadeMask;
    // 遮罩必须按栏宽收边(sideInset),不能通栏铺满。
    const halo = read('../../packages/app/src/components/BarHaloMask.tsx')
    expect(halo, 'BarHaloMask 未复用现成 EdgeFadeMask').toMatch(/<EdgeFadeMask[\s\S]*?edge="top"/)
    expect(halo, 'BarHaloMask 未复用现成 EdgeFadeMask').toMatch(
      /<EdgeFadeMask[\s\S]*?edge="bottom"/,
    )
    expect(halo, 'BarHaloMask 未按栏宽收边(通栏会把圆角缺口盖成方块)').toMatch(
      /left:\s*side,\s*right:\s*side/,
    )
    expect(halo, 'BarHaloMask 底栏未把渐隐带底边下移圆角高度').toMatch(
      /bottom:\s*offsetFromBottom - radius[\s\S]*?height:\s*EDGE_FADE_HEIGHT_PX \+ radius/,
    )
    expect(halo, 'BarHaloMask 底栏圆角实底必须是条件渲染(radius=0 时保持旧形态)').toMatch(
      /\{radius > 0 \? <View style=\{\{ height: radius, backgroundColor: color \}\} \/> : null\}/,
    )
    expect(halo, 'BarHaloMask 本身不该接 blur 取样(模糊链已彻底删除)').not.toMatch(
      /blurTarget|blurVersion|BarHaloBlur/,
    )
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
    expect(styles, 'TabBar.container 没接共享厚度壳几何').toMatch(
      /\.\.\.floatingBarShell\(tk, TAB_BAR_RADIUS\)/,
    )
    expect(styles, 'TabBar.clip 没接共享圆角卡面').toMatch(
      /\.\.\.floatingBarFace\(tk, TAB_BAR_RADIUS\)/,
    )
    // 2026-12-18:停靠 chrome 统一透明悬浮,底栏投影落在胶囊容器层,裁剪仍归独立 clip 子层。
    expect(styles, 'TabBar.container 又把 overflow 写回外框').not.toMatch(
      /container:\s*\{[^}]*overflow:\s*'hidden'/,
    )
    // 内联形态是 `style={[tabBarStyleSheet.clip, {...}]}`(要叠 floatGap 与底边直角),
    // 锁"clip 被挂到渲染树"这件事本身,不锁外层是字符串还是数组。
    expect(view, 'TabBar 没把图标行收进 clip 子层').toMatch(/tabBarStyleSheet\.clip/)
    expect(view, 'TabBar 没挂共享厚度底座').toMatch(/tabBarStyleSheet\.thicknessBase/)
    expect(view, 'TabBar 没挂共享外轮廓描边').toMatch(/tabBarStyleSheet\.outline/)
    expect(view, 'TabBar 旧直角厚度条不得回潮').not.toMatch(/tabbar-thickness-edge/)
    // 2026-12-14 纯色化:受光层(rim/sheen)与按压径向光已随材质删除,不得回潮。
    expect(view, 'TabBar 又挂回受光层,材质回潮').not.toMatch(/<BarLighting/)
    expect(view, 'TabBar 又挂回按压径向光,材质回潮').not.toMatch(/pressGlow/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
