// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * System One 决策模型（2026-12-22，第 181 批，对标 Magpie 目录中的 decision 模型分类）。
 *
 * 决策模型不是对话模型：它们只应答 `/v1/systemone`（或 `/v1/decisions`），
 * 在 `/v1/models` 默认 chat 目录中隐藏，只在 `?kind=decision` 或 `?kind=all` 列出并带 `kind:'decision'`。
 * 识别口径按模型名归一（剥掉代理前缀后取最后一段），覆盖 Magpie 文档列出的已知决策模型，
 * 也允许用环境变量 `RELAY_DECISION_MODELS` 追加自定义名。
 */
export function detectDecisionModel(modelId: string): boolean {
  const raw = modelId.trim().toLowerCase()
  if (!raw) return false
  const bare = raw.split('/').pop() ?? raw
  const extra = (process.env.RELAY_DECISION_MODELS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
  if (
    extra.includes(raw) ||
    extra.includes(bare) ||
    extra.some((entry) => (entry.split('/').pop() ?? entry) === bare)
  ) {
    return true
  }
  if (bare === 'decision-model' || bare === 'decision-model-preview') return true
  if (
    bare === 'qwen-decision' ||
    bare === 'bailian-decision' ||
    bare === 'volcengine-decision' ||
    bare === 'perplexity-decision' ||
    bare === 'qwencloud-decision'
  ) {
    return true
  }
  if (bare === 'pplx-decider-v1.3' || bare === 'pplx-decider-flash-v1.3') return true
  if (raw.endsWith('perplexity-ai/pplx-decider-v1.3')) return true
  if (/^gemini-decision-\d+$/.test(bare)) return true
  // TypeSafe 决策模型家族（Jev / Clef，Magpie 文档示例 typesafe/jev-latest）。
  if (bare === 'jev' || bare.startsWith('jev-') || bare === 'clef' || bare.startsWith('clef-')) {
    return true
  }
  // 火山方舟 System One 唯一决策模型。
  if (bare === 'doubao-seed-2-1-lite-260915') return true
  return false
}

export type StoredModelKind = 'decision' | 'embedding' | 'rerank'

/** 规范化存储的模型类别；只接受 decision/embedding/rerank，其他值丢弃。 */
export function normalizeStoredModelKind(raw: unknown): StoredModelKind | null {
  if (typeof raw !== 'string') return null
  const value = raw.trim().toLowerCase()
  if (value === 'decision' || value === 'embedding' || value === 'rerank') return value
  return null
}

/** 从 Provider 的 extraConfig 读取 `magpieAdmin.modelKinds` 映射（失效/非法一律当空表）。 */
export function modelKindsFromExtraConfig(
  extraConfig: string | null | undefined,
): Record<string, StoredModelKind> {
  if (!extraConfig) return {}
  try {
    const root = JSON.parse(extraConfig) as unknown
    if (!root || typeof root !== 'object' || Array.isArray(root)) return {}
    const admin = (root as Record<string, unknown>).magpieAdmin
    if (!admin || typeof admin !== 'object' || Array.isArray(admin)) return {}
    const rawKinds = (admin as Record<string, unknown>).modelKinds
    if (!rawKinds || typeof rawKinds !== 'object' || Array.isArray(rawKinds)) return {}
    const out: Record<string, StoredModelKind> = {}
    for (const [id, kind] of Object.entries(rawKinds as Record<string, unknown>)) {
      const normalized = normalizeStoredModelKind(kind)
      if (id && normalized) out[id] = normalized
    }
    return out
  } catch {
    return {}
  }
}

/** 查询某个本地模型 id 在 Provider 设置里保存的类别；未保存返回 null。 */
export function storedModelKindOf(
  modelId: string,
  extraConfig: string | null | undefined,
): StoredModelKind | null {
  const id = modelId.trim()
  if (!id) return null
  return modelKindsFromExtraConfig(extraConfig)[id] ?? null
}

/** 存储别名归一：`decision-model-preview` 已下线，读到时按 `decision-model` 处理。 */
export function normalizeDecisionModelAlias(modelId: string): string {
  const trimmed = modelId.trim()
  if (!trimmed) return trimmed
  const idx = trimmed.lastIndexOf('/')
  const bare = (idx >= 0 ? trimmed.slice(idx + 1) : trimmed).toLowerCase()
  if (bare === 'decision-model-preview') {
    return idx >= 0 ? `${trimmed.slice(0, idx + 1)}decision-model` : 'decision-model'
  }
  return trimmed
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
