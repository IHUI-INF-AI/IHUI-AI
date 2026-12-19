// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 盈利模式单一真相源。
 *
 * 约束（改价/加品必须先过这里）：
 * - 1 积分 = 1 分钱，积分成本按“零售价 / 3”估算；实际模型成本由 llm-points-pricing 兜底。
 * - 任何在售商品必须有正价、可计算毛利、不得写“无限/不限量”。
 * - 会员费只买“权益 + 点数”，不买无限算力；点数用完按量续购。
 * - 永久档不再新增；创始会员是 3 年期限，不是终身。
 */

export type MonetizationProductKind = 'free' | 'subscription' | 'service' | 'credits' | 'enterprise'
export type MonetizationProductStatus = 'active' | 'founding' | 'internal' | 'retired'
export type BillingPeriod = 'once' | 'month' | 'year' | '3year'
export type PointsPeriod = 'month' | 'year' | 'term'
/** 自助下单 / 人工签约 / 先联系再报价；不能让服务包直接走 VIP 自助支付。 */
export type PurchaseMode = 'self_serve' | 'manual' | 'contact'

export interface MonetizationProduct {
  /** 对外稳定 ID，不随价格调整而改名。 */
  id: string
  name: string
  kind: MonetizationProductKind
  status: MonetizationProductStatus
  purchaseMode: PurchaseMode
  /** 实付价，单位分。 */
  priceCents: number
  billingPeriod: BillingPeriod
  /** 权益有效期；服务包按交付周期。 */
  durationDays?: number
  /** 计费月数，用来算点数成本；月付=1，年付=12，三年=36。 */
  billingMonths?: number
  /** 本周期随商品发放的积分；服务包/年卡可一次性发放。 */
  pointsIncluded?: number
  pointsPeriod?: PointsPeriod
  /** 人工交付、审核、客服等非 AI 成本，单位分。 */
  deliveryCostCents?: number
  /** 一句话卖给谁。 */
  target: string
  /** 一句话承诺，必须可验收。 */
  promise: string
  deliverables: string[]
  /** 对外展示的硬限制；不得写“无限”。 */
  limits?: Record<string, string | number | boolean>
  /** 首次购买折扣（基点，2000 = 八折）；仅点数包等续购入口使用。 */
  firstPurchaseDiscountBps?: number
  /** 到期续费折扣（基点，1500 = 八五折）；仅订阅类使用。 */
  renewalDiscountBps?: number
  badge?: string
}

/**
 * 当前在售货架。价格单位全部是分。
 *
 * 设计口径：
 * - 免费版只做体验，不承诺商用交付。
 * - 创作者版是主力走量款，年付比月付省约 15%。
 * - 专业版卖给“靠 AI 吃饭”的个人与小团队。
 * - 操盘手/企业版卖结果与服务，不卖模型调用次数。
 * - 点数包是续购入口，永远不卖“无限”。
 */
