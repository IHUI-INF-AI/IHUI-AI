/**
 * `git ls-files -z` / `git ls-tree -z` 记录解析 —— 单一真相源(2026-12-15,§0.6)。
 *
 * 同时被 ESM 脚本(isolated-git)与 CommonJS 钩子库(index-pin-guard)消费,
 * 因此用 `.cjs` 写成双方都能加载的格式;ESM 侧通过命名导入使用。
 *
 * 每条 NUL 分隔记录形如:`<mode> <blob> <stage>\t<path>`。
 */
function parseLsFilesZ(text) {
  const out = []
  for (const rec of String(text ?? '').split('\u0000')) {
    if (!rec) continue
    const tab = rec.indexOf('\t')
    if (tab < 0) continue
    const meta = rec.slice(0, tab).trim().split(/\s+/)
    if (meta.length < 3) continue
    out.push({ mode: meta[0], blob: meta[1], stage: Number(meta[2]), path: rec.slice(tab + 1) })
  }
  return out
}

module.exports = { parseLsFilesZ }