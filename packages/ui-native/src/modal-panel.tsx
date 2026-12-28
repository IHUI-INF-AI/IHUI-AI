// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 提示弹窗面板(RN 共享层唯一出口)。
 *
 * 2026-12-14 李总定案「本项目彻底不用液态玻璃了,设置为纯色」后,这里只剩纯色面板:
 * 不透明 `surface.card` + 一条 `line.container` 描边,没有取样层、受光层、内高光,
 * 也没有 web 的 backdrop-filter。文件名保留 `modal-panel`,避免 Dialog / Sheet /
 * 47 处调用连锁改名。
 *
 * 曾经的玻璃三档(面层/受光层/取样层)与其注入槽(`ModalHost` + 两个 Context)
 * 随材质一起删除 —— 留着插槽只会诱使有人再往回调。
 */
import { type ComponentProps, type ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from './rn'
import { STROKE_WIDTH, rnDarkTokens, rnLightTokens, rnRadiusFor } from '@ihui/design-tokens'
import { useAppColorScheme } from './color-scheme'

/**
 * 弹层遮罩浓度(全项目唯一源)。
 *
 * 纯色化后弹层不再透,遮罩回到通用档(亮 0.4 / 暗 0.6),把背后内容压到不影响阅读。
 */
export function modalScrim(dark: boolean): string {
  return (dark ? rnDarkTokens : rnLightTokens).overlay.modal
}

export interface ModalPanelProps extends Omit<ComponentProps<typeof View>, 'children' | 'style'> {
  children?: ReactNode
  className?: string
  style?: StyleProp<ViewStyle>
  /** 圆角(dp),默认 card 档(lg=8);底部弹层按自身档位传 */
  cornerRadius?: number
}

/** 提示弹窗面板:纯色 `surface.card` + `line.container` 描边。 */
export function ModalPanel({
  children,
  className,
  style,
  cornerRadius = rnRadiusFor.card,
  ...rest
}: ModalPanelProps) {
  const scheme = useAppColorScheme()
  const dark = scheme === 'dark'
  const tk = dark ? rnDarkTokens : rnLightTokens

  return (
    <View
      {...rest}
      className={className}
      style={[
        {
          borderWidth: STROKE_WIDTH.base,
          overflow: 'hidden',
          borderRadius: cornerRadius,
          borderColor: tk.line.container,
          backgroundColor: tk.surface.card,
        },
        style,
      ]}
    >
      {children}
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
