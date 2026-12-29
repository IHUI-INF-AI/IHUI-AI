// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * packages/types/src/app.ts 的业务域拆分产物之一 —— 本文件承载「profile」域。
 *
 * 拆分原因:原 app.ts 单文件行数已超架构契约表对受管模块的单文件上限(config/architecture-policy.yaml
 * 的 contract-file-lines / C1),按业务域拆多入口是既定出路(EX-C2-1 的理由原文即此)。
 * 公开导出面由 ./app.ts 这个 barrel 用 export * 原样递出,与拆分前逐名等值 —— 消费端不得因此改动。
 * 要加类型请加到对应域文件;不要让类型回到 app.ts(app.ts 只允许再导出)。
 */

import type { ReactNode } from 'react'
import type {
  SharedAppInfo,
  SharedIdentityTag,
  SharedLocaleOption,
  SharedMenuItem,
  SharedMenuSection,
  SharedNotificationToggles,
  SharedThemeOption,
  SharedUser,
  SharedUserStatistics,
  TFunction,
} from './app-shared.js'
import type { Gender } from './app-account.js'
import type { OnNavigate, OnToast } from './app-host-ports.js'

/** About 屏 props */
export interface AboutScreenProps {
  t: TFunction
  appInfo?: SharedAppInfo
  onBack: () => void
  /** 宿主导航端口(逻辑 target 由宿主映射;屏内不得直接调用平台导航) */
  onNavigate: OnNavigate
  /** 宿主轻提示端口(展示字段 toast 与本回调无关,不得复用) */
  onToast: OnToast
}

/** Profile 屏 props */
export interface ProfileScreenProps {
  t: TFunction
  user?: SharedUser | null
  stats?: SharedUserStatistics | null
  /** 订单数;null = 未取到(渲染 '--'),缺省 0 */
  orderCount?: number | null
  /**
   * 统计加载失败时的重试端口(可选)。
   *
   * 2026-12-18 李总定档:统计失败只走全项目唯一的顶部滑下错误弹窗(ErrorToast →
   * showHostToast),页内不再插红色 errorBar。恢复入口:宿主给了本端口且统计从没
   * 拿到过数据(stats === null)时,整块六格统计格可轻点触发本回调(web 不传即不可点)。
   */
  onRetryStats?: () => void
  /**
   * 统计格可点重试时的无障碍文案(可选,缺省 `profile.clickRetry`)。
   * 登录态过期时点它去的是登录页而不是重试,文案必须跟着换,否则「点击重试」点出登录页
   * 等于骗人;文案与动作由宿主成对提供。
   */
  retryLabel?: string
  loading?: boolean
  error?: string
  menuSections?: SharedMenuSection[]
  onNavigate?: (key: string) => void
  onLogout?: () => void
  /** 身份标签行(vip / admin / normal);缺省不渲染 */
  identityTags?: SharedIdentityTag[]
  /** 头像点击端口(选图/上传由宿主实现);缺省头像不可点 */
  onAvatarPress?: () => void
  onBack: () => void
  /**
   * 宿主轻提示端口(可选)。缺省按 `resolveOptionalPort` 落 capability-off,
   * 屏内不得用空函数/`?.()` 冒充已接线 —— 菜单等失败路径要显式提示。
   */
  onToast?: OnToast
  /** 已解析配色方案,驱动 tokens 明暗;默认 'light'。web 端不传即保持浅色行为 */
  colorScheme?: 'light' | 'dark'
  /**
   * 实名认证状态(可选)。取自 GET /auth/realname/my 的 authStatus(approved ⇒ verified);
   * 缺省(= 取不到)不渲染徽标,不猜也不补默认态。
   */
  realnameStatus?: 'unverified' | 'pending' | 'verified' | 'rejected'
  /**
   * 用户卡内的附加区(可选):宿主注入账户动作(充值/退订/开通会员等)。
   * 渲染在昵称/身份标签/联系方式之后、同一张用户卡内,避免宿主另插一张带昵称的卡造成「两套用户名」。
   */
  userExtra?: ReactNode
  /**
   * 用户信息头部右侧动作(可选):宿主注入「编辑资料」等轻量入口。
   * 渲染在头像右侧的昵称/联系方式/实名信息整列右边,避免另起一行占掉用户卡垂直空间。
   */
  userHeaderAction?: ReactNode
  /**
   * 统计行之后的快捷入口区(可选):宿主注入九宫格等高频路径。
   * 渲染在菜单分节之前,保证「资料 → 数据 → 常用入口 → 功能菜单」的阅读顺序。
   */
  quickActions?: ReactNode
  /**
   * 菜单分节之后的附加区(可选):宿主注入会员权益、创作内容等分节。
   * 渲染在菜单分节之后、退出登录之前,让低频功能菜单不至于把内容区顶到页面末尾。
   */
  children?: ReactNode
}

