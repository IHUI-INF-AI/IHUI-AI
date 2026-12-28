// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  ACTIVE_MONETIZATION_PRODUCTS,
  COMMISSION_MIN_PAYOUT_CENTS,
  COMMISSION_SETTLE_DAYS,
  DISTRIBUTION_COMMISSION_BPS,
  MIN_GROSS_MARGIN_BPS,
  MONETIZATION_PRODUCTS,
  REFERRAL_CODE_ALPHABET,
  REFERRAL_CODE_LENGTH,
  applyDiscountCents,
  computeCommissionCents,
  computeSettleableCents,
  estimateProductCostCents,
  generateReferralCode,
  grossMarginBps,
  isCommissionMature,
  normalizeReferralCode,
  passesMarginFloor,
  resolvePurchaseDiscountBps,
  resolveReferralAttribution,
  resolveRenewalReminder,
  resolveFunnelStage,
  toPublicProduct,
} from '../monetization'

describe('盈利模式商品目录的硬约束', () => {
  it('在售商品必须有正价，免费版除外', () => {
    for (const product of ACTIVE_MONETIZATION_PRODUCTS) {
      if (product.kind === 'free') {
        expect(product.priceCents, `${product.name} 免费版不应标价`).toBe(0)
        continue
      }
      expect(product.priceCents, `${product.name} 必须有正价`).toBeGreaterThan(0)
    }
  })

  it('不允许一元测试档、终身承诺与无限用量', () => {
    for (const product of MONETIZATION_PRODUCTS) {
      expect(product.priceCents, `${product.name} 不允许一分钱占位价`).not.toBe(1)
      expect(product.name).not.toMatch(/永久|终身/)
      expect(product.promise).not.toMatch(/无限|不限量|终身/)
      expect(product.deliverables.join(' ')).not.toMatch(/无限|不限量|终身/)
      if (product.limits) {
        expect(JSON.stringify(product.limits)).not.toMatch(/unlimited|infinite/i)
      }
    }
  })

  it('面向用户的点数口径统一称智汇值', () => {
    for (const product of MONETIZATION_PRODUCTS) {
      const visible = [
        product.name,
        product.promise,
        product.target,
        ...product.deliverables,
      ].join(' ')
      expect(visible, `${product.id} 仍残留旧积分口径`).not.toMatch(/算力包|算力点|点数|积分/)
    }
  })

  it('每个付费商品都过品类毛利线', () => {
    for (const product of ACTIVE_MONETIZATION_PRODUCTS) {
      if (product.kind === 'free') continue
      expect(
        passesMarginFloor(product),
        `${product.name} 毛利 ${grossMarginBps(product) / 100}% 低于下限 ${
          MIN_GROSS_MARGIN_BPS[product.kind] / 100
        }%`,
      ).toBe(true)
    }
  })

  it('年付必须比按月付满 12 个月便宜，且不是假折扣', () => {
    const monthly = MONETIZATION_PRODUCTS.find((product) => product.id === 'creator_monthly')
    const annual = MONETIZATION_PRODUCTS.find((product) => product.id === 'creator_annual')
    expect(monthly && annual).toBeTruthy()
    if (!monthly || !annual) return
    const annualFullPrice = monthly.priceCents * 12
    expect(annual.priceCents).toBeLessThan(annualFullPrice)
    expect(annual.priceCents / annualFullPrice).toBeGreaterThan(0.7)
  })

  it('付费会员写清点数（人工交付服务除外），且成本低于售价', () => {
    for (const product of ACTIVE_MONETIZATION_PRODUCTS) {
      if (product.kind === 'free' || product.kind === 'credits') continue
      if (product.kind === 'subscription' || product.kind === 'enterprise') {
        expect(product.pointsIncluded, `${product.name} 必须写清随赠点数`).toBeGreaterThan(0)
      }
      // 2026-12-13 service 类豁免点数:私有化部署(private_deploy)卖的是人工交付的一次性部署,
      // 不按点数计费 ⇒ 硬要求它写点数等于为过门编一个不存在的计价模型。
      // 成本线对每一枚付费商品仍然要过(人工成本也必须低于售价)。
      expect(estimateProductCostCents(product), `${product.name} 成本不得高于售价`).toBeLessThan(
        product.priceCents,
      )
    }
  })

  it('企业版与服务包的购买方式符合真实交付能力', () => {
    const contentPack = MONETIZATION_PRODUCTS.find((product) => product.id === 'content_pack')
    const operator = MONETIZATION_PRODUCTS.find((product) => product.id === 'operator_annual')
    const enterprise = MONETIZATION_PRODUCTS.find((product) => product.id === 'enterprise_annual')
    // 2026-12-14 李总裁决:内容代做包改走询价(contact),不开放自助付款 ——
    // 代做靠人工排期,先收钱后排队会埋退款纠纷;入口在 /vip/enterprise,
    // 客户留需求 → 确认档期与交付清单 → 再付款,每月限 5 席,卖的是结果不是工具。
    expect(contentPack?.purchaseMode).toBe('contact')
    // 2026-12-08 商业决策:操盘手改为自助下单(页面上本就可自助付款),付款后 7 天内首次诊断,
    // 目录 promise 已写明交付 SLA;此前 manual 与可自助付款并存,收款后无履约口径。
    expect(operator?.purchaseMode).toBe('self_serve')
    expect(operator?.promise).toMatch(/7 天内首次/)
    expect(enterprise?.purchaseMode).toBe('contact')
    for (const product of MONETIZATION_PRODUCTS) {
      expect(product.purchaseMode, `${product.name} 未声明购买方式`).toMatch(
        /self_serve|manual|contact/,
      )
    }
  })

  it('专业版年付与月付双档上架且毛利达标', () => {
    const publicIds = ACTIVE_MONETIZATION_PRODUCTS.map((product) => product.id)
    expect(publicIds).toContain('pro_annual')
    // 2026-12-14 恢复上架:69 到 699 跨 10 倍无台阶,专业月付正是中间主力档
    // (对标 Kimi Pro ¥199 / 豆包加强档 ¥200);此前因"生产库无对应档位"下架,现已补齐。
    // 月付 199 元/月 高于年付折月 141.6 元,属正常"月付贵、年付省"档位差,不构成价格踩踏。
    expect(publicIds).toContain('pro_monthly')
    const monthly = MONETIZATION_PRODUCTS.find((product) => product.id === 'pro_monthly')
    const annual = MONETIZATION_PRODUCTS.find((product) => product.id === 'pro_annual')
    expect(monthly && annual).toBeTruthy()
    if (!monthly || !annual) return
    expect(grossMarginBps(monthly)).toBeGreaterThanOrEqual(MIN_GROSS_MARGIN_BPS.subscription)
    expect(grossMarginBps(annual)).toBeGreaterThanOrEqual(MIN_GROSS_MARGIN_BPS.subscription)
    // 年付必须比按月付 12 个月便宜,且不是假折扣(不低于七折)
    expect(annual.priceCents).toBeLessThan(monthly.priceCents * 12)
    expect(annual.priceCents / (monthly.priceCents * 12)).toBeGreaterThan(0.7)
  })

  it('算力包梯度存在且每千点价格随档位递减', () => {
    const packs = MONETIZATION_PRODUCTS.filter((product) => product.kind === 'credits').sort(
      (a, b) => (a.pointsIncluded ?? 0) - (b.pointsIncluded ?? 0),
    )
    expect(packs.length).toBeGreaterThanOrEqual(4)
    for (let i = 1; i < packs.length; i += 1) {
      // noUncheckedIndexedAccess 下按索引取值可能是 undefined;先落局部并显式收窄,
      // 不用非空断言糊过去(断言会把真缺陷藏到运行期)。
      const prevPack = packs[i - 1]
      const curPack = packs[i]
      if (!prevPack || !curPack) continue
      const prev = prevPack.priceCents / (prevPack.pointsIncluded ?? 1)
      const cur = curPack.priceCents / (curPack.pointsIncluded ?? 1)
      expect(cur, `${curPack.name} 每千点价格应低于 ${prevPack.name}`).toBeLessThan(prev)
    }
  })

  it('公开目录不泄露成本字段', () => {
    const serialized = JSON.stringify(ACTIVE_MONETIZATION_PRODUCTS.map(toPublicProduct))
    expect(serialized).not.toContain('deliveryCostCents')
    expect(serialized).not.toContain('billingMonths')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

describe('折扣策略的硬约束', () => {
  it('首充折扣只出现在点数包且比例合法', () => {
    for (const product of MONETIZATION_PRODUCTS) {
      if (product.firstPurchaseDiscountBps === undefined) continue
      expect(product.kind, `${product.name} 首充折扣只适用于点数包`).toBe('credits')
      expect(product.firstPurchaseDiscountBps).toBeGreaterThan(0)
      expect(product.firstPurchaseDiscountBps).toBeLessThanOrEqual(3000)
    }
    const discounted = MONETIZATION_PRODUCTS.filter((p) => p.firstPurchaseDiscountBps)
    expect(discounted.length, '至少三个点数包提供首充折扣').toBeGreaterThanOrEqual(3)
  })

  it('续费折扣只出现在订阅类且不超过三成', () => {
    for (const product of MONETIZATION_PRODUCTS) {
      if (product.renewalDiscountBps === undefined) continue
      expect(
        ['subscription', 'service'],
        `${product.name} 续费折扣只适用于订阅或服务型长周期产品`,
      ).toContain(product.kind)
      expect(product.renewalDiscountBps).toBeGreaterThan(0)
      expect(product.renewalDiscountBps).toBeLessThanOrEqual(3000)
    }
    const renewed = MONETIZATION_PRODUCTS.filter((p) => p.renewalDiscountBps)
    expect(renewed.length, '所有年付订阅档都提供续费折扣').toBeGreaterThanOrEqual(4)
  })
})
describe('折扣折算的纯函数口径', () => {
  it('点数包首单才打折，复购不打折', () => {
    expect(
      resolvePurchaseDiscountBps({
        kind: 'credits',
        firstPurchaseDiscountBps: 2000,
        hasPriorPurchase: false,
        isRenewal: false,
      }),
    ).toBe(2000)
    expect(
      resolvePurchaseDiscountBps({
        kind: 'credits',
        firstPurchaseDiscountBps: 2000,
        hasPriorPurchase: true,
        isRenewal: false,
      }),
    ).toBe(0)
  })

  it('订阅与长周期服务只在续费时打折', () => {
    expect(
      resolvePurchaseDiscountBps({
        kind: 'subscription',
        renewalDiscountBps: 1500,
        hasPriorPurchase: false,
        isRenewal: true,
      }),
    ).toBe(1500)
    expect(
      resolvePurchaseDiscountBps({
        kind: 'subscription',
        renewalDiscountBps: 1500,
        hasPriorPurchase: false,
        isRenewal: false,
      }),
    ).toBe(0)
    expect(
      resolvePurchaseDiscountBps({
        kind: 'service',
        renewalDiscountBps: 1500,
        hasPriorPurchase: false,
        isRenewal: true,
      }),
    ).toBe(1500)
  })

  it('折算金额向下取整且不打折时原价返回', () => {
    expect(applyDiscountCents(8900, 2000)).toBe(7120)
    expect(applyDiscountCents(29900, 2000)).toBe(23920)
    expect(applyDiscountCents(169900, 1500)).toBe(144415)
    expect(applyDiscountCents(6900, 0)).toBe(6900)
    expect(applyDiscountCents(0, 2000)).toBe(0)
    expect(applyDiscountCents(100, 10000)).toBe(1)
  })
})
describe('分销佣金口径', () => {
  it('佣金率按商品类型分档且不超过两成', () => {
    expect(DISTRIBUTION_COMMISSION_BPS.subscription).toBe(1500)
    expect(DISTRIBUTION_COMMISSION_BPS.credits).toBe(1000)
    expect(DISTRIBUTION_COMMISSION_BPS.service).toBe(2000)
    expect(DISTRIBUTION_COMMISSION_BPS.free).toBe(0)
    for (const [kind, bps] of Object.entries(DISTRIBUTION_COMMISSION_BPS)) {
      expect(bps, kind + ' 佣金率不得超过两成').toBeLessThanOrEqual(2000)
      expect(bps).toBeGreaterThanOrEqual(0)
    }
  })

  it('佣金按实付金额向下取整,零价与免费版不产生佣金', () => {
    expect(computeCommissionCents(6900, 'subscription')).toBe(1035)
    expect(computeCommissionCents(398000, 'service')).toBe(79600)
    expect(computeCommissionCents(7120, 'credits')).toBe(712)
    expect(computeCommissionCents(0, 'subscription')).toBe(0)
    expect(computeCommissionCents(9900, 'free')).toBe(0)
  })
})
describe('推广码与归因口径', () => {
  it('推广码确定且只用无歧义字符集', () => {
    expect(generateReferralCode('user-abc')).toBe(generateReferralCode('user-abc'))
    expect(generateReferralCode('user-abc')).not.toBe(generateReferralCode('user-xyz'))
    const code = generateReferralCode('user-abc')
    expect(code).toHaveLength(REFERRAL_CODE_LENGTH)
    for (const ch of code) expect(REFERRAL_CODE_ALPHABET).toContain(ch)
    expect(() => generateReferralCode('')).toThrow()
  })

  it('推广码归一化拒绝非法输入', () => {
    const code = generateReferralCode('u1')
    expect(normalizeReferralCode(code.toLowerCase())).toBe(code)
    expect(normalizeReferralCode('  ' + code + ' ')).toBe(code)
    expect(normalizeReferralCode('')).toBeNull()
    expect(normalizeReferralCode(null)).toBeNull()
    expect(normalizeReferralCode('0000OOOO')).toBeNull()
    expect(normalizeReferralCode(code.slice(1))).toBeNull()
  })

  it('归因四态:自购与非首单拒结', () => {
    const code = generateReferralCode('referrer')
    expect(resolveReferralAttribution({ buyerUserId: 'b', referrerUserId: 'r', code, hasPriorPaidOrder: false })).toBe('attributed')
    expect(resolveReferralAttribution({ buyerUserId: 'r', referrerUserId: 'r', code, hasPriorPaidOrder: false })).toBe('self_purchase')
    expect(resolveReferralAttribution({ buyerUserId: 'b', referrerUserId: 'r', code, hasPriorPaidOrder: true })).toBe('not_first_order')
    expect(resolveReferralAttribution({ buyerUserId: 'b', referrerUserId: 'r', code: 'bad', hasPriorPaidOrder: false })).toBe('invalid_code')
    expect(resolveReferralAttribution({ buyerUserId: 'b', referrerUserId: null, code, hasPriorPaidOrder: false })).toBe('invalid_code')
  })
})
describe('佣金结算口径', () => {
  it('满七天等待期才算到期', () => {
    const base = new Date('2026-12-01T00:00:00Z')
    expect(COMMISSION_SETTLE_DAYS).toBe(7)
    expect(isCommissionMature(base, new Date('2026-12-07T23:00:00Z'))).toBe(false)
    expect(isCommissionMature(base, new Date('2026-12-08T00:00:00Z'))).toBe(true)
  })

  it('可结算金额只算到期待结,不足百元累计到下期', () => {
    const now = new Date('2026-12-20T00:00:00Z')
    const old = new Date('2026-12-01T00:00:00Z')
    const fresh = new Date('2026-12-19T00:00:00Z')
    expect(COMMISSION_MIN_PAYOUT_CENTS).toBe(10000)
    // 两笔到期待结共 10350 分 >= 10000 ⇒ 全额可结
    expect(
      computeSettleableCents(
        [
          { status: 'pending', commissionCents: 1035, createdAt: old },
          { status: 'pending', commissionCents: 9315, createdAt: old },
        ],
        now,
      ),
    ).toBe(10350)
    // 未到期的不算
    expect(computeSettleableCents([{ status: 'pending', commissionCents: 20000, createdAt: fresh }], now)).toBe(0)
    // 已结算/已冲销不参与
    expect(
      computeSettleableCents(
        [
          { status: 'settled', commissionCents: 20000, createdAt: old },
          { status: 'reversed', commissionCents: 20000, createdAt: old },
        ],
        now,
      ),
    ).toBe(0)
    // 到期但不足门槛 ⇒ 0
    expect(computeSettleableCents([{ status: 'pending', commissionCents: 5000, createdAt: old }], now)).toBe(0)
  })
})

describe('续费提醒口径', () => {
  // 基准必须与 now 同源:此前 shifted 内部另取 Date.now(),与外部 now 差几毫秒,
  // 3 整天被向上取整成 4 天(实现按"不足一天也计一天"取整是对的,错的是测试基准不同源)。
  const shifted = (daysAhead: number, base: Date) =>
    new Date(base.getTime() + daysAhead * 86400000)

  it('七天之内判到期临近并给出剩余天数,八天之外不提醒', () => {
    const now = new Date()
    const soon = resolveRenewalReminder({ expiresAt: shifted(3, now), now })
    expect(soon.state).toBe('due_soon')
    expect(soon.daysLeft).toBe(3)
    expect(resolveRenewalReminder({ expiresAt: shifted(8, now), now }).state).toBe('not_due')
  })

  it('已过期判 expired 且天数为零,并保留该档登记的续费折扣', () => {
    const now = new Date()
    const expired = resolveRenewalReminder({
      expiresAt: shifted(-1, now),
      now,
      renewalDiscountBps: 1500,
    })
    expect(expired.state).toBe('expired')
    expect(expired.daysLeft).toBe(0)
    expect(expired.discountBps).toBe(1500)
  })

  it('没登记续费折扣的档不凭空造优惠', () => {
    const now = new Date()
    expect(resolveRenewalReminder({ expiresAt: shifted(2, now), now }).discountBps).toBe(0)
  })
})

describe('转化漏斗层归一', () => {
  it('五层原名与别名都归一,大小写与空白不影响', () => {
    expect(resolveFunnelStage('exposure')).toBe('exposure')
    expect(resolveFunnelStage('  VIP_ORDER ')).toBe('order')
    expect(resolveFunnelStage('payment_success')).toBe('paid')
    expect(resolveFunnelStage('activate')).toBe('activated')
  })

  it('认不出的事件返回 null,绝不静默归到某一层', () => {
    expect(resolveFunnelStage('unknown_event')).toBeNull()
    expect(resolveFunnelStage('')).toBeNull()
  })
})