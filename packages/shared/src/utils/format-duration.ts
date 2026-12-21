// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

export interface DurationMsFormatOptions {
  /** 空值、非法值或（启用 emptyOnZero 时的）0 的回退文本。 */
  empty?: string
  /** 0 毫秒是否也按“无时长”返回回退文本。 */
  emptyOnZero?: boolean
  /** 不足 1 秒时是否四舍五入到整数毫秒；默认保留原值。 */
  roundSubMs?: boolean
  /** 秒档小数位数，可按毫秒值动态决定。 */
  secondsFractionDigits?: number | ((ms: number) => number)
  /** 分钟档小数位数。 */
  minutesFractionDigits?: number
  /** 小时档小数位数。 */
  hoursFractionDigits?: number
  /** 是否允许展示到分钟档。 */
  includeMinutes?: boolean
  /** 是否允许展示到小时档（需同时开启 includeMinutes）。 */
  includeHours?: boolean
}

/**
 * 毫秒时长的紧凑展示（ms / s / min / h），跨端共用。
 * 不同页面的小数位、回退符、是否进位到分钟/小时由选项决定，行为与原有页面保持一致。
 */
export function formatDurationCompactMs(
  ms: number | null | undefined,
  options: DurationMsFormatOptions = {},
): string {
  const {
    empty = '',
    emptyOnZero = false,
    roundSubMs = false,
    secondsFractionDigits = 1,
    minutesFractionDigits = 1,
    hoursFractionDigits = 1,
    includeMinutes = false,
    includeHours = false,
  } = options
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return empty
  if (emptyOnZero && ms === 0) return empty
  if (ms < 0) return empty
  if (ms < 1000) return `${roundSubMs ? Math.round(ms) : ms}ms`
  const seconds = ms / 1000
  if (!includeMinutes || seconds < 60) {
    const digits =
      typeof secondsFractionDigits === 'function'
        ? secondsFractionDigits(ms)
        : secondsFractionDigits
    return `${seconds.toFixed(digits)}s`
  }
  const minutes = seconds / 60
  if (!includeHours || minutes < 60) return `${minutes.toFixed(minutesFractionDigits)}min`
  return `${(minutes / 60).toFixed(hoursFractionDigits)}h`
}
