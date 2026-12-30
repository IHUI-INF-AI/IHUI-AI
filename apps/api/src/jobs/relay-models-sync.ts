// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 号池中继平台上游模型通用自动上架 job(ai_model_config_models 表)。
 *
 * 立因:trae-models-sync 只覆盖 trae 单平台。实测全号池 14 个反代型平台里只有 3 个
 * (trae/qoder/minimax)用户能选到模型,其余「有号却选不到模型」—— 它们有可调度账号、
 * 适配器也支持清单接口,但 ai_model_config(_models) 没登记模型行。
 * 本 job 把 trae 的「上游清单→逐条 upsert→跨上游去重→自动下架」链路泛化到**所有**中继平台,
 * 已取代单平台 trae-models-sync(后者不再上车)。
 *
 * 与 model-discovery-cron(relay-pool-model-discovery-sync)的分工:
 *   discovery 写 ai_relay_discovery(status='discovered',等人工审批定价),刻意不写正式表;
 *   本 job 直写正式表 ai_model_config_models(新行 enabled=false/public=false,补价后显式上架),
 *   补齐最后一公里。
 *
 * 覆盖面:号池「有可调度号」且「适配器实现任一清单接口(listModels / listModelsDetailed)」的中继平台。
 *   - 适配器两种清单接口都没有(如 doubao/minimax/codex)⇒ 跳过(无法自动拉清单),如实记 skipped;
 *   - 取不到上游清单(ok=false)⇒ 整块跳过,绝不据此判下架(「取不到 ≠ 没模型」)。
 *
 * 转发安全性(关键):relay-account-forwarder 对号池中继平台恒走 adapter
 *   (executeChat / buildChatRequest,见 forwarder 路径 A/B),**不消费** ai_model_config.base_url。
 *   故为缺行平台自动建父表行时,base_url 仅是满足 NOT NULL 的登记字段(填各平台对话端点常量),
 *   不影响真实转发 —— 登记后既能显示也能真正对话。
 *
 * 调度:每 15 分钟(准实时上架,上游上新/下架最多等 15 分钟即落地 —— 机主 2026-11-24 定档
 *   「各平台一有更新就第一时间抓取」);运维止血可用 RELAY_MODEL_SYNC_CRON 覆盖周期表达式;
 *   由 index.ts 注册;ENABLE_RELAY_MODEL_SYNC=false 禁用;
 *   RELAY_MODEL_SYNC_PROVIDERS 覆盖平台列表(逗号分隔)。
 */

import { stopScheduledTask } from './scheduled-task-control.js'
import { errorMessage } from '@ihui/shared/utils/error-messages'
import cron, { type ScheduledTask } from 'node-cron'

import { db, dbRead } from '../db/index.js'
import { aiModelConfig, aiModelConfigModels } from '@ihui/database'
import { logger } from '../utils/logger.js'
import { isRelayProviderCode, type RelayProviderCode } from '../services/relay-account-format.js'
import { fetchUpstreamModelsDetailedForProvider } from '../services/relay-account-pool-service.js'
import type { UpstreamModelDetail } from '../services/relay-account-pool-service.js'
import { inferPointsMultiplier } from '../services/points-multiplier.js'
import { auditOfficialPriceMatches } from '../services/pricing/official-price-match-audit.js'

// 逐条写入的结局:新增 / 已存在(含元数据未变) / 已存在且本轮更新了元数据
type RelayModelWriteOutcome = 'inserted' | 'exists' | 'updated'

type RelayModelWriter = (
  configId: number,
  modelId: string,
  detail?: UpstreamModelDetail,
) => Promise<RelayModelWriteOutcome>

/** 单平台同步结果 */
interface RelayModelSyncResult {
  providerCode: string
  configId: number | null
  upstreamModelCount: number
  inserted: number
  /** 已有行但上游元数据(倍率/上下文/能力/展示名占位)发生真实变化并更新的条数 */
  updated: number
  exists: number
  deduped: number
  /** 上游清单里消失、本轮自动软下架的模型数 */
  delisted: number
  failed: number
  errors: string[]
  fetchOk: boolean
  /** 缺父表行 → 本次自动新建(幂等) */
  configRowCreated: boolean
}

/** 多平台遍历结果 */
interface RelayModelSyncLoopResult {
  providersScanned: number
  providersOk: number
  providersSkipped: number
  /** 无 listModels 能力而跳过的平台(无法自动拉清单) */
  providersNoListModels: number
  inserted: number
  updated: number
  exists: number
  deduped: number
  delisted: number
  failed: number
  perProvider: Array<{
    providerCode: string
    ok: boolean
    upstreamCount: number
    inserted: number
    updated: number
    deduped: number
    delisted: number
  }>
}

