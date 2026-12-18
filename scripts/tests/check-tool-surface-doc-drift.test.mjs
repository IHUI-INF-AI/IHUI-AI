// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * FC-A07 文档漂移自检的回归测试：
 * ① 真 README 与现读一致；
 * ② 把工具数改回旧值必须报红并点名；
 * ③ --fix 能把副本改回现读并转绿；
 * ④ 基线缺失 exit 2（未判定，不冒绿）。
 */

import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SCRIPT = join(REPO, 'scripts', 'check-tool-surface-doc-drift.mjs')
const README = join(REPO, 'benchmarks', 'tool-use', 'README.md')
const BASELINE = join(REPO, 'benchmarks', 'tool-use', 'reports', 'tool-surface-baseline.json')

function run(extra = []) {
  return spawnSync(process.execPath, [SCRIPT, ...extra], { cwd: REPO, encoding: 'utf8' })
}

test('真 README 与现读一致', { timeout: 120_000 }, () => {
  const result = run()
  assert.equal(result.status, 0, result.stdout + result.stderr)
})

test('旧数字必须报红并点名，--fix 能修回来', { timeout: 120_000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'tool-doc-drift-'))
  const copy = join(dir, 'README.md')
  try {
    copyFileSync(README, copy)
    const count = JSON.parse(readFileSync(BASELINE, 'utf8')).tool_count
    const text = readFileSync(copy, 'utf8')
    const broken = text.replace(
      new RegExp(`\\| 内置工具\\s*\\|\\s*${count} \\|`),
      '| 内置工具 | 156 |',
    )
    assert.notEqual(broken, text, '副本里没找到内置工具行')
    writeFileSync(copy, broken, 'utf8')

    const red = run(['--readme', copy])
    assert.equal(red.status, 1)
    assert.match(red.stdout, /内置工具/)

    const fixed = run(['--readme', copy, '--fix'])
    assert.equal(fixed.status, 0, fixed.stdout)
    assert.match(readFileSync(copy, 'utf8'), new RegExp(`\\|\\s*内置工具\\s*\\|\\s*${count}\\s*\\|`))

    const green = run(['--readme', copy])
    assert.equal(green.status, 0)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('基线缺失 exit 2', () => {
  const result = run(['--baseline', join(REPO, 'benchmarks', 'tool-use', 'reports', 'no-such-baseline.json')])
  assert.equal(result.status, 2)
  assert.match(result.stderr, /baseline not found/)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
