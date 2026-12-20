// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { logger } from '../utils/logger.js'
import type { PriceBreakdownItem, ResolvedPrice, ResolvePriceInput } from './pricing-engine.js'
import { createClientId } from '@ihui/shared/utils/client-id'

export interface CostRecord {
  id: string
  userId: string
  model: string
  promptTokens: number
  completionTokens: number
  cost: number
  timestamp: Date
  /** G4 用量维度:会员档位键(member/vip/svip),可空 */
  tier?: string | null
  /** G4 结算明细:命中的 pricing_rules.id;未命中(回退旧路径)为 null */
  ruleId?: string | null
  /** G4 结算明细:命中规则的 version,供审计回溯 */
  ruleVersion?: number | null
  /** G4 结算明细:系数链(基础价 × 档位 × 错峰) */
  breakdown?: PriceBreakdownItem[] | null
}

/**
 * G4 计费弹性:pricing-engine 可选接入点(2026-10-30 立)。
 * 由装配方(路由/插件)注入开关与解析函数;本类不 import config,保持
 * "纯计算类,无 Redis/DB 依赖"的历史测试基建(ai-cost-tracker.test.ts)不变。
 */
export interface PricingRulesIntegration {
  /** PRICING_RULES_ENABLED 开关(默认关 = 逐字节旧行为) */
  enabled: boolean
  /** 解析函数注入(生产传 pricing-engine.resolvePrice;单测传桩) */
  resolve: (input: ResolvePriceInput) => Promise<ResolvedPrice | null>
}

export interface CostBudget {
  userId: string
  monthlyLimit: number
  currentSpend: number
  alertThreshold: number
}

export interface ModelPricing {
  model: string
  inputPer1k: number
  outputPer1k: number
}

export class CostTrackerError extends Error {
  constructor(
    message: string,
    readonly code: 'no_pricing' | 'invalid_input',
  ) {
    super(message)
    this.name = 'CostTrackerError'
  }
}

interface UserAggregate {
  userId: string
  /** 整数分累加,避免浮点精度漂移 */
  totalCostCents: number
  records: CostRecord[]
}

/** P0 修复:store 最大用户数(LRU 淘汰最久未访问) */
const MAX_USERS = 1000
/** P0 修复:每用户 records 数组最大长度(超过时丢弃最旧的) */
const MAX_RECORDS_PER_USER = 1000

/** 简单 LRU Map(无外部依赖,利用 Map 插入顺序实现 LRU) */
class LRUCache<K, V> {
  private readonly map = new Map<K, V>()
  private readonly max: number

  constructor(max: number) {
    this.max = max
  }

  get(key: K): V | undefined {
    const v = this.map.get(key)
    if (v !== undefined) {
      this.map.delete(key)
      this.map.set(key, v)
    }
    return v
  }

  set(key: K, value: V): void {
    if (this.map.has(key)) {
      this.map.delete(key)
    } else if (this.map.size >= this.max) {
      const firstKey = this.map.keys().next().value
      if (firstKey !== undefined) this.map.delete(firstKey)
    }
    this.map.set(key, value)
  }

  values(): IterableIterator<V> {
    return this.map.values()
  }
}

export class AICostTracker {
  private readonly pricing = new Map<string, ModelPricing>()
  private readonly store = new LRUCache<string, UserAggregate>(MAX_USERS)
  /** G4 可选注入;缺省 undefined ⇒ record() 走逐字节旧路径 */
  private readonly pricingRules?: PricingRulesIntegration

  constructor(pricing: ModelPricing[], options?: { pricingRules?: PricingRulesIntegration }) {
    for (const p of pricing) this.pricing.set(p.model, p)
    this.pricingRules = options?.pricingRules
  }

  calculateCost(model: string, promptTokens: number, completionTokens: number): number {
    const p = this.pricing.get(model)
    if (!p) throw new CostTrackerError(`未找到模型定价: ${model}`, 'no_pricing')
    return (promptTokens / 1000) * p.inputPer1k + (completionTokens / 1000) * p.outputPer1k
  }