// ─────────────────────────────────────────────────────────────────────────────
// 各中继平台「对话端点基址」登记(仅满足 ai_model_config.base_url NOT NULL;
// 转发恒走适配器,此值不参与真实请求路由,故用对话端点常量作语义占位)。
// 来源:各 *-adapter.ts 顶部端点常量。缺省回退占位(不影响转发)。
// 导出供 admin「手动从零登记模型」端点复用 —— 父行建法单一真相源,禁止第二份映射。
// ─────────────────────────────────────────────────────────────────────────────
const PROVIDER_CONFIG_BASE_URL: Partial<Record<RelayProviderCode, string>> = {
  trae: 'https://trae-api-cn.mchost.guru',
  qoder: 'https://openapi.qoder.com.cn',
  workbuddy: 'https://copilot.tencent.com',
  zcode: 'https://zcode.z.ai',
  raccoon: 'https://xiaohuanxiong.com',
  cursor: 'https://api2.cursor.sh',
  opencode: 'https://opencode.ai/zen/v1',
  loomy: 'https://loomyad.xunfei.cn/api/v1',
  doubao: 'https://ark.cn-beijing.volces.com/api/v3',
  minimax: 'https://api.minimax.chat/v1',
  codearts: 'https://codearts.huawei.com',
  qwenwork: 'https://gateway.qwenwork.cn',
}

/** 缺父表行时自动建的显示名(平台可读名,便于 admin 识别)。导出供 admin 手动登记端点复用。 */
const PROVIDER_CONFIG_NAME: Partial<Record<RelayProviderCode, string>> = {
  trae: 'Trae 账号池',
  qoder: 'Qoder 账号池(反代)',
  workbuddy: 'WorkBuddy 账号池(反代)',
  zcode: 'Zcode 账号池(反代)',
  raccoon: '小浣熊 Raccoon 账号池(反代)',
  cursor: 'Cursor 账号池(反代)',
  opencode: 'OpenCode Zen 账号池(反代)',
  loomy: 'Loomy 账号池(反代)',
  doubao: '字节豆包(免费体验)',
  minimax: 'MiniMax(免费额度)',
  codearts: 'CodeArts 账号池(反代)',
  qwenwork: '千问办公账号池(反代)',
}

/** 平台是否有可拉取的模型清单接口(2026-11-24 修):listModels 与 listModelsDetailed 任一存在即有能力。
 *  qoder 只实现 listModelsDetailed(SDK available_models_update 帧 / CLI 回落),旧门只认 listModels
 *  会把 qoder 整家跳过 —— 与服务层 fetchUpstreamModelIds(两种接口都试)判据分裂,导致 qoder
 *  新模型/下架/复活全不生效。此处统一单一真相源,供 loop 能力门与单测复用。 */
export function hasModelCatalogCapability(
  adapter: { listModels?: unknown; listModelsDetailed?: unknown } | undefined | null,
): boolean {
  return Boolean(adapter?.listModels || adapter?.listModelsDetailed)
}

/** 仅走「模型发现表」自动巡检、暂不自动写正式模型表的平台:
 *  千问办公 chat-modes 只返回 price_factor 相对倍率(0.1~2.4),不是可折算的绝对成本/售价;
 *  正式模型表 INSERT 有全收费定价闸门(input/output 双正价才准入库),未核验价格前若走本 job
 *  每 15 分钟都会整批被触发器拒绝。因此清单能力照常提供,由 model-discovery-cron 写入
 *  ai_relay_discovery 待人工审批定价,定完价再由管理面落正式表。 */
const DISCOVERY_ONLY_PROVIDERS: ReadonlySet<RelayProviderCode> = new Set<RelayProviderCode>([
  'qwenwork',
])

function upstreamMultiplier(detail?: UpstreamModelDetail): string | null {
  const v = detail?.pointsMultiplier
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 999.99) return null
  return v.toFixed(2)
}

/** 人工核定并写入 seed 的倍率带 pointsMultiplierLocked 标记，定时同步不得再被上游 credits 覆盖。 */
export function isPointsMultiplierLocked(metadata: unknown): boolean {
  if (!metadata) return false
  if (typeof metadata === 'string') {
    try {
      return isPointsMultiplierLocked(JSON.parse(metadata) as unknown)
    } catch {
      return false
    }
  }
  return (
    typeof metadata === 'object' &&
    (metadata as Record<string, unknown>).pointsMultiplierLocked === true
  )
}

/** WorkBuddy 上游积分消耗（credits/千 token）× 0.25 分/积分 × 3 倍成本。
 *  与迁移 20261225120000_provider_true_cost_pricing.sql 的定价规则保持同一口径；
 *  credits<=0（限时免费/无价 SKU）不自动定价，仍由人工决策是否上架。 */
