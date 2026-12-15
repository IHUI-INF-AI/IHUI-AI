import { resolve, sep } from 'node:path'

const normalized = (p) => String(p).split(sep).join('/')

function canonicalPath(p, caseInsensitive) {
  let s = normalized(resolve(p)).replace(/\/+$/, '')
  if (caseInsensitive) s = s.toLowerCase()
  return s
}

/**
 * 判断 target 是否严格位于 root 目录之内。
 *
 * includeRoot=false 时 root 自身不算内部;默认大小写不敏感,保留归档清理脚本在
 * Windows 盘符/大小写形态不一致时的历史口径。前缀比较必须带目录分隔符,避免
 * `/archive-evil` 被误判为 `/archive` 的子目录。
 */
export function isPathInside(root, target, {
  caseInsensitive = true,
  includeRoot = false,
} = {}) {
  const r = canonicalPath(root, caseInsensitive)
  const q = canonicalPath(target, caseInsensitive)
  if (includeRoot && q === r) return true
  return q.length > r.length && q.startsWith(`${r}/`)
}
