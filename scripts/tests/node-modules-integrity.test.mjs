// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * node_modules 完整性对账/恢复的回归锁。
 * 只测纯逻辑(注入 expectedByNv),不依赖真实 pnpm store、sqlite 或 msgpackr。
 */

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'
import { storeFilePath, verifyPackages, restoreMissingFiles } from '../lib/node-modules-integrity.mjs'

const makeSandbox = () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-nm-integrity-'))
  const pnpmRoot = path.join(root, 'node_modules', '.pnpm')
  const pkgDir = path.join(pnpmRoot, 'foo@1.0.0', 'node_modules', 'foo')
  fs.mkdirSync(pkgDir, { recursive: true })
  const files = {
    'package.json': JSON.stringify({ name: 'foo', version: '1.0.0' }),
    'index.js': 'module.exports = 1\n',
    'lib/util.js': 'exports.util = 1\n',
    'bin/cli.js': '#!/usr/bin/env node\nconsole.log(1)\n',
  }
  for (const [rel, content] of Object.entries(files)) {
    const target = path.join(pkgDir, rel)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, content)
  }
  const expected = new Map([
    [
      'foo@1.0.0',
      {
        files: {
          'package.json': { size: files['package.json'].length, mode: 420, digest: 'a'.repeat(128) },
          'index.js': { size: files['index.js'].length, mode: 420, digest: 'b'.repeat(128) },
          'lib/util.js': { size: files['lib/util.js'].length, mode: 420, digest: 'd'.repeat(128) },
          'bin/cli.js': { size: files['bin/cli.js'].length, mode: 493, digest: 'c'.repeat(128) },
        },
      },
    ],
  ])
  return { root, pnpmRoot, pkgDir, files, expected }
}

test('verifyPackages 完整树零缺失', () => {
  const sandbox = makeSandbox()
  try {
    const report = verifyPackages({ pnpmRoot: sandbox.pnpmRoot, filesDir: null, expectedByNv: sandbox.expected })
    assert.equal(report.packagesChecked, 1)
    assert.equal(report.filesChecked, 4)
    assert.deepEqual(report.missing, [])
    assert.deepEqual(report.sizeMismatch, [])
    assert.deepEqual(report.unmatched, [])
  } finally {
    fs.rmSync(sandbox.root, { recursive: true, force: true })
  }
})

test('verifyPackages 报出缺失文件', () => {
  const sandbox = makeSandbox()
  try {
    fs.rmSync(path.join(sandbox.pkgDir, 'index.js'))
    const report = verifyPackages({ pnpmRoot: sandbox.pnpmRoot, filesDir: null, expectedByNv: sandbox.expected })
    assert.equal(report.missing.length, 1)
    assert.equal(report.missing[0].pkg, 'foo@1.0.0')
    assert.equal(report.missing[0].rel, 'index.js')
  } finally {
    fs.rmSync(sandbox.root, { recursive: true, force: true })
  }
})

test('verifyPackages 大小不符只记 sizeMismatch,不重复记 missing', () => {
  const sandbox = makeSandbox()
  try {
    fs.appendFileSync(path.join(sandbox.pkgDir, 'index.js'), '// patched\n')
    const report = verifyPackages({ pnpmRoot: sandbox.pnpmRoot, filesDir: null, expectedByNv: sandbox.expected })
    assert.equal(report.missing.length, 0)
    assert.equal(report.sizeMismatch.length, 1)
    assert.equal(report.sizeMismatch[0].rel, 'index.js')
  } finally {
    fs.rmSync(sandbox.root, { recursive: true, force: true })
  }
})

test('verifyPackages 索引里没有的包记入 unmatched 而不是缺失', () => {
  const sandbox = makeSandbox()
  try {
    const report = verifyPackages({ pnpmRoot: sandbox.pnpmRoot, filesDir: null, expectedByNv: new Map() })
    assert.equal(report.packagesChecked, 0)
    assert.deepEqual(report.unmatched, ['foo@1.0.0'])
  } finally {
    fs.rmSync(sandbox.root, { recursive: true, force: true })
  }
})

