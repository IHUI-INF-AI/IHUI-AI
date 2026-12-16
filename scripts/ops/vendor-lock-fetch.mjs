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
import http from 'node:http'
import https from 'node:https'
import { createWriteStream } from 'node:fs'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '..', '..')
const lockPath = path.join(repo, 'deploy', 'machine', 'vendor.lock.json')
// 开发机仓库在 <盘>:\IHUI-AI（devenv = <盘>:\DevEnv）；生产机仓库在 <盘>:\DevEnv\ihui-prod（父目录本身就是 DevEnv）
const repoParent = path.dirname(repo)
const devenv =
  process.env.IHUI_DEVENV_ROOT ||
  (path.basename(repoParent).toLowerCase() === 'devenv' ? repoParent : path.resolve(repoParent, 'DevEnv'))
const verifyOnly = process.argv.includes('--verify')
const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'))
const DIRECT = /\.(zip|exe|msi|tar\.gz)(\?.*)?$/i
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex')
const fileSha256 = (file) =>
  new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256')
    fs.createReadStream(file)
      .on('data', (c) => h.update(c))
      .on('end', () => resolve(h.digest('hex')))
      .on('error', reject)
  })

/** 流式下载（跟随跳转、不设整包 body 超时，避免大文件被 undici 300s body timeout 掐断） */
function downloadOnce(url, dest, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 8) return reject(new Error('redirect too many'))
    const mod = url.startsWith('https:') ? https : http
    const req = mod.get(url, { headers: { 'User-Agent': 'ihui-vendor-lock-fetch' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume()
        return resolve(
          downloadOnce(new URL(res.headers.location, url).toString(), dest, redirects + 1),
        )
      }
      if (res.statusCode !== 200) {
        res.resume()
        return reject(new Error(`HTTP ${res.statusCode}`))
      }
      pipeline(res, createWriteStream(dest)).then(resolve, reject)
    })
    req.setTimeout(120000, () => req.destroy(new Error('response timeout')))
    req.on('error', reject)
  })
}

async function downloadWithRetry(url, dest, attempts = 4) {
  const part = `${dest}.part`
  let lastErr
  for (let i = 1; i <= attempts; i++) {
    try {
      await downloadOnce(url, part)
      fs.renameSync(part, dest)
      return
    } catch (err) {
      lastErr = err
      try {
        fs.unlinkSync(part)
      } catch {}
      console.log(`RETRY ${i}/${attempts} ${err.message}`)
      if (i < attempts) await new Promise((r) => setTimeout(r, 2000 * i))
    }
  }
  throw lastErr
}
let changed = false,
  bad = 0,
  ok = 0

for (const v of lock.vendors) {
  if (!DIRECT.test(v.url)) {
    console.log(`SKIP  ${v.name}（非直链，人工处理）`)
    continue
  }
  const fileName = decodeURIComponent(new URL(v.url).pathname.split('/').pop())
  const outDir = path.join(devenv, 'tools', 'vendor', v.name)
  const outFile = path.join(outDir, fileName)
  if (verifyOnly) {
    if (!fs.existsSync(outFile)) {
      console.log(`MISS  ${v.name}  未找到 ${outFile}`)
      bad++
      continue
    }
    const h = await fileSha256(outFile)
    if (v.sha256 && v.sha256 !== h) {
      console.log(`BAD   ${v.name}  sha256 不符: lock=${v.sha256} file=${h}`)
      bad++
    } else {
      console.log(`OK    ${v.name}`)
      ok++
    }
    continue
  }
  if (!fs.existsSync(outFile) || !v.sha256) {
    console.log(`GET   ${v.name}  ${v.url}`)
    fs.mkdirSync(outDir, { recursive: true })
    try {
      await downloadWithRetry(v.url, outFile)
    } catch (err) {
      console.log(`FAIL  ${v.name}  ${err.message}`)
      bad++
      continue
    }
    v.sha256 = await fileSha256(outFile)
    v.size = fs.statSync(outFile).size
    changed = true
    console.log(`DONE  ${v.name}  ${v.size}B  sha256=${v.sha256}`)
  }
  const h = await fileSha256(outFile)
  if (v.sha256 !== h) {
    console.log(`BAD   ${v.name}  本地文件与锁不符`)
    bad++
  } else ok++
}
if (changed) {
  lock.updatedAt = new Date().toISOString().slice(0, 10)
  fs.writeFileSync(lockPath, JSON.stringify(lock, null, 2) + '\n')
  console.log('vendor.lock.json 已回填')
}
console.log(`SUMMARY ok=${ok} bad=${bad}`)
process.exit(bad ? 1 : 0)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
