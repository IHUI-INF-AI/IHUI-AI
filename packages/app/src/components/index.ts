// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export { MoreLink } from './MoreLink'
export type { MoreLinkProps } from './MoreLink'
/**
 * 系统字号缩放的**唯一**取数口(`PixelRatio.getFontScale()` 夹到 [1, 1.4])。
 * 端内凡给文字写死 `lineHeight` 又想让"设置里调大字号"真的生效,必须走它 ——
 * 直接在端内 `PixelRatio.getFontScale()` 或写死倍率就是第二份上限值(上限 1.4 的来由见 MoreLink 头注)。
 */
export { useFontMultiplier } from './MoreLink'

export { SectionHeader } from './SectionHeader'
export type { SectionHeaderProps } from './SectionHeader'

export { BackChevron } from './BackChevron'
export type { BackChevronProps } from './BackChevron'

export { GlassScreen, GlassScreenBackdropProvider } from './GlassScreen'
export type { GlassScreenProps, GlassScreenBackdropRenderer } from './GlassScreen'

export { GlassPage } from './GlassPage'
export type { GlassPageProps } from './GlassPage'

export {
  GLASS_HEADER_HEIGHT_PX,
  GLASS_HEADER_INSET_PX,
  GlassHeader,
  GlassHeaderProvider,
  GlassHeaderSurface,
} from './GlassHeader'
export type {
  GlassHeaderProps,
  GlassHeaderProviderProps,
  GlassHeaderBackdropProps,
  GlassHeaderBackdropRenderer,
  GlassHeaderSurfaceProps,
} from './GlassHeader'

export { ScrollJumpButton } from './ScrollJumpButton'
export type { ScrollJumpButtonProps } from './ScrollJumpButton'

// Selecter 一条已于 2026-10-15 随本件删除一并摘除:全仓零具名消费者,小程序端渲染腿在
// apps/miniapp-taro/src/components/adapters/Selecter.taro.tsx(与 RN 端 mobile-rn 自己的
// ModelSelecterDialog 是两份现役实现),本包那份是从 miniapp-taro 提取后的死载体。

export { Toolbar } from './Toolbar'
export type { ToolbarProps, ToolbarItem } from './Toolbar'

export { UserInfoCard } from './UserInfoCard'
export type { UserInfoCardProps } from './UserInfoCard'

export { SearchInput } from './SearchInput'
export type { SearchInputProps } from './SearchInput'

export { TextField } from './TextField'
export type { TextFieldProps } from './TextField'

export { PasswordField } from './PasswordField'
export type { PasswordFieldProps } from './PasswordField'

export { CategoryMenu } from './category/CategoryMenu'
export type { CategoryMenuProps } from './category/CategoryMenu'
export { CategoryInlineBar } from './category/CategoryInlineBar'
export type { CategoryInlineBarProps } from './category/CategoryInlineBar'
export { CategoryDropdown } from './category/CategoryDropdown'
export type { CategoryDropdownProps } from './category/CategoryDropdown'
export type { CategoryItem, ColorSchemeName } from './category/types'
export type {
  ScreenSkeletonProps,
  EmptyStateProps,
  ErrorStateProps,
  PressableCardProps,
} from './ScreenStates'

// 跨端共享同构组件:随 TabBar 液态玻璃接入(068af74ddf),尚未挂到静态可达入口。
// 导出使 web/desktop/mobile-rn 等宿主可经 @ihui/app 直接 import(实际挂载由各端接线流程负责)。
// navbar 族是零消费者 DOM 副本,不在此列(拓扑锁见 packages/shared/src/ui/__tests__/navbar-wiring.test.ts)。
export { PayButton } from './PayButton'
export type { PayButtonProps, PayButtonType } from './PayButton'
export { TabBar } from './TabBar'
export type { TabBarProps, TabBarKey, TabBarItemConfig } from './TabBar'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
