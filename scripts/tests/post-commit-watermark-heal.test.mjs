#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- node:test 输出 */
/**
 * post-commit 水印自愈回归锁(2026-12-16 立)
 *
 * 被测:scripts/post-commit-watermark-heal.mjs —— `--no-verify` 跳过的门 47 由 post-commit 同步兜底。
 * 用临时 git 仓真跑:未注水提交 → amend 补注 + 保留消息/作者 + 索引/工作树对齐;已注水不变;
 * 已推远端则走 forward follow-up 不改历史;不可注入类型不动;钩子薄壳已接线。
 * 跑法:`node --test scripts/tests/post-commit-watermark-heal.test.mjs`
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'

import { mkScratch } from '../lib/scratch-dir.mjs'
import { healHeadWatermark } from '../post-commit-watermark-heal.mjs'
import { __test__ as WM } from '../watermark.mjs'

const REPO = resolve(import.meta.dirname, '..', '..')
const GIT = (cwd, args) =>
  execFileSync('git', ['-c', 'safe.directory=*', ...args], {
    cwd,
    encoding: 'utf8',
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })

function fixtureRepo(t) {
  const dir = mkScratch('post-commit-wm-')
  GIT(dir, ['init', '-b', 'main'])
  GIT(dir, ['config', 'user.name', 'fixture'])
  GIT(dir, ['config', 'user.email', 'fixture@example.invalid'])
  GIT(dir, ['config', 'commit.gpgsign', 'false'])
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function commitFile(dir, rel, content, message) {
  mkdirSync(join(dir, dirname(rel)), { recursive: true })
  writeFileSync(join(dir, rel), content, 'utf8')
  GIT(dir, ['add', '--', rel])
  GIT(dir, ['commit', '-m', message])
  return GIT(dir, ['rev-parse', 'HEAD']).trim()
}

const isWatermarked = (text, rel) => WM.injectText(text, { rel }).action === 'skip-done'

test('W1 未注水新文件:amend 对象空间补注,保留消息/作者,索引与工作树同步', (t) => {
  const dir = fixtureRepo(t)
  const old = commitFile(dir, 'src/new.ts', 'export const value = 1\n', 'feat: add new file')
  const beforeMeta = GIT(dir, ['show', '-s', '--format=%an%x00%ae%x00%aI%x00%cn%x00%ce%x00%B', old])

  const res = healHeadWatermark({ root: dir })
  assert.equal(res.status, 'amended')
  assert.deepEqual(res.healed, ['src/new.ts'])
  const now = GIT(dir, ['rev-parse', 'HEAD']).trim()
  assert.notEqual(now, old)
  const blob = GIT(dir, ['cat-file', 'blob', 'HEAD:src/new.ts'])
  assert.equal(isWatermarked(blob, 'src/new.ts'), true, '补注后的 HEAD blob 必须自带可解码水印')
  assert.equal(GIT(dir, ['show', '-s', '--format=%an%x00%ae%x00%aI%x00%cn%x00%ce%x00%B', now]), beforeMeta)
  assert.equal(readFileSync(join(dir, 'src/new.ts'), 'utf8'), blob, '工作树应同步为带水印版本')
  assert.equal(GIT(dir, ['status', '--porcelain']).trim(), '', '索引与工作树必须都对齐新 HEAD')
  const again = healHeadWatermark({ root: dir })
  assert.equal(again.status, 'clean')
  assert.equal(GIT(dir, ['rev-parse', 'HEAD']).trim(), now)
})

test('W2 已注水文件:不改 HEAD', (t) => {
  const dir = fixtureRepo(t)
  const body = WM.injectText('export const a = 1\n', { rel: 'src/a.ts' }).text
  const head = commitFile(dir, 'src/a.ts', body, 'chore: watermarked')
  const res = healHeadWatermark({ root: dir })
  assert.equal(res.status, 'clean')
  assert.equal(GIT(dir, ['rev-parse', 'HEAD']).trim(), head)
})

test('W3 已推远端的提交不 amend 历史:改落 forward follow-up', (t) => {
  const dir = fixtureRepo(t)
  const old = commitFile(dir, 'src/pushed.ts', 'export const b = 2\n', 'feat: pushed file')
  GIT(dir, ['update-ref', 'refs/remotes/origin/main', old])
  const res = healHeadWatermark({ root: dir })
  assert.equal(res.status, 'followup')
  const now = GIT(dir, ['rev-parse', 'HEAD']).trim()
  assert.notEqual(now, old)
  assert.equal(GIT(dir, ['rev-parse', 'HEAD^']).trim(), old, '旧提交必须保留为父提交,不改已推历史')
  assert.equal(isWatermarked(GIT(dir, ['cat-file', 'blob', 'HEAD:src/pushed.ts']), 'src/pushed.ts'), true)
  assert.equal(readFileSync(join(dir, 'src/pushed.ts'), 'utf8'), GIT(dir, ['cat-file', 'blob', 'HEAD:src/pushed.ts']))
  assert.equal(GIT(dir, ['status', '--porcelain']).trim(), '')
})

test('W4 不可注入类型:不补注也不改 HEAD', (t) => {
  const dir = fixtureRepo(t)
  const head = commitFile(dir, 'assets/logo.png', 'not-a-real-png', 'chore: add png')
  const res = healHeadWatermark({ root: dir })
  assert.equal(res.status, 'clean')
  assert.equal(GIT(dir, ['rev-parse', 'HEAD']).trim(), head)
})

test('W5 钩子薄壳已接线:post-commit 同步调用自愈脚本并留档原索引', () => {
  const hook = readFileSync(join(REPO, '.husky', 'post-commit'), 'utf8')
  assert.match(hook, /post-commit-watermark scripts\/post-commit-watermark-heal\.mjs/)
  assert.match(hook, /IHUI_POST_COMMIT_ORIG_INDEX/)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
