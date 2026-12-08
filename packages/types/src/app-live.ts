// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * packages/types/src/app.ts 的业务域拆分产物之一 —— 本文件承载「live」域。
 *
 * 拆分原因:原 app.ts 单文件行数已超架构契约表对受管模块的单文件上限(config/architecture-policy.yaml
 * 的 contract-file-lines / C1),按业务域拆多入口是既定出路(EX-C2-1 的理由原文即此)。
 * 公开导出面由 ./app.ts 这个 barrel 用 export * 原样递出,与拆分前逐名等值 —— 消费端不得因此改动。
 * 要加类型请加到对应域文件;不要让类型回到 app.ts(app.ts 只允许再导出)。
 */

import type { ReactNode } from 'react'
import type { ListPaginationProps, TFunction } from './app-shared.js'
import type { OnNavigate, OnToast } from './app-host-ports.js'

/** 直播回放列表项(平台注入,字段对齐 mobile-rn LivePlaybackListScreen Item) */
export interface LivePlaybackItem {
  id: string
  title: string
  lecturer: string
  /** 时长(秒) */
  duration: number
  viewerCount: number
  createdAt: string
}

/** LivePlaybackList 屏 props */
export interface LivePlaybackListScreenProps extends ListPaginationProps {
  t: TFunction
  items: LivePlaybackItem[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  /** 点击回放卡片回调,平台注入导航跳转 */
  onPressItem: (item: LivePlaybackItem) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 批次 12(2026-07-29):直播列表/优惠券/关注/排行榜/积分商城/考试/VIP */

/** 直播状态 */
export type LiveStatus = 'upcoming' | 'ongoing' | 'ended' | string

/** 直播列表项(平台注入,字段对齐 mobile-rn LiveListScreen LiveItem) */
export interface LiveListItem {
  id: string
  title: string
  lecturer: string
  status: LiveStatus
  startAt: string
  viewerCount: number
  cover: string | null
}

/** 直播列表 tab key */
export type LiveListTab = 'all' | 'upcoming' | 'ongoing' | 'ended' | string

/** 直播列表快捷动作条的三枚文案(顺序:开播 / 日历 / 我的订阅) */
export interface LiveQuickActionsLabels {
  host: string
  calendar: string
  subscriptions: string
}

/** 直播列表快捷动作条 props(平台无关;日历无对应实现的一端不传 onPressCalendar) */
export interface LiveQuickActionsProps {
  labels: LiveQuickActionsLabels
  onPressHost: () => void
  /** 可选:无直播日历对应实现的一端不传,组件不渲染该按钮 */
  onPressCalendar?: () => void
  onPressSubscriptions: () => void
  colorScheme?: 'light' | 'dark'
}

/** LiveListScreen props */
export interface LiveListScreenProps {
  t: TFunction
  items: LiveListItem[]
  activeTab: LiveListTab
  onSelectTab: (tab: LiveListTab) => void
  /** 可见档位(默认全部四档;端内数据不支持某档时可少传,如小程序恒 publishedOnly 无 upcoming) */
  tabs?: LiveListTab[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onPressItem: (item: LiveListItem) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /** 触底加载更多(可选;不传则无分页行为) */
  onEndReached?: () => void
  /** 加载更多进行中(列表底部展示进度) */
  loadingMore?: boolean
  /** 宿主导航端口(逻辑 target 由宿主映射;屏内不得直接调用平台导航) */
  onNavigate: OnNavigate
  /** 页头下方快捷动作条(开播/日历/我的订阅);不传则不渲染 */
  quickActions?: LiveQuickActionsProps
  /** 屏内自身的「重试」入口(端口注入;页面等价于相对屏的 retry) */
  onRetry?: () => void
}

/** 直播列表项(平台注入,字段对齐 mobile-rn LiveScreen Live) */
export interface LiveScreenItem {
  id: string
  title: string
  lecturerName?: string
  isLive: boolean
  startTime: string
  viewCount: number
}

/** LiveScreen props(简化版直播列表,无 tab 切换) */
export interface LiveScreenProps {
  t: TFunction
  items: LiveScreenItem[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onPressItem: (id: string) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /**
   * 滚动内容区底部预留(px,默认 16)。mobile-rn 各屏 TabBar 改绝对悬浮胶囊后
   * (2026-10-16),由调用方传 tabBarScrollReserve(insets.bottom) 让内容可滚到胶囊底下。
   */
  contentBottomPadding?: number
  /** 触底加载更多(可选;不传则无分页行为) */
  onLoadMore?: () => void
  /** 是否还有更多(配合 onLoadMore,默认 true) */
  hasMore?: boolean
  /** 加载更多进行中(列表底部展示细进度条) */
  loadingMore?: boolean
}

/** 批次 17(2026-07-29):直播详情/主播端/预告/回放(单条直播深 4 屏) */

/** LiveDetail 聊天连接状态(对齐 mobile-rn LiveChatClient ChatStatus) */
export type LiveDetailChatStatus =
  'idle' | 'connecting' | 'open' | 'reconnecting' | 'error' | 'closed'

/** LiveDetail 聊天消息(对齐 mobile-rn LiveChatClient ChatMessage) */
export interface LiveDetailChatMessage {
  id: string
  nickname: string
  content: string
  /** 已格式化的时间文本(平台注入,避免共享层依赖日期工具) */
  createdAt: string
}

/** LiveDetail 直播详情(平台注入,字段对齐 @ihui/api-client Live 子集) */
export interface LiveDetailItem {
  id: string
  title: string
  isLive: boolean
  lecturerName?: string
  viewCount: number
  playUrl?: string | null
  intro?: string | null
  /** 开播时间(原样传 ISO 串)。端内手写页在标题下渲染 formatDate(live.startTime),屏不渲染就是转壳丢信息 */
  startTime?: string
  /** 分享卡封面。RN 侧源字段是 `Live.coverImage`,端内叫 `coverUrl` —— 屏拿不到就没有封面图 */
  coverUrl?: string
}

/** LiveDetailScreen props(注入式:wrapper 保留 WebSocket/API 调用) */
export interface LiveDetailScreenProps {
  t: TFunction
  live: LiveDetailItem | null
  loading: boolean
  error: string
  subscribed: boolean
  subscribing: boolean
  messages: LiveDetailChatMessage[]
  input: string
  chatStatus: LiveDetailChatStatus
  chatError: string
  onInputChange: (text: string) => void
  onSend: () => void
  onSubscribe: () => void
  /** 直播互动入口按钮(可选):渲染「互动」按钮,点击跳转直播聊天屏 */
  onOpenChat?: () => void
  onBack: () => void
  /** 平台播放器插槽:RN 传入 WebView 播放器,Web 可传原生 video;不传则显示占位。 */
  renderVideo?: (item: LiveDetailItem) => ReactNode
  /** 页面标题(Web 传 h1 文本;RN 由 NavBar 承载不传,避免双标题) */
  title?: string
  /** 徽章行末尾附加内容(Web 的结束时间 chip 等) */
  renderExtraMeta?: ReactNode
  /** 隐藏聊天区与输入栏(Web 详情页无聊天,传 true) */
  hideChat?: boolean
  /** 隐藏订阅区(Web 详情页无订阅,传 true) */
  hideSubscribe?: boolean
  colorScheme?: 'light' | 'dark'
}

/** LiveHost 推流状态(对齐 mobile-rn LiveHostScreen StreamStatus) */
export type LiveHostStatus = 'idle' | 'active' | 'inactive'

/** LiveHost 推流数据(平台注入,字段对齐 SRS API StreamData) */
export interface LiveHostStreamData {
  id: string
  streamKey: string
  title: string
  pushUrl: string | null
  recvBytes: number | null
  sendBytes: number | null
}

/** LiveHost 商品(平台注入,字段对齐 mobile-rn LiveHostScreen Product) */
export interface LiveHostProduct {
  id: string
  name: string
  price: number
}

/** LiveHostScreen props(注入式:wrapper 保留推流/SRS API 调用) */
export interface LiveHostScreenProps {
  t: TFunction
  status: LiveHostStatus
  streamTitle: string
  onStreamTitleChange: (text: string) => void
  stream: LiveHostStreamData | null
  /** 观众数(平台注入,共享层不维护定时器) */
  viewers: number
  /** 已格式化的时长文本(平台注入) */
  durationText: string
  /** 已格式化的字节文本(平台注入,recvBytes) */
  recvBytesText: string
  /** 已格式化的字节文本(平台注入,sendBytes) */
  sendBytesText: string
  loading: boolean
  error: string
  products: LiveHostProduct[]
  productsLoading: boolean
  productsError: string
  onStartLive: () => void
  onEndLive: () => void
  onAddProduct: () => void
  onCopyText: (text: string, label: string) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /** 宿主轻提示端口(展示字段 toast 与本回调无关,不得复用) */
  onToast: OnToast
}

/** LivePreview 预告详情(平台注入,字段对齐 mobile-rn LivePreviewScreen Detail) */
export interface LivePreviewItem {
  id: string
  title: string
  lecturer: string
  startAt: string
  intro: string
  subscribed: boolean
}

/** LivePreviewScreen props */
export interface LivePreviewScreenProps {
  t: TFunction
  item: LivePreviewItem | null
  loading: boolean
  error: string
  subscribing: boolean
  onSubscribe: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** LivePlayback 列表项(平台注入,字段对齐 @ihui/api-client Live 子集) */
export interface LivePlaybackScreenItem {
  id: string
  title: string
  lecturerName?: string
  /** 已格式化的开始时间文本(平台注入) */
  startTimeText: string
  /** 已格式化的时长文本(平台注入) */
  durationText: string
  viewCount: number
  playUrl?: string | null
}

/** LivePlaybackScreen props */
export interface LivePlaybackScreenProps {
  t: TFunction
  items: LivePlaybackScreenItem[]
  loading: boolean
  refreshing: boolean
  error: string
  /** 当前播放的回放(平台注入,控制 Modal 显隐) */
  activeItem: LivePlaybackScreenItem | null
  /** 用户昵称(平台注入,header 展示) */
  userName: string
  onRefresh: () => void
  onPressItem: (item: LivePlaybackScreenItem) => void
  onClosePlayer: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
