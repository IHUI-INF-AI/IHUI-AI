// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 工具检索的语义向量支路 —— 数学部分（2026-11-30 立，第五轮）。
 *
 * 立因：`tool-search.ts` 已有整串子串 / 分词 / 中文二元组 / 概念桥 + BM25 五路信号，
 * 但它们**全是字面重合**。用户整句大白话（"手头的活儿先收起来回头再捞"）时，
 * 五路全部落空，`tool_search` 返回空 —— 模型拿不到 `git_stash_push` 的参数 schema。
 *
 * 走到量这条路的前提是**真语义向量**：实测（2026-11-30，nvidia `nemotron-3.5-embed-1b`，
 * 2048 维）相关对余弦 0.394、无关对 0.069 —— 有区分度。同一天实测"字符 n-gram 哈希投影"
 * 的相关/无关余弦是 0.15 / 0.13，**没有区分度**，已废弃（不做伪能力）。
 *
 * 因此本文件只留纯数学（归一化 / 余弦 / 余弦→分数 / 开关），
 * 向量从哪来由 `tool-embedding.ts` 的可注入客户端决定：
 * 无注入、无网络、无 key 时检索行为逐字回退到纯词法。
 */

/** 余弦绝对下限：低于它一律视为"不像"。落在这个区间才给分。 */
export const TOOL_VECTOR_MIN_COSINE = 0.35;

/** 语义近邻（空结果时的低置信参考）绝对地板：实测（8b，4096 维）噪声 top1 多在 0.15-0.20，
 *  0.12 是"连噪声都不到"的线；近邻只作参考、不进主结果，宁可多给两条。 */
export const TOOL_VECTOR_NEIGHBOR_MIN_COSINE = 0.12;

/** 近邻的相对地板：只有接近本轮最高余弦的才算近邻（0.85），防止把"勉强像"的灌进来。 */
export const TOOL_VECTOR_NEIGHBOR_RELATIVE = 0.85;

/** 向量支路能给词法已命中工具加的最高分：低于名字命中（60/100），
 *  它的定位是排序微调 + 全空兜底，不许翻掉模型点名的强命中。 */
export const TOOL_VECTOR_MAX_BONUS = 20;

/** L2 归一化（零向量原样返回，由调用方按 0 分处理）。 */
export function normalizeVector(values: readonly number[]): number[] {
  let norm = 0;
  for (const value of values) norm += value * value;
  if (norm <= 0) return [];
  const scale = 1 / Math.sqrt(norm);
  return values.map((value) => value * scale);
}

/** 余弦；任一为零向量返回 0。 */
export function cosineSimilarity(left: readonly number[], right: readonly number[]): number {
  let dot = 0;
  const length = Math.min(left.length, right.length);
  for (let i = 0; i < length; i++) dot += left[i]! * right[i]!;
  let a = 0;
  let b = 0;
  for (let i = 0; i < length; i++) {
    a += left[i]! * left[i]!;
    b += right[i]! * right[i]!;
  }
  if (a <= 0 || b <= 0) return 0;
  return dot / Math.sqrt(a * b);
}

/** 余弦 → 分数：低于门槛 0 分，门槛之上线性到 `maxScore`。 */
export function vectorScoreForCosine(
  cosine: number,
  minCosine = TOOL_VECTOR_MIN_COSINE,
  maxScore = TOOL_VECTOR_MAX_BONUS,
): number {
  if (!Number.isFinite(cosine) || cosine < minCosine) return 0;
  const span = Math.max(1 - minCosine, 1e-6);
  return maxScore * Math.min((cosine - minCosine) / span, 1);
}

/** 向量支路总开关：`IHUI_TOOL_EMBEDDINGS=0` 时关闭，检索逐字回退到纯词法。 */
export function toolEmbeddingsEnabled(): boolean {
  return process.env.IHUI_TOOL_EMBEDDINGS !== '0';
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