export function workbuddyCreditsPricing(creditsPer1k: number): {
  costInputPricePer1k: string
  costOutputPricePer1k: string
  inputPricePer1k: string
  outputPricePer1k: string
  pointsMultiplier: string
  metadata: Record<string, unknown>
} | null {
  if (!Number.isFinite(creditsPer1k) || creditsPer1k <= 0) return null
  const cost = Math.round(creditsPer1k * 0.25 * 1e6) / 1e6
  const price = Math.round(cost * 3 * 1e6) / 1e6
  if (!(cost > 0) || !(price > 0)) return null
  return {
    costInputPricePer1k: cost.toFixed(6),
    costOutputPricePer1k: cost.toFixed(6),
    inputPricePer1k: price.toFixed(6),
    outputPricePer1k: price.toFixed(6),
    pointsMultiplier: Math.max(0.01, Math.round(price * 100) / 100).toFixed(2),
    metadata: {
      pricingRule: 'workbuddy-credits-x3-v1',
      pricingBasis: '真实积分采购价 0.25 分/积分 × 3 倍成本',
      creditCostCents: 0.25,
      upstreamCreditRate: creditsPer1k,
      upstreamCreditUnit: 'credits/千 token（总量）',
    },
  }
}

/** 单模型 upsert:按 (config_id, model_id) 唯一约束。
 *  2026-11-26 全收费闸门:
 *  - 新行按 enabled=false / is_relay_public=false 写入;无正价会被数据库准入触发器
 *    拒绝(连登记行都不落库)。WorkBuddy 新模型若带可核实的正积分价，按统一真实成本
 *    规则写入成本/售价，保证自动同步能落登记行；其余拿不到可核实价的模型仍不自动
 *    定价、不开售，并且写入被触发器拒绝时必须显式报错，不得伪装成「已存在」。
 *  - 已存在行绝不动 enabled / isRelayPublic / 定价 / relay 展示名,仅当上游这次
 *    真的返回了元数据字段且与库内现值不同,才更新这些事实字段(2026-12-20 立:
 *    此前 onConflictDoNothing 导致倍率/上下文/能力永远停在首轮猜测值)。
 *    上游没给的字段一律不碰,避免把管理员手置或旧值清成空。 */
