// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * packages/types/src/app.ts 的业务域拆分产物之一 —— 本文件承载「commerce」域。
 *
 * 拆分原因:原 app.ts 单文件行数已超架构契约表对受管模块的单文件上限(config/architecture-policy.yaml
 * 的 contract-file-lines / C1),按业务域拆多入口是既定出路(EX-C2-1 的理由原文即此)。
 * 公开导出面由 ./app.ts 这个 barrel 用 export * 原样递出,与拆分前逐名等值 —— 消费端不得因此改动。
 * 要加类型请加到对应域文件;不要让类型回到 app.ts(app.ts 只允许再导出)。
 */

import type { ReactNode } from 'react'
import type { TFunction } from './app-shared.js'

/**
 * 订单状态(用户端共享屏展示子集,与后端 /api/orders 契约对齐)。
 *
 * 注意:admin-types.ts 的 `OrderStatus` 是后台完整状态机(7 值含 refunding/failed),
 * 此处 `AppOrderStatus` 是用户端展示子集(含 shipped 实物发货),两者语义不同,
 * 故加 `App` 前缀避免 `export *` 冲突。
 */
export type AppOrderStatus =
  'pending' | 'paid' | 'shipped' | 'completed' | 'cancelled' | 'refunded' | string

/** 订单 Tab */
export type OrderTab = 'all' | 'pending' | 'paid' | 'shipped' | 'completed' | string

/** 订单列表项(平台注入,字段对齐 mobile-rn OrderScreen Order) */
export interface OrderItem {
  id: string
  orderNo: string
  title: string
  /** 商品图 URL,有值则卡片渲染 130×130 圆角图 */
  image?: string
  /**
   * 实付金额(元)。`null` = 这枚订单**没有金额可显示**,共享屏据此渲染 `—` 占位;
   * 不得用 0 冒充"没有金额" —— 屏幕上读起来就是"免费"。
   */
  amount: number | null
  status: AppOrderStatus
  createdAt: string
}

/** Order 屏 props */
export interface OrderScreenProps {
  t: TFunction
  items: OrderItem[]
  /** 当前激活 tab */
  activeTab: OrderTab
  /** tab 切换回调,平台注入重新拉取逻辑 */
  onSelectTab: (tab: OrderTab) => void
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  /** 点击订单卡片回调,平台注入导航跳转 */
  onPressItem: (item: OrderItem) => void
  onBack: () => void
  /** 已解析配色方案,驱动 tokens 明暗;默认 'light' */
  colorScheme?: 'light' | 'dark'
  /** 空态 AI 出口(可选;接则空态渲染「问 AI」按钮,跳转由宿主注入) */
  askAiLabel?: string | false
  onAskAi?: () => void
}

/** 智汇值账户（平台注入，与 @ihui/api-client ZhihuiValueAccount 同源；金额单位一律「分」，1 智汇值 = 100 分） */
export interface WalletBalance {
  /** 永久余额（分） */
  balanceCents: number
  /** 今日赠送剩余（分） */
  dailyCents: number
  /** 预扣占用（分） */
  reservedCents: number
  /** 提现冻结（分） */
  frozenCents: number
  /** 可用智汇值（分）= 永久余额 + 今日赠送 − 预扣 */
  availableCents: number
  /** 累计获得（分） */
  totalEarnedCents: number
  /** 累计消耗（分） */
  totalSpentCents: number
  /** 等级 */
  level: number
  experience: number
  commissionTotalCents: number
  withdrawableCents: number
  withdrawalPendingCents: number
  withdrawnCents: number
}

/**
 * 统一账户总览：把钱包余额之外的佣金/提现口径并入同一视图。
 *
 * 金额单位与后端一致，全部为「分」；共享屏统一用 formatPrice 转元展示。
 * - commissionTotalCents：历史已发放佣金总额（status=1）
 * - withdrawableCents：当前可提现佣金（佣金总额 - 在途/已完成提现毛额）
 * - withdrawalPendingCents：审核中 + 处理中的提现金额
 * - withdrawnCents：已完成提现金额
 */
export interface WalletOverview {
  commissionTotalCents: number
  withdrawableCents: number
  withdrawalPendingCents: number
  withdrawnCents: number
}

