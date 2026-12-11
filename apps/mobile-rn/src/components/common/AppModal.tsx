// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 平台特有:依赖 react-native 的 Modal(statusBarTranslucent / presentationStyle / onRequestClose 均为 RN 专属)
/**
 * AppModal — RN 弹层唯一底座(2026-12-11 立)
 *
 * 为什么要有这一层:端内 65 处 `<Modal>` 各自手写 `transparent` / `animationType` /
 * `statusBarTranslucent` / `onRequestClose` 四个属性,组合出十几种子形态,平台语义
 * (安卓物理返回键、状态栏穿透、动画)散落在每个文件里,改一次要摸 48 个文件。
 *
 * 本底座只收敛"平台语义"这一层,不接管内容、遮罩、留白 —— 内容区仍由调用方自己写,
 * 这样既有形态迁移过去是**零视觉变化**的(四属性按下面档位逐项对齐原值)。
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
import { Modal, type ModalProps } from 'react-native'

export type AppModalVariant = 'fade' | 'slide' | 'full' | 'none'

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
  presentationStyle?: ModalProps['presentationStyle']
  children?: ReactNode
  testID?: string
}

const PRESET: Record<AppModalVariant, { animationType: 'fade' | 'slide' | 'none'; opaque?: boolean }> = {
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
  /* modal-exempt: 统一底座自身,全端唯一允许直接写 <Modal> 的地方 */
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
