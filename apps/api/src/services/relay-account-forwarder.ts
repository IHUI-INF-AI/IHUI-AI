// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第三方 AI IDE 账号池转发器(2026-10-22 立,对标码道网关 CodeArtsGateway)。
 *
 * 定位:/v1 公开链路在「渠道 key 池无候选」时回落到账号池(trae/workbuddy/codearts),
 * 由 relay-upstream-forwarder.forwardToChannel 在 candidates.length===0 处调用。
 * 返回形状与渠道路径完全一致(ForwardResult),v1-public 消费端零改动。
 *
 * 设计(对标 + 超越码道):
 * - 模型→平台反查:join ai_model_config(_models),providerCode ∈ RELAY_PROVIDERS 且启用;60s 进程缓存
 * - 选号:priority asc → 有效权重 desc → lastUsedAt asc(未用优先),跳过冷却中的号;上限 3 号 failover
 *   (O93 起策略钮与打分住 relay-pool-policy.ts 单源:weighted_random / 闲置加权 / 临期优先 /
 *   积分地板 / 跨域互兜,默认档保持上述既有顺序;过滤排空一律回落未过滤集并留标签)
 * - 会话亲和:affinityKey(apiKeyId)+model → 同账号,30 分钟 TTL(Trae 多轮上下文连续性靠它;
 *   30–60 分钟是社区风控实践中"同会话不致跨号漂移"的下限)
 * - 多实例协同(2026-10-22):冷却/亲和走 relay-account-shared-state(Redis 优先、
 *   内存兜底);连续失败计数仍为进程级(计数是启发式,不要求跨实例一致)
 * - failover 全量回放:换号/401 自愈一律用完整 messages 数组重建请求重放,不截断;
 *   流式场景下失败号从不向客户端吐过字节,新号 SSE 从头开始、不断流
 * - 双执行路径:适配器定义 executeChat(多段式协议,如 Trae remote 两步会话)直接整体执行;
 *   否则走通用单请求路径 buildChatRequest → fetch → translateStreamChunk/translateNonStream
 * - 401 自愈:鉴权失败 → 适配器 refreshToken → 回写号池 → 重试一次(对标码道 token 自动续期)
 * - 熔断分层(超越码道的单一冷却):
 *   · 连续 3 败 → 60s 冷却;rate → max(60s, 上游 Retry-After/x-ratelimit-reset),封顶 1h;
 *     credit → 12h;risk(4015/4019/4010/4013)→ 30m 起、连续命中翻倍;
 *     session_dead → 永久摘除(tempUnschedulable)
 *     冷却到期时间经 shared-state 跨实例共享(Redis 优先、内存兜底)
 *   · 请求级错误(参数非法/超长/审核)不罚号(直接透传失败,不计数不冷却)
 * - 账号级并发上限(2026-10-22):同一账号在途请求默认 ≤3,超出则 failover 到下一候选
 *   (上游对单账号并发极敏感;这是与"每账号独立代理出口"配套的第二道指纹护栏)
 * - 全局在途并发闸(O93,对标 pool.max_in_flight_global):钮值住 relay-pool-policy,
 *   计数住 relay-account-shared-state(Redis INCR/DECR + TTL 安全网、内存兜底);
 *   达上限像冷却一样跳过该候选,绝不排队久等(关闭档零 Redis 往返)
 * - 出口代理:行.proxyUrl → undici ProxyAgent(按 URL 缓存连接池,每号独立出口 IP 降风控)
 * - 流式:上游 SSE 帧逐帧 adapter.translateStreamChunk → OpenAI chunk 重封装 + [DONE];
 *   executeChat 的 chunk 序列合成同款 SSE Response,pipeChannelStream 原样消费
 * - 非流式:上游若强制流式(WorkBuddy),按 content-type 自动聚合 SSE → chat.completion
 *
 * 记账诚实性(2026-10-26 立,审计缺陷 1):流式的「成功」判定**不在拿到响应头时**。
 * 头到 ≠ 号活着把答案说完——半包/断流曾被 recordSuccess 直接洗成 healthy,健康四档与
 * 用量账本因此在读假数。现行口径:StreamTerminal(收尾句柄)由流构造器写入、由用量 tap
 * 读取,判据只在这一处落(§0.6);正常收尾才记成功,断流走既有失败分类记 ok:false,
 * 并计数 relay_stream_interrupt_total{provider_code}。断流坐实不了「凭据失效」:
 * 无 HTTP 状态/业务码的文案匹配不得把号判成票死(见 kindForStreamInterrupt)。
 * 非流式路径不变:body 在 finish 前已读完,那一刻就是「正常收尾」。
 *
 * 上游限流退避(2026-10-26 立,审计缺陷 2):429 的冷却时长改读上游自己的声明
 * (`Retry-After` 秒数或 HTTP-date、`x-ratelimit-reset` 秒数或 epoch),
 * 采用值 = max(RATE_COOLDOWN_MS, 上游秒数) 封顶 RATE_COOLDOWN_MAX_MS,采用的秒数写进
 * 错误消息与日志便于归因;取不到头 ⇒ 保持常量(绝不读成 0,0 = 立刻放号回去再撞一次)。
 *
 * 永不抛错:一切异常折叠为 ForwardFailure/null,调用方继续回退 ai-service(双通道韧性)。
 */
import { createHash, randomUUID } from 'node:crypto'
import { and, asc, desc, eq, inArray, isNull, or, sql } from 'drizzle-orm'
import { ProxyAgent, fetch as undiciFetch } from 'undici'
import {
  aiModelConfig,
  aiModelConfigModels,
  aiRelayAccountPool,
  type AiRelayAccountPool,
} from '@ihui/database'
import { db, dbRead } from '../db/index.js'
import { encryptField } from '../utils/crypto.js'
import { explainUpstreamError } from './upstream-error-explain.js'
import { startStopwatch } from '../utils/elapsed-ms.js'
import {
  recordRelayStreamInterrupt,
  snapshotRelayStreamInterrupts,
} from '../plugins/business-metrics.js'
import { logger } from '../utils/logger.js'
import { assertRelayEgressSafe, directEgressDispatcher } from '../utils/relay-egress-guard.js'
import { isLoopbackSelfService } from '../utils/loopback-self-service-allowlist.js'
import { decryptAccountCredentials, markPoolSyncDirty } from './relay-account-pool-service.js'
import {
  extractDoubaoVerifyData,
  maybeScheduleVerifyFromDoubaoError,
  scheduleDoubaoVerify,
} from './doubao-captcha-dispatch.js'
import {
  ACCOUNT_REFRESH_LOCK_TTL_MS,
  accountPoolRefreshEnabled,
  accountRefreshLockName,
  accountSchedulableCondition,
  accessTokenRejectedPatch,
  isManuallyUnschedulable,
  readAccountForRefresh,
  refreshExpiresAtOf,
  refreshSnapshotSuperseded,
  refreshSuccessExtraMetadataPatch,
} from './relay-account-pool-scheduler.js'
import { isRelayProviderCode, type RelayProviderCode } from './relay-account-format.js'
import { canonicalPoolPublicModelId } from './pool-model-identity.js'
import {
  clearAccountCooldown,
  clearAccountCreditCooldown,
  getAccountsCooldownState,
  getSessionAffinity,
  setAccountCooldown,
  setAccountCreditCooldown,
  setSessionAffinity,
  tryAcquireAccountInflight,
  tryAcquireGlobalInflight,
  tryAcquireSharedLock,
  type GlobalInflightHandle,
} from './relay-account-shared-state.js'
import {
  domainKeyOfRow,
  readRelayPoolPolicy,
  selectPoolOrdered,
  type RelayPoolPolicy,
} from './relay-pool-policy.js'
import { recordAccountUsage } from './relay-account-usage.js'
import {
  isModelNotFoundSignal,
  recordModelNotFound,
  recordModelSuccess,
} from './relay-pool-model-health.js'
import { pickProxyForAccount, reportProxyFailure, reportProxySuccess } from './relay-proxy-pool.js'
import { resolveModelAlias } from './relay-model-catalog.js'
import { resolveWireModel } from './relay-model-wire.js'
import { isFreeModelId } from './model-kind-classifier.js'
import {
  getActiveMiddlewarePlugins,
  isRelayPluginMiddlewareEnabled,
  MiddlewareRejectError,
  runAccountMiddleware,
  runProviderMiddleware,
  type RelayMiddlewareCaller,
  type RelayMiddlewarePlugin,
} from './relay-plugin-middleware.js'
import {
  normalizeRegion,
  parseModelRegionEnv,
  parseProviderPrefix,
  resolveModelRoute,
} from './relay-model-route.js'
import {
  applyStopToCompletion,
  createStopTruncator,
  truncateAtStops,
} from './relay-stop-truncate.js'
import {
  getRelayAdapter,
  isSocketCapableAdapter,
  normalizeStopSequences,
  type AdapterAccountContext,
  type NormalizedChatRequest,
  type RelayUpstreamAdapter,
  type StreamState,
  type UpstreamHttpRequest,
  type UpstreamSocketFactory,
  type UpstreamSocketRequest,
} from './relay-upstream-adapters.js'
import {
  canUseSocketTransport,
  relaySocketFactory,
  socketToSseResponse,
} from './relay-socket-transport.js'
import type { SelectedChannelKey } from './relay-channel-router.js'
import type {
  ForwardResult,
  RelayForwardAttempt,
  UpstreamForwardRequest,
} from './relay-upstream-forwarder.js'
import { poolUpstreamModelsForModel } from './pool-model-routing-server.js'

// =============================================================================
// 常量与进程内状态
// =============================================================================

/** 进程级熔断:连续失败阈值 / 冷却时长 */
const BREAKER_FAILURES = 3
const BREAKER_COOLDOWN_MS = 60_000
/** 积分耗尽/日上限:12h 冷却(对标 workbuddy CoolHard) */
// 2026-12-17:12h → 1h。WorkBuddy 每日签到(00:05/08:05)会重新发放免费额度,
// 旧 12h 冷却会把已经到账的次日额度继续挡在门外半天;1h 后自动重试即可恢复。
const CREDIT_COOLDOWN_MS = 60 * 60 * 1000
/** 风控命中(4015/4019/4010/4013):30 分钟起冷却,连续命中翻倍,封顶 6h */
const RISK_COOLDOWN_MS = 30 * 60 * 1000
const RISK_COOLDOWN_MAX_MS = 6 * 60 * 60 * 1000
/**
 * 风控命中时**同族其他号**的短退避(2026-12-12 修)。
 *
 * 立因(实测):首版把 `riskUntil`(30 分钟起)套给全族,三个小浣熊号同时被
 * 冻 29 分钟 —— 一个号被上游判异常,整个渠道就停摆。风控是**账号级**判定
 * (三个号分别在 873 / 899 / 50 次调用后被各自封,寿命互不相同,IP 若被封
 * 三者应同时死),所以只有命中号该按 30 分钟起翻倍冷却;兄弟号只需一个
 * "别在同一秒挤上去"的短退避,让节奏回到 2.5s 节流即可。
 */
const RISK_FAMILY_COOLDOWN_MS = 90_000
/** 上游限流:60s 软冷却基线(对标 workbuddy CoolSoft);上游自己给了退避时刻就按更长的来 */
const RATE_COOLDOWN_MS = 60_000
/** 2026-12-08:409(上游会话/请求冲突)立即冷却 5 分钟 —— 不罚健康态,只把冲突号暂时挪出候选 */
const CONFLICT_COOLDOWN_MS = 5 * 60 * 1000
/** 上游退避封顶:一句 `Retry-After: 31536000` 不该把号池锁一年(与 RISK_COOLDOWN_MAX_MS 同族) */
const RATE_COOLDOWN_MAX_MS = 60 * 60 * 1000
/** 会话亲和 TTL:30 分钟(同一会话在多轮间保持同号,降低跨号指纹漂移) */
const AFFINITY_TTL_MS = 30 * 60 * 1000
/** 单账号在途请求上限(可选 env 覆盖;超限时换号,不打满上游) */
const ACCOUNT_MAX_INFLIGHT = (() => {
  const n = Number(process.env.IHUI_RELAY_ACCOUNT_MAX_INFLIGHT)
  return Number.isFinite(n) && n >= 1 ? Math.min(8, Math.floor(n)) : 3
})()
/** 模型→平台反查缓存 TTL */
const PROVIDER_CACHE_TTL_MS = 60_000
/** 反查缓存键上限(客户端可传任意模型名,必须封顶防内存增长) */
const PROVIDER_CACHE_MAX = 1_000
/** ProxyAgent 缓存上限(代理池位有限,超限逐出最旧并关闭连接池) */
const PROXY_AGENT_MAX = 64
/** 上游响应头超时:只约束「拿到响应」这一段,流式正文不受影响 */
const UPSTREAM_TIMEOUT_MS = 120_000
/**
 * executeChat 且客户端要的是非流式时,适配器会把整段 SSE 聚合成一个 JSON 才返回:
 * 这一段耗时是完整推理时长,不是「响应头」等待,不能套 120s 响应头超时。
 * 上限与评测客户端 http_timeout(=900s)对齐;过程中 Node/适配器还有 SSE 空闲看门狗(600s)兜底。
 */
const EXECUTE_CHAT_NONSTREAM_TIMEOUT_MS = 900_000

/**
 * 风控敏感族的请求节奏(2026-12-12 立)。
 *
 * 立因:小浣熊对同号的连续自动化调用极敏感。除了 adapter 侧补齐浏览器指纹,
 * 调用侧也必须"像人在打字":同账号两次请求之间至少隔 minGapMs,并带 ±40% 抖动 ——
 * 固定周期同样会被识别成脚本。只对登记在这里的平台生效,其余平台零影响。
 */
const PACED_PROVIDERS: Record<string, { minGapMs: number }> = {
  raccoon: { minGapMs: 2_500 },
}
const lastCallAtByAccount = new Map<string, number>()

async function paceAccountCall(providerCode: string, accountId: string): Promise<void> {
  const rule = PACED_PROVIDERS[providerCode]
  if (!rule) return
  const key = `${providerCode}:${accountId}`
  const last = lastCallAtByAccount.get(key) ?? 0
  const jitter = Math.floor(rule.minGapMs * 0.4 * (Math.random() * 2 - 1))
  const gap = Math.max(500, rule.minGapMs + jitter)
  const wait = last + gap - Date.now()
  if (wait > 0) await new Promise<void>((r) => setTimeout(r, wait))
  lastCallAtByAccount.set(key, Date.now())
  if (lastCallAtByAccount.size > 2_000) {
    for (const k of [...lastCallAtByAccount.keys()].slice(0, 1_000)) {
      lastCallAtByAccount.delete(k)
    }
  }
}

/**
 * 流式收尾句柄(2026-10-26 记账诚实性的唯一载体)。
 *
 * 写入者 = 流构造器(`chunksToSseResponse` / `translateSseResponse`),读取者 = 用量 tap。
 * 构造器在 enqueue 收尾帧 / 抛错**之前**先把结论写定,故 tap 观察到流终结时必读到定局。
 * 判据只在这一处落(§0.6 单一真相源):tap 不另起一套「看到 [DONE] 才算好」的解析。
 */
interface StreamTerminal {
  /** 收尾结论:null = 尚未定局(流还没读完);true = 上游给出合法收尾;false = 断流/半包 */
  endedCleanly: boolean | null
  /** 断流的原始异常(上游抛错才有;纯截断 ⇒ undefined,按网络级断流处理) */
  error?: unknown
}

function newStreamTerminal(): StreamTerminal {
  return { endedCleanly: null }
}

/** 流终结结论:成功记账只认这两档,没有第三种("没判"不写成"判过") */
type StreamOutcome = 'clean' | 'interrupted'

/**
 * 「这轮算不算成功」的唯一判定(2026-10-26 把口径从「拿到响应头」挪到「流正常收尾」):
 * ① tap 读流自身抛错 ⇒ interrupted;② 收尾句柄未定局或明确没看到收尾帧 ⇒ interrupted;
 * ③ 其余(含非流式:body 已在内存,读完即定局)⇒ clean。
 */
function judgeStreamOutcome(tapError: unknown, terminal?: StreamTerminal): StreamOutcome {
  if (tapError !== undefined) return 'interrupted'
  if (!terminal) return 'clean'
  return terminal.endedCleanly === true ? 'clean' : 'interrupted'
}

/**
 * 流式断流计数:记账出口在 `plugins/business-metrics.ts`(家族 `ihui_relay_stream_interrupt_total{provider_code}`,
 * 与 `ihui_relay_upstream_fallback_total` 同族同节拍)。本文件只留**判据**(什么算"没说完")与现读转发,
 * 不再自持一份 Map(§0.6 单一真相源;上一版因并行写席禁改 metrics 才临时落在这里)。
 */
export function getStreamInterruptCounts(): Record<string, number> {
  return snapshotRelayStreamInterrupts()
}

type FailureKind =
  | 'auth'
  | 'credit'
  | 'session_dead'
  | 'risk'
  | 'rate'
  | 'not_found'
  | 'request'
  | 'server'
  | 'client'
  | 'network'
  | 'conflict'

/** 账号级连续失败计数(进程级启发式;冷却到期本身走 shared-state 跨实例共享) */
const failureCounts = new Map<string, number>()
/** 一个可调度的号池端口;upstreamModel = 该端口自己的真实上游模型名 */
interface ResolvedPoolProvider {
  providerCode: RelayProviderCode
  configId: number
  upstreamModel?: string
}

/** 模型→平台反查缓存 */
const providerCache = new Map<string, { providers: ResolvedPoolProvider[]; expiresAt: number }>()
/** proxyUrl → ProxyAgent(连接池复用) */
const proxyAgents = new Map<string, ProxyAgent>()

function getProxyAgent(proxyUrl: string): ProxyAgent {
  let agent = proxyAgents.get(proxyUrl)
  if (!agent) {
    if (proxyAgents.size >= PROXY_AGENT_MAX) {
      const oldestKey = proxyAgents.keys().next().value
      if (oldestKey !== undefined) {
        const oldest = proxyAgents.get(oldestKey)
        proxyAgents.delete(oldestKey)
        void Promise.resolve(oldest?.close()).catch(() => {})
      }
    }
    agent = new ProxyAgent(proxyUrl)
    proxyAgents.set(proxyUrl, agent)
  }
  return agent
}

/**
 * 账号级 fetch:两条分支都先过首跳复检；直连再挂**连接期守卫**（真防 DNS rebinding 的那一层）。
 *
 * 为什么直连必须走包 undici 的 Agent 而不是内置 globalThis.fetch:连接期钩子（connect.lookup）
 * 装在 dispatcher 上,而 Node 内置 fetch 用的是它自己那份 undici 实例,外部 Agent 递进去不认。
 * 所以这一行的 dispatcher 就是守卫 ② 的接线点,挪不得。
 * 桩面纪律:测本函数请用 undici 的 fetch 桩 —— tests/relay-account-forwarder.test.ts 已改成
 * "配过 undici 桩就用它,否则转交当时的 global fetch 桩",不要反过来改生产出口迁就旧桩。
 *
 * 覆盖边界（写破）:走账号代理时本机不解析目标（由代理解析）,那一分支只有首跳复检 ① 在守。
 */