export const MONETIZATION_PRODUCTS: readonly MonetizationProduct[] = [
  {
    id: 'free',
    purchaseMode: 'self_serve',
    name: '免费体验',
    kind: 'free',
    status: 'active',
    priceCents: 0,
    billingPeriod: 'once',
    pointsIncluded: 100,
    pointsPeriod: 'month',
    target: '第一次接触、只想验证效果的人',
    promise: '不付费也能跑通一次完整创作',
    deliverables: ['每日体验智汇值', '基础模型', '社区支持'],
    limits: { dailyPoints: 100, customAgents: 1, knowledgeBases: 1 },
  },
  {
    id: 'creator_trial_monthly',
    purchaseMode: 'self_serve',
    name: '创作者版 · 体验月',
    kind: 'subscription',
    status: 'active',
    priceCents: 1990,
    billingPeriod: 'month',
    durationDays: 30,
    billingMonths: 1,
    pointsIncluded: 500,
    pointsPeriod: 'month',
    target: '第一次付费、想花小钱验证产能的人',
    promise: '首月 ¥19.9 用满 30 天创作者权益，每人限一次',
    deliverables: [
      '30 天创作者版权益',
      '500 智汇值（一次性到账）',
      '每天 100 智汇值赠送额度',
      '20 个自定义智能体',
      '模板库与商用授权',
    ],
    limits: {
      monthlyPoints: 500,
      customAgents: 20,
      concurrency: 3,
      dailyPoints: 100,
      oncePerUser: true,
    },
    badge: '新客体验',
  },
  {
    id: 'creator_monthly',
    purchaseMode: 'self_serve',
    name: '创作者版 · 月付',
    kind: 'subscription',
    status: 'active',
    priceCents: 6900,
    billingPeriod: 'month',
    durationDays: 30,
    billingMonths: 1,
    pointsIncluded: 2000,
    pointsPeriod: 'month',
    target: '自媒体、口播、短视频、图文创作者',
    promise: '每月稳定产出 30 条口播稿、100 张封面，含 20 个智能体与模板库',
    deliverables: [
      '每月 2,000 智汇值',
      '每天 100 智汇值赠送额度',
      '20 个自定义智能体',
      '口播/封面/标题模板库',
      '商用授权（可对外接单）',
      '创作者社群',
    ],
    limits: { monthlyPoints: 2000, customAgents: 20, concurrency: 3, dailyPoints: 100 },
  },
  {
    id: 'creator_annual',
    purchaseMode: 'self_serve',
    name: '创作者版 · 年付',
    kind: 'subscription',
    status: 'active',
    priceCents: 69900,
    billingPeriod: 'year',
    durationDays: 365,
    billingMonths: 12,
    pointsIncluded: 24000,
    pointsPeriod: 'year',
    target: '已经稳定更新、要把 AI 当生产工具的人',
    promise: '全年 360 条口播稿的产能，折合每月 30 条，年付省 16%',
    deliverables: [
      '全年 24,000 智汇值（一次性到账）',
      '20 个自定义智能体',
      '模板库全年更新',
      '商用授权（可对外接单）',
      '1 次账号诊断',
    ],
    limits: { annualPoints: 24000, customAgents: 20, concurrency: 5, dailyPoints: 100 },
    badge: '主力款',
    renewalDiscountBps: 1500,
  },
  {
    id: 'pro_monthly',
    purchaseMode: 'self_serve',
    name: '专业版 · 月付',
    kind: 'subscription',
    // 2026-12-14 恢复上架：69 到 699 跨 10 倍无台阶，专业月付正是中间主力档，
    // 对标 Kimi Pro ¥199 / 豆包加强档 ¥200。此前因"生产库无对应档位"下架，现已补齐。
    status: 'active',
    priceCents: 19900,
    billingPeriod: 'month',
    durationDays: 30,
    billingMonths: 1,
    pointsIncluded: 6000,
    pointsPeriod: 'month',
    target: '一人公司、小团队、代运营从业者',
    promise: '每月 6,000 智汇值，覆盖多账号矩阵的日常产出',
    deliverables: [
      '每月 6,000 智汇值',
      '50 个自定义智能体',
      '多账号内容矩阵',
      '批量导出',
      '优先客服',
    ],
    limits: { monthlyPoints: 6000, customAgents: 50, concurrency: 5, dailyPoints: 300 },
  },
  {
    id: 'pro_annual',
    purchaseMode: 'self_serve',
    name: '专业版 · 年付',
    kind: 'subscription',
    status: 'active',
    priceCents: 169900,
    billingPeriod: 'year',
    durationDays: 365,
    billingMonths: 12,
    pointsIncluded: 72000,
    pointsPeriod: 'year',
    target: '把 AI 当生产线的个人与小团队',
    promise: '每月 6,000 智汇值产能，够 3 个账号矩阵日更，年付省 29%',
    deliverables: [
      '全年 72,000 智汇值（一次性到账）',
      '50 个自定义智能体',
      '多账号内容矩阵',
      '批量导出与团队协作',
      '2 次深度诊断',
    ],
    limits: { annualPoints: 72000, customAgents: 50, concurrency: 8, dailyPoints: 300 },
    badge: '最超值',
    renewalDiscountBps: 1500,
  },
  {
    id: 'content_pack',
    // 2026-12-14 恢复上架（李总拍板"按结果卖"）：改走询价（contact），不开放自助付款。
    // 立因：代做靠人工排期，先收钱后排队会埋退款纠纷；现在入口在 /vip/enterprise，
    // 客户留需求 → 确认档期与交付清单 → 再付款，每月限 5 席，卖的是结果不是工具。
    purchaseMode: 'contact',
    name: '内容代做包',
    kind: 'service',
    status: 'active',
    priceCents: 29900,
    billingPeriod: 'month',
    durationDays: 30,
    pointsIncluded: 5000,
    pointsPeriod: 'month',
    deliveryCostCents: 10000,
    target: '没时间自己写、要先看到结果的老板与商家',
    promise: '一个月交付 30 条口播脚本、50 张封面、10 条切片',
    deliverables: [
      '30 条口播脚本',
      '50 张封面/配图',
      '10 条短视频切片',
      '2 次修改',
      '每月 1 次选题会',
    ],
    limits: { scripts: 30, covers: 50, clips: 10, revisions: 2, slotsPerMonth: 5 },
    badge: '先看结果',
  },
  {
    id: 'operator_annual',
    purchaseMode: 'self_serve',
    name: '操盘手 · 年付',
    kind: 'service',
    status: 'retired',
    priceCents: 398000,
    billingPeriod: 'year',
    durationDays: 365,
    billingMonths: 12,
    pointsIncluded: 144000,
    pointsPeriod: 'year',
    deliveryCostCents: 80000,
    target: '有项目、有团队、要搭建内容获客系统的操盘手',
    promise: '12 次周诊断(付款后 7 天内首次) + 1 个定制智能体 + 分销资格',
    deliverables: ['全年 144,000 智汇值', '12 次周诊断', '1 个定制智能体', '分销资格', '小班陪跑'],
    limits: { weeklyDiagnostics: 12, customAgents: 1, seatsPerCohort: 10, dailyPoints: 500 },
    badge: '限量 10 席',
    renewalDiscountBps: 1500,
  },
  {
    id: 'enterprise_annual',
    purchaseMode: 'contact',
    name: '企业版 · 年付',
    kind: 'enterprise',
    status: 'active',
    priceCents: 1980000,
    billingPeriod: 'year',
    durationDays: 365,
    billingMonths: 12,
    pointsIncluded: 360000,
    pointsPeriod: 'year',
    deliveryCostCents: 300000,
    target: '需要多人协作、私有知识库与交付保障的企业',
    promise: '5 个席位、私有知识库、专属交付群',
    deliverables: ['全年 360,000 智汇值', '5 个席位', '私有知识库', '专属交付群', '季度业务复盘'],
    limits: { seats: 5, privateKnowledgeBases: 1, quarterlyReviews: 4, dailyPoints: 500 },
  },
  {
    // 2026-12-12 立（李总拍板）：私有化部署授权。卖点不是"更多点数"，是"整套系统归你"——
    // 数据不出自己的服务器、源码可改、不被平台限流或改价。走询价（contact），不做自助下单：
    // 部署本来就要人工对接环境，直接收钱再谈会埋退款纠纷。锚点 = Dify Cloud 专业版 $590/年。
    id: 'private_deploy',
    purchaseMode: 'contact',
    name: '私有化部署授权',
    kind: 'service',
    status: 'active',
    priceCents: 398000,
    billingPeriod: 'year',
    durationDays: 365,
    billingMonths: 12,
    deliveryCostCents: 198000,
    target: '数据敏感、要自己掌控整套系统的内容团队与工作室',
    promise: '整套系统部署到您自己的服务器，数据不出门，含部署协助与全年更新',
    deliverables: [
      '整套系统源码与部署包（Web/API/手机端/桌面端）',
      '一台服务器远程部署协助',
      '全年版本更新',
      '1 次上线陪跑',
      '工作日邮件/微信支持',
    ],
    limits: { seats: 20, deployments: 1 },
    badge: '数据不出门',
  },
  {
    id: 'founder_3y',
    purchaseMode: 'self_serve',
    name: '创始会员 · 3 年',
    kind: 'subscription',
    status: 'retired',
    priceCents: 198000,
    billingPeriod: '3year',
    durationDays: 1095,
    billingMonths: 36,
    pointsIncluded: 54000,
    pointsPeriod: 'term',
    target: '愿意长期同行、参与产品共建的早期用户',
    promise: '3 年权益 + 54,000 智汇值，限 100 席，到期可续',
    deliverables: [
      '3 年创作者版权益',
      '54,000 智汇值（一次性到账）',
      '创始会员标识',
      '产品共建群',
      '续费同价锁定',
    ],
    limits: { seats: 100, termYears: 3, dailyPoints: 100 },
    badge: '限 100 席',
    renewalDiscountBps: 1500,
  },
  {
    id: 'credits_1000',
    purchaseMode: 'self_serve',
    name: '智汇值包 · 1,000 智汇值',
    kind: 'credits',
    status: 'active',
    priceCents: 1990,
    billingPeriod: 'once',
    pointsIncluded: 1000,
    pointsPeriod: 'term',
    target: '智汇值用完、临时加量的人',
    promise: '1,000 智汇值，按量续购，不过期',
    deliverables: ['1,000 智汇值', '所有已开通模型可用', '智汇值不过期'],
    limits: { points: 1000 },
  },
  {
    id: 'credits_5000',
    purchaseMode: 'self_serve',
    name: '智汇值包 · 5,000 智汇值',
    kind: 'credits',
    status: 'active',
    priceCents: 8900,
    billingPeriod: 'once',
    pointsIncluded: 5000,
    pointsPeriod: 'term',
    target: '每周稳定产出、想把单点成本摊薄的人',
    promise: '5,000 智汇值，折合每千智汇值 17.80 元，不过期',
    deliverables: ['5,000 智汇值', '所有已开通模型可用', '智汇值不过期'],
    limits: { points: 5000 },
    badge: '省 10%',
    firstPurchaseDiscountBps: 2000,
  },
  {
    id: 'credits_20000',
    purchaseMode: 'self_serve',
    name: '智汇值包 · 20,000 智汇值',
    kind: 'credits',
    status: 'active',
    priceCents: 29900,
    billingPeriod: 'once',
    pointsIncluded: 20000,
    pointsPeriod: 'term',
    target: '多账号矩阵、团队共用的高频用户',
    promise: '20,000 智汇值，折合每千智汇值 14.95 元，不过期',
    deliverables: ['20,000 智汇值', '所有已开通模型可用', '智汇值不过期'],
    limits: { points: 20000 },
    badge: '最划算',
    firstPurchaseDiscountBps: 2000,
  },
  {
    id: 'credits_50000',
    purchaseMode: 'self_serve',
    name: '智汇值包 · 50,000 智汇值',
    kind: 'credits',
    status: 'active',
    priceCents: 59900,
    billingPeriod: 'once',
    pointsIncluded: 50000,
    pointsPeriod: 'term',
    target: '工作室、代运营团队与企业采购',
    promise: '50,000 智汇值，折合每千智汇值 11.98 元，不过期',
    deliverables: ['50,000 智汇值', '所有已开通模型可用', '智汇值不过期'],
    limits: { points: 50000 },
    badge: '企业首选',
    firstPurchaseDiscountBps: 2000,
  },
]

