// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 账号池选号策略单一真相源(2026-10-29 立,台账票 O93,对齐竞品
 * workbuddy2api-panel 的 `pool.*` 配置块)。
 *
 * 纯判据层,零 IO:不碰数据库、不碰 Redis、不打日志、不发网络。消费方两处 =
 * relay-account-forwarder.ts(选号管线 + 全局并发闸取钮值)、admin 只读端点
 * GET /api/admin/relay/pool-policy(经 relayPoolPolicyView 把八枚钮的生效档/默认档
 * 摊给运维看;只读,不提供写钮)。镜像测试
 * (tests/relay-pool-policy.test.ts + tests/relay-pool-policy-view.test.ts)经
 * `__test__` 直接用本实现钉死判据(§22c 禁复制第二份判据/常量,§0.6 单一真相源)。
 *
 * 六项能力(默认值全部保持既有行为语义,旋钮经 env 显式开启):
 * 1. strategy: 'deterministic'(默认,priority asc → 有效权重 desc → 最久未用 asc,
 *    与改造前的确定性排序同族)| 'weighted_random'(按有效权重无放回加权抽样;
 *    rng 可注入 ⇒ 测试可复现)
 * 2. 闲置加权 idleWeightPerHour/idleWeightMax:lastUsedAt 距今年数小时 × perHour,
 *    封顶 max(从未用过 ⇒ 直接按封顶计,与旧序「未用优先」同向)
 * 3. preferExpiring + expiringSoonMs:开启后同优先级内「窗口内将到期」的号排前
 *    (临期票先消耗,降低整池集体过期的轮换断档)
 * 4. creditFloor:按号行 extraMetadata 的数值积分过滤(取值键序 =
 *    creditRemaining → credit → balanceCents,首个有限数生效;账号池表无
 *    balanceCents 列 —— 该列在 key_pool,这里只读 jsonb,不加迁移)。
 *    无积分信息的行「判不了 ⇒ 保留」;过滤会把候选清空 ⇒ 回落未过滤集并记
 *    fallback 标签(§0.3/§0.10:失效方向恒为"多留一份",绝不静默清零)。
 * 5. maxInFlightGlobal:全局在途并发上限的**钮值**(闸本体住在
 *    relay-account-shared-state.ts 的 tryAcquireGlobalInflight,Redis INCR/DECR +
 *    内存兜底;本模块只供读取默认值与 env 解析,不持计数)。
 * 6. crossDomainFallback:域 = 号行 realm。号池表**无 realm/domain 列**(不造列、
 *    不加迁移),判据实读 `providerCode === 'workbuddy'` 行的
 *    `extraMetadata.domain`(经 workbuddy-protocol.resolveRealm 单源换算,
 *    workbuddy-adapter 选上游基址用的就是同一把尺子);trae/codearts/qoder 行无
 *    域概念 ⇒ 过滤恒放行。「请求域」的取材 = 会话亲和命中账号所在域(亲和是
 *    唯一的会话域信号源);无亲和或账号无域 ⇒ 不做域过滤。过滤清空 ⇒ 回落全域
 *    并记标签(同第 4 条永不排空纪律)。
 * 7. preferLowCredit(2026-10-31 立,台账票 O93 续):同优先级内让「积分更低」的号排前 ——
 *    低分号先消耗,避免积分过期作废;读不到积分的号恒排最后(不偏爱也不饿死,§0.3)。
 *    默认 false ⇒ 既有序零变化。
 *
 * 所有默认数字只住本文件 DEFAULT_RELAY_POOL_POLICY 一处;env 前缀
 * IHUI_RELAY_POOL_*(与既有 IHUI_RELAY_ACCOUNT_MAX_INFLIGHT 同族风格)。
 * 非法 env 值一律回落默认(失效方向 = 维持既有行为,绝不因配置脏而改选号)。
 */
import { eq, isNull, type SQL } from 'drizzle-orm'
import { aiRelayAccountPool } from '@ihui/database'
import { resolveRealm } from './upstream-adapters/workbuddy-protocol.js'
import { accountRegionOfRow } from './relay-model-route.js'

// =============================================================================
// 策略类型与默认值(env 钮名与 §22d 出口)
// =============================================================================

export type RelayPoolStrategy =
  | 'deterministic'
  | 'weighted_random'
  /** 临期/快续优先：有额度且窗口最快续期的号排前 */
  | 'smart'
  /** 用量最少优先：读取 extraMetadata 用量指标，未知视作 0，再按最久未用 */
  | 'usage'
  /** 最便宜优先：读取 extraMetadata 单价/成本指标，未知排最后 */
  | 'cheap'
  /** 最快优先：读取 extraMetadata 延迟指标，未知排最后 */
  | 'fast'
  /** 最小上下文优先：按 requestTokens 选能装下且窗口最小的号 */
  | 'fit'
  /** 到期前排空：额度 / 重置小时（pace）最高优先，额度耗尽排最后 */
  | 'drain'

const VALID_RELAY_POOL_STRATEGIES: ReadonlySet<string> = new Set<RelayPoolStrategy>([
  'deterministic',
  'weighted_random',
  'smart',
  'usage',
  'cheap',
  'fast',
  'fit',
  'drain',
])

const STRATEGY_ALIASES: Readonly<Record<string, RelayPoolStrategy>> = {
  cheapest: 'cheap',
  speed: 'fast',
  small_context: 'fit',
  pace: 'drain',
  pace_drain: 'drain',
  'pace-drain': 'drain',
}

