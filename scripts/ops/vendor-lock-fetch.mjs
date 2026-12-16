// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// vendor-lock-fetch.mjs — 第三方开源件下载 + sha256 回填/核验（2026-12-16 立）
// 用法：
//   node scripts/ops/vendor-lock-fetch.mjs            # 下载缺失件并把 sha256 回填进 deploy/machine/vendor.lock.json
//   node scripts/ops/vendor-lock-fetch.mjs --verify   # 只核验已下载文件 sha256 是否与锁文件一致（不联网）
// 只处理能直连下载的条目（.zip/.exe/.msi）；非直链条目（npm/uv/最新页）打印 SKIP 交人工。
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '..', '..')
const lockPath = path.join(repo, 'deploy', 'machine', 'vendor.lock.json')
const devenv = process.env.IHUI_DEVENV_ROOT || path.resolve(path.dirname(repo), 'DevEnv')
const verifyOnly = process.argv.includes('--verify')
const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'))
const DIRECT = /\.(zip|exe|msi|tar\.gz)(\?.*)?$/i
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex')
let changed = false, bad = 0, ok = 0

for (const v of lock.vendors) {
  if (!DIRECT.test(v.url)) { console.log(`SKIP  ${v.name}（非直链，人工处理）`); continue }
  const fileName = decodeURIComponent(new URL(v.url).pathname.split('/').pop())
  const outDir = path.join(devenv, 'tools', 'vendor', v.name)
  const outFile = path.join(outDir, fileName)
  if (verifyOnly) {
    if (!fs.existsSync(outFile)) { console.log(`MISS  ${v.name}  未找到 ${outFile}`); bad++; continue }
    const h = sha256(fs.readFileSync(outFile))
    if (v.sha256 && v.sha256 !== h) { console.log(`BAD   ${v.name}  sha256 不符: lock=${v.sha256} file=${h}`); bad++ } else { console.log(`OK    ${v.name}`); ok++ }
    continue
  }
  if (!fs.existsSync(outFile) || !v.sha256) {
    console.log(`GET   ${v.name}  ${v.url}`)
    // 单文件 240s 无进展即中断（2026-12-16 实测：开发机到 GitHub release CDN 会挂死无超时）
    const res = await fetch(v.url, { signal: AbortSignal.timeout(240000) })
    if (!res.ok) { console.log(`FAIL  ${v.name}  HTTP ${res.status}`); bad++; continue }
    const buf = Buffer.from(await res.arrayBuffer())
    fs.mkdirSync(outDir, { recursive: true })
    fs.writeFileSync(outFile, buf)
    v.sha256 = sha256(buf); v.size = buf.length; changed = true
    console.log(`DONE  ${v.name}  ${buf.length}B  sha256=${v.sha256}`)
  }
  const h = sha256(fs.readFileSync(outFile))
  if (v.sha256 !== h) { console.log(`BAD   ${v.name}  本地文件与锁不符`); bad++ } else ok++
}
if (changed) { lock.updatedAt = new Date().toISOString().slice(0, 10); fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n') ; console.log('vendor.lock.json 已回填') }
console.log(`SUMMARY ok=${ok} bad=${bad}`)
process.exit(bad ? 1 : 0)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
