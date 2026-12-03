// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 免费额度规则库单测（2026-11-30 立）。
 *
 * 只测纯函数：不连库、不 mock 网络。这些规则是整条链路的判据，
 * 一旦算错，页面上的金额和卡牌颜色就会跟着错，所以每条规则都要钉死。
 */
import { describe, it, expect } from 'vitest'

import {
  prefilter,
  classifyReject,
  onlyOldModels,
  detectFlags,
  parseAmountCny,
  needsManualBasis,
  levelFor,
  baseLevelFor,
  cardSortKey,
  cycleKeyFor,
  isoWeekKey,
  nextRefreshAt,
  normalizeText,
  hashText,
  offerSlug,
  isOfficialHost,
  hasOfficialLink,
  activityFingerprint,
  amountKey,
  LEVEL_THRESHOLDS,
} from '../free-tokens/rules'

describe('prefilter 关键词撒网', () => {
  it('命中中文福利词并回传命中项', () => {
    const r = prefilter('新用户注册即送 100 积分，每日签到还能领')
    expect(r.hit).toBe(true)
    expect(r.terms).toContain('积分')
    expect(r.terms).toContain('签到')
  })

  it('英文大小写不敏感', () => {
    expect(prefilter('FREE credits for new users').hit).toBe(true)
    expect(prefilter('Free API Quota').terms).toContain('free')
  })

  it('纯技术文章不命中', () => {
    expect(prefilter('本文介绍 Transformer 的注意力机制实现').hit).toBe(false)
  })

  it('空文本不命中', () => {
    expect(prefilter('')).toEqual({ hit: false, terms: [] })
  })

  it('严格模式：只有撒网词、没有能领的动作，不进队', () => {
    // 实测样本：新闻标题里凑巧出现「免费」，但全文没有任何可领动作。
    const r = prefilter('小米 18 Fold 全版本涨价，免费送碎屏险', { strict: true })
    expect(r.hit).toBe(false)
    expect(r.terms.length).toBeGreaterThan(0)
  })

  it('严格模式：免费额度加领取动作，正常进队', () => {
    const r = prefilter('新用户注册即送 500 万 token 免费额度，控制台领取', { strict: true })
    expect(r.hit).toBe(true)
  })

  it('严格模式不影响官方源的宽词口径', () => {
    expect(prefilter('小米 18 Fold 全版本涨价，免费送碎屏险').hit).toBe(true)
  })
})

describe('classifyReject 硬毙规则', () => {
  it('中转站毙掉', () => {
    expect(classifyReject('本站为 API 中转站，限时免费')?.code).toBe('relay_station')
    expect(classifyReject('基于 one-api 搭建的中转服务')?.code).toBe('relay_station')
  })

  it('返利与邀请毙掉', () => {
    expect(classifyReject('填我的邀请码双方各得 10 元')?.code).toBe('referral')
    expect(classifyReject('限时返利 30%')?.code).toBe('referral')
  })

  it('二手与共享毙掉', () => {
    expect(classifyReject('出二手积分，可共享账号')?.code).toBe('resale_shared')
    expect(classifyReject('拼车合租名额有限')?.code).toBe('resale_shared')
  })

  it('仅付费用户毙掉', () => {
    expect(classifyReject('仅限付费用户参与')?.code).toBe('paid_only')
    expect(classifyReject('Pro 会员专享额度')?.code).toBe('paid_only')
  })

  it('先充值才送毙掉', () => {
    expect(classifyReject('首充 100 元送 5000 积分')?.code).toBe('prepay')
    expect(classifyReject('充值后赠送双倍额度')?.code).toBe('prepay')
  })

  it('营销合并毙掉', () => {
    expect(classifyReject('三个模型各送 100 万，合计赠送 300 万')?.code).toBe('bundle_math')
  })

  it('高门槛实名毙掉', () => {
    expect(classifyReject('需企业认证后方可领取')?.code).toBe('kyc_heavy')
  })

  it('正常福利不误杀', () => {
    expect(classifyReject('新用户注册即送 100 积分，每日签到可领')).toBeNull()
  })
})