export const ACTIVE_MONETIZATION_PRODUCTS = MONETIZATION_PRODUCTS.filter(
  (product) => product.status === 'active' || product.status === 'founding',
)

/** 各品类最低毛利线，单位基点（10000 = 100%）。 */
export const MIN_GROSS_MARGIN_BPS: Record<MonetizationProductKind, number> = {
  free: 0,
  subscription: 6000,
  service: 4500,
  credits: 5000,
  enterprise: 6000,
}

/**
 * 估算履约成本（分）。
 * 点数成本按 3 倍加价反推：1 点零售价 1 分，平台成本约 1/3 分。
 */
export function estimateProductCostCents(product: MonetizationProduct): number {
  const points = product.pointsIncluded ?? 0
  const months =
    product.billingMonths ??
    (product.durationDays ? Math.max(1, Math.round(product.durationDays / 30)) : 1)
  const pointCost = Math.ceil((points / 3) * (product.pointsPeriod === 'month' ? months : 1))
  return pointCost + (product.deliveryCostCents ?? 0)
}

/** 毛利率，单位基点；价格为 0 时返回 0，不伪造无限毛利。 */
export function grossMarginBps(product: MonetizationProduct): number {
  if (product.priceCents <= 0) return 0
  const cost = estimateProductCostCents(product)
  return Math.floor(((product.priceCents - cost) / product.priceCents) * 10000)
}

