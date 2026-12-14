// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 提示弹窗玻璃面(RN 共享层唯一出口,2026-12-14 立)。
 *
 * 定案依据:李总 2026-12-09「顶部标签栏 / 底部菜单栏 / 提示弹窗 全部统一玻璃」
 * —— 顶栏与底栏走 `apps/mobile-rn/src/theme/glass-bar-surface.ts` 的 `GLASS_BAR_SURFACE`,
 * 提示弹窗(居中说明卡 / 底部弹层 / toast)统一走这里,两边取的是同一枚 `glass.bg`
 * 与同一套描边/圆角令牌,改值只改 `tokens.css`,三处自动同动。
 *
 * 三档落地,缺一档就会退化成"半透明白卡":
 *   ① 面层:玻璃底 + `stroke.default` 描边 + 圆角(由调用方给档位);
 *   ② 受光层:顶部 1px 内高光 + 底部轻微暗边,贴合圆角 —— 没有它玻璃就没有厚度;
 *   ③ 取样:web 走 `backdrop-filter`;RN 原生宿主在根部注入 `NativeGlassSurface`
 *      (真折射/磨砂由原生模块做),本包不认识原生模块,只留插槽。
 *
 * 兜底:原生端没有注入渲染器时回落 `surface.card` 实底 —— 宁可实底,也不做
 * "透过去但看不糊"的半透明白卡(那是用户反复点名的最丑形态)。
 */
import { createContext, type ComponentProps, type ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from './rn'
import { rnDarkTokens, rnLightTokens, rnRadiusFor } from '@ihui/design-tokens'
import { useAppColorScheme } from './color-scheme'

/** 原生端玻璃取样渲染器;由 RN 宿主注入(如 `NativeGlassSurface`)。 */
export type GlassModalBackdropRenderer = (props: {
  /** 需要贴合的圆角(dp) */
  cornerRadius: number
  colorScheme: 'light' | 'dark'
}) => ReactNode

/** 受光层渲染器;由 RN 宿主注入(斜向阳光 + 落光),本包不认识 SVG。 */
export type GlassModalSheenRenderer = (props: {
  cornerRadius: number
  colorScheme: 'light' | 'dark'
}) => ReactNode

const GlassModalBackdropContext = createContext<GlassModalBackdropRenderer | null>(null)
const GlassModalSheenContext = createContext<GlassModalSheenRenderer | null>(null)

export function GlassModalProvider({
  renderBackdrop,
  renderSheen,
  children,
}: {
  renderBackdrop: GlassModalBackdropRenderer
  renderSheen?: GlassModalSheenRenderer
  children: ReactNode
}) {
  return (
    <GlassModalBackdropContext.Provider value={renderBackdrop}>
      <GlassModalSheenContext.Provider value={renderSheen ?? null}>
        {children}
      </GlassModalSheenContext.Provider>
    </GlassModalBackdropContext.Provider>
  )
}


/**
 * 弹层遮罩浓度(全项目唯一源,2026-12-14 立)。
 *
 * 病灶:玻璃要"透",遮罩就不能先把它压死 —— 此前各处散落 `rgba(0,0,0,0.5)` /
 * `rgba(0,0,0,0.68)` 的内联黑,弹窗背后被压成纯灰,取样层再准也读不出通透
 * (李总原话「也不透,也没折射」)。这里收到 亮 0.12 / 暗 0.3,只做层级提醒。
 */
export function glassModalScrim(dark: boolean): string {
  // 2026-12-14 纯色化:弹层不再透,遮罩回到通用档(亮 0.4 / 暗 0.6),
  // 把背后内容压到不影响阅读。
  return dark ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.4)'
}

/** 铺满父容器的绝对层(RN 无 StyleSheet.absoluteFill 依赖时手写同等值)。 */

export interface GlassModalSurfaceProps extends Omit<
  ComponentProps<typeof View>,
  'children' | 'style'
> {
  children?: ReactNode
  className?: string
  style?: StyleProp<ViewStyle>
  /** 圆角(dp),默认 card 档(lg=8);底部弹层按自身档位传 */
  cornerRadius?: number
}

/**
 * 提示弹窗面板(纯色模式,2026-12-14 李总「本项目彻底不用液态玻璃了,给我设置为纯色」)。
 *
 * 原实现:玻璃面板 = 极轻染色 + 宿主注入的取样模糊层 + 受光层。
 * 现在:不透明 `surface.card` + 一条 `stroke.default` 描边,**没有** backdrop / sheen /
 * 底缘薄影,也没有 web backdropFilter。文件名保留,避免 Dialog / Sheet / 47 处调用连锁改动。
 */
export function GlassModalSurface({
  children,
  className,
  style,
  cornerRadius = rnRadiusFor.card,
  ...rest
}: GlassModalSurfaceProps) {
  const scheme = useAppColorScheme()
  const dark = scheme === 'dark'
  const tk = dark ? rnDarkTokens : rnLightTokens

  return (
    <View
      {...rest}
      className={className}
      style={[
        {
          borderWidth: 1,
          overflow: 'hidden',
          borderRadius: cornerRadius,
          borderColor: tk.stroke.default,
          backgroundColor: tk.surface.card,
        },
        style,
      ]}
    >
      {children}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