function poolFetch(proxyUrl: string | null | undefined): typeof fetch {
  const agent = proxyUrl ? getProxyAgent(proxyUrl) : directEgressDispatcher()
  const f: typeof fetch = async (input, init) => {
    const target =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : ((input as { url?: string }).url ?? '')
    // 2026-12-05:本进程自己 spawn 的本机服务（Qoder 桥）走直连，不过 SSRF 首跳复检、
    // 也不挂连接期守卫 Agent —— 它本来就在回环上，守卫恒拦它。
    // 白名单只认「自己 spawn 并已握手」的 origin（见 utils/loopback-self-service-allowlist.ts），
    // 用户可控的渠道 base_url 不可能落进来，SSRF 面没有扩大。
    if (isLoopbackSelfService(target)) {
      return undiciFetch(input as string, { ...(init ?? {}) }) as unknown as Response
    }
    await assertRelayEgressSafe(input)
    // undici 的 RequestInit 是全局 RequestInit 的超集(dispatcher 为附加可选字段)
    return undiciFetch(input as string, {
      ...(init ?? {}),
      dispatcher: agent,
    }) as unknown as Response
  }
  return f
}

// =============================================================================
// 模型 → 平台反查
// =============================================================================

/**
 * 模型名 → 平台前缀兜底(2026-11-10 立,个人号池选择器需要)。
 *
 * 登记行(ai_model_config_models.model_id)是主路径;但个人号池的模型清单来自上游
 * listModels 现拉,未登记进全局配置,于是用 `<平台>/<上游模型名>` 的形态表达归属
 * (与工作台 workbuddy/qoder 的登记形态同一约定)。这里只认 RELAY_PROVIDERS 里
 * 真实存在的平台名,绝不把任意 `<x>/<y>` 当作平台(否则渠道模型会被误吞)。
 */
export function providerFromModelPrefix(rawModel: string): RelayProviderCode | null {
  const slash = rawModel.indexOf('/')
  if (slash <= 0) return null
  const prefix = rawModel.slice(0, slash)
  return isRelayProviderCode(prefix) ? prefix : null
}

/** 剥掉 `<平台>/` 前缀:上游只认裸模型名(适配器自己会剥的同理,剥过就不会再命中) */
export function stripPoolProviderPrefix(providerCode: string, rawModel: string): string {
  const prefix = `${providerCode}/`
  if (!rawModel.startsWith(prefix)) return rawModel
  const rest = rawModel.slice(prefix.length)
  // 2026-11-17:三段形态 `平台[/区]/模型` 的区段也要剥(否则上游收到 `global/模型`)。
  // 区归一走 relay-model-route.normalizeRegion 单源,不在这里另写一份 cn|global 字面量。
  const slash = rest.indexOf('/')
  if (slash > 0) {
    const maybeRegion = rest.slice(0, slash)
    if (normalizeRegion(maybeRegion)) return rest.slice(slash + 1)
  }
  return rest
}

/**
 * 该端口实际发往上游的模型名(单一判据):别名 > 平台登记/目录快照名 > 剥平台前缀;
 * model-wire 规则命中时优先于以上三者。转发主链路与号池 down 主动复测共用。
 */
export function resolveProviderWireModelName(
  providerCode: string,
  rawModel: string,
  aliasUpstreamModel?: string | null,
  catalogUpstreamModel?: string | null,
): string {
  const base =
    aliasUpstreamModel?.trim() ||
    catalogUpstreamModel?.trim() ||
    stripPoolProviderPrefix(providerCode, rawModel)
  const wire = resolveWireModel(providerCode, rawModel)
  return wire.source === 'default' ? base : wire.model
}

/**
 * 号池 down 主动复测专用(2027-01-01):复测没有真实请求上下文,必须按与转发主链路相同的
 * 优先级现查别名 / 平台登记名 / model-wire,再还原上游真实模型名。
 * 旧实现只做 stripPoolProviderPrefix:对外裸名与端口真实拼法不同(大小写/-official/别名映射)
 * 时,复测会拿错误模型名打上游一直失败,已被证明可用的模型就被长期误隐藏。
 */
export async function resolveProviderUpstreamModelForProbe(
  providerCode: string,
  rawModel: string,
): Promise<string> {
  const canonical = canonicalPoolPublicModelId(rawModel)
  const alias = await resolveModelAlias(providerCode, canonical)
  let catalogUpstream: string | undefined
  if (!alias?.upstreamModel) {
    try {
      const providers = await resolvePoolProviders(canonical, {})
      catalogUpstream = providers.find((p) => p.providerCode === providerCode)?.upstreamModel
    } catch {
      // 登记名反查失败:退回剥前缀兜底,与转发层一致
    }
  }
  return resolveProviderWireModelName(
    providerCode,
    canonical,
    alias?.upstreamModel,
    catalogUpstream,
  )
}

/**
 * env 模型区规则(进程启动读一次;非法条目逐条点名后丢弃,绝不静默)。
 * 来源 = `IHUI_RELAY_MODEL_REGION_JSON`(运维可接入任意平台的模型区表)。
 */
const MODEL_REGION_RULES = (() => {
  const parsed = parseModelRegionEnv(process.env.IHUI_RELAY_MODEL_REGION_JSON)
  if (parsed.rejected.length > 0) {
    logger.warn('[relay-account-forwarder] 模型区规则条目被丢弃(条目形状非法)', {
      rejected: parsed.rejected,
    })
  }
  return parsed.rules
})()

/**
 * 模型名在账号池侧的等价键(2026-12-21):
 * 各平台对同一模型的拼法会多一个 `-official` 版本后缀(如 Trae 的
 * `DeepSeek-V4-Pro-Official` 对应裸请求 `deepseek-v4-pro`)。
 * 只把 `official` 当等价别名,不对 `flash/pro/preview` 等真实规格后缀做模糊匹配。
 */
export function poolModelMatchKeys(rawModel: string): string[] {
  const lower = rawModel.trim().toLowerCase()
  if (!lower) return []
  const base = lower.endsWith('-official') ? lower.slice(0, -'-official'.length) : lower
  return base === lower ? [lower, `${lower}-official`] : [lower, base]
}

/**
 * 同模型跨平台路由偏好(2026-12-22 李总定规:DeepSeek V4.1 Flash 优先用豆包免费通道)。
 *
 * - 仅按「模型身份」生效,不按用户选择时点到哪一行生效:豆包行的
 *   `person-deepseek-v4-1-flash-261017` 与 WorkBuddy 行的 `deepseek-v4.1-flash`
 *   在目录里是两行,但发出去都要先走豆包,豆包无可用号时才回退 WorkBuddy;
 *   豆包与 WorkBuddy 都无可用号时再回退 Loomy 的同一模型 `deepseek-v4.1-flash-1214`,
 *   最后回退 Raccoon 的同一模型 `sn-deepseek-v4-1-flash-1214`。
 * - `siblingModels` 用于补齐另一平台自己的真实上游模型名,避免拿 WorkBuddy 的
 *   模型名去喂豆包上游。
 */
const PREFERRED_POOL_PROVIDER_RULES: ReadonlyArray<{
  modelIdPattern: RegExp
  providerOrder: readonly RelayProviderCode[]
  siblingModels: readonly { providerCode: RelayProviderCode; upstreamModel: string }[]
}> = [
  {
    modelIdPattern: /^deepseek-v4[.-]?1[.-]?flash(?:-[a-z0-9]+)*$/i,
    providerOrder: ['doubao', 'workbuddy', 'trae', 'loomy', 'raccoon'],
    siblingModels: [
      { providerCode: 'doubao', upstreamModel: 'person-deepseek-v4-1-flash-261017' },
      { providerCode: 'workbuddy', upstreamModel: 'deepseek-v4.1-flash' },
      { providerCode: 'trae', upstreamModel: 'DeepSeek-V4.1-Flash' },
      { providerCode: 'loomy', upstreamModel: 'deepseek-v4.1-flash-1214' },
      { providerCode: 'raccoon', upstreamModel: 'sn-deepseek-v4-1-flash-1214' },
    ],
  },
]

/** 归一化用于匹配跨平台偏好的模型身份:去平台前缀/区段/平台私有前缀。 */
function normalizePoolPreferenceModelId(rawModel: string): string {
  const trimmed = canonicalPoolPublicModelId(rawModel)
  const provider = providerFromModelPrefix(trimmed)
  const bare = provider ? stripPoolProviderPrefix(provider, trimmed) : trimmed
  return bare
    .trim()
    .replace(/^(?:person|sn)-/i, '')
    .toLowerCase()
}

interface PoolProviderPreference {
  providerOrder: readonly RelayProviderCode[]
  siblingModels: readonly { providerCode: RelayProviderCode; upstreamModel: string }[]
}

export function poolProviderPreferenceForModel(rawModel: string): PoolProviderPreference | null {
  const key = normalizePoolPreferenceModelId(rawModel)
  if (!key) return null
  return PREFERRED_POOL_PROVIDER_RULES.find((rule) => rule.modelIdPattern.test(key)) ?? null
}

/** 给候选平台补齐跨平台兄弟模型并按偏好排序(Doubao 第一,WorkBuddy 兜底)。 */
export function applyPoolProviderPreference(
  rawModel: string,
  providers: ResolvedPoolProvider[],
): ResolvedPoolProvider[] {
  // 本地桌面客户端可显式按 `<平台>/<模型>` 选定直连平台（例如让 p049 走纯 OpenAI 透传渠道），
  // 不影响默认行为：未设置开关时仍按 DeepSeek V4.1 Flash 跨平台偏好优先豆包免费通道。
  if (process.env.IHUI_POOL_PROVIDER_PREFERENCE === 'off') return providers
  const preference = poolProviderPreferenceForModel(rawModel)
  if (!preference) return providers
  const next = providers.map((row) => ({ ...row }))
  for (const sibling of preference.siblingModels) {
    if (!isRelayProviderCode(sibling.providerCode)) continue
    const existing = next.find((row) => row.providerCode === sibling.providerCode)
    if (existing) {
      if (!existing.upstreamModel) existing.upstreamModel = sibling.upstreamModel
      continue
    }
    next.push({
      providerCode: sibling.providerCode,
      configId: 0,
      upstreamModel: sibling.upstreamModel,
    })
  }
  const rank = new Map(preference.providerOrder.map((code, index) => [code, index]))
  const tail = preference.providerOrder.length
  next.sort((a, b) => (rank.get(a.providerCode) ?? tail) - (rank.get(b.providerCode) ?? tail))
  return next
}

/** 同一平台命中多行时的优先级:大小写精确同名 > 忽略大小写同名 > 带 `-official` 等价名。 */
function poolModelMatchRank(modelId: string, rawModel: string): number {
  if (modelId === rawModel) return 3
  const lower = modelId.toLowerCase()
  const rawLower = rawModel.trim().toLowerCase()
  if (lower === rawLower) return 2
  if (lower === `${rawLower}-official` || `${lower}-official` === rawLower) return 1
  return 0
}

async function resolvePoolProvidersRaw(
  rawModel: string,
  opts: { userId?: string; poolScope?: 'personal' | 'ops' } = {},
): Promise<ResolvedPoolProvider[]> {
  const cacheKey = `${opts.userId ?? ''}|${opts.poolScope ?? ''}|${rawModel}`
  // 目录快照每轮现读,不随 providerCache 缓存 —— 用户刷新模型列表后新挂的端口
  // 必须立刻进入候选面,不能被 5 分钟的旧反查结果挡住。
  const snapshotUpstream =
    opts.poolScope && opts.userId
      ? poolUpstreamModelsForModel(opts.userId, rawModel, opts.poolScope)
      : new Map<string, string>()
  const cached = providerCache.get(cacheKey)
  let baseProviders: ResolvedPoolProvider[]
  if (cached && cached.expiresAt > Date.now()) {
    baseProviders = cached.providers.map((row) => ({ ...row }))
  } else {
    baseProviders = []
    try {
      const matchKeys = poolModelMatchKeys(rawModel)
      const rows = await dbRead
        .select({
          providerCode: aiModelConfig.providerCode,
          configId: aiModelConfigModels.id,
          modelId: aiModelConfigModels.modelId,
        })
        .from(aiModelConfig)
        .innerJoin(aiModelConfigModels, eq(aiModelConfigModels.configId, aiModelConfig.id))
        .where(
          and(
            eq(aiModelConfig.enabled, true),
            // 2026-12-21:模型名大小写不敏感 + `-official` 等价匹配。各平台目录里同一模型拼法不同
            // (WorkBuddy 的 deepseek-v4-pro / Trae 的 DeepSeek-V4-Pro-Official),
            // 旧 eq 精确匹配会让请求只能看到一个平台,主平台一失败就无法切到另一平台的健康号。
            inArray(
              sql<string>`lower(${aiModelConfigModels.modelId})`,
              matchKeys.length > 0 ? matchKeys : [''],
            ),
            or(isNull(aiModelConfigModels.enabled), eq(aiModelConfigModels.enabled, true)),
          ),
        )
        .orderBy(asc(aiModelConfigModels.id))
      const bestByProvider = new Map<RelayProviderCode, { configId: number; modelId: string }>()
      for (const row of rows) {
        if (!isRelayProviderCode(row.providerCode)) continue
        const providerCode = row.providerCode
        // 兼容旧单测/旧查询形状:未返回 modelId 时按精确命中处理
        const modelId = typeof row.modelId === 'string' && row.modelId ? row.modelId : rawModel
        const prev = bestByProvider.get(providerCode)
        const rank = poolModelMatchRank(modelId, rawModel)
        const prevRank = prev ? poolModelMatchRank(prev.modelId, rawModel) : -1
        // 同一平台命中多个等价行时:精确同名优先,其次短名优先
        const better =
          !prev ||
          rank > prevRank ||
          (rank === prevRank &&
            (modelId.length < prev.modelId.length ||
              (modelId.length === prev.modelId.length && modelId < prev.modelId)))
        if (better) {
          bestByProvider.set(providerCode, {
            configId: Number(row.configId),
            modelId,
          })
        }
      }
      baseProviders = [...bestByProvider.entries()].map(([providerCode, best]) => ({
        providerCode,
        configId: best.configId,
        ...(best.modelId !== rawModel ? { upstreamModel: best.modelId } : {}),
      }))
    } catch {
      baseProviders = []
    }
    // 登记行没命中 → 前缀兜底。configId=0 是「无全局配置行」的既有约定(号池成功形状里同值),
    // 计费按平台口径走,不依赖单条配置的定价倍数。
    if (baseProviders.length === 0) {
      const prefixProvider = providerFromModelPrefix(rawModel)
      if (prefixProvider) {
        baseProviders = [{ providerCode: prefixProvider, configId: 0 }]
      } else {
        // 2026-11-17:裸名 + 内置/运维区表命中独占模型(如 qoder 的 glm-5.2/q37fmodel)时,
        // 由规则自带平台归属 —— qoder2api 系网关的「catalog 别名与独占表」那一格。
        // 判不了平台 ⇒ providerCode=null ⇒ 不兜底(维持原行为,绝不猜成某个平台)。
        const route = resolveModelRoute(rawModel, {
          isProvider: isRelayProviderCode,
          extraRules: MODEL_REGION_RULES,
        })
        if (route.providerCode && isRelayProviderCode(route.providerCode)) {
          baseProviders = [{ providerCode: route.providerCode, configId: 0 }]
        }
      }
    }
    // 键上限:任意客户端模型名都能进缓存,必须封顶(逐出最早插入项)
    if (!providerCache.has(cacheKey) && providerCache.size >= PROVIDER_CACHE_MAX) {
      const oldestKey = providerCache.keys().next().value
      if (oldestKey !== undefined) providerCache.delete(oldestKey)
    }
    providerCache.set(cacheKey, {
      providers: baseProviders.map((row) => ({ ...row })),
      expiresAt: Date.now() + PROVIDER_CACHE_TTL_MS,
    })
  }

  // 2026-12-03:聚合行发送的模型标识可能同时挂在多个反代端口。按目录快照补齐端口,
  // 并把每个端口自己的真实上游名带下去(`GLM-5.3-Flash` 与 `glm-5.3-flash`
  // 是同一模型的两种拼法,不能拿其中一种去喂另一个端口)。
  // 只在请求显式声明 poolScope 时启用 —— 平台腿的请求不能被号池快照劫持。
  const providers = baseProviders.map((row) => {
    const upstreamModel = snapshotUpstream.get(row.providerCode)
    return upstreamModel && !row.upstreamModel ? { ...row, upstreamModel } : { ...row }
  })
  for (const [providerCode, upstreamModel] of snapshotUpstream) {
    if (!isRelayProviderCode(providerCode)) continue
    const existing = providers.find((row) => row.providerCode === providerCode)
    if (existing) {
      if (!existing.upstreamModel) existing.upstreamModel = upstreamModel
      continue
    }
    providers.push({ providerCode, configId: 0, upstreamModel })
  }
  return applyPoolProviderPreference(rawModel, providers)
}

async function resolvePoolProviders(
  rawModel: string,
  opts: { userId?: string; poolScope?: 'personal' | 'ops' } = {},
): Promise<ResolvedPoolProvider[]> {
  // 2026-12-22 李总定规:限免上游变体统一归一到对外正常模型,避免旧请求绕过计费/目录。
  return resolvePoolProvidersRaw(canonicalPoolPublicModelId(rawModel), opts)
}

// =============================================================================
// 选号(候选过滤 + 排序 + 亲和)
// =============================================================================

function affinityKeyOf(req: UpstreamForwardRequest, rawModel: string): string | null {
  const base = req.affinityKey ?? req.userId
  return base ? `${base}|${rawModel}` : null
}

/** 去掉 `<平台>/` 前缀后按模型判定是否为免费档(hy4flash-free 等)。 */
function isFreeModelRequest(rawModel: string): boolean {
  const slash = rawModel.lastIndexOf('/')
  return isFreeModelId(slash >= 0 ? rawModel.slice(slash + 1) : rawModel)
}

/** 粗估本次请求 tokens（fit 策略选最小上下文窗口用；字符数/4 + 预留输出上限）。 */
function estimateRequestTokens(req: UpstreamForwardRequest): number {
  let chars = 0
  if (Array.isArray(req.messages)) {
    for (const m of req.messages) {
      const content = m.content
      if (typeof content === 'string') chars += content.length
      else if (content !== undefined) {
        try {
          chars += JSON.stringify(content).length
        } catch {
          chars += 64
        }
      }
    }
  }
  if (req.tools !== undefined) {
    try {
      chars += JSON.stringify(req.tools).length
    } catch {
      chars += 64
    }
  }
  const outputReserve =
    typeof req.maxTokens === 'number' && req.maxTokens > 0 ? req.maxTokens : 1024
  return Math.max(1, Math.ceil(chars / 4) + outputReserve)
}

