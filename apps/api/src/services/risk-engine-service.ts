// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 实时风控规则引擎 (Bug-127)。
 *
 * 迁移自旧架构 server/app/utils/risk_rule_engine.py。
 *
 * 设计要点：
 * 1. RiskRule 接口：条件匹配 (match) + 评分 (score) + 动作 (action) + 优先级。
 * 2. 5 条核心规则：异地登录 / 高频退款 / 异常 IP / 批量注册 / 大额提现。
 * 3. evaluateRisk(context) 返回总风险评分与建议动作。
 * 4. 规则按 priority 升序执行 (数字越小越优先)；命中 SCORE 仅累加分数不改变最终动作。
 * 5. 使用类型安全的谓词函数替代字符串表达式求值，避免注入风险。
 */

import { notifyLoginAnomaly } from './login-anomaly-notifier.js'
import { logger } from '../utils/logger.js'

/**
 * 登录异常通知的用户级静音名单（2026-12-01 立）。
 *
 * 商店审核体验号 reviewer(18600001234) 会由华为云测试/应用市场审核设备从云机房
 * 反复登录，每次新地区都会命中 R001_REMOTE_LOGIN；它不是真实用户被盗，也不该
 * 让管理员收到站内信/邮件。名单走环境变量，避免把“测试账号”语义硬编码进风控规则。
 */
