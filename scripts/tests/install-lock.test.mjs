#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import * as lock from '../lib/install-lock.mjs'

function tempWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-install-lock-'))
  fs.mkdirSync(path.join(dir, 'scripts', 'lib'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'ihui-ai', private: true }))
  fs.writeFileSync(path.join(dir, 'pnpm-workspace.yaml'), 'packages: []\n')
  fs.writeFileSync(path.join(dir, 'scripts', 'lib', 'install-lock.mjs'), '// marker\n')
  return dir
}

test('classifyPnpmCommand 只认会改动 node_modules 的安装命令', () => {
  const cases = [
    [[], true],
    [['install'], true],
    [['i', '--offline'], true],
    [['-C', 'apps/web', 'install'], true],
    [['--filter', '@ihui/web', 'add', 'zod'], true],
    [['--filter', 'install', 'dev'], false],
    [['--filter', '@ihui/web', 'dev'], false],
    [['clean'], true],
    [['ln', 'some-pkg'], true],
    [['patch-remove'], true],
    [['approve-builds'], true],
    [['store', 'prune'], true],
    [['store', 'add', 'foo'], true],
    [['store', 'path'], false],
    [['audit'], false],
    [['audit', '--fix'], true],
    [['run', 'test'], false],
    [['--version'], false],
    [['--help'], false],
    [['--frozen-lockfile'], true],
  ]
  for (const [args, expected] of cases) {
    const actual = lock.classifyPnpmCommand(args)
    assert.equal(actual.mutating, expected, `args=${JSON.stringify(args)} -> ${JSON.stringify(actual)}`)
  }
})

test('install.lock 原子抢锁:存活持有者存在时第二进程必须被拒', () => {
  const root = tempWorkspace()
  try {
    const first = lock.acquireLock(root, { pid: process.pid, command: 'install', argv: ['install'], kind: 'unit' })
    assert.equal(first.ok, true)
    const second = lock.acquireLock(root, { pid: process.pid, command: 'install', argv: ['install'], kind: 'unit' })
    assert.equal(second.ok, false)
    assert.equal(second.holder.pid, process.pid)
    assert.equal(lock.releaseLock(root, process.pid), true)
    assert.equal(lock.readLock(root), null)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('install.lock 只自愈持有者已死的失效锁', () => {
  const root = tempWorkspace()
  try {
    fs.mkdirSync(lock.lockDirOf(root), { recursive: true })
    fs.writeFileSync(
      lock.lockFileOf(root),
      JSON.stringify({ pid: 2147483646, startedAt: Date.now(), cwd: root, argv: ['install'], command: 'install', kind: 'unit' }),
    )
    const result = lock.acquireLock(root, { pid: process.pid, command: 'install', argv: ['install'], kind: 'unit' })
    assert.equal(result.ok, true)
    assert.equal(lock.releaseLock(root, process.pid), true)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('findRepoRoot 只认 IHUI-AI 仓库根', () => {
  const root = tempWorkspace()
  try {
    assert.equal(lock.findRepoRoot(path.join(root, 'scripts', 'lib')), root)
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'other-repo' }))
    assert.equal(lock.findRepoRoot(path.join(root, 'scripts', 'lib')), null)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})