/** Settings 屏 props */
export interface SettingsScreenProps {
  t: TFunction
  user?: SharedUser | null
  locale: string
  localeOptions: SharedLocaleOption[]
  onSelectLocale: (value: string) => void
  theme: string
  themeOptions: SharedThemeOption[]
  onSelectTheme: (value: string) => void
  notifications: SharedNotificationToggles
  onToggleNotification: (key: keyof SharedNotificationToggles, value: boolean) => void
  onEditProfile?: () => void
  onChangePassword: (oldPwd: string, newPwd: string) => Promise<boolean>
  onAlert: (title: string, message?: string) => void
  onConfirm: (title: string, message: string, onOk: () => void) => void
  onLogout: () => void
  menuItems: SharedMenuItem[]
  /**
   * 菜单分组(可选,2026-12-15):给了就按组渲染多个 Section,组标题由本字段自带。
   *
   * 立因:RN 设置页 35 项菜单全挤在一个「账号与安全」分组里(真机 v210 实测),
   * 用户找「关于我们」要滚过五屏;而宿主侧注释早就按五组编排,只是契约没有承载分组的字段。
   * 不传 ⇒ 行为与旧版完全一致(menuItems 单组渲染),小程序端零变化。
   * 与 menuItems 同时给时本字段优先;menuItems 仍需给全量(ChangePwd 去重等判据要用)。
   */
  menuSections?: SharedMenuSection[]
  onMenuPress: (key: string) => void
  appVersion?: string
  onBack: () => void
  /** 已解析配色方案,驱动 tokens 明暗;默认 'light'。web 端不传即保持浅色行为 */
  colorScheme?: 'light' | 'dark'
  /**
   * AI 回答语言(可选,2026-12-05):账号级偏好,与界面语言是两件事 ——
   * 界面切成英文、回答仍可用中文。不传则该分段不渲染(Web 不消费本组件)。
   * 取值为 `'auto'` 或五语言之一,与 `aiLanguage` 在外观设置里的值域一致。
   */
  aiLanguage?: string
  onSelectAiLanguage?: (value: string) => void
}

/** 帮助详情(平台注入,字段对齐 mobile-rn HelpDetailScreen Detail) */
export interface HelpDetailItem {
  id: string
  question: string
  answer: string
  category: string
}

