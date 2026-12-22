// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * v2 API helpers(2026-07-22 立,1:N provider-model + group 数据模型)
 *
 * 端点前缀:/api/v2/user(后端 server.ts 注册的 prefix)
 * 2026-11-05:全部端点改走 @ihui/api-client(共享 fetchApi 统一处理 401/续期/超时)。
 */
import {
  autoConfigureUserLlmProvider,
  createUserLlmGroup,
  createUserLlmModel,
  createUserLlmProvider,
  deleteUserLlmGroup,
  deleteUserLlmModel,
  deleteUserLlmProvider,
  fetchUserLlmProviderBalance,
  fetchUserLlmTemplates,
  fetchUserLlmUpstreamModels,
  getUserLlmProvider,
  listUserLlmGroups,
  listUserLlmModels,
  listUserLlmProviders,
  testUserLlmModel,
  testUserLlmProvider,
  toggleUserLlmProvider,
  updateUserLlmGroup,
  updateUserLlmModel,
  updateUserLlmProvider,
} from './llm.js'
import type { ApiResult } from '@ihui/types'
import type { PlatformTemplate, TestResult, UpstreamModel } from './llm-settings-types.js'
import type {
  AutoConfigureProviderResult,
  ModelFormState,
  ProviderBalanceInfo,
  ProviderFormState,
  ProviderListData,
  GroupListData,
  UserLlmModel,
  UserLlmProvider,
} from './llm-settings-types-v2.js'

export type {
  AutoConfigureProviderResult,
  ModelFormState,
  ProviderBalanceInfo,
  ProviderFormState,
  ProviderListData,
  GroupListData,
  TestResult,
  UpstreamModel,
  UserLlmModel,
  UserLlmProvider,
} from './llm-settings-types-v2.js'

export { EMPTY_PROVIDER_FORM, EMPTY_MODEL_FORM } from './llm-settings-types-v2.js'

/** 共享 client 返回 ApiResult;本模块保持既有"失败即抛"契约,不外泄 success 判别 */
async function unwrap<T>(p: Promise<ApiResult<T>>): Promise<T> {
  const res = await p
  if (!res.success) throw new Error(res.error)
  return res.data
}

interface TemplatesResponse {
  templates: PlatformTemplate[]
}

// =============================================================================
// D. 模板
// =============================================================================

export function fetchTemplatesV2() {
  return unwrap(fetchUserLlmTemplates<TemplatesResponse>())
}

// =============================================================================
// A. Provider 列表/详情/CRUD
// =============================================================================

export function fetchProvidersV2() {
  return unwrap(listUserLlmProviders<ProviderListData>())
}

export function fetchProviderV2(id: number) {
  return unwrap(getUserLlmProvider<UserLlmProvider>(id))
}

export function createProviderV2(f: ProviderFormState): Promise<{ id: number; created: boolean; name: string }> {
  return unwrap(createUserLlmProvider(providerFormToBody(f)))
}

export function updateProviderV2(id: number, f: ProviderFormState) {
  return unwrap(
    updateUserLlmProvider<{ id: number; updated: boolean }>(id, providerFormToUpdateBody(f)),
  )
}

export function deleteProviderV2(id: number) {
  return unwrap(deleteUserLlmProvider(id))
}

export function toggleProviderV2(id: number, enabled: boolean) {
  return unwrap(toggleUserLlmProvider(id, enabled))
}

export function testProviderV2(id: number) {
  return unwrap(testUserLlmProvider<TestResult>(id))
}

export function fetchUpstreamModelsV2(id: number) {
  return unwrap(
    fetchUserLlmUpstreamModels<{ total: number; models: UpstreamModel[]; message?: string }>(id),
  )
}

export function autoConfigureProviderV2(id: number) {
  return unwrap(autoConfigureUserLlmProvider<AutoConfigureProviderResult>(id))
}

export async function fetchProviderBalanceV2(id: number): Promise<ProviderBalanceInfo> {
  const data = await unwrap(
    fetchUserLlmProviderBalance<{ providerId: number; balance: ProviderBalanceInfo }>(id),
  )
  return data.balance
}

// =============================================================================
// B. Model CRUD(子表)
// =============================================================================

export function fetchModelsV2(providerId: number) {
  return unwrap(listUserLlmModels<{ list: UserLlmModel[]; total: number }>(providerId))
}

export function createModelV2(providerId: number, f: ModelFormState) {
  return unwrap(createUserLlmModel(providerId, modelFormToBody(f)))
}

export function updateModelV2(providerId: number, modelId: number, f: ModelFormState) {
  return unwrap(updateUserLlmModel(providerId, modelId, modelFormToUpdateBody(f)))
}

export function deleteModelV2(providerId: number, modelId: number) {
  return unwrap(deleteUserLlmModel(providerId, modelId))
}

export function testModelV2(providerId: number, modelId: number) {
  return unwrap(testUserLlmModel<TestResult>(providerId, modelId))
}

// =============================================================================
// C. Group CRUD
// =============================================================================

export function fetchGroupsV2() {
  return unwrap(listUserLlmGroups<GroupListData>())
}

export function createGroupV2(label: string, sortOrder = 0) {
  return unwrap(createUserLlmGroup(label, sortOrder))
}

export function updateGroupV2(id: number, label: string) {
  return unwrap(updateUserLlmGroup(id, label))
}

export function deleteGroupV2(id: number) {
  return unwrap(deleteUserLlmGroup(id))
}

// =============================================================================
// Form → Body 转换
// =============================================================================

