// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { TEAM_TABS } from './edu-team-live.js'
/**
 * packages/types/src/app.ts 的业务域拆分产物之一 —— 本文件承载「growth」域。
 *
 * 拆分原因:原 app.ts 单文件行数已超架构契约表对受管模块的单文件上限(config/architecture-policy.yaml
 * 的 contract-file-lines / C1),按业务域拆多入口是既定出路(EX-C2-1 的理由原文即此)。
 * 公开导出面由 ./app.ts 这个 barrel 用 export * 原样递出,与拆分前逐名等值 —— 消费端不得因此改动。
 * 要加类型请加到对应域文件;不要让类型回到 app.ts(app.ts 只允许再导出)。
 */

import type { ReactNode } from 'react'
import type { AppIcon, ListPaginationProps, TFunction } from './app-shared.js'
import type { PromotionCoupon } from './app-commerce.js'
import type { OnNavigate, OnToast } from './app-host-ports.js'

// ============================================================
// 第三批共享屏类型(2026-07-29):PointHistory/NoteList/ArticleList/
// Announcement/LivePlaybackList/RefundHistory/CourseQAList
// ============================================================

/** 积分历史列表项(平台注入,字段对齐 mobile-rn PointHistoryScreen Item) */
export interface PointHistoryItem {
  id: string
  /** 操作描述(如"签到"/"消费") */
  action: string
  /** 积分变动(正数获得,负数消耗) */
  points: number
  /** 变动后余额 */
  balance: number
  /** ISO 时间字符串或格式化后的时间文本 */
  createdAt: string
}

