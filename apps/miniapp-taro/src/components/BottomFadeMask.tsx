// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { View } from '@tarojs/components'
import { useAppTheme } from '@/lib/theme'
import { COLORS } from '@/constants/style'
import { EDGE_FADE_HEIGHT_PX } from '@ihui/shared/ui/bottom-fade-spec'

/** 多端一致规格的淡出条高度(px):Web/RN/小程序三端同值,单一源在 bottom-fade-spec */
export { EDGE_FADE_HEIGHT_PX }

/**
 * 滚动边缘淡出遮罩(小程序端),两种形态:
 *
 * ① 胶囊周边遮罩(custom-tab-bar 悬浮胶囊上方,默认路径,与 RN BarHaloMask 同几何):
 *    胶囊顶沿往上 24px 从透明渐浓到页面背景实色,底下接 capsuleRadiusPx 高同色实底,
 *    包住胶囊顶角圆角外缺口;左右裁到胶囊同宽;pointerEvents 穿透,不挡滚动与点击。
 *    层级 zIndex 40 < 胶囊 50,本体不覆盖胶囊。
 *
 * ② 多端一致「纯渐变边缘条」形态(`pureGradient: true`,与 Web ScrollEdgeFades 同规格):
 *    滚动视口上/下边缘各贴一条纯线性渐变(边缘实底色 → 内侧完全透明,无实底平台),
 *    默认高 24px,仅当该方向确有溢出内容时由宿主挂载,pointer-events 穿透。
 *
 * 色值纪律:自定义 tabBar 在页面树之外,内联 style 里的 `var(--color-*)` 与
 * 新版 `hsl(H S% L% / A)` 斜杠 alpha 语法实测均不解析 ⇒ 用 COLORS.bgPrimary(同源
 * tokens.css 的 surface.bg)经 hsl→rgba 手转,做带透明度的渐变停点,避免 `transparent`
 * 关键字在渐变里产生「透明黑」插值灰带(硬边同源病)。页面树内消费同理(见 Web 端
 * color-mix 注释:透明端必须是同色 alpha 0)。
 */
/** `hsl(H S% L%)` → `rgba(r,g,b,a)`。微信内联 style 不解析 var(--color-*) 与斜杠 alpha,
 *  这里把 tokens 的 hsl 值手动转 rgba,以便渐变停点带正确透明度(同 hue/sat/light 保证无灰带)。 */
