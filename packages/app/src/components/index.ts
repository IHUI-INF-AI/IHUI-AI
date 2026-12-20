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

export { Section } from './Section'
export type { SectionProps } from './Section'

export { BrandHero } from './BrandHero'
export type { BrandHeroMetric, BrandHeroProps } from './BrandHero'

export { BackChevron } from './BackChevron'
export type { BackChevronProps } from './BackChevron'

export { PageFrame } from './PageFrame'
export type { PageFrameProps } from './PageFrame'

export { PageShell } from './PageShell'
export type { PageShellProps } from './PageShell'

export {
  HEADER_HEIGHT_PX,
  HEADER_INSET_PX,
  PageHeader,
  PageHeaderTitle,
  HeaderSurface,
} from './PageHeader'
export type { PageHeaderProps, PageHeaderTitleProps, HeaderSurfaceProps } from './PageHeader'
export { HeaderIconButton } from './HeaderIconButton'
export type { HeaderIconButtonProps } from './HeaderIconButton'

/** 现成的边缘渐变遮罩:与左侧侧边栏 ChatScrollFades / BottomFadeMask edge 同一份停点(bottom-fade-spec) */
export { EdgeFadeMask } from './EdgeFadeMask'
export type { EdgeFadeMaskProps } from './EdgeFadeMask'

/** 顶栏(PageFrame / NavChrome)与底栏(TabBar)四周遮罩:实底托住栏体 + EdgeFadeMask 24px 边缘渐隐 */
export { BarHaloMask } from './BarHaloMask'
export type { BarHaloMaskProps } from './BarHaloMask'

/**
 * 底栏透明区真背景模糊取样件(2026-12-19 李总「底部透内容要有模糊啊」)。
 * 自绘页把正文包进 `BarHaloBlurTarget`,再把同一个 ref 交给 `TabBar`(底栏透明区
 * 透出的内容被糊开);平台差异藏在 `.android.tsx` 变体,Web/小程序不引 expo-blur。
 */
export { BarHaloBlurTarget, BarHaloBlurLayer } from './bar-halo-blur'
export type {
  BarHaloBlurLayerProps,
  BarHaloBlurTargetProps,
  BarHaloBlurTargetRef,
} from './bar-halo-blur'

export { ScrollJumpButton } from './ScrollJumpButton'
export type { ScrollJumpButtonProps } from './ScrollJumpButton'

// Selecter 一条已于 2026-10-15 随本件删除一并摘除:全仓零具名消费者,小程序端渲染腿在
// apps/miniapp-taro/src/components/adapters/Selecter.taro.tsx(与 RN 端 mobile-rn 自己的
// ModelSelecterDialog 是两份现役实现),本包那份是从 miniapp-taro 提取后的死载体。

export { SearchInput } from './SearchInput'
export type { SearchInputProps } from './SearchInput'

export { TextField } from './TextField'
export { LabeledField } from './LabeledField'
export type { LabeledFieldProps } from './LabeledField'
export type { TextFieldProps } from './TextField'

export { PasswordField } from './PasswordField'
export type { PasswordFieldProps } from './PasswordField'

export { CategoryMenu } from './category/CategoryMenu'
export type { CategoryMenuProps } from './category/CategoryMenu'
export { SegmentedTabs, computeTabDensity } from './common/SegmentedTabs'
export type { SegmentedTabItem, SegmentedTabsProps } from './common/SegmentedTabs'
export type { CategoryItem, ColorSchemeName } from './category/types'
// 2026-12-10 补:此前这里**只导出了类型**,四个组件本体(EmptyState/ErrorState/
// ScreenSkeleton/PressableCard)与 AiAskScope 都没进静态可达入口 —— RN 端按正常写法
// `import { EmptyState } from '@ihui/rn-app'` 取不到,只能深路径引用,于是 60+ 屏各自
// 手写空态/骨架/裸 ActivityIndicator(实测 22 文件手写"暂无"、61 文件 168 处裸
// ActivityIndicator、85 文件 341 处 activeOpacity)。这不是"大家不爱用共享件",
// 是共享件根本导不出来。本条只补值导出,不动任何一面已导出的类型。
export { AiAskScope, EmptyState, ErrorState, PressableCard, ScreenSkeleton } from './ScreenStates'
export type {
  AiAskScopeValue,
  ScreenSkeletonProps,
  EmptyStateProps,
  ErrorStateProps,
  PressableCardProps,
} from './ScreenStates'
export { ErrorToast } from './ErrorToast'
export { FieldError } from './FieldError'
export type { FieldErrorProps } from './FieldError'

// Toolbar / PayButton / TabBar 三份 DOM 形态副本已于 2026-12-13 连出口摘除(持有者裁决):
// 全仓零具名消费者;端内各有现役实现(RN TabBar 10 屏、RN PayButton 1 屏、小程序原生 tabBar + PayPopup);
// PayButton 还直接 import web 版 lucide-react,已实测致 Metro 打包报错。详见 CONTEXT.md §4-5。
// navbar 族是零消费者 DOM 副本,拓扑锁见 packages/shared/src/ui/__tests__/navbar-wiring.test.ts,仍在原处。
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
