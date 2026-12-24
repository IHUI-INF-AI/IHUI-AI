// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 视频代理计费的参数归一工具。
 *
 * 计费与真正发给上游的 payload 必须共用同一份归一结果：嵌套参数覆盖、Seedance
 * prompt 内嵌指令都可能改变实际生成时长/分辨率/数量，只读外层字段会少收。
 */

/** 视频分辨率档位折算成计费秒当量（480P=1、720P=2、1080P=4，覆盖官方分档价差）。 */
export function videoResolutionFactor(raw: unknown, fallback: number): number {
  if (typeof raw !== 'string' || !raw.trim()) return fallback
  const v = raw.toLowerCase()
  if (v.includes('4k')) return 6
  if (v.includes('1080')) return 4
  if (v.includes('720')) return 2
  if (v.includes('480')) return 1
  return fallback
}

/** 视频时长：非正/非法时回落到上游默认秒数，保证按秒计费不按 1 秒漏收。 */
export function videoDurationSeconds(raw: unknown, fallback: number): number {
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(n) || n <= 0) return fallback
  return Math.max(1, Math.ceil(n))
}

/**
 * Seedance/即梦视频把时长、分辨率作为 `--duration 10 --resolution 1080p` 指令嵌在
 * prompt 文本里（火山方舟协议），外界字段不传时上游仍按指令生成长/高清视频。
 * 计费前必须解析同一份指令，否则默认 5 秒/1 倍计费会被 prompt 绕过。
 */
export function seedancePromptDuration(prompt: string): string | undefined {
  const match = /--(?:duration|dur)\s+([0-9]+(?:\.[0-9]+)?)/i.exec(prompt)
  return match?.[1]
}

export function seedancePromptResolution(prompt: string): string | undefined {
  const match = /--(?:resolution|rs)\s+([A-Za-z0-9_-]+)/i.exec(prompt)
  return match?.[1]
}

/** 剥离 prompt 里的时长/分辨率指令，改由服务端按归一后的最终值统一追加，避免多指令冲突。 */
export function stripSeedanceBillingDirectives(prompt: string): string {
  return prompt
    .replace(/--(?:resolution|rs|duration|dur)\b(?:\s+|=)?[^\s-]*/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
}