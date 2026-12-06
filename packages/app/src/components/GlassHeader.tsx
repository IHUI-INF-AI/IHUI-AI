// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createContext, useContext, type ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native'

/**
 * 共享屏页头的玻璃插槽(2026-12-06,二级页边界第二批)。
 *
 * `packages/app` 要同时跑 Web / 小程序,不能直接依赖 iOS / Android 原生玻璃包;
 * 这里只留一个渲染插槽:RN 宿主在根部注入真玻璃,Web / 小程序没有注入就是普通 View。
 * 页头自己一行布局不动,插槽只往它背后铺绝对定位的背景层。
 */
export interface GlassHeaderBackdropProps {
  /** 页头圆角;共享屏默认 0(通栏页头),需要浮起时由调用方显式传。 */
  borderRadius?: number
}

export type GlassHeaderBackdropRenderer = (props: GlassHeaderBackdropProps) => ReactNode

const GlassHeaderContext = createContext<GlassHeaderBackdropRenderer | null>(null)

export interface GlassHeaderProviderProps {
  renderBackdrop: GlassHeaderBackdropRenderer
  children: ReactNode
}

export function GlassHeaderProvider({ renderBackdrop, children }: GlassHeaderProviderProps) {
  return (
    <GlassHeaderContext.Provider value={renderBackdrop}>{children}</GlassHeaderContext.Provider>
  )
}

export interface GlassHeaderProps extends Omit<ViewProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>
  children?: ReactNode
  /** 显式圆角;不传时取 style 里的圆角,再退回 0。 */
  borderRadius?: number
}

/**
 * 合并成单对象再交给 View。
 *
 * 共享包在 jsdom 测试里用的 react-native mock 没有 `StyleSheet.flatten`,
 * 而 `[styles.host, style]` 数组会让 react-native-web 的样式 setter 拿到数字下标;
 * 这里优先走真实 flatten,取不到就手工展开,保证 Web 测试与 RN 运行时同形。
 */
function mergeHeaderStyle(style: StyleProp<ViewStyle>): ViewStyle {
  const flatten = StyleSheet.flatten as ((value: StyleProp<ViewStyle>) => ViewStyle) | undefined
  if (typeof flatten === 'function') {
    return { ...styles.host, ...(flatten(style) ?? {}) }
  }
  if (Array.isArray(style)) {
    return { ...styles.host, ...Object.assign({}, ...style) }
  }
  return { ...styles.host, ...((style as ViewStyle | undefined) ?? {}) }
}

function numericRadius(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

/** 通栏页头通常是 borderRadius,浮起页头可能只设上边两角,取其中最大者。 */
function headerRadiusOf(style: ViewStyle): number {
  return Math.max(
    numericRadius(style.borderRadius),
    numericRadius(style.borderTopLeftRadius),
    numericRadius(style.borderTopRightRadius),
  )
}

export function GlassHeader({ style, children, borderRadius, ...rest }: GlassHeaderProps) {
  const renderBackdrop = useContext(GlassHeaderContext)
  const mergedStyle = mergeHeaderStyle(style)
  const radius = borderRadius ?? headerRadiusOf(mergedStyle)

  return (
    <View {...rest} style={mergedStyle}>
      {renderBackdrop ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {renderBackdrop({ borderRadius: radius })}
        </View>
      ) : null}
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  host: { position: 'relative' },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