/** HelpDetail 屏 props */
export interface HelpDetailScreenProps {
  t: TFunction
  item: HelpDetailItem | null
  loading: boolean
  error: string
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

// ============ 批次 8:静态屏+列表屏+详情屏(2026-07-29) ============

/** Privacy 屏 props(纯静态展示,无 API) */
export interface PrivacyScreenProps {
  t: TFunction
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** Agreement 屏 props(纯静态展示,无 API) */
export interface AgreementScreenProps {
  t: TFunction
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 法律文档章节(隐私政策/用户协议等通用静态页) */
export interface LegalDocSection {
  title: string
  body: string
}

/** LegalDoc 屏 props(通用静态页:隐私/协议/Cookie 政策等) */
export interface LegalDocScreenProps {
  t: TFunction
  title: string
  subtitle: string
  updatedAt: string
  sections: LegalDocSection[]
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 帮助列表项(平台注入,字段对齐 mobile-rn HelpScreen) */
export interface HelpListItem {
  id: string
  question: string
  answer: string
  /** 后端行自带;移动端详情轴用它取 /help/articles/:slug */
  slug?: string
  /** 列表摘要(可选,2026-12-06 增补):Web 帮助卡片的摘要行;给了 showSummary 才渲染 */
  summary?: string
  category?: string
  updatedAt?: string
  viewCount?: number
}

/** 帮助文章详情(移动端 slug 详情轴;字段与 /api/help/articles/:slug 回包同源) */
interface HelpArticleView {
  slug: string
  title: string
  content: string
  category?: string
  categoryName?: string
  updatedAt?: string
  viewCount?: number
}

/** 帮助文章上/下篇 */
export interface HelpArticleNeighbor {
  slug: string
  title: string
}

/** HelpScreen 的详情态注入(不传则保持纯列表手风琴) */
export interface HelpArticleDetailState {
  article: HelpArticleView
  prev?: HelpArticleNeighbor | null
  next?: HelpArticleNeighbor | null
}

/** HelpScreen(帮助列表)props */
export interface HelpScreenProps {
  t: TFunction
  items: HelpListItem[]
  loading: boolean
  refreshing: boolean
  error: string
  expandedId: string | null
  onRefresh: () => void
  /** 错误态真重载(不传则退化为下拉刷新,宿主可注入真实 reload) */
  onRetry?: () => void
  onToggle: (id: string) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /** 受控搜索词;给了 `onSearchChange` 才渲染搜索框(不过滤逻辑住在共享屏,两端同一套) */
  searchValue?: string
  onSearchChange?: (value: string) => void
  searchPlaceholder?: string
  /** 意见反馈(端内帮助页同一枚表单):值与提交态由平台注入,给了 onSubmitFeedback 才渲染 */
  feedbackName?: string
  feedbackContact?: string
  feedbackContent?: string
  feedbackStatus?: 'idle' | 'submitting' | 'success' | 'failed'
  feedbackError?: string
  onFeedbackNameChange?: (value: string) => void
  onFeedbackContactChange?: (value: string) => void
  onFeedbackContentChange?: (value: string) => void
  onSubmitFeedback?: () => void
  /** 宿主轻提示端口(展示字段 toast 与本回调无关,不得复用) */
  onToast: OnToast
  /** slug 详情轴:给了 onOpenArticle 才可点进详情;详情状态由宿主注入 */
  onOpenArticle?: (slug: string) => void
  articleDetail?: HelpArticleDetailState | null
  onCloseArticle?: () => void
  onOpenNeighbor?: (slug: string) => void
  /** 详情页日期格式化(宿主注入,保证 RN/小程序同格式) */
  formatArticleDate?: (iso: string) => string
  /** 页头副标题(可选):不传则不渲染 */
  subtitle?: string
  /**
   * 列表项摘要展示(可选,2026-12-06 增补):默认 false。
   * Web 帮助页每张卡都带摘要与分类/日期标签,RN 端当前不带 —— 用开关切换,
   * 不改变移动端既有观感。
   */
  showSummary?: boolean
  /** 列表项次级说明(可选):宿主预格式化(如"分类 · 2026/12/01"),给了才渲染 */
  metaOf?: (item: HelpListItem) => string | undefined
  /** 底部按钮文案(可选):给了 `onPressFooter` 才渲染,如"联系客服" mailto */
  footerText?: string
  onPressFooter?: () => void
}

/** AvatarEditor props(头像编辑共享组件:平台能力一律走注入回调,组件内零平台 API) */
export interface AvatarEditorProps {
  t: TFunction
  currentUrl: string | null
  /** 相册选图(未注入则不出该入口) */
  onPickFromAlbum?: () => void
  /** 拍照取图(未注入则不出该入口) */
  onPickFromCamera?: () => void
  /** URL 入口提交(URL 文本由编辑器内收集) */
  onUpload: (url: string) => void
  uploading: boolean
  error?: string
  /** 大图预览 */
  onPreview: () => void
  nickname?: string
  /** 是否渲染 URL 入口(默认 false,RN 资料页开启) */
  showUrlEntry?: boolean
  colorScheme?: 'light' | 'dark'
}

/** ProfileEditScreen props(表单屏,状态由 wrapper 管理) */
export interface ProfileEditScreenProps {
  t: TFunction
  nickname: string
  bio: string
  gender: Gender
  avatar: string | null
  loading: boolean
  saving: boolean
  error: string
  /** 头像编辑槽位:宿主注入共享 AvatarEditor(未注入时不出头像区) */
  avatarEditor?: ReactNode
  onNicknameChange: (text: string) => void
  onBioChange: (text: string) => void
  onGenderChange: (gender: Gender) => void
  onSave: () => void
  onRetry: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 通知设置数据 */
export interface NotificationSettingsItem {
  pushEnabled: boolean
  messageEnabled: boolean
  emailEnabled: boolean
  smsEnabled: boolean
  marketingEnabled: boolean
}

/** 通知设置行(端侧数据驱动:key 为服务端偏好键,label 由端侧 i18n/映射提供) */
export interface NotificationSettingsRow {
  key: string
  label: string
  enabled: boolean
}

/** 通知设置页底部「更多入口」行(两端各自传自家可达目标) */
export interface NotificationSettingsLink {
  key: string
  label: string
  desc?: string
  onPress: () => void
}

/**
 * 通知设置「铃声区块」端侧配置(2026-11-26 三端统一)。
 * 共享屏只负责渲染与回调,不内联任何平台的音频播放/本地存储/后端同步:
 * ① 文案为端侧「已解析文本」(RN 与小程序 i18n key 不同,传 key 会让一端显示原始键);
 * ② id 列表取共享曲目表 RINGTONE_IDS,名称由端侧注入(含缺词兜底);
 * ③ 三个动作全部回调到端侧,播放/持久化各端自实现。
 */
export interface NotificationRingtoneConfig {
  soundEnabled: boolean
  soundToggleLabel: string
  ringtoneId: string
  ringtoneIds: readonly string[]
  /** id -> 端侧已解析显示名(i18n 命中或品类兜底后的最终文本) */
  ringtoneNames: Readonly<Record<string, string>>
  title: string
  desc: string
  previewLabel: string
  onToggleSound: (enabled: boolean) => void
  onSelectRingtone: (id: string) => void
  onPreviewRingtone: (id: string) => void
}

/** 通知免打扰/频率/类型配置（可选；RN 与小程序按需注入） */
export interface NotificationDeliveryConfig {
  quietHoursEnabled: boolean
  quietHoursStart: string
  quietHoursEnd: string
  maxPerHour: string
  maxPerDay: string
  types: readonly string[]
  typeKeys: readonly string[]
  typeLabels: Readonly<Record<string, string>>
  labels: {
    deliveryTitle: string
    quietHours: string
    quietHoursDesc: string
    quietHoursStart: string
    quietHoursEnd: string
    rateLimit: string
    rateLimitDesc: string
    maxPerHour: string
    maxPerDay: string
    typesTitle: string
    typesDesc: string
  }
  onToggleQuietHours: (enabled: boolean) => void
  onChangeQuietHoursStart: (value: string) => void
  onChangeQuietHoursEnd: (value: string) => void
  onChangeMaxPerHour: (value: string) => void
  onChangeMaxPerDay: (value: string) => void
  onToggleType: (type: string) => void
}

/** NotificationSettingsScreen props */
export interface NotificationSettingsScreenProps {
  t: TFunction
  items: readonly NotificationSettingsRow[]
  loading: boolean
  saving: boolean
  error: string
  success: string
  onToggle: (key: string, value: boolean) => void
  onSave: () => void
  onBack: () => void
  /** 小程序有原生导航栏 ⇒ 传 false 隐藏共享屏自带返回头;RN 传 true。 */
  showHeader?: boolean
  extraLinks?: readonly NotificationSettingsLink[]
  extraLinksTitle?: string
  colorScheme?: 'light' | 'dark'
  /** 可选:传了才渲染铃声区块;未传的端维持旧形态,零波及。 */
  ringtone?: NotificationRingtoneConfig
  /** 可选:传了才渲染免打扰/频率/通知类型区块。 */
  delivery?: NotificationDeliveryConfig
}

/** 客服信息(CustomerServiceScreen) */
export interface CustomerServiceInfo {
  online: boolean
  phone: string
  email: string
  workingHours: string
  working: boolean
}

/** CustomerServiceScreen props */
export interface CustomerServiceScreenProps {
  t: TFunction
  info: CustomerServiceInfo | null
  loading: boolean
  error: string
  onCall: () => void
  onEmail: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

export interface UsageRulesScreenProps {
  t: TFunction
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
