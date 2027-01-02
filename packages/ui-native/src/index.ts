// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// `className` 的增强来自 `nativewind/types`(本包 `src/nativewind-env.d.ts` 引的就是它),
// 而那份 env 是个**没人 import 的旁挂 .d.ts**:包内 `tsc --noEmit`(include 覆盖 src/**)
// 能扫到它,但作为依赖被别的包消费时(如 apps/web 经 @ihui/app 拉进本包的 .tsx)它不进
// 程序 ⇒ className 全灭(CI `Build web (production)` 51 条 TS2322/TS2769/TS2339 即此型)。
// 入口直接引类型包 = 同一份增强、且与 env 文件是否进程序无关。
// 2026-11-01 部署实测:`/// <reference types="nativewind/types" />` 在 Next build 消费面
// **不生效**(clean 检出到 88d43f8c1d 仍报 vip-badge.tsx TS2769);side-effect import 才会
// 随 index.ts 的 import 链进入消费方类型图(本地 apps/web `tsc --noEmit` 0 错误)。
// 本包自述由本包负责:删掉本行 = 让每个消费方自己记得挂增强,必然再漂移。
// ⚠️ 但这一行**不能是 import**:盘上 `node_modules/nativewind/` 里该子路径只有
// `types.d.ts`(无 `types.js`、无 `types/` 目录、包内也没有 exports 映射)⇒ TypeScript
// 按 .d.ts 解析得到,而 webpack/Metro 按 JS 产物解析必然落空。上一版写成 side-effect
// import 后类型检查过了、`next build` 改报 module-not-found(导入链正是本入口 +
// apps/web 的 react-native-web 试点页),等于把类型问题换成了打包问题;
// `import type {}` 也不行(TS2306:那份 types.d.ts 不是模块)。
// 三斜杠 reference 是**注释指令**:类型图照样加载增强,打包器根本看不见它。
// 消费方若要自己的确定性,照 apps/web/nativewind-env.d.ts 在各自类型程序里挂一份。
/// <reference types="nativewind/types" />
// ⚠️ 为什么这一行必须是**注释指令**而不是 import(2026-11-01 两版都实测过):
// `nativewind/types` 在盘上只有 `.d.ts`(无 types.js、无 types/ 目录、包内也没有 exports 映射),
// 写成 `import 'nativewind/types'` 时类型面解得到、webpack/Metro 按 JS 产物解析**必然落空**
// ⇒ next build 报 module-not-found;写成 `import type {}` 则 TS2306(那份不是模块)。
// 本包 className 曾经全灭的真因也不在写法,而在**依赖装配**:本包 peer 原写 `react-native ^0.74.0`,
// 与宿主 apps/mobile-rn 的 0.86.2 不相交 ⇒ 干净安装会另装一份 0.74.7,而 NativeWind 的模块增强
// 按声明文件所在位置解析,只喂到仓根那一份 ⇒ 本包真实路径下的组件永远看不见 className
// (部署实测:同一失败面只剩 packages/ui-native/src/vip-badge.tsx 一处)。
// 现 peer 已与 packages/app 同形(四段范围)+ devDep 钉 `^0.86.0`,全仓单份 react-native。

