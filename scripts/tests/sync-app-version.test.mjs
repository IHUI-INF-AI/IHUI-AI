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

test('readSourceVersion:只接受两点三段且末位 0-9 一位的版本号', () => {
  for (const good of ['1.28.0', '1.34.9', '1.35.0', '2.0.0', '21.0.0']) {
    const r = readSourceVersion(JSON.stringify({ version: good }))
    assert.equal(r.ok, true, `应接受 ${good}`)
    assert.equal(r.version, good)
  }
  for (const bad of ['1.28', '1.34', '1.34.10', '1.34.99', '1.35.0.1', '1..0', 'abc', '', null]) {
    const r = readSourceVersion(JSON.stringify({ version: bad }))
    assert.equal(r.ok, false, `应拒绝 ${JSON.stringify(bad)}`)
    assert.match(r.error, /须形如 1\.35\.0/)
  }
  const over = readSourceVersion(JSON.stringify({ version: '22.0.0' }))
  assert.equal(over.ok, false)
  assert.match(over.error, /天花板/)
})

test('toSemver:三段原样', () => {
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
