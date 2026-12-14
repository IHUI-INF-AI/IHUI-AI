// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
// 2026-11-16 立:浮层与视口边缘的统一安全间距(单一源)
import { FLOATING_VIEWPORT_PADDING_PX } from '@ihui/shared/ui/floating-layer-spec'
import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  Loader2,
  Lock,
  Settings,
  Sparkles,
  TriangleAlert,
} from 'lucide-react'
import { SearchInput, TapTarget, Button } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'

import { cn } from '@/lib/utils'
import { formatCny } from '@/lib/display-currency'
import {
  FALLBACK_MODELS,
  MODEL_CATEGORY_META,
  inferPointsMultiplierFromRules,
  normalizeCategory,
  normalizeTier,
} from '@ihui/shared'
import { useAuthStore } from '@/stores/auth'
import { Tooltip } from '@/components/feedback'
import {
  fetchChatModelCatalog,
  fetchModelHealthRefreshStatus,
  fetchProvidersHealth,
  readCachedUnavailable,
  triggerModelHealthRefresh,
  type ProviderHealth,
  type SelectorModel,
  type SelectorUnavailable,
} from '@/lib/models-api'
// 2026-12-02 统一目录:号池行由 /api/chat/models 直接带出,选择器不再并行拉第二条腿
// 2026-10-21 首屏瘦身:图标全集与纯函数分家(同 ai-side-panel.tsx:15-17 的既有口径)。
// 本文件此前静态 `import { BrandIcon }`,而 message-input → AISidePanel → GlobalShell →
// 根 layout 全是静态边,于是纯展示的营销页(/、/en、/pricing)也被迫下载整包
// @lobehub/icons(现读单 chunk 1,541KB / gzip 258KB)。图标改走 React.lazy 边界。
import type { BrandIconProps } from '@/components/ai/brand-icon'
import { inferVendor, publicModelLabel } from '@/components/ai/vendor-infer'
import {
  VENDOR_LABEL,
  resolveVendorDisplayName,
  vendorGroupKey,
} from '@/components/chat/fallback-models'
import { fetchConfigs } from '@/lib/user-llm-configs'
import { providerToTemplateCode, BACKEND_BUILTIN_FREE_CODES } from '@/lib/llm-templates'
import {
  buildCapabilitySegments,
  filterByCapabilities,
  formatModelDisplayLabel,
  groupByCategory,
  idProbeKeys,
  modelIconVendorOf,
  sortByCategoryOrder,
  splitByTier,
  type CapsVerified,
  type ModelOption,
  type ModelCapabilityKey,
  type ModelUsageCategory,
} from '@/components/chat/model-tier-utils'
// 2026-11-21 立:厂商分组的折叠态(纯逻辑单源,便于脱离组件依赖树单测)
import {
  MODEL_SELECTOR_COLLAPSED_VENDORS_STORAGE_KEY,
  parseCollapsedVendors,
  serializeCollapsedVendors,
  toggleCollapsedVendor,
} from '@/components/chat/model-selector-collapse'
// 2026-12-03 立:同名模型按 modelKey 聚一行;切换键决定可见/可发送的归属档
import {
  filterRoutesByScope,
  groupModelRoutes,
  hasPersonalPoolRoutes,
  type ModelPoolScope,
} from '@/components/chat/model-route-groups'
import { useChatStore } from '@/stores/chat'

// 兼容既有外部引用(model-selector 此前直接导出这些类型)
export type { ModelOption, ModelTier, ModelUsageCategory } from '@/components/chat/model-tier-utils'

/**
 * 哪些原因算"点了必失败" —— 池模型改文案时同用这一份判断。
 */
function isBlockingReason(reason: string): boolean {
  return reason === 'quota' || reason === 'auth' || reason === 'model_missing'
}

/**
 * 明确不可用的原因分档(2026-11-18 立,治"点了必失败的模型还挂在选择器里")。
 *
 * 起因:CF 免费额度用尽(429 / "used up your daily free allocation")属账户级,
 * 旧口径既不隐藏也不标注 ⇒ 菜单照旧可点,点了必失败。现在后端把运行时失败分档
 * 写进 `health_reason`,这里据此把行标死并禁止选中。
 *
 * 刻意不含 `rate_limit`:限流是暂时的,禁用整行会让用户被一次抖动锁死。
 */
function unusableReasonOf(opt: ModelOption): 'quota' | 'auth' | 'offline' | null {
  const reason = (opt.healthReason || '').trim()
  if (reason === 'quota') return 'quota'
  if (reason === 'auth') return 'auth'
  if (reason === 'model_missing') return 'offline'
  return null
}

/**
 * 厂商图标的懒加载边界(形态与 ai-side-panel.tsx:170 的 BrandIconLazy 一致):
 * React.lazy 只出现在动态 import 里,图标全集因此不进入本路由组的初始编译图;
 * fallback 按同一 size 占位 ⇒ 加载完成不跳动。
 */
const BrandIconLazy = React.lazy(() =>
  import('@/components/ai/brand-icon').then((m) => ({ default: m.BrandIcon })),
)

function BrandIconDeferred({ size = 16, className, ...rest }: BrandIconProps) {
  return (
    <React.Suspense
      fallback={
        <span
          aria-hidden
          className={cn('inline-block shrink-0 rounded bg-muted', className)}
          style={{ width: size, height: size }}
        />
      }
    >
      <BrandIconLazy size={size} className={className} {...rest} />
    </React.Suspense>
  )
}

/** 自动模式(value='auto'):后端根据任务类型自动选择最优模型
 * 2026-07-30 用户反馈"智能路由"措辞太复杂,简化为"自动"
 * 2026-07-31 i18n 修复:label/description 走 t('modelAuto')/t('modelAutoDescription'),
 *   此处 label 仅作类型必填占位,渲染处统一用 t() 覆盖 */
const AUTO_OPTION: ModelOption = {
  value: 'auto',
  label: 'auto',
  descriptionKey: 'modelAutoDescription',
  vendor: 'auto',
}

/** 顶部扩展段渲染函数拿到的上下文:刷新动作与刷新态都只来自本弹层(单一真相源)。 */
export interface ModelSelectorHeaderContext {
  refreshModels: () => void
  refreshingModels: boolean
}

interface ModelSelectorProps {
  value: string
  /** 2026-12-02:第二参带通道,宿主 setModel(model, channel) 原样落到 store;
   *  旧宿主只接一个参数也兼容(JS 多余实参忽略)。
   *  2026-12-03:第三参带号池归属档(personal/ops),切换键与选行都随模型一起落 store。 */
  onChange: (model: string, channel?: 'platform' | 'pool', poolScope?: 'personal' | 'ops') => void
  disabled?: boolean
  label: string
  /** 2026-11-11 用户要求:auto 模式下宿主传入「当前对话实际使用的模型」,
   *  trigger 按钮显示该模型名/图标而非「自动」文案(新会话无信号时仍显示「自动」)。 */
  autoResolvedModel?: string
  /** 弹层底部扩展段(2026-09-30 底栏单行化):推理强度轴 + 采样参数入口等
   *  "模型相关调参"控件收纳进模型弹层 footer,宿主以 ReactNode 传入。 */
  footer?: React.ReactNode
  /** 弹层顶部扩展段(2026-11-20 用户定档):推理强度卡片上移到模型列表**顶部**,
   *  不再压在列表最下面 —— 打开列表先看到"当前模型 + 当前档位 + 滑轨",再往下挑模型。
   *  2026-11-21:改成「节点或渲染函数」两形态 —— 渲染函数拿得到本弹层自己的
   *  `refreshModels`/`refreshingModels`,于是"刷新模型列表"能装进卡片头行那枚圆钮,
   *  不必再从宿主层多引一个出口(刷新逻辑只在本文件,单一真相源)。 */
  header?: React.ReactNode | ((ctx: ModelSelectorHeaderContext) => React.ReactNode)
  /** 受控开合(2026-11-15):宿主需要在 footer 里的动作弹窗打开前先关掉本弹层,
   * 否则 z-popover 弹层会盖住 z-modal 对话框,且 menu 关闭会卸载 footer 内的 Dialog 状态。 */
  menuOpen?: boolean
  onMenuOpenChange?: (open: boolean) => void
}

// ============================================================================
// 已知模型徽章元数据(2026-08-06 立,2026-11-23 收口)
// 只保留正式版/补贴/锁定这类展示标记。
// 积分倍数不在前端维护:唯一来源 = 后端 `/llm/models` 下发的 `points_multiplier`
// (DB `ai_model_config_models.points_multiplier`,后台可编辑)。
// ============================================================================
type KnownModelBadgeMeta = Partial<Pick<ModelOption, 'isOfficial' | 'subsidy' | 'locked'>>

