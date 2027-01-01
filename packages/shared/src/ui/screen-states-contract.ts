// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode } from 'react'

/**
 * ScreenStates 四件套的跨端 props 契约单一真相源。
 *
 * RN 端 = packages/app/src/components/ScreenStates.tsx；
 * 小程序端 = apps/miniapp-taro/src/components/ScreenStates.taro.tsx。
 *
 * 两端只共用契约类型，不共用视图层；图标与触感等平台能力各自在端内补，
 * 但键名、可选性与语义必须一致，门 288 按组件粒度逐件对账（含 not-applicable 清零）。
 */

export type ScreenStateScheme = 'light' | 'dark'

export type ScreenStateBareSize = 'caption' | 'bodySm' | 'body' | 'label'

export type ScreenStateBareTone = 'medium' | 'secondary'

export type ScreenStateBarePadding =
  'none' | 'sm' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl'

/** default = 完整状态态；inline = 一行居中文字 + 「问 AI」入口（原小程序旧版 EmptyState 的轻量形态） */
export type ScreenStateAppearance = 'default' | 'inline'

export interface ScreenSkeletonContractProps {
  colorScheme?: ScreenStateScheme
  /** list=列表行 / card=大卡片 / grid=九宫格 */
  variant?: 'list' | 'card' | 'grid'
  count?: number
  testID?: string
}

export interface EmptyStateContractProps {
  title: string
  desc?: string
  /** 可选内容槽：空态主操作是内嵌表单（如目标创建）时承载表单控件，外观/标题仍走共享空态 */
  children?: ReactNode
  actionLabel?: string
  onAction?: () => void
  askAiLabel?: string | false
  onAskAi?: () => void
  aiPrompt?: string | false
  glyph?: string
  colorScheme?: ScreenStateScheme
  testID?: string
  dense?: boolean
  bare?: boolean
  bareSize?: ScreenStateBareSize
  bareTone?: ScreenStateBareTone
  barePadding?: ScreenStateBarePadding
  appearance?: ScreenStateAppearance
}

export interface ErrorStateContractProps {
  message: string
  /** 补充说明（例如接口失败原因）；与 EmptyState.desc 同一文案槽，缺省不渲染。 */
  desc?: string
  onRetry?: () => void
  retryLabel?: string
  askAiLabel?: string | false
  onAskAi?: () => void
  aiPrompt?: string | false
  colorScheme?: ScreenStateScheme
  testID?: string
  dense?: boolean
}

export interface PressableCardContractProps {
  children?: ReactNode
  onPress?: () => void
  /** 触感反馈由调用方注入（RN 端给 expo-haptics，小程序端无此能力可传 null） */
  haptics?: (() => void) | null
  colorScheme?: ScreenStateScheme
  style?: object
  testID?: string
  accessibilityLabel?: string
  accessibilityRole?: 'button'
}