export function passesMarginFloor(product: MonetizationProduct): boolean {
  if (product.kind === 'free') return true
  return grossMarginBps(product) >= MIN_GROSS_MARGIN_BPS[product.kind]
}

/**
 * 首单与续费折扣判定（纯函数，支付侧与展示侧共用同一口径）。
 * - 点数包：从未购买过该档 → 首单折扣
 * - 订阅/服务型长周期：有历史同档订阅 → 续费折扣
 * - 其余情况不打折，避免折扣外溢。
 */
export function resolvePurchaseDiscountBps(input: {
  kind: MonetizationProductKind
  firstPurchaseDiscountBps?: number
  renewalDiscountBps?: number
  hasPriorPurchase: boolean
  isRenewal: boolean
}): number {
  if (input.kind === 'credits' && !input.hasPriorPurchase) {
    return input.firstPurchaseDiscountBps ?? 0
  }
  if ((input.kind === 'subscription' || input.kind === 'service') && input.isRenewal) {
    return input.renewalDiscountBps ?? 0
  }
  return 0
}

/** 按基点折算应付金额，向下取整到分，最低 1 分；上限一万基点（不打折）。 */
export function applyDiscountCents(priceCents: number, discountBps: number): number {
  if (priceCents <= 0) return 0
  if (discountBps <= 0) return priceCents
  const bps = Math.min(discountBps, 10000)
  return Math.max(1, Math.floor((priceCents * (10000 - bps)) / 10000))
}

