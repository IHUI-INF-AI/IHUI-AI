// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型选择器 —— 代次分区与用途分组(2026-08-29 立)
 *
 * 单独成文件的原因:这两个函数是**纯函数**,不依赖 React / i18n / 图标库。
 * 抽出来后可以脱离组件依赖树做单测(直接从 model-selector.tsx import 会连带
 * 拉起 emoji-mart,其 native.json 缺 `type: json` import 属性会让 vitest 崩掉)。
 *
 * 判定规则一律来自后端 `ai-service/app/services/model_catalog.py`,
 * 这里只做"拿到字段后怎么分",前端不重复实现代次判定。
 */

import {
  MODEL_CATEGORY_META,
  MODEL_TIER_ORDER,
  formatContextWindow,
  isSelectableChatModel,
  normalizeCategory,
  normalizeTier,
  type ModelCapabilities,
  type ModelCapabilityKey,
  type ModelTier,
  type ModelUsageCategory,
} from '@ihui/shared'
import type { PointsPromotionInfo } from '@ihui/api-client'
import {
  internalCodenameLabelOf,
  modelRowLabelOf,
  publicModelLabel,
  resolveModelVendor,
  routeModeLabelOf,
  stripProviderCodePrefix,
} from '@ihui/shared/model-vendor'

export interface ModelRouteOption {
  id: string
  channel: 'platform' | 'pool'
  poolScope?: 'personal' | 'ops'
  provider: string
  bareModel?: string
  accountCount?: number
  /** 当前实际扣费倍率(活动期=活动价) */
  pointsMultiplier?: number
  /** 日常基准倍率(仅活动生效时有值,用于展示日常价) */
  basePointsMultiplier?: number
  /** 当前生效的限时活动 */
  promotion?: PointsPromotionInfo
  points_multiplier?: number
  inputPricePerMillion?: number
  outputPricePerMillion?: number
  billingMode?: 'token' | 'per_image' | 'per_video' | 'per_call'
  /** 当前实际扣费单位价(活动期=活动价) */
  perUnitPrice?: number
  /** 日常单位价(仅活动生效时有值) */
  basePerUnitPrice?: number
  videoUnit?: 'call' | 'second' | null
  health_status?: string
  health_reason?: string
  health_error?: string
}