/**
 * 选号用的「区意图」判据(2026-11-17 立,单一真相源)。
 *
 * 优先级:模型名三段前缀(`<平台>/<区>/<模型>`) > Key 级出口绑定 > null(交给亲和域推断)。
 * 为什么前缀优先:前缀是这次请求的临时意图,Key 上的区是长期默认 —— 临时盖默认才符合直觉。
 * 为什么返回 null 而不是 'global':null 表示「没意见」,让 selectPoolOrdered 按
 * crossDomainFallback 决定要不要拿亲和域来过滤;硬塞一个区会把"跟随推断"变成"强制"。
 */
export function resolveEgressRegion(
  rawModel: string,
  egressRegion?: 'cn' | 'global' | null,
): 'cn' | 'global' | null {
  return parseProviderPrefix(rawModel, isRelayProviderCode)?.region ?? egressRegion ?? null
}

async function selectAccountCandidates(
  req: UpstreamForwardRequest,
  rawModel: string,
  providerCodes: RelayProviderCode[],
  opts: { policy?: RelayPoolPolicy; rng?: () => number } = {},
): Promise<{ rows: AiRelayAccountPool[]; fallbacks: string[]; exhaustedReason?: string }> {
  // 双池 + 共享(2026-11-07 立,全局开放标记模型):
  // - 带用户身份 = 本人个人池 ∪ 运营池 ∪ 他人"共享到运营池"的号(shared_to_ops=true);
  // - 匿名/渠道 key = 运营池 ∪ 任何"共享到运营池"的号。
  // 共享号保留其个人池归属(owner 不变),仅因 shared_to_ops=true 而纳入公开服务候选。
  // 2026-12-03 立:poolScope 明确档位时收窄 —— personal 只选本人号,ops 只选运营池
  // (含他人共享);未带(旧客户端)= 原并集,零行为变化。
  const ownerCond =
    req.poolScope === 'personal'
      ? req.userId
        ? eq(aiRelayAccountPool.ownerUserId, req.userId)
        : sql`1 = 0`
      : req.poolScope === 'ops'
        ? or(isNull(aiRelayAccountPool.ownerUserId), eq(aiRelayAccountPool.sharedToOps, true))
        : req.userId
          ? or(
              isNull(aiRelayAccountPool.ownerUserId),
              eq(aiRelayAccountPool.ownerUserId, req.userId),
              eq(aiRelayAccountPool.sharedToOps, true),
            )
          : or(isNull(aiRelayAccountPool.ownerUserId), eq(aiRelayAccountPool.sharedToOps, true))
  const rows = await dbRead
    .select()
    .from(aiRelayAccountPool)
    .where(
      and(
        ownerCond,
        inArray(aiRelayAccountPool.providerCode, providerCodes),
        // 「可用」判据单源(2026-10-30):巡检写 down 后选号当场不再选它。
        // 此前这里自写 isEnabled ∧ ¬tempUnschedulable,与巡检的 accountSchedulableCondition
        // 差一条 health≠down ⇒ 判死的号还能被选中一次(§0.6 两面各写一份必然漂移)。
        accountSchedulableCondition(),
      ),
    )
    .orderBy(
      sql`case when ${aiRelayAccountPool.ownerUserId} is null then 1 else 0 end`,
      asc(aiRelayAccountPool.priority),
      desc(aiRelayAccountPool.weight),
    )

  // 冷却跨实例共享(shared-state:Redis 优先、内存兜底);读失败已在内部降级,不会抛。
  // 额度耗尽冷却只拦付费模型:免费档不耗额度,不能让付费探测/付费请求把免费档号池一起冻住。
  const accountIds = rows.map((r) => r.id)
  const freeRequest = isFreeModelRequest(rawModel)
  const cooldownState = await getAccountsCooldownState(accountIds)
  const blockedUntil = new Map(cooldownState.account)
  if (!freeRequest) {
    for (const [id, until] of cooldownState.credit) {
      const prev = blockedUntil.get(id)
      if (prev === undefined || until > prev) blockedUntil.set(id, until)
    }
  }
  const usable = rows.filter((r) => !blockedUntil.has(r.id))
  if (rows.length > 0 && usable.length === 0) {
    // 2026-12-16:有账号但全在冷却(典型:额度用尽)→ 带真实原因上抛,
    // 不再返回空候选让上层误报「未配置上游渠道」。
    const nextUntil = Math.min(...blockedUntil.values())
    const untilText = new Date(nextUntil).toLocaleString('zh-CN', {
      hour12: false,
      timeZone: 'Asia/Shanghai',
    })
    return {
      rows: [],
      fallbacks: [],
      exhaustedReason: `号池 ${rows.length} 个可用账号都在冷却/额度用尽中,最近恢复时间 ${untilText}`,
    }
  }

  // 2026-12-08:degraded(连续失败≥3/风控/额度命中)降为第二档 ——
  // 只要还有 healthy/unknown 候选就不选它;整池全 degraded 才兜底(否则容量假性归零)。
  const healthyUsable = usable.filter((r) => r.healthStatus !== 'degraded')
  const candidateRows = healthyUsable.length > 0 ? healthyUsable : usable

  // 会话亲和读取前置到策略管线之前:亲和账号所在域是跨域互兜唯一的「请求域」取材
  // (号池表无 realm/domain 列;域判据 = workbuddy 行 extraMetadata.domain,单源
  // relay-pool-policy.domainKeyOfRow → workbuddy-protocol.resolveRealm)。
  const aKey = affinityKeyOf(req, rawModel)
  const hitId = aKey ? await getSessionAffinity(aKey) : null

  const policy = opts.policy ?? readRelayPoolPolicy()
  // 显式区(`<平台>/<区>/<模型>`)是用户写明的意图:优先于亲和域,且不受
  // crossDomainFallback 开关限制(explicitRegion 在 selectPoolOrdered 内自带强制档)。
  // Key 级出口绑定(2026-11-17):Key 上没写区时才轮到亲和域;写了区也还能用
  // 模型名三段前缀临时覆盖 —— 「临时意图 > Key 默认 > 亲和推断」这个序不能倒。
  const explicitRegion = resolveEgressRegion(rawModel, req.egressRegion)
  let requestedDomain: 'cn' | 'global' | null = null
  if (policy.crossDomainFallback && hitId) {
    const hitRow = rows.find((r) => r.id === hitId)
    requestedDomain = hitRow ? domainKeyOfRow(hitRow) : null
  }
  // 选号管线(credit_floor → 域/显式区过滤 → 确定性/加权随机排序;过滤回空即回落并带标签)
  const sel = selectPoolOrdered(candidateRows, {
    policy,
    rng: opts.rng,
    requestedDomain,
    explicitRegion,
    requestTokens: estimateRequestTokens(req),
  })
  const ordered = sel.rows

  // 亲和命中且仍在候选 → 置顶(多轮上下文连续优先于负载均衡;失效则自然 failover)
  if (hitId) {
    const idx = ordered.findIndex((r) => r.id === hitId)
    if (idx > 0) {
      const row = ordered[idx]
      if (row) {
        ordered.splice(idx, 1)
        ordered.unshift(row)
      }
    }
  }
  if (sel.fallbacks.length > 0) {
    // §0.3「没判/判不了」必须喊出来:过滤会排空候选 ⇒ 已回落未过滤集,留标签问责
    logger.warn('[relay-account-forwarder] 号池策略过滤回空,已回落未过滤候选集', {
      model: rawModel,
      fallbacks: sel.fallbacks.join(','),
      poolSize: candidateRows.length,
    })
  }
  // 同模型跨平台偏好(2026-12-22):豆包全部可用号优先于 WorkBuddy,
  // 只有豆包整池不可用时才自然回落到 WorkBuddy;不再按平台交错把 WorkBuddy 插到前面。
  const providerPreference = poolProviderPreferenceForModel(rawModel)
  if (providerPreference) {
    const providerRank = new Map<string, number>(
      providerPreference.providerOrder.map((code, index) => [code, index]),
    )
    const tailRank = providerPreference.providerOrder.length
    ordered.sort(
      (a, b) =>
        (providerRank.get(a.providerCode) ?? tailRank) -
        (providerRank.get(b.providerCode) ?? tailRank),
    )
    return { rows: ordered, fallbacks: sel.fallbacks }
  }
  // 2026-12-17 李总定规:不设候选上限,号池里所有可调度账号都进入候选。
  // 2026-12-03 的跨平台交错仍保留:先按序每个反代平台取一个,再按序补齐其余账号,
  // 这样既不会漏掉任何一个同渠道号,又能在平台级故障时优先切到另一个平台。
  const providersFirst: typeof ordered = []
  const rest: typeof ordered = []
  const seenProviders = new Set<string>()
  for (const row of ordered) {
    if (!seenProviders.has(row.providerCode)) {
      seenProviders.add(row.providerCode)
      providersFirst.push(row)
    } else {
      rest.push(row)
    }
  }
  return { rows: [...providersFirst, ...rest], fallbacks: sel.fallbacks }
}

// =============================================================================
// 上游退避头(Retry-After / x-ratelimit-reset)
// =============================================================================

/** 秒数 ≥ 此值按「epoch 秒」解(GitHub 形 x-ratelimit-reset),否则按「距今 delta 秒」 */
const EPOCH_SECONDS_FLOOR = 1_000_000_000

/** 退避方案的归因短语(进 lastErrorMessage / ForwardResult.reason,便于事后问责) */
interface RateBackoff {
  /** 最终采用的冷却毫秒 */
  ms: number
  /** 采用了多少秒 + 依据(上游给的真值 / 封顶 / 常量) */
  note: string
}

/** 读一枚响应头:兼容 Headers 实例与纯对象(适配器错误上挂的原始头) */
function headerOf(headers: unknown, name: string): string | null {
  if (!headers) return null
  const asHeaders = headers as { get?: (k: string) => string | null }
  if (typeof asHeaders.get === 'function') {
    try {
      return asHeaders.get(name) ?? null
    } catch {
      return null
    }
  }
  const rec = headers as Record<string, unknown>
  for (const k of Object.keys(rec)) {
    if (k.toLowerCase() !== name) continue
    const v = rec[k]
    if (typeof v === 'string') return v
    if (Array.isArray(v) && typeof v[0] === 'string') return v[0]
  }
  return null
}

/**
 * 单枚退避头 → 毫秒。
 * 合法形态:`delay-seconds`(含小数)、HTTP-date、epoch 秒。
 * 非法形态/已过期 ⇒ null(= 未判定),**不得读成 0**——0 会当场放号回去再撞一次限流。
 */
function parseBackoffSeconds(raw: string | null, nowMs: number): number | null {
  if (raw === null) return null
  const text = raw.trim()
  if (!text) return null
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    const n = Number(text)
    if (!Number.isFinite(n) || n < 0) return null
    if (n >= EPOCH_SECONDS_FLOOR) {
      const deltaMs = n * 1000 - nowMs
      return deltaMs > 0 ? deltaMs : null
    }
    return n * 1000
  }
  const at = Date.parse(text)
  if (!Number.isFinite(at)) return null
  const deltaMs = at - nowMs
  return deltaMs > 0 ? deltaMs : null
}

/** 两张上游退避头取更长的那枚;一张可用都没有 ⇒ null(调用侧保持常量) */
function extractUpstreamBackoffMs(headers: unknown, nowMs = Date.now()): number | null {
  const candidates = [
    parseBackoffSeconds(headerOf(headers, 'retry-after'), nowMs),
    parseBackoffSeconds(headerOf(headers, 'x-ratelimit-reset'), nowMs),
  ].filter((v): v is number => v !== null)
  if (candidates.length === 0) return null
  return Math.max(...candidates)
}

/**
 * 429 冷却方案:采用值 = `max(RATE_COOLDOWN_MS, 上游声明)` 封顶 `RATE_COOLDOWN_MAX_MS`。
 * 上游没给/给了不可用的形态 ⇒ 常量,并在结论里写明依据(不静默、不谎报为上游意图)。
 */
export function planRateBackoff(headers: unknown, nowMs = Date.now()): RateBackoff {
  const upstreamMs = extractUpstreamBackoffMs(headers, nowMs)
  const constantNote = `退避=${RATE_COOLDOWN_MS / 1000}s(上游未给可用 Retry-After)`
  if (upstreamMs === null) {
    if (
      headerOf(headers, 'retry-after') !== null ||
      headerOf(headers, 'x-ratelimit-reset') !== null
    )
      logger.warn('[relay-account-forwarder] 上游退避头形态不可用,回落常量冷却', {
        retryAfter: headerOf(headers, 'retry-after'),
        ratelimitReset: headerOf(headers, 'x-ratelimit-reset'),
      })
    return { ms: RATE_COOLDOWN_MS, note: constantNote }
  }
  const ms = Math.min(Math.max(RATE_COOLDOWN_MS, upstreamMs), RATE_COOLDOWN_MAX_MS)
  const upstreamS = Math.round(upstreamMs / 1000)
  const adoptedS = Math.round(ms / 1000)
  const clamped = ms < upstreamMs
  logger.warn('[relay-account-forwarder] 按上游退避头冷却', {
    upstreamSeconds: upstreamS,
    adoptedSeconds: adoptedS,
    clampedByCeiling: clamped,
  })
  return {
    ms,
    note: `退避=${adoptedS}s(上游声明 ${upstreamS}s${clamped ? `,按上限 ${RATE_COOLDOWN_MAX_MS / 1000}s 截断` : ''})`,
  }
}

/** 仅 rate 类需要上游退避;其余类别返回 undefined(不替无关失败编造退避依据) */
function rateBackoffFor(
  kind: FailureKind,
  headers: unknown,
  nowMs = Date.now(),
): RateBackoff | undefined {
  return kind === 'rate' ? planRateBackoff(headers, nowMs) : undefined
}

/** 适配器抛错上若挂了原始响应头则取用;取不到 ⇒ null ⇒ 回落常量 */
function headersOfThrown(err: unknown): unknown {
  return (err as { headers?: unknown } | null | undefined)?.headers ?? null
}

/** F-678:上游 429 的 Retry-After 原样取出(未给 ⇒ undefined,不伪造) */
function retryAfterOf(resp: Response): string | undefined {
  if (resp.status !== 429) return undefined
  return resp.headers?.get?.('retry-after') ?? undefined
}

/**
 * F-678:executeChat 路径抛错时通常不带上游状态码;按失败类别补一个等价 4xx,
 * 让「参数错 / 鉴权错 / 未知模型 / 限流」不再被一律压成 503。
 * 只补「该请求被上游明确拒绝」的四类;server/network/credit/risk/client 仍留 undefined(=503)。
 */
function statusForFailureKind(kind: FailureKind): number | undefined {
  switch (kind) {
    case 'request':
      return 400
    case 'auth':
      return 401
    case 'not_found':
      return 404
    case 'rate':
      return 429
    default:
      return undefined
  }
}

// =============================================================================
// 结果记录(熔断 + 亲和 + DB 计数)
// =============================================================================

function recordSuccess(
  row: AiRelayAccountPool,
  req: UpstreamForwardRequest,
  rawModel: string,
): void {
  failureCounts.delete(row.id)
  // 号池模型级健康:调用成功即清除该模型 down 结论(被动信号,零新增探测请求)
  recordModelSuccess(row.providerCode, rawModel)
  // shared-state 写入的内存穿透部分是同步的(void 仅指 Redis 往返不阻塞响应路径)
  void clearAccountCooldown(row.id)
  // Trae 上游会话收尾有短暂延迟:成功后给同号留出退避窗口,避免立刻复用撞 409
  // operation_in_progress,把原本可成功的一路拖成整号冷却。
  if (row.providerCode === 'trae') {
    void setAccountCooldown(row.id, Date.now() + 15_000)
  }
  // 免费档成功不能证明付费额度恢复:只清通用冷却,不替付费额度"洗白"。
  if (!isFreeModelRequest(rawModel)) void clearAccountCreditCooldown(row.id)
  const aKey = affinityKeyOf(req, rawModel)
  if (aKey) void setSessionAffinity(aKey, row.id, AFFINITY_TTL_MS)
  void db
    .update(aiRelayAccountPool)
    .set({
      consecutiveFailures: 0,
      healthStatus: 'healthy',
      lastUsedAt: new Date(),
      totalCalls: sql`${aiRelayAccountPool.totalCalls} + 1`,
      lastErrorMessage: null,
      updatedAt: new Date(),
    })
    .where(eq(aiRelayAccountPool.id, row.id))
    .catch(() => {})
}

/**
 * 风控命中时同平台兄弟号短冷却(2026-12-12 立,同日修正为短退避)。
 *
 * 只写冷却键,不动健康度也不写数据库行 —— 单号的降级账仍由 recordFailure 那笔写。
 * 查表失败静默:降温是保护动作,不能因为查不到兄弟号而阻断主流程。
 *
 * `skipAccountId` = 命中号自己,它已按 30 分钟起翻倍冻结,不要再被短退避覆盖成 90 秒。
 */
async function cooldownProviderFamily(
  providerCode: string,
  until: number,
  skipAccountId?: string,
): Promise<void> {
  try {
    const rows = await dbRead
      .select({ id: aiRelayAccountPool.id })
      .from(aiRelayAccountPool)
      .where(eq(aiRelayAccountPool.providerCode, providerCode))
    for (const r of rows) {
      if (r.id && r.id !== skipAccountId) await setAccountCooldown(r.id, until)
    }
  } catch {
    /* 冷却写失败不阻断主流程 */
  }
}

