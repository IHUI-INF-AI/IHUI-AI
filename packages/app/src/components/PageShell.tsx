// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cloneElement, isValidElement, type ReactNode } from 'react'
import { Text, type TextProps } from 'react-native'
import type { AppIcon } from '@ihui/types'
import { BackChevron } from './BackChevron'
import { PageFrame, type PageFrameProps } from './PageFrame'
import { PageHeader, HeaderSurface, PageHeaderTitle } from './PageHeader'
import { useAppColorScheme } from '../theme/color-scheme'
import type { AppThemeMode } from '../theme/tokens'

/**
 * PageShell —— 全端页面唯一入口(2026-12-06,页头统一最后一刀)。
 *
 * 页面不再直接 import PageFrame / PageHeader:
 *  - `header` 传节点时完全兼容旧写法(页面自定义头、局部 Header 包装、条件头);
 *  - 只传 `title` / `subtitle` / `onBack` / `actions` 时由本组件生成标准页头;
 *  - `header={null}` 或 `hideHeader` 时不画页头,正文不预留 56(沉浸页/宿主 NavBar);
 *  - 没有页头配置时也不画头,登录、嵌入流程等无头页不会被凭空顶出一条空白。
 *
 * 玻璃材质、标题字号、返回键位置、浮边仍只由 PageHeader / HeaderSurface 决定;
 * 页面只提供内容与动作,不再各写一套 styles.header。
 */
export interface PageShellProps extends Omit<PageFrameProps, 'header'> {
  /** 自定义页头节点;不传时按 title/subtitle/onBack/actions 生成标准页头。 */
  header?: ReactNode | null
  /** 标准页头标题;只在没有传 header 时生效。 */
  title?: ReactNode
  /** 标准页头标题前的装饰图标(如二维码/文档图标);只在没有传 header 时生效。 */
  titleIcon?: AppIcon
  /** 标准页头标题前的前导元素(如头像);只在没有传 header 时生效。 */
  titleLeading?: ReactNode
  /** 标准页头标题行数上限;只在没有传 header 时生效。 */
  titleNumberOfLines?: number
  /** 标准页头副标题;可传单个节点或节点数组(多行副标题);只在没有传 header 时生效。 */
  subtitle?: ReactNode
  /** 标准页头副标题默认行数上限;只在没有传 header 时生效。 */
  subtitleNumberOfLines?: number
  /** 标准页头标题除样式/行数外的无障碍等文本属性;只在没有传 header 时生效。 */
  titleProps?: Omit<TextProps, 'children' | 'style' | 'numberOfLines'>
  /** 标准页头返回键;只在没有传 header 时生效。 */
  onBack?: () => void
  /** 标准页头最左侧前导动作(替代返回键时使用);只在没有传 header 时生效。 */
  leading?: ReactNode
  /** 返回键无障碍文案;标准页头使用。 */
  backLabel?: string
  /** 页面明暗;不传时跟随系统,标准页头和返回键共用同一档。 */
  colorScheme?: AppThemeMode
  /** 标准页头右侧动作;只在没有传 header 时生效。 */
  actions?: ReactNode
  /** 标准页头第二行插槽(页签条等);只在没有传 header 时生效。 */
  headerFooter?: ReactNode
  /** 显式隐藏页头,等价于 header={null}。 */
  hideHeader?: boolean
}

function normalizeHeaderSlot(node: ReactNode, suffix: string): ReactNode {
  if (Array.isArray(node)) {
    return node.map((item, index) =>
      isValidElement(item)
        ? cloneElement(item, { key: item.key ?? `page-shell-${suffix}-${index}` })
        : item,
    )
  }
  return node
}

function subtitleChildren(node: ReactNode, numberOfLines?: number): ReactNode {
  const list = Array.isArray(node) ? node : [node]
  return list
    .filter((item) => item !== undefined && item !== null && item !== false && item !== true)
    .map((item, index) =>
      typeof item === 'string' || typeof item === 'number' ? (
        <Text key={`page-shell-subtitle-${index}`} numberOfLines={numberOfLines}>
          {item}
        </Text>
      ) : isValidElement(item) ? (
        cloneElement(item, { key: item.key ?? `page-shell-subtitle-${index}` })
      ) : (
        item
      ),
    )
}

function hasStandardHeader({
  title,
  subtitle,
  onBack,
  actions,
  leading,
}: Pick<PageShellProps, 'title' | 'subtitle' | 'onBack' | 'actions' | 'leading'>): boolean {
  return (
    title !== undefined ||
    subtitle !== undefined ||
    onBack !== undefined ||
    actions !== undefined ||
    leading !== undefined
  )
}

function PageShellRoot({
  header,
  title,
  titleIcon,
  titleLeading,
  titleNumberOfLines,
  titleProps,
  subtitle,
  subtitleNumberOfLines,
  onBack,
  leading,
  backLabel,
  colorScheme,
  actions,
  headerFooter,
  hideHeader,
  children,
  ...screenProps
}: PageShellProps) {
  const systemScheme = useAppColorScheme()
  const scheme: AppThemeMode = colorScheme ?? (systemScheme === 'dark' ? 'dark' : 'light')
  const standardHeader = hasStandardHeader({ title, subtitle, onBack, actions, leading })
  const effectiveHeader = hideHeader ? null : header !== undefined ? (
    header
  ) : standardHeader ? (
    <PageHeader colorScheme={scheme} footer={headerFooter}>
      {onBack ? <BackChevron onPress={onBack} label={backLabel} colorScheme={scheme} /> : null}
      {normalizeHeaderSlot(leading, 'leading')}
      {title !== undefined && (titleIcon || titleLeading) ? (
        <PageHeaderTitle icon={titleIcon} leading={titleLeading} colorScheme={scheme}>
          {title}
        </PageHeaderTitle>
      ) : title !== undefined ? (
        <Text {...titleProps} numberOfLines={titleNumberOfLines}>
          {title}
        </Text>
      ) : null}
      {subtitle !== undefined ? subtitleChildren(subtitle, subtitleNumberOfLines) : null}
      {normalizeHeaderSlot(actions, 'action')}
    </PageHeader>
  ) : null

  return (
    <PageFrame {...screenProps} header={effectiveHeader}>
      {children}
    </PageFrame>
  )
}

/**
 * 静态子组件让页面只保留一个 import:
 * `PageShell.Header` 等价旧 PageHeader,`PageShell.Surface` 等价旧 HeaderSurface。
 * 旧页面迁移期用它们承载自定义头,页面入口仍只有一个。
 */
export const PageShell = Object.assign(PageShellRoot, {
  Header: PageHeader,
  Surface: HeaderSurface,
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
