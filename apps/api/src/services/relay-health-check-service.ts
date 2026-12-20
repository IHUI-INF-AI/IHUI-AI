// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 网关 Key 池健康巡检服务。
 *
 * 职责：
 * 1. checkAllKeys(): 巡检所有 is_enabled=true 的 key，更新 health_status
 * 2. checkSingleKey(keyId): 巡检单个 key（供 admin API 手动触发）
 * 3. 巡检方式：用 key 调上游 /models 或 /v1/models 端点（根据 base_url 是否已含 /v1 自动适配）（轻量，不消耗 token）
 *    - 根据 provider_code 从 ai_model_config 表查 base_url
 *    - 200 = healthy, 401/403 = down（key 失效）, 429 = degraded（限流）, 超时/网络错误 = degraded
 * 4. 自动禁用：连续 3 次巡检 health_status='down' → is_enabled=false（熔断）
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { eq, and, asc, sql } from 'drizzle-orm'
import { db, dbRead } from '../db/index.js'
import { aiRelayKeyPool, aiModelConfig } from '@ihui/database'
import { startStopwatch } from '../utils/elapsed-ms.js'
import { decryptApiKey } from '../utils/decrypt-api-key.js'

const HEALTH_CHECK_TIMEOUT_MS = 10_000
const CONSECUTIVE_FAILURES_THRESHOLD = 3
export const CF_KEY = 'consecutiveFailures'
/** 单轮恢复探测的禁用 key 数上限(防上游大面积失效时探测风暴) */
const RECOVER_PROBE_MAX_KEYS = 20

export type HealthStatus = 'healthy' | 'degraded' | 'down'

export interface HealthCheckResult {
  keyId: string
  status: HealthStatus
  /**
   * 本次巡检耗时(ms)。null 有两种含义,都必须被下游当作"没有可信耗时":
   * ① 时钟交叉校验判样本不可信(NTP 步进 / 休眠 / 容器漂移),见 utils/elapsed-ms.ts;
   * ② 根本没测量(如 key 不存在这条早退分支)——禁止用 0 冒充"很快"。
   */
  latencyMs: number | null
  errorMessage?: string
}

export interface HealthCheckSummary {
  total: number
  healthy: number
  degraded: number
  down: number
  disabled: number
  /** 本轮从禁用状态恢复探测成功的 key 数(2026-09-13 立) */
  recovered: number
}

interface KeyRowForCheck {
  id: string
  providerCode: string
  apiKeyEnc: string
  extraMetadata: unknown
}

/** 安全解析 extra_metadata 为可读结构（保留未知字段以避免 clobber）。 */
function readExtraMetadata(raw: unknown): Record<string, unknown> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return {}
  }
  return raw as Record<string, unknown>
}

/**
 * 健康检查专属字段的合并补丁（F-513）。
 *
 * 只写 consecutiveFailures：`extra_metadata || patch` 在行级原子合并，不会整列回写，
 * 因此巡检期间管理员改的 baseUrl / manualDisabled 等并发字段不会被快照覆盖。
 */
function consecutiveFailuresPatch(value: number) {
  const patch = JSON.stringify({ [CF_KEY]: value })
  return sql`coalesce(${aiRelayKeyPool.extraMetadata}, '{}'::jsonb) || ${patch}::jsonb`
}

/** 从 extra_metadata 读取连续失败次数。 */
function readConsecutiveFailures(meta: Record<string, unknown>): number {
  const v = meta[CF_KEY]
  return typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : 0
}

/** 解密 api_key_enc（存储格式：JSON.stringify(encryptJSON(plainKey))）。 */
/** 按 providerCode 查 ai_model_config.base_url（取启用且第一条）。 */
async function findBaseUrlByProvider(providerCode: string): Promise<string | null> {
  const [row] = await dbRead
    .select({ baseUrl: aiModelConfig.baseUrl })
    .from(aiModelConfig)
    .where(and(eq(aiModelConfig.providerCode, providerCode), eq(aiModelConfig.enabled, true)))
    .limit(1)
  return row?.baseUrl ?? null
}

/**
 * 规范化 base_url（去尾部斜杠），拼接模型列表端点。
 *
 * OpenAI 兼容 base_url 不都以 /v1 结尾：例如 Pollinations 是 `/openai`、
 * Gemini 是 `/v1beta/openai`、智谱是 `/api/paas/v4`，这些地址后面应直接拼
 * `/models`，再补 `/v1` 会得到上游 400/404，把可用通道误判为 degraded。
 */
export function buildModelsUrl(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, '')
  if (
    trimmed.endsWith('/v1') ||
    trimmed.endsWith('/openai') ||
    trimmed.endsWith('/v1beta') ||
    trimmed.endsWith('/v4')
  ) {
    return `${trimmed}/models`
  }
  // base_url 不含版本段（如 DeepSeek 的 https://api.deepseek.com）→ 拼 /v1/models
  return `${trimmed}/v1/models`
}

