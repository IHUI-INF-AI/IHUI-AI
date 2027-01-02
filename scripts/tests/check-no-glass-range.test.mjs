// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
//
// 回归锁(2027-01-02):液态玻璃/静止态半透明底区间守门 —— 只拦本次新增/改写行,
// 存量不误伤,实色令牌放行。立因:63337f8880 写了 bg-master-soft/60 一路进 main,
// 部署构建 prebuild 才失败阻断上线。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { checkNoGlassRange } from '../check-no-glass-range.mjs'

function makeRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-no-glass-range-'))
  const git = (args) =>
    execFileSync('git', args, { stdio: ['ignore', 'pipe', 'pipe'], cwd: dir, encoding: 'utf8' }).trim()
  git(['init', '-q'])
  git(['config', 'user.email', 'gate-test@example.com'])
  git(['config', 'user.name', 'gate-test'])
  return { dir, git }
}

function write(dir, rel, content) {
  const p = path.join(dir, rel)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, content, 'utf8')
}

function commit(repo, files, msg) {
  for (const [rel, content] of Object.entries(files)) write(repo.dir, rel, content)
  repo.git(['add', '-A'])
  repo.git(['commit', '-q', '-m', msg])
  return repo.git(['rev-parse', 'HEAD'])
}

test('静止态半透明底新增行 → 区间守门拦截;实色语义令牌放行', () => {
  const repo = makeRepo()
  try {
    const base = commit(
      repo,
      {
        'apps/web/src/panel.tsx': 'export const A = () => <div className="bg-master-soft" />\n',
        'packages/i18n/messages/placeholder.txt': 'x\n',
      },
      'base',
    )
    const bad = commit(
      repo,
      {
        'apps/web/src/panel.tsx':
          'export const A = () => <div className="bg-master-soft" />\nexport const B = () => <div className="bg-master-soft/60" />\n',
      },
      'add translucent static bg',
    )
    const rBad = checkNoGlassRange({ root: repo.dir, base, target: bad, env: process.env })
    assert.equal(rBad.error, null)
    assert.equal(rBad.ok, false)
    assert.ok(rBad.violations.some((v) => v.includes('panel.tsx:2') && v.includes('bg-master-soft/60')))

    const good = commit(
      repo,
      {
        'apps/web/src/panel.tsx':
          'export const A = () => <div className="bg-master-soft" />\nexport const B = () => <div className="bg-master-soft" />\n',
      },
      'use solid token',
    )
    const rGood = checkNoGlassRange({ root: repo.dir, base, target: good, env: process.env })
    assert.equal(rGood.error, null)
    assert.equal(rGood.ok, true)
  } finally {
    fs.rmSync(repo.dir, { recursive: true, force: true })
  }
})

test('存量未改动的历史违规不被区间守门误伤', () => {
  const repo = makeRepo()
  try {
    const base = commit(
      repo,
      { 'apps/web/src/legacy.tsx': 'export const L = () => <div className="bg-master-soft/50" />\n' },
      'legacy already has violation',
    )
    const next = commit(
      repo,
      {
        'apps/web/src/clean.tsx': 'export const C = () => <div className="bg-master-soft" />\n',
      },
      'add clean file only',
    )
    const r = checkNoGlassRange({ root: repo.dir, base, target: next, env: process.env })
    assert.equal(r.error, null)
    assert.equal(r.ok, true)
    assert.equal(r.violations.length, 0)
  } finally {
    fs.rmSync(repo.dir, { recursive: true, force: true })
  }
})