function hslToRgba(hsl: string, alpha: number): string {
  // 2026-11-27 根治:组件默认底色来自 `COLORS.bgPrimary`,该常量已是 **hex**(#f5f5f5 /
  // #242424),而这里旧实现只认 hsl() ⇒ 正则不中时回落 `rgba(0,0,0,alpha)`。
  // 实测后果:亮色页底部淡出层被画成「透明→纯黑」渐变,悬浮胶囊上方出现一条黑带,
  // 与白底页面和白色胶囊都硬切。先认 hex,再保留旧 hsl 分支。
  const hex = hsl.trim().match(/^#([0-9a-f]{6})$/i)
  if (hex) {
    const value = parseInt(hex[1]!, 16)
    const r = (value >> 16) & 0xff
    const g = (value >> 8) & 0xff
    const b = value & 0xff
    return `rgba(${r}, ${g}, ${b}, ${alpha})`
  }
  const m = hsl.match(/hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/)
  if (!m) return `rgba(0,0,0,${alpha})`
  const h = parseFloat(m[1] ?? '0')
  const s = parseFloat(m[2] ?? '0') / 100
  const l = parseFloat(m[3] ?? '0') / 100
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const mm = l - c / 2
  let r = 0
  let g = 0
  let b = 0
  if (h < 60) {
    r = c
    g = x
    b = 0
  } else if (h < 120) {
    r = x
    g = c
    b = 0
  } else if (h < 180) {
    r = 0
    g = c
    b = x
  } else if (h < 240) {
    r = 0
    g = x
    b = c
  } else if (h < 300) {
    r = x
    g = 0
    b = c
  } else {
    r = c
    g = 0
    b = x
  }
  const ri = Math.round((r + mm) * 255)
  const gi = Math.round((g + mm) * 255)
  const bi = Math.round((b + mm) * 255)
  return `rgba(${ri}, ${gi}, ${bi}, ${alpha})`
}

/**
 * 纯渐变边缘条的渐变串构建(2026-11-10 追加票:从组件抽出为纯函数,单测直测):
 * 边缘实底色(alpha 1)@0px → 内侧完全透明(同色 alpha 0)@heightPx,**两停点、无平台**;
 * 透明端用同色 alpha 0(非 `transparent` 关键字,防「透明黑」灰带)。
 */
export function buildPureEdgeGradient(
  bgHsl: string,
  edge: 'top' | 'bottom',
  heightPx: number,
): string {
  const c100 = hslToRgba(bgHsl, 1)
  const c0 = hslToRgba(bgHsl, 0)
  const dir = edge === 'top' ? 'to bottom' : 'to top'
  return `linear-gradient(${dir}, ${c100} 0px, ${c0} ${heightPx}px)`
}

interface BottomFadeMaskProps {
  /** 渐变段底边距屏幕底(或 absolute 模式下属容器底)的距离(CSS 值):一般 = 胶囊顶沿(与 RN 的 capsuleTopOffset 等价);纯渐变 edge='bottom' 时 = 淡出条底边偏移 */
  bottomOffsetCss?: string
  /** 渐变段高度(px),默认 EDGE_FADE_HEIGHT_PX(24,与 RN BarHaloMask 同规格) */
  height?: number
  /** 淡出条贴哪条边缘:'bottom'(默认,旧行为)| 'top'(纯渐变新形态用) */
  edge?: 'top' | 'bottom'
  /** 边缘渐变高度(px);传了 heightPx 优先于 height */
  heightPx?: number
  /** 纯渐变模式开关:true ⇒ 边缘实底色 → 内侧完全透明,无实底平台、不向屏幕边缘延伸 */
  pureGradient?: boolean
  /** 布局模式:'fixed'(默认,贴屏幕坐标)| 'absolute'(贴最近定位容器,如抽屉内包裹层) */
  positionMode?: 'fixed' | 'absolute'
  /** 纯渐变 edge='top' 时,淡出条顶边距屏幕顶(或容器顶)的 CSS 值 */
  topOffsetCss?: string
  /** 淡出条左偏移(CSS 值),默认 '0px'(全宽);抽屉等窄容器传实测矩形左边距 */
  leftOffsetCss?: string
  /** 淡出条宽度(CSS 值),默认 '100%';窄容器传实测矩形宽度 */
  widthCss?: string
  /** 胶囊模式:胶囊左右留边(px),与 RN BarHaloMask sideInset 同义 */
  capsuleInsetPx?: number
  /** 胶囊模式:胶囊圆角(px),>0 时在渐隐带下接一段同色实底包住顶角圆角缺口 */
  capsuleRadiusPx?: number
  /** 层级,默认 40(胶囊档:< 胶囊 50) */
  zIndex?: number
  /** 实底色源(hsl 字符串,如 tokens 的 --color-card 同值);默认 COLORS.bgPrimary(页面背景) */
  bgColorHsl?: string
}

export default function BottomFadeMask({
  bottomOffsetCss = '0px',
  height = EDGE_FADE_HEIGHT_PX,
  edge = 'bottom',
  heightPx,
  pureGradient = false,
  positionMode = 'fixed',
  topOffsetCss = '0px',
  leftOffsetCss = '0px',
  widthCss = '100%',
  capsuleInsetPx = 0,
  capsuleRadiusPx = 0,
  zIndex = 40,
  bgColorHsl,
}: BottomFadeMaskProps) {
  const { resolved } = useAppTheme()
  const bg = bgColorHsl ?? COLORS.bgPrimary[resolved]
  const h = heightPx ?? height

  if (pureGradient) {
    // 多端一致规格(Web ScrollEdgeFades 2026-11-10 定档):判据与渐变串构建已纯化
    // (buildPureEdgeGradient,单测直测),行为与抽出前逐字一致。
    const gradient = buildPureEdgeGradient(bg, edge, h)
    return (
      <View
        style={{
          position: positionMode,
          left: leftOffsetCss,
          width: widthCss,
          ...(edge === 'top' ? { top: topOffsetCss } : { bottom: bottomOffsetCss }),
          height: `${h}px`,
          pointerEvents: 'none',
          zIndex,
          backgroundImage: gradient,
        }}
      />
    )
  }

  // ===== 胶囊周边遮罩(与 RN BarHaloMask anchor='bottom' 同几何)=====
  // 胶囊顶沿往上 h(24px)由透明渐浓到页底色,底下接 capsuleRadiusPx 高的同色实底
  // 包住胶囊顶角圆角外的缺口;左右裁到与胶囊同宽,不再通栏铺页底色挡住屏幕底部。
  const radius = Math.max(0, capsuleRadiusPx)
  const inset = Math.max(0, capsuleInsetPx)
  const fade = buildPureEdgeGradient(bg, 'bottom', h)
  return (
    <View
      style={{
        position: 'fixed',
        left: inset,
        right: inset,
        bottom: `calc(${bottomOffsetCss} - ${radius}px)`,
        height: h + radius,
        pointerEvents: 'none',
        zIndex,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <View style={{ height: h, backgroundImage: fade }} />
      {radius > 0 ? <View style={{ height: radius, backgroundColor: hslToRgba(bg, 1) }} /> : null}
    </View>
  )
}