function recordFailure(
  row: AiRelayAccountPool,
  kind: FailureKind,
  reason: string,
  backoff?: RateBackoff,
  /** 网关原始模型 id(可带 `<平台>/` 前缀);仅模型不存在信号用于模型级健康上报 */
  model?: string,
): void {
  // 号池模型级健康:404 或 HTTP 200 错误帧里的「模型不存在/不支持」文本都算被动信号。
  // 这类信号常被归为 request(client 错)或 network(流内错误帧),若不先于 request 早退就会漏报。
  // 连续 2 次才 down;账户级 kind(auth/credit/rate/risk)没有模型不存在文本时一律不记。
  if (model && (kind === 'not_found' || isModelNotFoundSignal(reason))) {
    recordModelNotFound(row.providerCode, model)
  }
  // 请求级错误(参数非法/超长/审核拦截):不罚号
  if (kind === 'request') return
  const now = Date.now()
  if (kind === 'not_found') {
    // 上游偶发 404 抖动:短冷却但不累计错误(防雪崩,对标 workbuddy ErrNotFound)
    void setAccountCooldown(row.id, now + RATE_COOLDOWN_MS)
  } else {
    const failures = (failureCounts.get(row.id) ?? 0) + 1
    failureCounts.set(row.id, failures)
    if (kind === 'credit') void setAccountCreditCooldown(row.id, now + CREDIT_COOLDOWN_MS)
    else if (kind === 'risk') {
      // 风控冷却:30m 起、连续命中线性翻倍,封顶 6h;与 credit 一样不自动重放
      const riskUntil =
        now + Math.min(RISK_COOLDOWN_MS * Math.max(1, failures), RISK_COOLDOWN_MAX_MS)
      void setAccountCooldown(row.id, riskUntil)
      // 兄弟号只做 90 秒短退避(2026-12-12 修):风控是账号级判定,把 30 分钟套给
      // 全族会让一个号被判掉整条渠道 —— 实测三个号同时被冻 29 分钟,渠道零可用。
      void cooldownProviderFamily(row.providerCode, now + RISK_FAMILY_COOLDOWN_MS, row.id)
    } else if (kind === 'rate')
      // 上游说几秒就退避几秒(封顶 RATE_COOLDOWN_MAX_MS);上游没说 ⇒ 常量
      void setAccountCooldown(row.id, now + (backoff?.ms ?? RATE_COOLDOWN_MS))
    else if (kind === 'conflict')
      // 2026-12-08:409 不罚健康态,但立即冷却 5 分钟 ——
      // 旧逻辑要攒满熔断阈值(3 次)才冷却,同一枚冲突号会在期间被连续选中、反复打回。
      void setAccountCooldown(row.id, now + CONFLICT_COOLDOWN_MS)
    else if (row.providerCode === 'trae' && reason.includes('operation_in_progress'))
      // Trae 的 409 是账号回合锁,适配器已做 ~29s 退避仍失败时只需短退避,不能按
      // 通用客户端错误累计熔断冷却;留出瞬间让上游会话收尾,下一轮即可恢复。
      void setAccountCooldown(row.id, now + 10_000)
    else if (failures >= BREAKER_FAILURES)
      void setAccountCooldown(row.id, now + BREAKER_COOLDOWN_MS)
  }

  const set: Record<string, unknown> = {
    consecutiveFailures: sql`${aiRelayAccountPool.consecutiveFailures} + 1`,
    lastErrorMessage: reason.slice(0, 500),
    updatedAt: new Date(),
  }
  if (kind === 'session_dead') {
    // 会话彻底失效(如需人工重登):永久摘除,等 admin/重新导入恢复
    set.tempUnschedulable = true
    set.healthStatus = 'down'
    // 与健康降级同一次写:到期列收敛到当下,不让未来时刻继续冒充可用证据
    set.tokenExpiresAt = new Date()
  } else if (kind === 'auth') {
    // 上游明确拒收凭据(401/403);换票若也失败,到期列同样收敛到当下
    set.tokenExpiresAt = new Date()
  } else if (kind === 'credit') {
    // 2026-12-17 根治:免费额度耗尽只是临时冷却,绝不能写死 tempUnschedulable。
    // 旧逻辑把额度号永久摘除,Redis 冷却到期/次日额度重置后账号仍不可调度;
    // WorkBuddy 每日免费额度按号独立,必须让一个号用完立刻切下一个号。
    // 这里只保留上面的冷却到期自动恢复,不降健康度也不摘号。
  } else if (kind === 'risk') {
    // 风控命中不永久摘除(冷却到期自动恢复),但健康度降级,让 admin 面板可见
    set.healthStatus = 'degraded'
  } else if (
    (kind === 'client' || kind === 'server') &&
    (failureCounts.get(row.id) ?? 0) >= BREAKER_FAILURES
  ) {
    // 业务受限(无权限/模型不可用/上游持续5xx)连续真实失败≥3 → 降级到第二档,
    // 有健康候选时不再优先撞这枚号;与巡检的 2 小时观察期配合,不会每30分钟洗白。
    set.healthStatus = 'degraded'
  }
  void db
    .update(aiRelayAccountPool)
    .set(set)
    .where(eq(aiRelayAccountPool.id, row.id))
    .catch(() => {})
}

// =============================================================================
// 错误分类
// =============================================================================

/** 适配器可选实现的富分类接口(结构化类型,不进共享接口文件) */
interface FailureClassifiable {
  classifyUpstreamFailure?(status: number, bodyText: string): { kind: FailureKind }
}

function classifyFailure(
  adapter: RelayUpstreamAdapter,
  status: number,
  bodyText: string,
): FailureKind {
  const rich = (adapter as RelayUpstreamAdapter & FailureClassifiable).classifyUpstreamFailure
  if (rich) {
    try {
      return rich.call(adapter, status, bodyText).kind
    } catch {
      /* 富分类异常 → 回落基础分类 */
    }
  }
  if (adapter.isAuthFailure(status, bodyText)) return 'auth'
  if (status === 429) return 'rate'
  if (status === 409) return 'conflict'
  if (status === 404) return 'not_found'
  if (status === 400 || status === 413 || status === 422) return 'request'
  if (status >= 500) return 'server'
  return 'client'
}

/**
 * executeChat 抛出异常的语义分类:优先取错误携带的 HTTP 状态走富分类;
 * 无状态时再喂给适配器的文本分类(仅采信非 client 的明确结论),否则按网络错误。
 */
function classifyThrownError(adapter: RelayUpstreamAdapter, err: unknown): FailureKind {
  const statusCode =
    typeof (err as { statusCode?: unknown })?.statusCode === 'number'
      ? (err as { statusCode: number }).statusCode
      : 0
  // TraeUpstreamError 的业务码不在 message 里(已被打码/截断),直接喂给分类器
  const upstreamCode = (err as { upstreamCode?: unknown })?.upstreamCode
  if (typeof upstreamCode === 'number' || typeof upstreamCode === 'string') {
    const byCode = classifyFailure(adapter, 0, `code:${String(upstreamCode)}`)
    if (byCode !== 'client') return byCode
  }
  const msg = err instanceof Error ? err.message : String(err)
  const rawBodyText = (err as { upstreamBodyText?: unknown })?.upstreamBodyText
  const classifiableText = typeof rawBodyText === 'string' && rawBodyText ? rawBodyText : msg
  if (statusCode > 0) return classifyFailure(adapter, statusCode, classifiableText)
  const rich = (adapter as RelayUpstreamAdapter & FailureClassifiable).classifyUpstreamFailure
  if (rich) {
    try {
      const kind = rich.call(adapter, 0, classifiableText).kind
      if (kind !== 'client') return kind
    } catch {
      /* 分类异常 → 按模型不存在文本兜底,否则视为网络错误 */
    }
  }
  // HTTP 200 流内错误帧/业务错误信封/无状态码抛出:上游明确说模型不存在或不支持(含业务码如 model_not_found)
  if (isModelNotFoundSignal(`${upstreamCode ?? ''} ${msg} ${classifiableText}`)) return 'not_found'
  return 'network'
}

/**
 * 断流的失败分类(2026-10-26):**沿用 classifyThrownError,不另造第二套分类**,
 * 只补一条证据下限——「半途断流」证明不了「票死了」。
 * 因此:结论是 auth / session_dead(两者会收敛 tokenExpiresAt、甚至写 healthStatus=down)
 * 而错误既没带 HTTP 状态、也没带上游业务码时,一律降为 network:
 * 那只是「这个号本轮失败」,不是「这张票作废」。
 */
function kindForStreamInterrupt(adapter: RelayUpstreamAdapter, err: unknown): FailureKind {
  if (err === undefined) return 'network' // 纯截断(上游静默关连接):网络级断流
  const kind = classifyThrownError(adapter, err)
  if (kind !== 'auth' && kind !== 'session_dead') return kind
  const statusCode =
    typeof (err as { statusCode?: unknown })?.statusCode === 'number'
      ? (err as { statusCode: number }).statusCode
      : 0
  const hasStructuredEvidence =
    statusCode > 0 || (err as { upstreamCode?: unknown })?.upstreamCode !== undefined
  return hasStructuredEvidence ? kind : 'network'
}

/** 区分「上游响应超时」与「客户端断开」:仅约束响应头阶段,流式正文不受限 */
function withUpstreamTimeout(
  parent: AbortSignal | undefined,
  timeoutMs: number = UPSTREAM_TIMEOUT_MS,
): {
  signal: AbortSignal
  timedOut: () => boolean
  clear: () => void
} {
  const controller = new AbortController()
  let fired = false
  const timer = setTimeout(() => {
    fired = true
    controller.abort()
  }, timeoutMs)
  timer.unref?.()
  const onParentAbort = (): void => controller.abort()
  if (parent) {
    if (parent.aborted) controller.abort()
    else parent.addEventListener('abort', onParentAbort, { once: true })
  }
  return {
    signal: controller.signal,
    timedOut: () => fired,
    clear: () => {
      // F-671:只清「响应头阶段」的超时定时器;parent abort 监听必须保留到正文结束,
      // 否则客户端断开后 controller 不再收到 abort,上游正文流会继续生成到 [DONE]。
      clearTimeout(timer)
    },
  }
}

// =============================================================================
// 401 自愈刷新
// =============================================================================

/** 同账号并发刷新合并:refresh token 轮换制下并发刷新会互相覆盖,可能把号刷死 */
const refreshInFlight = new Map<string, Promise<AiRelayAccountPool | null>>()

/**
 * 单个模型请求被上游 401/403 时,先问一次只读判活端点(模型目录),确认是不是「整张凭据失效」。
 *
 * WorkBuddy 实证(2026-12-29):同一枚仍有效的 access token,免费模型 hy4flash 正常出字,
 * 而账号无权益的 deepseek-v4-flash 会回 HTTP 401;若把这种模型级 401 当成凭据失效触发换票,
 * 一次性 refreshToken 被无谓消费/并发轮换,反而把好号判死。判活 ok ⇒ 只算该模型本次请求失败,
 * 不换票、不罚号、不写 accessTokenRejected 留痕,继续 failover 到下一候选号。
 */
async function credentialStillAliveByHealth(
  row: AiRelayAccountPool,
  adapter: RelayUpstreamAdapter,
): Promise<boolean> {
  if (!adapter.checkHealth) return false
  try {
    const verdict = await adapter.checkHealth(
      { row, credentials: decryptAccountCredentials(row) },
      { proxyUrl: row.proxyUrl },
    )
    return verdict.ok === true
  } catch {
    return false
  }
}

/** 刷新单账号凭证并回写号池;返回合并后的新行(供就地重试),失败返回 null */
async function refreshRowInPlace(
  row: AiRelayAccountPool,
  adapter: RelayUpstreamAdapter,
): Promise<AiRelayAccountPool | null> {
  if (!adapter.refreshToken) return null
  if (!accountPoolRefreshEnabled()) {
    logger.info('[relay-account-forwarder] 从机不执行 401 自愈换票(refresh 开关未显式开启)', {
      accountId: row.id,
      providerCode: row.providerCode,
    })
    return null
  }
  const existing = refreshInFlight.get(row.id)
  if (existing) return existing
  const task = doRefreshRowInPlace(row, adapter).finally(() => {
    refreshInFlight.delete(row.id)
  })
  refreshInFlight.set(row.id, task)
  return task
}

async function doRefreshRowInPlace(
  row: AiRelayAccountPool,
  adapter: RelayUpstreamAdapter,
): Promise<AiRelayAccountPool | null> {
  const startedAt = new Date()
  // 跨路径/跨进程互斥(SDB-32):与巡检、本机重登、管理面自愈共用同一把账号级锁。
  // 上面的 refreshInFlight 只合并本进程内并发,管不到另外三路。
  const lock = await tryAcquireSharedLock(
    accountRefreshLockName(row.id),
    ACCOUNT_REFRESH_LOCK_TTL_MS,
  )
  if (!lock) {
    // 别人正在换票:不重复换(轮换制下重放会把号刷死),回读当前值交给调用方重试。
    logger.info('[relay-account-forwarder] 换票锁被其他路径持有,回读当前账号', {
      accountId: row.id,
      providerCode: row.providerCode,
    })
    return readAccountForRefresh(row.id)
  }
  try {
    return await doRefreshRowInPlaceLocked(row, adapter, startedAt)
  } finally {
    await lock.release().catch(() => {})
  }
}

async function doRefreshRowInPlaceLocked(
  row: AiRelayAccountPool,
  adapter: RelayUpstreamAdapter,
  startedAt: Date,
): Promise<AiRelayAccountPool | null> {
  // 持锁后先回读最新行:若等锁前巡检/管理端/其它请求已换过票,本次直接使用新票返回,
  // 绝不拿快照里的旧 refreshToken 再打一次上游(一次性轮换票重放 = 整族吊销)。
  try {
    const fresh = await readAccountForRefresh(row.id)
    if (fresh) {
      if (refreshSnapshotSuperseded(row, fresh)) {
        logger.info('[relay-account-forwarder] 换票锁内发现凭据已被更新,直接采用最新行', {
          accountId: row.id,
          providerCode: row.providerCode,
          snapshotCredVersion: row.credVersion,
          currentCredVersion: fresh.credVersion,
        })
        return fresh
      }
      row = fresh
    }
  } catch {
    /* 回读失败沿用原快照(失效方向:由 CAS 兜底,不重复使用已轮换旧票的路径见下) */
  }
  let currentAccessToken = ''
  try {
    const credentials = decryptAccountCredentials(row)
    currentAccessToken = credentials.token ?? ''
    const result = await adapter.refreshToken!({ row, credentials }, { proxyUrl: row.proxyUrl })
    if (!result) return null
    const tokenEnc = encryptField(result.token)
    const refreshExpiresAt = refreshExpiresAtOf(result.refreshExpiresIn, startedAt)
    const applied = await db
      .update(aiRelayAccountPool)
      .set({
        tokenEnc,
        // 只写本次真实返回的 refreshToken(SDB-32,2026-11-08):上游未轮换时回写快照
        // 旧票,会和并发路径(巡检/本机重登/管理面自愈)刚写入的新票互相覆盖。
        ...(result.refreshToken !== undefined && result.refreshToken !== null
          ? { refreshTokenEnc: encryptField(result.refreshToken) }
          : {}),
        ...(result.secrets && Object.keys(result.secrets).length > 0
          ? { secretsEnc: encryptField(JSON.stringify(result.secrets)) }
          : {}),
        ...(result.cookies && result.cookies.length > 0
          ? { cookiesEnc: encryptField(JSON.stringify(result.cookies)) }
          : {}),
        tokenExpiresAt: result.expiresAt,
        // WorkBuddy 等平台回传 refreshExpiresIn 时同步刷新绝对寿命;缺失保持旧值不猜
        ...(refreshExpiresAt !== null ? { refreshExpiresAt } : {}),
        lastRefreshAt: startedAt,
        refreshFailureCount: 0,
        // 换票成功 = 凭据版本前进(与 relay-account-pool-scheduler.refreshOne 同口径):
        // 号池↔签到同步只按版本差补推,不涨版本 ⇒ 签到侧永远拿不到新票。
        credVersion: sql`${aiRelayAccountPool.credVersion} + 1`,
        // 与巡检成功口径一致:清掉降级/熔断/判死留痕,否则好票仍被卡在选号门外
        ...(isManuallyUnschedulable(row) ? {} : { tempUnschedulable: false }),
        healthStatus: 'healthy',
        healthCheckedAt: startedAt,
        consecutiveFailures: 0,
        lastErrorMessage: null,
        extraMetadata: refreshSuccessExtraMetadataPatch(),
        updatedAt: startedAt,
      })
      // 写入侧 CAS(SDB-32):快照 credVersion 之后别的路径已换过票 ⇒ 本次整笔作废。
      .where(
        and(eq(aiRelayAccountPool.id, row.id), eq(aiRelayAccountPool.credVersion, row.credVersion)),
      )
      .returning({ id: aiRelayAccountPool.id })
      .catch(() => [] as Array<{ id: string }>)
    if (applied.length > 0) markPoolSyncDirty()
    if (applied.length === 0) {
      // 命中 0 行:回读库里当前值判断「谁赢了」。
      // 版本已前进 ⇒ 别的路径抢先换票成功:本次结果不落库(旧票不覆盖新票),返回当前值;
      // 回读不到行(或版本未前进)⇒ 没有并发成功的证据,按本地新票继续就地重试。
      const current = await readAccountForRefresh(row.id)
      if (current && current.credVersion !== row.credVersion) {
        logger.info('[relay-account-forwarder] 401 自愈回写 CAS 未命中,按「已被他人刷新」回读', {
          accountId: row.id,
          providerCode: row.providerCode,
          snapshotCredVersion: row.credVersion,
          currentCredVersion: current.credVersion,
        })
        return current
      }
    }
    return {
      ...row,
      tokenEnc,
      // 内存里的新行仍保留旧票(上游未轮换时它就是本次请求该带的那枚),落库则不动该列。
      refreshTokenEnc:
        result.refreshToken !== undefined && result.refreshToken !== null
          ? encryptField(result.refreshToken)
          : row.refreshTokenEnc,
      tokenExpiresAt: result.expiresAt,
      lastRefreshAt: startedAt,
      credVersion: (row.credVersion ?? 0) + 1,
    }
  } catch (e) {
    // 失败也要落账:refreshFailureCount 是管理面「该补池了」的判据,不能永远为 0
    markPoolSyncDirty()
    const failures = (row.refreshFailureCount ?? 0) + 1
    const msg = e instanceof Error ? e.message : String(e)
    // 上游明确拒收换票(401/403 等结构化判定)→ 到期列收敛到当下,与失败计数同一次写;
    // 网络/5xx 不确定失败不碰该列。
    const authRejected = adapter.isAuthError?.(e) === true
    const failedAt = new Date()
    await db
      .update(aiRelayAccountPool)
      .set({
        refreshFailureCount: failures,
        // 失败不是「已续期」:不写 lastRefreshAt,避免面板误显示刚续过期、也避免重置空闲保活时钟
        lastErrorMessage: msg.slice(0, 500),
        ...(failures >= 3 ? { healthStatus: 'degraded' } : {}),
        ...(authRejected
          ? {
              tokenExpiresAt: failedAt,
              // 访问票已收到上游 401 且换票也失败:钉住「已拒收」,防止巡检再按 JWT exp 把死票当活票复活
              extraMetadata: accessTokenRejectedPatch(row, failedAt, currentAccessToken),
            }
          : {}),
        updatedAt: startedAt,
      })
      // 失败落账同样走 CAS(SDB-32):快照之后已被别的路径换票成功的号,
      // 旧快照的失败计数不得覆盖新票对应的健康态。
      .where(
        and(eq(aiRelayAccountPool.id, row.id), eq(aiRelayAccountPool.credVersion, row.credVersion)),
      )
      .catch(() => {})
    return null
  }
}

// =============================================================================
// SSE 工具:帧行读取 / OpenAI 流合成 Response / 聚合
// =============================================================================