function providerFormToBody(f: ProviderFormState) {
  return {
    providerCode: f.providerCode,
    name: f.name.trim(),
    apiKey: f.apiKey,
    apiFormat: f.apiFormat,
    baseUrlOverride: f.baseUrlOverride.trim() || undefined,
    providerGroup: f.providerGroup.trim() || 'default',
    groupLabel: f.groupLabel.trim() || undefined,
    description: f.description.trim() || undefined,
    sortOrder: 0,
  }
}

function providerFormToUpdateBody(f: ProviderFormState) {
  const body: Record<string, unknown> = {
    name: f.name.trim(),
    apiFormat: f.apiFormat,
    baseUrlOverride: f.baseUrlOverride.trim() || undefined,
    providerGroup: f.providerGroup.trim() || 'default',
    groupLabel: f.groupLabel.trim() || undefined,
    description: f.description.trim() || undefined,
    enabled: f.enabled,
  }
  if (f.apiKey.trim()) body.apiKey = f.apiKey
  return body
}

/**
 * model 表单 → API body
 * 2026-07-22 升级:把结构化 params 合并为 defaultParams jsonb
 */
function modelFormToBody(f: ModelFormState) {
  return {
    modelId: f.modelId.trim(),
    displayName: f.displayName.trim() || undefined,
    contextLength: f.contextLength,
    inputPricePer1k: f.inputPricePer1k || '0',
    outputPricePer1k: f.outputPricePer1k || '0',
    defaultParams: buildDefaultParams(f),
    enabled: f.enabled,
    isDefault: f.isDefault,
    sortOrder: f.sortOrder,
  }
}

function modelFormToUpdateBody(f: ModelFormState) {
  return {
    displayName: f.displayName.trim() || undefined,
    contextLength: f.contextLength,
    inputPricePer1k: f.inputPricePer1k || '0',
    outputPricePer1k: f.outputPricePer1k || '0',
    defaultParams: buildDefaultParams(f),
    enabled: f.enabled,
    isDefault: f.isDefault,
    sortOrder: f.sortOrder,
  }
}

/**
 * 把表单的 params(结构化) + advancedJson(高级 JSON) 合并成最终的 defaultParams jsonb
 * 优先级:advancedJson 非空时,以 advancedJson 为主(允许高级用户直接覆盖)
 */
function buildDefaultParams(f: ModelFormState): Record<string, unknown> {
  const trimmed = f.advancedJson.trim()
  if (trimmed) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed
      }
    } catch {
      /* JSON 解析失败 → 降级为结构化字段 */
    }
  }
  // 仅保留有意义的字段(去除空字符串 / undefined)
  const out: Record<string, unknown> = {}
  const p = f.params
  if (typeof p.temperature === 'number') out.temperature = p.temperature
  if (typeof p.maxTokens === 'number' && p.maxTokens > 0) out.max_tokens = p.maxTokens
  if (typeof p.topP === 'number') out.top_p = p.topP
  if (typeof p.frequencyPenalty === 'number' && p.frequencyPenalty !== 0)
    out.frequency_penalty = p.frequencyPenalty
  if (typeof p.presencePenalty === 'number' && p.presencePenalty !== 0)
    out.presence_penalty = p.presencePenalty
  if (p.systemPrompt && p.systemPrompt.trim()) out.system = p.systemPrompt.trim()
  if (p.stop && p.stop.length > 0) out.stop = p.stop
  if (p.responseFormat && p.responseFormat !== 'text')
    out.response_format = { type: p.responseFormat }
  if (p.extra && Object.keys(p.extra).length > 0) Object.assign(out, p.extra)
  return out
}

/** 模板/已有 provider → 表单 */
export function providerToForm(p: UserLlmProvider, templateCode: string): ProviderFormState {
  return {
    id: p.id,
    providerCode: templateCode,
    name: p.name,
    apiKey: '',
    baseUrlOverride: p.baseUrl,
    apiFormat: p.apiFormat,
    providerGroup: p.providerGroup ?? 'default',
    groupLabel: p.groupLabel ?? '',
    description: p.description ?? '',
    enabled: p.enabled,
  }
}

/** model → 表单(2026-07-22 升级:把 defaultParams jsonb 解析成结构化字段) */
export function modelToForm(m: UserLlmModel): ModelFormState {
  const p = m.defaultParams ?? {}
  // 兼容:数据库存的可能是 { temperature, max_tokens, top_p, system } 等 key
  return {
    id: m.id,
    modelId: m.modelId,
    displayName: m.displayName ?? '',
    contextLength: m.contextLength,
    inputPricePer1k: m.inputPricePer1k,
    outputPricePer1k: m.outputPricePer1k,
    params: {
      temperature: typeof p.temperature === 'number' ? p.temperature : 0.7,
      maxTokens: typeof p.max_tokens === 'number' ? p.max_tokens : 4096,
      topP: typeof p.top_p === 'number' ? p.top_p : 1,
      frequencyPenalty: typeof p.frequency_penalty === 'number' ? p.frequency_penalty : 0,
      presencePenalty: typeof p.presence_penalty === 'number' ? p.presence_penalty : 0,
      systemPrompt: typeof p.system === 'string' ? p.system : '',
      stop: Array.isArray(p.stop) ? (p.stop as string[]) : undefined,
      responseFormat:
        p.response_format && typeof p.response_format === 'object' && 'type' in p.response_format
          ? ((p.response_format as { type: string }).type as 'text' | 'json_object')
          : undefined,
    },
    advancedJson: Object.keys(p).length > 0 ? JSON.stringify(p, null, 2) : '',
    enabled: m.enabled,
    isDefault: m.isDefault,
    sortOrder: m.sortOrder,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