// 按压反馈唯一口:pressed 态**必须**由组件内部持有 —— cssInterop 会把注册表组件(含 Pressable)的
// 函数形态 style 换成 `{}`(守门 131 真机定案),所以 `style={fn}` 这一路连原样式一起丢。
// 旧出口 pressFeedback 已整仓撤除并删除:它返回函数,属那一型;不要加回来。
export { Tappable } from './tappable'
export { InlineLinkText, type InlineLinkTextProps } from './inline-link-text'
export { Button, buttonVariants, BUTTON_DISABLED_OPACITY, type ButtonProps } from './button'
export {
  CloseButton,
  type CloseButtonProps,
  type CloseButtonSize,
  type CloseButtonTone,
} from './close-button'
export {
  buttonAppearance,
  buttonForeground,
  type ButtonAppearanceTokens,
  type ButtonSize,
  type ButtonVariant,
} from './button-appearance'
export {
  CARD_PADDING,
  FLOATING_BAR_THICKNESS,
  cardSurface,
  cardSurfaceRaised,
  floatingBarFace,
  floatingBarOutline,
  floatingBarShell,
  floatingBarThicknessBase,
  type CardSurfaceTokens,
  type FloatingBarThicknessTokens,
} from './card-appearance'
export { Input, type InputProps } from './input'
export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  type CardProps,
  type CardTitleProps,
  type CardDescriptionProps,
} from './card'
export { Loading, type LoadingProps } from './loading'
// 下拉刷新唯一口:颜色取主题(亮/暗各一套),调用方只留 refreshing / onRefresh
export { Refreshable, type RefreshableProps } from './refreshable'
// 远程图唯一口:加载失败换成同尺寸占位块,不再留白洞
export { AppImage, type AppImageProps } from './app-image'
export { DocumentImage, type DocumentImageProps } from './document-image'
// 键盘避让唯一口:behavior 一处决定(iOS padding / 安卓 adjustResize)
export { KeyboardAware, type KeyboardAwareProps } from './keyboard-aware'
export { VipBadge } from './vip-badge'
export {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  type DialogProps,
  type DialogHeaderProps,
  type DialogTitleProps,
} from './dialog'
export { Avatar, type AvatarProps } from './avatar'
export { Badge, badgeVariants, type BadgeProps } from './badge'
/** 紧凑状态胶囊唯一组件（与 Web StatusPill、小程序共用 status-pill-spec 几何与色调）。 */
export { StatusPill, type StatusPillProps } from './status-pill'
/** 未读数字角标唯一组件：与 Web `UnreadCountBadge` 同读 `UNREAD_BADGE_STYLE`（999+ 封顶）。 */
export { UnreadCountBadge, type UnreadCountBadgeProps } from './unread-badge'
// 只读徽标的几何唯一档(2026-12-15):三根面 `badge`/`statusBadge`/`typeBadge` 同一张脸,
// 颜色仍由调用方按语义叠加 —— 导出缺了这一行,全端 30+ 处 import 会整片 TS2305。
export {
  badgeBox,
  badgeTextStyle,
  BADGE_PADDING_X,
  BADGE_PADDING_Y,
  BADGE_RADIUS,
} from './badge-appearance'
export { Switch, type SwitchProps } from './switch'
export { Checkbox, type CheckboxProps } from './checkbox'
export { Radio, type RadioProps } from './radio'
export {
  OptionChip,
  type OptionChipProps,
  type OptionChipPalette,
  type OptionChipVariant,
  type OptionChipRole,
  type OptionChipInactiveSurface,
} from './option-chip'
export {
  QuickActionButton,
  type QuickActionButtonProps,
  type QuickActionIcon,
} from './quick-action-button'
export { ProgressBar, type ProgressBarProps } from './progress-bar'
export { AppColorSchemeContext, AppColorSchemeProvider, useAppColorScheme } from './color-scheme'
export {
  openAppSettings,
  openExternal,
  setOpenAppSettingsFailureHandler,
  setOpenExternalFailureHandler,
  type OpenAppSettingsFailureHandler,
  type OpenExternalFailureHandler,
} from './open-external'
export {
  ShareButton,
  ShareGlyph,
  type ShareButtonProps,
  type ShareGlyphProps,
} from './share-button'
export { shareContent, type ShareContent, type ShareOutcome } from './share'
export { Tooltip, type TooltipProps } from './tooltip'
export { Sheet, type SheetProps } from './sheet'
export {
  ModalOverlayHostContext,
  ModalOverlayHostSlot,
  type ModalOverlayHost,
} from './modal-overlay-slot'
export {
  AppModal,
  type AppModalProps,
  type AppModalVariant,
  type AppModalPresentationStyle,
} from './app-modal'
export { Collapsible, type CollapsibleProps } from './collapsible'

// 2026-12-12 美化细化第一批：动效与触感三件套
// - PressScale：弹簧按压升级档（Tappable 的 0.6 透明度档不动，两档并存）；
// - FadeSlideIn：列表/卡片入场（stagger 用 delay）；
// - haptics：触感单源，宿主注入 expo-haptics，共享层只发意图。
export { PressScale, type PressScaleProps } from './press-scale'
export { FadeSlideIn, type FadeSlideInProps } from './fade-slide-in'
export { useReduceMotionEnabled } from './use-reduce-motion'
export { useSendPlaneMotion } from './use-send-plane-motion'
export {
  setHapticsAdapter,
  setHapticsEnabled,
  isHapticsEnabled,
  triggerHaptic,
  type HapticKind,
} from './haptics'

// 日志唯一出口(R11):变参签名与 console 一致,按环境定档,生产只留 warn/error
export { log, setLogLevel } from './log'

// 跨端同名组件共享 props 类型(mobile-rn + miniapp-taro 14 对组件去重)
export * from './business/types'

// 弹层高度唯一真相源(2026-12-12 开门:此前 packages/app 要用只能各自 import 深路径)
export { DIALOG_HEIGHT_RATIOS, type DialogHeightRatio } from './dialog-geometry'
export { useDialogHeightStyle, useDialogMaxHeightStyle } from './use-dialog-height'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
export { ModalPanel, modalScrim, type ModalPanelProps } from './modal-panel'
export {
  SameWindowModalHost,
  closeTopSameWindowModal,
  sameWindowModalCount,
} from './modal-overlay-host'