/** 按行迭代上游 SSE 的 data: 行(跨 chunk 缓冲;\r 归一) */
async function* readSseDataLines(
  body: ReadableStream<Uint8Array>,
  signal?: AbortSignal,
): AsyncGenerator<string> {
  const reader = body.getReader()
  const onAbort = (): void => {
    void reader.cancel().catch(() => {})
  }
  if (signal) {
    if (signal.aborted) onAbort()
    else signal.addEventListener('abort', onAbort, { once: true })
  }
  const decoder = new TextDecoder()
  let buffer = ''
  // F-677:是否读到上游流末尾(done=true)。非正常结束(抛错 / 消费者提前 break,
  // 如命中 [DONE])必须 cancel,否则 undici/代理连接要等对端自然结束才能归还。
  let reachedEnd = false
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      let nl: number
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl).replace(/\r$/, '')
        buffer = buffer.slice(nl + 1)
        if (line.trimStart().startsWith('data:')) yield line
      }
    }
    reachedEnd = true
    buffer += decoder.decode()
    const tail = buffer.replace(/\r$/, '').trimStart()
    if (tail.startsWith('data:')) yield tail
  } finally {
    signal?.removeEventListener('abort', onAbort)
    // F-677:非正常结束才 cancel(正常读到流末尾 / abort 已取消的不重复取消);
    // 只 releaseLock 会让 body 既未读完也未取消,连接不能立即归还。
    if (!reachedEnd) await reader.cancel().catch(() => {})
    // releaseLock 必须在 cancel 之后(同一次 finally 内):顺序反过来会让
    // cancel 撞上「锁被占用」,提前释放又拿不到取消权。
    try {
      reader.releaseLock()
    } catch {
      /* 流已取消/仍有在途读:锁随流回收,无需补偿 */
    }
  }
}

/** 严格判定终止帧:payload 恰好为 [DONE](内容里出现 "[DONE]" 字样不得误判) */
function isSseDone(line: string): boolean {
  return line.slice(line.indexOf(':') + 1).trim() === '[DONE]'
}

function sseHeaders(): Record<string, string> {
  return {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  }
}

interface UpstreamFrameError extends Error {
  statusCode?: number
  upstreamCode?: string | number
  /** HTTP 200 业务错误信封的原始 JSON 文本:富分类器要按原文识别额度/鉴权/模型不存在 */
  upstreamBodyText?: string
}

/**
 * 把适配器翻译出的 OpenAI 错误帧(`{ error: { code, message } }`)还原成可分类的异常。
 * 上游常以 HTTP 200 + SSE 错误帧报业务失败(如 WorkBuddy 11102 模型不存在);
 * 只有保留状态码/业务码与原文,后续才能走统一 classifyThrownError 并把模型级信号记入健康态。
 */
function upstreamFrameErrorFromChunk(chunk: Record<string, unknown>): UpstreamFrameError | null {
  if (!Object.prototype.hasOwnProperty.call(chunk, 'error')) return null
  const raw = chunk['error']
  let code: unknown
  let statusHint: unknown
  let message = ''
  if (typeof raw === 'string') {
    message = raw
  } else if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>
    code = obj['code']
    statusHint = obj['statusCode'] ?? obj['status_code'] ?? obj['status']
    const text = obj['message'] ?? obj['msg'] ?? obj['error'] ?? obj['detail']
    if (typeof text === 'string') message = text
    else if (text !== undefined) message = JSON.stringify(text).slice(0, 300)
  }
  if (!message) {
    if (raw === undefined || raw === null) message = '上游错误帧'
    else if (typeof raw === 'object') message = JSON.stringify(raw).slice(0, 300)
    else message = String(raw)
  }
  const label = typeof code === 'string' || typeof code === 'number' ? String(code) : ''
  const err = new Error(label ? `[${label}] ${message}` : message) as UpstreamFrameError
  const statusCandidate = Number(statusHint ?? code)
  if (Number.isInteger(statusCandidate) && statusCandidate >= 400 && statusCandidate <= 599) {
    err.statusCode = statusCandidate
  } else if (typeof code === 'string' || typeof code === 'number') {
    err.upstreamCode = code
  }
  return err
}

/**
 * HTTP 200 + application/json 业务错误信封识别(`{error:{...}}` / `{code,msg}` /
 * `{error_code,error_msg}` / `{success:false,...}`)。
 *
 * 部分适配器的 translateNonStream 对未知信封只做形状归一(如 WorkBuddy
 * normalizeCompletion 会补成 choices=[] 的空 completion),错误体会被当成功或普通
 * server 错误,丢掉模型不存在/额度/鉴权等关键信号。这里在翻译前按通用形状先拦截。
 * 正常 completion 必带 choices 数组,有 choices 一律不按业务错误处理。
 */
function upstreamJsonErrorFromEnvelope(payload: unknown): UpstreamFrameError | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null
  const rec = payload as Record<string, unknown>
  if (Array.isArray(rec['choices'])) return null
  const bodyText = JSON.stringify(payload)
  const withBody = (err: UpstreamFrameError): UpstreamFrameError => {
    err.upstreamBodyText = bodyText.slice(0, 1000)
    return err
  }
  const errorField = rec['error']
  if (errorField !== undefined && errorField !== null && errorField !== '') {
    const emptyObject =
      typeof errorField === 'object' &&
      !Array.isArray(errorField) &&
      Object.keys(errorField as Record<string, unknown>).length === 0
    if (!emptyObject) {
      const frameErr = upstreamFrameErrorFromChunk(rec)
      if (frameErr) return withBody(frameErr)
    }
  }
  if (
    rec['success'] === false ||
    rec['error_code'] !== undefined ||
    rec['error_msg'] !== undefined
  ) {
    const rawCode = rec['error_code'] ?? rec['code']
    const rawMsg = rec['error_msg'] ?? rec['message'] ?? rec['msg'] ?? rec['desc']
    const codeText =
      typeof rawCode === 'number' || typeof rawCode === 'string' ? String(rawCode).trim() : ''
    const msgText =
      typeof rawMsg === 'string'
        ? rawMsg
        : rawMsg === undefined
          ? '上游返回业务错误'
          : JSON.stringify(rawMsg).slice(0, 300)
    const err = new Error(codeText ? `[${codeText}] ${msgText}` : msgText) as UpstreamFrameError
    if (codeText) {
      const codeNum = Number(codeText)
      if (Number.isInteger(codeNum) && codeNum >= 400 && codeNum <= 599) {
        err.statusCode = codeNum
      } else if (typeof rawCode === 'number' || typeof rawCode === 'string') {
        err.upstreamCode = rawCode
      }
    }
    return withBody(err)
  }
  // 顶层信封 {code,msg,data}:仅在无 choices 且 code 非成功码时判定
  const envelopeCode = rec['code']
  if (envelopeCode !== undefined && envelopeCode !== null) {
    const codeText = String(envelopeCode).trim()
    const isSuccessCode = ['0', '200', 'ok', 'success'].includes(codeText.toLowerCase())
    if (codeText && !isSuccessCode) {
      const rawMsg = rec['message'] ?? rec['msg'] ?? rec['desc']
      const msgText =
        typeof rawMsg === 'string'
          ? rawMsg
          : rawMsg === undefined
            ? '上游返回业务错误'
            : JSON.stringify(rawMsg).slice(0, 300)
      const err = new Error(`[${codeText}] ${msgText}`) as UpstreamFrameError
      const codeNum = Number(codeText)
      if (Number.isInteger(codeNum) && codeNum >= 400 && codeNum <= 599) {
        err.statusCode = codeNum
      } else if (typeof envelopeCode === 'number' || typeof envelopeCode === 'string') {
        err.upstreamCode = envelopeCode
      }
      return withBody(err)
    }
  }
  return null
}

/** executeChat 的 OpenAI chunk 序列 → 标准 SSE Response(供 pipeChannelStream 原样消费) */
function chunksToSseResponse(
  stream: AsyncIterable<Record<string, unknown>>,
  terminal: StreamTerminal,
): Response {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      // 上游错误帧({error:{...}})是「没说完」,不能当成收尾证据(改记 interrupted)
      let sawError = false
      try {
        for await (const chunk of stream) {
          const rec = asRecord(chunk)
          if (rec && Object.prototype.hasOwnProperty.call(rec, 'error')) {
            sawError = true
            if (terminal.error === undefined) {
              terminal.error = upstreamFrameErrorFromChunk(rec) ?? new Error('上游流内错误帧')
            }
          }
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`))
        }
        // 适配器生成器正常结束 = 这一轮说完了(唯一可用的收尾证据;抛错走下面 catch)
        terminal.endedCleanly = !sawError
        controller.enqueue(encoder.encode('data: [DONE]\n\n'))
      } catch (err) {
        terminal.endedCleanly = false
        terminal.error = err
        controller.error(err)
        return
      }
      controller.close()
    },
  })
  return new Response(body, { status: 200, headers: sseHeaders() })
}

/** 上游 SSE → 逐帧 translateStreamChunk → OpenAI SSE(WorkBuddy 类透传平台零损耗) */
function translateSseResponse(
  upstream: ReadableStream<Uint8Array>,
  adapter: RelayUpstreamAdapter,
  ctx: AdapterAccountContext,
  stop: string | string[] | undefined,
  terminal: StreamTerminal,
  clientModel?: string,
): Response {
  const encoder = new TextEncoder()
  const state: StreamState = {}
  const truncator = createStopTruncator(stop)
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let stopped = false
      let flushed = false
      // 上游是否给出了合法收尾([DONE] / finish_reason / 适配器判定 done / 命中 stop 序列)
      let sawTerminalFrame = false
      // 上游错误帧({error:{...}},适配器常同时给 done:true)不是收尾证据:
      // 只认 done 会把「上游报错」记成正常收尾 = 按成功计费(2026-11-12 修)
      let sawErrorFrame = false
      let lastChunk: Record<string, unknown> | null = null
      const emit = (chunk: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`))
      }
      try {
        for await (const line of readSseDataLines(upstream)) {
          if (isSseDone(line)) {
            sawTerminalFrame = true
            break
          }
          const translated = adapter.translateStreamChunk(ctx, line, state)
          if (!translated) continue
          const chunk = translated.openaiChunk
          // 对外流式帧统一回显客户端请求的模型名(OpenAI 兼容):适配器内部只拿到剥前缀后的
          // 上游模型名,不能让它把内部名漏给客户端;与末尾 usage 帧(路由层用同一模型名)保持一致。
          if (clientModel && asRecord(chunk) && Array.isArray(chunk.choices)) {
            chunk.model = clientModel
          }
          lastChunk = chunk
          const chunkRecord = asRecord(chunk)
          if (chunkRecord && Object.prototype.hasOwnProperty.call(chunkRecord, 'error')) {
            sawErrorFrame = true
            if (terminal.error === undefined) {
              terminal.error =
                upstreamFrameErrorFromChunk(chunkRecord) ?? new Error('上游流内错误帧')
            }
          }
          const choices = Array.isArray(chunk.choices) ? chunk.choices : []
          // 收尾帧判定与 stop 截断互不影响:任何一帧带非空 finish_reason 即「上游把话说完」
          for (const raw of choices) {
            const choice = asRecord(raw)
            if (choice && typeof choice.finish_reason === 'string' && choice.finish_reason)
              sawTerminalFrame = true
          }
          let reachesEnd = translated.done === true
          if (translated.done === true) sawTerminalFrame = true
          if (truncator) {
            for (const raw of choices) {
              const choice = asRecord(raw)
              const delta = choice ? asRecord(choice.delta) : null
              if (!choice || !delta) continue
              if (typeof delta.content === 'string') {
                const r = truncator.push(delta.content)
                delta.content = r.text
                if (r.matched) {
                  choice.finish_reason = 'stop'
                  stopped = true
                  // 命中 stop 序列 = 按协议收尾(不是断流),尾巴丢弃是预期截断
                  sawTerminalFrame = true
                }
              }
              if (typeof choice.finish_reason === 'string' && choice.finish_reason)
                reachesEnd = true
            }
            // 结束帧前把 holdback 的尾巴补进正文(命中 stop 时丢弃尾巴)
            if (!stopped && reachesEnd && !flushed) {
              const f = truncator.flush()
              flushed = true
              if (f.text && choices.length > 0) {
                const first = asRecord(choices[0])
                const delta = first ? asRecord(first.delta) : null
                if (delta)
                  delta.content = `${typeof delta.content === 'string' ? delta.content : ''}${f.text}`
              }
            }
          }
          emit(chunk)
          if (stopped || translated.done) break
        }
        if (truncator && !stopped && !flushed) {
          const f = truncator.flush()
          if (f.text) {
            const base =
              lastChunk && typeof lastChunk.id === 'string'
                ? {
                    id: lastChunk.id,
                    object: lastChunk.object ?? 'chat.completion.chunk',
                    created: lastChunk.created,
                    model: lastChunk.model,
                  }
                : { object: 'chat.completion.chunk' }
            emit({
              ...base,
              choices: [{ index: 0, delta: { content: f.text }, finish_reason: 'stop' }],
            })
          }
        }
        // 收尾结论必须在 enqueue 合成 [DONE] 之前写定:tap 看到 DONE 就收手,再晚读不到证据。
        // 上游没给收尾帧而流自己结束 = 半包(此前正是这一格被记成成功)。
        terminal.endedCleanly = sawTerminalFrame && !sawErrorFrame
        controller.enqueue(encoder.encode('data: [DONE]\n\n'))
      } catch (err) {
        terminal.endedCleanly = false
        terminal.error = err
        controller.error(err)
        return
      }
      controller.close()
    },
  })
  return new Response(body, { status: 200, headers: sseHeaders() })
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
}

export interface ToolCallSlot {
  id?: string
  type?: string
  name?: string
  args: string
}

/**
 * 合并 tool_calls 分片:后续分片常带空 id/name,不能覆盖首次非空值;
 * arguments 按到达顺序拼接。抽成纯函数是为了能被单测直接钉住(曾出现 name 被空串覆盖)。
 */
function mergeToolCallDelta(slot: ToolCallSlot, tc: Record<string, unknown>): void {
  if (typeof tc.id === 'string' && tc.id) slot.id = tc.id
  if (typeof tc.type === 'string' && tc.type) slot.type = tc.type
  const fn = asRecord(tc.function)
  if (!fn) return
  if (typeof fn.name === 'string' && fn.name && !slot.name) slot.name = fn.name
  if (typeof fn.arguments === 'string') slot.args += fn.arguments
}

/** 上游强制流式时的网关侧聚合:SSE 帧 → chat.completion(delta/tool_calls/usage 合并) */
async function aggregateSseToCompletion(
  upstream: ReadableStream<Uint8Array>,
  adapter: RelayUpstreamAdapter,
  ctx: AdapterAccountContext,
  model: string,
  stop?: string | string[],
  signal?: AbortSignal,
): Promise<Record<string, unknown>> {
  const state: StreamState = {}
  let id = ''
  let created = Math.floor(Date.now() / 1000)
  let content = ''
  let reasoning = ''
  let finishReason: string | null = null
  let usage: Record<string, unknown> | null = null
  const toolSlots = new Map<number, ToolCallSlot>()
  let sawTranslated = false

  for await (const line of readSseDataLines(upstream, signal)) {
    if (isSseDone(line)) break
    const translated = adapter.translateStreamChunk(ctx, line, state)
    if (!translated) continue
    sawTranslated = true
    const chunk = translated.openaiChunk
    const frameError = upstreamFrameErrorFromChunk(chunk)
    if (frameError) throw frameError
    if (typeof chunk.id === 'string' && !id) id = chunk.id
    if (typeof chunk.created === 'number') created = chunk.created
    const u = asRecord(chunk.usage)
    if (u) usage = u
    const choices = Array.isArray(chunk.choices) ? chunk.choices : []
    const first = asRecord(choices[0])
    if (!first) continue
    if (typeof first.finish_reason === 'string' && first.finish_reason)
      finishReason = first.finish_reason
    const delta = asRecord(first.delta) ?? asRecord(first.message)
    if (!delta) continue
    if (typeof delta.content === 'string') content += delta.content
    if (typeof delta.reasoning_content === 'string') reasoning += delta.reasoning_content
    const tcs = Array.isArray(delta.tool_calls) ? delta.tool_calls : []
    for (let i = 0; i < tcs.length; i++) {
      const tc = asRecord(tcs[i])
      if (!tc) continue
      const idx = typeof tc.index === 'number' ? tc.index : i
      const slot = toolSlots.get(idx) ?? { args: '' }
      mergeToolCallDelta(slot, tc)
      toolSlots.set(idx, slot)
    }
    if (translated?.done) break
  }
  // 整条流只有握手/回显/[DONE]、没有任何可翻译帧 ⇒ 上游空回包,必须抛错走换号与罚号,
  // 不能聚合成 content="" 的 200 成功(2026-12-23:豆包号只回 SSE_ACK 时曾伪装成功并续亲和)。
  if (!sawTranslated) {
    throw new Error('上游流未产出任何有效帧即结束(仅握手/空回包)')
  }

  const message: Record<string, unknown> = { role: 'assistant', content }
  // stop 本地截断(上游数组形态收下但不生效):聚合后按首个命中位置截断并改 finish_reason
  const truncated = truncateAtStops(content, stop)
  if (truncated.matched) {
    message.content = truncated.text
    finishReason = 'stop'
  }
  if (reasoning) message.reasoning_content = reasoning
  if (toolSlots.size > 0) {
    message.tool_calls = [...toolSlots.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([idx, s]) => ({
        index: idx,
        id: s.id ?? `call_${randomUUID().slice(0, 8)}`,
        type: s.type ?? 'function',
        function: { name: s.name ?? '', arguments: s.args },
      }))
  }
  const completion: Record<string, unknown> = {
    id: id || `chatcmpl-${randomUUID()}`,
    object: 'chat.completion',
    created,
    model,
    choices: [{ index: 0, message, finish_reason: finishReason ?? 'stop' }],
  }
  if (usage) completion.usage = usage
  return completion
}

/** 非流式(强制流式聚合)正文超时:响应头到了但正文停滞,请求与账号在途额度不能被永久挂住 */
class UpstreamBodyTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`上游非流式正文超时(${timeoutMs}ms)`)
    this.name = 'UpstreamBodyTimeoutError'
  }
}

/**
 * 带总时限的非流式 SSE 聚合。
 *
 * 立因(2026-12-16):`withUpstreamTimeout` 在拿到响应头后就 clear 了定时器,
 * WorkBuddy 这类「上游强制返回 SSE、网关侧聚合成 chat.completion」的非流式请求,
 * 正文阶段若上游发完头就不再吐字节,`aggregateSseToCompletion` 会永久 await,
 * 该账号的在途额度(inflightByAccount)永不归还,累计打满后整个池子表现成挂死。
 * 这里给正文阶段一个硬时限:到点 abort → readSseDataLines 取消底层 reader →
 * 聚合返回后按超时判失败(网络类,归还额度),不再把停滞当成成功或无限等待。
 */