export interface RelayPoolPolicy {
  /** 选号策略:确定性排序(默认)或有效权重加权随机 */
  strategy: RelayPoolStrategy
  /** 闲置加权:每闲置 1 小时加的分(<=0 关闭加权) */
  idleWeightPerHour: number
  /** 闲置加权封顶(小时数再大也不无限抬分) */
  idleWeightMax: number
  /** 是否让「窗口内将到期」的号在同优先级内排前 */
  preferExpiring: boolean
  /** 「临期」窗口(毫秒) */
  expiringSoonMs: number
  /**
   * 同优先级内让「积分更低」的号排前(低分号先消耗,避免积分过期作废)。
   * 读不到积分的号一律排最后(不偏爱也不饿死,§0.3);默认 false。
   */
  preferLowCredit: boolean
  /** 积分地板(<=0 = 关闭过滤;号无积分信息一律保留) */
  creditFloor: number
  /** 全局在途并发上限(<=0 = 关闭闸;消费方 = shared-state 的闸) */
  maxInFlightGlobal: number
  /** 跨域互兜(仅对有域概念的 provider 生效;清空即回落全域) */
  crossDomainFallback: boolean
}

/** 一小时毫秒数(闲置小时与临期窗口的换算基数,单源于此) */
const HOUR_MS = 3_600_000

export const DEFAULT_RELAY_POOL_POLICY: RelayPoolPolicy = {
  strategy: 'deterministic',
  idleWeightPerHour: 0.5,
  idleWeightMax: 5,
  preferExpiring: false,
  expiringSoonMs: 168 * HOUR_MS,
  preferLowCredit: false,
  creditFloor: 0,
  maxInFlightGlobal: 0,
  crossDomainFallback: false,
}

/** env 钮名登记表(测试与文档以此为准;实现只认这些键) */
const RELAY_POOL_ENV_KEYS = {
  strategy: 'IHUI_RELAY_POOL_STRATEGY',
  idleWeightPerHour: 'IHUI_RELAY_POOL_IDLE_WEIGHT_PER_HOUR',
  idleWeightMax: 'IHUI_RELAY_POOL_IDLE_WEIGHT_MAX',
  preferExpiring: 'IHUI_RELAY_POOL_PREFER_EXPIRING',
  expiringSoonMs: 'IHUI_RELAY_POOL_EXPIRING_SOON_MS',
  preferLowCredit: 'IHUI_RELAY_POOL_PREFER_LOW_CREDIT',
  creditFloor: 'IHUI_RELAY_POOL_CREDIT_FLOOR',
  maxInFlightGlobal: 'IHUI_RELAY_POOL_MAX_IN_FLIGHT_GLOBAL',
  crossDomainFallback: 'IHUI_RELAY_POOL_CROSS_DOMAIN_FALLBACK',
} as const

type EnvLike = Record<string, string | undefined>

/**
 * env 解析结果:`invalid` = 该钮在 env 里写了**非空但代码认不出**的值,已回落默认。
 * 只有一条判序(§0.6):numEnv/boolEnv/strategyEnv 与只读视图都取这里的 value,
 * 绝不允许"读的那套认、看的那套不认"。
 */
interface KnobResolution<T> {
  value: T
  invalid: boolean
}

function resolveNumEnv(raw: string | undefined, def: number): KnobResolution<number> {
  if (raw === undefined || raw.trim() === '') return { value: def, invalid: false }
  const n = Number(raw)
  // 非有限/负数 = 脏值 ⇒ 回落默认(0 是合法值,含义为"关闭")
  if (!Number.isFinite(n) || n < 0) return { value: def, invalid: true }
  return { value: n, invalid: false }
}

function resolveBoolEnv(raw: string | undefined, def: boolean): KnobResolution<boolean> {
  if (raw === undefined || raw.trim() === '') return { value: def, invalid: false }
  const t = raw.trim().toLowerCase()
  if (t === '1' || t === 'true' || t === 'yes' || t === 'on') return { value: true, invalid: false }
  if (t === '0' || t === 'false' || t === 'no' || t === 'off') {
    return { value: false, invalid: false }
  }
  return { value: def, invalid: true }
}

function resolveStrategyEnv(
  raw: string | undefined,
  def: RelayPoolStrategy,
): KnobResolution<RelayPoolStrategy> {
  const t = (raw ?? '').trim().toLowerCase()
  if (t === '') return { value: def, invalid: false }
  if (VALID_RELAY_POOL_STRATEGIES.has(t)) return { value: t as RelayPoolStrategy, invalid: false }
  const alias = STRATEGY_ALIASES[t]
  if (alias) return { value: alias, invalid: false }
  return { value: def, invalid: true }
}

function numEnv(raw: string | undefined, def: number): number {
  return resolveNumEnv(raw, def).value
}

function boolEnv(raw: string | undefined, def: boolean): boolean {
  return resolveBoolEnv(raw, def).value
}

function strategyEnv(raw: string | undefined, def: RelayPoolStrategy): RelayPoolStrategy {
  return resolveStrategyEnv(raw, def).value
}

/** 读 env 装配策略(纯函数:env 作参数注入,不摸全局 ⇒ 测试无需 stubEnv) */
export function readRelayPoolPolicy(env: EnvLike = process.env): RelayPoolPolicy {
  return {
    strategy: strategyEnv(env[RELAY_POOL_ENV_KEYS.strategy], DEFAULT_RELAY_POOL_POLICY.strategy),
    idleWeightPerHour: numEnv(
      env[RELAY_POOL_ENV_KEYS.idleWeightPerHour],
      DEFAULT_RELAY_POOL_POLICY.idleWeightPerHour,
    ),
    idleWeightMax: numEnv(
      env[RELAY_POOL_ENV_KEYS.idleWeightMax],
      DEFAULT_RELAY_POOL_POLICY.idleWeightMax,
    ),
    preferExpiring: boolEnv(
      env[RELAY_POOL_ENV_KEYS.preferExpiring],
      DEFAULT_RELAY_POOL_POLICY.preferExpiring,
    ),
    expiringSoonMs: numEnv(
      env[RELAY_POOL_ENV_KEYS.expiringSoonMs],
      DEFAULT_RELAY_POOL_POLICY.expiringSoonMs,
    ),
    preferLowCredit: boolEnv(
      env[RELAY_POOL_ENV_KEYS.preferLowCredit],
      DEFAULT_RELAY_POOL_POLICY.preferLowCredit,
    ),
    creditFloor: numEnv(
      env[RELAY_POOL_ENV_KEYS.creditFloor],
      DEFAULT_RELAY_POOL_POLICY.creditFloor,
    ),
    maxInFlightGlobal: numEnv(
      env[RELAY_POOL_ENV_KEYS.maxInFlightGlobal],
      DEFAULT_RELAY_POOL_POLICY.maxInFlightGlobal,
    ),
    crossDomainFallback: boolEnv(
      env[RELAY_POOL_ENV_KEYS.crossDomainFallback],
      DEFAULT_RELAY_POOL_POLICY.crossDomainFallback,
    ),
  }
}