/**
 * 分销佣金率（基点）。按商品类型分档，是渠道成本的唯一真相源。
 * 订阅类走量、毛利厚但需要持续服务，百分之十五；
 * 点数类复购频繁、毛利薄，百分之十；
 * 服务类依赖人工交付，百分之二十但仅首单结算。
 */
export const DISTRIBUTION_COMMISSION_BPS: Record<MonetizationProductKind, number> = {
  free: 0,
  subscription: 1500,
  credits: 1000,
  service: 2000,
  enterprise: 2000,
}

/** 佣金基数按实付金额计算，佣金向下取整到分；实付为零或免费版不产生佣金。 */
export function computeCommissionCents(paidCents: number, kind: MonetizationProductKind): number {
  if (paidCents <= 0) return 0
  const bps = DISTRIBUTION_COMMISSION_BPS[kind] ?? 0
  if (bps <= 0) return 0
  return Math.floor((paidCents * bps) / 10000)
}

/** 推广码字符集：去掉 0/O/1/I/L 等易混淆字符，便于用户口述与手输。 */
export const REFERRAL_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'

/** 推广码定长八位，与字符集一起构成校验口径。 */
export const REFERRAL_CODE_LENGTH = 8

/** 由种子（通常是推广人账号标识）生成确定性推广码，同一输入恒得同一码，方便复现与对账。 */
export function generateReferralCode(seed: string, length = REFERRAL_CODE_LENGTH): string {
  if (!seed) throw new Error('推广码种子不能为空')
  if (length <= 0 || length > 16) throw new Error('推广码长度必须在 1 到 16 之间')
  let out = ''
  for (let i = 0; i < length; i += 1) {
    let h = 0x811c9dc5
    const chunk = `${seed}:${i}`
    for (let j = 0; j < chunk.length; j += 1) {
      h ^= chunk.charCodeAt(j)
      h = Math.imul(h, 0x01000193)
    }
    out += REFERRAL_CODE_ALPHABET[(h >>> 0) % REFERRAL_CODE_ALPHABET.length]
  }
  return out
}

/** 归一化推广码：去空白、转大写；长度或字符越界返回 null。 */
export function normalizeReferralCode(raw: string | null | undefined): string | null {
  if (!raw) return null
  const code = raw.trim().toUpperCase()
  if (code.length !== REFERRAL_CODE_LENGTH) return null
  for (const ch of code) {
    if (!REFERRAL_CODE_ALPHABET.includes(ch)) return null
  }
  return code
}