async function upsertRelayModel(
  configId: number,
  modelId: string,
  detail?: UpstreamModelDetail,
  providerCode?: RelayProviderCode,
): Promise<RelayModelWriteOutcome> {
  // 非聊天模型(embedding/rerank/图像/视频/音频/翻译/审核)与 free 变体
  // 不进 LLM 售卖面。这里在写入前拦截,避免上游清单每 15 分钟又把它们插回来。
  if (shouldDisableOnMissingCost(classifyModelKind(modelId))) {
    return 'exists'
  }
  const realMultiplier = upstreamMultiplier(detail)
  // 上游 pointsMultiplier 语义是「积分数/千 token」的采购消耗率，不是我方售价倍率；
  // 新行记录 metadata.upstreamCreditRate，WorkBuddy 另按统一真实成本规则落成本/售价。
  const upstreamCreditRate = realMultiplier !== null ? Number(realMultiplier) : null
  // WorkBuddy 的限时免费 SKU（credits=0）不自动定价/不落库，由人工决定是否单独上架。
  if (providerCode === 'workbuddy' && upstreamCreditRate === 0) return 'exists'
  const wbPricing =
    providerCode === 'workbuddy' && upstreamCreditRate !== null
      ? workbuddyCreditsPricing(upstreamCreditRate)
      : null
  const displayName = (detail?.name ?? '').trim().slice(0, 256) || modelId
  const rows = await db
    .insert(aiModelConfigModels)
    .values(({
      configId,
      modelId,
      displayName,
      enabled: false,
      isRelayPublic: false,
      pointsMultiplier: wbPricing?.pointsMultiplier ?? inferPointsMultiplier(modelId).toFixed(2),
      ...(wbPricing
        ? {
            costInputPricePer1k: wbPricing.costInputPricePer1k,
            costOutputPricePer1k: wbPricing.costOutputPricePer1k,
            inputPricePer1k: wbPricing.inputPricePer1k,
            outputPricePer1k: wbPricing.outputPricePer1k,
          }
        : {}),
      ...(wbPricing
        ? { metadata: wbPricing.metadata }
        : upstreamCreditRate !== null
          ? { metadata: { upstreamCreditRate } }
          : {}),
      ...(typeof detail?.contextLength === 'number' && detail.contextLength > 0
        ? { contextLength: detail.contextLength }
        : {}),
      ...(typeof detail?.maxOutputTokens === 'number' && detail.maxOutputTokens > 0
        ? { maxOutputTokens: detail.maxOutputTokens }
        : {}),
      ...(typeof detail?.supportsToolCall === 'boolean'
        ? { supportsToolCall: detail.supportsToolCall }
        : {}),
      ...(typeof detail?.supportsVision === 'boolean'
        ? { supportsVision: detail.supportsVision }
        : {}),
    }) as never)
    // 2026-12-20:表上除 (config_id, model_id) 外还有 (config_id, lower(model_id)) 唯一索引。
    // 旧写法只指定精确列冲突目标,遇到库里已有不同大小写同名的行(如库内 GLM-5.3-Flash、
    // 上游 glm-5.3-flash)时撞 lower 索引直接抛错,同步每次都把这几个模型计成 failed。
    // 改为不指定目标的 ON CONFLICT DO NOTHING,覆盖表上所有唯一约束,再由下方按 lower 查到旧行。
    .onConflictDoNothing()
    .returning({ id: aiModelConfigModels.id })
  if (rows.length > 0) return 'inserted'

  const [existing] = await db
    .select({
      id: aiModelConfigModels.id,
      displayName: aiModelConfigModels.displayName,
      pointsMultiplier: aiModelConfigModels.pointsMultiplier,
      metadata: aiModelConfigModels.metadata,
      contextLength: aiModelConfigModels.contextLength,
      maxOutputTokens: aiModelConfigModels.maxOutputTokens,
      supportsToolCall: aiModelConfigModels.supportsToolCall,
      supportsVision: aiModelConfigModels.supportsVision,
    })
    .from(aiModelConfigModels)
    .where(
      and(
        eq(aiModelConfigModels.configId, configId),
        sql`lower(${aiModelConfigModels.modelId}) = ${modelId.toLowerCase()}`,
      ),
    )
    .limit(1)
  if (!existing) {
    // onConflictDoNothing 只会在「唯一键冲突」时返回 0 行；查不到旧行说明 INSERT 被
    // 准入触发器拒绝（未定价/零价）。旧实现返回 'exists' 会把拒绝伪装成成功，
    // 新模型在同步统计里彻底消失（如 WorkBuddy hy4.1-flash-paid 曾漏同步）。
    throw new Error(
      `模型 ${modelId} 未落库：被定价准入触发器拒绝或写入异常（请检查上游定价是否可核实）`,
    )
  }
  if (!detail) return 'exists'

  const changed: Partial<typeof aiModelConfigModels.$inferInsert> = {}
  // displayName 是上游展示名元数据(不是管理员自设的 relayDisplayName),上游给出真实名
  // 且与库内不同就自动更新 —— 否则早期写错的展示名(如把用途说明当名字)永远无法自愈。
  const curName = (existing.displayName ?? '').trim()
  const upstreamName = (detail.name ?? '').trim()
  if (upstreamName && upstreamName !== modelId && upstreamName !== curName) {
    changed.displayName = upstreamName.slice(0, 256)
  }
  if (upstreamCreditRate !== null) {
    let metadataObject: Record<string, unknown> = {}
    if (existing.metadata && typeof existing.metadata === 'object') {
      metadataObject = { ...(existing.metadata as Record<string, unknown>) }
    } else if (typeof existing.metadata === 'string') {
      try {
        const parsed = JSON.parse(existing.metadata) as unknown
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          metadataObject = parsed as Record<string, unknown>
        }
      } catch {
        metadataObject = {}
      }
    }
    if (Number(metadataObject.upstreamCreditRate) !== upstreamCreditRate) {
      changed.metadata = { ...metadataObject, upstreamCreditRate }
    }
  }
  if (
    typeof detail.contextLength === 'number' &&
    detail.contextLength > 0 &&
    existing.contextLength !== detail.contextLength
  ) {
    changed.contextLength = detail.contextLength
  }
  if (
    typeof detail.maxOutputTokens === 'number' &&
    detail.maxOutputTokens > 0 &&
    existing.maxOutputTokens !== detail.maxOutputTokens
  ) {
    changed.maxOutputTokens = detail.maxOutputTokens
  }
  if (
    typeof detail.supportsToolCall === 'boolean' &&
    existing.supportsToolCall !== detail.supportsToolCall
  ) {
    changed.supportsToolCall = detail.supportsToolCall
  }
  if (
    typeof detail.supportsVision === 'boolean' &&
    existing.supportsVision !== detail.supportsVision
  ) {
    changed.supportsVision = detail.supportsVision
  }
  if (Object.keys(changed).length === 0) return 'exists'
  await db
    .update(aiModelConfigModels)
    .set({ ...changed, updatedAt: new Date() })
    .where(eq(aiModelConfigModels.id, existing.id))
  return 'updated'
}

/** 跨上游去重:同 model_id 重复行保留最早(最小 id)一条 enabled=true,其余置 false。
 *  只动 enabled=true 的行;已下架的不碰。 */
async function dedupModelsInDb(configId: number): Promise<number> {
  const rows = await db
    .select({
      id: aiModelConfigModels.id,
      modelId: aiModelConfigModels.modelId,
      enabled: aiModelConfigModels.enabled,
    })
    .from(aiModelConfigModels)
    .where(eq(aiModelConfigModels.configId, configId))
    .orderBy(aiModelConfigModels.id)

  const firstEnabledByModelId = new Map<string, number>()
  const toDeactivate: number[] = []
  for (const row of rows) {
    if (!row.enabled) continue
    if (firstEnabledByModelId.has(row.modelId)) toDeactivate.push(row.id)
    else firstEnabledByModelId.set(row.modelId, row.id)
  }
  for (const id of toDeactivate) {
    // 只对「同 model_id 的第二份及以后 enabled 行」发 UPDATE(先按 id 序比出来的真变化),
    // 不是无条件覆盖:rows 已读现值,toDeactivate 只收真需要下架的那几枚。
    await db
      .update(aiModelConfigModels)
      .set({
        enabled: false,
        updatedAt: new Date(),
      })
      .where(eq(aiModelConfigModels.id, id))
  }
  return toDeactivate.length
}

