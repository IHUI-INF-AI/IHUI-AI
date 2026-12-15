import { execFileSync } from 'node:child_process'
import path from 'node:path'

/**
 * 读暂存区里「新增/复制/修改/改名」的文件(绝对路径);读不到就按未判定退出。
 *
 * 立因(2026-12-15,§0.6):check-i18n-data-keys 与 check-i18n-placeholder-arity
 * 各写一份 stagedFiles,逐字同体。
 * @param {string} root 仓库根
 * @returns {string[]}
 */
export function stagedFilesOf(root) {
  try {
    const out = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMR'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      windowsHide: true,
    })
    return out
      .split(/\r?\n/)
      .filter(Boolean)
      .map((f) => path.join(root, f))
  } catch (e) {
    console.error(`❌ 未判定:读不到暂存区文件清单 — ${e.message}`)
    process.exit(2)
  }
}