/**
 * 用 AbortController 实现 fetch 超时。返回状态与可选错误信息。
 *
 * 2026-10-23:网络错误(超时/连接失败)重试一次再判 degraded——被墙 host 经本地代理
 * 出海实测有约 50% 瞬时抖动(对照 gstatic 同样抖,是航空线拥塞不是域名封锁),
 * 单次超时就把 key 打进 degraded 会让状态每 5 分钟翻一次饼。HTTP 状态码
 * (401/403/429 等)一次定论、不重试——那不是抖动,是结论。
 */
async function pingModelsEndpoint(
  url: string,
  apiKey: string,
): Promise<{ status: HealthStatus; errorMessage?: string }> {
  let lastErr = ''
  for (let attempt = 1; attempt <= 2; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), HEALTH_CHECK_TIMEOUT_MS)
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: controller.signal,
      })
      if (res.status === 200) return { status: 'healthy' }
      if (res.status === 401 || res.status === 403) {
        return { status: 'down', errorMessage: `HTTP ${res.status}: key 失效或无权访问` }
      }
      if (res.status === 429) {
        return { status: 'degraded', errorMessage: 'HTTP 429: 限流' }
      }
      return { status: 'degraded', errorMessage: `HTTP ${res.status}` }
    } catch (err) {
      lastErr = errorMessage(err)
    } finally {
      clearTimeout(timer)
    }
  }
  return { status: 'degraded', errorMessage: lastErr }
}

/**
 * 执行一次巡检（解密 + 查 base_url + ping），不写 DB。
 *
 * 格②接线(2026-09-26):耗时一律经 utils/elapsed-ms.ts 唯一出口采样(单调钟 + 墙钟交叉校验),
 * 不再写裸墙钟差值 —— 那种差值会被 NTP 步进 / 休眠 / 容器时钟漂移打穿成负数或巨大值，
 * 而它直接进 admin 展示面(relay-key-pool.ts 的 :id/health 响应)。
 * 每次巡检只在一个分支 return 处 stop 一次，样本不可信时 latencyMs 为 null。
 */
async function runHealthCheck(row: KeyRowForCheck): Promise<HealthCheckResult> {
  const sw = startStopwatch()

  let apiKey: string
  try {
    apiKey = decryptApiKey(row.apiKeyEnc)
  } catch (err) {
    return {
      keyId: row.id,
      status: 'down',
      latencyMs: sw.stop().elapsedMs,
      errorMessage: `解密失败: ${errorMessage(err)}`,
    }
  }

  // key 级 extraMetadata.baseUrl 覆盖(2026-09-13):同一聚合上游多端点各建一条 key
  // 条目并各自覆写 baseUrl,巡检按 key 粒度测速 → 与渠道路由的 per-key 覆盖同源
  const keyMeta = readExtraMetadata(row.extraMetadata)
  const keyBaseUrlOverride = keyMeta['baseUrl']
  const baseUrl =
    typeof keyBaseUrlOverride === 'string' && keyBaseUrlOverride.trim() !== ''
      ? keyBaseUrlOverride.trim()
      : await findBaseUrlByProvider(row.providerCode)
  if (!baseUrl) {
    return {
      keyId: row.id,
      status: 'degraded',
      latencyMs: sw.stop().elapsedMs,
      errorMessage: `未找到 provider=${row.providerCode} 的 base_url`,
    }
  }

  const ping = await pingModelsEndpoint(buildModelsUrl(baseUrl), apiKey)
  return {
    keyId: row.id,
    status: ping.status,
    latencyMs: sw.stop().elapsedMs,
    errorMessage: ping.errorMessage,
  }
}

/**
 * 持久化巡检结果到 DB。
 * - 更新 health_status / health_checked_at / last_error_message
 * - 更新 extra_metadata.consecutiveFailures（down +1, healthy 重置 0, degraded 不变）
 * - 连续 3 次 down → is_enabled=false（熔断）
 * 返回是否触发了自动禁用。
 */
async function persistResult(row: KeyRowForCheck, result: HealthCheckResult): Promise<boolean> {
  const meta = readExtraMetadata(row.extraMetadata)
  const prevFailures = readConsecutiveFailures(meta)

  let newFailures: number
  if (result.status === 'down') {
    newFailures = prevFailures + 1
  } else if (result.status === 'healthy') {
    newFailures = 0
  } else {
    newFailures = prevFailures
  }

  const shouldDisable = result.status === 'down' && newFailures >= CONSECUTIVE_FAILURES_THRESHOLD

  await db
    .update(aiRelayKeyPool)
    .set({
      healthStatus: result.status,
      healthCheckedAt: new Date(),
      lastErrorMessage: result.errorMessage ?? null,
      extraMetadata: consecutiveFailuresPatch(newFailures),
      ...(shouldDisable ? { isEnabled: false } : {}),
      updatedAt: new Date(),
    })
    .where(eq(aiRelayKeyPool.id, row.id))

  return shouldDisable
}

