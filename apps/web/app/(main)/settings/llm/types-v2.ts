// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** v2 用户级 LLM 配置类型再导出入口，实现单一真相源位于 @ihui/api-client/endpoints/llm-settings-types-v2。 */
import {
  PROVIDER_HEALTH_STATUSES,
  toProviderHealthStatus,
  EMPTY_PROVIDER_FORM,
  EMPTY_MODEL_FORM,
  DEFAULT_MODEL_PARAMS,
} from '@ihui/api-client/endpoints/llm-settings-types-v2'
import type {
  PlatformTemplate,
  TestResult,
  UpstreamModel,
  ProviderHealthStatus,
  UserLlmModel,
  UserLlmProvider,
  ProviderGroup,
  ProviderListData,
  PlatformProviderList,
  PlatformProviderSummary,
  GroupData,
  GroupListData,
  ProviderFormState,
  ModelDefaultParamsStructured,
  ModelFormState,
  ProviderBalanceInfo,
  AutoConfigureProviderResult,
} from '@ihui/api-client/endpoints/llm-settings-types-v2'

export {
  PROVIDER_HEALTH_STATUSES,
  toProviderHealthStatus,
  EMPTY_PROVIDER_FORM,
  EMPTY_MODEL_FORM,
  DEFAULT_MODEL_PARAMS,
}
export type {
  PlatformTemplate,
  TestResult,
  UpstreamModel,
  ProviderHealthStatus,
  UserLlmModel,
  UserLlmProvider,
  ProviderGroup,
  ProviderListData,
  PlatformProviderList,
  PlatformProviderSummary,
  GroupData,
  GroupListData,
  ProviderFormState,
  ModelDefaultParamsStructured,
  ModelFormState,
  ProviderBalanceInfo,
  AutoConfigureProviderResult,
}
