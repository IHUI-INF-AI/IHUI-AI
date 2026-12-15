import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * 从 `.git/FETCH_HEAD` 里读 `main` 的分支头 sha(读不到返回 null)。
 *
 * 立因(2026-12-15,§0.6):git-guardian 与 git-refs-heal 各写一份 fetchHeadMain,
 * 逐字同体(差别只是各自的 GITDIR 常量)。行格式形如
 * `<40位sha>\t\tbranch 'main' of <url>`,只认 `main`;单行无分支名也认。
 * @param {string} gitdir
 * @returns {string|null}
 */
export function fetchHeadMain(gitdir) {
  let text
  try {
    text = readFileSync(join(gitdir, 'FETCH_HEAD'), 'utf8')
  } catch {
    return null
  }
  const lines = text.split('\n').filter((l) => /^[0-9a-f]{40}\b/.test(l.trim()))
  if (lines.length === 0) return null
  const mainLine = lines.find((l) => /branch\s+'?main'?\b/.test(l)) ?? (lines.length === 1 ? lines[0] : null)
  if (!mainLine) return null
  const m = mainLine.trim().match(/^([0-9a-f]{40})/)
  return m ? m[1] : null
}