// =============================================================================
// 只读视图(面板/排障用;立因@2026-10-29:这八枚钮此前只活在代码里,
// .env.example 零命中 ⇒ 换机/排障无从发现,运维在面板上也看不到当前生效档位)
// =============================================================================

/** 钮值类型(与 RelayPoolPolicy 的取值域一致,禁 any) */
type RelayPoolKnobValue = number | boolean | RelayPoolStrategy

/** 钮的种类(决定走哪一把 env 解析尺) */
type RelayPoolKnobKind = 'number' | 'boolean' | 'strategy'

/** 登记表条目:env 钮名/策略键名/种类/一句话语义(面板 tooltip 单源) */
interface RelayPoolKnobSpec {
  name: keyof RelayPoolPolicy
  envKey: string
  kind: RelayPoolKnobKind
  description: string
}

/**
 * 八枚钮的登记表。**新增钮必须同笔在这里登记**,否则 relayPoolPolicyView 的
 * registryComplete 翻 false(relay-pool-policy-view.test.ts 钉住"登记表键集 ==
 * DEFAULT_RELAY_POOL_POLICY 键集 == RELAY_POOL_ENV_KEYS 值集"三方对账)——
 * 这一格是"钮只活在代码里、面板看不见"这个失效方向的封口。
 */
const RELAY_POOL_KNOB_SPECS: readonly RelayPoolKnobSpec[] = [
  {
    name: 'strategy',
    envKey: RELAY_POOL_ENV_KEYS.strategy,
    kind: 'strategy',
    description:
      '选号策略:deterministic(默认)/ weighted_random / smart(快续期优先)/ usage(最少使用)/ cheap(最便宜)/ fast(最快)/ fit(最小上下文)/ drain(到期前排空)',
  },
  {
    name: 'idleWeightPerHour',
    envKey: RELAY_POOL_ENV_KEYS.idleWeightPerHour,
    kind: 'number',
    description: '闲置加权:每闲置 1 小时加的分(<=0 = 关闭加权)',
  },
  {
    name: 'idleWeightMax',
    envKey: RELAY_POOL_ENV_KEYS.idleWeightMax,
    kind: 'number',
    description: '闲置加权封顶分(闲置再久也不无限抬分)',
  },
  {
    name: 'preferExpiring',
    envKey: RELAY_POOL_ENV_KEYS.preferExpiring,
    kind: 'boolean',
    description: '同优先级内让「窗口内将到期」的号排前(临期票先消耗,降低整池集体过期断档)',
  },
  {
    name: 'expiringSoonMs',
    envKey: RELAY_POOL_ENV_KEYS.expiringSoonMs,
    kind: 'number',
    description: '「临期」窗口(毫秒,默认 168 小时 = 604800000)',
  },
  {
    name: 'preferLowCredit',
    envKey: RELAY_POOL_ENV_KEYS.preferLowCredit,
    kind: 'boolean',
    description:
      '同优先级内让积分更低的号排前(低分号先消耗,避免积分过期浪费;读不到积分的号恒排最后)',
  },
  {
    name: 'creditFloor',
    envKey: RELAY_POOL_ENV_KEYS.creditFloor,
    kind: 'number',
    description: '积分地板(<=0 = 关闭过滤;读不到积分信息的号一律保留,滤空即回落全集)',
  },
  {
    name: 'maxInFlightGlobal',
    envKey: RELAY_POOL_ENV_KEYS.maxInFlightGlobal,
    kind: 'number',
    description: '全局在途并发上限钮值(<=0 = 关闭闸;闸本体住 relay-account-shared-state)',
  },
  {
    name: 'crossDomainFallback',
    envKey: RELAY_POOL_ENV_KEYS.crossDomainFallback,
    kind: 'boolean',
    description: '跨域互兜(仅对有域概念的 workbuddy 行生效;过滤清空即回落全域并记标签)',
  },
]

/** 单枚钮的可展示面 */
export interface RelayPoolKnobView {
  /** 策略字段名(camelCase,与 RelayPoolPolicy 的键逐字同源) */
  name: keyof RelayPoolPolicy
  /** env 钮名(与 RELAY_POOL_ENV_KEYS 的值逐字同源) */
  envKey: string
  kind: RelayPoolKnobKind
  /** 当前生效值 = readRelayPoolPolicy 读出的那一档(与消费方同一把尺,零复算) */
  effective: RelayPoolKnobValue
  /** 默认档值(DEFAULT_RELAY_POOL_POLICY 单源) */
  defaultValue: RelayPoolKnobValue
  /** 生效值 ≠ 默认值(即"这枚钮被 env 改过且被代码认出") */
  differsFromDefault: boolean
  /** env 原文:undefined = 环境里没这个键;空白串 = 设了空值 ⇒ 两种都算走默认档 */
  rawEnv: string | undefined
  /** rawEnv 非空但代码认不出 ⇒ 已回落默认并在此点名(§0.3:脏值绝不冒充合法档) */
  invalidEnv: boolean
  /** 一句话语义(面板/日志直接展示,不在调用方另写一份) */
  description: string
}

