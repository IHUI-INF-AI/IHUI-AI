// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 平台特有:依赖 react-native 的 Modal(statusBarTranslucent / presentationStyle / onRequestClose 均为 RN 专属)
/**
 * AppModal — 全仓弹层唯一底座(2026-12-11 立于 ui-native)
 *
 * 立因:RN 端 65 处、共享屏 @ihui/rn-app 38 处、本包 3 处内置弹层,各自手写
 * `transparent` / `animationType` / `statusBarTranslucent` / `onRequestClose`
 * 四个属性,组合出十几种子形态;平台语义(安卓物理返回键、状态栏穿透、动画)散在
 * 上百个文件里,改一次要摸全仓。底座只收敛「平台语义」这一层,不接管内容、遮罩、
 * 留白 —— 内容区仍由调用方自己写,所以既有形态迁过来是**零视觉变化**的。
 *
 * 为什么住在 ui-native 而不是某个 app 端:共享屏 @ihui/rn-app 被 web / RN / 小程序
 * 三方同时渲染,它需要的底座与端内是同一层语义;端内再各存一份就是第二份实现,
 * 正是本层要根除的那种漂移。端内入口保留薄 re-export,调用方 import 路径不变。
 *
 * 档位:
 * - fade  : 居中弹窗(transparent + fade),默认
 * - slide : 底部面板(transparent + slide)
 * - full  : 全屏页(不透明 + slide),整屏路由式弹层
 * - none  : 瞬时切换(transparent + none),动画自己用 Animated 画
 *
 * statusBarTranslucent:不传则按档位默认(透明弹层 = 穿透,全屏 = 不穿透);
 * 需要与原文件逐字一致时显式传布尔,迁移时以原值为准。
 */
import type { ReactNode } from 'react'
import { Modal } from './rn'

export type AppModalVariant = 'fade' | 'slide' | 'full' | 'none'

/** RN Modal 的四种呈现方式(iOS);不引用 react-native 类型,避免小程序替身类型缺该符号 */
export type AppModalPresentationStyle = 'fullScreen' | 'pageSheet' | 'formSheet' | 'overFullScreen'

export interface AppModalProps {
  visible: boolean
  /** 安卓物理返回键 / 遮罩返回:必须给,缺了安卓上返回键会直接退页 */
  onRequestClose: () => void
  /** 呈现档位,默认 fade(居中弹窗) */
  variant?: AppModalVariant
  /** 强制不透明(全屏页);不传时按档位:full=不透明,其余=透明 */
  opaque?: boolean
  /** 状态栏穿透;不传按档位默认(透明=true,不透明=false) */
  statusBarTranslucent?: boolean
  /** 呈现方式(仅 iOS 生效);全屏编辑态等需要 overFullScreen 时显式传 */
  presentationStyle?: AppModalPresentationStyle
  children?: ReactNode
  testID?: string
}

const PRESET: Record<
  AppModalVariant,
  { animationType: 'fade' | 'slide' | 'none'; opaque?: boolean }
> = {
  fade: { animationType: 'fade' },
  slide: { animationType: 'slide' },
  full: { animationType: 'slide', opaque: true },
  none: { animationType: 'none' },
}

export function AppModal({
  visible,
  onRequestClose,
  variant = 'fade',
  opaque,
  statusBarTranslucent,
  presentationStyle,
  children,
  testID,
}: AppModalProps) {
  const preset = PRESET[variant]
  const isOpaque = opaque ?? preset.opaque ?? false
  // 全屏不透明页要尊重安全区(不穿透);显式传值时以调用方为准
  const translucent = statusBarTranslucent ?? !isOpaque
  /* modal-exempt: 统一底座自身,全仓唯一允许直接写 <Modal> 的地方 */
  return (
    <Modal
      visible={visible}
      transparent={!isOpaque}
      animationType={preset.animationType}
      statusBarTranslucent={translucent || undefined}
      presentationStyle={presentationStyle}
      onRequestClose={onRequestClose}
      testID={testID}
    >
      {children}
    </Modal>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