export interface ModelOption {
  value: string
  label: string
  /** 模型行聚合键(裸名+区);选择器跨端口聚合时写入 */
  modelKey?: string
  /** 通道归属档:我的号池 personal / 运营池 ops */
  poolScope?: 'personal' | 'ops'
  /** 上游真实厂商/协议名(与展示 vendor 区分) */
  provider?: string
  /** 普通用户统一智汇AI品牌行:隐藏接入平台标识;模型品牌图标仍按模型名正常显示 */
  publicBrand?: boolean
  /** 上游裸模型名(无 <平台>/ 前缀),跨端口选号用 */
  bareModel?: string
  /** 本行真实接入路线(聚合行由 groupModelRoutes 写入) */
  routes?: ModelRouteOption[]
  routeCount?: number
  accountCount?: number
  /** 通道归属(2026-12-02 统一目录):platform=平台 API,pool=个人/运营号池反代。
   *  选择器选中时随模型一起写进 store;旧种子/兜底行缺省按 platform。 */
  channel?: 'platform' | 'pool'
  /** 模型 id（可选，2026-08-31 补：Auto-Model 徽章等按 id 匹配的场景使用） */
  id?: string
  descriptionKey?: string
  /** 厂商代码,用于 BrandIcon 显示 */
  vendor?: string
  /** 自定义图标 URL(可选,优先于 vendor) */
  iconUrl?: string
  /** 积分消耗倍数(2026-08-06 立,2026-11-23 收口)
   *  - 直接显示后端 DB 值(1x / 3x / 10x / 30x,或后台自定义值)
   *  - 0 = 免费模型
   *  - 唯一来源 `/llm/models` 的 points_multiplier,前端不再做展示刻度映射 */
  pointsMultiplier?: number
  /** 日常基准倍率(活动生效时展示“日常xx”划线价,不参与扣费) */
  basePointsMultiplier?: number
  /** 当前生效的限时活动(展示活动价与截止提示用) */
  promotion?: PointsPromotionInfo
  /** 真实单价(元/百万 token,2026-11-13 立):倍率只是官方对齐档位,横比以单价为准。
   *  由后端模型目录带出;缺省则选择器不显示单价行。 */
  inputPricePerMillion?: number
  outputPricePerMillion?: number
  /** 媒体模型按单位计费(图片/视频/音频);token 模型缺省 */
  billingMode?: 'token' | 'per_image' | 'per_video' | 'per_call'
  /** 单位价(智汇值):按张/按次/按秒,活动期=活动价;展示优先于倍率 */
  perUnitPrice?: number
  /** 日常单位价(活动生效时展示“日常xx”划线价) */
  basePerUnitPrice?: number
  videoUnit?: 'call' | 'second' | null
  /** 模型最高支持的上下文 tokens(2026-12-15 立):来自统一目录 `context_length`,
   *  详情只展示这个上限,不再把 16K 探针规模当成上下文能力。 */
  contextLength?: number
  /** 是否正式版(显示 "正式版" 灰色徽章) */
  isOfficial?: boolean
  /** 是否有专属补贴(显示 "专属补贴" 橙红徽章) */
  subsidy?: boolean
  /** 是否锁定(显示锁图标,需升级才能使用) */
  locked?: boolean
  /** 用途分类(2026-08-29 立,后端 model_catalog 产出;决定"这模型是干什么的") */
  category?: ModelUsageCategory
  /** 代次档位(2026-08-29 立):latest/standard 进默认列表,legacy 收进"历史模型"折叠区 */
  tier?: ModelTier
  /** 系列名(如 `deepseek-v`),代次比较用,调试可查 */
  family?: string
  /** 后端代次判定原因(2026-11-21 立,`classify_reason` 原样透传):
   *  `minor-behind` = 同系列次版本落后(上一代,如 Agnes 图像 2.1 < 2.5),
   *  默认列表不再摆出来;其余原因(含字段缺失)按可展示处理,不误藏。 */
  classifyReason?: string
  /** 语义能力四布尔(2026-09-19 D23 立,后端 capabilities 透传):驱动能力过滤与徽章 */
  capabilities?: ModelCapabilities
  /** 是否已通过连通性探测(2026-11-11 立):仅后端 health_status==='healthy' 时为 true;
   *  pending(账户级错误/未探测)、unknown(无状态)与字段缺失都不可依赖,按未验证展示 */
  verified?: boolean
  /** 该结论的核对时刻(epoch ms,2026-11-18 立):号池腿由「本轮现拉上游模型清单」给出,
   *  仅作可选透传,不影响渲染判定。 */
  verifiedAt?: number
  /** 未验证原因/上游简短脱敏错误,仅作行标题提示 */
  healthError?: string
  /** 失败原因分档(2026-11-18 立,后端 `health_reason` 透传):
   *  quota=额度/余额耗尽、auth=密钥失效、model_missing=上游已下线、
   *  rate_limit=限流(暂时,不据此禁用)、空串=探测结论而非运行时回写。
   *  与 verified 互补:verified 回答"通不通",这里回答"为什么不通"。 */
  healthReason?: string
  /** 实测能力(2026-11-11 立,后端 `caps_verified` 原样透传;缺失=未知)。
   *  null = 未测/未知,与 verified(可用性已验证)相互独立。 */
  capsVerified?: CapsVerified
}

/** 实测能力(与后端 `caps_verified` 同形) */
export interface CapsVerified {
  stream: boolean | null
  tools: boolean | null
  context: { ok: boolean | null; tokens: number }
}

/** tokens → 上下文规模标签(唯一实现已下沉 @ihui/shared 的 formatContextWindow) */
export const formatContextTokens = formatContextWindow

export type { ModelTier, ModelUsageCategory, ModelCapabilities, ModelCapabilityKey }

/**
 * 一个模型 id 的全部"可命中写法"(2026-11-18 立)。
 *
 * 同一个模型在三处有三种写法(真机实测):
 * - 号池下发 `cf/@cf/zai-org/glm-4.7-flash`(`toPoolModelId` 给上游名套了一层平台前缀)
 * - 健康台账键 `@cf/zai-org/glm-4.7-flash`(网关按上游真名记账,CF 官方名自带 `@`)
 * - 裸名 `glm-4.7-flash`(某些平台登记行不带 `<平台>/` 前缀)
 * 谁跟谁比都可能差一层,所以不猜"哪个才是真 id",而是把每种的候选写法都列出来,
 * 任一相同即视为同一模型。误命中的失效方向:只会让"确实被判死"的模型更早灰掉,
 * 不会让坏模型变成可点。
 */
export function idProbeKeys(id: string): string[] {
  const raw = (id || '').trim().toLowerCase()
  if (!raw) return []
  const noAt = raw.replace(/@/g, '')
  const stripFirst = (s: string) => (s.includes('/') ? s.slice(s.indexOf('/') + 1) : s)
  const keys = new Set([raw, noAt, stripFirst(raw), stripFirst(noAt)])
  // `cf/cf/...`:上游名本身就以 `<平台>/` 开头时前缀会叠一层
  const parts = noAt.split('/')
  if (parts.length > 2 && parts[0] === parts[1]) keys.add(parts.slice(1).join('/'))
  return [...keys]
}