/** 归因四态：正常归属、自购拒结、非首单拒结、码不合法。 */
export type ReferralAttribution =
  'attributed' | 'self_purchase' | 'not_first_order' | 'invalid_code'
/**
 * 判定一笔订单能否记归因并产生佣金。自购一律拒结，只在买家首笔付费订单上归属，
 * 保证推广人不能靠反复给自己下单套利。
 */
export function resolveReferralAttribution(params: {
  buyerUserId: string
  referrerUserId: string | null | undefined
  code: string | null | undefined
  hasPriorPaidOrder: boolean
}): ReferralAttribution {
  if (!normalizeReferralCode(params.code)) return 'invalid_code'
  if (!params.referrerUserId) return 'invalid_code'
  if (params.referrerUserId === params.buyerUserId) return 'self_purchase'
  if (params.hasPriorPaidOrder) return 'not_first_order'
  return 'attributed'
}

/** 佣金结算周期：付款满七天且未退款才可结算，给退款留出窗口。 */
export const COMMISSION_SETTLE_DAYS = 7

/** 最低结算门槛：满一百元才发起结算，低于门槛累计到下期。 */
export const COMMISSION_MIN_PAYOUT_CENTS = 10000

/** 判定某笔佣金是否已过结算等待期。 */
export function isCommissionMature(
  createdAt: Date,
  now: Date = new Date(),
  days: number = COMMISSION_SETTLE_DAYS,
): boolean {
  if (days < 0) return false
  const ms = days * 24 * 60 * 60 * 1000
  return now.getTime() - createdAt.getTime() >= ms
}

/**
 * 可结算金额：只算「待结算且已过等待期」的佣金，合计不足门槛则返回 0（累计到下期）。
 * 已结算与已冲销的不参与，避免重复结算或把冲销的钱算进来。
 */
export function computeSettleableCents(
  rows: Array<{ status: string; commissionCents: number; createdAt: Date }>,
  now: Date = new Date(),
): number {
  let total = 0
  for (const row of rows) {
    if (row.status !== 'pending') continue
    if (!isCommissionMature(row.createdAt, now)) continue
    if (row.commissionCents <= 0) continue
    total += row.commissionCents
  }
  return total >= COMMISSION_MIN_PAYOUT_CENTS ? total : 0
}

export interface PublicMonetizationProduct {
  id: string
  name: string
  kind: MonetizationProductKind
  purchaseMode: PurchaseMode
  priceCents: number
  billingPeriod: BillingPeriod
  durationDays?: number
  pointsIncluded?: number
  pointsPeriod?: PointsPeriod
  target: string
  promise: string
  deliverables: string[]
  limits?: Record<string, string | number | boolean>
  firstPurchaseDiscountBps?: number
  renewalDiscountBps?: number
  badge?: string
}

/** 公开面只给用户该看的，不带成本、毛利、交付成本。 */
export function toPublicProduct(product: MonetizationProduct): PublicMonetizationProduct {
  return {
    id: product.id,
    name: product.name,
    kind: product.kind,
    purchaseMode: product.purchaseMode,
    priceCents: product.priceCents,
    billingPeriod: product.billingPeriod,
    durationDays: product.durationDays,
    pointsIncluded: product.pointsIncluded,
    pointsPeriod: product.pointsPeriod,
    target: product.target,
    promise: product.promise,
    deliverables: product.deliverables,
    limits: product.limits,
    firstPurchaseDiscountBps: product.firstPurchaseDiscountBps,
    renewalDiscountBps: product.renewalDiscountBps,
    badge: product.badge,
  }
}

export function findMonetizationProduct(id: string): MonetizationProduct | undefined {
  return MONETIZATION_PRODUCTS.find((product) => product.id === id)
}

/**
 * 判据：某个 VIP 档位是否属于 catalog 已下架（retired）的商品。
 *
 * 立因（2026-12-11 实测）：生产 `vip_levels` 表里创始会员 3 年、操盘手年付、专业版月付
 * 三档的 status 仍是 1，`/api/vip/levels` 照旧返回、下单接口也放行，而 catalog 早已把它们
 * 标成 retired —— 售卖页会出现三组互相踩踏的价格锚点。判据只认 catalog（货架单源），
 * 「价格 + 周期」同时相等才算同一件商品；DB 里的 status 不作为真相。
 *
 * 后端在 `/vip/levels`、`/vip/purchase`、`/vip/order` 三处共用它，前端售卖页也用它过滤
 * 展示，全仓只此一份实现（AGENTS §0.6 单一真相源）。
 */