/** 钱包记录类型(与后端 /api/wallet/records 契约对齐) */
export type WalletRecordType =
  'recharge' | 'withdraw' | 'consume' | 'refund' | 'commission' | string

/** 钱包记录列表项(平台注入) */
export interface WalletRecordItem {
  id: string
  amount: number
  balanceAfter: number
  type: WalletRecordType
  status: string
  payMethod: string | null
  remark: string | null
  createdAt: string
}

/** 智汇值流水行（平台注入；金额单位「分」，有符号；时间为平台格式化好的文本） */
export interface WalletFlowItem {
  id: string
  /** 业务来源（机器可读） */
  source: string
  /** 业务来源中文名（平台注入，用于显示） */
  sourceLabel: string
  /** 变动金额（分，有符号：入账为正、出账为负） */
  amountCents: number
  /** 变动后余额（分） */
  balanceAfterCents: number
  description: string | null
  /** 平台格式化好的流水时间文本 */
  createdAtText: string
}

/** 资金流水分区状态;undefined 整体不传 ⇒ 保持旧行为(不渲染该分区) */
export interface WalletFlowsState {
  items: WalletFlowItem[]
  total: number
  /** 首屏/重试加载中 */
  loading?: boolean
  /** 加载更多进行中(防重复请求) */
  loadingMore?: boolean
  /** 非空 ⇒ 仅该分区渲染错误 + 重试,不影响余额卡片 */
  error?: string
  /** true ⇒ 未登录:不渲染列表,显示占位文案 + 登录入口 */
  loginRequired?: boolean
}

/** Wallet 屏 props */
export interface WalletScreenProps {
  t: TFunction
  balance: WalletBalance | null
  loading: boolean
  error: string
  onRefresh: () => void
  /** 点击充值/提现/收益明细等操作回调,平台注入导航跳转 */
  onAction?: (action: 'recharge' | 'withdraw' | 'income') => void
  onBack: () => void
  /** 已解析配色方案,驱动 tokens 明暗;默认 'light' */
  colorScheme?: 'light' | 'dark'
  /** 统一账户总览;undefined/null ⇒ 不渲染(旧行为) */
  overview?: WalletOverview | null
  /** 资金流水分区;undefined ⇒ 不渲染(旧行为) */
  flows?: WalletFlowsState
  /** 流水首屏/重试失败后的重试回调;undefined ⇒ 分区只显示错误文本 */
  onRetryFlows?: () => void
  /** 加载更多回调;undefined ⇒ 隐藏加载更多按钮 */
  onLoadMoreFlows?: () => void
  /** 未登录流水分区内的登录入口回调;undefined ⇒ 只显示占位文案 */
  onLogin?: () => void
  /** 契约别名:登录门(等价 flows.loginRequired) */
  loginRequired?: boolean
  /** 契约别名:登录占位文案(默认 wallet.loginRequiredHint) */
  loginRequiredText?: string
  /** 契约别名:请求下一页(未传 onLoadMoreFlows 时生效,page 从 1 起) */
  onFlowsPageChange?: (page: number) => void
  /** 契约别名:流水重试(未传 onRetryFlows 时生效) */
  onRetry?: () => void
}

/** 退款状态(用户端共享屏展示子集,与后端 /api/refund 契约对齐)。
 * 注意:admin-types.ts 的 `RefundStatus` 是后台完整状态机,此处 `AppRefundStatus` 是用户端展示子集,
 * 加 `App` 前缀避免 `export *` 冲突(同 `AppOrderStatus` 模式)。
 */
export type AppRefundStatus = 'pending' | 'approved' | 'rejected' | 'refunded' | string

/** 退款历史列表项(平台注入,字段对齐 mobile-rn RefundHistoryScreen Item) */
export interface RefundHistoryItem {
  id: string
  amount: number
  status: AppRefundStatus
  reason: string
  createdAt: string
}

