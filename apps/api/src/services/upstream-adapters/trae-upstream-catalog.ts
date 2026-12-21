// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Trae 上游模型目录直连取数(2026-12-20 立)。
 *
 * 数据源是 Trae IDE 客户端自己使用的云端接口 `batch_get_detail_param`
 * (POST https://trae-api-cn.mchost.guru/api/ide/v1/batch_get_detail_param)。
 * 它直接返回每个聊天 function 的完整模型配置:展示名、消费倍率、折扣/错峰活动、
 * 上下文窗口、最大输出、原生 function call 能力、多模态能力、推理等级枚举等。
 *
 * 纪律:
 * - 不再读取本机 state.vscdb / 客户端缓存;接口取不到就如实失败,绝不拿本机旧缓存冒充上游。
 * - `display_contact_config` 的倍率口径按上游语义计算:consumption_rate.enable=false 时
 *   不得使用残留 rate;会员折扣覆盖;错峰活动按当前时间与时区动态落在窗口内/外取价。
 * - 只读上游,不输出 token / cookie 到日志或错误信息。
 */
import { createHash, randomUUID } from 'node:crypto'

export const TRAE_UPSTREAM_CATALOG_URL =
  'https://trae-api-cn.mchost.guru/api/ide/v1/batch_get_detail_param'

/** 云端目录端点(测试/网关可覆写;默认直连 Trae 云端) */
export function resolveTraeUpstreamCatalogUrl(): string {
  const override = process.env.TRAE_UPSTREAM_CATALOG_URL?.trim()
  return override || TRAE_UPSTREAM_CATALOG_URL
}

export const TRAE_UPSTREAM_FUNCTIONS = [
  'chat_v3',
  'solo_work_lite',
  'solo_agent',
  'solo_agent_lite',
  'solo_coder',
  'builder_v3',
  'builder',
] as const

const TRAE_CATALOG_APP_ID = '6eefa01c-1036-4c7e-9ca5-d891f63bfcd8'
const TRAE_IDE_VERSION = '3.4.30'
const TRAE_IDE_VERSION_CODE = '20261201'

/** 智能体内部工具/占位配置:不是用户可选模型(过滤口径沿用 Trae 目录既有规则并覆盖云端新出现项) */
const NON_MODEL_PAT =
  /(远程资源|资源管理器|refactor_|code-review|scoper|finder|planner|incrementer|judge|^custom_model_|^search_agent_)/i

export interface TraeUpstreamAccount {
  uid: string
  token: string
  deviceId?: string | null
  machineId?: string | null
}

export interface TraeUpstreamCatalogFetchOptions {
  fetchImpl?: typeof fetch
  endpoint?: string
  /** 计算错峰倍率的基准时刻(默认当前时间) */
  now?: number
  timeoutMs?: number
  signal?: AbortSignal
  /** 测试/兼容:指定客户端版本身份;默认 IDE 3.4.30(覆盖最全) */
  clientVersion?: string
  clientVersionCode?: string
}

/** 单条模型的上游元数据(聚合多个 function/账号视角后) */
export interface TraeUpstreamModelEntry {
  name: string
  displayName: string
  /** 保守倍率:多账号/多分组快照取最大值(计费安全;0 只在全部快照都 0 时成立) */
  consumptionRate: number | null
  minConsumptionRate: number | null
  maxConsumptionRate: number | null
  /** 至少一个账号快照处于活动免费 */
  activityFree: boolean
  activityFreeIds: string[]
  feeModelLevel: number | null
  supportsToolCall: boolean
  multimodal: boolean
  contextWindow: number | null
  maxOutputTokens: number | null
  baseUrl: string | null
}

export interface TraeUpstreamCatalogResult {
  entries: TraeUpstreamModelEntry[]
  /** 归一成旧 model_list 形状的模型配置,供 chat 组 custom_model 时使用 */
  configs: Record<string, unknown>[]
  functions: string[]
  raw: unknown
}

function finiteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value)
    if (Number.isFinite(n)) return n
  }
  return null
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function parseJsonObject(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, unknown>
  if (typeof raw !== 'string' || raw.trim() === '') return {}
  try {
    return asRecord(JSON.parse(raw))
  } catch {
    return {}
  }
}