/** 两个 id 是否指同一模型(按 idProbeKeys 的候选集合取交集)。 */
export function sameModelId(a: string, b: string): boolean {
  const keys = new Set(idProbeKeys(a))
  return idProbeKeys(b).some((key) => keys.has(key))
}

/**
 * 按激活的能力键过滤模型(D23 2026-09-19 立,历史模型区"搜索 + 能力过滤"组合用)。
 *
 * 语义(与 splitByTier 的"宁可多显示也不误藏"原则对齐):
 * - `required` 为空 → 原样返回(不过滤)
 * - `opt.capabilities` 整体缺失(老后端/降级种子)→ 视为"未知",**保留**,
 *   避免激活过滤器后列表突然空掉
 * - 字段存在 → 逐键 `caps[key] === true` 才保留(缺键/非布尔按 false,多键 AND)
 */
export function filterByCapabilities(
  options: ModelOption[],
  required: ModelCapabilityKey[],
): ModelOption[] {
  if (required.length === 0) return options
  return options.filter((opt) => {
    if (!opt.capabilities) return true // 未知不误藏
    return required.every((key) => opt.capabilities?.[key] === true)
  })
}

/**
 * 模型选择器的可选项(2026-11-20 机主定档:取消「历史模型」折叠区;
 * 2026-12-21 机主定档:视频、音频等所有用途分类全部保留展示)。
 *
 * 只保留 `isSelectableChatModel` 为真的模型:legacy(清单命中或版本比较判旧的)与
 * 检索/审核类中间件(embedding / rerank / guard / other)直接**不展示**;
 * 其余面向用户的用途(对话/视觉/语音合成/语音识别/图像/视频/OCR)全部保留,
 * 由发送侧按模型类型给出真实生成结果或明确说明。后端字段缺失时兜底为
 * chat+latest ⇒ 保留,宁可多显示也不误藏。
 *
 * 2026-11-21 追加(用户报「列表里还有历史旧代模型」):后端判为 `minor-behind`
 * 的**同系列次版本落后**条目(如 `Agnes 图像 2.1 Flash(上一代)`)不再进默认列表 ——
 * 它既没老到 legacy 被筛掉,又确实是上一代。当前代但未进白名单的 standard
 * (`unclassified-default`)照旧保留,不能一刀切藏掉能调通的模型。
 *
 * 2026-11-22 追加:展示名自称「上一代 / 旧代」的条目(数据侧标注,后端仍是
 * preset:standard)一并跳过 —— 名字已经承认是上一代,就不该再出现在默认列表。
 *
 * 返回值仍保留 `archived`(恒为空)只为兼容调用方的既有结构;UI 侧
 * `archived.length > 0` 的条件会让历史区整块不再渲染。
 */
/**
 * 展示名里自称"上一代"的条目(数据侧标记,如 `Agnes 图像 2.1 Flash (文生图,上一代)`)。
 * 这类行后端 classify_reason 仍是 `preset:standard`,靠 minor-behind 抓不到;
 * 2026-11-22 追加:名字已经写着上一代就不再展示,与"旧代不入列表"同一口径。
 */
const OLD_GEN_LABEL_RE = /上一代|旧代|老版/i

export function splitByTier(options: ModelOption[]): {
  primary: ModelOption[]
  archived: ModelOption[]
} {
  const primary: ModelOption[] = []
  for (const opt of options) {
    if (opt.classifyReason?.startsWith('minor-behind')) continue
    if (OLD_GEN_LABEL_RE.test(opt.label)) continue
    const category = normalizeCategory(opt.category)
    const tier = normalizeTier(opt.tier)
    if (isSelectableChatModel(category, tier, opt.id)) primary.push(opt)
  }
  return { primary, archived: [] }
}

/**
 * 历史模型区按用途分类分组:
 * - 组间:对话类在前,专业用途(嵌入/语音/图像…)按 MODEL_CATEGORY_META.order
 * - 组内:standard 排在 legacy 前面(还能用的旧版本优先于明显过时的),再按名称排序
 */
