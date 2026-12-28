// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ModelList 加载态骨架屏(小程序与 RN 共用同一份绘制)。
 *
 * 几何全部取自 `@ihui/shared/ui/model-list-spec` 的 `MODEL_LIST_SKELETON_*` 档;
 * 配色由两端壳注入(小程序走 CSS 变量,RN 走 active-tokens),避免在共享层写死颜色。
 */
import React from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import {
  MODEL_LIST_SKELETON_BAR_GAP_PX,
  MODEL_LIST_SKELETON_BAR_HEIGHT_PX,
  MODEL_LIST_SKELETON_BAR_WIDTH_PX,
  MODEL_LIST_SKELETON_LOGO_PX,
  MODEL_LIST_POPUP_PAD_TOP_PX,
  MODEL_LIST_SKELETON_RADIUS_PX,
  MODEL_LIST_SKELETON_ROW_COUNT,
  MODEL_LIST_SKELETON_ROW_GAP_Y_PX,
  MODEL_LIST_SKELETON_ROW_HEIGHT_PX,
  MODEL_LIST_POPUP_PAD_X_PX,
} from '@ihui/shared/ui/model-list-spec'

export interface ModelListSkeletonColors {
  /** 行底(两端 muted 语义) */
  row: string
  /** 占位块(两端 line-container 语义) */
  block: string
}

export interface ModelListSkeletonProps {
  colors: ModelListSkeletonColors
  style?: StyleProp<ViewStyle>
}

const styles = StyleSheet.create({
  container: {
    paddingTop: MODEL_LIST_POPUP_PAD_TOP_PX,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: MODEL_LIST_SKELETON_ROW_HEIGHT_PX,
    marginVertical: MODEL_LIST_SKELETON_ROW_GAP_Y_PX,
    paddingHorizontal: MODEL_LIST_POPUP_PAD_X_PX,
    borderRadius: MODEL_LIST_SKELETON_RADIUS_PX,
  },
  logo: {
    width: MODEL_LIST_SKELETON_LOGO_PX,
    height: MODEL_LIST_SKELETON_LOGO_PX,
    borderRadius: MODEL_LIST_SKELETON_RADIUS_PX,
  },
  bar: {
    width: MODEL_LIST_SKELETON_BAR_WIDTH_PX,
    height: MODEL_LIST_SKELETON_BAR_HEIGHT_PX,
    marginLeft: MODEL_LIST_SKELETON_BAR_GAP_PX,
    borderRadius: MODEL_LIST_SKELETON_RADIUS_PX,
  },
})

export function ModelListSkeleton({ colors, style }: ModelListSkeletonProps): React.ReactElement {
  return (
    <View style={[styles.container, style]}>
      {Array.from({ length: MODEL_LIST_SKELETON_ROW_COUNT }).map((_, index) => (
        <View key={index} style={[styles.row, { backgroundColor: colors.row }]}>
          <View style={[styles.logo, { backgroundColor: colors.block }]} />
          <View style={[styles.bar, { backgroundColor: colors.block }]} />
        </View>
      ))}
    </View>
  )
}

export default ModelListSkeleton
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