// eq 延迟到此处(保持顶部 import 简洁,与本文件其他 drizzle 用法一致)
import { eq, isNotNull, and, sql } from 'drizzle-orm'
import { classifyModelKind, shouldDisableOnMissingCost } from '../services/model-kind-classifier.js'

/** 自动下架安全阀(2026-11-24 立):单轮"启用中模型"下架比例超过此值、且绝对条数超过下限,
 *  判定上游清单异常/部分返回,本轮不下架只告警 —— 防止上游一次抖动把整家平台清空。
 *  与 Python model_sync 的 _AUTO_DISABLE_MAX_REMOVAL_RATIO / _AUTO_DISABLE_ABS_FLOOR 同参。 */
export const AUTO_DELIST_MAX_RATIO = 0.5
export const AUTO_DELIST_ABS_FLOOR = 2

/** 纯判据:本轮哪些启用中模型应下架。
 *  - stale = 本平台库内 enabled=true 但上游本轮清单不再返回的 model_id;
 *  - 安全阀:stale 条数 > ABS_FLOOR 且 stale/total > MAX_RATIO ⇒ 判异常,返回空(不下架);
 *    小目录(<= ABS_FLOOR 条)比例天然失真,不看比例照常下架。
 *  导出供单测钉死阈值行为;DB 层 zero-hit 的 update 不产生副作用。 */
export function resolveStaleModelIds(
  enabledDbIds: string[],
  upstreamIds: string[],
  maxRatio = AUTO_DELIST_MAX_RATIO,
  absFloor = AUTO_DELIST_ABS_FLOOR,
  keepPrefixed = false,
): { stale: string[]; total: number; suppressedBySafety: boolean } {
  // 2026-12-20:库内唯一约束是 (config_id, lower(model_id)),上游大小写与库内既有行
  // 可能不同(如库内 GLM-5.3-Flash、上游 glm-5.3-flash);差集必须按 lower 比较,
  // 否则大小写差异会把仍在线的启用行误判 stale 并自动下架。
  const upstream = new Set(upstreamIds.map((id) => id.toLowerCase()))
  const total = enabledDbIds.length
  // keepPrefixed(qoder):带 'qoder/' 前缀的老别名行与上游裸 id 不同命名空间,
  // 不能被差集判 stale —— 它们 public=true 正在用,误删会直接打断线上路由。
  const stale = enabledDbIds.filter(
    (id) => !upstream.has(id.toLowerCase()) && !(keepPrefixed && id.includes('/')),
  )
  const suppressedBySafety = stale.length > absFloor && total > 0 && stale.length / total > maxRatio
  return { stale: suppressedBySafety ? [] : stale, total, suppressedBySafety }
}

/** 自动下架:上游本轮清单里消失的启用中模型置 enabled=false(软下架,可逆)。
 *  只碰本 configId 下 enabled=true 的行;admin 手置的 is_relay_public / 定价一律不动。
 *  上游重新上架时由 upsertRelayModel 的 onConflict 分支原地复活(见该函数)。 */
async function delistStaleModels(
  configId: number,
  upstreamIds: string[],
  providerCode: string,
): Promise<{ delisted: number; suppressedBySafety: boolean; total: number }> {
  const rows = await db
    .select({ modelId: aiModelConfigModels.modelId, enabled: aiModelConfigModels.enabled })
    .from(aiModelConfigModels)
    .where(eq(aiModelConfigModels.configId, configId))
  const enabledDbIds = rows.filter((r) => r.enabled).map((r) => r.modelId)
  const { stale, total, suppressedBySafety } = resolveStaleModelIds(
    enabledDbIds,
    upstreamIds,
    AUTO_DELIST_MAX_RATIO,
    AUTO_DELIST_ABS_FLOOR,
    providerCode === 'qoder',
  )
  if (suppressedBySafety) {
    logger.warn(
      `[relay-models-sync] ${configId} 本轮下架 ${stale.length}/${total} 触发安全阀(>50% 且 >2 条),判上游清单异常,跳过下架`,
    )
  }
  if (stale.length === 0) return { delisted: 0, suppressedBySafety, total }
  for (const modelId of stale) {
    const changed = { enabled: false }
    await db
      .update(aiModelConfigModels)
      .set({ ...changed, updatedAt: new Date() })
      .where(
        and(
          eq(aiModelConfigModels.configId, configId),
          eq(aiModelConfigModels.modelId, modelId),
          eq(aiModelConfigModels.enabled, true),
        ),
      )
  }
  return { delisted: stale.length, suppressedBySafety, total }
}