export function groupByCategory(
  options: ModelOption[],
): Array<[ModelUsageCategory, ModelOption[]]> {
  const map = new Map<ModelUsageCategory, ModelOption[]>()
  for (const opt of options) {
    const cat = normalizeCategory(opt.category)
    if (!map.has(cat)) map.set(cat, [])
    map.get(cat)!.push(opt)
  }
  const groups = Array.from(map.entries()).sort(
    (a, b) => MODEL_CATEGORY_META[a[0]].order - MODEL_CATEGORY_META[b[0]].order,
  )
  for (const [, items] of groups) {
    items.sort((a, b) => {
      const ta = MODEL_TIER_ORDER[normalizeTier(a.tier)]
      const tb = MODEL_TIER_ORDER[normalizeTier(b.tier)]
      if (ta !== tb) return ta - tb
      // 2026-11-21 立(用户报「模型名大小写没区分好」):名称比较必须**忽略大小写**
      // ——默认 sensitivity=variant 时 `GLM-5.3` 与 `glm-5.3-flash` 的先后受原始
      // 大小写影响,列表看起来是乱的。numeric 让 v4.1 排在 v4.10 之前(数字序,
      // 不是字典序);大小写完全相同的两个名字再回落到原始串比较,保证顺序稳定。
      const byName = a.label.localeCompare(b.label, 'zh-Hans-CN', {
        sensitivity: 'base',
        numeric: true,
      })
      return byName !== 0 ? byName : a.label.localeCompare(b.label)
    })
  }
  return groups
}

const MODEL_BRAND_TOKENS: Record<string, string> = {
  gpt: 'GPT',
  glm: 'GLM',
  qwen: 'Qwen',
  deepseek: 'DeepSeek',
  claude: 'Claude',
  gemini: 'Gemini',
  llama: 'Llama',
  mistral: 'Mistral',
  grok: 'Grok',
  kimi: 'Kimi',
  mimo: 'MiMo',
  minimax: 'MiniMax',
  whisper: 'Whisper',
  flux: 'FLUX',
  sdxl: 'SDXL',
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  nvidia: 'NVIDIA',
  xai: 'xAI',
  hunyuan: 'Hunyuan',
  ernie: 'ERNIE',
  doubao: 'Doubao',
  // 用途/能力缩写统一大写,避免 `mimo-v2.5-tts` 被整成 "Tts"
  tts: 'TTS',
  asr: 'ASR',
  ocr: 'OCR',
  vl: 'VL',
  vlm: 'VLM',
  oss: 'OSS',
  flashx: 'FlashX',
}

/** 裸代码形名称:无空格、无中文、带分隔符或全小写 ASCII
 *  (`deepseek-v4.1-flash` / `MiniMax-M2.7` / `Doubao-Seed-Code` / `Qwen/Qwen3.5-27B`)。
 *  2026-12-15 扩过一轮:旧判据只认全小写,导致品牌大小写混写的裸 id 整片漏美化。 */
const RAW_MODEL_CODE_RE = /^[A-Za-z0-9@][A-Za-z0-9@._:/+-]*$/

function isRawModelCode(value: string): boolean {
  if (!value || !RAW_MODEL_CODE_RE.test(value)) return false
  if (/[\u4e00-\u9fa5]/.test(value)) return false
  // 至少带一个分隔符，或本身就是小写代码形 —— 纯单词(`Kuka`)不算裸代码，保留原写法。
  return /[-_/]/.test(value) || /[a-z]/.test(value)
}

/** 上游同步常把日期戳挂在 id 尾巴(`person-deepseek-v4-1-flash-261017`、`deepseek-v4-flash-0731`)，那不是模型名。
 *  4 位那种必须是合法 MMDD(`0731` 剥、`2508` 不剥，避免误伤版本号)。 */
const TRAILING_DATE_STAMP_RE =
  /[-_](?:\d{8}|\d{6}|(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01]))$/

/** 把裸模型代码整理成人类可读名:`deepseek-v4.1-flash` → `DeepSeek V4.1 Flash`。
 *  只在名称本身是裸代码时才用,已带大写/中文的展示名一律原样保留(不乱改品牌写法)。 */