const KNOWN_MODEL_META: Record<string, KnownModelBadgeMeta> = {
  // === Step 系(plan 套餐主力)===
  'stepfun/step-2.1-flash': { isOfficial: true },
  'stepfun/step-3.7-flash': { isOfficial: true },
  'stepfun/step-3.5-flash': { isOfficial: true },
  'stepfun/step-3.5-flash-2603': { isOfficial: true },
  'stepfun/step-image-edit-2': { isOfficial: true },
  'stepfun/stepaudio-2.5-tts': { isOfficial: true },
  'stepfun/stepaudio-2.5-chat': { isOfficial: true },
  'stepfun/stepaudio-2.5-asr': { isOfficial: true },
  'stepfun/stepaudio-2.5-realtime': { isOfficial: true },
  // === DeepSeek 系 ===
  'deepseek/deepseek-v4-flash': { isOfficial: true },
  // === Kimi / Moonshot 系 ===
  'moonshot/kimi-k3': { locked: true },
  // === GLM / 智谱系 ===
  'zhipu/glm-5.2': { subsidy: true },
  'zhipu/glm-4.7-flash': { isOfficial: true },
  // === OpenAI / Anthropic / Google ===
  'openai/gpt-4o-mini': { isOfficial: true },
  'openai/gpt-5': { locked: true },
  'openai/o1-preview': { locked: true },
  'anthropic/claude-3-opus': { locked: true },
  'gemini/gemini-2.5-flash': { isOfficial: true },
  'gemini/gemini-2.0-flash': { isOfficial: true },
  // === 免费 zero_cost(仅徽章,倍率由后端 0x 下发)===
  '@cf/zai-org/glm-4.7-flash': { isOfficial: true },
}

/**
 * 规范化模型 id:小写 + 去首尾空白 + 去号池后缀 ` [provider]`,
 * 并只剥离两类明确列举的版本后缀:日期 `-YYYYMMDD` 与 `-latest`。
 * 刻意不做任意子串包含,避免 `openai/gpt-5.4` 误命中 `openai/gpt-5` 的锁定标记。
 */
function normalizeKnownModelId(raw: string): string {
  let id = (raw || '').trim().toLowerCase()
  // 号池后缀形如 `model-id [provider 备注]`
  id = id.replace(/\s+\[[^\]]*\]$/, '')
  // 只剥离末尾明确列举的版本后缀:日期戳 `-YYYYMMDD` 与 `-latest`
  id = id.replace(/-(latest|\d{8})$/, '')
  return id
}

/** 已知模型表 → 规范化键索引(查表一次性构建,避免每次遍历子串匹配)。 */
const KNOWN_META_BY_NORMALIZED: ReadonlyMap<string, KnownModelBadgeMeta> = new Map(
  Object.entries(KNOWN_MODEL_META).map(([key, meta]) => [normalizeKnownModelId(key), meta]),
)

/**
 * 已知模型查询(规范化精确匹配);只返回徽章标记,不返回价格。
 * 匹配口径:规范化后逐字相等;不再回退到任意方向的子串包含。
 */
export function lookupKnownMeta(modelId: string): KnownModelBadgeMeta {
  const key = normalizeKnownModelId(modelId)
  if (!key) return {}
  return KNOWN_META_BY_NORMALIZED.get(key) ?? {}
}

/**
 * 号池模型 → 展示倍率(2026-11-23 根治「展示倍率与真实扣分两套」)。
 *
 * 唯一来源是后端下发的 `pointsMultiplier`(DB `points_multiplier`,后台可编辑);
 * 已知模型表只提供徽章/锁定标记,不再覆盖价格。字段缺失时才按 model id 兜底推断,
 * 兜底规则与 api / ai-service 同读共享规则源 `inferPointsMultiplierFromRules`。
 * 任何路径都不再回落 0,只有真正 zero_cost 的模型(ollama/llama/pollinations/...)才免费。
 */
export function resolvePoolPointsMeta(m: {
  id: string
  provider: string
  pointsMultiplier?: number
}): Pick<ModelOption, 'pointsMultiplier' | 'locked'> {
  const qualifiedId = m.id.includes('/') ? m.id : `${m.provider}/${m.id}`
  const known = lookupKnownMeta(qualifiedId)
  const tier =
    typeof m.pointsMultiplier === 'number'
      ? m.pointsMultiplier
      : inferPointsMultiplierFromRules(qualifiedId)
  return {
    pointsMultiplier: tier,
    locked: tier > 30 || known.locked === true,
  }
}

/** Provider 健康状态 → 圆点徽章(装饰点豁免 rounded-full)。
 *  2026-11-22 根治:计数一律取"本组真实模型数",不再用上游 /models 的条数 ——
 *  WorkBuddy 之类反代的上游 /models 返 0,组头会被读成"0 个模型可用",与实际 39 行自相矛盾。 */
function ProviderHealthDot({ health, count }: { health: ProviderHealth; count: number }) {
  const t = useTranslations('chat')
  const tip = t('providerHealthTip', { latency: health.latency_ms, count })
  return (
    <Tooltip content={tip} side="top">
      <span
        aria-label={tip}
        className={cn(
          'inline-block h-1.5 w-1.5 shrink-0 cursor-default rounded-full',
          health.status === 'ok' && 'bg-green-500',
          health.status === 'invalid_key' && 'bg-red-500',
          health.status === 'unreachable' && 'bg-muted-foreground/40',
        )}
      />
    </Tooltip>
  )
}

/** 积分倍数显示格式化(2026-11-23:直接显示后端 DB 值,不再做展示刻度映射)
 *  - value === 0 → i18n "modelFree"
 *  - 整数 → "1x" / "3x" / "30x"
 *  - 小数 → "1.50x" / "0.50x"(最多两位) */
function formatMultiplier(value: number): string {
  if (value === 0) return 'free' // i18n key,渲染处走 t()
  return Number.isInteger(value) ? String(value) : value.toFixed(2)
}

/**
 * 单个模型行(默认区与历史模型区共用,2026-08-29 抽出)。
 * 左侧:选中勾 + 厂商图标 + 名称 + 未验证/未配置/分类/能力徽章(均可选)
 * 右侧:会员/正式版/补贴 徽章 + 锁 + 积分倍数
 * 2026-11-11:未验证(未探测通过)的行整体降权,但 hover/focus 时恢复可读性。
 */
function ModelOptionRow({
  opt,
  active,
  warning,
  showCategory,
  platformIconFallback = false,
  onSelect,
}: {
  opt: ModelOption
  active: boolean
  warning: boolean
  /** 历史模型区需要显示用途分类(嵌入/语音/图像…);
   *  2026-11-21 起默认区也传 true —— 平台组内已按用途排序,
   *  非对话类模型(图像/视频/语音/OCR)要能一眼认出模态。 */
  showCategory?: boolean
  /** 仅管理员平台视图:模型品牌认不出时,允许回落到平台图标;普通用户回落统一纯图标。 */
  platformIconFallback?: boolean
  onSelect: () => void
}) {
  const t = useTranslations('chat')
  const unusable = unusableReasonOf(opt)
  const iconVendor = modelIconVendorOf(opt, platformIconFallback)
  const [detailsOpen, setDetailsOpen] = React.useState(false)
  const unusableLabel =
    unusable === 'quota'
      ? t('modelQuotaExhausted')
      : unusable === 'auth'
        ? t('modelAuthFailed')
        : unusable === 'offline'
          ? t('modelOffline')
          : ''
  return (
    <DropdownMenu.Item
      onSelect={unusable ? undefined : onSelect}
      disabled={unusable !== null}
      title={opt.healthError || undefined}
      className={cn(
        'flex cursor-pointer select-none flex-col items-stretch gap-0 rounded-md px-2 py-1.5 text-body outline-none',
        'focus:bg-accent focus:text-accent-foreground',
        // 已判死的行:降权 + 不再随 hover 提亮(它本来就不该被点)
        unusable && 'cursor-not-allowed opacity-40 hover:opacity-40',
      )}
    >
      <div className="flex w-full min-w-0 items-center gap-2">
        <Check className={cn('h-4 w-4 shrink-0', active ? 'opacity-100' : 'opacity-0')} />
        <BrandIconDeferred
          vendor={iconVendor}
          iconUrl={opt.iconUrl}
          size={14}
          className="shrink-0 text-muted-foreground"
        />
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <span className="min-w-0 flex-1 truncate font-medium">
            {platformIconFallback || opt.publicBrand ? opt.label : publicModelLabel(opt.label)}
          </span>
          {/* 不可用原因徽章(2026-11-18 立):额度已尽/密钥失效/已下线 —— 开口说清
              为什么点不了,而不是点完才吃 429。2026-11-18 晚些取消"未验证"这一档:
              无证据的行由服务端直接不返回,页面不再摆"没探测过"的模型。 */}
          {unusable && (
            <span
              data-model-unusable={unusable}
              className="inline-flex shrink-0 items-center rounded-md bg-destructive/10 px-1 py-px text-size-badge font-medium leading-tight text-destructive"
            >
              {unusableLabel}
            </span>
          )}
          {/* 智汇AI 官方模型徽章 */}
          {opt.vendor === 'ihui_relay' && (
            <span className="inline-flex shrink-0 items-center rounded-md bg-blue-500/10 px-1 py-px text-size-badge font-medium leading-tight text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              {t('modelOfficialBadge')}
            </span>
          )}
          {/* 智汇 Auto-Model 专属卖点徽章:服务端随机低档池,标称倍率全场最低,省钱入口(2026-08-31 立) */}
          {opt.id?.toLowerCase() === 'ihui/auto-model' && (
            <span className="inline-flex shrink-0 items-center rounded-md bg-emerald-500/10 px-1 py-px text-size-badge font-medium leading-tight text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              {t('modelSmartSaveBadge')}
            </span>
          )}
          {/* 未配置时的琥珀 ⚠ 徽章(2026-08-06 调整位置:从右移到名称旁,腾出右侧给倍数) */}
          {warning && (
            <TriangleAlert
              className="h-3 w-3 shrink-0 text-amber-500"
              aria-label={t('modelNotConfigured')}
            />
          )}
          {showCategory && <ModelCategoryBadge category={opt.category} />}
          {/* 2026-09-19 D23 立:能力徽章(vision/fim,紫色系与用途分类天蓝区分;缺失时整体不显示=未知不标注) */}
          <ModelCapBadges capabilities={opt.capabilities} />
        </div>
        {/* 右侧:正式版/补贴 徽章 + 锁 + 倍数(2026-08-06 立,2026-11-23 摘除会员折扣徽章) */}
        <ModelTierTags opt={opt} />
        {/* 2026-12-14 立:名称独占一行,流式/工具/上下文等细节收进详情按钮,
            避免每行都挂一条灰色说明;点按钮才展开全部能力与价格。 */}
        <Button
          type="button"
          size="icon-3xs"
          variant="ghost"
          className={cn(
            'shrink-0 rounded-md bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground',
            detailsOpen && 'bg-muted text-foreground',
          )}
          aria-label={detailsOpen ? t('modelDetailHide') : t('modelDetailShow')}
          aria-expanded={detailsOpen}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setDetailsOpen((open) => !open)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              e.stopPropagation()
              setDetailsOpen((open) => !open)
            }
          }}
        >
          <ChevronDown
            className={cn('h-3.5 w-3.5 transition-transform', detailsOpen && 'rotate-180')}
            aria-hidden
          />
        </Button>
      </div>
      {detailsOpen && <ModelDetailPanel opt={opt} showScope={platformIconFallback} />}
    </DropdownMenu.Item>
  )
}

