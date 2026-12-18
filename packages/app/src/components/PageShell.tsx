// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { type ReactNode } from 'react'
import { Text } from 'react-native'
import { BackChevron } from './BackChevron'
import { PageFrame, type PageFrameProps } from './PageFrame'
import { PageHeader, HeaderSurface } from './PageHeader'
import { useAppColorScheme } from '../theme/color-scheme'
import { getTokens } from '../theme/tokens'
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
  /** 标准页头副标题;只在没有传 header 时生效。 */
  subtitle?: ReactNode
  /** 标准页头返回键;只在没有传 header 时生效。 */
  onBack?: () => void
  /** 返回键无障碍文案;标准页头使用。 */
  backLabel?: string
  /** 页面明暗;不传时跟随系统,标准页头和返回键共用同一档。 */
  colorScheme?: AppThemeMode
  /** 标准页头右侧动作;只在没有传 header 时生效。 */
  actions?: ReactNode
  /** 显式隐藏页头,等价于 header={null}。 */
  hideHeader?: boolean
}

function hasStandardHeader({
  title,
  subtitle,
  onBack,
  actions,
}: Pick<PageShellProps, 'title' | 'subtitle' | 'onBack' | 'actions'>): boolean {
  return (
    title !== undefined || subtitle !== undefined || onBack !== undefined || actions !== undefined
  )
}

function PageShellRoot({
  header,
  title,
  subtitle,
  onBack,
  backLabel,
  colorScheme,
  actions,
  hideHeader,
  children,
  ...screenProps
}: PageShellProps) {
  const systemScheme = useAppColorScheme()
  const scheme: AppThemeMode = colorScheme ?? (systemScheme === 'dark' ? 'dark' : 'light')
  const standardHeader = hasStandardHeader({ title, subtitle, onBack, actions })
  const effectiveHeader = hideHeader ? null : header !== undefined ? (
    header
  ) : standardHeader ? (
    <PageHeader colorScheme={scheme}>
      {onBack ? <BackChevron onPress={onBack} label={backLabel} colorScheme={scheme} /> : null}
      {title !== undefined ? <Text>{title}</Text> : null}
      {subtitle !== undefined ? <Text>{subtitle}</Text> : null}
      {actions}
    </PageHeader>
  ) : null

  return (
    <PageFrame
      {...screenProps}
      header={effectiveHeader}
      // 默认按当前色档铺页面底色(挡住滚动穿出的正文);调用方显式传值(含 'transparent')时不覆盖。
      headerLayerBackground={screenProps.headerLayerBackground ?? getTokens(scheme).surface.bg}
    >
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