/** 八枚钮 + 对账结论的整档视图 */
export interface RelayPoolPolicyView {
  /** 按 RELAY_POOL_KNOB_SPECS 顺序逐枚展开 */
  knobs: RelayPoolKnobView[]
  /** 生效策略整档(与 readRelayPoolPolicy(env) 逐键等值) */
  policy: RelayPoolPolicy
  /** 登记表键集 ⇄ 策略键集 ⇄ env 钮名集三方对账结论 */
  registryComplete: boolean
  /** 策略里有、登记表没登记 ⇒ 面板读不到的钮(必须显式点名,不得当成"没有这一钮") */
  missingKnobs: string[]
  /** 登记表里有、策略里没有的钮名(没有默认档可比 ⇒ 不进 knobs) */
  orphanKnobs: string[]
  /** 偏离默认档的钮数 */
  deviatedKnobs: number
  /** env 写了脏值而回落默认的钮数(>0 ⇒ 有人在 .env 里写了代码认不出的形态) */
  invalidEnvKnobs: number
  /** true = 生效档与 DEFAULT_RELAY_POOL_POLICY 逐键等值(既有确定性选号行为,未开任何新能力) */
  allDefault: boolean
}

function resolveKnobEnv(
  kind: RelayPoolKnobKind,
  raw: string | undefined,
  def: RelayPoolKnobValue,
): KnobResolution<RelayPoolKnobValue> {
  if (kind === 'number') return resolveNumEnv(raw, def as number)
  if (kind === 'boolean') return resolveBoolEnv(raw, def as boolean)
  return resolveStrategyEnv(raw, def as RelayPoolStrategy)
}

/**
 * 把八枚钮输出成可展示结构(纯函数、零 IO:env 作参数注入,默认 process.env;
 * 不摸时钟、不摸数据库、不发网络)。
 * effective 一律取 readRelayPoolPolicy 的结果(消费方真正读到的那一档),invalid
 * 一律取同一批 resolve* 原语 ⇒ 视图与选号行为结构上不可能分叉。
 */
export function relayPoolPolicyView(env: EnvLike = process.env): RelayPoolPolicyView {
  const policy = readRelayPoolPolicy(env)
  const policyKeys = Object.keys(DEFAULT_RELAY_POOL_POLICY) as (keyof RelayPoolPolicy)[]
  const specNames = new Set<string>(RELAY_POOL_KNOB_SPECS.map((s) => s.name))
  const missingKnobs = policyKeys.filter((k) => !specNames.has(k))
  const orphanKnobs = RELAY_POOL_KNOB_SPECS.map((s) => s.name).filter(
    (k) => !policyKeys.includes(k),
  )
  const knobs: RelayPoolKnobView[] = []
  for (const spec of RELAY_POOL_KNOB_SPECS) {
    if (!policyKeys.includes(spec.name)) continue
    const raw = env[spec.envKey]
    const def = DEFAULT_RELAY_POOL_POLICY[spec.name]
    const res = resolveKnobEnv(spec.kind, raw, def)
    const effective = policy[spec.name]
    knobs.push({
      name: spec.name,
      envKey: spec.envKey,
      kind: spec.kind,
      effective,
      defaultValue: def,
      differsFromDefault: effective !== def,
      rawEnv: raw,
      invalidEnv: res.invalid,
      description: spec.description,
    })
  }
  const deviatedKnobs = knobs.filter((k) => k.differsFromDefault).length
  const invalidEnvKnobs = knobs.filter((k) => k.invalidEnv).length
  return {
    knobs,
    policy,
    registryComplete: missingKnobs.length === 0 && orphanKnobs.length === 0,
    missingKnobs,
    orphanKnobs,
    deviatedKnobs,
    invalidEnvKnobs,
    allDefault: deviatedKnobs === 0,
  }
}

// =============================================================================
// 候选行形状(结构化最小面:db 行 AiRelayAccountPool 天然满足,测试夹具零 mock)
// =============================================================================

export interface PoolCandidateRow {
  id: string
  providerCode: string
  /** 越小越优先(0 = 最高) */
  priority: number
  /** 基础权重 */
  weight: number
  /** 连续失败次数(2026-12-12 立:选号折损用;缺省视为 0) */
  consecutiveFailures?: number
  lastUsedAt: Date | null
  tokenExpiresAt: Date | null
  /** jsonb 明文元数据(积分/域信息住这里;非对象一律按"无信息"处理) */
  extraMetadata?: unknown
}

// =============================================================================
// extraMetadata 读取(判不了 ⇒ 保留/放行,永不因数据脏而排空候选)
// =============================================================================

function metaObject(raw: unknown): Record<string, unknown> | null {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>
  }
  if (typeof raw === 'string') {
    try {
      const parsed: unknown = JSON.parse(raw)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null
    } catch {
      return null
    }
  }
  return null
}

function finiteNumber(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }
  return null
}

/** 积分取值键序(首个命中有限数生效);全不命中 ⇒ null = 判不了 */
const CREDIT_META_KEYS = ['creditRemaining', 'credit', 'balanceCents'] as const

export function creditOfRow(row: PoolCandidateRow): number | null {
  const meta = metaObject(row.extraMetadata)
  if (!meta) return null
  for (const key of CREDIT_META_KEYS) {
    const n = finiteNumber(meta[key])
    if (n !== null) return n
  }
  return null
}

/**
 * 号行的域键(跨域互兜的取材)。
 * 仅 workbuddy 行有域概念:extraMetadata.domain 经 resolveRealm 单源换算
 * ('workbuddy.ai'/*.workbuddy.ai → 'global';缺失/其他 → 'cn',与适配器选
 * 上游基址同一把尺子)。其他 provider ⇒ null(无域,域过滤恒放行)。
 */