function prettifyModelCode(code: string): string {
  // 去掉上游命名空间(openrouter/、@cf/zai-org/…),只留最后一段模型本体；
  // 再剥掉同步器挂在尾巴上的日期戳(那是版本溯源信息，不是模型名)。
  const raw = code.trim().replace(TRAILING_DATE_STAMP_RE, '')
  const body = raw.includes('/') ? raw.slice(raw.lastIndexOf('/') + 1) : raw
  const parts = body
    .split(/[/\-_:\s]+/)
    .filter(Boolean)
    .map((token) => {
      const lower = token.toLowerCase()
      const brand = MODEL_BRAND_TOKENS[lower]
      if (brand) return brand
      if (/^v?\d+([.]\d+)*$/.test(lower)) return token.replace(/^v/i, 'V')
      if (/^\d+[a-z]$/.test(lower)) return token.slice(0, -1) + token.slice(-1).toUpperCase()
      return token.charAt(0).toUpperCase() + token.slice(1)
    })
  // 版本段合并:裸 id 常把次版本写成独立段(`claude-sonnet-5-5`、`gpt-5-4`)。
  // 只合并"版本主体 + 1~2 位数字"的相邻段,日期戳(8 位/年份)不参与,
  // 否则会把 `-20260101` 拼成 `5.20260101`。
  const merged: string[] = []
  for (const part of parts) {
    const prev = merged[merged.length - 1]
    const versionTail =
      !!prev &&
      /^\d{1,2}$/.test(part) &&
      (/^\d{1,2}$/.test(prev) || /^[A-Za-z]+\d{1,4}$/.test(prev)) &&
      !/^(19|20)\d{2}$/.test(prev)
    if (versionTail) merged[merged.length - 1] = `${prev}.${part}`
    else merged.push(part)
  }
  return merged.join(' ')
}

/**
 * 模型行/触发器图标取哪个厂商（2026-12-14 收口）。
 *
 * `publicBrand` 只表示“对普通用户隐藏接入平台”，绝不能因此把模型品牌也抹掉——
 * 那样每行都会落到项目兜底 logo，用户看到的就是“所有模型图标都一样”。
 * 模型品牌始终先从模型名推断；只有管理员视图认不出品牌时才回落到平台图标。
 */
export function modelIconVendorOf(
  opt: Pick<ModelOption, 'value' | 'bareModel' | 'label' | 'provider' | 'vendor'>,
  platformFallback: boolean,
): string | undefined {
  return (
    resolveModelVendor({
      id: opt.value,
      name: opt.label,
      provider: opt.provider,
      bareModel: opt.bareModel,
    }) ?? (platformFallback ? (opt.provider ?? opt.vendor) : undefined)
  )
}

/**
 * 选择器展示名(2026-11-21 立,治「模型名有的还没区分好大小写字母」)。
 *
 * 后端 `name` 有两种形态:人工整理的展示名(`DeepSeek V4.1 Flash`)与从 id 抄来的
 * 裸代码(`deepseek-v4.1-flash` / `gpt-5.4-mini`)。同一列表里混着两种,看起来就像
 * 「大小写没区分好」。这里只把**裸代码形**整理成统一词形,其余原样返回:
 *  - 代号/档位/平台前缀三类先由共享层拼成「通道 · 中文名」(2026-12-15 李总定档)
 *  - `name` 有内容且不是裸代码 → 原样用 `name`
 *  - `name` 缺失或是裸代码 → 优先整理 `name`,再退回整理 `id`
 *  - 都为空 → 返回 `id` 原值(不吞掉条目)
 */
export function formatModelDisplayLabel(
  name: string | undefined,
  id: string,
  provider?: string,
): string {
  const special =
    !!internalCodenameLabelOf(id) || !!routeModeLabelOf(id) || stripProviderCodePrefix(id) !== id
  if (special) {
    // 共享层只拼「通道 · 正文」，正文若是裸代码（如 `sn-glm-5-3` 的 `glm-5-3`）在这里美化。
    const scoped = modelRowLabelOf({ id, name, provider })
    const sep = scoped.indexOf(' · ')
    const body = sep > 0 ? scoped.slice(sep + 3) : scoped
    const prettyBody = isRawModelCode(body) ? prettifyModelCode(body) : body
    return sep > 0 ? `${scoped.slice(0, sep)} · ${prettyBody}` : prettyBody
  }
  const shown = publicModelLabel((name ?? '').trim())
  if (shown && !isRawModelCode(shown)) return shown
  const pretty = prettifyModelCode(shown || (id ?? '').trim())
  return publicModelLabel(pretty) || shown || (id ?? '')
}

/**
 * 平台组内按用途排序(2026-11-21 立,用户定档「保持平台一级、组内按用途排序」)。
 *
 * 直接复用 `groupByCategory` 的分组与组内排序口径(§0.6 单一真相源):
 * 组间顺序 = `MODEL_CATEGORY_META.order`(对话 → 视觉 → 语音 → 图像 → 视频…),
 * 组内 = 代次(latest → standard → legacy)→ 名称。
 * 返回新数组,不改传入列表(调用方在 useMemo 里持有 option 原件)。
 */
export function sortByCategoryOrder(options: ModelOption[]): ModelOption[] {
  return groupByCategory(options).flatMap(([, items]) => items)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
