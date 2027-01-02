// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 外语长尾页磁盘 HTML 缓存（deploy/run/edge-html-disk-cache）按 Web 构建版本前 10 位分目录：
// 每次构建/切版 revision 变化就新建版本目录，旧版本目录不再被读取却从未清理。
// 2027-01-03 实测 124 个版本目录 / 14.19GB（约 10GB/天，30 天约 300GB）。
// 本模块按“当前版本 + 最近 N 个旧版本”保留，其余旧版本目录整目录回收，并保证不碰当前版本目录。
import { promises as fsp } from 'node:fs'
import { join } from 'node:path'

const DEFAULT_KEEP_OLD_REVISIONS = 2

/**
 * 回收过期构建版本缓存目录。只删 DIRECTORY 入口中非当前版本、非隐藏、且排在最近 keepOldRevisions 之外的目录。
 * @param {string} root 磁盘缓存根目录（如 deploy/run/edge-html-disk-cache）
 * @param {string} currentRevision 当前活跃构建 revision（取前 10 位作为目录名）
 * @param {{ keepOldRevisions?: number }} [options]
 * @returns {Promise<{ removed: number, kept: number, failed: number, removedNames: string[] }>}
 */
export async function pruneStaleDiskHtmlCacheRevisions(root, currentRevision, options = {}) {
  const summary = { removed: 0, kept: 0, failed: 0, removedNames: [] }
  const dir = String(root || '').trim()
  const current = String(currentRevision || '').trim().slice(0, 10)
  if (!dir || !current) return summary
  const rawKeep = options.keepOldRevisions
  const keepOldRevisions = Number.isFinite(Number(rawKeep)) && Number(rawKeep) >= 0
    ? Math.floor(Number(rawKeep))
    : DEFAULT_KEEP_OLD_REVISIONS
  let entries
  try { entries = await fsp.readdir(dir, { withFileTypes: true }) } catch { return summary }
  const old = []
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === current || entry.name.startsWith('.')) continue
    const full = join(dir, entry.name)
    try {
      const st = await fsp.stat(full)
      if (!st.isDirectory()) continue
      old.push({ name: entry.name, full, mtimeMs: Number(st.mtimeMs) || 0 })
    } catch { summary.failed += 1 }
  }
  old.sort((a, b) => (b.mtimeMs - a.mtimeMs) || (a.name < b.name ? -1 : 1))
  const keepNames = new Set(old.slice(0, keepOldRevisions).map((item) => item.name))
  summary.kept = keepNames.size + 1
  for (const item of old) {
    if (keepNames.has(item.name)) continue
    try {
      await fsp.rm(item.full, { recursive: true, force: true })
      summary.removed += 1
      summary.removedNames.push(item.name)
    } catch { summary.failed += 1 }
  }
  return summary
}

export { DEFAULT_KEEP_OLD_REVISIONS }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
