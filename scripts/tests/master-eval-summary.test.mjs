// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * master-eval-summary.mjs 的判据回归网（2026-12-30 立）：
 * 只认文件名同时含 master 与 summary 的 .json；坏件/其它套件的总结不当成总管评测；
 * 按修改时间倒序取最新；目录不存在或零候选时 latest 为空（调用方据此报未判定）。
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { summarizeMasterEvals } from '../master-eval-summary.mjs'

function makeDir(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'master-eval-summary-'))
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(
      path.join(dir, name),
      typeof content === 'string' ? content : JSON.stringify(content),
    )
  }
  return dir
}

test('只挑 master 总结、按修改时间取最新、字段归一化', () => {
  const dir = makeDir({
    'master-full-20261228-final-summary.json': {
      total: 100,
      passed: 100,
      pass_rate: 1,
      infra_errors: 0,
      avg_duration_ms: 41719,
      hallucinated_completions: 0,
      machine_fallback_runs: 0,
      run_id: 'old-run',
      model: 'm-old',
    },
    'master-full-20261229-latest-summary.json': {
      total: 100,
      passed: 98,
      infra_errors: 1,
      avg_duration_ms: 39000,
      hallucinated_completions: 0,
      machine_fallback_runs: 2,
      run_id: 'new-run',
      model: 'm-new',
    },
    'task-suite-20261208-205600-summary.json': { total: 10, passed: 1 },
    'master-broken-summary.json': '{not json',
  })
  const old = new Date('2026-12-28T10:00:00Z')
  const fresh = new Date('2026-12-29T10:00:00Z')
  fs.utimesSync(path.join(dir, 'master-full-20261228-final-summary.json'), old, old)
  fs.utimesSync(path.join(dir, 'master-full-20261229-latest-summary.json'), fresh, fresh)

  const s = summarizeMasterEvals(dir, { limit: 5 })
  assert.equal(s.candidateCount, 2, '非 master 件与坏件不算候选')
  assert.equal(s.latest.runId, 'new-run')
  assert.equal(s.latest.passed, 98)
  assert.equal(s.latest.total, 100)
  assert.equal(s.latest.passRate, 0.98, '缺 pass_rate 时按 passed/total 兜底')
  assert.equal(s.latest.infraErrors, 1)
  assert.equal(s.latest.avgDurationMs, 39000)
  assert.equal(s.latest.machineFallbackRuns, 2)
  assert.equal(s.history.length, 2)
  assert.equal(s.history[1].runId, 'old-run')
})

test('目录不存在或零候选 ⇒ latest 为空（未判定，不报绿）', () => {
  const missing = summarizeMasterEvals(
    path.join(os.tmpdir(), 'no-such-master-eval-dir-' + Date.now()),
  )
  assert.equal(missing.latest, null)
  assert.equal(missing.candidateCount, 0)

  const emptyDir = makeDir({ 'other-summary.json': { total: 1, passed: 1 } })
  const none = summarizeMasterEvals(emptyDir)
  assert.equal(none.latest, null)
  assert.equal(none.candidateCount, 0)
})
