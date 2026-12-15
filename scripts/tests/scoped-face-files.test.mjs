import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { listScopedFaceFiles } from '../lib/scoped-face-files.mjs'

function git(root, args) {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'IHUI Test',
      GIT_AUTHOR_EMAIL: 'test@example.com',
      GIT_COMMITTER_NAME: 'IHUI Test',
      GIT_COMMITTER_EMAIL: 'test@example.com',
    },
  })
}

test('listScopedFaceFiles 分别读取 HEAD 树和暂存区变更', () => {
  const root = mkdtempSync(join(tmpdir(), 'ihui-scoped-face-'))
  try {
    mkdirSync(join(root, 'src'), { recursive: true })
    writeFileSync(join(root, 'src', 'a.tsx'), 'export const a = 1\n')
    writeFileSync(join(root, 'outside.txt'), 'outside\n')
    git(root, ['init', '-q'])
    git(root, ['add', '.'])
    git(root, ['commit', '-q', '-m', 'init'])

    assert.deepEqual(listScopedFaceFiles(root, 'head', ['src']), ['src/a.tsx'])

    writeFileSync(join(root, 'src', 'a.tsx'), 'export const a = 2\n')
    writeFileSync(join(root, 'src', 'b.tsx'), 'export const b = 1\n')
    git(root, ['add', 'src'])

    assert.deepEqual(
      listScopedFaceFiles(root, 'staged', ['src']).sort(),
      ['src/a.tsx', 'src/b.tsx'],
    )
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
