// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode } from 'react'
import { View } from 'react-native'
import { AppModal, DIALOG_HEIGHT_RATIOS, useDialogMaxHeightStyle } from '@ihui/ui-native'
import { rnCssLight, rnSpacing, rnRadiusFor } from '@ihui/design-tokens'
import type { getTokens } from '../../theme/tokens'

/**
 * LLM 设置族弹层的双态承载件(2026-12-12 收敛)。
 *
 * 立因:provider-form-sheet / model-form-sheet / copy-model-dialog / bulk-dialog /
 * compare-dialog 五件都要「手机贴底全屏 + 桌面居中卡片」双态,各抄了一份遮罩 + 卡片
 * 容器,唯一差别只有卡片最大宽度。五份同构代码必然漂移,收成一处。
 *
 * 两态语义:
 * - sheet:铺满(tone.surface.bg),手机端从底部进入的观感由 AppModal 负责;
 * - dialog:半透明遮罩居中,卡片圆角 lg + 90% 高度上限 + 隐藏溢出。
 *
 * 视觉保真:两态的底色、圆角、内边距、遮罩档全部沿用收敛前的取值,不做调整。
 */
export type LlmFormLayout = 'sheet' | 'dialog'

export interface FormSurfaceShellProps {
  visible: boolean
  onClose: () => void
  /** 默认 sheet(手机贴底全屏);dialog 为桌面居中卡片 */
  layout?: LlmFormLayout
  tone: ReturnType<typeof getTokens>
  /** 居中态卡片最大宽度(px);sheet 态不生效 */
  maxWidth: number
  children: ReactNode
}

export function FormSurfaceShell({
  visible,
  onClose,
  layout = 'sheet',
  tone,
  maxWidth,
  children,
}: FormSurfaceShellProps) {
  const isDialog = layout === 'dialog'
  // 居中态卡片限高走统一比例档,不在内联 style 里写裸百分比
  const cardMaxStyle = useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.nearFull)
  return (
    <AppModal visible={visible} variant="none" onRequestClose={onClose}>
      <View
        accessibilityViewIsModal
        onAccessibilityEscape={onClose}
        style={
          isDialog
            ? {
                flex: 1,
                backgroundColor: rnCssLight.black45,
                justifyContent: 'center',
                alignItems: 'center',
                padding: rnSpacing.lg,
              }
            : { flex: 1, backgroundColor: tone.surface.bg }
        }
      >
        <View
          style={
            isDialog
              ? {
                  width: '100%',
                  maxWidth,
                  backgroundColor: tone.surface.card,
                  borderRadius: rnRadiusFor.card,
                  overflow: 'hidden',
                  ...cardMaxStyle,
                }
              : { flex: 1 }
          }
        >
          {children}
        </View>
      </View>
    </AppModal>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