/** 串行写入:逐条 await,单条失败只计 failed 并继续(不整批中断)。 */
async function persistModels(
  configId: number,
  models: UpstreamModelDetail[],
  write: RelayModelWriter,
  providerCode: string,
): Promise<{
  inserted: number
  updated: number
  exists: number
  failed: number
  errors: string[]
}> {
  const stats = { inserted: 0, updated: 0, exists: 0, failed: 0, errors: [] as string[] }
  const insertedModelIds: string[] = []
  for (const model of models) {
    const modelId = model.id
    try {
      const outcome = await write(configId, modelId, model)
      if (outcome === 'inserted') {
        stats.inserted++
        insertedModelIds.push(modelId)
      } else if (outcome === 'updated') stats.updated++
      else if (outcome === 'exists') stats.exists++
    } catch (err) {
      stats.failed++
      const reason = errorMessage(err)
      stats.errors.push(`${modelId.slice(0, 60)}: ${reason.slice(0, 160)}`)
      logger.warn(`[relay-models-sync] write failed: ${modelId}: ${reason}`)
    }
  }
  if (insertedModelIds.length > 0) {
    const audit = auditOfficialPriceMatches(
      insertedModelIds.map((modelId) => ({ modelId, providerCode })),
    )
    if (audit.pendingCount > 0) {
      const preview = audit.pending
        .slice(0, 8)
        .map((item) => item.modelId)
        .join(', ')
      logger.warn(
        `[relay-models-sync] ${providerCode} 新上架 ${insertedModelIds.length} 个，官方价待核实 ${audit.pendingCount} 个：${preview}${audit.pendingCount > 8 ? '…' : ''}`,
      )
    }
  }
  return stats
}

/** 取该平台 ai_model_config 行;缺则自动建(幂等,按 provider_code 查重)。
 *  注:唯一约束是 (provider_code, COALESCE(base_url,'')) 而非单 provider_code,
 *  故用「先查后插」而非 onConflict(provider_code)。返回 [configId, created]。
 *  导出供 admin「手动从零登记模型」端点复用 —— 父行建法单一真相源。 */
export async function ensureProviderConfigRow(
  providerCode: RelayProviderCode,
): Promise<{ configId: number; created: boolean }> {
  const [existing] = await db
    .select({ id: aiModelConfig.id })
    .from(aiModelConfig)
    .where(and(eq(aiModelConfig.providerCode, providerCode), isNull(aiModelConfig.ownerUuid)))
    .orderBy(aiModelConfig.id)
    .limit(1)
  if (existing) return { configId: existing.id, created: false }

  const baseUrl = PROVIDER_CONFIG_BASE_URL[providerCode] ?? `https://${providerCode}.relay.invalid`
  const name = PROVIDER_CONFIG_NAME[providerCode] ?? `${providerCode} 账号池(反代)`
  const [created] = await db
    .insert(aiModelConfig)
    .values({
      name,
      providerCode,
      baseUrl,
      apiFormat: 'openai_chat',
      enabled: true,
      isBuiltin: false,
      description: `号池反代自动登记(${providerCode});转发走适配器,base_url 仅登记字段`,
    })
    .returning({ id: aiModelConfig.id })
  if (!created)
    throw new Error(`ensureProviderConfigRow: insert returned no row for ${providerCode}`)
  return { configId: created.id, created: true }
}