export function isRetiredCatalogOffer(offer: { price: number; durationDays: number }): boolean {
  return MONETIZATION_PRODUCTS.some(
    (product) =>
      product.status === 'retired' &&
      product.priceCents === offer.price &&
      product.durationDays === offer.durationDays,
  )
}

/**
 * 按「售价 + 有效期」反查限量商品。
 * VIP 下单只带 vipLevelId，不带 catalog productId；席位上限必须在同一处目录源上判定，
 * 不能在路由里另写一份 100/10 的魔法数字。
 *
 * 2026-12-08 恢复：该函数随 `ffcb4033a`(席位硬限制) 引入，
 * 后被 `928cf7e9a`「主仓在飞开发并入 main」覆盖丢失，导致 API 启动即 SyntaxError。
 */
export function findSeatLimitedProductByOffer(offer: {
  priceCents: number
  durationDays?: number
}): MonetizationProduct | undefined {
  return MONETIZATION_PRODUCTS.find((product) => {
    if (product.status !== 'active' && product.status !== 'founding') return false
    if (product.purchaseMode !== 'self_serve') return false
    if (product.priceCents !== offer.priceCents) return false
    if (product.durationDays !== offer.durationDays) return false
    const seats = product.limits?.seats
    return typeof seats === 'number' && Number.isInteger(seats) && seats > 0
  })
}

/** 续费提醒提前量：到期前七天开始提示，正好覆盖一周的决策窗口。 */
export const RENEWAL_REMINDER_DAYS = 7

export type RenewalReminderState = 'not_due' | 'due_soon' | 'expired'

export interface RenewalReminder {
  state: RenewalReminderState
  daysLeft: number
  discountBps: number
}

const MS_PER_DAY = 86400000

/**
 * 判定某个订阅此刻该不该提醒续费。
 * 到期前七天内算 due_soon，已过期算 expired，其余 not_due；
 * 折扣只取该商品登记的续费折扣，没登记就是零，不凭空造优惠。
 */
export function resolveRenewalReminder(input: {
  expiresAt: Date
  now?: Date
  renewalDiscountBps?: number
}): RenewalReminder {
  const now = input.now ?? new Date()
  const discountBps = input.renewalDiscountBps ?? 0
  const diffMs = input.expiresAt.getTime() - now.getTime()
  if (diffMs <= 0) {
    return { state: 'expired', daysLeft: 0, discountBps }
  }
  const daysLeft = Math.ceil(diffMs / MS_PER_DAY)
  return {
    state: daysLeft <= RENEWAL_REMINDER_DAYS ? 'due_soon' : 'not_due',
    daysLeft,
    discountBps,
  }
}

/** 转化漏斗五层，顺序即漏斗顺序：曝光 → 详情 → 下单 → 支付成功 → 权益激活。 */
export const FUNNEL_STAGES = ['exposure', 'detail', 'order', 'paid', 'activated'] as const

export type FunnelStage = (typeof FUNNEL_STAGES)[number]

export function isFunnelStage(value: string): value is FunnelStage {
  return (FUNNEL_STAGES as readonly string[]).includes(value)
}

const FUNNEL_STAGE_ALIASES: Record<string, FunnelStage> = {
  impression: 'exposure',
  view: 'exposure',
  vip_view: 'exposure',
  vip_detail: 'detail',
  vip_order: 'order',
  payment_success: 'paid',
  activate: 'activated',
}

/**
 * 把来源事件名归一到五层。认不出的一律返回 null 由调用方拒收，
 * 绝不静默塞进某一层——归错层比不收更糟，它会让漏斗数据说谎。
 */
export function resolveFunnelStage(raw: string): FunnelStage | null {
  const key = raw.trim().toLowerCase()
  if (isFunnelStage(key)) return key
  return FUNNEL_STAGE_ALIASES[key] ?? null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