/** PointHistory 屏 props */
export interface PointHistoryScreenProps extends ListPaginationProps {
  t: TFunction
  items: PointHistoryItem[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 积分规则列表项(平台注入,字段对齐 mobile-rn PointRuleScreen Item) */
export interface PointRuleItem {
  id: string
  action: string
  points: number
  desc: string
}

/** PointRule 屏 props */
export interface PointRuleScreenProps {
  t: TFunction
  items: PointRuleItem[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** VIP 等级详情(平台注入,字段对齐 mobile-rn VipLevelScreen Detail) */
export interface VipLevelItem {
  id: string
  levelName: string
  price: number
  durationDays: number
  benefits: string
}

/** VipLevel 屏 props */
export interface VipLevelScreenProps {
  t: TFunction
  item: VipLevelItem | null
  loading: boolean
  error: string
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** VIP 对比行(平台注入,字段对齐 mobile-rn VipCompareScreen CompareRow) */
export interface VipCompareRow {
  feature: string
  basic: string
  premium: string
  enterprise: string
}

/** VipCompareScreen props */
export interface VipCompareScreenProps {
  t: TFunction
  rows: VipCompareRow[]
  loading: boolean
  error: string
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /** 宿主导航端口(逻辑 target 由宿主映射;屏内不得直接调用平台导航) */
  onNavigate: OnNavigate
}

/** 分享生成结果(平台注入,字段对齐 mobile-rn ShareScreen ShareResp) */
export interface ShareResultItem {
  shareUrl: string
  shareCode: string
  expireAt: string
}

/** ShareScreen props */
export interface ShareScreenProps {
  t: TFunction
  targetTitle: string
  remark: string
  result: ShareResultItem | null
  loading: boolean
  error: string
  onRemarkChange: (text: string) => void
  onCreate: () => void
  onShare: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /** 自定义头部渲染(wrapper 注入,替代默认返回按钮+标题) */
  renderHeader?: () => ReactNode
  /** 自定义内容渲染(wrapper 注入,替代默认备注输入+创建按钮+结果卡片) */
  renderContent?: () => ReactNode
  /** 自定义底部渲染(wrapper 注入,替代默认分享按钮) */
  renderFooter?: () => ReactNode
  /** 容器样式覆盖(wrapper 注入,用于调整 padding 等) */
  containerStyle?: object
  /** 内容区域样式覆盖 */
  contentStyle?: object
}

/** 关注用户列表项(平台注入,字段对齐 mobile-rn FollowingScreen FollowUser) */
export interface FollowingItem {
  id: string
  username: string
  nickname?: string
  avatar?: string | null
  bio?: string
  followedAt: string
}

/** FollowingScreen props */
export interface FollowingScreenProps {
  t: TFunction
  items: FollowingItem[]
  loading: boolean
  refreshing: boolean
  loadingMore: boolean
  error: string
  onRefresh: () => void
  onLoadMore: () => void
  onUnfollow: (item: FollowingItem) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 排行榜范围 */
export type RankingRange = 'weekly' | 'monthly' | 'allTime' | string

/** 排行榜项(平台注入,字段对齐 mobile-rn RankingScreen RankItem) */
export interface RankingItem {
  id: string
  rank: number
  nickname: string
  avatar: string | null
  points: number
  /** 学习时长(分钟);非积分榜(如佣金榜)不注入 ⇒ 共享屏不渲染该副行 */
  studyHours?: number
  /** 等级(后端 users.level);列表接口带得回来就透传,详情页据此显示真实 Lv.N */
  level?: number
  isMe?: boolean
}

/** RankingScreen props */
export interface RankingScreenProps {
  t: TFunction
  top3: RankingItem[]
  rest: RankingItem[]
  range: RankingRange
  onSelectRange: (range: RankingRange) => void
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /** 标题覆盖(默认 t('ranking.title')) */
  title?: string
  /** 副标题覆盖(默认 t('ranking.subtitle')) */
  subtitle?: string
  /** 空态标题覆盖(默认 t('ranking.empty')) */
  emptyText?: string
  /** 是否渲染时间范围切换(默认 true;佣金榜等无范围概念时传 false) */
  showRanges?: boolean
  /** 是否渲染学习时长副行(默认 true;条目无 studyHours 时可关闭) */
  showStudyHours?: boolean
  /** 数值格式化(默认 String);佣金榜注入 v => `¥${v}` */
  amountFormatter?: (value: number) => string
  /** 空态 AI 出口(可选;接则空态渲染「问 AI」按钮,跳转由宿主注入) */
  askAiLabel?: string | false
  onAskAi?: () => void
}

/** 积分商城商品(平台注入,字段对齐 mobile-rn PointsMallScreen Product) */

/** PointsMallScreen props */

/** VIP 等级(平台注入,字段对齐 mobile-rn VipScreen VipLevel) */
export interface VipLevelItem2 {
  id: string
  levelName: string
  levelValue: number
  price: number
  durationDays: number
  status: number
  /** 权益文案列表。后端 /vip/levels 实返数组(web 详情页同按 string[] 消费),
   *  原声明 Record<string, unknown> 与实现漂移 ⇒ 契约收敛为 string[],
   *  形态归一由各端 wrapper 负责(不在此造假)。 */
  benefits?: string[]
}

/** VIP 权益卡条目(共享屏渲染用:标题 + 可选副文案) */
export interface VipBenefitCardItem {
  key: string
  title: string
  desc?: string
  /**
   * 条目专属图标(2026-11-14 增补,可选)。缺省时共享段渲染统一的 ✓。
   * 为什么要有:小程序 vip/details 与 web 详情页的权益区逐条带专属图标(对话/绘图/视频…),
   * 只有统一 ✓ 会把带图标的端降级 ⇒ 该差异此前逼得两处只能手抄一份带图标的列表。
   */
  icon?: AppIcon
}

/** VIP 会员信息(平台注入,字段对齐 mobile-rn VipScreen MembershipInfo) */
export interface VipMembershipInfo {
  isActive: boolean
  level: number
  levelName: string
  expireTime: string
  daysRemaining: number
}

/** VIP 特权特性条目(共享屏渲染用) */
export interface VipFeatureItem {
  id: string
  /** 图标组件;缺省由共享屏按 id 兜底 */
  icon?: AppIcon
  title: string
  desc: string
  /** 右侧角标;缺省则不渲染 */
  tag?: string
}

/** VIP 套餐档位(价格按元计) */
interface VipPlanOption {
  id: string
  name: string
  price: number
  period: string
  /**
   * 卡面右上角标(2026-11-14 增补,可选)。如「推荐」。
   * 为什么要有:小程序 vip/details 的年度档带推荐角标、web 详情页同位置也有徽章,
   * 共享卡原先无此槽位 ⇒ 带角标的端只能整段手抄。
   */
  badge?: string
  /**
   * 档位逐条权益文案(可选)。如「畅享顶级模型,不限次数」。
   * 为什么要有:小程序与 web 的套餐卡都在价格下方逐条列权益,共享卡原先只有「名/价/周期」三行
   * ⇒ 逐条权益只能留在手抄页里,一段拆成两处实现。
   */
  features?: readonly string[]
}

/** 套餐选择卡(未传则不渲染) */
export interface VipPlansBlock {
  title: string
  options: VipPlanOption[]
  selectedId: string
  onSelect: (id: string) => void
  /**
   * 自动续费行(2026-11-14 收为可选)。
   * 为什么改:小程序 vip/details 是「一次性购买」语义,没有自动续费开关;
   * 若该行必填,无此能力的端只能传空标签,渲染出一条空行(观感事故),或干脆继续手抄整段。
   */
  autoRenewLabel?: string
  autoRenew?: boolean
  onToggleAutoRenew?: () => void
  manageLabel?: string
  onManage?: () => void
  memberDescTitle?: string
  memberDescText?: string
}

/** 底部购买栏(未传则不渲染) */
interface VipBuyBar {
  /** 缺省时只渲染按钮、不显示价格(加载中或尚未选档) */
  price?: number
  label: string
  onPress: () => void
}

/** 弹层支付方式行 */
interface VipOverlayMethod {
  id: string
  label: string
  /** 左侧圆形文字标(如“微”“付”) */
  badge: string
  active: boolean
  onPress: () => void
}

/** 弹层套餐摘要 */
interface VipOverlayPlan {
  name: string
  price: number
  period?: string
  originalPrice?: number
}

/**
 * 统一弹层(权益/介绍/确认/须知/支付方式/成功/支付确认)。
 * 只声明数据与回调,渲染由共享屏完成;未传则不渲染。
 */
interface VipOverlay {
  kind: 'intro' | 'confirm' | 'notice' | 'method' | 'success' | 'benefits' | 'payConfirm'
  title: string
  /** 正文行(intro/notice/success) */
  lines?: string[]
  plan?: VipOverlayPlan
  benefits?: VipBenefitCardItem[]
  /** 购买须知勾选 */
  agree?: { label: string; checked: boolean; onToggle: () => void }
  methods?: VipOverlayMethod[]
  primaryLabel: string
  onPrimary: () => void
  onClose?: () => void
}

/** VipScreen props */
export interface VipScreenProps {
  t: TFunction
  levels: VipLevelItem2[]
  membership: VipMembershipInfo | null
  loading: boolean
  refreshing: boolean
  error: string
  toast: string
  purchasingId: string | null
  onRefresh: () => void
  onPurchase: (level: VipLevelItem2) => void
  /**
   * 余额支付入口（可选）。缺省 ⇒ 不渲染第二枚按钮；小程序/会员中心零回归。
   * 传了就必须自己处理下单、扣款、失败提示与刷新，本组件只负责按钮态。
   */
  onBalancePurchase?: (level: VipLevelItem2) => void
  /** 余额支付在途的档位 id；与 purchasingId 分开，避免两枚按钮同时转圈 */
  balancePurchasingId?: string | null
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /**
   * 权益卡条目(可选)。有则渲染权益卡区(标题 vip.details.benefitsTitle + 逐条标题/副文案),
   * 无则保持原有等级列表结构不变 —— 全部可选是为 RN 现有调用点零回归。
   */
  benefitItems?: VipBenefitCardItem[]
  /** 宿主轻提示端口(展示字段 toast 与本回调无关,不得复用) */
  onToast: OnToast
  /** 头部展示的当前价格(元);缺省则不渲染 */
  headerPrice?: number
  /** 会员卡右上“等级介绍”入口;缺省则不渲染 */
  introduce?: { label: string; onPress: () => void }
  /** 特权列表;缺省则不渲染 */
  features?: VipFeatureItem[]
  /** 特权列表下方“查看全部权益”入口 */
  viewBenefits?: { label: string; onPress: () => void }
  /** 套餐选择/自动续费/会员说明卡;缺省则不渲染 */
  plans?: VipPlansBlock
  /** 顶部标题与说明横幅(可选);缺省则不渲染 */
  banner?: { title: string; description: string }
  /** 支付方式选择(可选);缺省则不渲染 */
  payMethodSection?: {
    title: string
    options: Array<{ value: string; label: string }>
    value: string
    onChange: (value: string) => void
  }
  /** 底部购买栏;缺省则不渲染 */
  buyBar?: VipBuyBar
  /** 统一弹层;缺省/null 则不渲染 */
  overlay?: VipOverlay | null
  /**
   * 企业版询价入口（可选）。传了才渲染「企业版 · 团队/席位方案」卡片，
   * 点击交给宿主打开企业版页；缺省 ⇒ 小程序/RN 现有布局零变化。
   */
  onOpenEnterprise?: () => void
}

/** 积分记录项(对齐 mobile-rn PointsRecordScreen PointsRecord) */
export type PointsRecordType = 'all' | 'earn' | 'spend'
export interface PointsRecordItem {
  id: string
  type: 'earn' | 'spend'
  source: string
  amount: number
  balanceAfter: number
  createdAt: string
}
export interface PointsRecordScreenProps {
  t: TFunction
  items: PointsRecordItem[]
  balance: number
  activeTab: PointsRecordType
  onSelectTab: (tab: PointsRecordType) => void
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 邀请信息(对齐 mobile-rn InviteScreen InviteInfo)
 *  inviteUrl 可选:现无任何端点下发邀请链接(/distribution/invite-info 也回 null),
 *  端上用 inviteCode 调 @ihui/shared 的 buildInviteRegisterUrl 拼 /sso/register?inviteCode=;
 *  无 inviteCode 时字段缺省,不造空串。 */
export interface InviteInfo {
  inviteCode: string
  inviteUrl?: string
  totalInvited: number
  totalReward: number
}
export interface InviteRecordItem {
  id: string
  nickname: string
  invitedAt: string
  /** 每条邀请的奖励:后端 /distribution/invited-users 不下发该字段 ⇒ 可选,缺失不渲染 */
  reward?: number
  /** 邀请状态:同上,不下发 ⇒ 可选,缺失不渲染徽章 */
  status?: 'pending' | 'completed'
}
export interface InviteScreenProps {
  t: TFunction
  info: InviteInfo | null
  records: InviteRecordItem[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onShare: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 关注/粉丝项(对齐 mobile-rn FollowScreen FollowUser) */
export type FollowTab = 'following' | 'fans'
export interface FollowUserItem {
  id: string
  nickname: string | null
  username: string
  avatar: string | null
  bio: string | null
  followedAt: string
}
export interface FollowScreenProps {
  t: TFunction
  items: FollowUserItem[]
  activeTab: FollowTab
  onSelectTab: (tab: FollowTab) => void
  loading: boolean
  refreshing: boolean
  loadingMore: boolean
  error: string
  onRefresh: () => void
  onLoadMore: () => void
  onUnfollow: (item: FollowUserItem) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /** 宿主导航端口(逻辑 target 由宿主映射;屏内不得直接调用平台导航) */
  onNavigate: OnNavigate
  /** 宿主轻提示端口(展示字段 toast 与本回调无关,不得复用) */
  onToast: OnToast
  /**
   * 列表顶部自定义区(可选,2026-11-14 增补)。承载搜索栏等页面级控件。
   * 为什么要有:小程序 following 页在 tab 之下有搜索框,共享屏没有该槽位 ⇒ 该端只能整页手抄。
   */
  renderListHeader?: () => ReactNode
  /** 空态下的主操作(可选;如「去发现更多」)。给了才渲染该按钮 */
  emptyAction?: { label: string; onPress: () => void } | null
  /** 空态文案覆盖(可选;如「未找到匹配用户」) */
  emptyLabel?: string
  /** 是否显示「没有更多了」尾部提示;默认 false */
  showNoMore?: boolean
  /**
   * 是否渲染 following/fans 双 tab(默认 true,2026-12-06 增补)。
   * Web 的「我的关注」是单列列表、没有粉丝页与分页,关掉 tab 才能无损收编,不用为了共享多造一个不存在的页签。
   */
  showTabs?: boolean
  /** 时间列文案格式化(可选;Web 用 Intl.DateTimeFormat 按 locale 出日期,不给则直出 item.followedAt) */
  metaOf?: (item: FollowUserItem) => string
  /** 空态下方自定义区(可选;Web 的 AiAssistButton 带诊断/计划两条腿,不是一句文案,故留渲染槽而非文案槽) */
  renderEmptyExtra?: () => ReactNode
  /** 空态 AI 出口(可选;接则空态渲染「问 AI」按钮,跳转由宿主注入) */
  askAiLabel?: string | false
  onAskAi?: () => void
}

// ============ 批次 26-28(2026-07-29):分销/考试/财务/首页/实名/推广/招募/推荐/团队/视频/权益(12 屏迁移自 mobile-rn) ============

/** 分销商品(平台注入,字段对齐 mobile-rn DistributionScreen Product) */
export interface DistributionProduct {
  id: string
  title: string
  commission: number
  salePrice: number
  sales: number
}

/**
 * 分销概览 — 对齐后端 GET /distribution/overview 真实返回。
 * 金额单位均为「分」(commission_flows.amount / withdrawalFlows.amount)。
 * 展示层兼容字段(commissionRate/withdrawMin/products)后端无对应数据源,
 * 保留为可选,共享屏缺省不渲染/按 0 处理(不伪造)。
 */
export interface DistributionInfo {
  /** 累计佣金(全部状态流水合计,分) */
  totalCommission: number
  /** 可提现余额(status=1 佣金 − 已提现 − 提现中,分) */
  availableCommission: number
  /** 待结算佣金(commission_flows.status=1,分) */
  pendingCommission: number
  /** 已提现(withdrawal_flows.status=2 累计,分) */
  withdrawnCommission: number
  inviteCode: string | null
  /** 分销等级(users.level 数字) */
  level: number
  /** 总邀请人数(users.parentId = 当前用户计数) */
  invitedCount: number
  /** 活跃邀请人数(邀请用户中 status=1 计数) */
  activeCount: number
  /** 推广订单数(commission_flows 去重非空 orderId;无订单数据时为 null) */
  orderCount: number | null
  /** 佣金率(后端无数据源,可选;共享屏无值时不渲染) */
  commissionRate?: number
  /** 最低提现(后端无数据源,可选;缺省按 0 处理) */
  withdrawMin?: number
  /** 推广商品(后端无数据源,可选;共享屏无值时不渲染列表) */
  products?: DistributionProduct[]
}

/** 分销总览卡(个人信息卡变体;两端传真值,缺省不渲染) */
export interface DistributionOverviewCard {
  avatar?: string | null
  nickname: string
  identity?: string
  companyName?: string
}

/** 收益卡 Tab(日/月/总;键值由宿主定义,共享屏只按 key 回传) */
export interface DistributionEarningsTab {
  key: string
  label: string
}

/** 收益卡数据列(tone 只映射既有语义色,不新增颜色档) */
export interface DistributionEarningsItem {
  label: string
  value: string
  /** 涉钱金额(单位:分)。传入时共享屏改用统一 MoneyNumberText 动效,value 仅作静态兜底 */
  valueCents?: number
  tone?: 'default' | 'primary' | 'warning'
}

/** 收益卡(日/月/总统计;两端传真值,缺省不渲染) */
export interface DistributionEarningsCard {
  tabs: DistributionEarningsTab[]
  activeTab: string
  onSelectTab: (key: string) => void
  items: DistributionEarningsItem[]
  /** 底排统计(对齐 RN EarningsStatisticsCard 的推广订单/团队新增/提现金额) */
  footerItems?: DistributionEarningsItem[]
}

/** 分佣浮标(注入回调;共享屏内不得出现平台导航/客服 API) */
export interface DistributionServiceFloat {
  amount: number
  label: string
  onPress: () => void
}

/**
 * 功能宫格条目(对齐 RN FunctionBlockColumn:图标 + 标题 + 可选描述 + 点击)。
 * 图标二选一:小程序传 CDN 图 `iconUrl`,RN 传 lucide 节点 `iconNode`;条目清单由宿主注入。
 */
export interface DistributionFunctionBlock {
  key: string
  label: string
  description?: string
  iconUrl?: string | null
  iconNode?: ReactNode
  onPress: () => void
}

/**
 * 分享二维码弹层(对齐 RN BottomPops 二维码弹层 + 小程序 dist-qrpop)。
 * 弹层壳由共享屏用平台无关的 Modal 渲染;二维码载体与分享入口由宿主注入
 * (小程序:后端图片 + 微信原生 open-type=share 按钮;RN:QRCode 节点 + Share API)。
 */
export interface DistributionQrSheet {
  visible: boolean
  title: string
  /** 小程序:后端返回的二维码图片 URL */
  imageUrl?: string | null
  /** RN:宿主注入的二维码节点(自带 ref,供保存相册截图) */
  qrNode?: ReactNode
  /** 无二维码时的占位文案 */
  emptyText?: string
  copyright?: string
  tips?: string[]
  /** 邀请链接文本;有值且传 onCopy 时可点击复制 */
  linkText?: string
  saveLabel: string
  savingLabel?: string
  saving?: boolean
  shareLabel?: string
  copyLabel?: string
  onClose: () => void
  onSave: () => void
  onShare?: () => void
  onCopy?: () => void
  /** 宿主注入的分享入口(小程序:微信原生 <Button openType="share">) */
  shareAction?: ReactNode
}

/** DistributionScreen props(注入式:wrapper 保留 API 调用 + Alert 弹窗) */
export interface DistributionScreenProps {
  t: TFunction
  info: DistributionInfo | null
  loading: boolean
  refreshing: boolean
  error: string
  withdrawing: boolean
  onRefresh: () => void
  onWithdraw: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /**
   * 分佣比例真值(可选,来自 GET /distribution/commission-rates 的 key→value)。
   * 缺省/空数组 ⇒ 共享屏渲染空态(earnCommission.rateEmpty),不由前端补默认档位。
   */
  rates?: { level: string; rate: string }[]
  /** 分销总览(可选;缺省不渲染) */
  overviewCard?: DistributionOverviewCard
  /** 收益卡(可选;缺省不渲染) */
  earningsCard?: DistributionEarningsCard
  /** 分佣浮标(可选;缺省不渲染;点击回调由宿主注入) */
  serviceFloat?: DistributionServiceFloat
  /** 功能宫格(可选;缺省不渲染;条目与图标由宿主注入) */
  functionBlocks?: DistributionFunctionBlock[]
  /** 分享二维码弹层(可选;缺省不渲染;二维码载体与分享入口由宿主注入) */
  qrSheet?: DistributionQrSheet
}

/** 首页推荐课程项(平台注入,字段对齐 mobile-rn HomeScreen Course 子集) */
export interface HomeRecommendItem {
  id: string
  title: string
  instructor: string
  level: string
  studentCount: number
  price: number
  isFree: boolean
  /** 封面图(对齐 Course.cover,轮播/课程卡展示;可空) */
  cover?: string | null
}

/** 首页直播预览项(平台注入,字段对齐 mobile-rn HomeScreen Live 子集) */
export interface HomeLiveItem {
  id: string
  title: string
  lecturerName?: string | null
  isLive: boolean
  startTimeText: string
}

/** 首页学习进度项(平台注入,字段对齐 mobile-rn HomeScreen StudyProgress 子集) */
export interface HomeProgressItem {
  courseId: string
  courseTitle?: string | null
  progress: number
  completedLessons: number
  totalLessons: number
}

/** 首页发现菜单项(平台注入,字段对齐 mobile-rn HomeScreen 菜单配置) */
export interface HomeMenuItem {
  key: string
  labelKey: string
  icon: AppIcon | string
}

/** HomeScreen props(注入式:wrapper 保留 useAuth/useNotificationStore/API 调用) */
export interface HomeScreenProps {
  t: TFunction
  userNickname: string
  connected: boolean
  unreadCount: number
  recommends: HomeRecommendItem[]
  lives: HomeLiveItem[]
  progress: HomeProgressItem[]
  menuItems: HomeMenuItem[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onOpenNotifications: () => void
  onPressProgress: (courseId: string) => void
  onPressLive: (id: string) => void
  onPressCourse: (id: string) => void
  onPressMenu: (key: string) => void
  onNavigateCourses: () => void
  onNavigateLives: () => void
  colorScheme?: 'light' | 'dark'
  /** 嵌进宿主滚动容器时不再创建第二层 ScrollView(避免嵌套滚动/滚动回弹) */
  embedded?: boolean
  /** 把「发现」宫格移到学习进度之前,首屏优先给高频入口 */
  discoverFirst?: boolean
  /** 「发现」宫格之后的宿主插槽(轮播/推荐卡等,embedded 场景使用) */
  afterDiscover?: ReactNode
}

/** 推广状态(active/inactive) */
export type PromoteStatus = 'active' | 'inactive'

/** 推广信息汇总(平台注入,字段对齐 mobile-rn PromoteScreen Info) */
export interface PromoteInfo {
  referralCode: string
  referralLink: string
  inviteCount: number
  activeCount: number
  totalEarnings: number
  pendingEarnings: number
  rules: string[]
}

/** 推广邀请记录(平台注入,字段对齐 mobile-rn PromoteScreen InviteRecord) */
export interface PromoteInviteRecord {
  id: string
  nickname: string
  joinDate: string
  contribution: number
  status: PromoteStatus
}

/** PromoteScreen props(平台无关,wrapper 注入数据+回调) */
export interface PromoteScreenProps {
  t: TFunction
  info: PromoteInfo | null
  records: PromoteInviteRecord[]
  loading: boolean
  refreshing: boolean
  error: string
  copied: boolean
  onRefresh: () => void
  onCopy: () => void
  onShare: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** PromotionScreen props(平台无关,wrapper 注入数据+回调) */
export interface PromotionScreenProps {
  t: TFunction
  items: PromotionCoupon[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onUse: (item: PromotionCoupon) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 招聘职位分类(all/tech/product/design/ops) */
export type RecruitmentCategory = 'all' | 'tech' | 'product' | 'design' | 'ops'

/** 招聘职位(平台注入,字段对齐 mobile-rn RecruitmentScreen Job) */
export interface RecruitmentJob {
  id: string
  position: string
  company: string
  salary: string
  location: string
  category: Exclude<RecruitmentCategory, 'all'>
  tags: string[]
  experience: string
  education: string
  description: string
  requirements: string[]
}

/** RecruitmentScreen props(平台无关,wrapper 注入数据+回调) */
export interface RecruitmentScreenProps {
  t: TFunction
  jobs: RecruitmentJob[]
  activeTab: RecruitmentCategory
  appliedIds: ReadonlySet<string>
  selected: RecruitmentJob | null
  loading: boolean
  error: string
  onSelectTab: (tab: RecruitmentCategory) => void
  onSelectJob: (job: RecruitmentJob | null) => void
  onApply: (job: RecruitmentJob) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 推荐人信息(平台注入,字段对齐 mobile-rn ReferrerScreen Info) */
export interface ReferrerInfo {
  referrerName: string | null
  referrerCode: string | null
  /**
   * 我的邀请码(可选,2026-12-06 增补):Web 推荐人页有这一行,
   * 共享屏此前不展示 ⇒ 该页只能整页手抄。给了才渲染。
   */
  ownCode?: string | null
}

/** ReferrerScreen props(平台无关,wrapper 注入数据+回调) */
export interface ReferrerScreenProps {
  t: TFunction
  info: ReferrerInfo | null
  code: string
  loading: boolean
  submitting: boolean
  error: string
  success: string
  onCodeChange: (text: string) => void
  onSubmit: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /** 「我的邀请码」标签(可选,与 info.ownCode 成对给才渲染;屏内不硬编码文案) */
  ownCodeLabel?: string
  /** 加载失败重试(可选,与 retryLabel 成对给才渲染错误卡;info 缺省时才出现,不干扰绑定失败文案) */
  onRetry?: () => void
  retryLabel?: string
}

/** 团队成员状态 */
export type TeamMemberStatus = 'active' | 'inactive'

/** 成员关系(direct/indirect) */
export type TeamRelation = 'direct' | 'indirect'

/** 团队 tab(all/direct/indirect) */
export type TeamTab = (typeof TEAM_TABS)[number]

/** 团队统计(平台注入,字段对齐 mobile-rn TeamScreen Stats) */
export interface TeamStats {
  totalMembers: number
  /** 本月新增(compact 布局第二列;全量布局不展示) */
  monthNew?: number
  /** 全量布局专用;compact 变体不注入 ⇒ 共享屏不渲染该列 */
  activeMembers?: number
  directCount?: number
  indirectCount?: number
  totalContribution: number
}

/** 团队成员(平台注入,字段对齐 mobile-rn TeamScreen Member) */
export interface TeamMember {
  id: string
  nickname: string
  avatar: string | null
  level: number
  joinDate: string
  contribution: number
  /** 缺字段则不渲染状态徽标(不造假) */
  status?: TeamMemberStatus
  /** 缺字段则不渲染关系徽标(不造假) */
  relation?: TeamRelation
  /** 成交额(可选;仅 memberMetrics 模式下渲染,缺省按 0) */
  transactionVolume?: number
  /** 获取佣金(可选;分,缺省回退 contribution 以兼容旧注入方) */
  commission?: number
  /** 成交订单数(可选;仅 memberMetrics 模式下渲染,缺省按 0) */
  orderNum?: number
  /** 邀请时间展示文本(可选;仅 memberMetrics 模式下渲染,缺省不补) */
  createdAtLabel?: string
}

/**
 * 分销层级树节点(平台注入,字段对齐 api-client DistributionTreeNode;
 * 后端递归最多 3 层,顶层 level=1)
 */
export interface TeamTreeNode {
  id: string
  username: string
  nickname: string | null
  avatar: string | null
  createdAt: string
  level: number
  children?: TeamTreeNode[]
}

/** TeamScreen props(平台无关,wrapper 注入数据+回调) */
export interface TeamScreenProps {
  t: TFunction
  /** 统计卡;显式 undefined/null 表示不渲染(小程序薄壳用) */
  stats?: TeamStats | null
  /** 顶部摘要行标签(可选;如「团队总人数:」,不传不渲染) */
  summaryLabel?: string
  /** 顶部摘要行数值(可选;与 summaryLabel 成对出现) */
  summaryValue?: string | number
  members: TeamMember[]
  activeTab: TeamTab
  loading: boolean
  refreshing: boolean
  error: string
  /** 屏内自身的「重试」入口(与层级树重试 onRetryTree 分开;不传则错误态不给重试键) */
  onRetry?: () => void
  onSelectTab: (tab: TeamTab) => void
  onRefresh: () => void
  onBack: () => void
  /** 点击成员卡片跳转详情(可选,不传则卡片不可点击) */
  onPressMember?: (memberId: string) => void
  /** 搜索关键词(对齐 Uniapp distribution_personnel_list InputArea「搜索我的团友」;不传则隐藏搜索框) */
  keyword?: string
  /** 搜索关键词变更回调(由 wrapper 注入 state) */
  onKeywordChange?: (keyword: string) => void
  /**
   * 分销层级树(可选;未登录/无数据源时不传 ⇒ 不渲染树区块;
   * 传空数组表示已登录但无下级,渲染空态)
   */
  tree?: TeamTreeNode[]
  /** 层级树加载中(可选) */
  treeLoading?: boolean
  /** 层级树拉取失败(可选;失败只影响树区块,不动统计区与成员列表) */
  treeFailed?: boolean
  /** 后端下发的最深层级(可选,仅用于标题右侧层级提示) */
  treeTotalLevels?: number
  /** 层级树失败重试回调(可选,不传则不渲染重试按钮) */
  onRetryTree?: () => void
  /** 统计卡布局:full=4 列 + 贡献盒(默认);compact=3 列(总人数/本月新增/总贡献) */
  statsLayout?: 'full' | 'compact'
  /** compact 三列标签(wrapper 注入 i18n;不传则用 team.* 键兜底) */
  compactStatsLabels?: {
    totalMembers: string
    monthNew: string
    totalContribution: string
  }
  /** 是否渲染 header(默认 true) */
  showHeader?: boolean
  /** 是否渲染 tab 栏(默认 true) */
  showTabs?: boolean
  /** 成员列表上方分区标题(可选,不传不渲染) */
  listTitle?: string
  /** 触底加载更多(可选,不传不挂 onEndReached) */
  onEndReached?: () => void
  /** 正在加载更多(可选) */
  loadingMore?: boolean
  /** 是否还有更多(可选;false + footerNoMoreText ⇒ 渲染「没有更多」) */
  hasMore?: boolean
  /** 加载更多文案(可选) */
  footerLoadingText?: string
  /** 无更多文案(可选) */
  footerNoMoreText?: string
  /** 空态标题覆盖(可选,默认 t('team.empty')) */
  emptyText?: string
  /** 空态 AI 出口(可选;接则空态渲染「问 AI」按钮,跳转由宿主注入) */
  askAiLabel?: string | false
  onAskAi?: () => void
  /** 层级树节点点击回调(可选,不传则节点不可点击) */
  onPressTreeMember?: (memberId: string) => void
  /**
   * 排序/日期筛选选项(可选;有值时在页头右侧渲染唯一分类组件 CategoryMenu,
   * 把「成交订单数/邀请时间」合并为单轴选择,不替代 all/direct/indirect 关系页签)。
   */
  sortBar?: {
    orderLabel: string
    dateLabel: string
    active: 'orderNum' | 'date'
    dateValue?: string
    onSelectOrder: () => void
  }
  /** 日期筛选选项(可选;宿主已算好的 YYYY-MM-DD 列表,作为页头 CategoryMenu 的日期分类项) */
  dateOptions?: string[]
  /** 选中日期回调(可选;传空串表示清除日期筛选) */
  onSelectDate?: (date: string) => void
  /**
   * 成员卡指标文案(可选;有值时昵称下改渲染成交额/佣金/订单数/邀请时间 + 查看下级)。
   * 未传时保持原 joinDate + level 两行,RN 视觉不变。
   */
  memberMetrics?: {
    transactionVolume: string
    commission: string
    orderNum: string
    joinTime: string
    viewSubordinates: string
  }
  /** 是否在头像左上角渲染名次徽标(可选;默认 false,RN 视觉不变) */
  showRankBadge?: boolean
  colorScheme?: 'light' | 'dark'
}

/** VIP 权益条目(平台注入,字段对齐 mobile-rn VipBenefitScreen Item) */
export interface VipBenefitItem {
  id: string
  name: string
  desc: string
  /** 等级徽标文案;缺省(小程序端 GET /member/benefits 无 level 字段)则不渲染徽标 */
  level?: string
  /** 文字类图标(emoji/短字符);与 iconUri 互斥,均缺省时不渲染图标 */
  icon?: string
  /** 图片类图标地址(小程序端后端会返回图片路径);与 icon 互斥 */
  iconUri?: string
}

/** 特权页入口种类 */
type VipBenefitEntryKind = 'level' | 'trader' | 'privateAdvisory'

/** 特权页入口卡片 */
export interface VipBenefitEntry {
  id: VipBenefitEntryKind
  label: string
  /** 图标组件;缺省由共享屏按 id 兜底 */
  icon?: AppIcon
  onPress: () => void
}

/** 特权页头部等级信息 */
export interface VipBenefitHeaderInfo {
  levelName: string
  isOpened: boolean
  /** 顶部标题;缺省用 vipBenefit.title */
  title?: string
  /** 已开通时的到期文案(未传则显示 activateHint) */
  expireText?: string
  /** 未开通提示 */
  activateHint?: string
}

/** 权益矩阵行 */
export interface VipBenefitMatrixRow {
  id: string
  label: string
  values: string[]
}

/** 特权页弹层(内容 + 回调;只传一个) */
export type VipBenefitPopup =
  | {
      kind: 'matrix'
      title: string
      primaryLabel: string
      onPrimary: () => void
      onClose: () => void
      columns: string[]
      rows: VipBenefitMatrixRow[]
      desc?: string
      /** 高亮列下标(0 起) */
      highlightColumn?: number
    }
  | {
      kind: 'benefits'
      title: string
      primaryLabel: string
      onPrimary: () => void
      onClose: () => void
      intro?: string
      items: string[]
    }

/** VipBenefitScreen props(平台无关,wrapper 注入数据+回调) */
export interface VipBenefitScreenProps {
  t: TFunction
  items: VipBenefitItem[]
  loading: boolean
  error: string
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /** 头部等级徽标/到期提示;缺省则不渲染 */
  header?: VipBenefitHeaderInfo
  /** 3 个入口卡片;缺省则不渲染 */
  entries?: VipBenefitEntry[]
  /** 矩阵/权益弹层;缺省/null 则不渲染 */
  popup?: VipBenefitPopup | null
  /** 底部升级按钮;缺省则不渲染 */
  upgrade?: { label: string; onPress: () => void }
}

/** 团队成员详情 props(批次 34 2026-08-15 建,2026-08-21 扩展 loading/error/onRetry + member 可空) */
export interface TeamDetailScreenProps {
  t: TFunction
  onBack: () => void
  member: {
    id: string
    nickname: string
    phone: string
    avatar: string | null
    joinedAt: string
    transactionVolume: number
    commission: number
    orderNum: number
  } | null
  loading?: boolean
  error?: string
  onRetry?: () => void
  onContact: () => void
  onViewOrders: () => void
  colorScheme?: 'light' | 'dark'
}

/**
 * 排行榜详情 props(批次 34 建,2026-08-21 用户化):
 * 列表页为 users 积分排行(/ranking),详情页对齐原版"列表页透传"模式,
 * detail 改用户维度(积分/学习时长/等级),替代原模型形态(organization/attention/context)。
 */
export interface RankingDetailScreenProps {
  t: TFunction
  onBack: () => void
  detail: {
    avatar: string | null
    title: string
    rank: number
    points: number
    /** 学习时长(小时);后端无该字段时不传 ⇒ 共享屏不渲染该指标(不拿 0 冒充) */
    studyHours?: number
    /** 等级;取不到时不传 ⇒ 共享屏不渲染等级行 */
    level?: number
  }
  history: Array<{ id: string; title: string; createdAt: number }>
  drawerVisible: boolean
  onDrawerVisibleChange: (v: boolean) => void
  onNavigate: (tab: string) => void
  onNavigateCompany: () => void
  onClaimFree: () => void
  onCreateNewChat: () => void
  onSelectConversation: (id: string) => void
  onDeleteConversation: (id: string) => void
  onOpenSettings: () => void
  onOpenMessages: () => void
  onGoHome: () => void
  colorScheme?: 'light' | 'dark'
}

/** 分销订单列表 Screen Props */
export interface DistributionOrderListScreenProps {
  t: TFunction
  orders: {
    id: string
    orderId: string
    /** 对外展示的订单号;缺省时回落到 orderId */
    orderNo?: string
    userNickname: string
    orderAmount: number
    commissionAmount: number
    rate: number
    createdAt: string
    status: string
  }[]
  keyword: string
  activeTab: string
  loading: boolean
  loadingMore: boolean
  hasMore: boolean
  /** 取数失败文案;非空时优先于空态渲染,避免把接口失败伪装成"暂无数据" */
  errorText?: string
  /** 错误态里的重试出口 */
  onRetry?: () => void
  onSearch: () => void
  onKeywordChange: (keyword: string) => void
  onTabChange: (tab: string) => void
  onEndReached: () => void
  onBack: () => void
  /** 条目点击回带订单号;缺省时不渲染点击面(纯浏览态) */
  onPressItem?: (orderId: string) => void
  colorScheme?: 'light' | 'dark'
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