function decodeJwtPayloadUid(token: string): string {
  const parts = token.split('.')
  if (parts.length < 2) return ''
  try {
    const payload = JSON.parse(Buffer.from(parts[1] ?? '', 'base64url').toString('utf8')) as Record<
      string,
      unknown
    >
    const data = asRecord(payload.data)
    const id = finiteNumber(data.id) ?? payload.id
    if (id !== null && id !== undefined && String(id) !== '') return String(id)
    if (typeof payload.user_id === 'string' && payload.user_id) return payload.user_id
  } catch {
    /* ignore */
  }
  return ''
}

function stableDeviceId(seed: string): string {
  return createHash('sha256').update(`trae-device:${seed}`).digest('hex').slice(0, 32)
}

function stableMachineId(seed: string): string {
  return createHash('sha256').update(`trae-machine:${seed}`).digest('hex')
}

function resolveAccountIdentity(account: TraeUpstreamAccount): {
  uid: string
  deviceId: string
  machineId: string
} {
  const uid = account.uid.trim() || decodeJwtPayloadUid(account.token) || 'anonymous'
  return {
    uid,
    deviceId: account.deviceId?.trim() || stableDeviceId(uid),
    machineId: account.machineId?.trim() || stableMachineId(uid),
  }
}

/** 开源 Trae 客户端同款请求体;不传完整 body 上游会回 2001 Config detail not found */
export function buildTraeCatalogRequestBody(): Record<string, unknown> {
  return {
    functions: [...TRAE_UPSTREAM_FUNCTIONS],
    agent_type: '',
    current_config_info: { config_name: '', is_custom_model: false },
    mode_type: 0,
    access_type: 0,
    ab_force_vids: '',
    ab_autotest_advanced_mode: 0,
    show_custom_model: true,
  }
}

export function buildTraeCatalogHeaders(
  account: TraeUpstreamAccount,
  opts: Pick<TraeUpstreamCatalogFetchOptions, 'clientVersion' | 'clientVersionCode'> = {},
): Record<string, string> {
  const { uid, deviceId, machineId } = resolveAccountIdentity(account)
  const version = opts.clientVersion || TRAE_IDE_VERSION
  const code = opts.clientVersionCode || TRAE_IDE_VERSION_CODE
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `Cloud-IDE-JWT ${account.token}`,
    'X-Cloudide-Token': account.token,
    'x-ide-token': account.token,
    'x-uid': uid,
    'x-app-id': TRAE_CATALOG_APP_ID,
    'x-device-id': deviceId,
    'x-machine-id': machineId,
    'x-request-id': randomUUID(),
    'x-app-version': version,
    'x-app-version-code': code,
    'x-ide-version': version,
    'x-ide-version-code': code,
    'x-ide-version-type': 'stable',
    'x-device-cpu': 'AMD',
    'x-device-brand': 'ASUS TUF Gaming A15 FA507RM_FA507RM',
    'x-device-type': 'windows',
    'x-os-version': 'Windows 10',
    'x-system-type': 'Windows',
  }
}

/** 当前时刻是否落在错峰窗口内(weekdays 1=周一…7=周日,分钟从 0 点起算) */
export function traeInDiscountWindows(
  windows: unknown,
  timeZone: string,
  now: number = Date.now(),
): boolean {
  if (!Array.isArray(windows) || windows.length === 0) return false
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone || 'Asia/Shanghai',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(now))
    const valueOf = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
    const weekday = ({ Sun: 7, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 } as Record<
      string,
      number
    >)[valueOf('weekday')]
    const minute = Number(valueOf('hour')) * 60 + Number(valueOf('minute'))
    if (typeof weekday !== 'number' || !Number.isFinite(weekday) || !Number.isFinite(minute)) {
      return false
    }
    for (const raw of windows) {
      const w = asRecord(raw)
      const weekdays = Array.isArray(w.weekdays) ? w.weekdays.map(Number) : []
      const start = finiteNumber(w.start_minute)
      const end = finiteNumber(w.end_minute)
      if (start === null || end === null || !weekdays.includes(weekday)) continue
      if (start <= end) {
        if (minute >= start && minute < end) return true
      } else if (minute >= start || minute < end) {
        return true
      }
    }
    return false
  } catch {
    return false
  }
}

