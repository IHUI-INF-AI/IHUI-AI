// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 关键修复在位门的回归(2026-12-10 立)。
 *
 * 钉三件事:
 *   ① 真仓当前全在位(exit 0)—— 否则这道门落地即红;
 *   ② 锚点缺失必须判红并**点名那枚锚**(不是只说"失败了");
 *   ③ 空清单/清单读不到判未判定(exit 2)—— 空清单等于没装车,不许读成绿。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = join(HERE, '..', '..')
const CHECKER = join(ROOT, 'scripts', 'security', 'check-critical-invariants.mjs')

function runChecker(env = {}, args = ['--json']) {
  return spawnSync(process.execPath, [CHECKER, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    windowsHide: true,
    env: { ...process.env, ...env },
  })
}

test('真仓:清单里每一枚锚点都在位', () => {
  const r = runChecker()
  assert.equal(r.status, 0, `关键修复缺位:${r.stdout}${r.stderr}`)
  const out = JSON.parse(r.stdout)
  assert.equal(out.ok, true)
  assert.ok(out.files >= 5, `受保护文件应≥5,实得 ${out.files}`)
})

test('锚点缺失:判红并点名那枚锚', () => {
  const dir = join(ROOT, '.ihui-agent', 'tmp', `invariants-test-${Date.now()}-${process.pid}`)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'target.mjs'), 'function ok() {}\n', 'utf8')
  const registry = join(dir, 'registry.json')
  writeFileSync(
    registry,
    JSON.stringify({ version: 1, entries: [{ path: 'target.mjs', mustContain: ['function ok()', '还没写上的锚点'], why: '测试夹具' }] }),
    'utf8',
  )
  const r = runChecker({ IHUI_CRITICAL_INVARIANTS: registry, IHUI_INVARIANTS_ROOT: dir })
  assert.equal(r.status, 1, '缺一枚锚点必须判红')
  const out = JSON.parse(r.stdout)
  assert.equal(out.ok, false)
  assert.equal(out.missing.length, 1)
  assert.equal(out.missing[0].anchor, '还没写上的锚点', '必须点名缺的是哪一枚锚')
})

test('空清单:未判定,不得读成绿', () => {
  const dir = join(ROOT, '.ihui-agent', 'tmp', `invariants-empty-${Date.now()}-${process.pid}`)
  mkdirSync(dir, { recursive: true })
  const registry = join(dir, 'registry.json')
  writeFileSync(registry, JSON.stringify({ version: 1, entries: [] }), 'utf8')
  const r = runChecker({ IHUI_CRITICAL_INVARIANTS: registry, IHUI_INVARIANTS_ROOT: dir })
  assert.equal(r.status, 2, '空清单必须 exit 2')
})

test('--ref 面:提交树为准,锚点全在位判绿并报出判面与锚点数', () => {
  const r = runChecker({}, ['--ref=HEAD', '--json'])
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
  const out = JSON.parse(r.stdout)
  assert.equal(out.ok, true)
  assert.equal(out.face, 'ref:HEAD', '判面必须显式写明是提交树而不是工作树')
  assert.ok(out.anchors >= 8, `锚点数应≥8,实得 ${out.anchors}`)
})

test('--ref 面:缺锚点判红并点名(读的是提交树 blob,不读磁盘)', () => {
  const dir = join(ROOT, '.ihui-agent', 'tmp', `invariants-ref-test-${Date.now()}-${process.pid}`)
  mkdirSync(dir, { recursive: true })
  try {
    const registry = join(dir, 'registry.json')
    writeFileSync(
      registry,
      JSON.stringify({
        version: 1,
        entries: [
          {
            path: 'scripts/security/check-critical-invariants.mjs',
            mustContain: ['process.exit(main())', '这枚锚点在提交树里不存在-xyz'],
            why: '测试夹具',
          },
        ],
      }),
      'utf8',
    )
    const r = runChecker({ IHUI_CRITICAL_INVARIANTS: registry }, ['--ref=HEAD', '--json'])
    assert.equal(r.status, 1, '缺一枚锚点必须判红')
    const out = JSON.parse(r.stdout)
    assert.equal(out.ok, false)
    assert.equal(out.missing.length, 1)
    assert.equal(out.missing[0].anchor, '这枚锚点在提交树里不存在-xyz', '必须点名缺的是哪一枚锚')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('--ref 取不到提交 ⇒ 未判定 exit 2,不折成绿', () => {
  const r = runChecker({}, ['--ref=0000000000000000000000000000000000000000', '--json'])
  assert.equal(r.status, 2, '--ref 取不到必须 exit 2')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