describe('onlyOldModels 老模型判定', () => {
  it('只有老模型才算', () => {
    expect(onlyOldModels('额度仅可用于 GLM-4.7 与 DeepSeek v3')).toBe(true)
    expect(onlyOldModels('仅支持 gpt-3.5-turbo')).toBe(true)
  })

  it('出现新模型就不算', () => {
    expect(onlyOldModels('可用于 GLM-5.1、DeepSeek V4 Pro 等模型')).toBe(false)
    expect(onlyOldModels('支持 Kimi K3 与豆包')).toBe(false)
  })

  it('没提模型不算', () => {
    expect(onlyOldModels('免费送 5 美元赠金')).toBe(false)
  })
})

describe('detectFlags 门槛标记', () => {
  it('提取多个门槛并去重保序', () => {
    const flags = detectFlags('限产品内使用，且需手动签到，限产品内使用')
    expect(flags).toEqual(['限产品内使用', '需手动签到领取'])
  })

  it('无门槛返回空数组', () => {
    expect(detectFlags('注册即送，直接到账')).toEqual([])
  })
})

describe('parseAmountCny 折价', () => {
  it('人民币面值', () => {
    const r = parseAmountCny('¥12 代金券')
    expect(r.cents).toBe(1200)
    expect(r.basis).toContain('面值')
  })

  it('汉字单位也算人民币', () => {
    expect(parseAmountCny('赠 20 元').cents).toBe(2000)
  })

  it('美元按 6.65 折算', () => {
    const r = parseAmountCny('$5 赠金')
    expect(r.cents).toBe(3325)
    expect(r.basis).toContain('美元')
  })

  it('积分按官方单价折算', () => {
    const r = parseAmountCny('100 积分', '按官方单独充值 10 元买 2000 积分折算')
    expect(r.cents).toBe(50)
    expect(r.basis).toContain('2000 积分')
  })

  it('积分没有单价就不折，返回 0 且 basis 为空', () => {
    const r = parseAmountCny('100 积分')
    expect(r.cents).toBe(0)
    expect(r.basis).toBeNull()
    expect(needsManualBasis('100 积分', r)).toBe(true)
  })

  it('Token 数量暂不折算', () => {
    const r = parseAmountCny('每月赠 300 万 tokens')
    expect(r.cents).toBe(0)
    expect(needsManualBasis('每月赠 300 万 tokens', r)).toBe(true)
  })

  it('没数字就是 0 且不需要人工补', () => {
    const r = parseAmountCny('限时免费使用')
    expect(r.cents).toBe(0)
    expect(needsManualBasis('限时免费使用', r)).toBe(false)
  })
})

describe('levelFor 卡牌等级', () => {
  it('没领过是纸卡', () => {
    expect(levelFor({ cadence: 'daily', streakCount: 0, claimed: false })).toBe('paper')
  })

  it('刚领一次只是点亮', () => {
    expect(levelFor({ cadence: 'daily', streakCount: 1, claimed: true })).toBe('lit')
  })

  it('每日卡 7/15/30 次升蓝金闪', () => {
    const [blue, gold, rainbow] = LEVEL_THRESHOLDS.daily
    expect(levelFor({ cadence: 'daily', streakCount: blue, claimed: true })).toBe('blue')
    expect(levelFor({ cadence: 'daily', streakCount: gold, claimed: true })).toBe('gold')
    expect(levelFor({ cadence: 'daily', streakCount: rainbow, claimed: true })).toBe('rainbow')
  })

  it('每周卡 2/4/8 次升蓝金闪', () => {
    expect(levelFor({ cadence: 'weekly', streakCount: 2, claimed: true })).toBe('blue')
    expect(levelFor({ cadence: 'weekly', streakCount: 4, claimed: true })).toBe('gold')
    expect(levelFor({ cadence: 'weekly', streakCount: 8, claimed: true })).toBe('rainbow')
  })

  it('每月卡 1/2/3 次升蓝金闪', () => {
    expect(levelFor({ cadence: 'monthly', streakCount: 1, claimed: true })).toBe('blue')
    expect(levelFor({ cadence: 'monthly', streakCount: 2, claimed: true })).toBe('gold')
    expect(levelFor({ cadence: 'monthly', streakCount: 3, claimed: true })).toBe('rainbow')
  })

  it('一次性卡按金额定级：10 元蓝、50 元金、100 元闪', () => {
    expect(levelFor({ cadence: 'once', streakCount: 1, claimed: true, amountCents: 1200 })).toBe(
      'blue',
    )
    expect(levelFor({ cadence: 'once', streakCount: 1, claimed: true, amountCents: 5000 })).toBe(
      'gold',
    )
    expect(levelFor({ cadence: 'once', streakCount: 1, claimed: true, amountCents: 10000 })).toBe(
      'rainbow',
    )
    expect(levelFor({ cadence: 'once', streakCount: 1, claimed: true, amountCents: 500 })).toBe(
      'lit',
    )
  })
})