async function aggregateSseToCompletionWithDeadline(
  body: ReadableStream<Uint8Array>,
  adapter: RelayUpstreamAdapter,
  ctx: AdapterAccountContext,
  rawModel: string,
  stop?: string | string[],
  timeoutMs: number = UPSTREAM_TIMEOUT_MS,
): Promise<Record<string, unknown>> {
  const deadline = AbortSignal.timeout(Math.max(1, timeoutMs))
  const completion = await aggregateSseToCompletion(body, adapter, ctx, rawModel, stop, deadline)
  // abort 后 reader.cancel 会让挂起的 read 以 done=true 提前收尾,聚合照常返回半截结果;
  // 必须按超时判失败,绝不能把截断内容当正常 completion 记成功。
  if (deadline.aborted) throw new UpstreamBodyTimeoutError(timeoutMs)
  return completion
}

async function safeText(resp: Response): Promise<string> {
  try {
    return (await resp.text()).slice(0, 4000)
  } catch {
    return ''
  }
}

// =============================================================================
// 用量 tap:从响应流提取 OpenAI usage 字段(不消费主路径 body)+ 流收尾结论
// =============================================================================

interface UsagePair {
  promptTokens: number
  completionTokens: number
  reasoningTokens: number
  cachedTokens: number
}

const ZERO_USAGE: UsagePair = {
  promptTokens: 0,
  completionTokens: 0,
  reasoningTokens: 0,
  cachedTokens: 0,
}

function extractUsage(json: unknown): UsagePair | null {
  const rec = asRecord(json)
  const usage = rec ? asRecord(rec.usage) : null
  if (!usage) return null
  const p = typeof usage.prompt_tokens === 'number' ? usage.prompt_tokens : 0
  const c = typeof usage.completion_tokens === 'number' ? usage.completion_tokens : 0
  if (!p && !c) return null
  // OpenAI 标准嵌套形状;Trae 适配器已在注入前归一成同一形状(trae-protocol extractUsage)
  const ctd = asRecord(usage.completion_tokens_details)
  const ptd = asRecord(usage.prompt_tokens_details)
  return {
    promptTokens: p,
    completionTokens: c,
    reasoningTokens: typeof ctd?.reasoning_tokens === 'number' ? ctd.reasoning_tokens : 0,
    cachedTokens: typeof ptd?.cached_tokens === 'number' ? ptd.cached_tokens : 0,
  }
}

/** SSE data: 行 → JSON(非 JSON/[DONE] → null) */
function parseDataLine(line: string): unknown {
  const payload = line.slice(line.indexOf(':') + 1).trim()
  if (!payload || payload === '[DONE]') return null
  try {
    return JSON.parse(payload)
  } catch {
    return null
  }
}

/**
 * 包裹响应以提取 usage,onUsage **恰好调用一次**,并同时给出收尾结论
 * (`clean` / `interrupted`,判据见 judgeStreamOutcome)。
 * - SSE:body.tee(),tap 支路异步解析,主路零延迟零消费;
 * - JSON(Response.json 构造,body 已在内存):clone().text() 解析,原响应直接透传。
 * tap 自身的异常不再被吞成"成功"——它正是断流的证据,只影响结论、不影响主链路。
 */
function tapAccountUsage(
  resp: Response,
  terminal: StreamTerminal | undefined,
  onUsage: (u: UsagePair, outcome: StreamOutcome, clientAborted?: boolean) => void,
  signal?: AbortSignal,
): Response {
  const ct = resp.headers.get('content-type') ?? ''
  if (ct.includes('text/event-stream')) {
    if (!resp.body) {
      onUsage(ZERO_USAGE, judgeStreamOutcome(undefined, terminal))
      return resp
    }
    const [pass, tap] = resp.body.tee()
    // body.tee() 的两条支路互不联动:客户端取消主路(pass)时,如果上游卡住不再吐帧,
    // tap 支路会永远挂在 reader.read() 上,onUsage 不回调 ⇒ 账号并发额度无法归还。
    // 内部 tapAbort 把外部断开与主路 cancel 联动到 tap 支路,并立刻结算一次(恰好一次)。
    const tapAbort = new AbortController()
    const passReader = pass.getReader()
    let settled = false
    let last: UsagePair | null = null
    let onClientAbortHandler: (() => void) | null = null
    const cleanupAbort = (): void => {
      if (signal && onClientAbortHandler) {
        signal.removeEventListener('abort', onClientAbortHandler)
      }
    }
    const settle = (
      outcome: StreamOutcome,
      clientAborted: boolean,
      usage: UsagePair = last ?? ZERO_USAGE,
    ): void => {
      if (settled) return
      settled = true
      cleanupAbort()
      onUsage(usage, outcome, clientAborted)
    }
    const abortTap = (): void => {
      if (!tapAbort.signal.aborted) tapAbort.abort(new Error('client aborted'))
    }
    const handleClientAbort = (): void => {
      abortTap()
      settle(judgeStreamOutcome(new Error('client aborted'), terminal), true)
    }
    onClientAbortHandler = handleClientAbort
    if (signal) {
      if (signal.aborted) handleClientAbort()
      else signal.addEventListener('abort', handleClientAbort, { once: true })
    }
    void (async () => {
      let tapError: unknown
      try {
        for await (const line of readSseDataLines(tap, tapAbort.signal)) {
          if (settled) break
          if (isSseDone(line)) break
          const u = extractUsage(parseDataLine(line))
          if (u) last = u
        }
      } catch (err) {
        // 断流证据(tap 支路抛错 = 主流同一处抛错);仍要回调一次,否则并发额度还不出去
        tapError = err
      }
      // F-671:signal 触发的 cancel 会让循环「正常结束」,但那是客户端断开而不是上游说完;
      // 显式补一个中断证据,避免断连被计成 clean 并回血。
      if (tapError === undefined && tapAbort.signal.aborted) tapError = new Error('client aborted')
      settle(
        judgeStreamOutcome(tapError, terminal),
        tapAbort.signal.aborted === true &&
          tapError instanceof Error &&
          tapError.message === 'client aborted',
      )
    })()
    const body = new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          const { done, value } = await passReader.read()
          if (done) {
            controller.close()
            return
          }
          controller.enqueue(value)
        } catch (err) {
          controller.error(err)
        }
      },
      cancel(reason) {
        abortTap()
        void passReader.cancel(reason).catch(() => {})
        // pass 被下游取消一定意味着客户端不再消费:不等 tap 循环异步收尾,立刻释放并发额度。
        settle(judgeStreamOutcome(new Error('client aborted'), terminal), true)
      },
    })
    return new Response(body, {
      status: resp.status,
      statusText: resp.statusText,
      headers: resp.headers,
    })
  }
  void resp
    .clone()
    .text()
    .then((text) => {
      let u: UsagePair = ZERO_USAGE
      try {
        const parsed = extractUsage(JSON.parse(text))
        if (parsed) u = parsed
      } catch {
        /* 非 JSON 体按 0/0 记 */
      }
      onUsage(u, judgeStreamOutcome(undefined, terminal))
    })
    .catch((err: unknown) => onUsage(ZERO_USAGE, judgeStreamOutcome(err, terminal)))
  return resp
}

// =============================================================================
// 单账号尝试
// =============================================================================

interface AccountAttempt {
  ok: boolean
  kind?: FailureKind
  response?: Response
  latencyMs?: number
  latencyTrusted?: boolean
  reason?: string
  httpStatus?: number
  /** F-678:429 时上游给出的 Retry-After(原样;供对外透传) */
  retryAfter?: string
  /**
   * 流式尝试的收尾句柄(非流式 = undefined)。
   * 有它 ⇒ 「成功」记账必须等流正常收尾才落(见 forwardToAccountPool 的 settle);
   * 没有 ⇒ body 已在内存/已读完,finish 当场记账就是诚实的。
   */
  terminal?: StreamTerminal
}

function toNormalized(req: UpstreamForwardRequest, rawModel: string): NormalizedChatRequest {
  const norm: NormalizedChatRequest = {
    model: rawModel,
    // content 缺省归一为 null(assistant 纯 tool_calls 消息;JSON 序列化语义不变)
    messages: (req.messages ?? []).map((m) => ({ content: null, ...m })),
    stream: req.stream,
  }
  if (req.temperature !== undefined) norm.temperature = req.temperature
  if (req.maxTokens !== undefined) norm.maxTokens = req.maxTokens
  if (req.tools !== undefined) norm.tools = req.tools
  if (req.toolChoice !== undefined) norm.toolChoice = req.toolChoice
  // OpenAI 兼容面:JSON mode 与 seed 必须透传,否则账号池路径语义弱于渠道路径
  if (req.responseFormat !== undefined) norm.responseFormat = req.responseFormat
  if (req.seed !== undefined) norm.seed = req.seed
  // reasoning_effort / stop(2026-10-22 协议补全):Trae 落 custom_model,stop 走本地截断
  if (req.reasoningEffort !== undefined) norm.reasoningEffort = req.reasoningEffort
  const stops = normalizeStopSequences(req.stop)
  if (stops !== undefined) norm.stop = stops
  // 采样面与工具开关(2026-10-23):上游实测均接受,账号池不再静默丢弃
  if (req.topP !== undefined) norm.topP = req.topP
  if (req.presencePenalty !== undefined) norm.presencePenalty = req.presencePenalty
  if (req.frequencyPenalty !== undefined) norm.frequencyPenalty = req.frequencyPenalty
  if (req.parallelToolCalls !== undefined) norm.parallelToolCalls = req.parallelToolCalls
  if (req.user !== undefined) norm.user = req.user
  if (req.serviceTier !== undefined) norm.serviceTier = req.serviceTier
  if (req.anthropicSpeed !== undefined) norm.anthropicSpeed = req.anthropicSpeed
  if (req.topK !== undefined) norm.topK = req.topK
  if (req.repetitionPenalty !== undefined) norm.repetitionPenalty = req.repetitionPenalty
  if (req.logitBias !== undefined) norm.logitBias = req.logitBias
  if (req.affinityKey) norm.conversationId = req.affinityKey
  // F-672: 参数覆盖(bodyOverride)是转发前对最终 body 的改写,此前账号池腿完全忽略,
  // 导致 set/delete/append/regex_replace 策略对账号池流量全部失效(渠道腿已生效)。
  // 归一完成后把覆盖结果并回(与渠道腿一致,仅 model/stream 强制回填防协议字段被劫持),
  // messages 若被覆盖则沿用既有 content 缺省归一。
  if (req.bodyOverride) {
    const rest: Record<string, unknown> = { ...req.bodyOverride }
    delete rest['messages']
    Object.assign(norm, rest)
    norm.model = rawModel
    norm.stream = req.stream
    const overrideMessages = req.bodyOverride['messages']
    if (Array.isArray(overrideMessages)) {
      norm.messages = (overrideMessages as Array<Record<string, unknown>>).map((m) => ({
        content: null,
        ...m,
      })) as NormalizedChatRequest['messages']
    }
  }
  return norm
}

// =============================================================================
// 上游长连接选路(2026-11-10 立)
// =============================================================================

/** 长连接开关:auto = 适配器声明即启用;off = 全局退回 HTTP 单请求(运维兜底) */
type SocketTransportMode = 'auto' | 'off'

function readRelaySocketTransportMode(): SocketTransportMode {
  const raw = (process.env.RELAY_SOCKET_TRANSPORT ?? '').trim().toLowerCase()
  if (raw === 'off' || raw === '0' || raw === 'false') return 'off'
  return 'auto'
}

/** 工厂可注入(测试打桩);生产恒为 relaySocketFactory */
let activeSocketFactory: UpstreamSocketFactory = relaySocketFactory

export function setRelaySocketFactory(factory: UpstreamSocketFactory | null): void {
  activeSocketFactory = factory ?? relaySocketFactory
}

type AttemptFinish = (r: Response, terminal?: StreamTerminal) => AccountAttempt
type AttemptFail = (
  kind: FailureKind,
  reason: string,
  httpStatus?: number,
  backoff?: RateBackoff,
  retryAfter?: string,
) => AccountAttempt

/**
 * 长连接尝试。返回 null = 「这次不上长连接/长连接没连上」,调用方静默走 HTTP。
 *
 * 罚号策略(与 HTTP 路径刻意不同,改之前先读完):
 * - 构造失败 / 被代理挡下 / 建连失败 ⇒ **一律不记失败、不罚号、直接回落**。
 *   理由:WS 握手失败在真实网络里更多是中间设备策略(企业网关拦 Upgrade),
 *   不是这个号坏了;把它记成 network 失败会误冷却甚至摘掉一批好号(§0.3)。
 * - 建连成功后流中途异常 ⇒ 交给 consumeUpstreamResponse / judgeStreamOutcome 按
 *   既有流中断语义处理(此时故障确实发生在号或上游会话上,该罚)。
 * - 401/403 不做特殊快路 ⇒ 回落 HTTP 让既有的 refreshRowInPlace 自愈逻辑判一次,
 *   避免同一套换票流程在两处各写一份。
 */
async function attemptSocketWithAccount(
  adapter: RelayUpstreamAdapter,
  row: AiRelayAccountPool,
  req: UpstreamForwardRequest,
  rawModel: string,
  opts: { upstreamModel: string; proxy: string | null },
  finish: AttemptFinish,
  fail: AttemptFail,
): Promise<AccountAttempt | null> {
  if (!isSocketCapableAdapter(adapter)) return null

  const normReq = toNormalized(req, opts.upstreamModel)
  let ctx: AdapterAccountContext
  let sockReq: UpstreamSocketRequest
  try {
    ctx = { row, credentials: decryptAccountCredentials(row) }
    sockReq = adapter.buildSocketRequest(ctx, normReq)
  } catch (err) {
    logger.debug(
      `relay socket: ${adapter.providerCode} 构造长连接请求失败,回落 HTTP(${
        err instanceof Error ? err.message : String(err)
      })`,
    )
    return null
  }

  if (!canUseSocketTransport(sockReq, opts.proxy)) {
    logger.debug(
      `relay socket: ${adapter.providerCode} 账号带代理且目标为 ws,传输层不支持,回落 HTTP`,
      { provider: adapter.providerCode, proxy: Boolean(opts.proxy) },
    )
    return null
  }

  let socket
  try {
    socket = await activeSocketFactory.open(sockReq, {
      signal: req.signal,
      proxyUrl: opts.proxy,
      // 必须交账号级 fetch:sse 模式的出口守卫与代理都挂在它上面
      fetchImpl: poolFetch(opts.proxy),
    })
  } catch (err) {
    logger.warn(
      `relay socket: ${adapter.providerCode} 建连失败,回落 HTTP(不罚号):${
        err instanceof Error ? err.message : String(err)
      }`,
      { provider: adapter.providerCode },
    )
    return null
  }

  const resp = socketToSseResponse(socket, adapter, ctx, {})
  return consumeUpstreamResponse(resp, adapter, ctx, req, rawModel, finish, fail)
}

