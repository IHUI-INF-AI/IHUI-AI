// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { requireNativeViewManager } from 'expo-modules-core'

import { BOTTOM_BAR_BLUR_RADIUS_DP } from '@ihui/shared/ui/bottom-fade-spec'
import type { BarHaloBlurLayerProps } from './types'

interface NativeGlassBlurProps {
  blurRadius?: number
  maskInsetX?: number
  maskRadius?: number
  maskBottomGap?: number
  style?: StyleProp<ViewStyle>
}

const NativeGlassBlur = requireNativeViewManager<NativeGlassBlurProps>(
  'IHUIGlassBlur',
  'GlassBlurView',
)

/**
 * 底栏透明区背景模糊层(Android 变体):自研原生「真背景模糊」。
 *
 * 为什么不用 expo-blur(2026-12-19 真机取证):BlurView + BlurTargetView 在本机
 * RN 0.86 / Android 16 上采不到滚动列表内容,只剩固定底色 + 蓝噪声(1.34.8 / 1.34.13
 * 真机截图与像素统计都证实)。改由本地 Expo 原生视图 `GlassBlurView`(见
 * apps/mobile-rn/modules/glass-blur)每帧采样宿主根视图缩小位图做盒式模糊再放大回绘,
 * 滚动内容真实进入模糊层;轻霜白 tint 由原生绘制内置,JS 不再叠半透明白(否则采样
 * 会把 JS 叠层也拍进模糊源造成双重泛白)。
 *
 * 2026-12-19 李总「四个角不对劲,因为圆角的问题」:模糊层上沿抬高一个胶囊圆角半径,
 * 覆盖胶囊底角圆角外的缺口;同时把胶囊几何(maskInsetX/maskRadius/maskBottomGap)交给
 * 原生视图,采样时按圆角轮廓把胶囊本体抠掉并用两侧可见内容填充,避免把白底糊进缺口。
 *
 * 仍以 `target` 是否传入作为启用开关(各 Tab 屏把本屏正文 ref 交进来才算启用),
 * 未传时退化为纯边缘渐变。`version` 保留在 props 形态里与宿主接线一致,自采样方案
 * 不再需要按代次重建。
 */
export function BarHaloBlurLayer({
  target,
  maskInsetX = 0,
  maskRadius = 0,
  maskBottomGap = 0,
  style,
  testID,
}: BarHaloBlurLayerProps) {
  if (!target) return null

  return (
    <View pointerEvents="none" style={style ?? StyleSheet.absoluteFill} testID={testID}>
      <NativeGlassBlur
        blurRadius={BOTTOM_BAR_BLUR_RADIUS_DP}
        maskInsetX={maskInsetX}
        maskRadius={maskRadius}
        maskBottomGap={maskBottomGap}
        style={StyleSheet.absoluteFill}
      />
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
