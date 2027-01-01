// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export { cn } from './lib/utils'
// Esc 层栈(2026-09-26 立,Esc 无层栈协议):浮层统一注册,一次 Esc 只关最上层。
// Dialog/Sheet/Drawer/Select 家族已内建注册;web/extension 等端的自绘 portal 层
// 从各自 re-export(如 apps/web 的 @/lib/overlay-stack)取同一实现接入。
export {
  pushOverlay,
  popOverlay,
  isTopOverlay,
  getOverlayStack,
  __resetOverlayStack,
} from './lib/overlay-stack'
export { useEscStackId, mergeEscStackRef, guardEscKeyDown } from './lib/use-esc-stack'
// 工作区浮层宿主作用域(2026-12-28):页面内 Dialog/Sheet/Drawer/SearchInput 默认挂进
// [data-workspace-card](封闭画框),不再 portal 到 body 按整窗定位/盖住 AI 面板与标签栏。
export {
  WorkspacePortalScope,
  WorkspacePopperBoundaryScope,
  useWorkspacePortalContainer,
  useWorkspacePopperBoundary,
} from './lib/workspace-portal'
// lucide-react 图标由 ./icons 显式转出:web 各端仍从 @ihui/ui-react 统一取图标。
// 不能用 `export * from 'lucide-react'`:lucide 也有 Table 图标,与下方 Table 组件同名,
// Next 的 barrel 优化器会把 <Table> 解析成图标,渲染成非法 HTML 并触发 React #418。
export { Button, buttonVariants } from './components/button'
// 快捷动作按钮全站唯一实现(2026-12-27 定调):样式对齐「帮我批改这份作业」。
export { QuickActionButton } from './components/quick-action-button'
export type { QuickActionButtonProps } from './components/quick-action-button'
export { ShareButton, ShareGlyph } from './components/share-button'
export type { ShareButtonProps, ShareGlyphProps } from './components/share-button'
export { Input, InputShell, InputShellProvider } from './components/input'
// Textarea 与 Input 同源几何(input-spec),多行字段唯一基座出口(2026-12-15 补)。
// 2026-12-18 起处于 InputShell/InputShellProvider 内时自动去描边,双圈在结构上不可能出现。
export { Textarea } from './components/textarea'
// NativeSelect 是原生 <select> 的同源薄壳(保留原生 onChange/option 协议);
// 复合数据驱动选择用 form/Select,自定义弹层用 Radix Select 家族。
export { NativeSelect } from './components/native-select'
// PasswordInput 全项目密码/密钥输入框的唯一实现(2026-11-30 统一)
// 自带唯一一枚可切换眼睛 + 键盘可达 + 切换 type 后保持光标;文案由调用方注入 i18n。
export { PasswordInput } from './components/password-input'
export type { PasswordInputProps } from './components/password-input'
// SearchInput Web/扩展唯一搜索框(2026-12-20 回收 Web 原生实现):
// Web 端实现与样式在 ./components/search-input.tsx(纯 DOM + Radix + Tailwind,
// 严禁再经 @ihui/rn-app / react-native-web 转出 RN SearchInput);RN 端继续用
// packages/app/src/components/SearchInput.tsx。两端共享同一份交互与视觉契约。
export { SearchInput } from './components/search-input'
export type { SearchInputProps } from './components/search-input'
export { ContextInjectionList } from './components/context-injection-list'
export type {
  ContextInjectionItem,
  ContextInjectionListProps,
} from './components/context-injection-list'
export { Label } from './components/label'
export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  SettingsSectionCard,
} from './components/card'
export type { SettingsSectionCardProps } from './components/card'
export { Section, SectionHeader } from './components/section'
export type { SectionProps, SectionHeaderProps } from './components/section'
export { StatCard, StatGrid } from './components/stat-card'
export type { StatCardProps, StatGridProps } from './components/stat-card'
export {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from './components/dialog'
export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectScrollUpButton,
  SelectScrollDownButton,
} from './components/select'
export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
} from './components/table'
export { Tabs, TabsList, TabsTrigger, TabsContent } from './components/tabs'
export {
  PageTabBar,
  PAGE_TAB_BAR_CLASS,
  PAGE_TAB_ITEM_LAYOUT_CLASS,
  PAGE_TAB_ITEM_ACTIVE_CLASS,
  PAGE_TAB_ITEM_IDLE_CLASS,
  pageTabItemClass,
  pageTabItemButtonClass,
} from './components/page-tab-bar'
export type { PageTabBarProps } from './components/page-tab-bar'
export { Checkbox } from './components/checkbox'
export { Switch } from './components/switch'
export {
  AutoTooltipLayer,
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
  TOOLTIP_SURFACE_CLASS,
} from './components/tooltip'
export type { TooltipWithContentProps } from './components/tooltip'
export { TreeSelect } from './components/tree-select'
export type { TreeNode, TreeSelectLabels } from './components/tree-select'
export { ThemeLogo } from './components/theme-logo'
export { Sidebar, SidebarItem, SidebarGroup } from './components/sidebar'
export { VipBadge } from './components/vip-badge'
// 未读数字角标全站唯一组件(2026-12-22):头像右上角 / 站内消息菜单 trailing 共用,
// 文案与封顶走 @ihui/shared/ui/unread-badge-spec,任务栏 overlay 同数字同封顶。
export { UnreadCountBadge } from './components/unread-badge'
export type { UnreadCountBadgeProps } from './components/unread-badge'
// 数字/短状态计数徽章全站唯一组件(2026-12-29):CategoryBar 与各业务面计数胶囊共用。
export { CountBadge } from './components/count-badge'
export type { CountBadgeProps, CountBadgeTone } from './components/count-badge'
// 紧凑状态胶囊全站唯一组件(2026-12-29):业务状态标签统一走 StatusPill。
export { StatusPill } from './components/status-pill'
export type { StatusPillProps, StatusPillTone } from './components/status-pill'
export { Upload } from './components/Upload'
// `UploadLabels` 是**对外契约**的一部分:`apps/web/src/hooks/use-upload-labels.ts` 按
// `import type { UploadLabels } from '@ihui/ui-react'` 取它来钉住"标签必须由调用方注入"
// 这条本地化纪律。漏导出 ⇒ 消费方 TS2305(且 `UploadProps.labels` 是 Partial<它>,
// 类型在包内被用、在包外不可名,正是"写了没人能接"的那一类断链)。
export type { UploadProps, UploadLabels } from './components/Upload'
export { Badge, badgeVariants } from './components/badge'
export { SelectableChip } from './components/selectable-chip'
// SelectableCard 整块可点的卡片选择器(2026-12-13 立):与 Button(单行动作)、
// SelectableChip(单行小片)三者不可互换,理由见组件头注。
export { SelectableCard, selectableCardVariants } from './components/selectable-card'
export type { SelectableCardProps } from './components/selectable-card'
export type { BadgeProps } from './components/badge'
export { Collapsible, CollapsibleTrigger, CollapsibleContent } from './components/collapsible'
export type {
  CollapsibleProps,
  CollapsibleTriggerProps,
  CollapsibleContentProps,
} from './components/collapsible'
export { CodeBlock } from './components/code-block'
export type { CodeBlockProps } from './components/code-block'
export { LogViewer } from './components/log-viewer'
export type { LogViewerProps } from './components/log-viewer'
export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
} from './components/sheet'
export {
  Drawer,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
} from './components/drawer'
export { DataTable } from './components/data-table'
export type { DataTableColumn, DataTableLabels, DataTableProps } from './components/data-table'
// 工作展示区组件(2026-07-22 立,AI 对话内嵌浏览器)
export { ResizableHandle } from './components/resizable'
export type { ResizableHandleProps } from './components/resizable'
export { WebViewFrame } from './components/webview-frame'
// 沙箱档常量随入口导出(2026-11-20):web 侧插件视图运行时、模型产物预览需要引用同一份,
// 否则各处只能手写字面量,一旦有人改一处就出现两套档(档的单一真相源必须可达)。
export { MODEL_CONTENT_SANDBOX, STRICT_SANDBOX } from './components/webview-frame'
export type { WebViewFrameProps, WebViewMode, WebViewStatus } from './components/webview-frame'
export type { WebViewFrameLabels } from './components/webview-frame'
export { WorkPanel } from './components/work-panel'
export type { WorkPanelProps, WorkPanelTabItem, WorkPanelLabels } from './components/work-panel'
// AuthShell 统一登录弹窗外壳(2026-07-26 抽取到共享包,web + extension 共用)
export { AuthShell, AuthShellCompact } from './components/auth-shell'
export type { AuthShellProps } from './components/auth-shell'
// CloseButton 全项目统一关闭按钮(2026-09-16 立,样式 token 来自 @ihui/design-tokens close-button.ts)
// Alert 全端统一提示条(2026-12-27 收敛)：唯一实现 = ./components/alert.tsx，禁止页面再手写警示条布局。
export { Alert } from './components/alert'
export type { AlertProps, AlertVariant } from './components/alert'
export { CloseButton } from './components/close-button'
export type { CloseButtonProps } from './components/close-button'
// IconButton 全项目统一图标按钮(2026-09-17 立,样式 token 来自 @ihui/design-tokens icon-button.ts)
// 尺寸两档 sm(28×28)/ md(32×32,默认),标题栏/工具栏/面板控制图标按钮一律用本组件,
// 禁止业务代码手写 h-7 w-7 / h-8 w-8 等散装尺寸。
export { IconButton } from './components/icon-button'
export type { IconButtonProps } from './components/icon-button'
// TapTarget:无外观可点层(2026-12-11 立),与 RN/共享屏的 Tappable 对位。
// 只承接聚焦环/禁用/type 统一行为,不注入尺寸颜色圆角 —— 整行可点项、拖拽柄、卡片本体这一档用它,
// 不要再写裸 <button> 手抄 focus 类(apps/web 曾为此手抄 280 行 / 209 文件)。
export { TapTarget } from './components/tap-target'
export type { TapTargetProps } from './components/tap-target'
// LoginForm 共享登录表单(2026-07-26 抽取到共享包,4 tab + 8 第三方登录 + 协议复选框 + 协议弹窗)
export {
  LoginForm,
  PasswordLoginForm,
  EmailCodeLoginForm,
  PhoneCodeLoginForm,
  QrTab,
  ThirdPartyLoginButtons,
  AgreementCheckbox,
  AgreementNoticeDialog,
  PasskeyLoginButton,
  AccountHistoryInput,
  ALL_THIRD_PARTY_PLATFORMS,
  isValidEmail,
  isValidPhone,
  planLoginRegion,
  resolveLoginRegion,
  isOverseasLocale,
  isProviderPlatformAvailable,
  sortByPlatformPriority,
} from './components/login-form'
export type {
  LoginFormProps,
  LoginApiClient,
  LoginResult,
  LoginTab,
  ThirdPartyPlatform,
  ThirdPartyProvider,
  ThirdPartyConfig,
  QrPlatformConfig,
  PasskeyAuthOptionsData,
  LoginRegion,
  MaybeLoginRegion,
  LoginRegionPlan,
  LoginRegionPlanInput,
  PasswordLoginFormProps,
  EmailCodeLoginFormProps,
  PhoneCodeLoginFormProps,
  QrTabProps,
  ThirdPartyLoginButtonsProps,
  AgreementCheckboxProps,
  AgreementNoticeDialogProps,
  PasskeyLoginButtonProps,
  AccountHistoryInputProps,
} from './components/login-form'
// 记住账号 / 账号历史 / 自动登录 凭据管理(2026-07-30 抽到共享包;2026-09-29 票 #27
// web 端收口:不再持久化口令,记录形态唯一真相在 @ihui/shared/auth/remembered-account;
// 2026-11-26「记住密码」改为 AES-GCM 保险箱,密码读取为异步)
export {
  saveRememberedCredentials,
  saveRememberedCredentialsWithPassword,
  loadRememberedCredentials,
  loadRememberedCredentialsWithPassword,
  hasRememberedPasswordForAccount,
  getRememberedPasswordForAccount,
  clearRememberedPassword,
  hasAnyRememberedPassword,
  purgeRememberedPasswordVault,
  clearRememberedCredentials,
  saveAutoLogin,
  loadAutoLogin,
  loadAutoLoginPreference,
  clearAutoLogin,
  saveLoginHistory,
  loadLoginHistory,
  clearLoginHistory,
  removeFromLoginHistory,
} from './lib/remember-credentials'
export type { RememberedCredentials } from './lib/remember-credentials'
// PageShell Web 系三端共用页面级布局外壳(2026-08-01 抽取到共享包,P3-2.3,
// web + extension + desktop 共用 header/sidebar/main/footer app shell 结构)
export { PageShell } from './page-shell'
export type { PageShellProps } from './page-shell'
// CategoryBar 统一分类条(横滑单选 chip 条,RN 侧 CategoryInlineBar 的 web 同形实现,
// 各端筛选条一律走本组件,禁止端内再手搓 chip)
export { CategoryBar } from './components/category-bar'
export type { CategoryBarItem, CategoryBarProps } from './components/category-bar'