export interface TraeRateResult {
  rate: number | null
  /** 活动前原价(仅当原价高于现价时有值) */
  rateWas: number | null
  activityFree: boolean
  activityFreeIds: string[]
  offPeakActive: boolean
}

/**
 * 从 display_contact_config 计算当前真实消费倍率。
 * 口径参考上游客户端实现:会员折扣覆盖 → 错峰活动按当前时间窗口动态取价 → 活动前原价留存。
 */
export function computeTraeConsumptionRate(
  rawDisplayContactConfig: unknown,
  now: number = Date.now(),
): TraeRateResult {
  const cfg = parseJsonObject(rawDisplayContactConfig)
  const num = (x: unknown): number | undefined => {
    const n = finiteNumber(x)
    return n === null ? undefined : n
  }
  const activity = asRecord(cfg.activity_discount)
  const activityData = asRecord(activity.data)
  const offPeak = asRecord(activityData.off_peak)
  const windows = Array.isArray(offPeak.time_windows) ? offPeak.time_windows : []
  const consumption = asRecord(cfg.consumption_rate)
  let rate = consumption.enable === false ? undefined : num(asRecord(consumption.data).rate)

  const discount = asRecord(cfg.discount)
  if (discount.enable) {
    const after = num(asRecord(discount.data).consumption_rate)
    if (after !== undefined) rate = after
  }

  const was =
    num(asRecord(activityData.current).before_consumption_rate) ??
    num(offPeak.before_consumption_rate) ??
    num(asRecord(discount.data).original_consumption_rate)

  let offPeakActive = false
  if (activity.enable && windows.length > 0) {
    const zone =
      typeof offPeak.time_zone === 'string' && offPeak.time_zone
        ? offPeak.time_zone
        : 'Asia/Shanghai'
    offPeakActive = traeInDiscountWindows(windows, zone, now)
    rate = offPeakActive
      ? (num(offPeak.after_consumption_rate) ?? rate)
      : (num(offPeak.before_consumption_rate) ?? rate)
  }

  const finalRate = rate !== undefined && Number.isFinite(rate) ? rate : null
  const subKey = typeof activity.subKey === 'string' ? activity.subKey : ''
  const activityFree = activity.enable === true && finalRate === 0
  return {
    rate: finalRate,
    rateWas: finalRate !== null && was !== undefined && was > finalRate ? was : null,
    activityFree,
    activityFreeIds: activityFree ? [subKey || 'activity_free'] : [],
    offPeakActive,
  }
}

function extractContextWindow(rec: Record<string, unknown>): number | null {
  const raw = rec.context_window_tokens
  const direct = finiteNumber(raw)
  if (direct !== null) return direct
  const obj = asRecord(raw)
  const max = finiteNumber(obj.max)
  if (max !== null && max > 0) return max
  const dev = finiteNumber(obj.dev)
  if (dev !== null && dev > 0) return dev
  const fallback = finiteNumber(obj.default)
  return fallback !== null && fallback > 0 ? fallback : null
}

function extractDisplayConfig(rec: Record<string, unknown>): Record<string, unknown> {
  return parseJsonObject(rec.display_config)
}

function extractAllowedPlanIds(displayContact: Record<string, unknown>): number[] | null {
  const access = asRecord(displayContact.access)
  if (access.enable === false) return []
  const data = asRecord(access.data)
  const list = Array.isArray(data.identity_list) ? data.identity_list : null
  if (!list) return null
  const ids = list.map((v) => finiteNumber(v)).filter((v): v is number => v !== null)
  return ids.length > 0 ? ids : null
}

