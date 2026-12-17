// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * packages/types/src/app.ts 的业务域拆分产物之一 —— 本文件承载「engagement」域。
 *
 * 拆分原因:原 app.ts 单文件行数已超架构契约表对受管模块的单文件上限(config/architecture-policy.yaml
 * 的 contract-file-lines / C1),按业务域拆多入口是既定出路(EX-C2-1 的理由原文即此)。
 * 公开导出面由 ./app.ts 这个 barrel 用 export * 原样递出,与拆分前逐名等值 —— 消费端不得因此改动。
 * 要加类型请加到对应域文件;不要让类型回到 app.ts(app.ts 只允许再导出)。
 */

import type { ReactNode } from 'react'
import type { TFunction } from './app-shared.js'
import type { NotificationPartition } from './notification.js'

/** 反馈类型(与后端 /api/feedbacks 契约对齐) */
export type FeedbackType = 'bug' | 'suggestion' | 'question' | 'other'

/** Feedback 屏提交载荷 */
export interface FeedbackSubmitPayload {
  type: FeedbackType
  /** 工单标题(web 反馈页必填;移动端简版表单不启用,不传) */
  title?: string
  content: string
  contact: string
  /** 问题截图 URL 数组(对齐 Uniapp fankui filePaths,最多 9 张,逗号分隔存 filePath 字段) */
  images?: string[]
}

/** Feedback 屏 props */
export interface FeedbackScreenProps {
  t: TFunction
  /** 提交回调,返回 true 表示成功(平台注入实际 API 调用) */
  onSubmit: (payload: FeedbackSubmitPayload) => Promise<boolean>
  onBack: () => void
  /** 选图回调(平台注入 expo-image-picker;返回已选图片 URL 数组,最多 9 张;不传则隐藏上传区) */
  onPickImages?: () => Promise<string[]>
  /** 页头标题覆盖(web 走 member.feedback.title;不传用 feedback.title) */
  titleText?: string
  /** 隐藏自带页头(web 承载器自画 tab + 页头时用) */
  hideHeader?: boolean
  /** 启用标题输入(web 工单必填标题;移动端简版不启用) */
  showTitleField?: boolean
  /** 标题输入标签/占位(仅在 showTitleField 时生效) */
  titleFieldLabel?: string
  titleFieldPlaceholder?: string
  /** 页头下方、正文上方的固定条(web 承载器把 tab 条放这里) */
  topSlot?: ReactNode
  /** 已解析配色方案,驱动 tokens 明暗;默认 'light' */
  colorScheme?: 'light' | 'dark'
}

/** 反馈状态(与后端 /api/feedbacks 契约对齐) */
export type FeedbackStatus = 'pending' | 'resolved' | 'closed'

/** 反馈历史列表项(平台注入,字段对齐 mobile-rn FeedbackHistoryScreen Item) */
export interface FeedbackHistoryItem {
  id: string
  type: FeedbackType | string
  status: FeedbackStatus | string
  /** 工单标题(web 反馈页有;移动端历史列表不传) */
  title?: string
  content: string
  /** 管理员回复(web 反馈页展示) */
  reply?: string | null
  createdAt: string
}

