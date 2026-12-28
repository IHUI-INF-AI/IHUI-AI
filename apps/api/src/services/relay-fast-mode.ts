// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * fast mode 选择侧(2026-12-20 立,对标 Magpie fast mode)。
 *
 * 规则:
 *  - 客户端显式传了 service_tier → 永远用客户端的值,不覆盖;
 *  - 否则请求头 `X-IHUI-Fast-Mode: 1|true|on|yes` 或环境变量 `RELAY_FAST_MODE=1|true|on|yes`
 *    打开 → 按 `priority` 档下发(支持该档的上游生效,不支持的由上游忽略)。
 */

const TRUTHY = new Set(['1', 'true', 'on', 'yes', 'fast', 'priority', 'ultrafast', 'ultra'])

/** 快速档位:fast=标准快速(OpenAI service_tier=priority / Claude speed=fast);ultrafast=ChatGPT 账号超快档 */
type FastModeTier = 'fast' | 'ultrafast'

export function isFastModeFlagOn(raw: unknown): boolean {
  return typeof raw === 'string' && TRUTHY.has(raw.trim().toLowerCase())
}

const EMPTY_SERVED_SERVICE_TIERS = new Set(['auto', 'default'])

/**
 * 归一上游回复里报告的 service_tier（Magpie 用量行 tier_served / route try tier_served）：
 * 空值与非具体档位 auto/default（ChatGPT 后端无论是否 Fast 都会回报这两个词）一律视为未报告。
 */
export function normalizeServedServiceTier(raw: unknown): string {
  const value = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  if (!value || value.length > 32 || EMPTY_SERVED_SERVICE_TIERS.has(value)) return ''
  return value
}

/** 解析请求头/环境变量里的快速档位;返回 null 表示未开启。 */
export function parseFastModeTier(raw: unknown): FastModeTier | null {
  if (typeof raw !== 'string') return null
  const value = raw.trim().toLowerCase()
  if (!value) return null
  if (value === 'ultrafast' || value === 'ultra' || value === 'fastest') return 'ultrafast'
  if (TRUTHY.has(value) || value === 'fast' || value === 'priority') return 'fast'
  return null
}

/** 模型名是否属于 Claude 家族(走 Anthropic 原生 speed:"fast" 与 service_tier=priority 双下发)。 */
export function isClaudeModel(model: string | undefined): boolean {
  return typeof model === 'string' && /claude/i.test(model)
}

interface FastModePlan {
  /** 命中的快速档位(未命中时缺省) */
  tier?: FastModeTier
  /** 下发给 OpenAI 兼容上游的 service_tier */
  serviceTier?: string
  /** 下发给 Anthropic 原生上游的 speed 字段 */
  anthropicSpeed?: 'fast'
}

/**
 * 快速模式总规划(2026-12-21 扩档,对标 Magpie fast mode priority/fast/ultrafast):
 *  - 客户端显式传 service_tier(或 Anthropic 原生 speed:"fast")→ 永远尊重客户端的值;
 *  - 请求头 `X-IHUI-Fast-Mode` 优先于环境变量 `RELAY_FAST_MODE`;
 *    值 `1|true|on|yes|fast|priority` → fast 档,`ultrafast|ultra|fastest` → ultrafast 档;
 *  - Claude 模型:Anthropic 原生请求加 `speed:"fast"`,OpenAI 兼容转发加 `service_tier:"priority"`;
 *  - 其他模型:fast → `service_tier:"priority"`,ultrafast → `service_tier:"ultrafast"`。
 */
export function resolveFastModePlan(input: {
  requestedServiceTier?: string | undefined
  requestedSpeed?: string | undefined
  headerValue?: unknown
  envValue?: string | undefined
  model?: string | undefined
}): FastModePlan {
  const headerTier = parseFastModeTier(input.headerValue)
  const envTier = parseFastModeTier(input.envValue)
  const tier = headerTier ?? envTier
  const bodySpeedFast = input.requestedSpeed?.trim().toLowerCase() === 'fast'
  if (!tier && !bodySpeedFast) {
    return input.requestedServiceTier !== undefined
      ? { serviceTier: input.requestedServiceTier }
      : {}
  }
  const plan: FastModePlan = {}
  if (tier) plan.tier = tier
  if (isClaudeModel(input.model)) {
    plan.anthropicSpeed = 'fast'
    plan.serviceTier = input.requestedServiceTier ?? 'priority'
    return plan
  }
  if (input.requestedServiceTier !== undefined) {
    plan.serviceTier = input.requestedServiceTier
  } else {
    plan.serviceTier = tier === 'ultrafast' ? 'ultrafast' : 'priority'
  }
  return plan
}

export function resolveEffectiveServiceTier(input: {
  requested?: string | undefined
  headerValue?: unknown
  envValue?: string | undefined
  model?: string | undefined
}): string | undefined {
  return resolveFastModePlan({
    requestedServiceTier: input.requested,
    headerValue: input.headerValue,
    envValue: input.envValue,
    model: input.model,
  }).serviceTier
}