function extractMultimodal(
  display: Record<string, unknown>,
  displayContact: Record<string, unknown>,
): boolean {
  if (display.multimodal === true) return true
  const contactMulti = displayContact.multimodal
  if (contactMulti === true) return true
  const contactObj = asRecord(contactMulti)
  return contactObj.enable === true
}

function extractSupportsToolCall(rec: Record<string, unknown>): boolean {
  const extra = parseJsonObject(rec.extra_config)
  if (
    extra.native_function_call === true ||
    extra.parallel_tool_calling === true ||
    extra.enable_invalid_json_hint === true
  ) {
    return true
  }
  const details = Array.isArray(rec.model_detail_list) ? rec.model_detail_list : []
  for (const raw of details) {
    const detailExtra = parseJsonObject(asRecord(raw).model_extra_config)
    if (
      detailExtra.native_function_call === true ||
      detailExtra.parallel_tool_calling === true ||
      detailExtra.enable_invalid_json_hint === true
    ) {
      return true
    }
  }
  return false
}

function extractMaxOutputTokens(rec: Record<string, unknown>): number | null {
  let best: number | null = finiteNumber(rec.max_tokens)
  const details = Array.isArray(rec.model_detail_list) ? rec.model_detail_list : []
  for (const raw of details) {
    const n = finiteNumber(asRecord(raw).max_tokens)
    if (n !== null && (best === null || n > best)) best = n
  }
  return best
}

interface RawConfigOccurrence {
  fn: string
  rec: Record<string, unknown>
}

/** 从 batch_get_detail_param 的原始响应里展开所有 function 的 config 列表 */
export function flattenTraeCatalogConfigs(raw: unknown): RawConfigOccurrence[] {
  const top = asRecord(raw)
  const groupsRaw = top.function_configs
  const groups: unknown[] = Array.isArray(groupsRaw)
    ? groupsRaw
    : groupsRaw && typeof groupsRaw === 'object'
      ? Object.values(groupsRaw as Record<string, unknown>)
      : []
  const out: RawConfigOccurrence[] = []
  for (const g of groups) {
    const group = asRecord(g)
    const fn =
      typeof group.function === 'string'
        ? group.function
        : typeof group.function_name === 'string'
          ? group.function_name
          : ''
    const list = Array.isArray(group.config_info_list) ? group.config_info_list : []
    for (const c of list) {
      if (!c || typeof c !== 'object') continue
      out.push({ fn, rec: c as Record<string, unknown> })
    }
  }
  return out
}

/**
 * 解析上游目录响应 → 聚合后的模型元数据(同一模型跨 function 出现时取更保守的倍率/更大窗口)。
 */
