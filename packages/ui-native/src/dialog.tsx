// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ComponentProps, ReactNode } from 'react'
import { Pressable, ScrollView, Text, View } from './rn'
import { AppModal } from './app-modal'
import { ModalPanel } from './modal-panel'
import { useAppColorScheme } from './color-scheme'
import { cn, rnDarkTokens, rnLightTokens, rnRadiusFor } from '@ihui/design-tokens'
import { DIALOG_MAX_WIDTH_TIER } from '@ihui/shared/ui/dialog-spec'
import type { DialogHeightRatio } from './dialog-geometry'
import { useDialogMaxHeightStyle } from './use-dialog-height'

const MAX_WIDTH_CLASS: Record<typeof DIALOG_MAX_WIDTH_TIER, string> = { lg: 'max-w-lg' }

export interface DialogProps {
  visible: boolean
  onClose?: () => void
  children?: ReactNode
  className?: string
  /** 标题:给了才渲染标题栏(与 Sheet 同一套标题栏语义) */
  title?: string
  /** 标题最多几行;长标题(如集市卡片名)传 2,默认单行 */
  titleLines?: number
  /** 标题栏右侧动作。本包不依赖图标库,关闭钮由调用方注入 */
  headerAction?: ReactNode
  /** 内容最大宽度(px),覆盖设计档;调用方沿用旧值时传,避免视觉跳变 */
  maxWidth?: number
  /** 高度档:只封顶不钉高;不传则不限高(保持既有行为) */
  heightRatio?: DialogHeightRatio
  /** 内容内边距(px),覆盖设计档 p-6 */
  padding?: number
  /** 内容是否包滚动容器(默认 false,保持既有调用方布局不变) */
  scroll?: boolean
  /** 底部决策区:常驻不随内容滚 */
  footer?: ReactNode
}

export function Dialog({
  visible,
  onClose,
  children,
  className,
  title,
  titleLines = 1,
  headerAction,
  maxWidth,
  heightRatio,
  padding,
  scroll = false,
  footer,
}: DialogProps) {
  const maxHeightStyle = useDialogMaxHeightStyle(heightRatio)
  const dark = useAppColorScheme() === 'dark'
  const tk = dark ? rnDarkTokens : rnLightTokens
  return (
    <AppModal sameWindow visible={visible} variant="fade" onRequestClose={() => onClose?.()}>
      {/* pressable-exempt: 遮罩层,按压即关闭,不应带按压态反馈 */}
      <Pressable
        className="flex-1 items-center justify-center"
        style={{ backgroundColor: tk.overlay.modal }}
        onPress={onClose}
      >
        {/* 面层走统一玻璃面(顶栏/底栏/弹层同一套令牌);没有原生取样器时回落 card 实底 */}
        <ModalPanel
          onStartShouldSetResponder={() => true}
          cornerRadius={rnRadiusFor.card}
          style={[{ maxWidth, padding }, maxHeightStyle]}
          className={cn(
            'm-4 w-full ' + MAX_WIDTH_CLASS[DIALOG_MAX_WIDTH_TIER],
            // 显式传内边距时不吃设计档,免 className 与 style 抢同一属性
            padding === null || padding === undefined ? 'p-6' : null,
            className,
          )}
        >
          {title ? (
            <View className="mb-4 flex-row items-center justify-between gap-4">
              <Text
                className="flex-1 text-base font-semibold text-foreground"
                numberOfLines={titleLines}
              >
                {title}
              </Text>
              {headerAction}
            </View>
          ) : null}
          {scroll ? (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              className="shrink"
              contentContainerClassName="gap-md"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          ) : (
            children
          )}
          {footer ? <View className="mt-4">{footer}</View> : null}
        </ModalPanel>
      </Pressable>
    </AppModal>
  )
}

export type DialogHeaderProps = ComponentProps<typeof View>
export type DialogTitleProps = ComponentProps<typeof Text>

export function DialogHeader({ className, ...props }: DialogHeaderProps) {
  return <View className={cn('mb-4', className)} {...props} />
}

export function DialogTitle({ className, ...props }: DialogTitleProps) {
  return <Text className={cn('text-lg font-semibold text-foreground', className)} {...props} />
}

export function DialogDescription({ className, ...props }: DialogTitleProps) {
  return <Text className={cn('text-sm text-muted-foreground', className)} {...props} />
}

export function DialogFooter({ className, ...props }: DialogHeaderProps) {
  return <View className={cn('mt-4 flex-row justify-end gap-2', className)} {...props} />
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