const IGNORED_LOGIN_ALERT_USER_IDS = new Set(
  (process.env.LOGIN_ANOMALY_IGNORE_USER_IDS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
)


// P0 资金安全修复(2026-09-06):风控命中持久化到 risk_hits 表。
// 为避免服务/单测在 import 阶段强依赖 DB 连接(config 解析失败会 process.exit),
// 采用函数内动态 import + try/catch 降级 —— 表不存在或 DB 暂不可用时回退内存 Map。

/** 风控动作 */
export type RiskAction = 'ALLOW' | 'DENY' | 'REVIEW' | 'CHALLENGE' | 'SCORE'

/**
 * 风控上下文。所有字段可选，规则按需读取。
 */
export interface RiskContext {
  userId?: string
  ip?: string
  /** 本次登录地区是否「新」(最近 LOGIN_REGION_MEMORY_DAYS 天内没在这个地区登录过) */
  loginRegionChanged?: boolean
  /** 本次登录是否来自该用户从未见过的设备指纹(登录路由判定,首设备不算) */
  newDevice?: boolean
  /** 滑动窗口内退款次数 */
  recentRefundCount?: number
  /** 退款统计窗口 (秒) */
  recentRefundWindowSec?: number
  /** IP 是否命中黑名单 */
  ipBlacklisted?: boolean
  /** 第三方 IP 风险评分 (0-100) */
  ipRiskScore?: number
  /** 同 IP 近期注册数 */
  sameIpRegisterCount?: number
  /** 提现金额 (分) */
  withdrawalAmountFen?: number
  /** 用户历史提现均值 (分) */
  avgWithdrawalFen?: number
  [key: string]: unknown
}

/** 风控规则 */
export interface RiskRule {
  ruleId: string
  name: string
  /** 匹配条件，返回 true 表示命中 */
  match(ctx: RiskContext): boolean
  action: RiskAction
  /** 命中后累加的风险分 */
  score: number
  /** 优先级，数字越小越优先 */
  priority: number
  enabled: boolean
  description: string
  /**
   * F-379:求值该规则所必需的上下文字段。
   * 缺任一字段时规则记为「未判定」(undetermined),不再把缺失当 0 静默放行。
   */
  requiredFields?: readonly string[]
}

/** 命中记录 */
export interface RiskHit {
  ruleId: string
  name: string
  action: RiskAction
  score: number
  reason: string
  matchedAt: number
}

/** 未判定记录(F-379:规则所需字段缺失,既不是命中也不是「判定通过」) */
export interface RiskUndetermined {
  ruleId: string
  name: string
  /** 缺失的上下文字段名 */
  missingFields: string[]
  at: number
}

/** 评估结果 */
export interface RiskEvaluationResult {
  /** 累加风险评分 */
  totalScore: number
  /** 建议动作 */
  action: RiskAction
  /** 命中的规则列表 */
  hits: RiskHit[]
  /** 因上下文字段缺失而无法判定的规则(F-379) */
  undetermined: RiskUndetermined[]
  /** 未判定规则计数(F-379,便于入口日志/看板聚合) */
  undeterminedCount: number
}

/** 大额提现阈值：5 万元 (分) */
const LARGE_WITHDRAWAL_FEN = 5_000_000
/** 高频退款阈值：窗口内 5 次 */
const HIGH_FREQ_REFUND_COUNT = 5
/** 批量注册阈值：同 IP 10 次 */
const BATCH_REGISTER_COUNT = 10
/** 异常 IP 风险分阈值 */
const ABNORMAL_IP_SCORE = 80
/** 总分达到此值时即便无 DENY/REVIEW 也升级为 REVIEW */
const SCORE_REVIEW_THRESHOLD = 100

/**
 * 5 条核心风控规则。
 */
export const DEFAULT_RULES: RiskRule[] = [
  {
    ruleId: 'R001_REMOTE_LOGIN',
    name: '异地登录检测',
    match: (ctx) => ctx.loginRegionChanged === true,
    action: 'CHALLENGE',
    score: 30,
    priority: 80,
    enabled: true,
    description: '登录地区是最近 N 天内未出现的新地区，触发二次验证',
  },
  {
    ruleId: 'R002_HIGH_FREQ_REFUND',
    name: '高频退款检测',
    match: (ctx) => {
      const count = ctx.recentRefundCount ?? 0
      const window = ctx.recentRefundWindowSec ?? 0
      return window > 0 && count >= HIGH_FREQ_REFUND_COUNT
    },
    action: 'REVIEW',
    score: 40,
    priority: 70,
    enabled: true,
    description: '短时间内多次退款，疑似薅羊毛或欺诈',
    // F-379:缺次数或窗口 ⇒ 无法判定,不得按 0 视为通过
    requiredFields: ['recentRefundCount', 'recentRefundWindowSec'],
  },
  {
    ruleId: 'R003_ABNORMAL_IP',
    name: '异常 IP 检测',
    match: (ctx) => ctx.ipBlacklisted === true || (ctx.ipRiskScore ?? 0) >= ABNORMAL_IP_SCORE,
    action: 'DENY',
    score: 60,
    priority: 90,
    enabled: true,
    description: 'IP 命中黑名单或第三方风险评分过高',
  },
  {
    ruleId: 'R004_BATCH_REGISTER',
    name: '批量注册检测',
    match: (ctx) => (ctx.sameIpRegisterCount ?? 0) >= BATCH_REGISTER_COUNT,
    action: 'REVIEW',
    score: 50,
    priority: 75,
    enabled: true,
    description: '同一 IP 短时间内大量注册，疑似羊毛党',
  },
  {
    ruleId: 'R005_LARGE_WITHDRAWAL',
    name: '大额提现检测',
    match: (ctx) => {
      const amt = ctx.withdrawalAmountFen ?? 0
      const avg = ctx.avgWithdrawalFen ?? 0
      // 超过 5 万元，或超过历史均值 5 倍
      return amt >= LARGE_WITHDRAWAL_FEN || (avg > 0 && amt >= avg * 5)
    },
    action: 'REVIEW',
    score: 45,
    priority: 72,
    enabled: true,
    description: '大额提现或显著超出历史均值，需人工复核',
    // F-379:无提现金额 ⇒ 无法判定;avgWithdrawalFen 缺失仅表示「无历史基线」,
    // 绝对阈值(>=5 万)仍可判定,故不列为必填。
    requiredFields: ['withdrawalAmountFen'],
  },
]

/**
 * 风控规则引擎。
 */
export class RiskRuleEngine {
  private readonly rules = new Map<string, RiskRule>()
  private hits: RiskHit[] = []
  private readonly shortCircuit: boolean
  private readonly maxHits: number

  constructor(
    options: {
      rules?: RiskRule[]
      shortCircuit?: boolean
      maxHits?: number
    } = {},
  ) {
    const rules = options.rules ?? DEFAULT_RULES
    for (const r of rules) this.rules.set(r.ruleId, { ...r })
    this.shortCircuit = options.shortCircuit ?? false
    this.maxHits = options.maxHits ?? 10000
  }

  /** 新增规则。 */
  addRule(rule: RiskRule): void {
    this.rules.set(rule.ruleId, { ...rule })
  }

  /** 移除规则。 */
  removeRule(ruleId: string): boolean {
    return this.rules.delete(ruleId)
  }

  /** 启用 / 禁用规则。 */
  enableRule(ruleId: string, enabled = true): boolean {
    const r = this.rules.get(ruleId)
    if (!r) return false
    r.enabled = enabled
    return true
  }

  /** 获取规则。 */
  getRule(ruleId: string): RiskRule | undefined {
    const r = this.rules.get(ruleId)
    return r ? { ...r } : undefined
  }

  /** 列出全部规则 (按优先级升序)。 */
  listRules(): RiskRule[] {
    return [...this.rules.values()].sort((a, b) => a.priority - b.priority)
  }

  /**
   * 评估单个 context 的风险，返回总评分与建议动作。
   */
  evaluateRisk(ctx: RiskContext): RiskEvaluationResult {
    const sorted = this.listRules()
    const hits: RiskHit[] = []
    const undetermined: RiskUndetermined[] = []
    let totalScore = 0
    let finalAction: RiskAction = 'ALLOW'

    for (const rule of sorted) {
      if (!rule.enabled) continue

      // F-379:必填字段缺失 ⇒ 显式「未判定」并计数,不能落进 match 后当作未命中放行
      const missingFields = (rule.requiredFields ?? []).filter(
        (key) => ctx[key] === undefined || ctx[key] === null,
      )
      if (missingFields.length > 0) {
        undetermined.push({
          ruleId: rule.ruleId,
          name: rule.name,
          missingFields,
          at: Date.now(),
        })
        continue
      }

      let matched = false
      try {
        matched = rule.match(ctx)
      } catch {
        // 规则异常视为未命中，不影响其他规则
        matched = false
      }
      if (!matched) continue

      const hit: RiskHit = {
        ruleId: rule.ruleId,
        name: rule.name,
        action: rule.action,
        score: rule.score,
        reason: rule.description,
        matchedAt: Date.now(),
      }
      hits.push(hit)
      totalScore += rule.score

      // SCORE 仅累加分数，不改变最终动作
      if (rule.action !== 'SCORE') {
        finalAction = rule.action
        if (this.shortCircuit) break
      }
    }

    // 累加写入历史命中(内存 Map,作为 DB 不可用时的降级)
    this.recordHits(hits)

    // 总分过高但未触发明确动作时，升级为 REVIEW
    if (totalScore >= SCORE_REVIEW_THRESHOLD && finalAction === 'ALLOW') {
      finalAction = 'REVIEW'
    }

    // P0 资金安全修复(2026-09-06):命中持久化落库(异步,不阻塞求值)。
    // 只有当本规则最终决定非 ALLOW 时才需要落库;纯 SCORE 且最终 action 仍为 ALLOW 不上报。
    if (hits.length > 0 && finalAction !== 'ALLOW') {
      void persistRiskHits(ctx, hits)
    }

    return {
      totalScore,
      action: finalAction,
      hits,
      undetermined,
      undeterminedCount: undetermined.length,
    }
  }

  /** 持久化本实例的命中的入口(供外部对已有 engine 实例持久化历史,预留)。 */
  flushHits(ctx: RiskContext): void {
    void persistRiskHits(ctx, this.hits)
  }

  /** 按 subject 查询历史命中。 */
  hitsBySubject(userId: string, limit = 100): RiskHit[] {
    return this.hits.filter((h) => h.ruleId.includes(userId)).slice(-limit)
  }

  /** 按规则 ID 查询历史命中。 */
  hitsByRule(ruleId: string, limit = 100): RiskHit[] {
    return this.hits.filter((h) => h.ruleId === ruleId).slice(-limit)
  }

  /** 清空历史命中，返回清除数。 */
  clearHits(): number {
    const n = this.hits.length
    this.hits = []
    return n
  }

  /** 引擎统计。 */
  getStats(): { rulesTotal: number; rulesEnabled: number; hitsTotal: number } {
    return {
      rulesTotal: this.rules.size,
      rulesEnabled: [...this.rules.values()].filter((r) => r.enabled).length,
      hitsTotal: this.hits.length,
    }
  }

  private recordHits(newHits: RiskHit[]): void {
    if (newHits.length === 0) return
    this.hits.push(...newHits)
    if (this.hits.length > this.maxHits) {
      this.hits = this.hits.slice(-this.maxHits)
    }
  }
}

// ---------------------------------------------------------------------------
// 默认单例 + 便捷函数
// ---------------------------------------------------------------------------

let defaultEngine: RiskRuleEngine | null = null

/** 获取默认引擎单例 (使用 5 条核心规则)。 */
export function getDefaultRiskEngine(): RiskRuleEngine {
  if (!defaultEngine) defaultEngine = new RiskRuleEngine()
  return defaultEngine
}

/**
 * 使用默认引擎评估风险。
 *
 * @example
 * const result = evaluateRisk({ loginRegionChanged: true, userId: 'u1' });
 * if (result.action === 'DENY') { ... }
 */
export function evaluateRisk(ctx: RiskContext): RiskEvaluationResult {
  return getDefaultRiskEngine().evaluateRisk(ctx)
}

// ---------------------------------------------------------------------------
// P0 资金安全修复(2026-09-06):风控命中持久化(risk_hits 表)+ 查询辅助
// ---------------------------------------------------------------------------

/**
 * 将风控命中异步写入 risk_hits 表。
 *
 * 设计考量:
 * - 采用动态 import + try/catch:避免加载本模块时强依赖 DB/config(单测/工具脚本安全),
 *   也避免 DB 连接暂不可用/表未迁移时阻塞资金主流程。
 * - DB 写入失败时静默降级(仅 logger.warn),不影响 evaluateRisk 返回的 action,
 *   资金操作仍按内存求值结果执行;待表迁移完成后自动恢复持久化。
 * - ctx 含设备指纹/订单号/金额等,按白名单挑选写入 context jsonb,不做脆弱字段转发。
 */
async function persistRiskHits(ctx: RiskContext, hits: RiskHit[]): Promise<void> {
  if (!hits || hits.length === 0) return
  try {
    const [{ db }, { riskHits: riskHitsTable }] = await Promise.all([
      import('../db/index.js'),
      import('@ihui/database'),
    ])
    const context = {
      userId: ctx.userId,
      ip: ctx.ip,
      deviceFingerprint: pickAny(ctx, 'deviceFingerprint'),
      orderNo: pickAny(ctx, 'orderNo'),
      amount: pickAny(ctx, 'amount'),
    }
    for (const h of hits) {
      await db.insert(riskHitsTable).values({
        userId: ctx.userId ?? null,
        ip: ctx.ip ?? null,
        ruleCode: h.ruleId,
        ruleName: h.name,
        action: h.action,
        score: String(h.score),
        reason: h.reason,
        hitAt: new Date(h.matchedAt),
        context,
      })
    }
  } catch (err) {
    // 表未迁移 / DB 暂不可用 → 内存已由 recordHits 兜底,此处仅记录,不阻塞
    logger.warn('risk-engine: persistRiskHits failed (DB fallback to memory)', {
      err: (err as Error).message,
      hitCount: hits.length,
    })
  }
}

/** 从 RiskContext 索引签名安全读取任意标量(供 context 快照)。 */
function pickAny(ctx: RiskContext, key: string): unknown {
  const v = ctx[key]
  return v === undefined ? undefined : v
}

/**
 * 统计某 IP 在最近窗口内的风控命中次数。
 *
 * 供批量注册检测等规则前置采集使用(auth register 等入口)。
 * F-378:DB 不可用时抛 RiskDataUnavailableError,由入口降级为 503(fail-closed)。
 */
class RiskDataUnavailableError extends Error {
  constructor(cause: unknown) {
    super(`risk data unavailable: ${(cause as Error).message}`)
    this.name = 'RiskDataUnavailableError'
    this.cause = cause
  }
}

export async function recentRiskHitsByIp(
  ip: string,
  windowSec = 3600,
  before: Date = new Date(),
): Promise<number> {
  if (!ip) return 0
  try {
    const { db } = await import('../db/index.js')
    const { riskHits: riskHitsTable } = await import('@ihui/database')
    const { count, gte, lt, and, eq } = await import('drizzle-orm')
    const since = new Date(Date.now() - windowSec * 1000)
    const rows = await db
      .select({ c: count() })
      .from(riskHitsTable)
      .where(
        and(
          eq(riskHitsTable.ip, ip),
          gte(riskHitsTable.hitAt, since),
          // F-378:窗口右界排除「本次请求开始之后」落库的记录,防止自引用计数
          lt(riskHitsTable.hitAt, before),
          eq(riskHitsTable.ruleCode, 'R004_BATCH_REGISTER'),
        ),
      )
    return rows[0]?.c ?? 0
  } catch (err) {
    // F-378:DB 异常不能 fail-open(默认 0 = 放行)。上抛由调用方降级为 503。
    throw new RiskDataUnavailableError(err)
  }
}

// ---------------------------------------------------------------------------
// 登录异常通知集成 (login-anomaly-notifier)
// ---------------------------------------------------------------------------

/** 登录相关规则 ID(命中后触发登录异常通知)。 */
const LOGIN_ANOMALY_RULE_IDS = new Set(['R001_REMOTE_LOGIN', 'R003_ABNORMAL_IP'])

/**
 * 评估登录风险并触发异常通知。
 *
 * 通知策略(2026-11-27 收敛,原实现"换一次 IP 报一次"):
 *  - 新设备登录:设备指纹从未出现过 ⇒ 发「新设备登录提醒」,按设备指纹去重 30 天;
 *  - 新地区登录:最近 N 天没在该地区登录,且风控判定非 ALLOW ⇒ 发「异地登录提醒」,
 *    按「设备指纹 + 地区」去重 24 小时;
 *  - 其余(已知设备 + 已知地区、回环/内网/自动化出口)⇒ 静默。
 *
 * 降级:notifier 内部已 try-catch 各通道,调用失败仅 logger.warn,
 * 不影响返回的 risk result,登录主流程按原 action 继续处理。
 */
export function evaluateLoginRisk(ctx: RiskContext): RiskEvaluationResult {
  const result = evaluateRisk(ctx)

  const userId = ctx.userId
  if (!userId) return result
  // 测试/审核账号（reviewer）的云机房登录是预期行为，不产生任何登录异常通知。
  if (IGNORED_LOGIN_ALERT_USER_IDS.has(userId)) return result

  const newDevice = ctx.newDevice === true
  const loginHit = result.hits.find((h) => LOGIN_ANOMALY_RULE_IDS.has(h.ruleId))

  // 既不是新设备,也没有命中登录类规则 ⇒ 无事可报
  if (!newDevice && !loginHit) return result
  // 命中规则但风控本身判为放行,且不是新设备 ⇒ 不打扰
  if (!newDevice && result.action === 'ALLOW') return result

  // 新设备优先单独成事件(短信模板也只接这一类);否则才是异地登录
  const eventType = newDevice ? 'new_device_login' : 'remote_login'

  void notifyLoginAnomaly({
    userId,
    eventType,
    ip: ctx.ip,
    userAgent: pickString(ctx, 'userAgent'),
    location: pickString(ctx, 'location'),
    deviceFingerprint: pickString(ctx, 'deviceFingerprint'),
    metadata: {
      ruleId: loginHit?.ruleId ?? null,
      ruleName: loginHit?.name ?? null,
      reason: loginHit?.reason ?? 'new_device',
      totalScore: result.totalScore,
      action: result.action,
      riskLevel: riskLevelOf(result),
      newDevice,
      timestamp: new Date().toISOString(),
    },
  }).catch((err) => {
    logger.warn('risk-engine: login anomaly notify failed', {
      err,
      userId,
      eventType,
    })
  })

  return result
}

/** 从 RiskContext 索引签名中安全读取 string 字段。 */
function pickString(ctx: RiskContext, key: string): string | undefined {
  const v = ctx[key]
  return typeof v === 'string' ? v : undefined
}

/** 将评估结果映射为风险等级标签(供通知 metadata 使用)。 */
function riskLevelOf(result: RiskEvaluationResult): 'low' | 'medium' | 'high' {
  if (result.action === 'DENY') return 'high'
  if (result.action === 'REVIEW' || result.action === 'CHALLENGE') return 'medium'
  if (result.totalScore >= SCORE_REVIEW_THRESHOLD) return 'medium'
  return 'low'
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