export function domainKeyOfRow(row: PoolCandidateRow): 'cn' | 'global' | null {
  // 2026-11-17 扩展:workbuddy 仍走 resolveRealm(域原文换算);其他 provider 的
  // extraMetadata.region / regions 交给 relay-model-route.accountRegionOfRow 单源判定。
  if (row.providerCode === 'workbuddy') {
    const meta = metaObject(row.extraMetadata)
    const domain = typeof meta?.domain === 'string' ? meta.domain : ''
    return resolveRealm(domain)
  }
  return accountRegionOfRow(row)
}

// =============================================================================
// 打分
// =============================================================================

/** 闲置小时数(null = 从未用过 ⇒ Infinity,由封顶收敛) */
function idleHoursOf(row: PoolCandidateRow, nowMs: number): number {
  if (!row.lastUsedAt) return Number.POSITIVE_INFINITY
  return Math.max(0, (nowMs - row.lastUsedAt.getTime()) / HOUR_MS)
}

/** 闲置加分:min(闲置小时 × perHour, max);perHour<=0 ⇒ 0(关闭) */
function idleBonusOf(row: PoolCandidateRow, nowMs: number, policy: RelayPoolPolicy): number {
  if (policy.idleWeightPerHour <= 0) return 0
  const hours = idleHoursOf(row, nowMs)
  const raw = hours * policy.idleWeightPerHour
  return Math.min(Number.isFinite(raw) ? raw : policy.idleWeightMax, policy.idleWeightMax)
}

/** 是否「窗口内将到期」(含已过期;无到期时刻 ⇒ 判不了 ⇒ 不算临期) */
function isExpiringSoon(row: PoolCandidateRow, nowMs: number, policy: RelayPoolPolicy): boolean {
  if (!row.tokenExpiresAt) return false
  return row.tokenExpiresAt.getTime() - nowMs <= policy.expiringSoonMs
}

/** 有效权重 = max(基础权重, 0) + 闲置加分(加权随机与确定性排序共用这一把尺) */
function effectiveWeightOf(row: PoolCandidateRow, nowMs: number, policy: RelayPoolPolicy): number {
  const base = Math.max(0, row.weight) + idleBonusOf(row, nowMs, policy)
  // 2026-12-12 立:连续失败折损 —— 上游限流(豆包 710022004)/鉴权失败的号,
  // 权重按 1/(1+2×失败次数) 折,让"最近没失败过"的号排前面(实测 10 号 9 限流时,
  // 无折损会反复先打限流号、每次请求白烧 1-3 秒才回落)。
  // 不归零:失败号保留探索余量,整池限流时容量不假性归零。
  const fails = Math.max(0, Math.trunc(row.consecutiveFailures ?? 0))
  if (fails === 0) return base
  return base / (1 + 2 * fails)
}

// =============================================================================
// 排序(两种策略)
// =============================================================================

/**
 * 确定性排序:priority asc → [preferExpiring 时临期先] → 有效权重 desc → 最久未用 asc。
 * preferExpiring 关 + perHour 供 0 ⇒ 逐字还原改造前的 weight desc + lastUsedAt asc 序。
 */
export function orderDeterministic<T extends PoolCandidateRow>(
  rows: T[],
  nowMs: number,
  policy: RelayPoolPolicy,
): T[] {
  return [...rows].sort((a, b) => {
    const byPriority = a.priority - b.priority
    if (byPriority !== 0) return byPriority
    if (policy.preferLowCredit) {
      const ca = creditOfRow(a)
      const cb = creditOfRow(b)
      // 积分升序:低分号先跑。读不到积分(null)⇒ 视作 +∞ 排最后(不偏爱也不饿死)。
      const va = ca === null ? Number.POSITIVE_INFINITY : ca
      const vb = cb === null ? Number.POSITIVE_INFINITY : cb
      const byCredit = va - vb
      if (byCredit !== 0) return byCredit
    }
    if (policy.preferExpiring) {
      const byExpiring =
        (isExpiringSoon(a, nowMs, policy) ? 0 : 1) - (isExpiringSoon(b, nowMs, policy) ? 0 : 1)
      if (byExpiring !== 0) return byExpiring
    }
    const byScore = effectiveWeightOf(b, nowMs, policy) - effectiveWeightOf(a, nowMs, policy)
    if (byScore !== 0) return byScore
    return (a.lastUsedAt?.getTime() ?? 0) - (b.lastUsedAt?.getTime() ?? 0)
  })
}

/**
 * 加权随机(无放回抽样到全序):每轮按有效权重抽一枚,抽完移除。
 * rng 注入 ⇒ 测试可用种子序列复现;rng 产出脏值(NaN/越界)⇒ 按 0 处理(取首个
 * 累计覆盖点,失效方向是"仍产出一个全序",绝不空手而归)。
 * 总权重 <= 0(全零权 + 加权关)⇒ 回落确定性排序(候选一枚都不能丢)。
 */
function orderWeighted<T extends PoolCandidateRow>(
  rows: T[],
  nowMs: number,
  policy: RelayPoolPolicy,
  rng: () => number,
): T[] {
  const total = rows.reduce((sum, r) => sum + effectiveWeightOf(r, nowMs, policy), 0)
  if (!(total > 0)) return orderDeterministic(rows, nowMs, policy)
  const pool = [...rows]
  const out: T[] = []
  let weightSum = total
  while (pool.length > 0) {
    const rollRaw = rng()
    const roll = Number.isFinite(rollRaw) && rollRaw >= 0 && rollRaw < 1 ? rollRaw : 0
    let pick = roll * weightSum
    let idx = pool.length - 1
    for (let i = 0; i < pool.length; i++) {
      const row = pool[i]
      if (!row) continue
      const w = effectiveWeightOf(row, nowMs, policy)
      if (pick < w) {
        idx = i
        break
      }
      pick -= w
    }
    const chosen = pool.splice(idx, 1)[0]
    if (chosen) out.push(chosen)
    weightSum = Math.max(
      0,
      weightSum - (chosen ? Math.max(0, chosen.weight) + idleBonusOf(chosen, nowMs, policy) : 0),
    )
  }
  return out
}

