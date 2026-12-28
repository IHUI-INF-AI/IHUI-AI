// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 专用计费模型的官方价口径（2026-12-27 立）。
 *
 * 嵌入/重排/图像/视频/音频等专用能力不按普通文本 token 的输入/输出双价展示。
 * 只有「我方计价单位」与「厂商官方计价单位」一致时，才计算官方价基准倍率；
 * 厂商按质量/规格分档时保留区间，不把区间压成单一假数字。
 */
export type OfficialSpecializedBillingUnit =
  'input_token' | 'image' | 'second' | 'call' | 'song' | 'task'

export interface OfficialSpecializedPrice {
  /** 官方计价单位（与我方售价单位一致时才有倍率） */
  unit: OfficialSpecializedBillingUnit
  /** 官方价下限（人民币元/单位） */
  minYuan: number
  /** 官方价上限（人民币元/单位）；固定价时为 null */
  maxYuan: number | null
  /** 我方实付价 ÷ 官方价（下限倍率）；单位不一致或缺少售价时为 null */
  multiplierMin: number | null
  /** 官方价倍率上限；固定价时与 multiplierMin 相同 */
  multiplierMax: number | null
}