describe('baseLevelFor 未领展示等级', () => {
  it('一次性按金额预判', () => {
    expect(baseLevelFor('once', 1200)).toBe('blue')
    expect(baseLevelFor('once', 9999)).toBe('gold')
    expect(baseLevelFor('once', 10000)).toBe('rainbow')
    expect(baseLevelFor('once', 0)).toBe('paper')
  })

  it('周期卡未领一律纸卡', () => {
    expect(baseLevelFor('daily', 5000)).toBe('paper')
    expect(baseLevelFor('weekly', 5000)).toBe('paper')
  })
})

describe('cardSortKey 卡册排序', () => {
  it('越亮越靠前', () => {
    const rainbow = cardSortKey('rainbow', false, 0)
    const gold = cardSortKey('gold', false, 0)
    const blue = cardSortKey('blue', false, 0)
    const lit = cardSortKey('lit', false, 0)
    expect(rainbow).toBeGreaterThan(gold)
    expect(gold).toBeGreaterThan(blue)
    expect(blue).toBeGreaterThan(lit)
  })

  it('绝版一律垫底', () => {
    expect(cardSortKey('rainbow', true, 10000)).toBeLessThan(cardSortKey('lit', false, 0))
  })

  it('同等级按金额微调', () => {
    expect(cardSortKey('blue', false, 9000)).toBeGreaterThan(cardSortKey('blue', false, 1000))
  })
})

describe('cycleKeyFor 周期键', () => {
  const at = new Date('2026-11-30T13:00:00Z') // 北京时间 2026-11-30 21:00（周一）

  it('每日按北京日期', () => {
    expect(cycleKeyFor('daily', at)).toBe('2026-11-30')
  })

  it('每周按 ISO 周', () => {
    expect(cycleKeyFor('weekly', at)).toBe('2026-W49')
    expect(isoWeekKey(at)).toBe('2026-W49')
  })

  it('每月按北京月份', () => {
    expect(cycleKeyFor('monthly', at)).toBe('2026-11')
  })

  it('一次性恒为 once', () => {
    expect(cycleKeyFor('once', at)).toBe('once')
  })

  it('跨日边界按北京时间而不是 UTC', () => {
    // UTC 2026-11-30 16:30 = 北京 2026-12-01 00:30，应算新的一天
    expect(cycleKeyFor('daily', new Date('2026-11-30T16:30:00Z'))).toBe('2026-12-01')
  })
})

describe('nextRefreshAt 下次刷新', () => {
  it('北京次日 0 点', () => {
    const next = nextRefreshAt(new Date('2026-11-30T13:00:00Z'))
    expect(next.toISOString()).toBe('2026-11-30T16:00:00.000Z')
  })

  it('已过午夜也算当天次日', () => {
    const next = nextRefreshAt(new Date('2026-11-30T17:10:00Z')) // 北京 12-01 01:10
    expect(next.toISOString()).toBe('2026-12-01T16:00:00.000Z')
  })
})