/** 巡检单个 key：解密 key → 查 base_url → ping /v1/models → 更新 DB。 */
export async function checkSingleKey(keyId: string): Promise<HealthCheckResult> {
  const [row] = await dbRead
    .select({
      id: aiRelayKeyPool.id,
      providerCode: aiRelayKeyPool.providerCode,
      apiKeyEnc: aiRelayKeyPool.apiKeyEnc,
      extraMetadata: aiRelayKeyPool.extraMetadata,
    })
    .from(aiRelayKeyPool)
    .where(eq(aiRelayKeyPool.id, keyId))
    .limit(1)

  if (!row) {
    // latencyMs = null 而非 0：这条分支根本没发起测量（连库查行都没命中），
    // 写 0 会被展示面读成"该 key 响应 0ms"——与"耗时未知"是两件事。
    return { keyId, status: 'down', latencyMs: null, errorMessage: 'Key 不存在' }
  }

  const result = await runHealthCheck(row)
  await persistResult(row, result)
  return result
}

/**
 * 禁用 key 恢复探测(2026-09-13 立)。
 *
 * 背景:熔断只禁不查——checkAllKeys 只巡 is_enabled=true 的 key,被禁的 key
 * 永远不会被重新探测,上游侧恢复(如充值/解限)后不会自动回到售卖池,必须
 * 手动 re-enable。这里对禁用 key 做低频旁路探测:
 * - healthy → is_enabled=true + consecutiveFailures=0(单次成功即恢复;若上游
 *   仍不稳定,正常流量会再次触发 3 连败熔断,误恢复代价可控)
 * - 其他状态 → 仅刷新健康信息,保持禁用
 * 返回恢复数量。
 */
async function recoverDisabledKeys(): Promise<number> {
  const disabledKeys = await dbRead
    .select({
      id: aiRelayKeyPool.id,
      providerCode: aiRelayKeyPool.providerCode,
      apiKeyEnc: aiRelayKeyPool.apiKeyEnc,
      extraMetadata: aiRelayKeyPool.extraMetadata,
    })
    .from(aiRelayKeyPool)
    .where(eq(aiRelayKeyPool.isEnabled, false))
    // F-339: 按上次巡检时间升序轮转,无排序时 LIMIT 20 只会反复取到同一批 Key
    .orderBy(asc(aiRelayKeyPool.healthCheckedAt))
    .limit(RECOVER_PROBE_MAX_KEYS)

  let recovered = 0
  for (const row of disabledKeys) {
    // F-338: 管理员手动停用的 Key 不参与自动恢复,只有熔断停用的才探测拉回
    if (readExtraMetadata(row.extraMetadata).manualDisabled === true) continue
    try {
      const result = await runHealthCheck(row)
      if (result.status === 'healthy') {
        await db
          .update(aiRelayKeyPool)
          .set({
            isEnabled: true,
            healthStatus: 'healthy',
            healthCheckedAt: new Date(),
            lastErrorMessage: null,
            extraMetadata: consecutiveFailuresPatch(0),
            updatedAt: new Date(),
          })
          .where(eq(aiRelayKeyPool.id, row.id))
        recovered++
      } else {
        // 保持禁用,仅刷新健康信息便于 admin 观察上游是否恢复
        await db
          .update(aiRelayKeyPool)
          .set({
            healthStatus: result.status,
            healthCheckedAt: new Date(),
            lastErrorMessage: result.errorMessage ?? null,
            updatedAt: new Date(),
          })
          .where(eq(aiRelayKeyPool.id, row.id))
      }
    } catch {
      // 单 key 探测异常不中断恢复流程
    }
  }
  return recovered
}

/** 巡检所有 is_enabled=true 的 key + 禁用 key 恢复探测。返回各状态计数(串行避免上游并发冲击)。 */
export async function checkAllKeys(): Promise<HealthCheckSummary> {
  const keys = await dbRead
    .select({
      id: aiRelayKeyPool.id,
      providerCode: aiRelayKeyPool.providerCode,
      apiKeyEnc: aiRelayKeyPool.apiKeyEnc,
      extraMetadata: aiRelayKeyPool.extraMetadata,
    })
    .from(aiRelayKeyPool)
    .where(eq(aiRelayKeyPool.isEnabled, true))

  const summary: HealthCheckSummary = {
    total: keys.length,
    healthy: 0,
    degraded: 0,
    down: 0,
    disabled: 0,
    recovered: 0,
  }

  for (const row of keys) {
    try {
      const result = await runHealthCheck(row)
      const disabled = await persistResult(row, result)
      summary[result.status]++
      if (disabled) summary.disabled++
    } catch (err) {
      // 意外错误（DB 异常等），计为 degraded 但不中断巡检
      summary.degraded++
      void err
    }
  }

  // 禁用 key 恢复探测:上游侧恢复(充值/解限)后自动回到售卖池
  summary.recovered = await recoverDisabledKeys()

  return summary
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
