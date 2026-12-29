#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 净面增量源码同步器：单次 ls-tree + 单次 cat-file --batch，逐枚校验 blob 哈希后改名落盘。
 * 调用方 deploy/win/ihui-deploy.ps1 的 Sync-CleanBuildSourceIncremental；
 * 任何异常都 exit 1，让调用方原样回落旧逐枚路径，不把半份源码交给构建。
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'

function fail(message) {
  console.error(`[ihui-clean-sync] ${message}`)
  process.exit(1)
}

function parseArgs(argv) {
  const o = { repo: '', wt: '', sha: '', paths: '' }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--repo') o.repo = argv[++i] ?? ''
    else if (a === '--wt') o.wt = argv[++i] ?? ''
    else if (a === '--sha') o.sha = argv[++i] ?? ''
    else if (a === '--paths') o.paths = argv[++i] ?? ''
    else fail(`未支持参数:${a}`)
  }
  return o
}

const opts = parseArgs(process.argv.slice(2))
if (!opts.repo || !opts.wt || !opts.sha || !opts.paths) fail('缺少 --repo/--wt/--sha/--paths')
if (!/^[0-9a-f]{40,64}$/i.test(opts.sha)) fail(`非法提交 SHA:${opts.sha}`)

const repo = path.resolve(opts.repo)
const wt = path.resolve(opts.wt)
let raw
try {
  raw = fs.readFileSync(opts.paths, 'utf8').replace(/^\uFEFF/, '')
} catch (e) {
  fail(`读不到路径清单:${e.message}`)
}
const wanted = [...new Set(raw.split(/\r?\n/).map((s) => s.trim().replace(/\\/g, '/')).filter(Boolean))]
if (wanted.length === 0) {
  console.log('[ihui-clean-sync] 路径清单为空，无需同步')
  process.exit(0)
}

const ls = spawnSync(
  'git',
  ['-C', repo, '-c', 'core.longpaths=true', '-c', 'core.quotepath=false', 'ls-tree', '-r', '-z', opts.sha],
  { encoding: null, maxBuffer: 512 * 1024 * 1024, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
)
if (ls.error) fail(`ls-tree 启动失败:${ls.error.message}`)
if (ls.status !== 0) fail(`ls-tree exit=${ls.status}: ${String(ls.stderr || '').slice(0, 300)}`)
const treeBuf = ls.stdout
const entries = new Map()
for (let off = 0; off < treeBuf.length; ) {
  const zero = treeBuf.indexOf(0, off)
  if (zero < 0) break
  const row = treeBuf.subarray(off, zero).toString('utf8')
  off = zero + 1
  const tab = row.indexOf('\t')
  if (tab < 0) continue
  const meta = row.slice(0, tab).trim().split(/\s+/)
  const rel = row.slice(tab + 1)
  if (meta.length >= 3 && /^[0-9a-f]{40,64}$/i.test(meta[2])) {
    entries.set(rel, { sha: meta[2].toLowerCase(), mode: meta[0] })
  }
}

const missing = wanted.filter((rel) => !entries.has(rel))
if (missing.length > 0) fail(`ls-tree 缺少 ${missing.length} 枚:${missing.slice(0, 5).join(', ')}`)

const firstSha = entries.get(wanted[0]).sha
const algo = firstSha.length === 40 ? 'sha1' : firstSha.length === 64 ? 'sha256' : ''
if (!algo) fail(`未知对象哈希长度:${firstSha.length}`)

const requests = wanted.map((rel) => entries.get(rel).sha).join('\n') + '\n'
const cat = spawnSync(
  'git',
  ['-C', repo, 'cat-file', '--batch'],
  { input: requests, encoding: null, maxBuffer: 512 * 1024 * 1024, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] },
)
if (cat.error) fail(`cat-file 启动失败:${cat.error.message}`)
if (cat.status !== 0) fail(`cat-file exit=${cat.status}: ${String(cat.stderr || '').slice(0, 300)}`)
const blobBuf = cat.stdout
const wtRoot = wt.endsWith(path.sep) ? wt : wt + path.sep
fs.mkdirSync(wt, { recursive: true })

let off = 0
for (let i = 0; i < wanted.length; i += 1) {
  const rel = wanted[i]
  const expected = entries.get(rel).sha
  const nl = blobBuf.indexOf(10, off)
  if (nl < 0) fail(`cat-file 输出截断(第 ${i + 1} 枚):${rel}`)
  const header = blobBuf.subarray(off, nl).toString('utf8')
  off = nl + 1
  const hm = /^([0-9a-f]{40,64}) blob (\d+)$/i.exec(header)
  if (!hm) fail(`cat-file 输出头非预期(${rel}):${header.slice(0, 120)}`)
  const size = Number(hm[2])
  if (!Number.isFinite(size) || size < 0 || off + size > blobBuf.length) fail(`cat-file 负载截断:${rel}`)
  const data = blobBuf.subarray(off, off + size)
  off += size
  if (blobBuf[off] === 10) off += 1
  else if (blobBuf[off] === 13 && blobBuf[off + 1] === 10) off += 2
  else fail(`cat-file 负载后缺少换行:${rel}`)
  if (hm[1].toLowerCase() !== expected) fail(`cat-file 返回对象与预期不符:${rel}`)

  const actual = crypto.createHash(algo).update(Buffer.from(`blob ${size}\0`)).update(data).digest('hex')
  if (actual !== expected) fail(`blob 哈希校验失败:${rel}`)

  const dest = path.resolve(wt, ...rel.split('/'))
  if (!dest.startsWith(wtRoot)) fail(`越界路径:${rel}`)
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  const tmp = `${dest}.ihui-sync-${process.pid}-${i}.tmp`
  try {
    fs.writeFileSync(tmp, data)
    try {
      fs.renameSync(tmp, dest)
    } catch {
      fs.rmSync(dest, { force: true })
      fs.renameSync(tmp, dest)
    }
    const written = fs.readFileSync(dest)
    const writtenHash = crypto
      .createHash(algo)
      .update(Buffer.from(`blob ${written.length}\0`))
      .update(written)
      .digest('hex')
    if (written.length !== size || writtenHash !== expected) fail(`落盘回读校验失败:${rel}`)
  } catch (e) {
    try { fs.rmSync(tmp, { force: true }) } catch {}
    fail(`写盘失败(${rel}):${e.message}`)
  }
}

console.log(`[ihui-clean-sync] 批量流式同步完成并逐枚回读校验 ${wanted.length} 枚`)
process.exit(0)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
