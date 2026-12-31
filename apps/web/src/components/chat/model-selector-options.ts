// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { LlmModelRoute } from '@ihui/api-client'
import { FALLBACK_MODELS, inferPointsMultiplierFromRules, normalizeCategory, normalizeTier } from '@ihui/shared'
import { readCachedUnavailable, type SelectorModel, type SelectorUnavailable } from '@/lib/models-api'
import { publicModelLabel } from '@ihui/shared/model-vendor'
import { inferVendor } from '@/components/ai/vendor-infer'
import { normalizeContextLength } from '@/lib/model-context-capacity'
import { providerToTemplateCode, BACKEND_BUILTIN_FREE_CODES } from '@/lib/llm-templates'
import { formatModelDisplayLabel, idProbeKeys, type ModelOption } from '@/components/chat/model-tier-utils'
import { lookupKnownMeta, isBlockingReason } from './model-selector-parts'

/** 初始/降级种子选项(FALLBACK 当前代主力,未登录/加载中展示)
 *
 * 2026-11-21 改(用户报「模型列表里还有历史旧代模型」):不再把 `DEMO_TIER_MODELS`
 * 并进种子。那批 `tier-demo/*` 是 2026-08 为了演示 5 档积分倍率造出来的**假模型**
 * (Llama 3 8B / Gemini 2.0 Flash Lite / Step 2.1 / GLM-4 Plus …),前端却按
 * category=chat、tier=latest 摆进选择器 —— 接口慢一拍或 401 时,用户看到的就是
 * 一屏旧代名,而且真点了会被后端拒绝。演示档位常量保留给演示场景用,不进生产列表。 */
function createSeedOptions(): ModelOption[] {
  const seed = [...FALLBACK_MODELS]
  return seed.map((m): ModelOption => {
    // FallbackModel.pointsMultiplier 是 5 档 tier(2026-11-23),展示值必须与扣分同数;
    // 付费兜底档不再写 0,否则接口不可用时会一屏「免费」。
    const tier = m.pointsMultiplier ?? inferPointsMultiplierFromRules(m.value)
    return {
      value: m.value,
      label: publicModelLabel(m.label),
      vendor: m.vendor,
      descriptionKey: m.descriptionKey,
      pointsMultiplier: tier,
      isOfficial: m.isOfficial,
      subsidy: m.subsidy,
      locked: m.locked ?? tier > 30,
      // 种子数据是人工挑选的当前可用主力,按"最新对话模型"处理
      category: 'chat',
      tier: 'latest',
      // 2026-11-11 立:硬编码种子从未做过连通性探测,一律按未验证展示
      verified: false,
    }
  })
}
/**
 * 用"已判死清单"把一批选项标死(2026-11-18 立)。
 *
 * 两个入口共用:① 池模型合并时(它不在目录里,只能按 id 命中);
 * ② 接口失败退回 `FALLBACK_MODELS` 硬编码兜底时 —— 兜底里写着 `@cf/zai-org/glm-4.7-flash`
 * ("CF 免费"),额度早已耗尽,不标死就会在断网/401 时又变回可点。
 * 只标"禁用档"(quota/auth/model_missing);裸 down 与 rate_limit 不动,避免误杀。
 */
function applyUnavailable(
  options: ModelOption[],
  unavailable: SelectorUnavailable[],
): ModelOption[] {
  if (unavailable.length === 0) return options
  const reasonByKey = new Map<string, string>()
  for (const row of unavailable) {
    for (const key of idProbeKeys(row.id)) {
      if (!reasonByKey.has(key)) reasonByKey.set(key, row.reason)
    }
  }
  return options.map((opt) => {
    const reason = idProbeKeys(opt.value)
      .map((key) => reasonByKey.get(key))
      .find((hit): hit is string => Boolean(hit))
    if (!reason || !isBlockingReason(reason)) return opt
    return { ...opt, healthReason: reason, healthError: '该模型已被判为不可用' }
  })
}

/** 兜底清单:硬编码种子 + 最近一次成功的判死结论(接口不可用时也不许放坏模型出来)。 */
export function seedOptions(): ModelOption[] {
  return applyUnavailable(createSeedOptions(), readCachedUnavailable())
}

/** 选中值是否还在目录里:真实句柄、聚合裸名、行内任一通道都算 —— 跨端口发送用的是裸名。 */
export function optionListContainsValue(options: ModelOption[], value: string): boolean {
  return options.some(
    (opt) =>
      opt.value === value ||
      opt.bareModel === value ||
      opt.routes?.some((route) => route.id === value || route.bareModel === value),
  )
}