  /**
   * P0 修复:整数(分)运算,避免浮点累加精度漂移。
   *
   * 算法:价格字段先一次性转整数分,后续乘除全在整数域进行,仅最后一步除法 round。
   * 例如 inputPer1k=0.0005 元 → inputPer1kCents=0.05 分 → Math.round(0.05*100)=5 分(整数),
   * 1500 tokens → Math.round(1500*5/1000)=8 分(整数累加,无精度损失)。
   */
  calculateCostCents(model: string, promptTokens: number, completionTokens: number): number {
    const p = this.pricing.get(model)
    if (!p) throw new CostTrackerError(`未找到模型定价: ${model}`, 'no_pricing')
    // 价格字段先转整数分(一次性 round,避免浮点扩散)
    const inputPer1kCents = Math.round(p.inputPer1k * 100)
    const outputPer1kCents = Math.round(p.outputPer1k * 100)
    // 整数乘除:tokens * centsPer1k / 1000,再 round 收尾
    const inputCostCents = Math.round((promptTokens * inputPer1kCents) / 1000)
    const outputCostCents = Math.round((completionTokens * outputPer1kCents) / 1000)
    return inputCostCents + outputCostCents
  }

  async record(record: Omit<CostRecord, 'id' | 'cost' | 'timestamp'>): Promise<CostRecord> {
    // G4 计费弹性:开关开且命中 pricing_rules ⇒ 按组合单价结算并落明细;
    // 开关关 / 未注入 / 未命中规则 ⇒ 逐字节走下方旧路径(存量结算行为不变)。
    let costCents: number
    let ruleMeta: Pick<CostRecord, 'ruleId' | 'ruleVersion' | 'breakdown'> = {}
    const engine = this.pricingRules
    let resolved: ResolvedPrice | null = null
    if (engine?.enabled) {
      resolved = await engine
        .resolve({
          mode: 'token',
          modelId: record.model,
          tier: record.tier ?? null,
          timestamp: new Date(),
        })
        .catch(() => null)
    }
    if (resolved) {
      // unitPrice 单位:分/千 token(与 ai_pricing 口径一致);6 位小数 round 同 pricing-service
      costCents =
        Math.round(
          ((record.promptTokens + record.completionTokens) / 1000) * resolved.unitPrice * 1e6,
        ) / 1e6
      ruleMeta = {
        ruleId: resolved.ruleId,
        ruleVersion: resolved.ruleVersion,
        breakdown: resolved.breakdown,
      }
    } else {
      // P0 修复:用整数(分)运算,避免浮点累加精度漂移
      costCents = this.calculateCostCents(
        record.model,
        record.promptTokens,
        record.completionTokens,
      )
    }
    // CostRecord.cost 保留元(浮点)用于显示兼容
    const cost = costCents / 100
    const full: CostRecord = {
      ...record,
      ...ruleMeta,
      id: createClientId(),
      cost,
      timestamp: new Date(),
    }
    const agg = this.getOrCreate(record.userId)
    // P0 修复:records 数组限制最大长度,超过时丢弃最旧的
    if (agg.records.length >= MAX_RECORDS_PER_USER) {
      agg.records.shift()
    }
    agg.records.push(full)
    // P0 修复:整数分累加,无浮点精度损失
    agg.totalCostCents += costCents
    logger.info('记录 AI 调用成本', { userId: record.userId, model: record.model, cost })
    return full
  }

  async getMonthlySpend(userId: string): Promise<number> {
    return this.getOrCreate(userId).totalCostCents / 100
  }

  async checkBudget(
    userId: string,
    budget: CostBudget,
  ): Promise<{ exceeded: boolean; alert: boolean; remaining: number }> {
    const spend = await this.getMonthlySpend(userId)
    return {
      exceeded: spend >= budget.monthlyLimit,
      alert: spend >= budget.monthlyLimit * budget.alertThreshold,
      remaining: budget.monthlyLimit - spend,
    }
  }

  async getTopUsers(limit = 10): Promise<Array<{ userId: string; totalCost: number }>> {
    const all = Array.from(this.store.values()).map((a) => ({
      userId: a.userId,
      totalCost: a.totalCostCents / 100,
    }))
    all.sort((a, b) => b.totalCost - a.totalCost)
    return all.slice(0, limit)
  }

  private getOrCreate(userId: string): UserAggregate {
    let agg = this.store.get(userId)
    if (!agg) {
      agg = { userId, totalCostCents: 0, records: [] }
      this.store.set(userId, agg)
    }
    return agg
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