/** 能力摘要行末尾追加真实单价(2026-11-13 立)。
 *  倍率只是官方对齐档位,横比模型必须看真实单价,否则会出现"倍率低但实际更贵"的误判。
 *  单价是 CNY 元/百万 token,统一走 formatCny 按展示币种换算。 */
function pricePerMillionText(opt: ModelOption): string | null {
  const inM = opt.inputPricePerMillion
  const outM = opt.outputPricePerMillion
  if (inM === undefined || outM === undefined) return null
  const fmt = (v: number) => formatCny(v, { digits: 2 })
  return inM === outM ? `${fmt(inM)}/M` : `${fmt(inM)}–${fmt(outM)}/M`
}

/**
 * 实测能力摘要行(2026-11-11 立):名称下方的 10px 灰色一行,
 * 三段 "流式 · 工具 · 长上下文" 用 ` · ` 分隔。
 * - 已验证段 text-muted-foreground,失败段 amber,未知段 muted-foreground/60
 * - 失败/未知段 title 优先展示后端错误,否则固定说明(尚未实测/实测未通过)
 * - capsVerified 整体缺失时仍显示三段问号,保证所有行结构一致
 * - 号池预设模型末尾追加真实单价(元/百万 token,2026-11-13)
 */
export function ModelCapsSummary({
  opt,
  /** 仅 admin 平台视图显示号池/平台名与通道数；普通用户只看模型能力与价格 */
  showScope = false,
}: {
  opt: ModelOption
  showScope?: boolean
}) {
  const t = useTranslations('chat')
  const segments = buildCapabilitySegments(opt, {
    stream: t('capStream'),
    tools: t('capTools'),
    context: t('capContext'),
  })
  // 后端可能追加分段错误字段(类型未固定声明),存在即优先展示
  const caps = opt.capsVerified as
    (CapsVerified & { tools_error?: string; context_error?: string }) | undefined
  const priceText = pricePerMillionText(opt)
  // 2026-12-03:一行一模型后,行内必须能看出这条走哪档/几个端口,否则用户不知道
  // 「我的号池」和「平台+运营池」切换后选中项到底接到哪。
  const scopeLabel =
    showScope && opt.channel === 'pool'
      ? opt.poolScope === 'personal'
        ? t('modelPoolPersonal')
        : t('modelPoolOps')
      : null
  const routeCount = opt.routeCount ?? opt.routes?.length ?? 1
  return (
    <span className="flex min-w-0 items-center overflow-hidden whitespace-nowrap text-size-badge leading-tight">
      {scopeLabel && (
        <>
          <span className="shrink-0 font-medium text-foreground/70">{scopeLabel}</span>
          <span aria-hidden className="px-0.5 text-muted-foreground/40">
            ·
          </span>
        </>
      )}
      {showScope && routeCount > 1 && (
        <>
          <span className="shrink-0 font-medium text-foreground/70">
            {t('modelRouteCount', { count: routeCount })}
          </span>
          <span aria-hidden className="px-0.5 text-muted-foreground/40">
            ·
          </span>
        </>
      )}
      {segments.map((seg, index) => {
        const title =
          seg.state === 'ok'
            ? undefined
            : (seg.key === 'tools'
                ? caps?.tools_error
                : seg.key === 'context'
                  ? caps?.context_error
                  : undefined) ||
              opt.healthError ||
              t(seg.state === 'fail' ? 'capFailHint' : 'capUnknownHint')
        return (
          <span key={seg.key} className="flex min-w-0 items-center">
            {index > 0 && (
              <span aria-hidden className="px-0.5 text-muted-foreground/40">
                ·
              </span>
            )}
            <span
              title={title}
              className={cn(
                'truncate',
                seg.state === 'ok' && 'text-muted-foreground',
                seg.state === 'fail' && 'text-amber-600 dark:text-amber-500',
                seg.state === 'unknown' && 'text-muted-foreground/60',
              )}
            >
              {seg.text}
            </span>
          </span>
        )
      })}
      {priceText && (
        <>
          <span aria-hidden className="px-0.5 text-muted-foreground/40">
            ·
          </span>
          {/* 真实单价:横比模型以此为准,倍率只是官方对齐档位 */}
          <span className="shrink-0 text-muted-foreground" title={t('capPriceHint')}>
            {priceText}
          </span>
        </>
      )}
    </span>
  )
}

/**
 * 模型详情里的能力徽章(2026-12-14 立)。
 *
 * 把原来名称下方那排「流式 · 工具 · 上下文」文本改成和「视觉」同形的徽章,
 * 折叠在详情按钮里;状态色沿用原摘要行的口径。
 */
function ModelCapsBadges({ opt }: { opt: ModelOption }) {
  const t = useTranslations('chat')
  const segments = buildCapabilitySegments(opt, {
    stream: t('capStream'),
    tools: t('capTools'),
    context: t('capContext'),
  })
  const priceText = pricePerMillionText(opt)
  return (
    <div className="flex flex-wrap items-center gap-1">
      {segments.map((seg) => (
        <span
          key={seg.key}
          className={cn(
            'inline-flex shrink-0 items-center rounded-md border px-1 py-px text-size-badge font-medium leading-tight',
            seg.state === 'ok' && 'border-border bg-background/60 text-muted-foreground',
            seg.state === 'fail' &&
              'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
            seg.state === 'unknown' && 'border-dashed border-border/70 text-muted-foreground/60',
          )}
        >
          {seg.text}
        </span>
      ))}
      {priceText && (
        <span className="inline-flex shrink-0 items-center rounded-md bg-muted px-1 py-px text-size-badge font-medium leading-tight text-muted-foreground">
          {priceText}
        </span>
      )}
    </div>
  )
}

/** 模型详情面板:点名称右侧的箭头展开,把能力、上下文、价格、接入档一次看全。 */
function ModelDetailPanel({ opt, showScope }: { opt: ModelOption; showScope: boolean }) {
  const t = useTranslations('chat')
  const caps = opt.capabilities
  const routeCount = opt.routeCount ?? opt.routes?.length ?? 1
  const scopeLabel =
    showScope && opt.channel === 'pool'
      ? opt.poolScope === 'personal'
        ? t('modelPoolPersonal')
        : t('modelPoolOps')
      : null
  return (
    <div
      className="mt-1.5 w-full space-y-1.5 rounded-md bg-muted/40 px-2 py-1.5"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
    >
      <ModelCapsBadges opt={opt} />
      <div className="flex flex-wrap items-center gap-1">
        {CAP_FILTER_ITEMS.filter((item) => item.key !== 'tools').map(({ key, labelKey }) => {
          const on = caps?.[key] === true
          return (
            <span
              key={key}
              className={cn(
                'inline-flex shrink-0 items-center rounded-md border px-1 py-px text-size-badge font-medium leading-tight',
                on
                  ? 'border-violet-500/30 bg-violet-500/15 text-violet-700 dark:text-violet-300'
                  : 'border-dashed border-border/70 text-muted-foreground/50',
              )}
            >
              {t(labelKey)}
            </span>
          )
        })}
      </div>
      {showScope && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-size-badge text-muted-foreground/70">
          {scopeLabel ? <span>{scopeLabel}</span> : null}
          {routeCount > 1 ? <span>{t('modelRouteCount', { count: routeCount })}</span> : null}
          <span className="min-w-0 truncate">ID: {opt.value}</span>
        </div>
      )}
      {opt.healthError ? (
        <div className="break-words text-size-badge text-destructive">{opt.healthError}</div>
      ) : null}
    </div>
  )
}