/** FeedbackHistory 屏 props */
export interface FeedbackHistoryScreenProps {
  t: TFunction
  items: FeedbackHistoryItem[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  /** 点击列表项回调,平台注入导航跳转(如 navigate('FeedbackDetail', { id })) */
  onPressItem: (id: string) => void
  onBack: () => void
  /** 页头标题覆盖(web 走 member.feedback.title) */
  titleText?: string
  /** 隐藏自带页头(web 承载器自画 tab + 页头时用) */
  hideHeader?: boolean
  /** 类型/状态词条映射(web 传翻译表;不传则原样显示枚举值) */
  labels?: { type?: Record<string, string>; status?: Record<string, string> }
  /** 回复前缀文案(如「回复」;不传则只显示回复正文) */
  replyLabel?: string
  /** 空态文案覆盖 */
  emptyText?: string
  /** 页头下方、列表上方的固定条(web 承载器把 tab 条放这里) */
  topSlot?: ReactNode
  /** 已解析配色方案,驱动 tokens 明暗;默认 'light' */
  colorScheme?: 'light' | 'dark'
}

/** 浏览历史/书签的对象类型(这一族后端就叫 targetType —— 见 apps/api/src/routes/other/history-routes.ts 自述) */
export type BookmarkTargetType = 'course' | 'article' | 'post' | 'note' | string

/** 书签列表项(视图模型,字段名沿用后端 history/bookmark 的 target*;收藏端点是另一套名字,见 packages/api-client/tests/favorites-field-contract.test.ts) */
export interface BookmarkItem {
  id: string
  targetId: string
  targetType: BookmarkTargetType
  title: string
  /** 封面图 URL(可空) */
  cover?: string | null
  /** ISO 时间字符串或格式化后的时间文本 */
  createdAt: string
}

/** Bookmark 屏 props */
export interface BookmarkScreenProps {
  t: TFunction
  items: BookmarkItem[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  /** 点击列表项回调,平台注入导航跳转(参数为 BookmarkItem 完整对象,平台依据 targetType 决定目标路由) */
  onPressItem: (item: BookmarkItem) => void
  /** 删除收藏回调,平台注入实际 API 调用 + 列表状态更新 */
  onRemove: (item: BookmarkItem) => void | Promise<void>
  /** 是否还有下一页(后端 GET /api/favorites 为 page/pageSize 真分页,以 total 判到底) */
  hasMore?: boolean
  /** 正在加载下一页 —— 底部展示加载态并屏蔽重复触发 */
  loadingMore?: boolean
  /** 触底/点击「加载更多」时取下一页;平台注入真实分页请求 */
  onLoadMore?: () => void
  onBack: () => void
  /** 已解析配色方案,驱动 tokens 明暗;默认 'light' */
  colorScheme?: 'light' | 'dark'
}

/** 通知类型(与后端 /api/notifications 契约对齐) */
export type NotificationType = 'system' | 'order' | 'course' | 'social' | string

/** 通知列表项(平台注入,字段对齐 mobile-rn NotificationListScreen Notif) */
export interface NotificationListItem {
  id: string
  type: NotificationType
  title: string
  content: string
  /** 是否已读(未读用 success 色 border + 浅色背景) */
  read: boolean
  /** D195 归档时刻:有值 = 已归档分区;缺省/null = 动态流。取自 @ihui/types 的同名字段。 */
  archivedAt?: string | null
  createdAt: string
  /** G2 自动化终态深链会话 id(与 MessageCenterItem 同一口径) */
  sessionId?: string
}

/** D195 行级状态:在飞/失败的回显,`pending` 为真时该行操作钮禁用(不叠第二次迁移)。 */
export interface NotificationRowStatus {
  text: string
  tone: 'muted' | 'destructive'
  pending?: boolean
}

/** 通知类型页签(宿主按词表给 label;value 是后端 type 过滤参数,all = 不传过滤) */
export interface NotificationTabOption {
  value: string
  label: string
}

/** 通知视图选项:列表 / 时间线(时间线由屏内渲染,宿主管切换) */
export interface NotificationViewOption {
  value: 'list' | 'timeline'
  label: string
}

/** NotificationList 屏 props */
export interface NotificationListScreenProps {
  t: TFunction
  items: NotificationListItem[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  /** 点击通知卡片回调,可选(原 RN 实现无点击跳转,wrapper 可不传) */
  onPressItem?: (item: NotificationListItem) => void
  onBack: () => void
  /** 已解析配色方案,驱动 tokens 明暗;默认 'light' */
  colorScheme?: 'light' | 'dark'
  /** D195 当前分区;缺省 active(动态流),与后端 partition 缺省同档 */
  partition?: NotificationPartition
  onPartitionChange?: (partition: NotificationPartition) => void
  /** D195 隐藏(归档)一条:wrapper 打 POST /api/notifications/:id/archive */
  onArchive?: (item: NotificationListItem) => void
  /** D195 恢复一条:wrapper 打 POST /api/notifications/:id/restore */
  onRestore?: (item: NotificationListItem) => void
  rowStatus?: Record<string, NotificationRowStatus | undefined>
  /** 宿主自画页头(标题 + 未读计数 + 全部标为已读)时传 true,屏内不再渲染标题栏 */
  hideHeader?: boolean
  /** 类型页签槽:给了就在分区开关后渲染一行页签(Web 通知页 6 页签) */
  tabs?: NotificationTabOption[]
  activeTab?: string
  onTabChange?: (value: string) => void
  /** 视图槽:列表 / 时间线替换口径;给了才渲染切换条,时间线由屏内渲染 */
  views?: NotificationViewOption[]
  activeView?: 'list' | 'timeline'
  onViewChange?: (value: 'list' | 'timeline') => void
  /**
   * active 分区是否把未读单独收成「需要了解」一节(Web 通知页语义)。
   * archived 分区恒不分组 —— 那里的组织维度是"何时收走的",未读只是行的一个属性。
   */
  groupUnread?: boolean
  /** 「需要了解」节标题;缺省取 notificationList.unreadTitle */
  unreadTitle?: string
  /** 空态标题覆盖(宿主要"暂无消息 + 说明"两行形态时传;不传按分区用屏默认标题) */
  emptyTitle?: string
  /** 空态第二行说明(宿主按分区/视图给文案) */
  emptyDescription?: string
  /** 空态图标槽:Web 传 lucide 图标(Bell);不传则用屏默认字符图标 */
  emptyIcon?: ReactNode
  /** 卡片头部图标槽:Web 传 lucide 图标;不传则只显示类型标签 */
  renderIcon?: (item: NotificationListItem) => ReactNode
}

/** 浏览历史对象类型(与后端 /api/browse-history 契约对齐) */
export type HistoryTargetType = 'course' | 'article' | 'post' | 'note' | 'live' | string

/** 浏览历史列表项(平台注入,字段对齐 mobile-rn HistoryScreen HistoryItem) */
export interface HistoryItem {
  id: string
  targetId: string
  targetType: HistoryTargetType
  // 库里 user_browse_history.title 是无 notNull 的 varchar(200)，上报体里也是 optional，
  // 所以这一格真会为 null；此前声明成必选 ⇒ 端内被迫自己再写一份"可空"版本(web 浏览历史页)。
  title: string | null
  /** 访问时间(ISO 或格式化后字符串) */
  visitedAt: string
  /**
   * 次级说明(可选,2026-12-06 增补):宿主预格式化后传入,如"12 次浏览 · 2026/12/01 10:00"。
   * 屏内不解析时间、不拼业务量词 —— 端与端之间只说字符串。
   */
  meta?: string
  /** 缩略图地址(可选):给了才渲染 48×48 封面,否则退回统一占位 */
  thumbnail?: string | null
}

/** History 屏 props */
export interface HistoryScreenProps {
  t: TFunction
  items: HistoryItem[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  /** 点击列表项回调,平台注入导航跳转(参数为 HistoryItem 完整对象,平台依据 targetType 决定目标路由) */
  onPressItem: (item: HistoryItem) => void
  onBack: () => void
  /** 已解析配色方案,驱动 tokens 明暗;默认 'light' */
  colorScheme?: 'light' | 'dark'
  /**
   * 清空历史(可选,2026-12-06 增补)。给了才渲染页头「清空」按钮 ——
   * 此前 Web 浏览历史有清空、共享屏没有 ⇒ 该页只能整页手抄。
   * 确认弹窗由宿主负责(屏内不做二次确认,RN 与 Web 的系统确认形态不同)。
   */
  onClear?: () => void
  /** 清空进行中(可选);真值时按钮禁用 */
  clearing?: boolean
  /** 页头下的副标题(可选):如"查看所有历史版本记录" */
  subtitle?: string
  /**
   * 删除单条(可选,2026-12-06 增补)。给了才在卡片右侧渲染删除按钮;
   * 二次确认由宿主负责(各端系统确认形态不同,屏内不弹窗)。
   */
  onDeleteItem?: (item: HistoryItem) => void
  /** 正在删除的条目 id(可选);命中时该条按钮禁用 */
  deletingId?: string
  /** 空态标题覆盖(可选):如"暂无搜索记录";默认 t('history.empty') */
  emptyTitle?: string
  /** 空态「问 AI」文案(与 onAskAi 成对给才渲染;AGENTS §0b 空态必须有 AI 接手路径) */
  askAiLabel?: string
  onAskAi?: () => void
}

/** 证书状态(与后端 /api/certificates 契约对齐) */
export type CertificateStatus = 'issued' | 'expired' | 'revoked' | string

/** 证书列表项(平台注入,字段对齐 @ihui/api-client CertificateItem) */
export interface CertificateItem {
  id: string
  /** 证书标题 */
  title: string
  /** 课程名 */
  courseName: string
  /** 发证日期(ISO 字符串或已格式化文本) */
  issueDate: string
  /** 过期日期(可空,表示永久有效) */
  expiryDate: string | null
  /** 证书状态 */
  status: CertificateStatus
}

/** Certificate 屏 props */
export interface CertificateScreenProps {
  t: TFunction
  items: CertificateItem[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  /** 点击证书卡片回调,平台注入导航跳转(如 navigate('CertificateDetail', { id })) */
  onPressItem: (item: CertificateItem) => void
  onBack: () => void
  /** 已解析配色方案,驱动 tokens 明暗;默认 'light' */
  colorScheme?: 'light' | 'dark'
  /** 「问 AI」入口(空态用):宿主注入回调,屏内不造假按钮 */
  askAiLabel?: string
  onAskAi?: () => void
}

/** 反馈详情(平台注入,字段对齐 mobile-rn FeedbackDetailScreen Detail) */
export interface FeedbackDetailItem {
  id: string
  type: string
  content: string
  status: string
  reply: string
  createdAt: string
}

/** FeedbackDetail 屏 props */
export interface FeedbackDetailScreenProps {
  t: TFunction
  item: FeedbackDetailItem | null
  loading: boolean
  error: string
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 证书详情(平台注入,字段对齐 mobile-rn CertDetailScreen Cert) */
export interface CertDetailItem {
  id: string
  certNo: string
  title: string
  issuer: string
  holder: string
  issuedAt: string
  expiredAt?: string
  score: number
  verifyUrl: string
}

/** CertDetail 屏 props */
export interface CertDetailScreenProps {
  t: TFunction
  item: CertDetailItem | null
  loading: boolean
  error: string
  onBack: () => void
  /** 验证证书回调(平台注入导航跳转) */
  onVerify?: (certNo: string) => void
  colorScheme?: 'light' | 'dark'
}

/** 证书列表项(平台注入,字段对齐 mobile-rn CertListScreen Item) */
export interface CertListItem {
  id: string
  name: string
  issuer: string
  issuedAt: string
  score: number
}

/** CertListScreen props */
export interface CertListScreenProps {
  t: TFunction
  items: CertListItem[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onPressItem: (id: string) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 证书验证结果 */
export interface CertVerifyResult {
  valid: boolean
  /** 证书编号(可选;缺省不渲染该行) */
  certNo?: string
  title: string
  holder: string
  /** 颁发机构(可选;缺省不渲染来源行,不占位) */
  issuer?: string
  issuedAt: string
}

/** CertVerifyScreen props */
export interface CertVerifyScreenProps {
  t: TFunction
  initialCertNo: string
  result: CertVerifyResult | null
  loading: boolean
  error: string
  onVerify: (certNo: string) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** CertApplyScreen props(表单屏,状态由 wrapper 管理) */
export interface CertApplyScreenProps {
  t: TFunction
  name: string
  idCard: string
  submitting: boolean
  error: string
  success: boolean
  onNameChange: (text: string) => void
  onIdCardChange: (text: string) => void
  onSubmit: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 收藏项(平台注入,字段对齐 mobile-rn FavoritesScreen FavoriteItem) */
export interface FavoritesItem {
  id: string
  title: string
  cover: string | null
  targetType: string
  createdAt: string
}

/** FavoritesScreen props */
export interface FavoritesScreenProps {
  t: TFunction
  items: FavoritesItem[]
  loading: boolean
  refreshing: boolean
  loadingMore: boolean
  error: string
  onRefresh: () => void
  onLoadMore: () => void
  onDelete: (item: FavoritesItem) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 签到日历项(平台注入,字段对齐 mobile-rn CheckInScreen CheckInDay) */
export interface CheckInDay {
  date: string
  signed: boolean
  reward: number
}

/** 签到信息(平台注入,字段对齐 mobile-rn CheckInScreen CheckInInfo) */
export interface CheckInInfo {
  todaySigned: boolean
  streak: number
  totalDays: number
  monthlyDays: number
  todayReward: number
  calendar: CheckInDay[]
}

/** CheckInScreen props */
export interface CheckInScreenProps {
  t: TFunction
  info: CheckInInfo | null
  loading: boolean
  refreshing: boolean
  signing: boolean
  error: string
  onSign: () => void
  onRefresh: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/**
 * 收藏分类页签 —— 除 all 外必须与后端 FAVORITE_RESOURCE_TYPES 一一对齐
 * (apps/api/src/routes/social.ts)。传后端未登记的类型会被 zod 400。
 */
export type FavoriteFilterTab =
  | 'all'
  | 'project'
  | 'file'
  | 'doc'
  | 'post'
  | 'comment'
  | 'aiworld'
  | 'agent'
export interface FavoriteItemRow {
  id: string
  targetType: string
  targetId: string
  title: string
  cover: string | null
  createdAt: string
}
export interface FavoriteScreenProps {
  t: TFunction
  items: FavoriteItemRow[]
  /** 当前筛选下的总条数(分页总数;不传时退回 items.length) */
  total?: number
  activeTab: FavoriteFilterTab
  onSelectTab: (tab: FavoriteFilterTab) => void
  loading: boolean
  refreshing: boolean
  loadingMore: boolean
  /** 是否还有下一页(undefined = 承载壳未提供,不渲染「没有更多了」) */
  hasMore?: boolean
  error: string
  onRefresh: () => void
  onLoadMore: () => void
  onDelete: (item: FavoriteItemRow) => void
  /** 点击收藏卡片打开目标内容(平台注入;不传 = 卡片仅展示与删除) */
  onPressItem?: (item: FavoriteItemRow) => void
  /** 当前条目是否可点开(平台按是否有对应详情路由判定;不传 = 有 onPressItem 就都可点) */
  isItemOpenable?: (item: FavoriteItemRow) => boolean
  onBack: () => void
  /** 空态「去发现」CTA 的跳转注入(平台行为由壳注入;undefined = 不渲染该 CTA) */
  onGoDiscover?: () => void
  colorScheme?: 'light' | 'dark'
}

/** 订阅项(SubscriptionsScreen) */
export interface SubscriptionsItem {
  id: string
  targetType: string
  targetId: string
  createdAt: string
  /** 直播订阅扩展字段:仅在 targetType === 'live' 时消费,通用订阅项不传 */
  title?: string
  coverUrl?: string | null
  anchor?: string | null
  status?: 'upcoming' | 'living' | 'ended'
  startTime?: string
}

/** SubscriptionsScreen props */
export interface SubscriptionsScreenProps {
  t: TFunction
  items: SubscriptionsItem[]
  loading: boolean
  refreshing: boolean
  loadingMore: boolean
  error: string
  onRefresh: () => void
  onLoadMore: () => void
  onCancel: (item: SubscriptionsItem) => void
  /** 小程序由原生导航栏承载标题,不传;RN 传 goBack */
  onBack?: () => void
  /** 直播提醒开关(不传 = 不渲染提醒卡) */
  reminderEnabled?: boolean
  onToggleReminder?: (next: boolean) => void
  /** 直播行点击(不传 = 直播行不可点) */
  onPressItem?: (item: SubscriptionsItem) => void
  /** 空态「去发现」CTA 跳转 */
  onGoDiscover?: () => void
  colorScheme?: 'light' | 'dark'
  /** 页头副标题(可选) */
  subtitle?: string
  /**
   * 类型筛选标签条(可选,2026-12-06 增补):给了才渲染。
   * Web 订阅页有 全部/用户/项目/标签/分类 五个筛选;RN 端不传即保持原样。
   */
  tabs?: Array<{ key: string; label: string }>
  activeTab?: string
  onTabChange?: (key: string) => void
  /** 类型本地化文案(可选):不给则通用行缩略块显示原始 targetType */
  typeLabelOf?: (item: SubscriptionsItem) => string
  /** 空态「问 AI」文案(与 onAskAi 成对给才渲染) */
  askAiLabel?: string
  onAskAi?: () => void
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