test('storeFilePath 按可执行位优先匹配 -exec 后缀', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-nm-store-'))
  try {
    const digest = `${'d'.repeat(2)}${'e'.repeat(126)}`
    const dir = path.join(root, digest.slice(0, 2))
    fs.mkdirSync(dir, { recursive: true })
    const plain = path.join(dir, digest.slice(2))
    const exec = `${plain}-exec`
    fs.writeFileSync(plain, 'x')
    fs.writeFileSync(exec, 'x')
    assert.equal(storeFilePath(root, { digest, mode: 493 }), exec)
    assert.equal(storeFilePath(root, { digest, mode: 420 }), plain)
    fs.rmSync(exec)
    assert.equal(storeFilePath(root, { digest, mode: 493 }), plain)
    assert.equal(storeFilePath(root, { digest: 'f'.repeat(128), mode: 420 }), null)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('restoreMissingFiles 演练不落盘,apply 后按 store 补齐', () => {
  const sandbox = makeSandbox()
  const store = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-nm-store2-'))
  try {
    const expected = new Map()
    const files = {}
    for (const [rel, content] of Object.entries(sandbox.files)) {
      const digest = `${rel.length.toString(16).padStart(2, '0')}${'0'.repeat(126)}`
      const dir = path.join(store, digest.slice(0, 2))
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(path.join(dir, digest.slice(2)), content)
      files[rel] = { size: content.length, mode: rel.startsWith('bin/') ? 493 : 420, digest }
    }
    expected.set('foo@1.0.0', { files })

    fs.rmSync(path.join(sandbox.pkgDir, 'index.js'))
    fs.rmSync(path.join(sandbox.pkgDir, 'bin'), { recursive: true, force: true })

    const dry = restoreMissingFiles({ pnpmRoot: sandbox.pnpmRoot, filesDir: store, expectedByNv: expected, apply: false })
    assert.equal(dry.planned, 2)
    assert.equal(fs.existsSync(path.join(sandbox.pkgDir, 'index.js')), false)

    const applied = restoreMissingFiles({ pnpmRoot: sandbox.pnpmRoot, filesDir: store, expectedByNv: expected, apply: true })
    assert.equal(applied.restored.length, 2)
    assert.equal(applied.failed.length, 0)
    assert.equal(fs.readFileSync(path.join(sandbox.pkgDir, 'index.js'), 'utf8'), sandbox.files['index.js'])
    assert.equal(fs.existsSync(path.join(sandbox.pkgDir, 'bin', 'cli.js')), true)
  } finally {
    fs.rmSync(sandbox.root, { recursive: true, force: true })
    fs.rmSync(store, { recursive: true, force: true })
  }
})

test('verifyPackages 把「写断」与「补丁改写」分开:前缀判红,改写只警告', () => {
  const sandbox = makeSandbox()
  const store = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-nm-store3-'))
  try {
    const trimSource = 'module.exports = 1\n'
    const digestTrim = `${'1'.repeat(2)}${'2'.repeat(126)}`
    const dir = path.join(store, digestTrim.slice(0, 2))
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, digestTrim.slice(2)), trimSource)
    // 写断:磁盘只有前 10 字节
    const truncatedRel = 'index.js'
    fs.writeFileSync(path.join(sandbox.pkgDir, truncatedRel), trimSource.slice(0, 10))
    // 改写:长度不同且内容不同
    const patchedRel = 'lib/util.js'
    fs.writeFileSync(path.join(sandbox.pkgDir, patchedRel), `${sandbox.files[patchedRel]}// patched\n`)

    const expected = new Map([
      [
        'foo@1.0.0',
        {
          files: {
            'package.json': { size: sandbox.files['package.json'].length, mode: 420, digest: 'a'.repeat(128) },
            'index.js': { size: trimSource.length, mode: 420, digest: digestTrim },
            'lib/util.js': { size: sandbox.files['lib/util.js'].length, mode: 420, digest: 'e'.repeat(128) },
            'bin/cli.js': { size: sandbox.files['bin/cli.js'].length, mode: 493, digest: 'c'.repeat(128) },
          },
        },
      ],
    ])

    const report = verifyPackages({ pnpmRoot: sandbox.pnpmRoot, filesDir: store, expectedByNv: expected })
    const truncated = report.sizeMismatch.filter((item) => item.truncated)
    const rewritten = report.sizeMismatch.filter((item) => !item.truncated)
    assert.equal(truncated.length, 1)
    assert.equal(truncated[0].rel, truncatedRel)
    assert.equal(rewritten.length, 1)
    assert.equal(rewritten[0].rel, patchedRel)
  } finally {
    fs.rmSync(sandbox.root, { recursive: true, force: true })
    fs.rmSync(store, { recursive: true, force: true })
  }
})

test('restoreMissingFiles 会覆盖写断文件,但不动补丁改写文件', () => {
  const sandbox = makeSandbox()
  const store = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-nm-store4-'))
  try {
    const original = sandbox.files['index.js']
    const digest = `${'5'.repeat(2)}${'6'.repeat(126)}`
    const dir = path.join(store, digest.slice(0, 2))
    fs.mkdirSync(dir, { recursive: true })
    fs.writeFileSync(path.join(dir, digest.slice(2)), original)

    fs.writeFileSync(path.join(sandbox.pkgDir, 'index.js'), original.slice(0, 8))
    const patchedRel = 'lib/util.js'
    const patched = `${sandbox.files[patchedRel]}// patched\n`
    fs.writeFileSync(path.join(sandbox.pkgDir, patchedRel), patched)

    const expected = new Map([
      [
        'foo@1.0.0',
        {
          files: {
            'package.json': { size: sandbox.files['package.json'].length, mode: 420, digest: '7'.repeat(128) },
            'index.js': { size: original.length, mode: 420, digest },
            'lib/util.js': { size: sandbox.files[patchedRel].length, mode: 420, digest: '8'.repeat(128) },
          },
        },
      ],
    ])

    const result = restoreMissingFiles({ pnpmRoot: sandbox.pnpmRoot, filesDir: store, expectedByNv: expected, apply: true })
    assert.equal(result.truncatedFixed, 1)
    assert.equal(fs.readFileSync(path.join(sandbox.pkgDir, 'index.js'), 'utf8'), original)
    assert.equal(fs.readFileSync(path.join(sandbox.pkgDir, patchedRel), 'utf8'), patched)
  } finally {
    fs.rmSync(sandbox.root, { recursive: true, force: true })
    fs.rmSync(store, { recursive: true, force: true })
  }
})

test('lib 与两个 CLI 都能以 ESM 加载且直接运行守卫可判定', async () => {
  const lib = await import(pathToFileURL(path.resolve(import.meta.dirname, '../lib/node-modules-integrity.mjs')).href)
  assert.equal(typeof lib.verifyPackages, 'function')
  assert.equal(typeof lib.restoreMissingFiles, 'function')
  const checkCli = await import(pathToFileURL(path.resolve(import.meta.dirname, '../check-node-modules-integrity.mjs')).href)
  assert.equal(typeof checkCli.main, 'function')
  const repairCli = await import(pathToFileURL(path.resolve(import.meta.dirname, '../repair-node-modules-from-store.mjs')).href)
  assert.equal(typeof repairCli.main, 'function')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