// =============================================================================
// 扩展策略(2026-12-20,对标 Magpie 账号/路由组选择:smart / usage / cheap / fast / fit / drain)
// 全部读取 extraMetadata 可选指标;指标缺失按各策略「未知」纪律排位(绝不编造),
// 排序结果仍保留全量候选(只换顺序不丢号),同指标用确定性排序兜底。
// =============================================================================

function metaNumberByKeys(row: PoolCandidateRow, keys: readonly string[]): number | null {
  const meta = metaObject(row.extraMetadata)
  if (!meta) return null
  for (const key of keys) {
    const n = finiteNumber(meta[key])
    if (n !== null) return n
  }
  return null
}

function metaTimeByKeys(row: PoolCandidateRow, keys: readonly string[]): number | null {
  const meta = metaObject(row.extraMetadata)
  if (!meta) return null
  for (const key of keys) {
    const raw = meta[key]
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      return raw < 1_000_000_000_000 ? raw * 1000 : raw
    }
    if (typeof raw === 'string' && raw.trim()) {
      const asNumber = Number(raw)
      if (Number.isFinite(asNumber)) return asNumber < 1_000_000_000_000 ? asNumber * 1000 : asNumber
      const parsed = Date.parse(raw)
      if (Number.isFinite(parsed)) return parsed
    }
  }
  return null
}

/** 额度剩余(取 extraMetadata 优先,再回落积分口径 creditOfRow) */
export function quotaRemainingOf(row: PoolCandidateRow): number | null {
  const meta = metaObject(row.extraMetadata)
  const keys = ['quotaRemaining', 'quotaLeft', 'remainingQuota', 'remaining', 'quota_remaining', 'quota_left'] as const
  if (meta) {
    for (const key of keys) {
      const n = finiteNumber(meta[key])
      if (n !== null && n >= 0) return n
    }
  }
  return creditOfRow(row)
}

/** 额度上限(读不到 ⇒ null,pace 按绝对剩余小时耗率排序) */
export function quotaLimitOf(row: PoolCandidateRow): number | null {
  const n = metaNumberByKeys(row, ['quotaLimit', 'quotaTotal', 'creditLimit', 'windowLimit', 'totalQuota', 'limit'])
  return n !== null && n > 0 ? n : null
}

/** 续期/重置时刻(ms):extraMetadata 常见别称优先,缺失回落账号 tokenExpiresAt */
export function renewalAtOf(row: PoolCandidateRow): number | null {
  const t = metaTimeByKeys(row, [
    'renewsAt', 'renewAt', 'resetsAt', 'resetAt', 'quotaResetAt',
    'windowResetsAt', 'renew_at', 'reset_at', 'renews_at', 'resets_at',
  ])
  if (t !== null) return t
  return row.tokenExpiresAt ? row.tokenExpiresAt.getTime() : null
}

/** 用量指标(越少越优先;读不到返 null,按 Magpie「未知视作未使用」处理) */
export function usageMetricOf(row: PoolCandidateRow): number | null {
  const n = metaNumberByKeys(row, [
    'tokensUsed', 'tokensToday', 'usedTokens', 'requestCount', 'usageCount',
    'tokens_used', 'used_tokens', 'request_count', 'usage_count',
  ])
  return n !== null && n >= 0 ? n : null
}

/** 成本/单价指标(越低越优先) */
export function unitCostOf(row: PoolCandidateRow): number | null {
  const n = metaNumberByKeys(row, [
    'costPerMillion', 'pricePerMillion', 'inputPricePerMillion', 'unitCost', 'inputPrice', 'cost',
    'cost_per_million', 'price_per_million', 'input_price', 'unit_cost',
  ])
  return n !== null && n >= 0 ? n : null
}

/** 延迟指标 ms(越低越优先;<=0 视为未测量) */
export function latencyMsOf(row: PoolCandidateRow): number | null {
  const n = metaNumberByKeys(row, [
    'latencyMs', 'avgLatencyMs', 'lastLatencyMs', 'ttftMs', 'responseMs',
    'latency_ms', 'avg_latency_ms', 'last_latency_ms', 'ttft_ms',
  ])
  return n !== null && n > 0 ? n : null
}

/** 上下文窗口 tokens(越小越优先;<=0 视为未知) */
export function contextWindowOf(row: PoolCandidateRow): number | null {
  const n = metaNumberByKeys(row, [
    'contextWindow', 'maxContextTokens', 'contextTokens', 'context_window', 'max_context_tokens', 'ctxWindow',
  ])
  return n !== null && n > 0 ? n : null
}

/** 到期前排空速率 pace = 剩余额度占比(或无上限时按绝对值) / 距重置小时数(至少 1 小时) */
export function paceOf(row: PoolCandidateRow, nowMs: number): number | null {
  const remaining = quotaRemainingOf(row)
  if (remaining === null) return null
  if (remaining <= 0) return 0
  const resetAt = renewalAtOf(row)
  if (resetAt === null) return null
  const hours = Math.max(1, (resetAt - nowMs) / HOUR_MS)
  const limit = quotaLimitOf(row)
  const share = limit !== null ? remaining / limit : remaining
  return share / hours
}

function deterministicRankOf<T extends PoolCandidateRow>(
  rows: T[],
  nowMs: number,
  policy: RelayPoolPolicy,
): Map<T, number> {
  return new Map(orderDeterministic(rows, nowMs, policy).map((r, i) => [r, i]))
}