export { Avatar } from './components/avatar'
export type { AvatarProps } from './components/avatar'
export { ProgressBar } from './components/progress-bar'
export type {
  ProgressBarProps,
  ProgressBarRounded,
  ProgressBarSize,
  ProgressBarVariant,
} from './components/progress-bar'
export { Loading } from './components/loading'
export type { LoadingProps, LoadingSize, LoadingVariant } from './components/loading'
export { Skeleton } from './components/skeleton'
export type { SkeletonProps, SkeletonVariant } from './components/skeleton'
export { QrImage } from './components/qr-image'
export type { QrImageProps, QrImageSize } from './components/qr-image'
export { DocumentImage } from './components/document-image'
export type { DocumentImageProps } from './components/document-image'

// EngineModeToggle agent 执行引擎切换(阶段3,2026-11-15):本地/云端/自动三态,
// 纯展示组件,模式值与回调由调用方注入(不依赖 zustand store,跨端复用)。
export { EngineModeToggle } from './components/engine-mode-toggle'
export type { EngineModeToggleProps } from './components/engine-mode-toggle'

// AuthShell + LoginForm 共享样式(单一来源,web + extension globals.css 都 @import 这份)
// BUG-33①:这两条是有副作用(注入样式)的顶层 import。契约由 package.json 补齐:
//   · sideEffects:["**/*.css"] —— 消费方开 sideEffects:false 时样式不被摇掉;
//   · exports["./styles/*"] —— 允许显式 import '@ihui/ui-react/styles/auth-shell.css',
//     RSC / 不想要 barrel 副作用的上下文改走子路径,不必 import 带 CSS 的 barrel。
// 保留顶层 import 是为了不破坏依赖「index.ts 自动加载」的 extension globals.css;
// 彻底解耦(barrel 完全无 CSS)需同步改 apps/extension(本次范围外,只读)。
import './styles/auth-shell.css'
import './styles/login-form.css'

// 放在全部显式导出之后:icons 只包含实际用到的图标,且已排除与组件重名的 Table。
export * from './icons'
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
