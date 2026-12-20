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
  UserLlmProvider,
  UserLlmModel,
  ProviderFormState,
  ModelFormState,
  ProviderListData,
  GroupListData,
  TestResult,
  UpstreamModel,
} from './types-v2'

export {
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
  UserLlmProvider,
  UserLlmModel,
  ProviderFormState,
  ModelFormState,
  ProviderListData,
  GroupListData,
  TestResult,
  UpstreamModel,
}