/** RefundHistory 屏 props */
export interface RefundHistoryScreenProps {
  t: TFunction
  items: RefundHistoryItem[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  /** 点击退款卡片回调,平台注入导航跳转 */
  onPressItem: (item: RefundHistoryItem) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 退款详情(平台注入,字段对齐 mobile-rn RefundDetailScreen Detail) */
export interface RefundDetailItem {
  id: string
  orderNo: string
  amount: number
  status: string
  reason: string
  createdAt: string
}

/** RefundDetail 屏 props */
export interface RefundDetailScreenProps {
  t: TFunction
  item: RefundDetailItem | null
  loading: boolean
  error: string
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 订单详情(平台注入,字段对齐 mobile-rn OrderDetailScreen OrderDetail) */
export interface OrderDetailItem {
  id: string
  orderNo: string
  amount: number
  status: string
  productName: string
  createdAt: string
  paidAt?: string
}

/** OrderDetail 屏 props */
export interface OrderDetailScreenProps {
  t: TFunction
  item: OrderDetailItem | null
  loading: boolean
  error: string
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** WithdrawScreen props(表单屏,状态由 wrapper 管理,共享层只负责渲染) */
export interface WithdrawMethodOption {
  id: string
  label: string
  icon?: string
}

/** 提现页可选的已绑定银行卡（只暴露掩码，完整卡号由服务端按 id 解密）。 */
export interface WithdrawBankCardOption {
  id: string
  label: string
  isDefault?: boolean
}

/** 提现屏文案覆盖(web/小程序注入 i18n;未传时回落到既有 key) */
export interface WithdrawScreenTexts {
  title?: string
  back?: string
  availableBalance?: string
  amountLabel?: string
  amountPlaceholder?: string
  methodLabel?: string
  accountLabel?: string
  accountPlaceholder?: string
  bankCardLabel?: string
  bankCardPlaceholder?: string
  fillAll?: string
  records?: string
  submit?: string
  submitting?: string
  feeHint?: string
}

export interface WithdrawScreenProps {
  t: TFunction
  amount: string
  /** RN 走银行卡号输入;web/小程序改传 accountInfo */
  bankCardId?: string
  loading: boolean
  /** 字段级/本地校验错误(共享屏用 FieldError 就近展示) */
  error: string
  /** 非阻断请求/网络失败(统一走顶部 ErrorToast 滑下提示;小程序/Web 可暂不传) */
  toastError?: string
  success: string
  onAmountChange: (text: string) => void
  onBankCardIdChange?: (text: string) => void
  onSubmit: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /** 到账方式选择(web/小程序注入);未注入时保留单独银行卡输入(RN) */
  methods?: WithdrawMethodOption[]
  method?: string
  onMethodChange?: (id: string) => void
  /**
   * 已绑定银行卡选择(web 注入)：选中后提交 bankCardId，由服务端按 id 解密完整卡号，
   * 客户端不再需要手输完整卡号；未注入时保持原 accountInfo 输入。
   */
  bankCards?: WithdrawBankCardOption[]
  selectedBankCardId?: string
  onSelectBankCard?: (id: string) => void
  /** 第三方账户(微信/支付宝/银行卡),与 methods 搭配 */
  accountInfo?: string
  onAccountInfoChange?: (text: string) => void
  onFillAll?: () => void
  recordsLabel?: string
  onRecords?: () => void
  texts?: WithdrawScreenTexts
  submitting?: boolean
  /**
   * 提现汇总三卡(可选,2026-12-06 增补)。
   * Web 页在余额卡下有「累计提现 / 处理中 / 已完成」三块统计,共享屏此前只有余额卡 ⇒ 该页收编会丢三卡。
   */
  stats?: WithdrawStatsItem[]
  /** 汇总区小标题(可选;与 stats 成对给才渲染该区) */
  statsTitle?: string
}

/** 提现汇总单卡(宿主已格式化好金额文本) */
export interface WithdrawStatsItem {
  label: string
  value: string
}

/** 批次 10(2026-07-29):订单日志/订单跟踪/课程章节/学习进度 */

/** 订单日志项(平台注入,字段对齐 mobile-rn OrderLogScreen Item) */
export interface OrderLogItem {
  id: string
  action: string
  operator: string
  time: string
  note: string
}

/** OrderLogScreen props */
export interface OrderLogScreenProps {
  t: TFunction
  items: OrderLogItem[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 订单跟踪项(平台注入,字段对齐 mobile-rn OrderTrackScreen Item) */
export interface OrderTrackItem {
  id: string
  status: string
  time: string
  location: string
  desc: string
}

/** OrderTrackScreen props */
export interface OrderTrackScreenProps {
  t: TFunction
  items: OrderTrackItem[]
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 优惠券状态 */
export type CouponStatus = 'available' | 'used' | 'expired' | string

/** 优惠券列表项(平台注入,字段对齐 mobile-rn CouponScreen CouponItem) */
export interface CouponItem {
  id: string
  name: string
  amount: number
  minSpend: number
  validUntil: string
  status: CouponStatus
}

/** CouponScreen props */
export interface CouponScreenProps {
  t: TFunction
  items: CouponItem[]
  activeTab: CouponStatus
  onSelectTab: (tab: CouponStatus) => void
  loading: boolean
  refreshing: boolean
  error: string
  onRefresh: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /**
   * 「立即使用」可用券的交互出口(2026-10-28 补,小程序 member/coupon 页迁壳的缺口)。
   * **可选且不默认渲染**:宿主不传 ⇒ RN 现状零变化;传入 ⇒ 可用券卡片出现「立即使用」按钮。
   * 文案走共享键 coupon.use(宿主词包须有 use/useHint/couponCenter 五语言值)。
   */
  onUseCoupon?: (item: CouponItem) => void
  /** 底部「领券中心」入口(宿主传入才渲染;小程序侧跳 pages/member/coupon-list,RN 暂无对应页则不传)。 */
  onOpenCouponCenter?: () => void
}

/** 收益记录(对齐 mobile-rn IncomeScreen CommissionItem) */
export interface IncomeCommissionItem {
  id: string
  title: string
  amount: number
  time: string
  settled: boolean
  /** 关联订单号(复制按钮用;后端无订单数据时为 undefined) */
  orderId?: string
  /** 是否取消结算(后端无该状态时为 undefined,与 settled=false 的待结算区分) */
  cancelled?: boolean
}
export interface IncomeData {
  /** 累计收益(overview.totalCommission,分) */
  totalEarnings: number
  /** 今日收益(day-month-summary daySummary 今日合计,分) */
  todayCommission: number
  /** 可提现余额(overview.availableCommission,分) */
  balance: number
  /** 待结算佣金(overview.pendingCommission,分) */
  pendingCommission: number
  /** 已提现(overview.withdrawnCommission,分) */
  withdrawnCommission: number
  list: IncomeCommissionItem[]
}
export interface IncomeScreenProps {
  t: TFunction
  data: IncomeData
  loading: boolean
  error: string
  onWithdraw: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 模型收益 Tab key(全部/待结算/已结算) */
export type ModelIncomeTab = 'all' | 'pending' | 'settled' | string

/** 模型收益列表项(平台注入,字段对齐 mobile-rn ModelIncomeScreen CommissionRecord) */
export interface ModelIncomeItem {
  id: string
  /** 订单号(平台只回流水号时由流水号顶替;缺省则不渲染订单行) */
  orderId?: string
  /** 结算状态(原始 status 字段,'settled'/'2' 视为已结算;缺省不渲染状态徽标) */
  status?: string
  /** 已格式化的时间文案;缺省不渲染时间行 */
  createdAt?: string
  /** 结算对象昵称;缺省不渲染头像/昵称块 */
  userNickname?: string
  /** 订单金额;平台无此字段时省略,不补 0(缺省不渲染订单金额) */
  orderAmount?: number
  /** 佣金费率(百分比);平台无此列时省略,不补 0 */
  rate?: number
  /** 本次结算佣金金额;平台无此字段时省略,不补 0(缺省不渲染金额) */
  commissionAmount?: number
}

/** 模型收益概要(平台注入,字段对齐 @ihui/api-client CommissionOverview + DayMonthSummary) */
export interface ModelIncomeSummary {
  /** 累计收益 */
  totalCommission: number
  /** 可提现 */
  availableCommission: number
  /** 已提现 */
  withdrawnCommission: number
  /** 待结算 */
  pendingCommission: number
  /** 今日收益 */
  day: number
}

/** ModelIncomeScreen props */
export interface ModelIncomeScreenProps {
  t: TFunction
  items: ModelIncomeItem[]
  summary: ModelIncomeSummary | null
  loading: boolean
  refreshing: boolean
  error: string
  activeTab: ModelIncomeTab
  onSelectTab: (tab: ModelIncomeTab) => void
  onRefresh: () => void
  /** 提现弹窗可见性(wrapper 控制) */
  showWithdrawModal: boolean
  onOpenWithdraw: () => void
  onCloseWithdraw: () => void
  onConfirmWithdraw: () => void
  /** 提现按钮置灰(可提现额为 0 时为 true,点击不再打开弹窗;缺省 false 与旧行为一致) */
  withdrawDisabled?: boolean
  /** 触底续取下一页中(列表尾部显示"加载中…") */
  loadingMore?: boolean
  /** 是否还有下一页(壳按 total 算出;false 且已有数据时列表尾部显示"没有更多了") */
  hasMore?: boolean
  /** 触底回调:壳负责向后端取下一页并追加 */
  onLoadMore?: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** Token 记录 Tab key(全部/消耗/充值) */
export type TokenRecordType = 'all' | 'cost' | 'recharge' | string

/** Token 余额(平台注入,字段对齐 @ihui/api-client TokenBalance,补充 frozen 占位) */
export interface TokenValueBalance {
  /** 可用算力 */
  balance: number
  /** 冻结(TokenBalance API 不返回,占位 0) */
  frozen: number
  /** 累计消耗 */
  totalUsed: number
}

/** Token 流水记录项(平台注入,合并消耗 + 充值,字段对齐 mobile-rn TokenValueScreen Record) */
export interface TokenValueRecord {
  id: string
  type: 'cost' | 'recharge'
  title: string
  /** 金额(消耗为负,充值为正) */
  amount: number
  /** 已格式化的时间文本 */
  time: string
}

/** Token 充值套餐(产品配置,静态前端数据,字段对齐 mobile-rn TokenValueScreen Package) */
export interface TokenValuePackage {
  id: string
  tokens: number
  price: number
  bonus: number
  popular?: boolean
}

/** TokenValueScreen props */
export interface TokenValueScreenProps {
  t: TFunction
  /** 记录时间范围/自定义区间的筛选槽:渲染在「交易记录」标题之上(平台注入,壳层不再外挂到页头之上) */
  filtersSlot?: ReactNode
  balance: TokenValueBalance | null
  records: TokenValueRecord[]
  loading: boolean
  refreshing: boolean
  error: string
  activeTab: TokenRecordType
  onSelectTab: (tab: TokenRecordType) => void
  onRefresh: () => void
  /** 点击充值套餐回调,平台注入支付确认(Alert/弹窗/导航) */
  onRecharge: (pkg: TokenValuePackage) => void
  onBack: () => void
  /** 列表触底回调(平台请求下一页;不传则不分页) */
  onLoadMore?: () => void
  /** 正在加载下一页 */
  loadingMore?: boolean
  /** 是否还有下一页(undefined=未知,不渲染结束提示) */
  hasMore?: boolean
  colorScheme?: 'light' | 'dark'
}

/** 财务汇总(平台注入,字段对齐 mobile-rn FinanceScreen FinanceSummary) */
export interface FinanceSummary {
  balance: number
  todayIncome: number
  totalIncome: number
  totalExpense: number
}

/** FinanceScreen props(注入式:wrapper 保留 API 调用) */
export interface FinanceScreenProps {
  t: TFunction
  summary: FinanceSummary | null
  loading: boolean
  error: string
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

/** 优惠券状态(available/used/expired) */
export type PromotionCouponStatus = 'available' | 'used' | 'expired'

/** 优惠券条目(平台注入,字段对齐 mobile-rn PromotionScreen Coupon) */
export interface PromotionCoupon {
  id: string
  name: string
  amount: number
  minSpend: number
  expireDate: string
  status: PromotionCouponStatus
}

export interface TopupFailScreenProps {
  t: TFunction
  reason?: string
  onRetry: () => void
  onContactService?: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

export interface TopupSuccessScreenProps {
  t: TFunction
  amount: number
  orderId: string
  time?: string
  onViewOrder?: () => void
  onGoHome?: () => void
  faqItems?: readonly string[]
  onFaqVisibleChange?: (v: boolean) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /** 可选:页头标题(缺省「充值结果」);showBack=false 时不渲染页头 */
  title?: string
  /** 可选:成功文案下的副标题 */
  subtitle?: string
  /** 可选:成功文案下方的提示条(如「会员权益已激活」) */
  notice?: string
  /** 可选:信息行(缺省按 amount/orderId/time 渲染充值三行);带 onPress 时整行可点(如复制订单号) */
  rows?: readonly { label: string; value: string; onPress?: () => void }[]
  /** 可选:次/主按钮文案(缺省「查看订单」「返回首页」) */
  secondaryLabel?: string
  primaryLabel?: string
  /** 可选:按钮下方入口卡(如「分享好友赚佣金」) */
  footerLink?: { title: string; desc: string; onPress: () => void }
  /** 可选:是否渲染顶部返回(缺省 true) */
  showBack?: boolean
}

export interface EarnCommissionScreenProps {
  t: TFunction
  onBack: () => void
  overview: { totalCommission: number; invitedCount: number; pendingCommission?: number } | null
  onOpenVip: () => void
  /** 邀请码(与 web commission/plan 同一枚 overview.inviteCode);为空则隐藏邀请卡 */
  inviteCode?: string
  /** 邀请链接:由后端按 @ihui/shared 的 buildInviteRegisterPath 统一下发 /sso/register?inviteCode=... */
  inviteUrl?: string
  /** 复制邀请链接;不传则不渲染复制钮 */
  onCopyInvite?: (url: string) => void
  colorScheme?: 'light' | 'dark'
  /**
   * 分佣比例真值(可选,来自 GET /distribution/commission-rates 的 key→value)。
   * 缺省/空数组 ⇒ 共享屏渲染空态(earnCommission.rateEmpty),不由前端补默认档位。
   */
  rates?: { level: string; rate: string; desc?: string }[]
  /** 首屏加载中(overview 尚未回来时展示共享骨架,不得把 null 当 0 收益渲染) */
  loading?: boolean
  /** 首屏加载失败(与 overview 同空时走共享 ErrorState,保留返回与标题) */
  error?: string | null
  /** 错误态重试回调 */
  onRetry?: () => void
}

/** 充值 Screen Props */
export interface AppTopupUserInfo {
  avatar?: string
  nickname?: string
  subtitle?: string
}

export interface AppTopupRateTier {
  key: string
  label: string
  tokens: number
}

/** 充值屏文案覆盖(web/小程序注入 i18n;未传时回落到既有中文) */
export interface AppTopupScreenTexts {
  title?: string
  balanceLabel?: string
  amountTitle?: string
  rateTitle?: string
  customPlaceholder?: string
  methodTitle?: string
  submit?: string
  submitting?: string
  introTitle?: string
  introBody?: string
  gotIt?: string
  guest?: string
}

export interface AppTopupScreenProps {
  t: TFunction
  selectedId: string
  customAmount: string
  payMethod: string
  /** 账户余额(分);未传时共享屏不渲染余额卡 */
  balance?: number
  refreshing: boolean
  introVisible: boolean
  /** 当前用户档位,用于高亮对应充值比例(normal 普通 / vip 会员 / trader 操盘手;trader 由 AuthUser.identityType === 'trader' 判定) */
  userTier: 'normal' | 'vip' | 'trader'
  amountOptions: { id: string; amount: number; label: string }[]
  payMethods: { id: string; label: string; icon?: string }[]
  onSelectAmount: (id: string) => void
  onCustomAmountChange: (text: string) => void
  onSelectPayMethod: (id: string) => void
  onRefresh: () => void
  onSubmit: () => void
  onCloseIntro: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
  /** 用户资料卡(web/小程序注入);未传时不渲染 */
  user?: AppTopupUserInfo
  /** 充值比例档位覆盖;未传时用共享屏默认三档 */
  rateTiers?: AppTopupRateTier[]
  /** 提交中态(禁用按钮 + 文案) */
  submitting?: boolean
  /** 文案覆盖(i18n) */
  texts?: AppTopupScreenTexts
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
