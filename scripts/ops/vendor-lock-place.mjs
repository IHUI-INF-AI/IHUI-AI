#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * vendor-lock-place — 把 vendor.lock.json 里已下载并校验过的第三方包解压/落位到 target（2026-12-17 立）。
 *
 * 立因：换机自举链在 12-16 补齐了"清单 → 仓库件/自写件"(install-machine.ps1 -Apply) 与
 * "第三方件下载 + sha256 回填"(vendor-lock-fetch.mjs)，但两者之间缺最后一跳：
 * 下载物只躺在 <DevEnv>/tools/vendor/<name>/ 的 .zip/.tar.gz/.msi 里，vendor.lock 的 target
 * （monitor/prometheus/...、runtimes/node22-lts、runtimes/keycloak-26.1.4 ...）没有任何脚本落位。
 * 结果：换机后 12 个第三方件哈希全 OK，install-machine 体检却仍有 19 服务 / 34 任务判 missingFile。
 *
 * 做的事（只碰 vendor.lock 自己声明的 target，不猜路径）：
 *  1) 落位前先核 cache 文件 sha256 == lock[].sha256（核不过不落，防带病解压）；
 *  2) .zip / .tar.gz 纯 Node 内置解析解到同级 staging 目录 → 单顶层目录自动拍平 → 移入 target；
 *     target 是文件名（如 monitor/bin/postgres_exporter.exe）→ 在解出的树里按同名文件搬到 target；
 *  3) 直接下载的单文件 .exe → 拷到 target；
 *  4) .msi 安装包不静默安装（skip-manual，redis-windows 的 target 已由安装器/人带）；
 *  5) target === 'system'（pwsh）→ skip-system，系统自管；
 *  6) target 已在位 → in-place，天然幂等（重复 --apply 零动作）。
 *
 * 用法：
 *   node scripts/ops/vendor-lock-place.mjs              # 只报计划（dry-run，不写盘）
 *   node scripts/ops/vendor-lock-place.mjs --apply      # 解压/拷贝到 target
 *   node scripts/ops/vendor-lock-place.mjs --verify     # 只核验 target 是否在位（不联网不写盘）
 *   node scripts/ops/vendor-lock-place.mjs --json       # 机器可读（配合 --apply / --verify）
 *
 * 退出码：0 无失败 / 1 --apply 或 --verify 有未落位或失败（明细看输出）。
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '..', '..')
const lockPath = process.env.IHUI_VENDOR_LOCK || path.join(repo, 'deploy', 'machine', 'vendor.lock.json')
// 与 vendor-lock-fetch 同一套根目录约定：开发机 <盘>:\IHUI-AI（devenv=<盘>:\DevEnv），
// 生产机 <盘>:\DevEnv\ihui-prod（父目录本身就是 DevEnv）。
const repoParent = path.dirname(repo)
const devenv =
  process.env.IHUI_DEVENV_ROOT ||
  (path.basename(repoParent).toLowerCase() === 'devenv' ? repoParent : path.resolve(repoParent, 'DevEnv'))

const args = process.argv.slice(2)
const APPLY = args.includes('--apply')
const VERIFY = args.includes('--verify')
const JSON_OUT = args.includes('--json')

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex')
const fileSha256 = (file) => sha256(fs.readFileSync(file))

/** 条目名 → 安全段数组；绝对路径 / 盘符 / `..` / 空名一律 null（解压炸弹与路径穿越不落盘） */
function safeSegments(name) {
  const norm = String(name).replace(/\\/g, '/').replace(/^\.\//, '')
  if (!norm || norm.startsWith('/') || /^[A-Za-z]:/.test(norm)) return null
  const segs = norm.split('/').filter((s) => s && s !== '.')
  if (!segs.length || segs.some((s) => s === '..')) return null
  return segs
}

/** 读 zip 中央目录，返回 [{name, method, data(压缩态)}]；只支持 store(0)/deflate(8) 两种（够用） */
function readZipEntries(buf) {
  let eocd = -1
  const min = Math.max(0, buf.length - 65557)
  for (let i = buf.length - 22; i >= min; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new Error('zip: EOCD not found')
  const count = buf.readUInt16LE(eocd + 10)
  let p = buf.readUInt32LE(eocd + 16)
  const entries = []
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('zip: bad central directory entry')
    const method = buf.readUInt16LE(p + 10)
    const compSize = buf.readUInt32LE(p + 20)
    const nameLen = buf.readUInt16LE(p + 28)
    const extraLen = buf.readUInt16LE(p + 30)
    const commentLen = buf.readUInt16LE(p + 32)
    const localOffset = buf.readUInt32LE(p + 42)
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen)
    p += 46 + nameLen + extraLen + commentLen
    const lNameLen = buf.readUInt16LE(localOffset + 26)
    const lExtraLen = buf.readUInt16LE(localOffset + 28)
    const dataStart = localOffset + 30 + lNameLen + lExtraLen
    entries.push({ name, method, data: buf.subarray(dataStart, dataStart + compSize) })
  }
  return entries
}