export function parseTraeUpstreamCatalog(
  raw: unknown,
  now: number = Date.now(),
): { entries: TraeUpstreamModelEntry[]; functions: string[] } {
  const occurrences = flattenTraeCatalogConfigs(raw)
  const fnSet = new Set<string>()
  const byName = new Map<string, TraeUpstreamModelEntry>()
  const ratesByName = new Map<string, number[]>()

  for (const { fn, rec } of occurrences) {
    if (fn) fnSet.add(fn)
    const rawName = rec.config_name
    const name = typeof rawName === 'string' ? rawName.trim() : ''
    if (!name || NON_MODEL_PAT.test(name) || rec.config_switch === false) continue
    const key = name.toLowerCase()
    const display = extractDisplayConfig(rec)
    const displayContact = parseJsonObject(rec.display_contact_config)
    const rateResult = computeTraeConsumptionRate(displayContact, now)
    const displayName =
      typeof display.display_name === 'string' && display.display_name.trim()
        ? display.display_name.trim()
        : typeof rec.display_name === 'string' && rec.display_name.trim()
          ? rec.display_name.trim()
          : name
    const contextWindow = extractContextWindow(rec)
    const maxOutputTokens = extractMaxOutputTokens(rec)
    const supportsToolCall = extractSupportsToolCall(rec)
    const multimodal = extractMultimodal(display, displayContact) || rec.multimodal === true
    const feeModelLevel = finiteNumber(display.fee_model_level)

    const rates = ratesByName.get(key) ?? []
    if (rateResult.rate !== null) rates.push(rateResult.rate)
    ratesByName.set(key, rates)

    const existing = byName.get(key)
    if (!existing) {
      byName.set(key, {
        name,
        displayName,
        consumptionRate: rateResult.rate,
        minConsumptionRate: rateResult.rate,
        maxConsumptionRate: rateResult.rate,
        activityFree: rateResult.activityFree,
        activityFreeIds: [...rateResult.activityFreeIds],
        feeModelLevel,
        supportsToolCall,
        multimodal,
        contextWindow,
        maxOutputTokens,
        baseUrl: null,
      })
      continue
    }
    existing.displayName =
      displayName.length > existing.displayName.length ? displayName : existing.displayName
    existing.supportsToolCall = existing.supportsToolCall || supportsToolCall
    existing.multimodal = existing.multimodal || multimodal
    if (contextWindow !== null && (existing.contextWindow === null || contextWindow > existing.contextWindow))
      existing.contextWindow = contextWindow
    if (
      maxOutputTokens !== null &&
      (existing.maxOutputTokens === null || maxOutputTokens > existing.maxOutputTokens)
    )
      existing.maxOutputTokens = maxOutputTokens
    if (feeModelLevel !== null && existing.feeModelLevel === null)
      existing.feeModelLevel = feeModelLevel
    if (rateResult.activityFree) {
      existing.activityFree = true
      for (const id of rateResult.activityFreeIds) {
        if (!existing.activityFreeIds.includes(id)) existing.activityFreeIds.push(id)
      }
    }
  }

  for (const [key, entry] of byName) {
    const rates = ratesByName.get(key) ?? []
    if (rates.length > 0) {
      entry.consumptionRate = Math.max(...rates)
      entry.minConsumptionRate = Math.min(...rates)
      entry.maxConsumptionRate = Math.max(...rates)
    }
  }

  return { entries: [...byName.values()], functions: [...fnSet] }
}

/** 合并多个账号视角的目录:同一模型取更保守(更高)倍率、更大窗口、能力取并集 */
export function mergeTraeCatalogEntries(
  lists: TraeUpstreamModelEntry[][],
): TraeUpstreamModelEntry[] {
  const byName = new Map<string, TraeUpstreamModelEntry>()
  for (const list of lists) {
    for (const entry of list) {
      const key = entry.name.toLowerCase()
      const existing = byName.get(key)
      if (!existing) {
        byName.set(key, {
          ...entry,
          activityFreeIds: [...entry.activityFreeIds],
        })
        continue
      }
      const rates = [
        existing.consumptionRate,
        existing.minConsumptionRate,
        existing.maxConsumptionRate,
        entry.consumptionRate,
        entry.minConsumptionRate,
        entry.maxConsumptionRate,
      ].filter((n): n is number => n !== null && Number.isFinite(n))
      existing.consumptionRate = rates.length > 0 ? Math.max(...rates) : null
      existing.minConsumptionRate = rates.length > 0 ? Math.min(...rates) : null
      existing.maxConsumptionRate = rates.length > 0 ? Math.max(...rates) : null
      existing.activityFree = existing.activityFree || entry.activityFree
      for (const id of entry.activityFreeIds) {
        if (!existing.activityFreeIds.includes(id)) existing.activityFreeIds.push(id)
      }
      existing.supportsToolCall = existing.supportsToolCall || entry.supportsToolCall
      existing.multimodal = existing.multimodal || entry.multimodal
      if (
        entry.contextWindow !== null &&
        (existing.contextWindow === null || entry.contextWindow > existing.contextWindow)
      )
        existing.contextWindow = entry.contextWindow
      if (
        entry.maxOutputTokens !== null &&
        (existing.maxOutputTokens === null || entry.maxOutputTokens > existing.maxOutputTokens)
      )
        existing.maxOutputTokens = entry.maxOutputTokens
      if (entry.feeModelLevel !== null && existing.feeModelLevel === null)
        existing.feeModelLevel = entry.feeModelLevel
      if (entry.displayName.length > existing.displayName.length)
        existing.displayName = entry.displayName
    }
  }
  return [...byName.values()]
}

