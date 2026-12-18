// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode, RefObject } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import type { View } from 'react-native'

/**
 * 底栏悬浮胶囊下方透明区「真背景模糊」的取样目标
 * (2026-12-19 李总「底部透内容要有模糊啊」)。
 *
 * 背景:底栏胶囊下方与四周改为透明后,滚到胶囊下面的内容直接露出来太"生";
 * 李总要求透出来的内容要有模糊。顶栏与胶囊上方 24px 仍保持现成边缘渐变,这里只为
 * 底栏透明区补真背景模糊(毛玻璃),不再给顶栏加模糊。
 *
 * 接线方式(自研原生模糊层见 Android 变体 `BarHaloBlurLayer.android.tsx`,
 * 原生视图 `GlassBlurView` 直接采样宿主窗口根视图,不再需要 expo-blur 的 BlurTargetView):
 *
 *   · 正文侧:`<BarHaloBlurTarget targetRef={ref} onReady={…}>` 包住本屏滚动内容;
 *   · 底栏侧:`<BottomFadeMask blurTarget={ref} blurVersion={v}>` 在胶囊下方透明区铺模糊层。
 *
 * 为什么用 props 而不是全局登记表:一个屏内同时存在"底栏 + 正文"两者,同屏传同一个
 * ref 天然正确;tab 屏保活时多个屏同时挂载,全局登记表会被"最后挂载者"串台 —— 底部就会糊出
 * 另一个屏的内容。这里坚持同屏显式传参,从结构上排除串台。
 *
 * `target` 在自采样方案里同时充当"本屏已启用底栏模糊"的开关;`version` 保留为
 * 目标就绪代次(宿主 onReady 递增),与既有接线/测试形状一致。
 */
export type BarHaloBlurTargetRef = RefObject<View | null>

export interface BarHaloBlurTargetProps {
  /** 本屏正文取样目标引用 */
  targetRef: BarHaloBlurTargetRef
  /** 取样容器首帧就绪:宿主据此把 `blurVersion` +1 */
  onReady?: () => void
  children: ReactNode
  style?: StyleProp<ViewStyle>
  testID?: string
}

export interface BarHaloBlurLayerProps {
  /** 本屏正文取样目标引用(未传时本层不渲染,退化为纯边缘渐变) */
  target?: BarHaloBlurTargetRef | null
  /** 目标就绪代次(宿主 onReady 递增,保持既有接线形状) */
  version?: number
  /**
   * 底栏胶囊几何(可选,原生采样时从采样源里遮掉胶囊本体,避免白底/图标被糊进
   * 圆角缺口与下方缝隙):
   * - maskInsetX:胶囊左右距屏幕边的留边(px)
   * - maskRadius:胶囊圆角(px)
   * - maskBottomGap:胶囊底距视图底边的空隙(px,通常为 floatGap)
   */
  maskInsetX?: number
  maskRadius?: number
  maskBottomGap?: number
  /** 模糊层定位盒(底栏传胶囊底沿到屏幕底 + 圆角外扩这块透明可透区) */
  style?: StyleProp<ViewStyle>
  testID?: string
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
