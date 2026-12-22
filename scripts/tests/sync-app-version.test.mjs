import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

import { readSourceVersion, toSemver } from '../sync-app-version.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..')
const SCRIPT = join(ROOT, 'scripts', 'sync-app-version.mjs')

test('readSourceVersion:兼容两段与末位个位数三段,拒绝三位 patch', () => {
  for (const good of ['1.28', '1.28.0', '1.35.0', '1.34.9']) {
    const r = readSourceVersion(JSON.stringify({ version: good }))
    assert.equal(r.ok, true, `应接受 ${good}`)
    assert.equal(r.version, good)
  }
  for (const bad of ['1.34.10', '1.34.99', '1.35.0.1', '1..0', 'abc', '', null]) {
    const r = readSourceVersion(JSON.stringify({ version: bad }))
    assert.equal(r.ok, false, `应拒绝 ${JSON.stringify(bad)}`)
    assert.match(r.error, /末位只允许 0-9 一位/)
  }
})

test('toSemver:两段补 .0,三段原样', () => {
  assert.equal(toSemver('1.28'), '1.28.0')
  assert.equal(toSemver('1.35.0'), '1.35.0')
})

test('CLI --print:输出与仓库根真源一致', () => {
  const current = JSON.parse(readFileSync(join(ROOT, 'app-version.json'), 'utf8')).version
  const out = execFileSync(process.execPath, [SCRIPT, '--print'], {
    cwd: ROOT,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 30_000,
  }).trim()
  assert.equal(out, current)
})
