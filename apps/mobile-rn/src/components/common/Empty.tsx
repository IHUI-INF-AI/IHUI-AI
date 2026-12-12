// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Empty 通用空状态 (mobile-rn 端) —— 2026-12-10 收口为共享件的薄壳
 *
 * 为什么改:此前本端"空态"有三份实现 —— 本件(4 处引用)、共享层 EmptyState
 * (全仓 1 处)、以及 22 个屏里手写的「暂无…」文案。三份并存的结果是同一个
 * "没数据"在三个屏长三个样,改一次文案要翻三个地方。
 *
 * 现改为**唯一实现是共享层 EmptyState**(packages/app/src/components/ScreenStates.tsx),
 * 本件只做参数适配,保住历史 props 形状(text/icon/actionText/onAction)以免动 4 个调用点:
 * - text      → EmptyState.title
 * - actionText+onAction → actionLabel + onAction
 * - icon: string 且是 http(s) → 传 <Image>(保持历史图片空态)
 * - icon: string 非 URL(emoji) → 传 glyph
 * - icon: lucide 组件 → 传 icon 节点
 *
 * 新代码请直接用 `import { EmptyState } from '@ihui/rn-app'`,不要再经本件;
 * 本件仅为历史调用点保命,不再接受新能力(要加能力就加在共享层)。
 */
import { tokens, currentRnTheme } from '../../theme/active-tokens'
import { StyleSheet, type ImageStyle } from 'react-native'
import { PackageOpen, type LucideIcon } from 'lucide-react-native'
import { EmptyState } from '@ihui/rn-app'
import { useI18n } from '../../i18n'

import { AppImage } from '@ihui/ui-native'
export interface EmptyProps {
  text?: string
  /**
   * emoji 字符、图片 URL(http/https 开头)、lucide 图标组件,或**已渲染好的图标节点**。
   * 最后一档是给极简档(bare + 图标)用的:调用方要保住原尺寸/色/线宽时直接给节点。
   */
  icon?: string | LucideIcon | React.ReactNode
  actionText?: string
  onAction?: () => void
  /** 紧凑档:列表格 / 面板内用(不占满屏、密度低一档)。整屏空态不要传。 */
  dense?: boolean
  /** 极简档:只一行居中灰字(不画图标圆)。收编端内「暂无数据」纯文字形态用,零观感变化。 */
  bare?: boolean
  /** 极简档三轴受控档(见共享层 EmptyStateProps:字号/色调/上下留白);不传即默认档。 */
  bareSize?: 'caption' | 'bodySm' | 'body' | 'label'
  bareTone?: 'medium' | 'secondary'
  barePadding?: 'none' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl'
}

const DEFAULT_ICON = PackageOpen
/** 极简档裸图标档的图标边长:端内这一形态的三处原本都是 32 */
const EMPTY_BARE_ICON_SIZE = 32

function isUrl(value: string): boolean {
  return value.startsWith('http://') || value.startsWith('https://')
}

export default function Empty({
  text: textProp,
  icon,
  actionText,
  onAction,
  dense = false,
  bare = false,
  bareSize,
  bareTone,
  barePadding,
}: EmptyProps): React.JSX.Element {
  const { t } = useI18n()
  const text = textProp ?? t('common.empty')

  // 极简档:默认不画图标。显式给了图标节点才走「裸图标 + 一行文字」那一支
  // (字符串形态的 emoji/URL 在极简档下不收 —— 尺寸没有统一档,给了会各屏各样)。
  if (bare) {
    let bareIcon: React.ReactNode
    if (icon !== undefined && typeof icon !== 'string') {
      if (typeof icon === 'function') {
        const IconNode = icon as LucideIcon
        bareIcon = <IconNode size={EMPTY_BARE_ICON_SIZE} color={tokens.text.secondary} />
      } else {
        bareIcon = icon as React.ReactNode
      }
    }
    return (
      <EmptyState
        colorScheme={currentRnTheme()}
        title={text}
        icon={bareIcon}
        bare
        bareSize={bareSize}
        bareTone={bareTone}
        barePadding={barePadding}
      />
    )
  }

  const resolvedIcon = icon ?? DEFAULT_ICON
  let glyph: string | undefined
  let iconNode: React.ReactNode
  if (typeof resolvedIcon === 'string') {
    if (isUrl(resolvedIcon)) {
      iconNode = <AppImage source={{ uri: resolvedIcon }} style={styles.image} resizeMode="contain" />
    } else {
      glyph = resolvedIcon
    }
  } else {
    const IconNode = resolvedIcon as LucideIcon
    iconNode = <IconNode size={40} color={tokens.text.secondary} />
  }

  return (
    <EmptyState
      colorScheme={currentRnTheme()}
      icon={iconNode}
      glyph={glyph}
      title={text}
      actionLabel={actionText}
      onAction={actionText && onAction ? onAction : undefined}
      dense={dense}
    />
  )
}

const styles = StyleSheet.create({
  image: {
    width: 88,
    height: 88,
  } satisfies ImageStyle,
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
