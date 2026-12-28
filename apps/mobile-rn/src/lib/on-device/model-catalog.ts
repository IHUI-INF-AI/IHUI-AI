// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { OnDeviceModelSpec } from './types'
import { MODEL_DOWNLOAD_URL } from './policy'

/**
 * 默认端侧模型:Qwen3-1.7B-Instruct Q4_K_M(GGUF)。
 *
 * 为什么是它:
 *   - 中文意图分类/摘要够用,1.7B 在 8GB 手机上 int4 约 2.2~2.6GB 峰值;
 *   - GGUF 生态成熟,llama.cpp 侧支持最好,自托管到 OSS 即可,不依赖 HuggingFace 直连;
 *   - ChatML 模板与 Qwen2.5 同族,换模型不用改 prompt 形态。
 *
 * 平板(iPad M 系列)可以换 4B/7B,只需在这里追加 spec + 改默认 id(见文档)。
 */
export const DEFAULT_ON_DEVICE_MODEL: OnDeviceModelSpec = {
  id: 'qwen3-1.7b-instruct-q4_k_m',
  displayName: 'Qwen3 1.7B Instruct (Q4_K_M)',
  fileName: 'Qwen3-1.7B-Instruct-Q4_K_M.gguf',
  approxBytes: 1_100_000_000,
  minMemoryGb: 4,
  maxContextTokens: 4096,
  promptTemplate: 'chatml',
}

export const ON_DEVICE_MODELS: readonly OnDeviceModelSpec[] = [DEFAULT_ON_DEVICE_MODEL]

/**
 * 默认下载地址(2026-11-28 立):GitHub Release 资产,1.1GB,零托管费。
 * env 仍可覆盖(换自建 CDN / 灰度),但默认必须有值 —— 否则装好的 App 里
 * “下载模型”永远是灰的,端侧模型等于没接。
 */
export const DEFAULT_MODEL_DOWNLOAD_URL =
  'https://github.com/IHUI-INF-AI/IHUI-AI/releases/download/models-qwen3-1.7b-q4-k-m-20261128/Qwen3-1.7B-Q4_K_M.gguf'

/** 下载地址:env 优先;env 为空时用默认 GitHub Release;两者皆空才返回空串。 */
export function resolveModelDownloadUrl(spec: OnDeviceModelSpec = DEFAULT_ON_DEVICE_MODEL): string {
  const base = MODEL_DOWNLOAD_URL || DEFAULT_MODEL_DOWNLOAD_URL
  if (!base) return ''
  if (base.includes('{file}')) {
    return base.replace('{file}', encodeURIComponent(spec.fileName))
  }
  return base
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
