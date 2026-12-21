// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * v2 API helpers 再导出入口。
 *
 * 实现单一真相源位于 @ihui/api-client 的 llm-settings 端点，本文件只保留
 * 既有导入路径与类型出口，避免 web 与共享客户端各维护一份请求/表单转换逻辑。
 */
import {
  autoConfigureProviderV2,
  createGroupV2,
  createModelV2,
  createProviderV2,
  deleteGroupV2,
  deleteModelV2,
  deleteProviderV2,
  EMPTY_MODEL_FORM,
  EMPTY_PROVIDER_FORM,
  fetchGroupsV2,
  fetchModelsV2,
  fetchProviderBalanceV2,
  fetchProviderV2,
  fetchProvidersV2,
  fetchTemplatesV2,
  fetchUpstreamModelsV2,
  modelToForm,
  providerToForm,
  testModelV2,
  testProviderV2,
  toggleProviderV2,
  updateGroupV2,
  updateModelV2,
  updateProviderV2,
} from '@ihui/api-client'
import type {
  AutoConfigureProviderResult,
  UserLlmProvider,
  UserLlmModel,
  ProviderBalanceInfo,
  ProviderFormState,
  ModelFormState,
  ProviderListData,
  GroupListData,
  TestResult,
  UpstreamModel,
} from './types-v2'
import type { PlatformTemplate } from './types'

/** 面向新手的平台顺序：国内可直连、易注册取密钥的平台排前面，其余保持原序。 */
const NOVICE_FIRST_PLATFORMS = ['deepseek', 'zhipu', 'alibaba', 'moonshot', 'bytedance', 'openai']

export function sortTemplatesForNovice(templates: PlatformTemplate[]): PlatformTemplate[] {
  const rank = (code: string) => {
    const idx = NOVICE_FIRST_PLATFORMS.indexOf(code)
    return idx === -1 ? NOVICE_FIRST_PLATFORMS.length : idx
  }
  return [...templates].sort((a, b) => rank(a.code) - rank(b.code))
}

export function formatProviderBalance(info: ProviderBalanceInfo): string {
  if (!info.ok || info.total === null || info.total === undefined) return ''
  const n = Number(info.total)
  if (!Number.isFinite(n)) return ''
  const currency = String(info.currency ?? '').toUpperCase()
  if (currency === 'CNY' || currency === 'RMB') return `¥${n.toFixed(2)}`
  if (currency === 'USD') return `$${n.toFixed(2)}`
  return `${n.toFixed(2)} ${currency}`.trim()
}

export {
  autoConfigureProviderV2,
  createGroupV2,
  createModelV2,
  createProviderV2,
  deleteGroupV2,
  deleteModelV2,
  deleteProviderV2,
  EMPTY_MODEL_FORM,
  EMPTY_PROVIDER_FORM,
  fetchGroupsV2,
  fetchModelsV2,
  fetchProviderBalanceV2,
  fetchProviderV2,
  fetchProvidersV2,
  fetchTemplatesV2,
  fetchUpstreamModelsV2,
  modelToForm,
  providerToForm,
  testModelV2,
  testProviderV2,
  toggleProviderV2,
  updateGroupV2,
  updateModelV2,
  updateProviderV2,
}

export type {
  AutoConfigureProviderResult,
  UserLlmProvider,
  UserLlmModel,
  ProviderBalanceInfo,
  ProviderFormState,
  ModelFormState,
  ProviderListData,
  GroupListData,
  TestResult,
  UpstreamModel,
}
