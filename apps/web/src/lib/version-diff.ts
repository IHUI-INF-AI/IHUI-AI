// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 文件历史版本的纯文本行级对比（2026-12-26 立）。
 *
 * 与 Word 版本对比共用的差异结果结构：先去掉公共前后缀，再在中间窗口做 LCS，
 * 避免整篇大文档占满内存；输出按原顺序列出新增/删除行及计数，供版本历史面板直接渲染。
 */
export interface VersionTextChange {
  id: string
  kind: 'insert' | 'delete'
  text: string
}

export interface VersionTextDiff {
  inserted: number
  deleted: number
  unchanged: number
  changes: VersionTextChange[]
}

const MAX_DIFF_LINES = 1200

function splitLines(text: string): string[] {
  const normalized = text.replace(/\r\n?/g, '\n')
  if (!normalized) return []
  return normalized.split('\n')
}

export function diffVersionLines(beforeText: string, afterText: string): VersionTextDiff {
  const before = splitLines(beforeText)
  const after = splitLines(afterText)
  let prefix = 0
  while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) {
    prefix += 1
  }
  let suffix = 0
  while (
    suffix < before.length - prefix &&
    suffix < after.length - prefix &&
    before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
  ) {
    suffix += 1
  }
  const aMid = before.slice(prefix, before.length - suffix)
  const bMid = after.slice(prefix, after.length - suffix)
  if (aMid.length > MAX_DIFF_LINES || bMid.length > MAX_DIFF_LINES) {
    const changes: VersionTextChange[] = []
    let deleted = 0
    let inserted = 0
    for (const text of aMid) {
      deleted += 1
      changes.push({ id: `d-${deleted}`, kind: 'delete', text })
    }
    for (const text of bMid) {
      inserted += 1
      changes.push({ id: `i-${inserted}`, kind: 'insert', text })
    }
    return { inserted, deleted, unchanged: prefix + suffix, changes }
  }
  const a = aMid
  const b = bMid
  const n = a.length
  const m = b.length
  const width = m + 1
  const dp = new Uint16Array((n + 1) * width)
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i * width + j] =
        a[i] === b[j]
          ? dp[(i + 1) * width + j + 1]! + 1
          : Math.max(dp[(i + 1) * width + j]!, dp[i * width + j + 1]!)
    }
  }
  const changes: VersionTextChange[] = []
  let inserted = 0
  let deleted = 0
  let unchanged = prefix + suffix
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      unchanged += 1
      i += 1
      j += 1
    } else if (dp[(i + 1) * width + j]! >= dp[i * width + j + 1]!) {
      deleted += 1
      changes.push({ id: `d-${deleted}-${i}`, kind: 'delete', text: a[i] ?? '' })
      i += 1
    } else {
      inserted += 1
      changes.push({ id: `i-${inserted}-${j}`, kind: 'insert', text: b[j] ?? '' })
      j += 1
    }
  }
  while (i < n) {
    deleted += 1
    changes.push({ id: `d-${deleted}-${i}`, kind: 'delete', text: a[i] ?? '' })
    i += 1
  }
  while (j < m) {
    inserted += 1
    changes.push({ id: `i-${inserted}-${j}`, kind: 'insert', text: b[j] ?? '' })
    j += 1
  }
  return { inserted, deleted, unchanged, changes }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
