#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 净面源码批量流式同步:单次 ls-tree + 单次 cat-file --batch + 逐文件 blob 哈希自证 + 目标目录内临时文件改名覆盖。
// 取代 PowerShell 里逐文件 fork git(hash-object / cmd+cat-file / hash-object) 的高昂进程开销。
import { execFileSync, spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync, unlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'

function parseArgs(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i]
    if (k.startsWith('--')) out[k.slice(2)] = argv[++i]
  }
  return out
}

const args = parseArgs(process.argv.slice(2))
const repo = args.repo
const wt = args.wt
const sha = args.sha
const pathsFile = args.paths
if (!repo || !wt || !sha || !pathsFile) {
  console.error('[clean-sync] usage: --repo <repo> --wt <dir> --sha <sha> --paths <file>')
  process.exit(2)
}

const paths = readFileSync(pathsFile, 'utf8')
  .split(/\r?\n/)
  .map((s) => s.trim())
  .filter(Boolean)
if (paths.length === 0) {
  console.log('[clean-sync] 0 paths')
  process.exit(0)
}

// 一次性拿目标树的全量 path->blob 表(仓库 ~1.5 万文件,一次 ls-tree 比每文件查询快两个数量级)
const treeRaw = execFileSync('git', ['-C', repo, '-c', 'core.longpaths=true', 'ls-tree', '-r', '-z', sha], {
  encoding: 'utf8',
  maxBuffer: 256 * 1024 * 1024,
})
const blobOf = new Map()
for (const rec of treeRaw.split('\0')) {
  if (!rec) continue
  const tab = rec.indexOf('\t')
  if (tab < 0) continue
  const meta = rec.slice(0, tab).split(' ')
  const blob = meta[2]
  const p = rec.slice(tab + 1)
  blobOf.set(p, blob)
}
const plan = []
for (const p of paths) {
  const blob = blobOf.get(p)
  if (!blob) {
    console.error(`[clean-sync] 缺 blob:${p}`)
    process.exit(3)
  }
  plan.push({ p, blob })
}

function gitBlobSha1(buf) {
  return createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex')
}

await new Promise((resolve, reject) => {
  const child = spawn('git', ['-C', repo, 'cat-file', '--batch'], { stdio: ['pipe', 'pipe', 'inherit'] })
  let buf = Buffer.alloc(0)
  let index = 0
  let done = false
  const fail = (err) => {
    if (done) return
    done = true
    try { child.kill() } catch {}
    reject(err instanceof Error ? err : new Error(String(err)))
  }
  const pump = () => {
    while (index < plan.length) {
      const nl = buf.indexOf(0x0a)
      if (nl < 0) return
      const header = buf.subarray(0, nl).toString('ascii').trim()
      const parts = header.split(' ')
      if (parts.length < 3 || parts[1] !== 'blob') return fail(new Error(`cat-file header 异常:${header}`))
      const size = Number(parts[2])
      if (!Number.isFinite(size) || size < 0) return fail(new Error(`cat-file size 异常:${header}`))
      const need = nl + 1 + size + 1 // 内容 + 结尾 LF
      if (buf.length < need) return
      const content = buf.subarray(nl + 1, nl + 1 + size)
      const item = plan[index]
      if (gitBlobSha1(content) !== item.blob) {
        return fail(new Error(`内容哈希不一致:${item.p}`))
      }
      const abs = join(wt, item.p)
      mkdirSync(dirname(abs), { recursive: true })
      const tmp = join(dirname(abs), `.ihui-wt-${randomBytes(8).toString('hex')}.tmp`)
      try {
        writeFileSync(tmp, content)
        renameSync(tmp, abs)
      } catch (e) {
        try { unlinkSync(tmp) } catch {}
        return fail(new Error(`写入失败:${item.p}: ${e.message}`))
      }
      buf = buf.subarray(need)
      index++
    }
    if (index >= plan.length) {
      done = true
      try { child.stdin.end() } catch {}
      resolve()
    }
  }
  child.stdout.on('data', (chunk) => {
    if (done) return
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk
    try { pump() } catch (e) { fail(e) }
  })
  child.on('error', fail)
  child.on('close', (code) => {
    if (done) return
    if (index !== plan.length) return fail(new Error(`cat-file 提前退出 code=${code},进度 ${index}/${plan.length}`))
    done = true
    resolve()
  })
  // 顺序喂 blob 请求;输出规模受管道背压自然限速,输入总量很小且独立缓冲。
  for (const it of plan) child.stdin.write(it.blob + '\n')
})

console.log(`[clean-sync] 写入并校验 ${plan.length} 枚 @ ${sha.slice(0, 10)}`)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
