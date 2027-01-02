// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { ChevronDown, ChevronUp } from '@/components/icons/lucide-safe'
import * as React from 'react'
import {
  DropdownMenuLabel,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu'
import { FLOATING_VIEWPORT_PADDING_PX } from '@ihui/shared/ui/floating-layer-spec'
import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { Check, CheckCircle2, History, Settings, Sparkles } from 'lucide-react'
import { Loading, Button } from '@ihui/ui-react'
import { SearchInput } from '@ihui/ui-react/search-input'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { MODEL_CATEGORY_META } from '@ihui/shared'
import { useAuthStore } from '@/stores/auth'
import {
  fetchChatModelCatalog,
  fetchModelHealthRefreshStatus,
  fetchProvidersHealth,
  triggerModelHealthRefresh,
  type ProviderHealth,
  type SelectorModel,
} from '@/lib/models-api'
import { inferVendor } from '@/components/ai/vendor-infer'
import { resolveVendorDisplayName } from '@/components/chat/fallback-models'
import { fetchConfigs } from '@/lib/user-llm-configs'
import { BACKEND_BUILTIN_FREE_CODES } from '@/lib/llm-templates'
import {
  filterByCapabilities,
  formatModelDisplayLabel,
  groupByCategory,
  modelIconVendorOf,
  splitByTier,
  type ModelOption,
  type ModelCapabilityKey,
  type ModelUsageCategory,
} from '@/components/chat/model-tier-utils'
import {
  MODEL_SELECTOR_COLLAPSED_VENDORS_STORAGE_KEY,
  parseCollapsedVendors,
  platformVendorCollapseKey,
  serializeCollapsedVendors,
  toggleCollapsedVendor,
} from '@/components/chat/model-selector-collapse'
import {
  filterRoutesByScope,
  groupModelRoutes,
  hasPersonalPoolRoutes,
  isModelValueSendable,
  resolveSendableReplacement,
  type ModelPoolScope,
} from '@/components/chat/model-route-groups'
import { useChatStore } from '@/stores/chat'
import {
  BrandIconDeferred,
  ProviderHealthDot,
  ModelOptionRow,
  CAP_FILTER_ITEMS,
  type VendorGroup,
  groupByVendor,
} from './model-selector-parts'
import {
  optionListContainsValue,
  replacementForScope,
  buildOptionsFromApi,
  isConfiguredVendor,
} from './model-selector-options'
import { toggleSetValue } from '@ihui/shared/utils/toggle-set'
import { PromptPresetDialog, PromptPresetEntry } from './prompt-preset-dialog'

export { ModelCapsBadges } from './model-selector-parts'
export { buildOptionsFromApi } from './model-selector-options'

export type { ModelOption, ModelTier, ModelUsageCategory } from '@/components/chat/model-tier-utils'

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
  // 2027-01-01:选择器只展示真实探测健康的模型;初始不再塞未验证的硬编码 seed。
  const [options, setOptions] = React.useState<ModelOption[]>([])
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

  // 2026-08-27 修复:已登录且 /llm/models 成功返回时,options 只保留后端
  // 过滤后的模型(可用+有配额);2027-01-01 起不再在 API 空/失败时回退到
  // FALLBACK/DEMO 硬编码模型 —— 那些模型没经过真实探测,可能不可用。
  const [useApiOnly, setUseApiOnly] = React.useState(true)
  // effect 依赖仅 authedWithToken,当前选中值经 ref 读取,避免切换模型触发重复拉取
  const valueRef = React.useRef(value)
  valueRef.current = value
  // 异步回调(刷新/重拉列表)里读最新的 onChange;
  // 宿主传入的 onChange 多为内联箭头函数,若放进依赖会导致 effect 反复重跑。
  const onChangeRef = React.useRef(onChange)
  onChangeRef.current = onChange

  const applyCatalogModels = React.useCallback((models: SelectorModel[]) => {
    const next = buildOptionsFromApi(models)
    setOptions(next)
    setUseApiOnly(true)
    // 当前选中模型已不可用(不在健康目录)→ 自动切回 auto,避免 trigger 指向死模型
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
  }, [])

  React.useEffect(() => {
    if (!authedWithToken) {
      // 登出/未登录:不展示未验证的静态模型;已确认未登录才结束加载态,
      // 避免「持久化已登录 + accessToken 正在静默续期」的短暂窗口把空态误当成真实目录。
      setOptions([])
      setUseApiOnly(true)
      if (!isAuthenticated) setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    // 2026-12-02 统一目录:平台 + 号池在服务端合并成一份清单,选择器只拉这一个接口。
    fetchChatModelCatalog()
      .then((catalog) => {
        if (cancelled) return
        if (!catalog.ok) {
          // 请求失败:保持空清单(不拿硬编码模型冒充可用),当前选中切回 auto。
          setOptions([])
          setUseApiOnly(true)
          if (valueRef.current !== AUTO_OPTION.value) {
            onChangeRef.current(AUTO_OPTION.value)
          }
          return
        }
        // 成功(包括空目录):完全以后端健康白名单为准。
        // 2026-11-07:映射逻辑抽到 buildOptionsFromApi,手动刷新复用同一套。
        // 2026-12-02:号池行也由统一目录带 channel 下发,不再单独合并/登记。
        applyCatalogModels(catalog.models)
      })
      .catch(() => {
        // 静默:恢复空清单,不展示未验证模型
        if (cancelled) return
        setOptions([])
        setUseApiOnly(true)
        if (valueRef.current !== AUTO_OPTION.value) {
          onChangeRef.current(AUTO_OPTION.value)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [authedWithToken, isAuthenticated, applyCatalogModels])

  /** 重拉模型列表(手动刷新 / 打开菜单节流复用) */
  const reloadModels = React.useCallback(
    async (force = false) => {
      try {
        const catalog = await fetchChatModelCatalog(force)
        // 失败(网络/401)保留当前已验证列表;成功空目录也要覆盖并清空旧模型。
        if (!catalog.ok) return
        applyCatalogModels(catalog.models)
      } catch {
        // 静默:保留当前列表
      }
    },
    [applyCatalogModels],
  )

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
      await reloadModels(true)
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
  // 管理员：所有模型通道均归本人调度，个人/平台运维两档都展示全量目录（含平台 SwiftAPI 等）。
  const scopeRoutes = React.useMemo(
    () => filterRoutesByScope(options, poolScope, isAdmin),
    [options, poolScope, isAdmin],
  )
  const displayOptions = React.useMemo(
    () => groupModelRoutes(scopeRoutes, poolScope, isAdmin),
    [scopeRoutes, poolScope, isAdmin],
  )
  // 持久化的「我的号池」可能在换账号/号池掉线后已无任何个人通道;不能把选择器
  // 停在个人档后只剩空表 —— 自动收回运营档,并把当前模型按身份迁到运营档首项。
  React.useEffect(() => {
    // 只对真实 API 目录且非空时做收档;加载中或后端确实无健康模型时列表为空,
    // 不能据此把用户持久化的个人档清掉(目录恢复后个人通道会重新出现)。
    if (
      !useApiOnly ||
      poolScope !== 'personal' ||
      isAdmin ||
      options.length === 0 ||
      hasPersonalPoolRoutes(options)
    )
      return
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
  }, [options, poolScope, value, useApiOnly, isAdmin])
  // 2027-01-03 立:持久化的号池句柄可能只在另一个归属档存在(如 codearts/glm-5.4 归个人档,
  // 当前是运营档)—— 旧逻辑只看「目录里有没有这个 id」不校验当前档,trigger 仍显示它,发送却 409。
  // 目录加载完成后发现当前档不可发送 ⇒ 自动迁到同款模型当前档可用的真实句柄,没有则回自动选择。
  React.useEffect(() => {
    if (!useApiOnly || loading || options.length === 0) return
    if (value === AUTO_OPTION.value) return
    if (useChatStore.getState().currentModelChannel !== 'pool') return
    if (isModelValueSendable(options, value, poolScope)) return
    const replacement = resolveSendableReplacement(options, value, poolScope)
    if (replacement) {
      onChangeRef.current(replacement.value, replacement.channel, replacement.poolScope)
    } else {
      onChangeRef.current(AUTO_OPTION.value, 'platform', poolScope)
    }
  }, [options, value, poolScope, useApiOnly, loading])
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
  // 管理员「个人」档：同名模型若本人号池有可用通道，但持久化的当前句柄仍指向平台
  // （例如之前选过 swiftapi/...，或从「平台运维」切回「个人」），自动迁到本人号池首选路线，
  // 避免界面看着在个人档、发送时却继续扣平台额度。只有平台通道的模型保持不动。
  React.useEffect(() => {
    if (!useApiOnly || !isAdmin || poolScope !== 'personal' || isAuto) return
    if (!current || current.channel !== 'pool' || current.poolScope !== 'personal') return
    const state = useChatStore.getState()
    if (value === current.value && state.currentModelChannel === 'pool') return
    onChangeRef.current(current.value, 'pool', 'personal')
  }, [useApiOnly, isAdmin, poolScope, isAuto, current, value])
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
    () => groupModelRoutes(primaryRoutes, poolScope, isAdmin),
    [primaryRoutes, poolScope, isAdmin],
  )
  const archived = React.useMemo(
    () => groupModelRoutes(archivedRoutes, poolScope, isAdmin),
    [archivedRoutes, poolScope, isAdmin],
  )
  const [showHistory, setShowHistory] = React.useState(false)
  const [historyQuery, setHistoryQuery] = React.useState('')
  // 2026-09-19 D23 立:历史模型区能力过滤(视觉/推理/工具/补全)。
  // 空集 = 不过滤;多项之间 AND(所有激活能力都为 true 才保留)。
  const [capFilter, setCapFilter] = React.useState<Set<ModelCapabilityKey>>(() => new Set())

  const toggleCapFilter = React.useCallback((key: ModelCapabilityKey) => {
    setCapFilter((prev) => {
      return toggleSetValue(prev, key)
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
   * 2026-12-21 用户定档:模型选择器一律按用途做一级大分类(对话推理/视觉理解/图像生成/视频生成…),
   * 不再在每行挂用途徽章。管理员仍需要知道模型来自哪个平台,平台名作为分类内的二级小标题保留;
   * 普通用户不暴露平台边界。
   */
  const displayGroups = React.useMemo<VendorGroup[]>(() => {
    const all = groupedByVendor.flatMap((group) =>
      isAdmin
        ? group.items.map((opt) => ({
            ...opt,
            vendor: opt.provider ?? opt.vendor ?? inferVendor(opt.value) ?? 'other',
          }))
        : group.items,
    )
    return groupByCategory(all).map(([category, items]) => ({
      label: category,
      vendor: '',
      items,
    }))
  }, [groupedByVendor, isAdmin])

  // 当前目录里生效的限时活动(去重),用于弹层顶部一条紧凑提示;模型行内同时显示
  // 活动价与划线的日常价,活动价即实际扣费价。
  const activePromotions = React.useMemo(() => {
    const map = new Map<string, NonNullable<ModelOption['promotion']>>()
    for (const opt of displayOptions) {
      if (opt.promotion) map.set(opt.promotion.id, opt.promotion)
    }
    return Array.from(map.values())
  }, [displayOptions])
  const singlePromotion = activePromotions.length === 1 ? activePromotions[0] : null
  const singlePromotionEndsAt = singlePromotion
    ? new Intl.DateTimeFormat('zh-CN', {
        month: 'numeric',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(singlePromotion.endsAt))
    : null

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
  const [promptPresetOpen, setPromptPresetOpen] = React.useState(false)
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
  // 提供商健康只在菜单展开后才可见：改为首次展开再拉，避免首屏多一次请求和 setState。
  // 手动刷新仍走上方 reloadProvidersHealth。
  const healthLoadedRef = React.useRef(false)
  React.useEffect(() => {
    if (!menuOpen || !authedWithToken || healthLoadedRef.current) return
    let cancelled = false
    fetchProvidersHealth()
      .then((list) => {
        if (cancelled) return
        const map: Record<string, ProviderHealth> = {}
        for (const h of list) map[h.provider] = h
        setHealthByVendor(map)
        healthLoadedRef.current = true
      })
      .catch(() => {
        // 静默:下次展开重试
      })
    return () => {
      cancelled = true
    }
  }, [menuOpen, authedWithToken])
  React.useEffect(() => {
    if (typeof window === 'undefined') return
    const onOpen = () => setMenuOpen(true)
    window.addEventListener('ihui:model-selector:open', onOpen)
    return () => window.removeEventListener('ihui:model-selector:open', onOpen)
  }, [setMenuOpen])

  const renderModelRow = (opt: ModelOption) => (
    <ModelOptionRow
      key={opt.value}
      opt={opt}
      active={
        value !== AUTO_OPTION.value &&
        (opt.value === value || Boolean(opt.routes?.some((r) => r.id === value)))
      }
      warning={
        showConfigBadge && !useApiOnly && !isConfiguredVendor(opt.vendor, configuredTemplateCodes)
      }
      platformIconFallback={isAdmin}
      onSelect={() => onChange(opt.value, opt.channel, opt.poolScope)}
    />
  )

  const renderAdminPlatformGroup = (platformGroup: VendorGroup) => {
    const health = healthByVendor[platformGroup.vendor]
    const platformName = resolveVendorDisplayName(platformGroup.vendor, t)
    // 管理员视角下平台是用途分类内的二级分组,同样支持点标题收起/展开;
    // 键带 platform: 前缀,与一级用途分类的折叠态互相隔离。
    const collapseKey = platformVendorCollapseKey(platformGroup.label)
    const platformCollapsed = collapsedVendors.has(collapseKey)
    const activeInPlatform =
      platformCollapsed && value !== AUTO_OPTION.value
        ? platformGroup.items.find(
            (opt) => opt.value === value || opt.routes?.some((route) => route.id === value),
          )
        : undefined
    return (
      <React.Fragment key={platformGroup.label}>
        <DropdownMenuItem
          data-platform-group={platformGroup.label}
          data-platform-collapsed={platformCollapsed ? 'true' : 'false'}
          aria-expanded={!platformCollapsed}
          onSelect={(e) => {
            // preventDefault 阻止 Radix 选中后关单:折叠/展开后留在菜单里继续挑
            e.preventDefault()
            toggleVendorCollapsed(collapseKey)
          }}
          className={cn(
            'flex cursor-pointer select-none items-center gap-1.5 rounded-md px-2.5 py-1 text-title font-semibold outline-none',
            'text-foreground focus:bg-accent focus:text-accent-foreground',
          )}
        >
          <BrandIconDeferred
            vendor={platformGroup.vendor}
            size={18}
            className="shrink-0 text-muted-foreground"
          />
          <span className="min-w-0 shrink truncate" data-tooltip={platformName}>
            {platformName}
          </span>
          {activeInPlatform ? (
            <span className="min-w-0 flex-1 truncate text-body font-normal text-foreground/70">
              · {activeInPlatform.label}
            </span>
          ) : (
            <span aria-hidden className="flex-1" />
          )}
          <span className="shrink-0 text-body font-normal tabular-nums text-muted-foreground">
            · {platformGroup.items.length}
          </span>
          {health && <ProviderHealthDot health={health} count={platformGroup.items.length} />}
          {platformCollapsed ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          ) : (
            <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          )}
        </DropdownMenuItem>
        {!platformCollapsed && platformGroup.items.map((opt) => renderModelRow(opt))}
      </React.Fragment>
    )
  }

  return (
    <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          padX="2"
          type="button"
          disabled={disabled || loading}
          aria-label={label}
          // 2026-11-11 用户定档:工具栏模型按钮去描边去底色(ghost 化),与「添加」等
          // 工具栏按钮同一视觉语言;hover 才出底色。
          className={cn(
            '',
            'inline-flex min-w-0 items-center gap-1 rounded-md text-title font-medium transition-colors',
            'hover:bg-accent focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-line-focus disabled:cursor-not-allowed disabled:opacity-60',
          )}
        >
          <BrandIconDeferred
            vendor={resolvedMeta?.vendor ?? currentIconVendor}
            iconUrl={resolvedMeta?.iconUrl ?? current?.iconUrl}
            size={18}
            className="shrink-0 text-muted-foreground"
          />
          {loading ? (
            <Loading
              iconOnly
              size="md"
              className="model-selector-loading h-3.5 w-3.5 shrink-0 text-muted-foreground"
            />
          ) : (
            // 2026-11-18 修覆盖图标回归:模型名必须能收敛,否则超长模型 ID 会把触发钮撑爆、
            // 溢出盖住发送/停止图标(用户实测报告)。
            // 2027-01-01 起 globals.css 底栏改为不换行 + 唯一可压缩项 = 模型触发钮
            // (`.ai-input-toolbar-actions > *:has(.model-selector-text){flex-shrink:1}`,
            // 守门 scripts/check-toolbar-nowrap.mjs / guardian 366);文本仍保留显式
            // max-w-40(160px):常见模型名完整显示,超长 ID 省略号截断(全文可在下拉列表看);
            // 窄容器由 465px 档 icon-only 与 279px 极窄档兜底,不再溢出也不再挤换行。
            <span className="model-selector-text min-w-0 max-w-40 truncate">
              {formatModelDisplayLabel(
                resolvedMeta?.label ??
                  (current
                    ? current.value === 'auto'
                      ? t('modelAuto')
                      : current.label
                    : undefined),
                value,
              )}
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
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="center"
        sideOffset={6}
        // 2026-11-16 立:与视口边缘留统一安全间距,避免菜单贴屏幕边缘
        collisionPadding={FLOATING_VIEWPORT_PADDING_PX}
        className={cn(
          'z-popover max-h-[min(86vh,680px)] w-[400px] max-w-[calc(100vw-24px)] !overflow-y-auto overscroll-contain rounded-xl border border-line-container bg-card p-2 text-body text-card-foreground shadow-elevation-md',
          ' [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-md [&::-webkit-scrollbar-thumb]:bg-muted-foreground/30',
        )}
      >
        {/* 限时活动提示:活动价=实扣价,日常价在模型行内划线展示 */}
        {activePromotions.length > 0 ? (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-md bg-warning-tint px-2.5 py-1.5 text-body text-orange-600 dark:text-orange-400">
            <span className="min-w-0 truncate font-medium">
              {singlePromotion
                ? `${singlePromotion.name} · ${singlePromotion.discountLabel}`
                : t('promotionsActiveCount', { count: activePromotions.length })}
            </span>
            {singlePromotionEndsAt ? (
              <span className="shrink-0 tabular-nums opacity-80">
                {t('promotionEndsAt', { time: singlePromotionEndsAt })}
              </span>
            ) : null}
          </div>
        ) : null}
        {/* 2026-12-03 用户定档:号池归属切换键放最顶 —— 「我的号池」只用自己的账号;
              「平台+运营池」走平台官链 + 运营池共享号,不碰本人号。 */}
        <div className={cn('pb-2.5', !isAdmin && 'hidden')} aria-hidden={!isAdmin}>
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
              const disabled =
                item.value === 'personal' && !isAdmin && !hasPersonalPoolRoutes(options)
              return (
                <Button
                  variant="ghost"
                  size="auto"
                  padX="2"
                  padY="1.5"
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={disabled}
                  data-tooltip={disabled ? t('modelScopePersonalEmpty') : undefined}
                  onClick={() => {
                    if (disabled || active) return
                    const nextRoutes = filterRoutesByScope(options, item.value, isAdmin)
                    const nextGroups = groupModelRoutes(nextRoutes, item.value, isAdmin)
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
                  className={
                    'hover:bg-transparent hover:text-current text-inherit gap-0 justify-start whitespace-normal font-normal ' +
                    cn(
                      'flex-1 rounded-md text-title font-medium transition-colors',
                      active
                        ? 'bg-card text-foreground shadow-elevation-sm'
                        : 'text-muted-foreground hover:text-foreground',
                      disabled && 'cursor-not-allowed opacity-40 hover:text-muted-foreground',
                    )
                  }
                >
                  {item.label}
                </Button>
              )
            })}
          </div>
          <p className="mt-1.5 px-2.5 text-body leading-snug text-muted-foreground">
            {poolScope === 'personal' ? t('modelScopePersonalHint') : t('modelScopeOpsHint')}
          </p>
        </div>
        {/* 提示词切换:管理员在模型弹层直接打开,选完立即对本应用号池模型生效。 */}
        {isAdmin ? (
          <div className="px-1 pb-1">
            <PromptPresetEntry
              onOpen={() => {
                setMenuOpen(false)
                setPromptPresetOpen(true)
              }}
            />
          </div>
        ) : null}
        {/* 顶部扩展段(2026-11-20 用户定档):推理强度卡片不再压在最下面,置于来源档之后。 */}
        {header ? (
          <div className="pb-1.5 pt-0.5">
            {typeof header === 'function' ? header({ refreshModels, refreshingModels }) : header}
          </div>
        ) : null}
        {/* 自定义配置模型入口。2026-11-21:「刷新模型列表」不再单独占一行,已移植到顶部
              推理强度卡片头行那枚圆钮(用户定档);这里只留跳设置页的入口。 */}
        <DropdownMenuGroup>
          <DropdownMenuItem
            onSelect={() => router.push('/settings/llm')}
            className={cn(
              'flex cursor-pointer select-none items-center gap-2 rounded-md px-2.5 py-1.5 text-title outline-none',
              'focus:bg-accent focus:text-accent-foreground',
              '[&>span]:translate-y-[var(--text-vcenter-offset)]',
            )}
          >
            <div className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted-soft text-primary">
              <Settings className="h-4 w-4" />
            </div>
            <span className="flex-1 truncate font-medium">{t('manageModels')}</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        {/* 自动选项:自动路由没有固定积分倍数,只显示纯文本「自动」+ 描述,
              不再挂任何展示小数(倍率只属于具体模型,且以后端 DB 值为准) */}
        <DropdownMenuGroup>
          <DropdownMenuItem
            onSelect={() => onChange(AUTO_OPTION.value)}
            disabled={poolScope === 'personal'}
            data-tooltip={poolScope === 'personal' ? t('modelScopeAutoDisabled') : undefined}
            className={cn(
              'flex cursor-pointer select-none items-center gap-2 rounded-md px-2.5 py-1.5 text-title outline-none',
              'focus:bg-accent focus:text-accent-foreground',
              '[&>span]:translate-y-[var(--text-vcenter-offset)]',
              poolScope === 'personal' && 'cursor-not-allowed opacity-40',
            )}
          >
            <div className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted-soft text-primary">
              <Sparkles className="h-4 w-4" />
            </div>
            <span className="flex-1 truncate font-medium">{t('modelAuto')}</span>
            {value === AUTO_OPTION.value ? (
              <Check className="h-4 w-4 shrink-0" aria-label={t('modelSelected')} />
            ) : null}
          </DropdownMenuItem>
        </DropdownMenuGroup>
        {!loading && displayGroups.length === 0 && archived.length === 0 ? (
          <div
            data-testid="model-selector-empty"
            className="px-3 py-4 text-center text-body text-muted-foreground"
          >
            <div>{t('modelCatalogEmpty')}</div>
            <Button
              variant="link"
              size="xs"
              disabled={refreshingModels}
              onClick={() => void refreshModels()}
              className="mt-1 text-body font-medium text-foreground underline underline-offset-2"
            >
              {t('refreshModelsAria')}
            </Button>
          </div>
        ) : null}
        {displayGroups.map(({ label, items }) => {
          // 一级大分类 = 用途(对话推理/视觉理解/图像生成/视频生成…),所有用户同一口径。
          // 管理员在分类内部额外看到平台小标题(OpenRouter/SwiftAPI…),普通用户不暴露平台边界。
          const groupName = t(MODEL_CATEGORY_META[label as ModelUsageCategory].labelKey)
          // 点分类标题可整组收起/展开;收起时仍显示当前选中模型落在哪个分类。
          const collapsed = collapsedVendors.has(label)
          const activeInGroup =
            collapsed && value !== AUTO_OPTION.value
              ? items.find(
                  (opt) => opt.value === value || opt.routes?.some((route) => route.id === value),
                )
              : undefined
          return (
            <DropdownMenuGroup key={label}>
              <DropdownMenuItem
                data-vendor-group={label}
                data-vendor-collapsed={collapsed ? 'true' : 'false'}
                aria-expanded={!collapsed}
                onSelect={(e) => {
                  // preventDefault 阻止 Radix 选中后自动关单 —— 折叠是"留在菜单里继续挑"
                  e.preventDefault()
                  toggleVendorCollapsed(label)
                }}
                className={cn(
                  'mt-1 flex cursor-pointer select-none items-center gap-1.5 rounded-md px-2.5 py-1.5 text-subtitle font-semibold outline-none',
                  'text-foreground focus:bg-accent focus:text-accent-foreground',
                )}
              >
                <span className="min-w-0 shrink truncate">{groupName}</span>
                {activeInGroup ? (
                  <span className="min-w-0 flex-1 truncate text-body font-normal text-foreground/70">
                    · {activeInGroup.label}
                  </span>
                ) : (
                  <span aria-hidden className="flex-1" />
                )}
                <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-body font-normal tabular-nums text-muted-foreground">
                  {items.length}
                </span>
                {collapsed ? (
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                ) : (
                  <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                )}
              </DropdownMenuItem>
              {!collapsed &&
                (isAdmin
                  ? groupByVendor(items).map((platformGroup) =>
                      renderAdminPlatformGroup(platformGroup),
                    )
                  : items.map((opt) => renderModelRow(opt)))}
            </DropdownMenuGroup>
          )
        })}

        {/* 2026-11-18:原「未验证模型（N）」独立分组已撤销 —— 服务端不再下发无证据的行,
              此档在产品上不存在,不留空壳渲染分支。 */}

        {/* 2026-08-29 立:历史模型折叠区。默认收起,点开才显示过时版本与专用模型
              (嵌入/重排/语音/图像等),并按用途分类分组标注,避免上千个模型糊成一片。 */}
        {archived.length > 0 && (
          <DropdownMenuGroup>
            <DropdownMenuItem
              onSelect={(e) => {
                // preventDefault 阻止 Radix 选中后自动关闭菜单
                e.preventDefault()
                // 用派生值取反,保证"默认区为空被强制展开"时点一下也能收起
                setShowHistory(!historyExpanded)
                setHistoryQuery('')
              }}
              className={cn(
                'flex cursor-pointer select-none items-center gap-2 rounded-md px-2.5 py-1.5 text-title outline-none',
                'focus:bg-accent focus:text-accent-foreground',
                '[&>span]:translate-y-[var(--text-vcenter-offset)]',
              )}
            >
              <History className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="flex-1 truncate font-medium">{t('modelHistoryToggle')}</span>
              <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-body tabular-nums text-muted-foreground">
                {archived.length}
              </span>
              {historyExpanded ? (
                <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
              )}
            </DropdownMenuItem>

            {historyExpanded && (
              <>
                {/* 搜索框:历史模型可能上千个,没有搜索等于不可用。
                      onKeyDown stopPropagation 防止 Radix DropdownMenu 的
                      typeahead 键盘导航吃掉输入。 */}
                <div className="px-2.5 py-1.5">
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
                <div className="flex flex-wrap gap-1 px-2.5 pb-1.5">
                  {CAP_FILTER_ITEMS.map(({ key, labelKey }) => {
                    const on = capFilter.has(key)
                    return (
                      <DropdownMenuItem
                        key={key}
                        onSelect={(e) => {
                          // preventDefault 阻止 Radix 选中后自动关闭菜单
                          e.preventDefault()
                          toggleCapFilter(key)
                        }}
                        className={cn(
                          'inline-flex cursor-pointer select-none items-center rounded-md border border-line-container px-2 py-1 text-body font-medium outline-none',
                          'focus:bg-accent focus:text-accent-foreground',
                          on
                            ? 'bg-info-tint text-violet-700 dark:text-violet-300'
                            : 'border-line-container bg-muted-soft text-muted-foreground',
                        )}
                      >
                        {t(labelKey)}
                      </DropdownMenuItem>
                    )
                  })}
                </div>
                {archivedGroups.length === 0 ? (
                  <div className="px-2.5 py-3 text-center text-body text-muted-foreground">
                    {t('modelHistoryEmpty')}
                  </div>
                ) : (
                  archivedGroups.map(([cat, items]) => (
                    <DropdownMenuGroup key={cat}>
                      <DropdownMenuLabel
                        className={cn(
                          'flex items-center gap-1.5 bg-card px-2.5 py-1.5',
                          'text-title font-semibold text-muted-foreground',
                        )}
                      >
                        <span className="flex-1 truncate">
                          {t(MODEL_CATEGORY_META[cat].labelKey)}
                        </span>
                        <span className="shrink-0 tabular-nums">{items.length}</span>
                      </DropdownMenuLabel>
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
                          platformIconFallback={isAdmin}
                          onSelect={() => onChange(opt.value, opt.channel, opt.poolScope)}
                        />
                      ))}
                    </DropdownMenuGroup>
                  ))
                )}
              </>
            )}
          </DropdownMenuGroup>
        )}
        {/* footer 扩展段(2026-09-30 底栏单行化):推理强度轴 + 采样参数等模型相关调参。
              非 DropdownMenu.Item 的普通节点:点击/键盘不会触发 Radix 自动关单,
              内部交互(档位切换/抽屉唤起)与弹层共存。 */}
        {footer ? <div className="mt-1 pb-1 pt-1.5">{footer}</div> : null}
      </DropdownMenuContent>
      {promptPresetOpen ? (
        <PromptPresetDialog open={promptPresetOpen} onOpenChange={setPromptPresetOpen} />
      ) : null}
    </DropdownMenu>
  )
}

export default ModelSelector
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
