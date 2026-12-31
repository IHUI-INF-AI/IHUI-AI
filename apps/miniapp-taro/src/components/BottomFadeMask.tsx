// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { View } from '@tarojs/components'
import { useAppTheme } from '@/lib/theme'
import { COLORS } from '@/constants/style'
import { EDGE_FADE_HEIGHT_PX, type BottomFadeMaskProps } from '@ihui/shared/ui/bottom-fade-spec'

/** 多端一致规格的淡出条高度(px):Web/RN/小程序三端同值,单一源在 bottom-fade-spec */
export { EDGE_FADE_HEIGHT_PX }

/**
 * 滚动边缘淡出遮罩(小程序端薄适配;props 契约统一来自 @ihui/shared/ui/bottom-fade-spec)。
 *
 * ① capsule(默认,底栏悬浮胶囊周边):胶囊顶沿往上 24px 由透明渐浓到页面背景实色,
 *    底下接 capsuleRadiusPx 高同色实底包住胶囊顶角圆角外缺口;左右裁到胶囊同宽;
 *    respectSafeAreaBottom 时底部偏移叠加 env(safe-area-inset-bottom)。pointerEvents 穿透,zIndex 默认 40。
 * ② edge:与 Web ScrollEdgeFades / RN edge 同规格的纯线性渐变条(边缘实底色 → 内侧同色透明),
 *    位置/宽高都取公共契约的 px 字段,宿主(ScrollEdgeFades)量出视口矩形后传入。
 *
 * 色值纪律:自定义 tabBar 在页面树之外,内联 style 里的 `var(--color-*)` 与斜杠 alpha 实测不解析
 * ⇒ 用 COLORS.bgPrimary(同源 tokens.css 的 surface.bg)经 hsl/hex→rgba 手转,透明端用同色 alpha 0,
 * 避免 `transparent` 关键字在渐变里产生「透明黑」插值灰带。
 */
/** `hsl(H S% L%)` → `rgba(r,g,b,a)`。微信内联 style 不解析 var(--color-*) 与斜杠 alpha,
 *  这里把 tokens 的 hsl 值手动转 rgba,以便渐变停点带正确透明度(同 hue/sat/light 保证无灰带)。 */
function hslToRgba(hsl: string, alpha: number): string {
  // 组件默认底色来自 `COLORS.bgPrimary`,该常量已是 **hex**(#f5f5f5 / #242424),先认 hex 再认 hsl。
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
 * 纯渐变边缘条的渐变串构建(单测直测):
 * 边缘实底色(alpha 1)@0px → 内侧完全透明(同色 alpha 0)@heightPx;透明端用同色 alpha 0。
 */
export function buildPureEdgeGradient(bgHsl: string, edge: 'top' | 'bottom', heightPx: number): string {
  const c100 = hslToRgba(bgHsl, 1)
  const c0 = hslToRgba(bgHsl, 0)
  const dir = edge === 'top' ? 'to bottom' : 'to top'
  return `linear-gradient(${dir}, ${c100} 0px, ${c0} ${heightPx}px)`
}

export default function BottomFadeMask({
  mode = 'capsule',
  edge = 'bottom',
  heightPx = EDGE_FADE_HEIGHT_PX,
  color,
  offsetFromBottom = 0,
  offsetFromTopPx = 0,
  offsetLeftPx = 0,
  widthPx,
  respectSafeAreaBottom = false,
  capsuleInsetPx = 0,
  capsuleRadiusPx = 0,
  zIndex = 40,
}: BottomFadeMaskProps) {
  const { resolved } = useAppTheme()
  const bg = color ?? COLORS.bgPrimary[resolved]
  const h = heightPx

  if (mode === 'edge') {
    const gradient = buildPureEdgeGradient(bg, edge, h)
    return (
      <View
        style={{
          position: 'fixed',
          left: `${offsetLeftPx}px`,
          width: widthPx === undefined ? '100%' : `${widthPx}px`,
          ...(edge === 'top' ? { top: `${offsetFromTopPx}px` } : { bottom: `${offsetFromBottom}px` }),
          height: `${h}px`,
          pointerEvents: 'none',
          zIndex,
          backgroundImage: gradient,
        }}
      />
    )
  }

  // ===== 胶囊周边遮罩(与 RN BarHaloMask anchor='bottom' 同几何)=====
  const radius = Math.max(0, capsuleRadiusPx)
  const inset = Math.max(0, capsuleInsetPx)
  const fade = buildPureEdgeGradient(bg, 'bottom', h)
  const anchorBottom = respectSafeAreaBottom
    ? `calc(${offsetFromBottom}px + env(safe-area-inset-bottom))`
    : `${offsetFromBottom}px`
  return (
    <View
      style={{
        position: 'fixed',
        left: inset,
        right: inset,
        bottom: `calc(${anchorBottom} - ${radius}px)`,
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
