import test from 'node:test'
import assert from 'node:assert/strict'
import { pickCancels } from '../github-actions-queue-relief.mjs'

const run = (id, extra = {}) => ({
  id,
  status: 'queued',
  head_sha: 'main',
  path: '.github/workflows/ci.yml',
  name: 'CI',
  ...extra,
})

test('旧提交僵尸排队一律取消，跳过官方发版自身', () => {
  const queuedRuns = [
    run(1, { head_sha: 'old' }),
    run(2),
    run(3, { head_sha: 'old', path: '.github/workflows/mobile-apk-official.yml', name: 'Build Official Android APK' }),
  ]
  assert.deepEqual(pickCancels({ queuedRuns, mainSha: 'main', officialQueued: false }), [1])
})

test('官方发版排队超时后让路：非官方排队项全部优先取消，上限生效', () => {
  const queuedRuns = [run(1), run(2), run(3), run(4)]
  assert.deepEqual(
    pickCancels({ queuedRuns, mainSha: 'main', officialQueued: true, maxCancels: 3 }),
    [1, 2, 3],
  )
})

test('在跑(in_progress)的 run 绝不在取消范围', () => {
  const queuedRuns = [run(1, { status: 'in_progress', head_sha: 'old' })]
  assert.deepEqual(pickCancels({ queuedRuns, mainSha: 'main', officialQueued: true }), [])
})