async function attemptWithAccount(
  adapter: RelayUpstreamAdapter,
  row: AiRelayAccountPool,
  req: UpstreamForwardRequest,
  rawModel: string,
  opts: { upstreamModel: string; proxy: string | null },
): Promise<AccountAttempt> {
  // 风控敏感族先按人速排队再发请求(2026-12-12);计时从真正发出前一刻开始,
  // 排队时间不计入上游延迟台账。
  await paceAccountCall(row.providerCode, row.id)
  const started = startStopwatch()
  /**
   * 非流式(不带 terminal):body 已读完/在内存 ⇒ 当场记成功,语义与改造前逐字一致。
   * 流式(带 terminal):只交回收尾句柄,**不记成功** —— 「拿到响应头」不等于「号把话说完」,
   * 成功判定挪到流正常收尾那一格(审计缺陷 1)。
   */
  const finish = (resp: Response, terminal?: StreamTerminal): AccountAttempt => {
    const sample = started.stop()
    if (!terminal) recordSuccess(row, req, rawModel)
    return {
      ok: true,
      response: resp,
      latencyMs: sample.perfMs,
      latencyTrusted: sample.trustworthy,
      ...(terminal ? { terminal } : {}),
    }
  }
  const fail = (
    kind: FailureKind,
    reason: string,
    httpStatus?: number,
    backoff?: RateBackoff,
    retryAfter?: string,
  ): AccountAttempt => {
    recordFailure(row, kind, reason, backoff, rawModel)
    // F-678:抛错路径没有状态码时按类别补等价 4xx(否则对外一律 503)
    const status = httpStatus ?? statusForFailureKind(kind)
    // 请求级失败(参数非法/超长/审核拦截)附中文解释:用户要看到的是「改内容/改参数」,
    // 不是上游那句英文。判据住 upstream-error-explain.ts(审核优先于鉴权),此处只取一句话术;
    // 记账仍在 recordFailure 用原始 reason,不把中文话术写进 lastErrorMessage。
    const explain = kind === 'request' ? explainUpstreamError(status ?? 0, reason) : null
    return {
      ok: false,
      kind,
      reason: explain ? `${reason}｜${explain.message_zh}` : reason,
      httpStatus: status,
      ...(retryAfter ? { retryAfter } : {}),
    }
  }

  // 上游模型名 = 模型目录别名映射结果(无映射原样透传);网关对外语义仍是 rawModel
  const normReq = toNormalized(req, opts.upstreamModel)
  // 出口代理 = 账号自带 proxyUrl 优先,否则代理池轮换(池空/异常降级直连)
  const doFetch = poolFetch(opts.proxy)

  // ── 路径 A:多段式协议(executeChat 自带 fetch/会话编排)──
  if (adapter.executeChat) {
    const credentials = decryptAccountCredentials(row)
    const ctx: AdapterAccountContext = { row, credentials }
    const executeTimeoutMs = req.stream ? UPSTREAM_TIMEOUT_MS : EXECUTE_CHAT_NONSTREAM_TIMEOUT_MS
    const timed = withUpstreamTimeout(req.signal, executeTimeoutMs)
    try {
      const result = await adapter.executeChat(ctx, normReq, {
        signal: timed.signal,
        proxyUrl: opts.proxy,
        fetchImpl: doFetch,
      })
      if (result.stream) {
        const terminal = newStreamTerminal()
        return finish(chunksToSseResponse(result.stream, terminal), terminal)
      }
      if (result.completion) return finish(Response.json(result.completion))
      return fail('server', 'executeChat 返回空结果')
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      // Trae 套餐不包含当前模型:账号×模型级能力不匹配,不罚号、不冷却,直接换下一个候选
      // (其余号若为更高套餐仍可服务)。不发 fail() 所以不写 lastError/失败计数/冷却。
      if ((err as { name?: unknown } | null)?.name === 'TraePlanRestrictedError') {
        return { ok: false, kind: 'request', reason: msg }
      }
      // 上游超时与客户端断开必须区分:前者罚号/可 failover,后者立即终止
      if (timed.timedOut()) return fail('network', `上游响应超时(${UPSTREAM_TIMEOUT_MS}ms)`)
      if (adapter.isAuthError?.(err)) {
        const refreshed = await refreshRowInPlace(row, adapter)
        if (refreshed) {
          const retryTimed = withUpstreamTimeout(req.signal, executeTimeoutMs)
          try {
            const retry = await adapter.executeChat(
              { row: refreshed, credentials: decryptAccountCredentials(refreshed) },
              normReq,
              { signal: retryTimed.signal, proxyUrl: refreshed.proxyUrl, fetchImpl: doFetch },
            )
            if (retry.stream) {
              const retryTerminal = newStreamTerminal()
              return finish(chunksToSseResponse(retry.stream, retryTerminal), retryTerminal)
            }
            if (retry.completion) return finish(Response.json(retry.completion))
          } catch (err2) {
            if (retryTimed.timedOut()) {
              return fail('network', `刷新后上游响应超时(${UPSTREAM_TIMEOUT_MS}ms)`)
            }
            const retryKind = classifyThrownError(adapter, err2)
            return fail(
              retryKind,
              `刷新后重试仍失败: ${err2 instanceof Error ? err2.message : msg}`,
              undefined,
              rateBackoffFor(retryKind, headersOfThrown(err2)),
            )
          } finally {
            retryTimed.clear()
          }
          return fail('server', 'executeChat 刷新重试返回空结果')
        }
        return fail('auth', `鉴权失败且刷新未成功: ${msg}`)
      }
      const thrownKind = classifyThrownError(adapter, err)
      return fail(thrownKind, msg, undefined, rateBackoffFor(thrownKind, headersOfThrown(err)))
    } finally {
      timed.clear()
    }
  }

  // ── 路径 B0:上游长连接(2026-11-10 立;适配器显式声明 socketSupported 才走)──
  //
  // 排在 B 之前:长连接是更优运输方式(免重复握手、支持上游主动推),
  // 但**不得**成为可用性的新单点 —— 任何否决/建连失败都静默回落 HTTP,
  // 罚号策略见 attemptSocketWithAccount 的注释。
  if (readRelaySocketTransportMode() === 'auto') {
    const viaSocket = await attemptSocketWithAccount(
      adapter,
      row,
      req,
      rawModel,
      opts,
      finish,
      fail,
    )
    if (viaSocket) return viaSocket
  }

  // ── 路径 B:通用单请求(buildChatRequest → fetch → 翻译)──
  let ctx: AdapterAccountContext
  let httpReq: UpstreamHttpRequest
  try {
    ctx = { row, credentials: decryptAccountCredentials(row) }
    httpReq = await adapter.buildChatRequest(ctx, normReq)
  } catch (err) {
    return fail('client', `构造上游请求失败: ${err instanceof Error ? err.message : String(err)}`)
  }

  let resp: Response
  const timed = withUpstreamTimeout(req.signal)
  try {
    resp = await doFetch(httpReq.url, {
      method: httpReq.method,
      headers: httpReq.headers,
      body:
        httpReq.rawBody ?? (httpReq.body !== undefined ? JSON.stringify(httpReq.body) : undefined),
      signal: timed.signal,
    })
  } catch (err) {
    if (timed.timedOut()) return fail('network', `上游响应超时(${UPSTREAM_TIMEOUT_MS}ms)`)
    if ((err as Error)?.name === 'AbortError') throw err // 客户端断开:上抛由主循环终止
    return fail('network', `上游网络错误: ${err instanceof Error ? err.message : String(err)}`)
  } finally {
    timed.clear() // 响应头已到:正文流式阶段不再受超时约束
  }

  if (!resp.ok || !resp.body) {
    const bodyText = await safeText(resp)
    noteDoubaoVerifySignal(row, resp.headers, bodyText, 'relay-http-error')
    const kind = resp.ok ? 'server' : classifyFailure(adapter, resp.status, bodyText)
    // 模型级 401/403 ≠ 整张凭据失效:先只读判活一次;凭据仍好就不换票、不罚号,让上层换号。
    if (kind === 'auth' && adapter.refreshToken) {
      if (await credentialStillAliveByHealth(row, adapter)) {
        logger.warn(
          '[relay-account-forwarder] 单请求鉴权拒绝但凭据判活仍有效,按模型级失败处理不换票',
          {
            accountId: row.id,
            providerCode: row.providerCode,
            model: rawModel,
            upstreamStatus: resp.status,
          },
        )
        return fail(
          'request',
          `上游 ${resp.status} 拒绝当前模型请求(凭据经模型目录判活仍有效,不换票): ${bodyText.slice(0, 180) || '(空响应体)'}`,
        )
      }
    }
    // 401 自愈:刷新凭证 → 重建请求 → 重试一次
    if (kind === 'auth' && adapter.refreshToken) {
      const refreshed = await refreshRowInPlace(row, adapter)
      if (refreshed) {
        try {
          const retryCtx: AdapterAccountContext = {
            row: refreshed,
            credentials: decryptAccountCredentials(refreshed),
          }
          const retryReq = await adapter.buildChatRequest(retryCtx, normReq)
          const retryTimed = withUpstreamTimeout(req.signal)
          let retryResp: Response
          try {
            retryResp = await doFetch(retryReq.url, {
              method: retryReq.method,
              headers: retryReq.headers,
              body:
                retryReq.rawBody ??
                (retryReq.body !== undefined ? JSON.stringify(retryReq.body) : undefined),
              signal: retryTimed.signal,
            })
          } finally {
            retryTimed.clear()
          }
          if (retryResp.ok && retryResp.body) {
            return await consumeUpstreamResponse(
              retryResp,
              adapter,
              retryCtx,
              req,
              rawModel,
              finish,
              fail,
            )
          }
          const retryText = await safeText(retryResp)
          noteDoubaoVerifySignal(refreshed, retryResp.headers, retryText, 'relay-retry-http-error')
          const retryFailKind = classifyFailure(adapter, retryResp.status, retryText)
          const retryBackoff = rateBackoffFor(retryFailKind, retryResp.headers)
          return fail(
            retryFailKind,
            `刷新后仍失败: 上游 ${retryResp.status}: ${retryText.slice(0, 200) || '(空响应体)'}${
              retryBackoff ? ` ${retryBackoff.note}` : ''
            }`,
            retryResp.status,
            retryBackoff,
            retryAfterOf(retryResp),
          )
        } catch (err) {
          if ((err as Error)?.name === 'AbortError' && !req.signal?.aborted) {
            // 重试段的超时(时刻已过)同样按网络类罚号
            return fail('network', `刷新后上游响应超时(${UPSTREAM_TIMEOUT_MS}ms)`)
          }
          if ((err as Error)?.name === 'AbortError') throw err
          const thrownKind = classifyThrownError(adapter, err)
          return fail(
            thrownKind,
            `刷新后重试异常: ${err instanceof Error ? err.message : String(err)}`,
            undefined,
            rateBackoffFor(thrownKind, headersOfThrown(err)),
          )
        }
      }
    }
    const backoff = rateBackoffFor(kind, resp.headers)
    return fail(
      kind,
      `上游 ${resp.status}: ${bodyText.slice(0, 200) || '(空响应体)'}${backoff ? ` ${backoff.note}` : ''}`,
      resp.status,
      backoff,
      retryAfterOf(resp),
    )
  }

  return consumeUpstreamResponse(resp, adapter, ctx, req, rawModel, finish, fail)
}

/**
 * 豆包流式前置校验(2026-12-22 立)。
 *
 * 豆包 chat/completion 对限流/登录失效也回 HTTP 200 text/event-stream,但第一帧就带
 * `STREAM_ERROR`。若直接把 Response 交回上层,客户端已收到 200 SSE 头,后续只能看到
 * 空回答或半截断流,转发层也无法在同一次请求内换号。这里先读上游 SSE 直到出现
 * **首个可翻译正文帧**(sawTranslatedChunk;`SSE_ACK`/`FULL_MSG_NOTIFY`/`HEARTBEAT`
 * 只是握手或回显,不能证明模型已开始作答)或错误帧(抛给分类器罚号/换号):
 * 读到的原始字节完整回放给 translateSseResponse,协议与输出不变。
 * 2026-12-23 修复:此前把 `SSE_ACK` 当作已接单直接放行,号只回 ACK 不出正文时
 * 仍把空流伪装成 200 成功,既不罚号也不换号;现仅在见到首个正文帧后放行。
 */
const DOUBAO_STREAM_PREFLIGHT_TIMEOUT_MS = 20_000
async function preflightDoubaoStream(
  upstream: ReadableStream<Uint8Array>,
  adapter: RelayUpstreamAdapter,
  ctx: AdapterAccountContext,
): Promise<{ ok: true; body: ReadableStream<Uint8Array> } | { ok: false; error: unknown }> {
  const reader = upstream.getReader()
  const decoder = new TextDecoder()
  const chunks: Uint8Array[] = []
  const state: StreamState = {}
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => resolve('timeout'), DOUBAO_STREAM_PREFLIGHT_TIMEOUT_MS)
    timer.unref?.()
  })
  let text = ''
  let scanPos = 0
  let sawTranslatedChunk = false
  try {
    while (true) {
      const read = await Promise.race([reader.read(), timeout])
      if (read === 'timeout') {
        await reader.cancel().catch(() => {})
        return {
          ok: false,
          error: new Error(`豆包上游首帧超时(${DOUBAO_STREAM_PREFLIGHT_TIMEOUT_MS}ms)`),
        }
      }
      if (read.done) {
        return {
          ok: false,
          error: new Error('豆包上游流未产出任何正文即结束(仅握手/空回包)'),
        }
      }
      chunks.push(read.value)
      text += decoder.decode(read.value, { stream: true })
      // 逐条完整 data 行先过适配器:错误帧在此抛 DoubaoUpstreamError(401/429/502);
      // 同时记录是否已产出首个可翻译帧(socket 桥会剥掉 event 名,只余 data 行)。
      while (true) {
        const nl = text.indexOf('\n', scanPos)
        if (nl < 0) break
        const line = text.slice(scanPos, nl).trim()
        scanPos = nl + 1
        if (line.startsWith('data:')) {
          const translated = adapter.translateStreamChunk(ctx, line, state)
          if (translated) sawTranslatedChunk = true
        }
      }
      // 只有真正产出可翻译正文才算上游已开始作答;ACK/通知/结束标记不算(空流要能换号)
      if (sawTranslatedChunk) {
        const replay = new ReadableStream<Uint8Array>({
          start(controller) {
            for (const c of chunks) controller.enqueue(c)
          },
          async pull(controller) {
            try {
              const r = await reader.read()
              if (r.done) controller.close()
              else controller.enqueue(r.value)
            } catch (err) {
              controller.error(err)
            }
          },
          cancel(reason) {
            return reader.cancel(reason)
          },
        })
        return { ok: true, body: replay }
      }
    }
  } catch (err) {
    await reader.cancel().catch(() => {})
    return { ok: false, error: err }
  } finally {
    clearTimeout(timer)
  }
}

/** 豆包风控验证信号统一分派(响应头参数优先,无头则用 710022004 文本兜底)。 */
function noteDoubaoVerifySignal(
  row: Pick<AiRelayAccountPool, 'id' | 'providerCode'>,
  headers: Headers | null | undefined,
  text: string | undefined,
  source: string,
): void {
  if (row.providerCode !== 'doubao') return
  const verifyData = extractDoubaoVerifyData(headers)
  if (verifyData) {
    scheduleDoubaoVerify(row, source, { verifyData, triggerMessage: false })
    return
  }
  if (text) maybeScheduleVerifyFromDoubaoError(row, text, source)
}

/** 2xx 响应消费:流式逐帧翻译 / 非流式 JSON 或强制流式聚合 */
async function consumeUpstreamResponse(
  resp: Response,
  adapter: RelayUpstreamAdapter,
  ctx: AdapterAccountContext,
  req: UpstreamForwardRequest,
  rawModel: string,
  finish: (r: Response, terminal?: StreamTerminal) => AccountAttempt,
  fail: (
    kind: FailureKind,
    reason: string,
    httpStatus?: number,
    backoff?: RateBackoff,
  ) => AccountAttempt,
): Promise<AccountAttempt> {
  const body = resp.body
  // 2xx 但不可消费/不可解析 = 上游服务异常,必须罚号(否则坏上游永远健康)
  if (!body) return fail('server', '上游响应无 body', resp.status)
  noteDoubaoVerifySignal(ctx.row, resp.headers, undefined, 'relay-2xx-header')
  const ct = resp.headers.get('content-type') ?? ''
  if (req.stream) {
    if (!ct.includes('text/event-stream')) {
      // 2026-12-22:豆包登录过期/限流会回 HTTP 200 + application/json 业务错误体。
      // 按 JSON 读出并过适配器翻译:业务错误抛出后按 auth/rate/server 分类换号,
      // 不能把错误 JSON 当 SSE 流(此前产出空回答且不罚号)。
      const rawText = await safeText(resp)
      let parsed: unknown
      try {
        parsed = JSON.parse(rawText)
      } catch {
        return fail(
          'server',
          `上游流式请求返回非 SSE 非 JSON 响应(${ct || '无 content-type'}): ${rawText.slice(0, 160)}`,
          resp.status,
        )
      }
      try {
        const envelopeError = upstreamJsonErrorFromEnvelope(parsed)
        if (envelopeError) throw envelopeError
        adapter.translateNonStream(ctx, parsed)
      } catch (err) {
        const kind = classifyThrownError(adapter, err)
        const msg = err instanceof Error ? err.message : String(err)
        noteDoubaoVerifySignal(ctx.row, resp.headers, msg, 'relay-json-error')
        return fail(
          kind,
          `上游以 JSON 拒绝流式请求: ${msg}`,
          resp.status === 200 ? undefined : resp.status,
          rateBackoffFor(kind, resp.headers),
        )
      }
      const fallbackKind = isModelNotFoundSignal(rawText) ? 'not_found' : 'server'
      return fail(
        fallbackKind,
        `上游流式请求返回非 SSE JSON 响应(${ct || '未知'}): ${
          rawText.slice(0, 200) || '(空响应体)'
        }`,
        resp.status === 200 ? undefined : resp.status,
        rateBackoffFor(fallbackKind, resp.headers),
      )
    }
    let streamBody = body
    if (adapter.providerCode === 'doubao') {
      const pre = await preflightDoubaoStream(body, adapter, ctx)
      if (!pre.ok) {
        const kind = classifyThrownError(adapter, pre.error)
        const msg = pre.error instanceof Error ? pre.error.message : String(pre.error)
        noteDoubaoVerifySignal(ctx.row, resp.headers, msg, 'relay-doubao-preflight')
        return fail(
          kind,
          `豆包流前置校验失败: ${msg}`,
          undefined,
          rateBackoffFor(kind, resp.headers),
        )
      }
      streamBody = pre.body
    }
    // 流式:成功记账交回收尾句柄,不在这里落(半包/断流曾被这一格洗成 healthy)
    const terminal = newStreamTerminal()
    return finish(
      translateSseResponse(streamBody, adapter, ctx, req.stop, terminal, rawModel),
      terminal,
    )
  }
  if (ct.includes('text/event-stream')) {
    // 上游拒绝非流式(WorkBuddy/豆包):网关侧聚合成 chat.completion(带正文硬时限,防挂死不还额度)
    try {
      const completion = await aggregateSseToCompletionWithDeadline(
        body,
        adapter,
        ctx,
        rawModel,
        req.stop,
      )
      return finish(Response.json(completion))
    } catch (err) {
      if (err instanceof UpstreamBodyTimeoutError) {
        return fail('network', err.message, resp.status)
      }
      const kind = classifyThrownError(adapter, err)
      const msg = err instanceof Error ? err.message : String(err)
      noteDoubaoVerifySignal(ctx.row, resp.headers, msg, 'relay-aggregate-error')
      return fail(kind, `上游流聚合失败: ${msg}`, resp.status, rateBackoffFor(kind, resp.headers))
    }
  }
  let json: unknown
  try {
    json = await resp.json()
  } catch (err) {
    return fail(
      'server',
      `上游 JSON 解析失败: ${err instanceof Error ? err.message : ''}`,
      resp.status,
    )
  }
  try {
    const envelopeError = upstreamJsonErrorFromEnvelope(json)
    if (envelopeError) throw envelopeError
    const completion = adapter.translateNonStream(ctx, json)
    applyStopToCompletion(completion, req.stop)
    return finish(Response.json(completion))
  } catch (err) {
    const kind = classifyThrownError(adapter, err)
    const msg = err instanceof Error ? err.message : String(err)
    noteDoubaoVerifySignal(ctx.row, resp.headers, msg, 'relay-json-translate-error')
    return fail(
      kind,
      `响应翻译失败: ${msg}`,
      resp.status === 200 ? undefined : resp.status,
      rateBackoffFor(kind, resp.headers),
    )
  }
}

// =============================================================================
// 主入口
// =============================================================================

/**
 * 号池容量预判(2026-12-03 立):给 HTTP 入口在 hijack 前一个说真话的机会。
 *
 * 立因:`streamPoolChat` 先写 200 + `: ping`,等 `forwardToChannel` 返回 null 时
 * 头已经发出去,只能在 SSE 里补 `POOL_NO_CAPACITY` —— 客户端拿到的 HTTP 状态是 200,
 * 无法按标准语义重试/切模型。这里复用与真实转发**完全相同**的 provider 反查与选号
 * 判据,只回答"现在有没有候选"。
 *
 * 语义:
 * - false = 该模型能反查到 provider,但当前调度面 0 候选(全冷却/停用/并发满)⇒ 入口回 503;
 * - true = 有候选,或根本反查不到 provider/查询异常 ⇒ 放行,由执行层按既有错误卡兜底。
 *   不能把"判不了"当成"没容量",否则 DB 抖动会把正常请求挡死。
 */
interface AccountPoolProbe {
  /** 当前调度面是否有候选 */
  hasCapacity: boolean
  /** 首选候选是否属于运营池/他人共享号(需要按平台价扣积分) */
  billable: boolean
  /** 首选候选所属上游平台(用于按平台独立倍率计费,如 WorkBuddy credits) */
  providerCode?: string
}

export async function probeAccountPoolCapacity(
  req: UpstreamForwardRequest,
  rawModel: string,
): Promise<AccountPoolProbe> {
  try {
    if (req.endpoint && req.endpoint !== 'chat') return { hasCapacity: true, billable: false }
    if (req.n !== undefined && req.n > 1) return { hasCapacity: true, billable: false }
    if (req.logprobs === true) return { hasCapacity: true, billable: false }
    const providers = await resolvePoolProviders(rawModel, {
      userId: req.userId,
      poolScope: req.poolScope,
    })
    if (providers.length === 0) return { hasCapacity: true, billable: false }
    const selection = await selectAccountCandidates(
      req,
      rawModel,
      providers.map((p) => p.providerCode),
      { policy: readRelayPoolPolicy() },
    )
    if (selection.rows.length === 0) return { hasCapacity: false, billable: false }
    // 预检只按首选候选判：首选是本人号时不冻结，避免「自己有号却被余额挡住」。
    // 真实请求若中途切到运营池，onComplete 仍会按实际 usage 直接结算（可能记欠费）。
    const first = selection.rows[0]!
    return {
      hasCapacity: true,
      billable: first.ownerUserId !== req.userId,
      providerCode: first.providerCode ?? providers[0]?.providerCode,
    }
  } catch {
    return { hasCapacity: true, billable: false }
  }
}