export function orderSmart<T extends PoolCandidateRow>(
  rows: T[],
  nowMs: number,
  policy: RelayPoolPolicy,
): T[] {
  const rank = deterministicRankOf(rows, nowMs, policy)
  return [...rows].sort((a, b) => {
    const ra = quotaRemainingOf(a)
    const rb = quotaRemainingOf(b)
    const depleted = (ra !== null && ra <= 0 ? 1 : 0) - (rb !== null && rb <= 0 ? 1 : 0)
    if (depleted !== 0) return depleted
    const ta = renewalAtOf(a)
    const tb = renewalAtOf(b)
    if (ta !== null && tb !== null && ta !== tb) return ta - tb
    if (ta === null && tb !== null) return 1
    if (ta !== null && tb === null) return -1
    return (rank.get(a) ?? 0) - (rank.get(b) ?? 0)
  })
}

export function orderUsage<T extends PoolCandidateRow>(
  rows: T[],
  nowMs: number,
  policy: RelayPoolPolicy,
): T[] {
  const rank = deterministicRankOf(rows, nowMs, policy)
  return [...rows].sort((a, b) => {
    const ua = usageMetricOf(a) ?? 0
    const ub = usageMetricOf(b) ?? 0
    if (ua !== ub) return ua - ub
    const la = a.lastUsedAt?.getTime() ?? 0
    const lb = b.lastUsedAt?.getTime() ?? 0
    if (la !== lb) return la - lb
    return (rank.get(a) ?? 0) - (rank.get(b) ?? 0)
  })
}

export function orderCheap<T extends PoolCandidateRow>(
  rows: T[],
  nowMs: number,
  policy: RelayPoolPolicy,
): T[] {
  const rank = deterministicRankOf(rows, nowMs, policy)
  return [...rows].sort((a, b) => {
    const ca = unitCostOf(a)
    const cb = unitCostOf(b)
    if (ca !== null && cb !== null && ca !== cb) return ca - cb
    if (ca === null && cb !== null) return 1
    if (ca !== null && cb === null) return -1
    return (rank.get(a) ?? 0) - (rank.get(b) ?? 0)
  })
}

export function orderFast<T extends PoolCandidateRow>(
  rows: T[],
  nowMs: number,
  policy: RelayPoolPolicy,
): T[] {
  const rank = deterministicRankOf(rows, nowMs, policy)
  return [...rows].sort((a, b) => {
    const fa = latencyMsOf(a)
    const fb = latencyMsOf(b)
    if (fa !== null && fb !== null && fa !== fb) return fa - fb
    if (fa === null && fb !== null) return 1
    if (fa !== null && fb === null) return -1
    return (rank.get(a) ?? 0) - (rank.get(b) ?? 0)
  })
}

export function orderFit<T extends PoolCandidateRow>(
  rows: T[],
  nowMs: number,
  policy: RelayPoolPolicy,
  requestTokens?: number,
): T[] {
  const rank = deterministicRankOf(rows, nowMs, policy)
  const need = requestTokens && requestTokens > 0 ? requestTokens : 0
  const bucketOf = (row: T): number => {
    const w = contextWindowOf(row)
    if (w === null) return 2
    if (need > 0 && w < need) return 3
    return 0
  }
  return [...rows].sort((a, b) => {
    const ba = bucketOf(a)
    const bb = bucketOf(b)
    if (ba !== bb) return ba - bb
    if (ba === 0) {
      const wa = contextWindowOf(a) as number
      const wb = contextWindowOf(b) as number
      if (wa !== wb) return wa - wb
    }
    return (rank.get(a) ?? 0) - (rank.get(b) ?? 0)
  })
}

export function orderDrain<T extends PoolCandidateRow>(
  rows: T[],
  nowMs: number,
  policy: RelayPoolPolicy,
): T[] {
  const rank = deterministicRankOf(rows, nowMs, policy)
  return [...rows].sort((a, b) => {
    const pa = paceOf(a, nowMs)
    const pb = paceOf(b, nowMs)
    if (pa !== null && pb !== null && pa !== pb) return pb - pa
    if (pa === null && pb !== null) return 1
    if (pa !== null && pb === null) return -1
    return (rank.get(a) ?? 0) - (rank.get(b) ?? 0)
  })
}

// =============================================================================
// 过滤(credit_floor / cross_domain;两者都受"永不排空"纪律约束)
// =============================================================================

export interface FilterOutcome<T> {
  rows: T[]
  /** true = 过滤会把候选清空,已回落未过滤集(调用方须把这一事实记进日志/结论) */
  fallbackApplied: boolean
}

/** 积分地板过滤:地板<=0 关闭;行无积分信息(判不了)保留;清空 ⇒ 回落全集 */
function filterCreditFloor<T extends PoolCandidateRow>(rows: T[], floor: number): FilterOutcome<T> {
  if (!(floor > 0)) return { rows, fallbackApplied: false }
  const kept = rows.filter((r) => {
    const credit = creditOfRow(r)
    return credit === null || credit >= floor
  })
  if (kept.length > 0) return { rows: kept, fallbackApplied: false }
  return { rows, fallbackApplied: rows.length > 0 }
}

/** 域过滤:requestedDomain 为 null ⇒ 不过滤;无域概念的行恒保留;清空 ⇒ 回落全集 */
function filterByDomain<T extends PoolCandidateRow>(
  rows: T[],
  requestedDomain: 'cn' | 'global' | null,
): FilterOutcome<T> {
  if (requestedDomain === null) return { rows, fallbackApplied: false }
  const kept = rows.filter((r) => {
    const d = domainKeyOfRow(r)
    return d === null || d === requestedDomain
  })
  if (kept.length > 0) return { rows: kept, fallbackApplied: false }
  return { rows, fallbackApplied: rows.length > 0 }
}

