// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// scripts/tests/heal-worktree-untracked-debris.test.mjs
/**
 * 「git 已删、磁盘残留」未跟踪文件清扫器（scripts/heal-worktree-untracked-debris.mjs）的端到端镜像测试（2027-01-01）。
 *
 * 每条都在临时 git 仓里用真 git 造终态（不复制判据实现，§22c）：
 *   T1 只报告档：同内容放回已删路径 ⇒ 判残留、exit 1、文件仍留（只报不动）；
 *   T2 --apply：判残留并删除，无关文件 b.txt 不动；
 *   T3 反向对照：删过但内容变了 ⇒ 不判残留、不删（那可能有人在写）；
 *   T4 --json 可 JSON.parse 且 debris 点名路径、removed 为空（未 --apply）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkScratch, rmScratch } from '../lib/scratch-dir.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const SCRIPT = resolve(HERE, '..', 'heal-worktree-untracked-debris.mjs')
const A_BODY = 'line1\nline2\n'

function git(args, cwd) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true, timeout: 60000 })
  assert.equal(r.status, 0, `git ${args.join(' ')} 失败: ${r.stderr}`)
  return r.stdout
}

function makeRepo() {
  const dir = mkScratch('debris-')
  git(['init', '-q', '--initial-branch=main'], dir)
  git(['config', 'user.email', 't@t'], dir)
  git(['config', 'user.name', 't'], dir)
  git(['config', 'core.autocrlf', 'false'], dir)
  writeFileSync(join(dir, 'a.txt'), A_BODY)
  writeFileSync(join(dir, 'b.txt'), 'keep\n')
  git(['add', '-A'], dir)
  git(['commit', '-qm', 'base'], dir)
  git(['rm', '-q', 'a.txt'], dir)
  git(['commit', '-qm', 'del a.txt'], dir)
  return dir
}

const run = (dir, extra = []) => spawnSync(process.execPath, [SCRIPT, '--repo', dir, ...extra], { encoding: 'utf8', windowsHide: true, timeout: 60000 })

test('T1 只报告档：同内容放回已删路径 ⇒ 判残留 exit 1 且不删文件', () => {
  const dir = makeRepo()
  try {
    writeFileSync(join(dir, 'a.txt'), A_BODY)
    const r = run(dir)
    assert.equal(r.status, 1)
    assert.match(r.stdout, /DEBRIS a\.txt/)
    assert.ok(existsSync(join(dir, 'a.txt')), '只报告档不得动文件')
  } finally { rmScratch(dir) }
})

test('T2 --apply：残留被删，无关文件不动', () => {
  const dir = makeRepo()
  try {
    writeFileSync(join(dir, 'a.txt'), A_BODY)
    const r = run(dir, ['--apply'])
    assert.equal(r.status, 0)
    assert.equal(existsSync(join(dir, 'a.txt')), false)
    assert.equal(existsSync(join(dir, 'b.txt')), true)
  } finally { rmScratch(dir) }
})

test('T3 反向对照：删过但内容变了 ⇒ 不判残留、不删', () => {
  const dir = makeRepo()
  try {
    writeFileSync(join(dir, 'a.txt'), 'brand new content\n')
    const r = run(dir, ['--apply'])
    assert.equal(r.status, 0)
    assert.equal(existsSync(join(dir, 'a.txt')), true)
  } finally { rmScratch(dir) }
})

test('T4 --json 可解析且 debris 点名路径', () => {
  const dir = makeRepo()
  try {
    writeFileSync(join(dir, 'a.txt'), A_BODY)
    const r = run(dir, ['--json'])
    const j = JSON.parse(r.stdout)
    assert.equal(j.debris, 1)
    assert.equal(j.removed.length, 0)
  } finally { rmScratch(dir) }
})