/**
 * 账号池转发主入口。forwardToChannel 在无渠道候选时调用。
 * 永不抛错(客户端主动断开 AbortError 除外 → 折叠为失败终止)。
 */
export async function forwardToAccountPool(
  req: UpstreamForwardRequest,
  rawModel: string,
  options?: {
    middlewareState?: Record<string, unknown>
    caller?: RelayMiddlewareCaller
    busyRetryCount?: number
    /** 忙碌重选前已累计的候选尝试历史(供 OTLP 父子 span 瀑布跨递归保留) */
    priorAttempts?: RelayForwardAttempt[]
  },
): Promise<ForwardResult> {
  // 2026-12-22 李总定规:限免上游变体统一归一到对外正常模型(计费、亲和、日志同用对外身份)。
  rawModel = canonicalPoolPublicModelId(rawModel)
  try {
    // 账号池内每次候选尝试都记入 attempts（账号标识只落匿名稳定 ref，不泄露账号 id/名称）
    const attempts: RelayForwardAttempt[] = [...(options?.priorAttempts ?? [])]
    // 是否已真正发起过上游尝试（含上一轮忙碌重选的 priorAttempts）；只被并发闸挡下时
    // 不应进入「短等重选」，否则第 4 个并发请求会被拖延而不是立即失败。
    let attemptedUpstream = (options?.priorAttempts ?? []).some((a) => a.status !== 'skipped')
    const accountRefFor = (row: { id: string; providerCode: string }): string =>
      `acct-${createHash('sha256').update(`${row.id}:${row.providerCode}`).digest('hex').slice(0, 12)}`
    const pushAttempt = (
      row: { id: string; providerCode: string },
      status: RelayForwardAttempt['status'],
      fields: Omit<RelayForwardAttempt, 'provider_code' | 'account_ref' | 'model' | 'status'>,
    ): void => {
      attempts.push({
        provider_code: row.providerCode,
        account_ref: accountRefFor(row),
        model: rawModel,
        status,
        ...fields,
      })
    }
    if (req.endpoint && req.endpoint !== 'chat') return null // 账号池仅 chat
    // 上游静默忽略的语义参数不在这里"假装支持":候选数 >1 / logprobs 直接交回 ai-service 链路
    if (req.n !== undefined && req.n > 1) return null
    if (req.logprobs === true) return null
    const providers = await resolvePoolProviders(rawModel, {
      userId: req.userId,
      poolScope: req.poolScope,
    })
    if (providers.length === 0) return null
    // 选号策略每请求现读(env 旋钮单源 relay-pool-policy,默认档 = 既有确定性行为)
    const policy = readRelayPoolPolicy()
    const selection = await selectAccountCandidates(
      req,
      rawModel,
      providers.map((p) => p.providerCode),
      { policy },
    )
    const candidates = selection.rows
    if (candidates.length === 0) {
      // 有可用账号行却全在冷却 ⇒ 如实报原因;其余情况(无该模型账号行)仍回退 null
      if (selection.exhaustedReason) {
        return {
          ok: false,
          reason: selection.exhaustedReason,
          ...(attempts.length > 0 ? { attempts } : {}),
        }
      }
      return null
    }

    const configIdByProvider = new Map<string, number>(
      providers.map((p) => [p.providerCode, p.configId]),
    )
    // 每个端口自己的真实上游名(目录快照带回);没有才回落到剥前缀的旧判据。
    const upstreamModelByProvider = new Map<string, string>(
      providers.flatMap((p) =>
        p.upstreamModel ? [[p.providerCode, p.upstreamModel] as const] : [],
      ),
    )
    let lastError = 'no account candidate succeeded'
    let lastHttpStatus: number | undefined
    let lastRetryAfter: string | undefined
    /** 本轮第一个失败的账号名与原因(2026-11-26):换号成功时向"自己的号池"用户交代用 */
    let firstFailedName: string | null = null
    let firstFailedReason = ''
    const middlewareEnabled = isRelayPluginMiddlewareEnabled()
    const middlewarePlugins: RelayMiddlewarePlugin[] = middlewareEnabled
      ? await getActiveMiddlewarePlugins().catch(() => [])
      : []
    const middlewareState: Record<string, unknown> = options?.middlewareState ?? {}
    const middlewareCaller = options?.caller ?? req.caller

    for (const row of candidates) {
      const adapter = getRelayAdapter(row.providerCode)
      if (!adapter) {
        lastError = `平台 ${row.providerCode} 适配器未注册`
        pushAttempt(row, 'skipped', { latency_ms: 0, error: lastError })
        continue
      }
      // 模型别名映射 + 代理池取号(两服务内部全吞异常,不会抛)
      const alias = await resolveModelAlias(row.providerCode, rawModel)
      // 别名优先;其次目录快照里该端口自己的真实上游名(同一模型各端口拼法可能不同);
      // 都没有时若模型名带本平台前缀(个人号池清单的 <平台>/<上游名> 形态)则剥前缀,
      // 上游永远只认裸模型名。已登记为 workbuddy/xxx 且别名表能命中的模型走上面的 alias 分支。
      // 实际上游名统一由 resolveProviderWireModelName 裁决(含 model-wire 覆盖,与复测共用)。
      const upstreamModel = resolveProviderWireModelName(
        row.providerCode,
        rawModel,
        alias?.upstreamModel,
        upstreamModelByProvider.get(row.providerCode),
      )
      // 插件中间件 onProvider / onAccount（2026-12-20，对标 Magpie）：账号池路径同样逐候选执行；
      // 对外账号标识只给匿名稳定 ref（安装级 SHA-256 派生前 12 位），不暴露账号 id/名称。
      let attemptReq = req
      let attemptUpstreamModel = upstreamModel
      if (middlewarePlugins.length > 0) {
        const accountRef = accountRefFor(row)
        const baseBody: Record<string, unknown> = req.bodyOverride
          ? { ...req.bodyOverride, model: upstreamModel }
          : { model: upstreamModel, messages: req.messages ?? [], stream: req.stream }
        try {
          const providerResult = await runProviderMiddleware(
            baseBody,
            {
              provider: {
                id: row.providerCode,
                name: row.providerCode,
                account: { ref: accountRef },
                model: upstreamModel,
              },
              model: upstreamModel,
              endpoint: 'chat',
              userId: req.userId,
              state: middlewareState,
              ...(middlewareCaller ? { caller: middlewareCaller } : {}),
            },
            middlewarePlugins,
          )
          const modified = providerResult.value
          const rawModifiedModel =
            typeof modified['model'] === 'string' && modified['model'].trim()
              ? modified['model'].trim()
              : upstreamModel
          // 中间件回传的 body 可能沿用对外裸库形态(如 trae/xxx),上游只认剥过平台前缀的名字。
          const modifiedModel = stripPoolProviderPrefix(row.providerCode, rawModifiedModel)
          const accountResult = await runAccountMiddleware(
            { ref: accountRef },
            {
              model: modifiedModel,
              endpoint: 'chat',
              userId: req.userId,
              state: middlewareState,
              ...(middlewareCaller ? { caller: middlewareCaller } : {}),
            },
            middlewarePlugins,
          )
          if (accountResult.skip) {
            lastError = '插件 onAccount 跳过该账号'
            pushAttempt(row, 'skipped', { latency_ms: 0, error: lastError })
            continue
          }
          attemptUpstreamModel = modifiedModel
          attemptReq = {
            ...req,
            bodyOverride: { ...modified, model: modifiedModel },
            messages: Array.isArray(modified['messages'])
              ? (modified['messages'] as UpstreamForwardRequest['messages'])
              : req.messages,
          }
        } catch (err) {
          if (err instanceof MiddlewareRejectError) {
            pushAttempt(row, 'failed', {
              latency_ms: 0,
              http_status: err.status,
              error: err.message,
            })
            return {
              ok: false,
              reason: err.message,
              lastHttpStatus: err.status,
              ...(attempts.length > 0 ? { attempts } : {}),
            }
          }
          logger.warn('[relay-account-forwarder] 插件中间件异常，已按原请求继续', {
            error: err instanceof Error ? err.message : String(err),
          })
        }
      }
      // 账号级并发闸:超限直接换下一候选,绝不把同一账号打满(上游风控的首要触发面)
      // 平台自声明的每号并发上限优先(如 Trae=2),否则用全局默认;计数走 Redis 共享,
      // 多 API 实例叠加也不会把同一账号的并行额度打爆。
      const accountInflightLimit = adapter.maxInflightPerAccount ?? ACCOUNT_MAX_INFLIGHT
      const accountHandle = await tryAcquireAccountInflight(row.id, accountInflightLimit)
      if (!accountHandle) {
        lastError = `账号 ${row.name} 并发已达上限(${accountInflightLimit})`
        pushAttempt(row, 'skipped', { latency_ms: 0, error: lastError })
        continue
      }
      // 全局在途闸(O93,pool.max_in_flight_global 对标):达上限像冷却一样跳过该候选,
      // 不排队久等;关闭档(maxInFlightGlobal<=0)零 Redis 往返。全候选都被闸挡下 ⇒
      // 本请求以带标签的失败结论回绝(调用方回退 ai-service,不是硬中断)。
      let globalHandle: GlobalInflightHandle | null = null
      if (policy.maxInFlightGlobal > 0) {
        globalHandle = await tryAcquireGlobalInflight(policy.maxInFlightGlobal)
        if (!globalHandle) {
          void accountHandle.release()
          lastError = `号池全局并发已达上限(${policy.maxInFlightGlobal})`
          pushAttempt(row, 'skipped', { latency_ms: 0, error: lastError })
          continue
        }
      }
      let released = false
      const releaseOnce = (): void => {
        if (released) return
        released = true
        void accountHandle.release()
        if (globalHandle) void globalHandle.release()
      }
      const proxy = await pickProxyForAccount({ id: row.id, proxyUrl: row.proxyUrl })
      attemptedUpstream = true
      let attempt: AccountAttempt
      try {
        attempt = await attemptWithAccount(adapter, row, attemptReq, rawModel, {
          upstreamModel: attemptUpstreamModel,
          proxy,
        })
      } catch (err) {
        releaseOnce()
        if ((err as Error)?.name === 'AbortError') {
          pushAttempt(row, 'skipped', { latency_ms: 0, error: 'client aborted' })
          return {
            ok: false,
            reason: 'client aborted',
            ...(attempts.length > 0 ? { attempts } : {}),
          } // 客户端断开:不记失败账
        }
        attempt = {
          ok: false,
          kind: 'network',
          reason: err instanceof Error ? err.message : String(err),
        }
      }
      if (attempt.ok && attempt.response) {
        const terminal = attempt.terminal
        const isStream = terminal !== undefined
        // 非流式成功时上游完整正文已读完(tap 只做用量记账,不承载上游在途);
        // 必须当场归还单号并发额度。此前只靠 tap 回调异步归还，成功响应路径实测漏还，
        // 同一账号计数长期停在 1,后续请求被自己的泄漏计数挡住并层叠成全池假满载。
        if (!isStream) releaseOnce()
        // 非流式:代理成功照旧当场记(body 已读完,没有"之后才断"这一格)
        if (proxy && !isStream) void reportProxySuccess(proxy)
        // 用量台账:tap 响应流提取 usage(恰好一次;无 usage 记 0/0),永不阻塞/影响主路径
        // 流式的成功/失败记账与代理上报一并落在这一格:判据 = 收尾结论,不是响应头
        const response = tapAccountUsage(
          attempt.response,
          terminal,
          (u, outcome, clientAborted) => {
            releaseOnce() // 流结束/断开时归还并发额度(tap 保证恰好一次)
            if (clientAborted) return // 客户端断开/取消:立即归还额度,不记成功也不记失败账
            if (!isStream || outcome === 'clean') {
              if (isStream) {
                // 「流正常收尾」才回血 + 续亲和(审计缺陷 1 的正解)
                recordSuccess(row, req, rawModel)
                if (proxy) void reportProxySuccess(proxy)
              }
              void recordAccountUsage({
                accountId: row.id,
                providerCode: row.providerCode,
                model: rawModel,
                promptTokens: u.promptTokens,
                completionTokens: u.completionTokens,
                reasoningTokens: u.reasoningTokens,
                cachedTokens: u.cachedTokens,
                ok: true,
                latencyMs: attempt.latencyMs ?? 0,
              })
              return
            }
            // ── 断流 / 半包 ─────────────────────────────────────────────────────────
            // 客户端主动断开不是号的账(与主循环 AbortError「不记失败账」同口径),但仍要计数?
            // 不:relay_stream_interrupt_total 量的是「上游没把话说完」,客户端断开混进去会顶掉
            // 这一格的可归因性,故断开只归还额度、不进任何账。
            if (req.signal?.aborted === true) return
            recordRelayStreamInterrupt(row.providerCode)
            const kind = kindForStreamInterrupt(adapter, terminal?.error)
            const detail =
              terminal?.error instanceof Error
                ? terminal.error.message
                : terminal?.error !== undefined
                  ? String(terminal?.error)
                  : '上游未给收尾帧([DONE]/finish_reason)即结束 = 半包'
            recordFailure(row, kind, `上游流中断(未正常收尾): ${detail}`, undefined, rawModel)
            logger.warn('[relay-account-forwarder] 流式断流:本轮改判失败,不记成功', {
              accountId: row.id,
              providerCode: row.providerCode,
              model: rawModel,
              kind,
              interruptTotal: snapshotRelayStreamInterrupts()[row.providerCode] ?? 0,
              reason: detail,
            })
            // 断流属代理/网络级证据:代理腿半途断了不能被记成"这路子好走"
            if (proxy) void reportProxyFailure(proxy)
            void recordAccountUsage({
              accountId: row.id,
              providerCode: row.providerCode,
              model: rawModel,
              promptTokens: u.promptTokens,
              completionTokens: u.completionTokens,
              reasoningTokens: u.reasoningTokens,
              cachedTokens: u.cachedTokens,
              ok: false,
              latencyMs: attempt.latencyMs ?? 0,
            })
          },
          req.signal,
        )
        const channel: SelectedChannelKey = {
          keyPoolId: row.id,
          apiKey: '',
          baseUrl: '',
          providerCode: row.providerCode,
          configId: configIdByProvider.get(row.providerCode) ?? 0,
          groupId: 'account-pool',
          groupName: `账号池:${row.name}`,
        }
        pushAttempt(row, 'success', {
          latency_ms: attempt.latencyMs ?? 0,
          http_status: attempt.response.status,
        })
        return {
          ok: true,
          ...(attempts.length > 0 ? { attempts } : {}),
          response,
          channel,
          latencyMs: attempt.latencyMs ?? 0,
          latencyTrusted: attempt.latencyTrusted ?? false,
          accountOwnerUserId: row.ownerUserId,
          ...(firstFailedName
            ? {
                accountSwitch: {
                  fromName: firstFailedName,
                  toName: row.name,
                  reason: firstFailedReason,
                },
              }
            : {}),
        }
      }
      lastError = attempt.reason ?? lastError
      if (firstFailedName === null) {
        firstFailedName = row.name
        firstFailedReason = lastError
      }
      if (attempt.httpStatus !== undefined) lastHttpStatus = attempt.httpStatus
      if (attempt.retryAfter) lastRetryAfter = attempt.retryAfter
      pushAttempt(row, 'failed', {
        latency_ms: attempt.latencyMs ?? 0,
        ...(attempt.httpStatus !== undefined ? { http_status: attempt.httpStatus } : {}),
        error: lastError,
      })
      releaseOnce() // 失败号已无在途流,立即归还额度,后续请求可继续探测
      // 代理级失败(网络/上游 5xx)才计代理失败;账号级问题(auth/credit…)不动代理
      if (proxy && (attempt.kind === 'network' || attempt.kind === 'server')) {
        void reportProxyFailure(proxy)
      }
      void recordAccountUsage({
        accountId: row.id,
        providerCode: row.providerCode,
        model: rawModel,
        promptTokens: 0,
        completionTokens: 0,
        ok: false,
        latencyMs: 0,
      })
    }
    // 已真正发起上游尝试(例如先遇到额度耗尽/409 的号)，最后仍被本池并发闸挡下时
    // 同样短等重选：否则候选里的配额耗尽号会把“还有空槽的号”掩盖成 502。
    if (req.signal?.aborted !== true && attemptedUpstream && /并发已达上限/.test(lastError)) {
      const retries = options?.busyRetryCount ?? 0
      const maxRetries = Math.max(0, Number(process.env.IHUI_ACCOUNT_POOL_BUSY_WAIT_RETRIES ?? 20))
      if (retries < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 700 + Math.floor(Math.random() * 500)))
        return forwardToAccountPool(req, rawModel, {
          ...options,
          busyRetryCount: retries + 1,
          priorAttempts: attempts,
        })
      }
    }
    return {
      ok: false,
      ...(attempts.length > 0 ? { attempts } : {}),
      reason: lastError,
      lastHttpStatus,
      ...(lastRetryAfter ? { retryAfter: lastRetryAfter } : {}),
    }
  } catch {
    return null // 账号池链路任何异常 → 调用方继续回退 ai-service
  }
}

export const __test__ = {
  mergeToolCallDelta,
  aggregateSseToCompletion,
  aggregateSseToCompletionWithDeadline,
  UpstreamBodyTimeoutError,
  // ── 上游退避头(判据单源:镜像测试直接用生产实现,不复制第二份判据/常量)──
  extractUpstreamBackoffMs,
  planRateBackoff,
  rateBackoffFor,
  headerOf,
  RATE_COOLDOWN_MS,
  RATE_COOLDOWN_MAX_MS,
  // ── 流式收尾诚实性 ──
  newStreamTerminal,
  judgeStreamOutcome,
  kindForStreamInterrupt,
  // ── 出网复检(档位判据住在 utils/relay-egress-guard.ts,此处只暴露接线入口)──
  poolFetch,
  // ── 选号(O93):策略管线接线入口(policy 与 rng 注入 ⇒ 用例无需碰 env/时钟)──
  selectAccountCandidates,
  readRelayPoolPolicy,
  // ── 401 自愈换票回写(SDB-32):CAS 判据单测入口 ──
  refreshRowInPlace,
  // ── F-671 断连语义:响应头后仍保留 parent abort / tap 支路可取消 ──
  withUpstreamTimeout,
  tapAccountUsage,
  readSseDataLines,
  preflightDoubaoStream,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