/** 用途分类徽章(对话类不显示,避免"对话"标签满屏刷屏;
 *  2026-11-21 起默认区也用它标注图像/视频/语音/OCR 等非对话用途) */
function ModelCategoryBadge({ category }: { category?: ModelUsageCategory }) {
  const t = useTranslations('chat')
  const cat = normalizeCategory(category)
  if (cat === 'chat') return null
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-md px-1 py-px text-size-badge font-medium leading-tight',
        'bg-sky-500/15 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
      )}
    >
      {t(MODEL_CATEGORY_META[cat].labelKey)}
    </span>
  )
}

/** 能力徽章(2026-09-19 D23 立,紫色系与用途分类天蓝徽章区分)
 *  只展示区分度高的 vision/fim —— reasoning/tools 在 latest 对话模型上几乎恒真,
 *  行内常显等于刷屏,它们只参与历史区能力过滤。 */
const MODEL_CAP_BADGES: Array<{ key: ModelCapabilityKey; labelKey: string }> = [
  { key: 'vision', labelKey: 'modelCapVision' },
  { key: 'fim', labelKey: 'modelCapFim' },
]

function ModelCapBadges({ capabilities }: { capabilities?: ModelOption['capabilities'] }) {
  const t = useTranslations('chat')
  if (!capabilities) return null
  return (
    <>
      {MODEL_CAP_BADGES.map(({ key, labelKey }) =>
        capabilities[key] === true ? (
          <span
            key={key}
            className={cn(
              'inline-flex shrink-0 items-center rounded-md px-1 py-px text-size-badge font-medium leading-tight',
              'bg-violet-500/15 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300',
            )}
          >
            {t(labelKey)}
          </span>
        ) : null,
      )}
    </>
  )
}

/** 历史模型区能力过滤 chips(2026-09-19 D23 立):与搜索框组合使用,多项 AND */
const CAP_FILTER_ITEMS: Array<{ key: ModelCapabilityKey; labelKey: string }> = [
  { key: 'vision', labelKey: 'modelCapVision' },
  { key: 'reasoning', labelKey: 'modelCapReasoning' },
  { key: 'tools', labelKey: 'modelCapTools' },
  { key: 'fim', labelKey: 'modelCapFim' },
]

/** 厂商分组:label = 归并后的展示键,vendor = 组内首个原始 code(图标/健康点按它取) */
interface VendorGroup {
  label: string
  vendor: string
  items: ModelOption[]
}

/** 按厂商分组模型
 *  2026-11-18 立:分组键改用 vendorGroupKey —— 同一品牌的不同接入 code
 *  (账号池的 workbuddy 与平台目录的 workbuddy_relay)必须合成一组,否则用户会看到
 *  两个同名分组,其中一个还带着内部 `_relay` 串。
 *  2026-11-21 立(用户定档「保持平台一级、组内按用途排序」):组内条目按用途顺序排
 *  (对话 → 视觉 → 语音 → 图像…),同类再按代次/名称 —— 排序口径直接复用
 *  `groupByCategory`,不再另写一份。 */
function groupByVendor(options: ModelOption[]): VendorGroup[] {
  const map = new Map<string, VendorGroup>()
  for (const opt of options) {
    const vendor = opt.vendor ?? inferVendor(opt.value) ?? 'other'
    const label = vendorGroupKey(vendor)
    const group = map.get(label)
    if (group) group.items.push(opt)
    else map.set(label, { label, vendor, items: [opt] })
  }
  const order = Object.keys(VENDOR_LABEL)
  return Array.from(map.values())
    .map((group) => ({ ...group, items: sortByCategoryOrder(group.items) }))
    .sort((a, b) => {
      const ia = order.indexOf(a.vendor)
      const ib = order.indexOf(b.vendor)
      if (ia === -1 && ib === -1) return a.label.localeCompare(b.label)
      if (ia === -1) return 1
      if (ib === -1) return -1
      return ia - ib
    })
}

/** 模型行右侧:倍数 + 徽章 + 锁(2026-08-06 立,workbuddy 风格)
 *  顺序:[official tag] [subsidy tag] [lock?] [multiplier] */
function ModelTierTags({ opt }: { opt: ModelOption }) {
  const t = useTranslations('chat')
  const value = opt.pointsMultiplier
  return (
    <div className="flex shrink-0 items-center gap-1">
      {/* 正式版(灰色徽章) */}
      {opt.isOfficial && !opt.subsidy && (
        <span
          className={cn(
            'inline-flex items-center rounded-md px-1 py-px text-size-badge font-medium leading-tight',
            'bg-muted text-muted-foreground',
          )}
          aria-label={t('modelTagOfficial')}
        >
          {t('modelTagOfficial')}
        </span>
      )}
      {/* 专属补贴(橙红徽章) */}
      {opt.subsidy && (
        <span
          className={cn(
            'inline-flex items-center rounded-md px-1 py-px text-size-badge font-medium leading-tight',
            'bg-orange-500/15 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400',
          )}
          aria-label={t('modelTagSubsidy')}
        >
          {t('modelTagSubsidy')}
        </span>
      )}
      {/* 锁定(锁图标) */}
      {opt.locked && (
        <Lock
          className="h-3 w-3 shrink-0 text-muted-foreground"
          aria-label={t('modelLockedHint')}
        />
      )}
      {/* 倍数(右对齐灰色文本) */}
      {value !== undefined && (
        <span
          className={cn(
            'shrink-0 text-size-caption tabular-nums',
            value === 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground',
          )}
        >
          {value === 0 ? t('modelFree') : `${formatMultiplier(value)}x`}
        </span>
      )}
    </div>
  )
}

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
      label: m.label,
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
function seedOptions(): ModelOption[] {
  return applyUnavailable(createSeedOptions(), readCachedUnavailable())
}

/** 选中值是否还在目录里:真实句柄、聚合裸名、行内任一通道都算 —— 跨端口发送用的是裸名。 */
function optionListContainsValue(options: ModelOption[], value: string): boolean {
  return options.some(
    (opt) =>
      opt.value === value ||
      opt.bareModel === value ||
      opt.routes?.some((route) => route.id === value || route.bareModel === value),
  )
}