describe('文本归一化与标识', () => {
  it('压空白与去零宽字符后等价', () => {
    const a = normalizeText('  免费  领 100 积分 ')
    const b = normalizeText('免费 领 100 积分')
    expect(a).toBe(b)
    expect(hashText(a)).toBe(hashText(b))
  })

  it('不同正文 hash 不同', () => {
    expect(hashText('送 100 积分')).not.toBe(hashText('送 200 积分'))
  })

  it('slug 同输入稳定，不同标题不同', () => {
    const s1 = offerSlug('长亭 MonkeyCode', 'daily', '每日签到领 100 积分')
    const s2 = offerSlug('长亭 MonkeyCode', 'daily', '每日签到领 100 积分')
    const s3 = offerSlug('长亭 MonkeyCode', 'daily', '每日签到领 200 积分')
    expect(s1).toBe(s2)
    expect(s1).not.toBe(s3)
    expect(s1.length).toBeLessThanOrEqual(160)
  })

  it('额度指纹把同一活动的不同措辞收敛成同一个键', () => {
    expect(amountKey('100万 tokens')).toBe(amountKey('共100万 tokens，共享消耗'))
    expect(amountKey('100万 tokens（Hunyuan-a13b 共）')).toBe(amountKey('100万 tokens'))
    expect(amountKey('100 积分')).toBe(amountKey('100积分/天'))
  })

  it('额度指纹抽不出就返回 null，不猜', () => {
    expect(amountKey('免费体验')).toBeNull()
    expect(amountKey('')).toBeNull()
    expect(amountKey(null)).toBeNull()
  })
})

describe('官方域名验真', () => {
  it('官方域名与其子域都算官方', () => {
    expect(isOfficialHost('https://siliconflow.cn/pricing')).toBe(true)
    expect(isOfficialHost('https://docs.siliconflow.cn/cn/userguide/quickstart')).toBe(true)
    expect(isOfficialHost('https://cloud.tencent.com/document/product/1729/97731')).toBe(true)
  })

  it('形近域名与后缀欺骗一律不算', () => {
    // 假官网最常见的两种：换个连字符的形近域名、把官方域名塞进 query 骗人
    expect(isOfficialHost('https://siliconflow-cn.com/free')).toBe(false)
    expect(isOfficialHost('https://siliconflow.cn.evil.example/free')).toBe(false)
    expect(isOfficialHost('https://evil.example/?u=siliconflow.cn')).toBe(false)
  })

  it('不是 URL 就返回 false，不抛', () => {
    expect(isOfficialHost('不是链接')).toBe(false)
    expect(isOfficialHost('')).toBe(false)
  })

  it('文本里直链官方页才算证据', () => {
    expect(hasOfficialLink('活动在这 https://kimi.com/activity 自己看')).toBe(true)
    expect(hasOfficialLink('详见 https://mp.weixin.qq.com/s/abc')).toBe(false)
    expect(hasOfficialLink('没有链接的一段话')).toBe(false)
  })
})

describe('活动指纹', () => {
  const url = 'https://platform.minimaxi.com/document/price'

  it('同一页、同一厂商、同一组数字 → 同一个活动（措辞不同也算）', () => {
    const a = activityFingerprint(
      'MiniMax',
      url,
      '前 5 张图片输入免费',
      '视频生成免费额度（前5张图片输入免费）',
    )
    const b = activityFingerprint('MiniMax', url, '前 5 张图片免费', '图片输入前5张免费')
    expect(a).toBe(b)
  })

  it('同一页、不同额度数字 → 两个活动，不并', () => {
    const a = activityFingerprint('MiniMax', url, '前 5 张图片免费', '图片')
    const b = activityFingerprint('MiniMax', url, '每月 100 万 tokens', '语音')
    expect(a).not.toBe(b)
  })

  it('一个数字都没有时退回标题前十字，不同标题不并成一条', () => {
    const a = activityFingerprint('P', url, null, '新人礼包')
    const b = activityFingerprint('P', url, null, '限时免费体验')
    expect(a).not.toBe(b)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
