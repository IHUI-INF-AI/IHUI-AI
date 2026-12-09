// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//
// 清目录的「rename 兜底」小工具。
//
// 立因(2026-12-08 实测):本机 unlink 被安全软件挂成 DeletePending —— fs.rmSync / rmdir /s
// 一律以 ENOTEMPTY 收场(文件删不掉,子项就永远非空),wxt/vite 自己清 .output 的每一轮都
// 炸在这里(部署 next build 连续 4 次失败,末次报错 rmdir 'apps/extension/.output/chrome-mv3/content-scripts')。
// rename 始终可用:把目标目录整体改名让开即可,旧残渣留在原地,由清理任务回收。
//
// 用法:
//   node scripts/lib/clear-dir-by-rename.mjs <dir> [<dir> ...] [--keep N] [--dry-run]
// --keep N  只保留最近 N 个 .stale-* 残渣(默认 2),更早的尝试真删(删不掉也不报错)。

import { existsSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'

function parseArgs(argv) {
  const dirs = []
  let keep = 2
  let dryRun = false
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--dry-run') dryRun = true
    else if (a === '--keep') { keep = Number(argv[++i]); if (!Number.isFinite(keep) || keep < 0) keep = 2 }
    else if (a.startsWith('--')) { /* 未知参数忽略 */ }
    else dirs.push(a)
  }
  return { dirs, keep, dryRun }
}

function stamp() {
  const d = new Date()
  const p = (n, l = 2) => String(n).padStart(l, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}${p(d.getMilliseconds(), 3)}`
}

function clearOne(dir, keep, dryRun) {
  const abs = resolve(dir)
  if (!existsSync(abs)) { console.log(`[clear-dir] 跳过(不存在): ${dir}`); return true }
  const target = `${abs}.stale-${stamp()}`
  if (dryRun) { console.log(`[clear-dir] dry-run 将改名: ${dir} -> ${basename(target)}`); return true }
  try {
    renameSync(abs, target)
    console.log(`[clear-dir] 改名让开: ${dir} -> ${basename(target)}`)
  } catch (err) {
    // 极端情况(目标被句柄独占):退回尽力删除,失败只告警不判死 —— 让上层构建自己决定
    try { rmSync(abs, { recursive: true, force: true }) } catch { /* ignore */ }
    if (existsSync(abs)) {
      console.error(`[clear-dir] 改名与删除都失败(句柄被占用?): ${dir} :: ${err?.message ?? err}`)
      return false
    }
    console.log(`[clear-dir] 已删除: ${dir}`)
  }
  // 回收更早的残渣(尽力而为;删不掉就留着)
  try {
    const base = basename(abs)
    const siblings = readdirSync(dirname(abs)).filter((n) => n.startsWith(`${base}.stale-`)).sort()
    const stale = siblings.slice(0, Math.max(0, siblings.length - keep))
    for (const s of stale) {
      try { rmSync(join(dirname(abs), s), { recursive: true, force: true }) } catch { /* ignore */ }
    }
  } catch { /* ignore */ }
  return true
}

const { dirs, keep, dryRun } = parseArgs(process.argv.slice(2))
if (dirs.length === 0) {
  console.error('[clear-dir] 缺少目录参数。用法: clear-dir-by-rename.mjs <dir>... [--keep N] [--dry-run]')
  process.exit(2)
}
let ok = true
for (const d of dirs) if (!clearOne(d, keep, dryRun)) ok = false
process.exit(ok ? 0 : 1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