/** 归一成旧 model_list 的 model_configs 形状,供 chat 组装 custom_model / reasoning_effort_config */
export function normalizeTraeChatModelConfigs(raw: unknown): Record<string, unknown>[] {
  const occurrences = flattenTraeCatalogConfigs(raw)
  const out: Record<string, unknown>[] = []
  const seen = new Set<string>()
  for (const { rec } of occurrences) {
    const name = typeof rec.config_name === 'string' ? rec.config_name.trim() : ''
    if (!name) continue
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const display = extractDisplayConfig(rec)
    const displayContact = parseJsonObject(rec.display_contact_config)
    const contextWindow = extractContextWindow(rec)
    const allowedPlanIds = extractAllowedPlanIds(displayContact)
    const normalized: Record<string, unknown> = {
      name,
      config_name: name,
      config_source: rec.config_source ?? 1,
      is_preset: true,
      model_name: name,
      display_name:
        typeof display.display_name === 'string' && display.display_name.trim()
          ? display.display_name.trim()
          : typeof rec.display_name === 'string' && rec.display_name.trim()
            ? rec.display_name.trim()
            : name,
      use_remote_service: true,
      multimodal: extractMultimodal(display, displayContact) || rec.multimodal === true,
      ...(allowedPlanIds !== null ? { allowed_plan_ids: allowedPlanIds } : {}),
      ...(contextWindow !== null ? { prompt_max_tokens: contextWindow } : {}),
      ...(rec.reasoning_effort_config && typeof rec.reasoning_effort_config === 'object'
        ? { reasoning_effort_config: rec.reasoning_effort_config }
        : {}),
    }
    // 上游目录项若带自定义模型/路由字段则原样保留(预设模型通常没有)
    for (const key of [
      'provider',
      'ak',
      'base_url',
      'custom_model_id',
      'custom_model_type',
      'client_connect',
      'use_remote_service',
      'is_preset',
      'prompt_max_tokens',
    ] as const) {
      if (rec[key] !== undefined && rec[key] !== null && rec[key] !== '') normalized[key] = rec[key]
    }
    out.push(normalized)
  }
  return out
}

/** 直接请求 Trae 云端模型目录;非 2xx/坏形状一律抛错(不回落客户端缓存) */
export async function fetchTraeUpstreamCatalog(
  account: TraeUpstreamAccount,
  opts: TraeUpstreamCatalogFetchOptions = {},
): Promise<TraeUpstreamCatalogResult> {
  if (!account.token) throw new Error('Trae 上游目录: 缺少 access token')
  const fetchImpl = opts.fetchImpl ?? fetch
  const endpoint = opts.endpoint ?? resolveTraeUpstreamCatalogUrl()
  const controller = new AbortController()
  const timeoutMs = opts.timeoutMs ?? 45_000
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const signal = opts.signal
    ? AbortSignal.any([opts.signal, controller.signal])
    : controller.signal
  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: buildTraeCatalogHeaders(account, opts),
      body: JSON.stringify(buildTraeCatalogRequestBody()),
      signal,
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(
        `Trae 云端目录 HTTP ${res.status}${text ? `: ${text.slice(0, 300)}` : ''}`,
      )
    }
    const raw = (await res.json().catch(() => null)) as unknown
    if (!raw || typeof raw !== 'object' || !('function_configs' in (raw as Record<string, unknown>))) {
      throw new Error('Trae 云端目录响应缺少 function_configs(形状不符)')
    }
    const parsed = parseTraeUpstreamCatalog(raw, opts.now ?? Date.now())
    if (parsed.entries.length === 0) throw new Error('Trae 云端目录未返回可用模型')
    return {
      entries: parsed.entries,
      configs: normalizeTraeChatModelConfigs(raw),
      functions: parsed.functions,
      raw,
    }
  } finally {
    clearTimeout(timer)
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
