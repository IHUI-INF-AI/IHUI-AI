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
import { createContext, useContext, type ComponentProps, type ReactNode } from 'react'
import { Platform, View, type StyleProp, type ViewStyle } from './rn'
import { rnDarkTokens, rnLightTokens, rnRadiusFor, withAlpha } from '@ihui/design-tokens'
import { useAppColorScheme } from './color-scheme'

/** 原生端玻璃取样渲染器;由 RN 宿主注入(如 `NativeGlassSurface`)。 */
export type GlassModalBackdropRenderer = (props: {
  /** 需要贴合的圆角(dp) */
  cornerRadius: number
  colorScheme: 'light' | 'dark'
}) => ReactNode

const GlassModalBackdropContext = createContext<GlassModalBackdropRenderer | null>(null)

export function GlassModalProvider({
  renderBackdrop,
  children,
}: {
  renderBackdrop: GlassModalBackdropRenderer
  children: ReactNode
}) {
  return (
    <GlassModalBackdropContext.Provider value={renderBackdrop}>
      {children}
    </GlassModalBackdropContext.Provider>
  )
}

/** web 的玻璃模糊:与顶部标签栏同一档(24px),不另立第二档值。 */
const WEB_BLUR = 'blur(24px) saturate(1.5)'

/** 铺满父容器的绝对层(RN 无 StyleSheet.absoluteFill 依赖时手写同等值)。 */
const ABSOLUTE_FILL: ViewStyle = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }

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
 * 提示弹窗的玻璃面板本体。直接把内容放进来即可,面层/受光层/取样三档全包。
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
  const renderBackdrop = useContext(GlassModalBackdropContext)
  const onWeb = Platform.OS === 'web'
  const useBackdrop = onWeb || renderBackdrop !== null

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
        },
        useBackdrop
          ? // 玻璃面只留极轻染色,透感交给取样层;原生端由原生模块染色
            { backgroundColor: onWeb ? tk.glass.bg : 'transparent' }
          : { backgroundColor: tk.surface.card },
        onWeb ? ({ backdropFilter: WEB_BLUR } as unknown as ViewStyle) : null,
        style,
      ]}
    >
      {renderBackdrop ? (
        <View
          pointerEvents="none"
          style={[ABSOLUTE_FILL, { borderRadius: cornerRadius, overflow: 'hidden' }]}
        >
          {renderBackdrop({ cornerRadius, colorScheme: dark ? 'dark' : 'light' })}
        </View>
      ) : null}
      {/* 受光层:顶部内高光 + 底部暗边,贴合圆角;没有它玻璃就没有厚度。
          2026-12-14 真机验收:1px 亮线在 1080p 屏上几乎读不出来,顶缘加粗到 1.5px,
          底缘暗边亮档加深到 0.1 —— 只改「厚度」不动材质,颜色仍走玻璃令牌单一源 */}
      <View
        pointerEvents="none"
        style={[
          ABSOLUTE_FILL,
          {
            borderRadius: cornerRadius,
            borderTopWidth: 1.5,
            // 顶部高光取单一源令牌(--color-glass-highlight 派生),不在这里写第二份色值
            borderTopColor: tk.glass.highlight,
            borderBottomWidth: 1,
            borderBottomColor: withAlpha('#000000', dark ? 0.35 : 0.1),
          },
        ]}
      />
      {children}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
