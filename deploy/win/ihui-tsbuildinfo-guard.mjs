// 2026-12-18 部署提速:TypeScript 增量缓存预检。
// TS5.9 在源码同步删过文件后,旧 buildinfo 的 fileNames 仍含已删路径,tsc 会先花约 40s
// 报 TS6053,再由部署环删除 buildinfo 重跑全量。这里在启动 tsc 之前先查缺文件:
//   - 有缺失 ⇒ 直接丢弃旧 buildinfo,一次全量类型检查(不再浪费第一遍);
//   - 无缺失 ⇒ 保留 buildinfo,继续复用增量检查。
// 只读文件表并核对存在性,不改任何源码;判定失败方向是删缓存走全量,不会放宽类型检查。
import fs from 'node:fs'
import path from 'node:path'

const bi = process.argv[2]
if (!bi || !fs.existsSync(bi)) process.exit(0)

try {
  const j = JSON.parse(fs.readFileSync(bi, 'utf8'))
  const dir = path.dirname(bi)
  const names = Array.isArray(j.fileNames) ? j.fileNames : []
  const missing = []
  for (const f of names) {
    if (typeof f !== 'string' || f.includes('node_modules')) continue
    if (!fs.existsSync(path.resolve(dir, f))) missing.push(f)
  }
  if (missing.length > 0) {
    fs.rmSync(bi, { force: true })
    console.log(
      `[tsbuildinfo-guard] 发现 ${missing.length} 个已删源码文件仍在增量缓存,已丢弃旧 buildinfo 直接全量类型检查(避免 TS6053 重试):${missing.slice(0, 3).join(', ')}`,
    )
  } else {
    console.log(`[tsbuildinfo-guard] 增量缓存无缺文件(文件表 ${names.length} 枚),继续复用增量类型检查`)
  }
} catch (e) {
  try {
    fs.rmSync(bi, { force: true })
  } catch {}
  console.log(`[tsbuildinfo-guard] WARN buildinfo 不可读,已丢弃走全量:${e && e.message ? e.message : e}`)
}