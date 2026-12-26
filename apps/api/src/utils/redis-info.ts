// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/** Redis INFO 文本解析单源:监控详情页与大屏直连兜底共用。 */
export function parseRedisInfo(info: string): Record<string, Record<string, string>> {
  const sections: Record<string, Record<string, string>> = {}
  let currentSection = ''
  for (const line of info.split('\n')) {
    const trimmed = line.trim()
    if (trimmed.startsWith('# ')) {
      currentSection = trimmed.slice(2)
      sections[currentSection] = {}
    } else if (currentSection && trimmed.includes(':')) {
      const sep = trimmed.indexOf(':')
      const section = sections[currentSection]
      if (section) {
        section[trimmed.slice(0, sep)] = trimmed.slice(sep + 1)
      }
    }
  }
  return sections
}

/** 读取数值型 INFO 字段;缺失或非数字返回 null,不把未采到当成 0。 */
export function redisInfoNumber(
  parsed: Record<string, Record<string, string>>,
  section: string,
  key: string,
): number | null {
  const raw = parsed[section]?.[key]
  if (raw === undefined) return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : null
}
