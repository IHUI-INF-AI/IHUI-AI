#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 门 338 · 零文件哨兵：跟踪文件被写成"稀疏零文件"时报警。
 *
 * 为什么需要这一道：2026-12-07 夜里三份源文件被写成 20KB 级全零
 * （`scripts/check-cross-end-tokens.mjs`、`apps/api/tests/relay-raccoon-adapter.test.ts`、
 * `docs/raccoon-relay-api.md`），成因是一次 checkout 对齐的进程被 kill，NTFS 留下
 * "预分配长度 + 全零内容"的稀疏文件。这种损坏**不报错、不失败**，只有下次读它时
 * 才以"语法错误/文档为空"的形式出现，报错点离真因隔好几层。今夜是靠人眼撞上的。
 *
 * 判据刻意只认一种形态：**文件长度 ≥512 且前 4KB 全是 0x00**。
 * 真实文本与二进制都不长这样（最瘦的二进制也有魔数），所以不需要扩展名白名单。
 * 判的是"这台机的工作树现在是什么状态"，提交内容无从触发 ⇒ 注册表里走
 * `stagedTriggersOmitted`，只由周期腿跑，不进提交链（§12e）。
 *
 * 三态：0 无零文件 / 1 有零文件 / 2 未判定（取不到文件清单或读不动）
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// 判面层:文件清单走仓里唯一出口,不自己 spawn git(门 312 要求新门必须 import 本模块)
import { Undetermined, listFaceFiles } from './lib/face-reader.mjs'

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MIN_SIZE = 512
const HEAD_BYTES = 4096

function listTracked(root) {
  return listFaceFiles(root, 'worktree', { timeout: 120000 })
}

/** 只读前 4KB 判"全零头"；读不动就返回 'unreadable'，不猜。 */
function probe(absPath) {
  let st
  try {
    st = fs.statSync(absPath)
  } catch {
    return { kind: 'missing' }
  }
  if (!st.isFile() || st.size < MIN_SIZE) return { kind: 'skip', size: st.size }
  let fd
  try {
    fd = fs.openSync(absPath, 'r')
    const buf = Buffer.alloc(HEAD_BYTES)
    const n = fs.readSync(fd, buf, 0, HEAD_BYTES, 0)
    if (n < 64) return { kind: 'skip', size: st.size }
    let zeros = 0
    for (let i = 0; i < n; i += 1) if (buf[i] === 0) zeros += 1
    return zeros === n ? { kind: 'zeroed', size: st.size } : { kind: 'ok', size: st.size }
  } catch {
    return { kind: 'unreadable', size: st.size }
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd)
      } catch {
        /* 关不掉不影响判定结果 */
      }
    }
  }
}

export function scanPaths(root, rels) {
  const zeroed = []
  const unreadable = []
  let checked = 0
  for (const rel of rels) {
    const r = probe(path.join(root, rel))
    if (r.kind === 'skip' || r.kind === 'missing') continue
    checked += 1
    if (r.kind === 'zeroed') zeroed.push({ path: rel, size: r.size })
    else if (r.kind === 'unreadable') unreadable.push(rel)
  }
  return { checked, zeroed, unreadable }
}

function selfTest() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zeroed-selftest-'))
  try {
    fs.writeFileSync(path.join(tmp, 'zero.txt'), Buffer.alloc(2048))
    fs.writeFileSync(path.join(tmp, 'normal.txt'), 'hello world\n'.repeat(64))
    fs.writeFileSync(path.join(tmp, 'tiny.txt'), Buffer.alloc(32))
    const r = scanPaths(tmp, ['zero.txt', 'normal.txt', 'tiny.txt', 'ghost.txt'])
    const cases = [
      ['全零文件必被抓到', r.zeroed.length === 1 && r.zeroed[0].path === 'zero.txt'],
      ['正常文件不误报', !r.zeroed.some((z) => z.path === 'normal.txt')],
      ['小文件按阈值跳过', !r.zeroed.some((z) => z.path === 'tiny.txt')],
      ['缺失文件不冒红', !r.unreadable.includes('ghost.txt')],
      // 4 份里只有 zero.txt 与 normal.txt 进判定面：tiny 按阈值跳过、ghost 不存在
      ['只判了 2 份可判文件', r.checked === 2],
    ]
    let failed = 0
    for (const [name, ok] of cases) {
      if (!ok) failed += 1
      console.log(`${ok ? '✅' : '❌'} ${name}`)
    }
    return failed === 0 ? 0 : 1
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTest()
  let files
  try {
    files = listTracked(REPO)
  } catch (err) {
    // 判面层抛 Undetermined = 取不到清单(不是"扫过且干净"),按 §0.3 落 exit 2
    const reason = err instanceof Undetermined ? err.message : err.message
    console.error(`[check-zeroed-files] 未判定：取不到 git 跟踪清单（${reason}）`)
    return 2
  }
  const { checked, zeroed, unreadable } = scanPaths(REPO, files)
  if (zeroed.length === 0) {
    console.log(
      `[check-zeroed-files] ✅ 扫描 ${files.length} 份跟踪文件（可判 ${checked} 份），零文件 0 份` +
        (unreadable.length ? `；读不动 ${unreadable.length} 份（不判红）：${unreadable.slice(0, 5).join(', ')}` : ''),
    )
    return 0
  }
  console.error(`[check-zeroed-files] ❌ 检出 ${zeroed.length} 份零文件（前 4KB 全 0x00）：`)
  for (const z of zeroed.slice(0, 20)) console.error(`  - ${z.path} size=${z.size}`)
  console.error('  修法：git checkout HEAD -- <path>（内容已丢，只能从版本库取回）；取回后重跑本门。')
  return 1
}

if (process.argv[1] && process.argv[1].endsWith('check-zeroed-files.mjs')) {
  process.exitCode = main()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