// =============================================================================
// 选号管线(消费方唯一入口)
// =============================================================================

/** 过滤回空的标签(日志与结论里的 reason tag 唯一词表) */
export type PoolFallbackTag = 'credit_floor_fallback' | 'cross_domain_fallback'

export interface PoolSelectionOptions {
  policy: RelayPoolPolicy
  /** 时钟注入(默认 Date.now;测试用固定时刻) */
  nowMs?: number
  /** 加权随机的随机源(默认 Math.random;测试注入种子序列 ⇒ 复现) */
  rng?: () => number
  /** 请求域(会话亲和账号所在域);null/undefined = 不做域过滤 */
  requestedDomain?: 'cn' | 'global' | null
  /**
   * 显式区(2026-11-17 立):来自 `<平台>/<区>/<模型>` 三段前缀或 `IHUI_RELAY_MODEL_REGION_JSON`
   * 的模型区规则。它**优先于** requestedDomain,且不受 crossDomainFallback 开关限制 ——
   * 用户/规则已经写明区,再让默认关闭的开关把意图吞掉等于「写了不算」。
   */
  explicitRegion?: 'cn' | 'global' | null
  /** 请求估算 tokens（fit 策略用来判断哪些号的上下文窗口装得下） */
  requestTokens?: number
}

export interface PoolSelectionOutcome<T> {
  rows: T[]
  /** 命中的"永不排空"回落标签(空 = 全部过滤都按预期生效) */
  fallbacks: PoolFallbackTag[]
  strategy: RelayPoolStrategy
}

/**
 * 管线:credit_floor 过滤 → (flag 开时)域过滤 → 按策略排序。
 * 只做"排序 + 可回退的过滤",不做冷却/亲和(那些住 forwarder,依赖 IO)。
 */
export function selectPoolOrdered<T extends PoolCandidateRow>(
  rows: T[],
  opts: PoolSelectionOptions,
): PoolSelectionOutcome<T> {
  const nowMs = opts.nowMs ?? Date.now()
  const fallbacks: PoolFallbackTag[] = []
  let working = rows
  const credit = filterCreditFloor(working, opts.policy.creditFloor)
  working = credit.rows
  if (credit.fallbackApplied) fallbacks.push('credit_floor_fallback')
  // 显式区 ⇒ 恒过滤(开关只管「亲和域互兜」这一档,不替用户撤销显式意图)
  const domainRequest = opts.explicitRegion ?? opts.requestedDomain ?? null
  if (opts.policy.crossDomainFallback || opts.explicitRegion) {
    const domain = filterByDomain(working, domainRequest)
    working = domain.rows
    if (domain.fallbackApplied) fallbacks.push('cross_domain_fallback')
  }
  let ordered: T[]
  switch (opts.policy.strategy) {
    case 'weighted_random':
      ordered = orderWeighted(working, nowMs, opts.policy, opts.rng ?? Math.random)
      break
    case 'smart':
      ordered = orderSmart(working, nowMs, opts.policy)
      break
    case 'usage':
      ordered = orderUsage(working, nowMs, opts.policy)
      break
    case 'cheap':
      ordered = orderCheap(working, nowMs, opts.policy)
      break
    case 'fast':
      ordered = orderFast(working, nowMs, opts.policy)
      break
    case 'fit':
      ordered = orderFit(working, nowMs, opts.policy, opts.requestTokens)
      break
    case 'drain':
      ordered = orderDrain(working, nowMs, opts.policy)
      break
    case 'deterministic':
    default:
      ordered = orderDeterministic(working, nowMs, opts.policy)
      break
  }
  return { rows: ordered, fallbacks, strategy: opts.policy.strategy }
}

// =============================================================================
// 测试出口(§22c 镜像判据单源;本文件非 CLI,无 main ⇒ §22d 守卫不适用)
// =============================================================================

export const __test__ = {
  DEFAULT_RELAY_POOL_POLICY,
  RELAY_POOL_ENV_KEYS,
  RELAY_POOL_KNOB_SPECS,
  HOUR_MS,
  readRelayPoolPolicy,
  relayPoolPolicyView,
  creditOfRow,
  domainKeyOfRow,
  idleHoursOf,
  idleBonusOf,
  isExpiringSoon,
  effectiveWeightOf,
  orderDeterministic,
  orderWeighted,
  quotaRemainingOf,
  quotaLimitOf,
  renewalAtOf,
  usageMetricOf,
  unitCostOf,
  latencyMsOf,
  contextWindowOf,
  paceOf,
  orderSmart,
  orderUsage,
  orderCheap,
  orderFast,
  orderFit,
  orderDrain,
  filterCreditFloor,
  filterByDomain,
  selectPoolOrdered,
}

/**
 * admin 号池列表的归属筛选 → SQL 条件(纯函数,2026-10-31 立,ownerListCondition
 * 镜像测试钉住分支)。ops/缺省 → 运营池(owner IS NULL,存量视图零变化);
 * all → 不限(返回 null = 不加条件);me → 当前登录用户个人池(登录态判空由
 * handler 层 fail-closed 401,本函数只做条件生成);shared → 本人/他人标记为
 * shared_to_ops=true 的号(全局开放标记模型,2026-11-07 立);其余值 → 按
 * ownerUserId 精确筛。
 */
export function ownerListCondition(
  owner: string | undefined,
  meUserId: string | undefined,
): SQL | null {
  if (!owner || owner === 'ops') return isNull(aiRelayAccountPool.ownerUserId)
  if (owner === 'me') return meUserId ? eq(aiRelayAccountPool.ownerUserId, meUserId) : null
  if (owner === 'all') return null
  if (owner === 'shared') return eq(aiRelayAccountPool.sharedToOps, true)
  return eq(aiRelayAccountPool.ownerUserId, owner)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
