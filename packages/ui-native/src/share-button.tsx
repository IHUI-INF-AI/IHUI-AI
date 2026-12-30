// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 端唯一分享按钮与唯一分享图标画法(2026-12-20 立)。
 *
 * 全项目 RN / 共享屏的"分享"触发器一律渲染 ShareButton,不再各页自己拼
 * `<Button><Share2/></Button>` 或 `<Tappable><Share2/></Tappable>`;
 * 只读/菜单/统计位置需要分享图标时一律用 ShareGlyph。
 * 它只负责外观、无障碍与按压反馈;真正分享什么内容由调用方通过 `onPress`
 * 交给统一分享服务(apps/mobile-rn/src/share/share-service.tsx)处理。
 */
import { Share2 } from 'lucide-react-native'
import { StyleSheet, Text, View } from 'react-native'
import type { StyleProp, TextStyle } from 'react-native'
import {
  FONT_WEIGHTS,
  ICON_SIZES,
  rnDarkTokens,
  rnLightTokens,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import { Button, buttonLabelColor, type ButtonProps } from './button'
import { useAppColorScheme } from './color-scheme'

export interface ShareGlyphProps {
  size?: number
  color?: string
  strokeWidth?: number
}

/** 分享图标唯一画法(非按钮场景:菜单项图标、统计、空态、卡片标题等只读位置) */
export function ShareGlyph({
  size = ICON_SIZES.md,
  color,
  strokeWidth = 2,
}: ShareGlyphProps): React.JSX.Element {
  const scheme = useAppColorScheme()
  const tk = scheme === 'dark' ? rnDarkTokens : rnLightTokens
  return <Share2 size={size} color={color ?? tk.text.secondary} strokeWidth={strokeWidth} />
}

export interface ShareButtonProps extends Omit<ButtonProps, 'children'> {
  /** 文案;不传则渲染纯图标按钮 */
  label?: string
  /** 文案样式微调(不改字体族/颜色语义) */
  textStyle?: StyleProp<TextStyle>
  /** 图标尺寸,默认 ICON_SIZES.md(16) */
  iconSize?: number
  /** 图标颜色微调(如点赞/收藏同一行的统计态);缺省按按钮档位取前景色 */
  iconColor?: string
  /** 图标在上、文案在下(视频互动条的分享计数) */
  stacked?: boolean
  /** 紧凑动作行里只显示文案时设为 true(仍走唯一 ShareButton) */
  hideIcon?: boolean
  /** 无障碍名称;不传时回落文案,两者都没有则由调用方显式传入 */
  accessibilityLabel?: string
}

export function ShareButton({
  label,
  textStyle,
  iconSize = ICON_SIZES.md,
  iconColor,
  stacked = false,
  hideIcon = false,
  accessibilityLabel,
  variant,
  size,
  style,
  ...rest
}: ShareButtonProps): React.JSX.Element {
  const scheme = useAppColorScheme()
  const tk = scheme === 'dark' ? rnDarkTokens : rnLightTokens
  const resolvedVariant = variant ?? (label ? 'secondary' : 'icon-muted')
  const resolvedSize = size ?? (label ? 'sm' : 'icon')
  const labelType = resolvedSize === 'xs' || resolvedSize === 'sm' ? rnType.label : rnType.body
  const inkColor =
    iconColor ??
    (resolvedVariant === 'icon-muted' ? tk.text.secondary : buttonLabelColor(tk, resolvedVariant))
  const resolvedA11yLabel = accessibilityLabel ?? label ?? ''

  if (!label) {
    return (
      <Button
        {...rest}
        variant={resolvedVariant}
        size={resolvedSize}
        accessibilityLabel={resolvedA11yLabel}
        style={style}
      >
        <Share2 size={iconSize} color={inkColor} strokeWidth={2} />
      </Button>
    )
  }

  return (
    <Button
      {...rest}
      variant={resolvedVariant}
      size={resolvedSize}
      accessibilityLabel={resolvedA11yLabel}
      style={style}
    >
      <View style={[styles.content, stacked && styles.contentStacked]}>
        {hideIcon ? null : <Share2 size={iconSize} color={inkColor} strokeWidth={2} />}
        <Text
          numberOfLines={1}
          style={[
            styles.label,
            { color: inkColor, fontSize: labelType.size, lineHeight: labelType.lineHeight },
            textStyle,
          ]}
        >
          {label}
        </Text>
      </View>
    </Button>
  )
}

const styles = StyleSheet.create({
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing.xs,
  },
  contentStacked: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 0,
  },
  label: {
    fontWeight: FONT_WEIGHTS.medium,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