function extractZipTo(buf, outDir) {
  const entries = readZipEntries(buf)
  let written = 0
  for (const e of entries) {
    const segs = safeSegments(e.name)
    if (!segs) continue
    const dest = path.join(outDir, ...segs)
    if (e.name.endsWith('/')) {
      fs.mkdirSync(dest, { recursive: true })
      continue
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    const data = e.method === 0 ? e.data : e.method === 8 ? zlib.inflateRawSync(e.data) : null
    if (!data) throw new Error(`zip: unsupported compression method ${e.method} for ${e.name}`)
    fs.writeFileSync(dest, data)
    written++
  }
  return written
}

/** 读 .tar.gz：支持 ustar prefix、GNU L 长名、pax x 头 (path=)，其余类型略过 */
function readTarEntries(gzBuf) {
  const buf = zlib.gunzipSync(gzBuf)
  const entries = []
  let off = 0
  let nextName = null
  const cstr = (start, len) => {
    const s = buf.subarray(start, start + len)
    const z = s.indexOf(0)
    return s.toString('utf8', 0, z === -1 ? s.length : z)
  }
  while (off + 512 <= buf.length) {
    const h = buf.subarray(off, off + 512)
    if (h.every((b) => b === 0)) break
    const name = cstr(off, 100)
    const size = parseInt(cstr(off + 124, 12).trim() || '0', 8) || 0
    const type = String.fromCharCode(buf[off + 156] || 48)
    const prefix = cstr(off + 345, 155)
    const dataStart = off + 512
    const data = buf.subarray(dataStart, dataStart + size)
    off = dataStart + Math.ceil(size / 512) * 512
    if (type === 'x') {
      // pax 扩展头：记录形如 "<len> <key>=<value>\n"
      let q = 0
      while (q < data.length) {
        const sp = data.indexOf(0x20, q)
        if (sp < 0) break
        const len = parseInt(data.toString('utf8', q, sp), 10)
        if (!len || len <= 0) break
        const rec = data.toString('utf8', sp + 1, q + len).replace(/\n$/, '')
        const eq = rec.indexOf('=')
        if (eq > 0 && rec.slice(0, eq) === 'path') nextName = rec.slice(eq + 1)
        q += len
      }
      continue
    }
    if (type === 'g') continue
    if (type === 'L') {
      nextName = data.toString('utf8').replace(/\0+$/, '')
      continue
    }
    let full = nextName || (prefix ? prefix + '/' + name : name)
    nextName = null
    full = full.replace(/^\.\//, '')
    if (type === '5') entries.push({ name: full.endsWith('/') ? full : full + '/', dir: true, data: null })
    else if (type === '0' || type === '7') entries.push({ name: full, dir: false, data })
  }
  return entries
}

function extractTarGzTo(gzBuf, outDir) {
  const entries = readTarEntries(gzBuf)
  let written = 0
  for (const e of entries) {
    const segs = safeSegments(e.name)
    if (!segs) continue
    const dest = path.join(outDir, ...segs)
    if (e.dir) {
      fs.mkdirSync(dest, { recursive: true })
      continue
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true })
    fs.writeFileSync(dest, e.data)
    written++
  }
  return written
}

function moveDirContents(fromDir, toDir) {
  fs.mkdirSync(toDir, { recursive: true })
  for (const name of fs.readdirSync(fromDir)) {
    fs.renameSync(path.join(fromDir, name), path.join(toDir, name))
  }
}

function findFileByBasename(dir, basename) {
  const want = basename.toLowerCase()
  const stack = [dir]
  while (stack.length) {
    const cur = stack.pop()
    for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, ent.name)
      if (ent.isDirectory()) stack.push(full)
      else if (ent.name.toLowerCase() === want) return full
    }
  }
  return null
}

