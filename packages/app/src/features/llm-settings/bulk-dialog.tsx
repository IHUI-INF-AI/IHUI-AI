


/** 导出/导入的 provider 载体 —— 与 Web 侧 UserLlmProvider 的必需子集对齐 */
interface LlmBulkProvider {
  providerCode: string
  name: string
  apiFormat: string
  baseUrl: string
  providerGroup?: string | null
  groupLabel?: string | null
  description?: string | null
  enabled: boolean
  models?: Array<{
    modelId: string
    displayName?: string | null
    contextLength: number
    inputPricePer1k: string
    outputPricePer1k: string
    defaultParams?: Record<string, unknown> | null
    enabled: boolean
    isDefault: boolean
  }>
}

interface LlmBulkBundle {
  version: 2
  exportedAt: string
  providers: Array<{
    providerCode: string
    name: string
    apiFormat: string
    baseUrl: string
    providerGroup: string
    groupLabel: string
    description: string
    enabled: boolean
    models: Array<{
      modelId: string
      displayName: string
      contextLength: number
      inputPricePer1k: string
      outputPricePer1k: string
      defaultParams: Record<string, unknown>
      enabled: boolean
      isDefault: boolean
    }>
  }>
}

export function buildBundle(providers: LlmBulkProvider[]): LlmBulkBundle {
  const mapped = providers.map((p) => ({
    providerCode: p.providerCode,
    name: p.name,
    apiFormat: p.apiFormat,
    baseUrl: p.baseUrl,
    providerGroup: p.providerGroup ?? 'default',
    groupLabel: p.groupLabel ?? '',
    description: p.description ?? '',
    enabled: p.enabled,
    models: (p.models ?? []).map((m) => ({
      modelId: m.modelId,
      displayName: m.displayName ?? '',
      contextLength: m.contextLength,
      inputPricePer1k: m.inputPricePer1k,
      outputPricePer1k: m.outputPricePer1k,
      defaultParams: m.defaultParams ?? {},
      enabled: m.enabled,
      isDefault: m.isDefault,
    })),
  }))
  return { version: 2, exportedAt: new Date().toISOString(), providers: mapped }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