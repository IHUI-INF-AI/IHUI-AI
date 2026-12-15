import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isPathInside } from '../lib/path-containment.mjs'

test('isPathInside: 只认真实子目录,不认兄弟前缀', () => {
  assert.equal(isPathInside('/srv/archive', '/srv/archive/a/b'), true)
  assert.equal(isPathInside('/srv/archive', '/srv/archive-evil/x'), false)
  assert.equal(isPathInside('/srv/archive', '/srv/archive'), false)
  assert.equal(isPathInside('/srv/archive', '/srv/archive', { includeRoot: true }), true)
})

test('isPathInside: Windows 盘符和大小写按历史口径归一', () => {
  assert.equal(isPathInside('G:/DevEnv/Backups/Git', 'g:/devenv/backups/git/x'), true)
  assert.equal(isPathInside('G:/DevEnv/Backups/Git', 'G:/DevEnv/Other/x'), false)
})