/** 当前选中项消失时的兜底:「我的号池」档必须留在个人号池,不能悄悄跳回平台 auto。 */
export function replacementForScope(
  options: ModelOption[],
  scope: 'personal' | 'ops',
): ModelOption | undefined {
  if (scope !== 'personal') return undefined
  return options.find((opt) => opt.channel === 'pool' && opt.poolScope === 'personal')
}

/** /llm/models 响应 → 选择器选项(2026-11-07 从 effect 抽出:刷新按钮复用同一套映射)
 *  2026-12-03:聚合行的 `routes` 展开成多条带 poolScope 的路线;选择器再按 modelKey 聚回一行。 */
export function buildOptionsFromApi(models: SelectorModel[]): ModelOption[] {
  const merged = new Map<string, ModelOption>()
  for (const m of models) {
    // 1. 已知模型查表(规范化精确匹配):只取徽章,不取价格
    const known = lookupKnownMeta(m.id)
    // 2. 后端 DB 值即展示值;字段缺失才按共享规则源兜底
    const tier =
      typeof m.points_multiplier === 'number'
        ? m.points_multiplier
        : inferPointsMultiplierFromRules(m.id)
    const routes: LlmModelRoute[] =
      m.routes && m.routes.length > 0
        ? m.routes
        : [
            {
              id: m.id,
              channel: m.channel ?? 'platform',
              provider: m.provider ?? '',
              pool_scope: m.pool_scope,
              bare_model: m.bare_model,
              account_count: m.account_count,
              health_status: m.health_status,
              health_reason: m.health_reason,
              health_error: m.health_error,
              points_multiplier: m.points_multiplier,
              base_points_multiplier: m.base_points_multiplier,
              promotion: m.promotion,
              inputPricePerMillion: m.inputPricePerMillion,
              outputPricePerMillion: m.outputPricePerMillion,
              billing_mode: m.billing_mode,
              per_unit_price: m.per_unit_price,
              base_per_unit_price: m.base_per_unit_price,
              video_unit: m.video_unit,
            },
          ]
    const category = normalizeCategory(m.category)
    for (const route of routes) {
      const channel = route.channel ?? m.channel ?? 'platform'
      const poolScope = route.pool_scope
      // 2026-12-15 李总定档:代号/档位/平台前缀按「通道 · 中文名」显示,
      // 所以展示名必须按 route 算(同一裸模型挂在不同通道,名字可能不同)。
      const label = formatModelDisplayLabel(
        m.name,
        route.id,
        route.provider || m.provider || undefined,
      )
      // 号池同步偶尔把上游的占位行(0/3/5/9)当成模型名带进来;纯数字不是可读模型名,
      // 不进入选择器,避免用户看到一排没有品牌也没有语义的“空壳”。
      if (/^\d{1,3}$/.test(label.trim())) continue
      // 2026-12-15 李总定档「测试失败的通道默认隐藏」:探活已判死(down)或尚未
      // 验证通过(pending)的通道路由不进入选择器,列表只留已实测健康的模型。
      // 2026-12-21 修订:语音识别/OCR 目前各只有一条目录入口,探活失败只代表该上游不可达,
      // 不能把整个用途分类从选择器里抹掉;这两类保留展示,由发送侧给出当前音频/图片入口说明。
      const routeHealth = route.health_status ?? m.health_status
      if (
        (routeHealth === 'down' || routeHealth === 'pending') &&
        category !== 'asr' &&
        category !== 'ocr'
      )
        continue
      const routeTier = typeof route.points_multiplier === 'number' ? route.points_multiplier : tier
      const baseTier = route.base_points_multiplier ?? m.base_points_multiplier
      const promotion = route.promotion ?? m.promotion
      // 2026-12-03:provider 进键 —— 同一裸模型名会同时挂在多个反代端口,
      // 只按 id 去重会把其余端口吃掉,后台跨端口切换就无从选起。
      const dedupeKey = `${channel}|${poolScope ?? ''}|${route.provider || m.provider || ''}|${route.id}`
      merged.set(dedupeKey, {
        value: route.id,
        // 2026-12-03 修:限流档的隐藏判据读 opt.id;不落 id 会让
        // isSelectableChatModel(category,tier,opt.id) 的禁用判据整段跳过,
        // 高频限流档就会漏进默认列表。
        id: route.id,
        channel,
        poolScope,
        modelKey: m.model_key ?? `${m.channel ?? 'platform'}|${m.id.toLowerCase()}`,
        bareModel: route.bare_model ?? m.bare_model,
        provider: route.provider || m.provider,
        publicBrand: m.public_brand === true,
        accountCount: route.account_count ?? m.account_count,
        label,
        vendor: route.provider || m.provider || inferVendor(m.id),
        // 已知元数据只补充徽章 / 锁定,积分倍数一律由后端下发值覆盖
        ...known,
        pointsMultiplier: routeTier,
        ...(promotion
          ? {
              promotion,
              ...(baseTier !== undefined && baseTier !== routeTier
                ? { basePointsMultiplier: baseTier }
                : {}),
            }
          : {}),
        ...((route.billing_mode ?? m.billing_mode)
          ? { billingMode: route.billing_mode ?? m.billing_mode }
          : {}),
        ...((route.per_unit_price ?? m.per_unit_price) !== undefined
          ? { perUnitPrice: route.per_unit_price ?? m.per_unit_price }
          : {}),
        ...((route.base_per_unit_price ?? m.base_per_unit_price) !== undefined && promotion
          ? { basePerUnitPrice: route.base_per_unit_price ?? m.base_per_unit_price }
          : {}),
        ...((route.video_unit ?? m.video_unit) !== undefined
          ? { videoUnit: route.video_unit ?? m.video_unit }
          : {}),
        locked: known.locked ?? routeTier > 30,
        // 2026-08-29 立:后端 model_catalog 产出的分类字段,驱动"默认展示 vs 历史模型折叠"
        category,
        tier: normalizeTier(m.model_tier),
        family: m.family,
        // 2026-11-21 立:后端代次判定原因透传(驱动 splitByTier 摘掉"上一代"条目)
        classifyReason: m.classify_reason,
        // 2026-09-19 D23 立:语义能力四布尔(后端 derive_capabilities 产出),
        // 驱动历史模型区"按能力过滤"与行内能力徽章;缺失时按未知处理不误藏
        capabilities: m.capabilities,
        // 2026-11-11 立:只有 health_status==='healthy' 才是真 ping 通过;
        // 2026-12-03:按通道取健康结论 —— 平台腿额度耗尽不能把同行的号池腿一起标死。
        verified: (route.health_status ?? m.health_status) === 'healthy',
        // 2026-11-22 根治:后端 health_error 是探活期的上游原文(如 "ConnectError: All
        // connection attempts failed"),只有"真被判死"的行才该把它挂出来;健康/可用行
        // 带着这份陈旧错误串会让行 tooltip/无障碍名读成故障,与可用状态自相矛盾。
        healthError:
          (route.health_reason ?? m.health_reason) &&
          isBlockingReason((route.health_reason ?? m.health_reason)!)
            ? (route.health_error ?? m.health_error)
            : undefined,
        // 2026-11-18 立:失败原因分档原样透传(quota/auth/model_missing/rate_limit),
        // 驱动行内"额度已尽/密钥失效/已下线"徽章与禁用态。
        healthReason: route.health_reason ?? m.health_reason,
        // 2026-11-11 立:实测能力原样透传,缺失即 undefined(=三段未知)
        capsVerified: m.caps_verified,
        contextLength: normalizeContextLength(m.context_length),
        // 2026-12-02 统一目录:号池行的真实单价/核对时刻随行透传(平台行缺省不显示)
        ...(route.inputPricePerMillion !== undefined && route.outputPricePerMillion !== undefined
          ? {
              inputPricePerMillion: route.inputPricePerMillion,
              outputPricePerMillion: route.outputPricePerMillion,
            }
          : {}),
        ...(m.verifiedAt !== undefined ? { verifiedAt: m.verifiedAt } : {}),
      })
    }
  }
  // 2026-12-15 李总定档「同名的重复行要清掉」:不同上游同步过来的同一个模型
  // (如 swiftapi 的 `deepseek-v4-flash-0731` 与 opencode 的 `deepseek-v4-flash`)
  // 剥掉日期戳后都是同一个展示名,用户看到两行一模一样的名字就是"重复"。
  // 同展示名只留一条,优先保留已探活通过的,其次保留幂等值更低的那条。
  const byLabel = new Map<string, ModelOption>()
  for (const opt of merged.values()) {
    const key = opt.label.trim().toLowerCase()
    const prev = byLabel.get(key)
    if (!prev) {
      byLabel.set(key, opt)
      continue
    }
    const better =
      (opt.verified && !prev.verified) ||
      (opt.verified === prev.verified &&
        (opt.pointsMultiplier ?? 99) < (prev.pointsMultiplier ?? 99))
    if (better) byLabel.set(key, opt)
  }
  return Array.from(byLabel.values())
}

/**
 * vendor 是否视为"已配置/有配额"(降级列表过滤 + ⚠/✅ 徽章判定用)
 *  - 后端内置免费 provider(无需配置 key)直接豁免
 *  - 其余:vendor 映射到平台模板且模板在已配置集合内 */
export function isConfiguredVendor(vendor: string | undefined, codes: Set<string>): boolean {
  if (!vendor) return false
  if (BACKEND_BUILTIN_FREE_CODES.includes(vendor)) return true
  const code = providerToTemplateCode(vendor)
  return code !== null && codes.has(code)
}