/** 单平台同步:现拉上游 → 逐条 upsert/元数据更新 → 跨上游去重,返回完整统计。永不抛。 */
export async function syncRelayProviderModels(options: {
  providerCode: string
  write?: RelayModelWriter
  fetchUpstream?: (code: RelayProviderCode) => Promise<{ ok: boolean; ids: string[] }>
  fetchDetailedUpstream?: (
    code: RelayProviderCode,
  ) => Promise<{ ok: boolean; models: UpstreamModelDetail[] }>
}): Promise<RelayModelSyncResult> {
  const providerCode = options.providerCode
  const empty = (configId: number | null, configRowCreated = false): RelayModelSyncResult => ({
    providerCode,
    configId,
    upstreamModelCount: 0,
    inserted: 0,
    updated: 0,
    exists: 0,
    deduped: 0,
    delisted: 0,
    failed: 0,
    errors: [],
    fetchOk: false,
    configRowCreated,
  })

  if (!isRelayProviderCode(providerCode)) {
    const msg = `not a relay provider code: '${providerCode}'`
    logger.warn(`[relay-models-sync] ${msg}`)
    return { ...empty(null), errors: [msg] }
  }

  // 把平台码绑进默认 writer(2026-11-26 起全平台新行统一不公开/不启用;
  // WorkBuddy 新行可按可核实积分价自动落成本/售价，但仍不自动开售；
  // 显式注入 options.write 的调用方(测试/admin)仍完全掌控写入语义。
  const write: RelayModelWriter =
    options.write ?? ((cid, mid, detail) => upsertRelayModel(cid, mid, detail, providerCode))

  // 1. 现拉上游清单。默认走富清单(倍率/上下文/能力一并拿),老调用方传 fetchUpstream
  //    时继续按纯 id 运行(测试/运维兼容),新逻辑优先 fetchDetailedUpstream。
  let upstreamModels: UpstreamModelDetail[] = []
  let fetchOk = false
  let fetchErr: string | null = null
  try {
    if (options.fetchUpstream) {
      const outcome = await options.fetchUpstream(providerCode)
      if (outcome.ok) {
        upstreamModels = outcome.ids.map((id) => ({ id }))
        fetchOk = true
      } else {
        fetchErr = 'upstream fetch returned ok=false (取不到 ≠ 没模型,本轮跳过)'
      }
    } else {
      const fetchDetailed = options.fetchDetailedUpstream ?? fetchUpstreamModelsDetailedForProvider
      const outcome = await fetchDetailed(providerCode)
      if (outcome.ok) {
        upstreamModels = outcome.models.filter((m) => m.id.trim() !== '')
        fetchOk = true
      } else {
        fetchErr = 'upstream fetch returned ok=false (取不到 ≠ 没模型,本轮跳过)'
      }
    }
    if (fetchOk) {
      logger.info(
        `[relay-models-sync] ${providerCode} upstream returned ${upstreamModels.length} models`,
      )
    } else {
      logger.warn(`[relay-models-sync] ${providerCode}: ${fetchErr}`)
    }
  } catch (err) {
    fetchErr = errorMessage(err)
    logger.warn(`[relay-models-sync] ${providerCode} fetch failed: ${fetchErr}`)
  }
  if (!fetchOk) return { ...empty(null), errors: [fetchErr ?? 'fetch failed'] }

  // 2. 父表行(缺则自动建)
  const { configId, created } = await ensureProviderConfigRow(providerCode)

  // 3. 串行 upsert(新增兜底定价但不开售 / 已有行元数据更新;绝不改已有行 enabled/定价)
  const stats = await persistModels(configId, upstreamModels, write, providerCode)
  const upstreamIds = upstreamModels.map((m) => m.id)

  // 4. 自动下架:上游本轮清单里消失的启用中模型软下架。
  //    空清单保护:上游返回 0 个模型视为异常(取不到 ≠ 没模型),本轮不下架整家。
  let delisted = 0
  if (upstreamIds.length > 0) {
    const d = await delistStaleModels(configId, upstreamIds, providerCode)
    delisted = d.delisted
    if (delisted > 0) {
      logger.info(
        `[relay-models-sync] ${providerCode} delisted ${delisted}/${d.total} stale models (config_id=${configId})`,
      )
    }
  }

  // 5. 跨上游去重
  const deduped = await dedupModelsInDb(configId)
  if (deduped > 0) {
    logger.info(
      `[relay-models-sync] ${providerCode} deduped ${deduped} duplicate rows (config_id=${configId})`,
    )
  }

  return {
    providerCode,
    configId,
    upstreamModelCount: upstreamIds.length,
    inserted: stats.inserted,
    updated: stats.updated,
    exists: stats.exists,
    deduped,
    delisted,
    failed: stats.failed,
    errors: stats.errors,
    fetchOk: true,
    configRowCreated: created,
  }
}

