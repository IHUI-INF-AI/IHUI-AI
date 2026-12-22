// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * LLM 批量导入/导出 —— 三端共享的唯一实现(2026-12-08 立)。
 *
 * 立因:Web 侧 `BulkImportExportDialog.tsx`(397 行)绑着 react-query 缓存读、
 * Blob 下载与 `<input type=file>`,整套只有桌面能用;RN 侧完全没有这项能力。
 * 收进本文件后,序列化与反序列化(版本校验 / 脱敏 / ENV 生成)只此一份,
 * 平台差异全部走注入:
 *   - `onExport(filename, content, mime)` —— Web 走 Blob + a.download,RN 走 Share
 *   - `onPickFile()` —— Web 弹文件选择框,RN 走 DocumentPicker
 *   - `onImport(bundle, report)` —— 平台自己决定怎么落库(逐个 create 或批量)
 * 任何一项不传就降级:导出仍可复制文本,导入仍可粘贴文本。
 *
 * 文案统一走 `t('llmSettings.v2.bulk.*')`,共享层不另立词表。
 */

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