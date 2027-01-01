// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, type ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native'
import { getTokens, type AppThemeMode, type AppThemeTokens } from '../theme/tokens'

/**
 * BottomActionDock —— 共享屏底部操作栏唯一出口(2026-12-31 统一收口)。
 *
 * 封面确认、购物车结算、讲师详情联系、学习计划执行、VIP 权益升级、VIP 购买六个共享屏
 * 原先各自维护一份「贴底整宽、铺卡面」的 footer/footerBar/bottomBar/buyBar 样式并各挂
 * 一条 region-bg-exempt。底部操作栏是同一类页面 chrome:底色由本组件按当前 colorScheme
 * 取 tk.surface.card,调用方只传布局(内边距/排列/间距),不再各自写 backgroundColor。
 * RN/小程序共享屏统一从这里取底部操作栏,避免新屏再复制一份区域背景。
 */
export interface BottomActionDockProps extends Omit<ViewProps, 'style' | 'children'> {
  colorScheme?: AppThemeMode
  style?: StyleProp<ViewStyle>
  children?: ReactNode
}

export function BottomActionDock({
  colorScheme = 'light',
  style,
  children,
  ...rest
}: BottomActionDockProps) {
  const tk = useMemo(() => getTokens(colorScheme), [colorScheme])
  const dockStyles = useMemo(() => createDockStyles(tk), [tk])
  return (
    <View {...rest} style={[dockStyles.dock, style]}>
      {children}
    </View>
  )
}

function createDockStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    // 停靠页面底部的操作栏(chrome 条):满宽、铺卡面,不是正文区域容器。
    dock: { backgroundColor: tk.surface.card },
  })
}