/** 遍历所有「有可调度号 + 适配器支持 listModels」的中继平台。永不抛(单平台失败隔离)。 */
export async function runRelayModelsSyncLoop(
  options: {
    providers?: RelayProviderCode[]
    write?: RelayModelWriter
    fetchUpstream?: (code: RelayProviderCode) => Promise<{ ok: boolean; ids: string[] }>
    fetchDetailedUpstream?: (
      code: RelayProviderCode,
    ) => Promise<{ ok: boolean; models: UpstreamModelDetail[] }>
    listModelsCapable?: (code: RelayProviderCode) => Promise<boolean>
  } = {},
): Promise<RelayModelSyncLoopResult> {
  const result: RelayModelSyncLoopResult = {
    providersScanned: 0,
    providersOk: 0,
    providersSkipped: 0,
    providersNoListModels: 0,
    inserted: 0,
    updated: 0,
    exists: 0,
    deduped: 0,
    delisted: 0,
    failed: 0,
    perProvider: [],
  }

  // 平台遍历面:显式注入 > RELAY_MODEL_SYNC_PROVIDERS 环境变量 > 号池「有可调度号」的中继平台
  // (discovery-sync 同范式)。环境变量是运维止血/定向补跑出口:逗号分隔、逐个经白名单校验,
  // 空串/非法项一律丢弃;全部非法则回落 DB 枚举(绝不跑一个空列表冒充"本轮无平台")。
  let providers: RelayProviderCode[] = []
  const envProviders = (process.env.RELAY_MODEL_SYNC_PROVIDERS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s): s is RelayProviderCode => s !== '' && isRelayProviderCode(s))
  if (options.providers && options.providers.length > 0) {
    providers = options.providers
  } else if (envProviders.length > 0) {
    providers = [...new Set(envProviders)].sort()
  } else {
    const accounts = await dbRead
      .select({ providerCode: aiRelayAccountPool.providerCode })
      .from(aiRelayAccountPool)
      .where(
        and(eq(aiRelayAccountPool.isEnabled, true), isNotNull(aiRelayAccountPool.providerCode)),
      )
    const set = new Set<string>()
    for (const row of accounts) {
      if (isRelayProviderCode(row.providerCode)) set.add(row.providerCode)
    }
    providers = [...set].filter((c): c is RelayProviderCode => isRelayProviderCode(c)).sort()
  }

  // 模型清单能力面:注入 > 默认按适配器是否实现任一清单接口(listModels / listModelsDetailed)。
  // 统一走 hasModelCatalogCapability,勿在这里另写 listModels-only 判据(qoder 会被整家跳过)。
  const capable =
    options.listModelsCapable ??
    (async (code: RelayProviderCode) => {
      const { getRelayAdapter } = await import('../services/relay-upstream-adapters.js')
      const { registerAllRelayAdapters } = await import('../services/upstream-adapters/index.js')
      registerAllRelayAdapters()
      return hasModelCatalogCapability(getRelayAdapter(code))
    })

  for (const providerCode of providers) {
    result.providersScanned += 1
    if (DISCOVERY_ONLY_PROVIDERS.has(providerCode)) {
      result.providersSkipped += 1
      logger.info(
        `[relay-models-sync] ${providerCode} 暂只走模型发现表(上游 price_factor 非绝对定价,待审批定价后上架正式表)`,
      )
      result.perProvider.push({
        providerCode,
        ok: false,
        upstreamCount: 0,
        inserted: 0,
        updated: 0,
        deduped: 0,
        delisted: 0,
      })
      continue
    }
    if (!(await capable(providerCode))) {
      result.providersNoListModels += 1
      result.perProvider.push({
        providerCode,
        ok: false,
        upstreamCount: 0,
        inserted: 0,
        updated: 0,
        deduped: 0,
        delisted: 0,
      })
      continue
    }
    try {
      const r = await syncRelayProviderModels({
        providerCode,
        write: options.write,
        fetchUpstream: options.fetchUpstream,
        fetchDetailedUpstream: options.fetchDetailedUpstream,
      })
      result.providersOk += r.fetchOk ? 1 : 0
      if (!r.fetchOk) result.providersSkipped += 1
      result.inserted += r.inserted
      result.updated += r.updated
      result.exists += r.exists
      result.deduped += r.deduped
      result.delisted += r.delisted
      result.failed += r.failed
      result.perProvider.push({
        providerCode,
        ok: r.fetchOk,
        upstreamCount: r.upstreamModelCount,
        inserted: r.inserted,
        updated: r.updated,
        deduped: r.deduped,
        delisted: r.delisted,
      })
    } catch (err) {
      result.providersSkipped += 1
      result.failed += 1
      const msg = errorMessage(err)
      logger.error(`[relay-models-sync] ${providerCode} loop iteration failed: ${msg}`)
      result.perProvider.push({
        providerCode,
        ok: false,
        upstreamCount: 0,
        inserted: 0,
        updated: 0,
        deduped: 0,
        delisted: 0,
      })
    }
  }
  return result
}

// ===== 调度器 =====
import { aiRelayAccountPool } from '@ihui/database'
import { isNull } from 'drizzle-orm'

let scheduledTask: ScheduledTask | null = null

/**
 * 默认 15 分钟一轮(机主 2026-11-24「各平台一有更新就第一时间抓取」定档)。
 * 抽取成单源导出:启动日志与测试都读它,杜绝日志写一个周期、实际注册另一个(§0.6)。
 * RELAY_MODEL_SYNC_CRON 仅作运维止血覆盖(如上游限流时临时降频),空串/纯空白按缺省处理。
 */
export const DEFAULT_MODEL_SYNC_CRON = '*/15 * * * *'

export function resolveModelSyncCron(env: NodeJS.ProcessEnv = process.env): string {
  const override = String(env.RELAY_MODEL_SYNC_CRON ?? '').trim()
  return override || DEFAULT_MODEL_SYNC_CRON
}

export function startRelayModelsSyncScheduler(): void {
  if (scheduledTask) return
  if (process.env.ENABLE_RELAY_MODEL_SYNC === 'false') {
    logger.info('[relay-models-sync] disabled by ENABLE_RELAY_MODEL_SYNC=false')
    return
  }
  const pattern = resolveModelSyncCron()
  scheduledTask = cron.schedule(
    pattern,
    async () => {
      try {
        const r = await runRelayModelsSyncLoop()
        logger.info(
          `[relay-models-sync] loop done: scanned=${r.providersScanned} ok=${r.providersOk} ` +
            `skipped=${r.providersSkipped} noListModels=${r.providersNoListModels} ` +
            `inserted=${r.inserted} updated=${r.updated} exists=${r.exists} deduped=${r.deduped} failed=${r.failed}`,
        )
        if (r.failed > 0) {
          logger.warn('[relay-models-sync] failures:', { failed: r.failed })
        }
      } catch (err) {
        logger.error('[relay-models-sync] fatal:', { error: err })
      }
    },
    { timezone: 'Asia/Shanghai' },
  )
  logger.info(`[relay-models-sync] scheduler started (cron: "${pattern}" Asia/Shanghai)`)
}

export function stopRelayModelsSyncScheduler(): void {
  scheduledTask = stopScheduledTask(scheduledTask)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