/** 当前选中项消失时的兜底:「我的号池」档必须留在个人号池,不能悄悄跳回平台 auto。 */
function replacementForScope(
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
    const label = formatModelDisplayLabel(m.name, m.id)
    // 号池同步偶尔把上游的占位行(0/3/5/9)当成模型名带进来;纯数字不是可读模型名,
    // 不进入选择器,避免用户看到一排没有品牌也没有语义的“空壳”。
    if (/^\d{1,3}$/.test(label.trim())) continue
    const routes =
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
              points_multiplier: m.points_multiplier,
              inputPricePerMillion: m.inputPricePerMillion,
              outputPricePerMillion: m.outputPricePerMillion,
            },
          ]
    for (const route of routes) {
      const channel = route.channel ?? m.channel ?? 'platform'
      const poolScope = route.pool_scope
      const routeTier = typeof route.points_multiplier === 'number' ? route.points_multiplier : tier
      // 2026-12-03:provider 进键 —— 同一裸模型名会同时挂在多个反代端口,
      // 只按 id 去重会把其余端口吃掉,后台跨端口切换就无从选起。
      const dedupeKey = `${channel}|${poolScope ?? ''}|${route.provider || m.provider || ''}|${route.id}`
      merged.set(dedupeKey, {
        value: route.id,
        // 2026-12-03 修:媒体/限流档的隐藏判据读 opt.id;不落 id 会让
        // isSelectableChatModel(category,tier,opt.id) 的媒体段整段跳过,
        // 视频/图像/限流档就会漏进默认列表。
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
        locked: known.locked ?? routeTier > 30,
        // 2026-08-29 立:后端 model_catalog 产出的分类字段,驱动"默认展示 vs 历史模型折叠"
        category: normalizeCategory(m.category),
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
  return Array.from(merged.values())
}

/**
 * vendor 是否视为"已配置/有配额"(降级列表过滤 + ⚠/✅ 徽章判定用)
 *  - 后端内置免费 provider(无需配置 key)直接豁免
 *  - 其余:vendor 映射到平台模板且模板在已配置集合内 */
function isConfiguredVendor(vendor: string | undefined, codes: Set<string>): boolean {
  if (!vendor) return false
  if (BACKEND_BUILTIN_FREE_CODES.includes(vendor)) return true
  const code = providerToTemplateCode(vendor)
  return code !== null && codes.has(code)
}

export function ModelSelector({
  value,
  onChange,
  disabled,
  label,
  autoResolvedModel,
  header,
  footer,
  menuOpen: controlledMenuOpen,
  onMenuOpenChange,
}: ModelSelectorProps) {
  const t = useTranslations('chat')
  const router = useRouter()
  // 2026-08-14:未登录/无 token 不拉取鉴权接口,消除 dev overlay 401 噪音(models/providers-health/configs 均为 auth-gated)。
  // 依赖 token 而非仅 isAuthenticated:刷新后 store hydrate 先恢复 isAuthenticated=true,但 accessToken 需 bootstrap
  // refresh 完成后才写入——此时发请求必 401。短路后等 bootstrap setToken → token 变化 → effect 重跑 → 200。
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const token = useAuthStore((s) => s.token)
  // 2026-12-03:平台名只给管理员看;普通用户只看统一模型名 + 用途分组。
  const isAdmin = useAuthStore((s) => (s.user?.roleId ?? 0) >= 1)
  const authedWithToken = isAuthenticated && !!token
  const [options, setOptions] = React.useState<ModelOption[]>(seedOptions)
  const [loading, setLoading] = React.useState(true)
  // 2026-11-07 立:手动"刷新模型状态"期间按钮转圈并轮询后端进度
  const [refreshingModels, setRefreshingModels] = React.useState(false)
  const [healthByVendor, setHealthByVendor] = React.useState<Record<string, ProviderHealth>>({})

  // 拉取用户已保存的 LLM 配置
  const { data: cfgData } = useQuery({
    queryKey: ['user-llm-configs'],
    queryFn: () => fetchConfigs(),
    retry: false,
    throwOnError: false,
    staleTime: 60_000,
    enabled: authedWithToken,
  })
  // 2026-08-27 修复:configuredTemplateCodes 只含"用户真实配置 + 后端内置免费",
  // 不再全量注入 PRESET_TEMPLATE_CODES(否则所有预置模板厂商都绕过配额过滤,
  // "无配额模型不显示"失效——openai/anthropic 等未配 key 的模型也会被展示)。
  const configuredTemplateCodes = React.useMemo(() => {
    const set = new Set<string>()
    const list = cfgData?.list ?? []
    for (const c of list) {
      if (c.enabled || c.isBuiltin) set.add(c.providerCode)
    }
    // 后端内置免费 provider(无需用户配置 API Key 即视为有配额)
    for (const code of BACKEND_BUILTIN_FREE_CODES) {
      set.add(code)
    }
    return set
  }, [cfgData])

  // 2026-08-27 修复:已登录且 /llm/models 成功返回非空时,options 只保留后端
  // 过滤后的模型(可用+有配额),不再混入 FALLBACK/DEMO 硬编码模型;
  // API 空/失败才降级 FALLBACK+DEMO(由 grouped 按 configuredTemplateCodes 过滤)。
  const [useApiOnly, setUseApiOnly] = React.useState(false)
  // effect 依赖仅 authedWithToken,当前选中值经 ref 读取,避免切换模型触发重复拉取
  const valueRef = React.useRef(value)
  valueRef.current = value
  // 异步回调(刷新/重拉列表)里读最新的 onChange;
  // 宿主传入的 onChange 多为内联箭头函数,若放进依赖会导致 effect 反复重跑。
  const onChangeRef = React.useRef(onChange)
  onChangeRef.current = onChange

  React.useEffect(() => {
    if (!authedWithToken) {
      // 登出/未登录:回到初始演示态并**结束加载态**。原实现停在 loading=true ⇒ 按钮
      // 永远转圈且点不开,访客连当前模型名都读不到,看起来像坏了。
      // 重置为 seed 档即可满足"不残留上一会话的 API 模型列表",无需用 loading 代替禁用。
      setOptions(seedOptions())
      setUseApiOnly(false)
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    // 2026-12-02 统一目录:平台 + 号池在服务端合并成一份清单,选择器只拉这一个接口。
    fetchChatModelCatalog()
      .then((catalog) => {
        if (cancelled) return
        const models = catalog.models
        if (models.length === 0) {
          // API 空/失败:恢复 FALLBACK + DEMO 降级列表(由 grouped 按真实配置过滤)
          setUseApiOnly(false)
          setOptions(seedOptions())
          return
        }
        // 2026-08-27:API 成功(后端已按可用性+配额过滤)→ 只展示后端返回的模型。
        // 2026-11-07:映射逻辑抽到 buildOptionsFromApi,手动刷新复用同一套。
        // 2026-12-02:号池行也由统一目录带 channel 下发,不再单独合并/登记。
        const next = buildOptionsFromApi(models)
        setOptions(next)
        setUseApiOnly(true)
        // 当前选中模型已不可用(不在 API 列表)→ 自动切回 auto,避免 trigger 指向死模型
        if (
          valueRef.current !== AUTO_OPTION.value &&
          !optionListContainsValue(next, valueRef.current)
        ) {
          const scope = useChatStore.getState().currentPoolScope
          const replacement = replacementForScope(next, scope)
          if (replacement) {
            onChangeRef.current(replacement.value, replacement.channel, replacement.poolScope)
          } else {
            onChangeRef.current(AUTO_OPTION.value)
          }
        }
      })
      .catch(() => {
        // 静默:恢复 FALLBACK + DEMO 降级列表
        if (cancelled) return
        setUseApiOnly(false)
        setOptions(seedOptions())
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [authedWithToken])

  // mount 时拉取 provider 健康状态
  React.useEffect(() => {
    if (!authedWithToken) return
    let cancelled = false
    fetchProvidersHealth()
      .then((list) => {
        if (cancelled) return
        const map: Record<string, ProviderHealth> = {}
        for (const h of list) map[h.provider] = h
        if (!cancelled) setHealthByVendor(map)
      })
      .catch(() => {
        // 静默
      })
    return () => {
      cancelled = true
    }
  }, [authedWithToken])

  /** 重拉模型列表(手动刷新 / 打开菜单节流复用) */
  const reloadModels = React.useCallback(async () => {
    try {
      const catalog = await fetchChatModelCatalog()
      if (catalog.models.length === 0) return
      const next = buildOptionsFromApi(catalog.models)
      setOptions(next)
      setUseApiOnly(true)
      // 刷新后当前模型若已被判死 → 自动切回 auto
      if (
        valueRef.current !== AUTO_OPTION.value &&
        !optionListContainsValue(next, valueRef.current)
      ) {
        const scope = useChatStore.getState().currentPoolScope
        const replacement = replacementForScope(next, scope)
        if (replacement) {
          onChangeRef.current(replacement.value, replacement.channel, replacement.poolScope)
        } else {
          onChangeRef.current(AUTO_OPTION.value)
        }
      }
    } catch {
      // 静默:保留当前列表
    }
  }, [])

  const reloadProvidersHealth = React.useCallback(async () => {
    try {
      const list = await fetchProvidersHealth()
      const map: Record<string, ProviderHealth> = {}
      for (const h of list) map[h.provider] = h
      setHealthByVendor(map)
    } catch {
      // 静默
    }
  }, [])

  /**
   * 手动刷新模型可用性(2026-11-07 立):
   * 触发后端逐模型复测 → 轮询进度 → 重拉列表。探测是异步的,
   * 最多等 4 分钟;超时也重拉一次,剩余进度由后端继续跑完。
   */
  const refreshModels = React.useCallback(async () => {
    if (refreshingModels) return
    setRefreshingModels(true)
    try {
      const started = await triggerModelHealthRefresh()
      if (started) {
        // 全量探测最坏耗时 ≈ 457 × 20s ÷ 8 并发 ≈ 19 分钟,等待上限必须覆盖该场景;
        // 正常网络下通常 1~2 分钟完成,status.running 变 false 即提前退出。
        const deadline = Date.now() + 1_200_000
        while (Date.now() < deadline) {
          await new Promise((r) => setTimeout(r, 1500))
          const status = await fetchModelHealthRefreshStatus()
          if (!status || !status.running) break
        }
      }
      await reloadModels()
      await reloadProvidersHealth()
    } catch {
      // 静默:失败时保留原列表
    } finally {
      setRefreshingModels(false)
    }
  }, [refreshingModels, reloadModels, reloadProvidersHealth])

  const isAuto = value === AUTO_OPTION.value
  // 2026-12-03:归属档由 store 持有(发送链路与选择器共用同一份),切换键直接改它。
  const storedPoolScope = useChatStore((s) => s.currentPoolScope) as ModelPoolScope
  // 普通用户只有一套统一模型目录：强制运营档，并隐藏「我的号池 / 智汇AI」来源切换。
  // 平台名/来源档只属于 admin，普通用户不再感知任何接入平台。
  const poolScope: ModelPoolScope = isAdmin ? storedPoolScope : 'ops'
  React.useEffect(() => {
    if (!isAdmin && storedPoolScope !== 'ops') useChatStore.getState().setPoolScope('ops')
  }, [isAdmin, storedPoolScope])
  const scopeRoutes = React.useMemo(
    () => filterRoutesByScope(options, poolScope),
    [options, poolScope],
  )
  const displayOptions = React.useMemo(
    () => groupModelRoutes(scopeRoutes, poolScope),
    [scopeRoutes, poolScope],
  )
  // 持久化的「我的号池」可能在换账号/号池掉线后已无任何个人通道;不能把选择器
  // 停在个人档后只剩空表 —— 自动收回运营档,并把当前模型按身份迁到运营档首项。
  React.useEffect(() => {
    // 只对真实 API 目录做收档;首帧 fallback 列表没有号池通道,不能据此把持久化个人档清掉。
    if (!useApiOnly || poolScope !== 'personal' || hasPersonalPoolRoutes(options)) return
    useChatStore.getState().setPoolScope('ops')
    if (value === AUTO_OPTION.value) {
      onChangeRef.current(AUTO_OPTION.value, 'platform', 'ops')
      return
    }
    const nextGroups = groupModelRoutes(filterRoutesByScope(options, 'ops'), 'ops')
    const activeModel = options.find((opt) => opt.value === value || opt.bareModel === value)
    const keep =
      (activeModel ? nextGroups.find((m) => m.modelKey === activeModel.modelKey) : undefined) ??
      nextGroups.find((m) => m.value === value) ??
      nextGroups[0]
    if (keep) onChangeRef.current(keep.value, keep.channel, 'ops')
    else onChangeRef.current(AUTO_OPTION.value, 'platform', 'ops')
  }, [options, poolScope, value, useApiOnly])
  const current = React.useMemo(
    () =>
      isAuto
        ? AUTO_OPTION
        : displayOptions.find(
            (m) =>
              m.value === value ||
              m.bareModel === value ||
              m.routes?.some((route) => route.id === value || route.bareModel === value),
          ),
    [displayOptions, value, isAuto],
  )
  // 普通用户触发器也只露模型品牌图标;平台图标只在管理员视图里作为兜底。
  const currentIconVendor = current ? modelIconVendorOf(current, isAdmin) : undefined
  // 2026-11-11 用户要求:auto 模式下 trigger 显示「当前对话实际用的模型」而非「自动」——
  // auto 是路由模式没有固定名字,但对话里已经跑过一轮,真实模型由宿主(autoResolvedModel)传入,
  // 与最小化 FAB 图标同一信号源(消息 model → usage 真实计费模型 → 选择器)。
  const autoResolved =
    isAuto && autoResolvedModel && autoResolvedModel !== 'auto' ? autoResolvedModel : null
  const resolvedMeta = React.useMemo(() => {
    if (!autoResolved) return null
    const opt = options.find((o) => o.value === autoResolved)
    if (opt) {
      return {
        label: opt.label,
        vendor: modelIconVendorOf(opt, isAdmin),
        iconUrl: opt.iconUrl,
      }
    }
    return {
      label: autoResolved,
      vendor: inferVendor(autoResolved),
      iconUrl: undefined,
    }
  }, [autoResolved, options, isAdmin])
  // 2026-08-29 立:默认区(最新最强)/ 历史模型区(过时版本 + 专用模型)
  // 2026-12-03:先按归属档过滤路线,再分代次,最后按模型键聚成一行 —— 同一模型多端口
  // 只在行内展开通道,不再在列表里重名多条。
  const { primary: primaryRoutes, archived: archivedRoutes } = React.useMemo(
    () => splitByTier(scopeRoutes),
    [scopeRoutes],
  )
  const primary = React.useMemo(
    () => groupModelRoutes(primaryRoutes, poolScope),
    [primaryRoutes, poolScope],
  )
  const archived = React.useMemo(
    () => groupModelRoutes(archivedRoutes, poolScope),
    [archivedRoutes, poolScope],
  )
  const [showHistory, setShowHistory] = React.useState(false)
  const [historyQuery, setHistoryQuery] = React.useState('')
  // 2026-09-19 D23 立:历史模型区能力过滤(视觉/推理/工具/补全)。
  // 空集 = 不过滤;多项之间 AND(所有激活能力都为 true 才保留)。
  const [capFilter, setCapFilter] = React.useState<Set<ModelCapabilityKey>>(() => new Set())

  const toggleCapFilter = React.useCallback((key: ModelCapabilityKey) => {
    setCapFilter((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  // ── 反代平台(厂商分组)折叠态(2026-11-21 立)────────────────────────────
  // 组键 = i18n key / 厂商 code(与语言无关);默认空集 = 全部展开,与改动前一致。
  // 挂在 localStorage 是为了"这次收起的平台下次打开也别再铺一脸",只影响本机。
  const [collapsedVendors, setCollapsedVendors] = React.useState<Set<string>>(() => new Set())
  const collapsedVendorsRef = React.useRef(collapsedVendors)
  collapsedVendorsRef.current = collapsedVendors

  // 挂载后再读:渲染期读会与 SSR 首屏不一致(服务端没有本机存储)。
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const stored = parseCollapsedVendors(
        window.localStorage.getItem(MODEL_SELECTOR_COLLAPSED_VENDORS_STORAGE_KEY),
      )
      if (stored.size > 0) setCollapsedVendors(stored)
    } catch {
      // 存储不可用(隐私模式 / 配额满):保持全部展开
    }
  }, [])

  const toggleVendorCollapsed = React.useCallback((label: string) => {
    // 用 ref 读最新值:同一帧内连点两下也不会丢一次切换。
    const next = toggleCollapsedVendor(collapsedVendorsRef.current, label)
    collapsedVendorsRef.current = next
    setCollapsedVendors(next)
    try {
      window.localStorage.setItem(
        MODEL_SELECTOR_COLLAPSED_VENDORS_STORAGE_KEY,
        serializeCollapsedVendors(next),
      )
    } catch {
      // 写不进去只影响"下次还记得",本次交互不受影响
    }
  }, [])

  /**
   * 派生展开态:默认列表为空时强制展开历史模型。
   * 后端 model_tier 字段是可选的,老后端 / 缓存数据缺失时若整批被判成非 latest,
   * 用户会看到空列表以为功能坏了 —— 这是不可接受的失败态,故用派生值兜底。
   * 用户仍可手动收起(toggle 走 setShowHistory(!historyExpanded))。
   */
  const historyExpanded = showHistory || (primary.length === 0 && archived.length > 0)

  /** 历史模型区:搜索过滤 + 能力过滤 + 按用途分类分组 */
  const archivedGroups = React.useMemo(() => {
    const q = historyQuery.trim().toLowerCase()
    let filtered = q
      ? archived.filter(
          (o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q),
        )
      : archived
    // D23:搜索之后再按激活能力过滤(AND 语义),capabilities 缺失的模型不误藏
    filtered = filterByCapabilities(filtered, Array.from(capFilter))
    return groupByCategory(filtered)
  }, [archived, historyQuery, capFilter])

  const groupedByVendor = React.useMemo(() => {
    const all = groupByVendor(primary)
    // 2026-08-27 修复:API 成功路径(options=后端过滤后模型)直接展示,
    // 不再做前端配置过滤——后端 /llm/models 已保证"可用且有配额",
    // 再按 configuredTemplateCodes 过滤会误伤 agnes 等无平台模板的真实可用模型。
    if (useApiOnly) return all
    // 降级路径(FALLBACK/DEMO):没有配额(未配置)的模型不显示在可选择列表里。
    // 过滤条件:配置已加载且非空才过滤(未登录/加载中显示全部,避免列表空白);
    // 例外:当前选中的模型保留显示(trigger 与列表不一致会误导,切换后自然消失)。
    if (cfgData === undefined || configuredTemplateCodes.size === 0) return all
    const filtered: VendorGroup[] = []
    for (const group of all) {
      const visible = group.items.filter((opt) => {
        if (opt.value === value) return true // 当前选中保留
        // 与 ⚠ 徽章判断一致:内置免费 provider 直接豁免;
        // vendor 无对应模板(code null)或模板未配置 → 无配额,隐藏
        return isConfiguredVendor(opt.vendor, configuredTemplateCodes)
      })
      if (visible.length > 0) filtered.push({ ...group, items: visible })
    }
    return filtered
  }, [primary, cfgData, configuredTemplateCodes, value, useApiOnly])

  /**
   * 2026-12-03:管理员保留平台一级分组;普通用户抹掉平台边界,
   * 只按用途(对话/视觉/图像/视频…)分组。平台名是运营信息,不是用户选模型所需。
   */
  const displayGroups = React.useMemo<VendorGroup[]>(() => {
    if (isAdmin) {
      // 2026-12-03:号池聚合行默认把 vendor 归成 pool_ops(运营池),
      // 管理员要看真实平台名,必须用行内 provider(workbuddy/codearts/…)重分组;
      // 普通用户走下面的用途分组,不会看到任何平台名。
      return groupByVendor(
        groupedByVendor.flatMap((group) =>
          group.items.map((opt) => ({
            ...opt,
            vendor: opt.provider ?? opt.vendor ?? inferVendor(opt.value) ?? 'other',
          })),
        ),
      )
    }
    return groupByCategory(groupedByVendor.flatMap((group) => group.items)).map(
      ([category, items]) => ({
        label: category,
        vendor: '',
        items,
      }),
    )
  }, [groupedByVendor, isAdmin])

  // 2026-11-18 晚些(用户定档「所有模型必须实时验证」):撤销 2026-11-11 的
  // "未验证模型独立分组" —— 服务端已对每条下发真实核对结论,无证据的行整块不返回,
  // 所以此处不再需要抽离,各厂商组按原样渲染。

  // API 成功路径下后端已保证模型可用,直接视为已配置(避免 agnes 等误显示 ⚠/缺失 ✅)
  const currentConfigured = useApiOnly
    ? true
    : isConfiguredVendor(current?.vendor, configuredTemplateCodes)
  const showConfigBadge = cfgData !== undefined

  // D117 /model 斜杠命令(2026-09-27):程序化打开选择器。
  // Radix DropdownMenu 受控 open,trigger 常驻 DOM ⇒ 程序化置 true 时
  // content 仍以 trigger 为锚定位,无需额外坐标。
  const [internalMenuOpen, setInternalMenuOpen] = React.useState(false)
  const menuOpen = controlledMenuOpen ?? internalMenuOpen
  const setMenuOpen = React.useCallback(
    (next: boolean) => {
      setInternalMenuOpen(next)
      onMenuOpenChange?.(next)
    },
    [onMenuOpenChange],
  )
  // 打开菜单时节流重拉(60s):重新打开能看到最新可用列表,又不至于每次都打接口
  const lastMenuReloadRef = React.useRef(0)
  React.useEffect(() => {
    if (!menuOpen || !authedWithToken) return
    if (Date.now() - lastMenuReloadRef.current < 60_000) return
    lastMenuReloadRef.current = Date.now()
    void reloadModels()
  }, [menuOpen, authedWithToken, reloadModels])
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    const onOpen = () => setMenuOpen(true)
    window.addEventListener('ihui:model-selector:open', onOpen)
    return () => window.removeEventListener('ihui:model-selector:open', onOpen)
  }, [setMenuOpen])

  return (
    <DropdownMenu.Root open={menuOpen} onOpenChange={setMenuOpen}>
      <DropdownMenu.Trigger asChild>
        <Button
          variant="bare"
          size="sm"
          type="button"
          disabled={disabled || loading}
          aria-label={label}
          // 2026-11-11 用户定档:工具栏模型按钮去描边去底色(ghost 化),与「添加」等
          // 工具栏按钮同一视觉语言;hover 才出底色。
          className={cn(
            '',
            'inline-flex min-w-0 items-center gap-1 rounded-md px-2 text-body font-medium transition-colors',
            'hover:bg-accent focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-stroke-focus disabled:cursor-not-allowed disabled:opacity-60',
          )}
        >
          <BrandIconDeferred
            vendor={resolvedMeta?.vendor ?? currentIconVendor}
            iconUrl={resolvedMeta?.iconUrl ?? current?.iconUrl}
            size={16}
            className="shrink-0 text-muted-foreground"
          />
          {loading ? (
            <Loader2 className="model-selector-loading h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground" />
          ) : (
            // 2026-11-18 修覆盖图标回归:2026-11-11 摘掉 6rem 上限后,模型名在
            // globals.css「.ai-input-toolbar-actions > * 不压缩、只换行」护栏下无任何收敛
            // 机制,超长模型 ID 把触发钮撑爆、溢出盖住发送/停止图标(用户实测报告)。
            // 恢复显式上限但放宽到 max-w-40(160px):常见模型名空间够仍完整显示(保留
            // 2026-11-11 的意图),超长 ID 以省略号截断(全文可在下拉列表里看);
            // 窄容器由 465px 档 icon-only 降级兜底,两级都不再溢出。
            <span className="model-selector-text min-w-0 max-w-40 truncate">
              {resolvedMeta?.label ??
                (current ? (current.value === 'auto' ? t('modelAuto') : current.label) : value)}
            </span>
          )}
          {showConfigBadge && !loading && currentConfigured && (
            <CheckCircle2
              className="model-selector-badge h-3.5 w-3.5 shrink-0 text-emerald-500"
              aria-label={t('modelConfigured')}
            />
          )}
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          // 2026-11-16 立:与视口边缘留统一安全间距,避免菜单贴屏幕边缘
          collisionPadding={FLOATING_VIEWPORT_PADDING_PX}
          className={cn(
            'z-popover max-h-[60vh] w-fit max-w-[320px] overflow-y-auto rounded-lg border bg-card p-1 text-card-foreground shadow-elevation-md',
            ' [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-md [&::-webkit-scrollbar-thumb]:bg-muted-foreground/30',
          )}
        >
          {/* 2026-12-03 用户定档:号池归属切换键放最顶 —— 「我的号池」只用自己的账号;
              「平台+运营池」走平台官链 + 运营池共享号,不碰本人号。 */}
          <div className={cn('px-1 pb-1.5', !isAdmin && 'hidden')} aria-hidden={!isAdmin}>
            <div
              role="radiogroup"
              aria-label={t('modelScopeLabel')}
              className="flex items-center gap-0.5 rounded-md bg-muted p-0.5"
            >
              {(
                [
                  { value: 'personal' as const, label: t('modelScopePersonal') },
                  { value: 'ops' as const, label: t('modelScopePlatformOps') },
                ] as const
              ).map((item) => {
                const active = poolScope === item.value
                const disabled = item.value === 'personal' && !hasPersonalPoolRoutes(options)
                return (
                  <TapTarget
                    key={item.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    disabled={disabled}
                    title={disabled ? t('modelScopePersonalEmpty') : undefined}
                    onClick={() => {
                      if (disabled || active) return
                      const nextRoutes = filterRoutesByScope(options, item.value)
                      const nextGroups = groupModelRoutes(nextRoutes, item.value)
                      // 先按模型身份(modelKey)保留当前选中的模型 —— 切档后真实句柄会变
                      // (平台句柄 ↔ 号池句柄 ↔ 裸名),不能只按 value 字面比对。
                      const activeModel = isAuto
                        ? undefined
                        : displayOptions.find(
                            (g) =>
                              g.value === value ||
                              g.bareModel === value ||
                              g.routes?.some(
                                (route) => route.id === value || route.bareModel === value,
                              ),
                          )
                      const sameModel = activeModel
                        ? nextGroups.find((g) => g.modelKey === activeModel.modelKey)
                        : undefined
                      const keep =
                        sameModel ??
                        nextGroups.find(
                          (g) => g.value === value || g.routes?.some((route) => route.id === value),
                        ) ??
                        nextGroups[0]
                      if (keep) onChange(keep.value, keep.channel, item.value)
                      else onChange(AUTO_OPTION.value, 'platform', item.value)
                    }}
                    className={cn(
                      'flex-1 rounded px-2 py-1 text-size-badge font-medium transition-colors',
                      active
                        ? 'bg-card text-foreground shadow-elevation-sm'
                        : 'text-muted-foreground hover:text-foreground',
                      disabled && 'cursor-not-allowed opacity-40 hover:text-muted-foreground',
                    )}
                  >
                    {item.label}
                  </TapTarget>
                )
              })}
            </div>
            <p className="mt-1 px-0.5 text-size-badge leading-tight text-muted-foreground/80">
              {poolScope === 'personal' ? t('modelScopePersonalHint') : t('modelScopeOpsHint')}
            </p>
          </div>
          {/* 顶部扩展段(2026-11-20 用户定档):推理强度卡片不再压在最下面,置于来源档之后。 */}
          {header ? (
            <div className="px-1 pb-1.5 pt-0.5">
              {typeof header === 'function' ? header({ refreshModels, refreshingModels }) : header}
            </div>
          ) : null}
          {/* 自定义配置模型入口。2026-11-21:「刷新模型列表」不再单独占一行,已移植到顶部
              推理强度卡片头行那枚圆钮(用户定档);这里只留跳设置页的入口。 */}
          <DropdownMenu.Group>
            <DropdownMenu.Item
              onSelect={() => router.push('/settings/llm')}
              className={cn(
                'flex cursor-pointer select-none items-center gap-2 rounded-md px-2 py-1.5 text-body outline-none',
                'focus:bg-accent focus:text-accent-foreground',
                '[&>span]:translate-y-[var(--text-vcenter-offset)]',
              )}
            >
              <div className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                <Settings className="h-3.5 w-3.5" />
              </div>
              <span className="flex-1 truncate font-medium">{t('manageModels')}</span>
            </DropdownMenu.Item>
          </DropdownMenu.Group>
          {/* 自动选项:自动路由没有固定积分倍数,只显示纯文本「自动」+ 描述,
              不再挂任何展示小数(倍率只属于具体模型,且以后端 DB 值为准) */}
          <DropdownMenu.Group>
            <DropdownMenu.Item
              onSelect={() => onChange(AUTO_OPTION.value)}
              disabled={poolScope === 'personal'}
              title={poolScope === 'personal' ? t('modelScopeAutoDisabled') : undefined}
              className={cn(
                'flex cursor-pointer select-none items-center gap-2 rounded-md px-2 py-1.5 text-body outline-none',
                'focus:bg-accent focus:text-accent-foreground',
                '[&>span]:translate-y-[var(--text-vcenter-offset)]',
                poolScope === 'personal' && 'cursor-not-allowed opacity-40',
              )}
            >
              <Check
                className={cn(
                  'h-4 w-4 shrink-0',
                  value === AUTO_OPTION.value ? 'opacity-100' : 'opacity-0',
                )}
              />
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="flex-1 truncate font-medium">{t('modelAuto')}</span>
            </DropdownMenu.Item>
          </DropdownMenu.Group>
          {displayGroups.map(({ label, vendor, items }) => {
            // 管理员:平台展示名(命中映射走 i18n,未知厂商回退美化名);
            // 普通用户:vendor 为空,标题只用用途分类,平台名不出现在界面上。
            const groupName = vendor
              ? resolveVendorDisplayName(vendor, t)
              : t(MODEL_CATEGORY_META[label as ModelUsageCategory].labelKey)
            // 2026-11-21 立:每个反代平台可单独收起。收起时仍显示「当前选中的模型在这个组里」,
            // 免得用户以为当前模型消失了(trigger 上虽有名字,但这里给一眼可见的落点)。
            const collapsed = collapsedVendors.has(label)
            const activeInGroup =
              collapsed && value !== AUTO_OPTION.value
                ? items.find(
                    (opt) => opt.value === value || opt.routes?.some((route) => route.id === value),
                  )
                : undefined
            return (
              <DropdownMenu.Group key={label}>
                {/* 组标题改成可点击项:点一下展开/收起该组;管理员是平台组,普通用户是用途组。
                    aria-expanded 让读屏软件也知道当前是开还是合。 */}
                <DropdownMenu.Item
                  data-vendor-group={label}
                  data-vendor-collapsed={collapsed ? 'true' : 'false'}
                  aria-expanded={!collapsed}
                  onSelect={(e) => {
                    // preventDefault 阻止 Radix 选中后自动关单 —— 折叠是"留在菜单里继续挑"
                    e.preventDefault()
                    toggleVendorCollapsed(label)
                  }}
                  className={cn(
                    'flex cursor-pointer select-none items-center gap-1.5 rounded-md px-2 py-1.5 text-label font-semibold tracking-wide outline-none',
                    'text-muted-foreground focus:bg-accent focus:text-accent-foreground',
                  )}
                >
                  {isAdmin && vendor ? (
                    <BrandIconDeferred
                      vendor={vendor}
                      size={12}
                      className="shrink-0 text-muted-foreground"
                    />
                  ) : null}
                  <span className="min-w-0 shrink truncate">{groupName}</span>
                  {activeInGroup ? (
                    <span className="min-w-0 flex-1 truncate text-size-badge font-normal text-foreground/70">
                      · {activeInGroup.label}
                    </span>
                  ) : (
                    <span aria-hidden className="flex-1" />
                  )}
                  <span className="shrink-0 text-size-badge font-normal tabular-nums text-muted-foreground/80">
                    {items.length}
                  </span>
                  {isAdmin && vendor && healthByVendor[vendor] && (
                    <ProviderHealthDot health={healthByVendor[vendor]} count={items.length} />
                  )}
                  {collapsed ? (
                    <ChevronDown
                      className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                  ) : (
                    <ChevronUp className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                  )}
                </DropdownMenu.Item>
                {!collapsed &&
                  items.map((opt) => (
                    <ModelOptionRow
                      key={opt.value}
                      opt={opt}
                      active={
                        value !== AUTO_OPTION.value &&
                        (opt.value === value || Boolean(opt.routes?.some((r) => r.id === value)))
                      }
                      // API 成功路径下后端已过滤,不显示"未配置"⚠ 徽章
                      warning={
                        showConfigBadge &&
                        !useApiOnly &&
                        !isConfiguredVendor(opt.vendor, configuredTemplateCodes)
                      }
                      // 2026-11-21 立:默认区组内按用途排序后,非对话类要挂用途徽章
                      // (图像/视频/语音/OCR…);对话类沿用原口径不挂,避免满屏"对话"。
                      showCategory
                      platformIconFallback={isAdmin}
                      onSelect={() => onChange(opt.value, opt.channel, opt.poolScope)}
                    />
                  ))}
              </DropdownMenu.Group>
            )
          })}

          {/* 2026-11-18:原「未验证模型（N）」独立分组已撤销 —— 服务端不再下发无证据的行,
              此档在产品上不存在,不留空壳渲染分支。 */}

          {/* 2026-08-29 立:历史模型折叠区。默认收起,点开才显示过时版本与专用模型
              (嵌入/重排/语音/图像等),并按用途分类分组标注,避免上千个模型糊成一片。 */}
          {archived.length > 0 && (
            <DropdownMenu.Group>
              <DropdownMenu.Item
                onSelect={(e) => {
                  // preventDefault 阻止 Radix 选中后自动关闭菜单
                  e.preventDefault()
                  // 用派生值取反,保证"默认区为空被强制展开"时点一下也能收起
                  setShowHistory(!historyExpanded)
                  setHistoryQuery('')
                }}
                className={cn(
                  'flex cursor-pointer select-none items-center gap-2 rounded-md px-2 py-1.5 text-body outline-none',
                  'focus:bg-accent focus:text-accent-foreground',
                  '[&>span]:translate-y-[var(--text-vcenter-offset)]',
                )}
              >
                <History className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <span className="flex-1 truncate font-medium">{t('modelHistoryToggle')}</span>
                <span className="shrink-0 rounded-md bg-muted px-1 py-px text-size-badge tabular-nums text-muted-foreground">
                  {archived.length}
                </span>
                {historyExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                )}
              </DropdownMenu.Item>

              {historyExpanded && (
                <>
                  {/* 搜索框:历史模型可能上千个,没有搜索等于不可用。
                      onKeyDown stopPropagation 防止 Radix DropdownMenu 的
                      typeahead 键盘导航吃掉输入。 */}
                  <div className="px-2 py-1.5">
                    <SearchInput
                      value={historyQuery}
                      onChange={(e) => setHistoryQuery(e.target.value)}
                      onKeyDown={(e) => e.stopPropagation()}
                      placeholder={t('modelHistorySearch')}
                      aria-label={t('modelHistorySearch')}
                      size="sm"
                      wrapperClassName="w-full"
                    />
                  </div>
                  {/* 2026-09-19 D23 立:历史区能力过滤 chips,与搜索框组合使用,多项 AND;
                      未知 capabilities 的模型不受过滤影响(宁可多显示也不误藏) */}
                  <div className="flex flex-wrap gap-1 px-2 pb-1.5">
                    {CAP_FILTER_ITEMS.map(({ key, labelKey }) => {
                      const on = capFilter.has(key)
                      return (
                        <DropdownMenu.Item
                          key={key}
                          onSelect={(e) => {
                            // preventDefault 阻止 Radix 选中后自动关闭菜单
                            e.preventDefault()
                            toggleCapFilter(key)
                          }}
                          className={cn(
                            'inline-flex cursor-pointer select-none items-center rounded-md border px-1.5 py-0.5 text-size-caption font-medium outline-none',
                            'focus:bg-accent focus:text-accent-foreground',
                            on
                              ? 'border-violet-500/40 bg-violet-500/15 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300'
                              : 'border-border bg-muted/50 text-muted-foreground',
                          )}
                        >
                          {t(labelKey)}
                        </DropdownMenu.Item>
                      )
                    })}
                  </div>
                  {archivedGroups.length === 0 ? (
                    <div className="px-2 py-3 text-center text-label text-muted-foreground">
                      {t('modelHistoryEmpty')}
                    </div>
                  ) : (
                    archivedGroups.map(([cat, items]) => (
                      <DropdownMenu.Group key={cat}>
                        <DropdownMenu.Label
                          className={cn(
                            'flex items-center gap-1.5 bg-card px-2 py-1.5',
                            'text-label font-semibold tracking-wide text-muted-foreground',
                          )}
                        >
                          <span className="flex-1 truncate">
                            {t(MODEL_CATEGORY_META[cat].labelKey)}
                          </span>
                          <span className="shrink-0 tabular-nums">{items.length}</span>
                        </DropdownMenu.Label>
                        {items.map((opt) => (
                          <ModelOptionRow
                            key={opt.value}
                            opt={opt}
                            active={
                              value !== AUTO_OPTION.value &&
                              (opt.value === value ||
                                Boolean(opt.routes?.some((r) => r.id === value)))
                            }
                            warning={
                              showConfigBadge &&
                              !useApiOnly &&
                              !isConfiguredVendor(opt.vendor, configuredTemplateCodes)
                            }
                            showCategory
                            platformIconFallback={isAdmin}
                            onSelect={() => onChange(opt.value, opt.channel, opt.poolScope)}
                          />
                        ))}
                      </DropdownMenu.Group>
                    ))
                  )}
                </>
              )}
            </DropdownMenu.Group>
          )}
          {/* footer 扩展段(2026-09-30 底栏单行化):推理强度轴 + 采样参数等模型相关调参。
              非 DropdownMenu.Item 的普通节点:点击/键盘不会触发 Radix 自动关单,
              内部交互(档位切换/抽屉唤起)与弹层共存。 */}
          {footer ? <div className="mt-1 px-1 pb-1 pt-1.5">{footer}</div> : null}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

export default ModelSelector
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
