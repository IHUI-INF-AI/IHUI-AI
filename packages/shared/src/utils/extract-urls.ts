function isHttpUrl(value: string): boolean {
  return /^https?:\/\/\S+$/.test(value)
}

/** 深度遍历结果对象收集其中的 URL(素材图/合成视频链接),媒体类字段优先,去重且最多 8 层。 */
export function extractUrlsFromResult(result: unknown): string[] {
  const urls: string[] = []
  const seen = new Set<string>()
  const push = (value: unknown): void => {
    if (typeof value === 'string' && isHttpUrl(value) && !seen.has(value)) {
      seen.add(value)
      urls.push(value)
    }
  }
  const walk = (node: unknown, depth: number): void => {
    if (depth > 8 || node === null || node === undefined) return
    if (typeof node === 'string') {
      push(node)
      return
    }
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1)
      return
    }
    if (typeof node !== 'object') return
    const record = node as Record<string, unknown>
    for (const key of ['video_url', 'url', 'cover_url', 'thumbnail_url']) {
      push(record[key])
    }
    for (const value of Object.values(record)) {
      if (value && typeof value === 'object') walk(value, depth + 1)
    }
  }
  walk(result, 0)
  return urls
}