/** 单个 vendor 的解压/落位（target 必须不在位；调用方已核完 sha256） */
function placeOne(row) {
  const lower = row.cacheFile.toLowerCase()
  if (lower.endsWith('.msi')) return 'skip-manual'
  fs.mkdirSync(path.dirname(row.target), { recursive: true })
  if (lower.endsWith('.exe')) {
    fs.copyFileSync(row.cacheFile, row.target)
    return 'placed'
  }
  const isZip = lower.endsWith('.zip')
  const isTar = lower.endsWith('.tar.gz') || lower.endsWith('.tgz')
  if (!isZip && !isTar) return 'skip-manual'
  const stage = row.target + '.vendor-stage'
  fs.rmSync(stage, { recursive: true, force: true })
  fs.mkdirSync(stage, { recursive: true })
  try {
    const buf = fs.readFileSync(row.cacheFile)
    if (isZip) extractZipTo(buf, stage)
    else extractTarGzTo(buf, stage)
    if (/\.(exe|dll|bat|cmd)$/i.test(row.target)) {
      const found = findFileByBasename(stage, path.basename(row.target))
      if (!found) return 'failed: target file not found in archive'
      fs.copyFileSync(found, row.target)
    } else {
      const kids = fs.readdirSync(stage, { withFileTypes: true })
      const srcDir = kids.length === 1 && kids[0].isDirectory() ? path.join(stage, kids[0].name) : stage
      moveDirContents(srcDir, row.target)
    }
    return 'placed'
  } finally {
    fs.rmSync(stage, { recursive: true, force: true })
  }
}

function main() {
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'))
  const rows = []
  for (const v of lock.vendors || []) {
    const cacheDir = path.join(devenv, 'tools', 'vendor', v.name)
    let files = []
    try {
      files = fs.readdirSync(cacheDir).filter((f) => !f.endsWith('.part'))
    } catch {}
    const cacheFile = files.length ? path.join(cacheDir, files[0]) : null
    const target = v.target === 'system' ? null : path.join(devenv, ...String(v.target).split('/'))
    let status
    if (!target) status = 'skip-system'
    else if (fs.existsSync(target)) status = 'in-place'
    else if (VERIFY && !APPLY) status = 'missing'
    else if (!cacheFile) status = 'missing-cache'
    else if (!v.sha256 || fileSha256(cacheFile) !== String(v.sha256).toLowerCase()) status = 'sha-mismatch'
    else if (!APPLY) status = 'would-place'
    else {
      try {
        status = placeOne({ vendor: v, cacheFile, target })
      } catch (e) {
        status = 'failed: ' + (e && e.message ? e.message : String(e))
      }
    }
    rows.push({ name: v.name, version: v.version, target: v.target, cacheFile, status })
  }
  const failed = rows.filter((r) => r.status.startsWith('failed') || r.status === 'sha-mismatch' || r.status === 'missing-cache').length
  const missing = rows.filter((r) => r.status === 'missing' || r.status === 'would-place').length
  if (JSON_OUT) {
    console.log(JSON.stringify({ devenv, lock: lockPath, mode: APPLY ? 'apply' : VERIFY ? 'verify' : 'plan', rows, failed, missing }, null, 2))
  } else {
    console.log(`[vendor-lock-place] devenv=${devenv} mode=${APPLY ? 'apply' : VERIFY ? 'verify' : 'plan'}`)
    for (const r of rows) console.log(`  ${r.status.padEnd(13)} ${r.name.padEnd(17)} -> ${r.target}`)
    console.log(`[vendor-lock-place] in-place=${rows.filter((r) => r.status === 'in-place').length} placed=${rows.filter((r) => r.status === 'placed').length} failed=${failed}`)
  }
  if (failed > 0) process.exit(1)
  if (VERIFY && missing > 0) process.exit(1)
}

export const __test__ = { readZipEntries, extractZipTo, readTarEntries, extractTarGzTo, safeSegments, placeOne }

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
