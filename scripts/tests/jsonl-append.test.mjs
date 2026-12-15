import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { appendJsonLines } from '../lib/jsonl-append.mjs'

test('追加 JSONL 并自动创建父目录', () => {
  const root = mkdtempSync(join(tmpdir(), 'ihui-jsonl-'))
  try {
    const file = join(root, 'nested', 'signals.jsonl')
    appendJsonLines(file, [
      { source: 'a', n: 1 },
      { source: 'b', n: 2 },
    ])
    appendJsonLines(file, [{ source: 'c', n: 3 }])

    const lines = readFileSync(file, 'utf8').trim().split('\n')
    assert.deepEqual(lines.map(JSON.parse), [
      { source: 'a', n: 1 },
      { source: 'b', n: 2 },
      { source: 'c', n: 3 },
    ])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('空批和非数组不创建文件', () => {
  const root = mkdtempSync(join(tmpdir(), 'ihui-jsonl-empty-'))
  try {
    const file = join(root, 'missing.jsonl')
    assert.equal(appendJsonLines(file, []), file)
    assert.equal(appendJsonLines(file, null), file)
    assert.equal(existsSync(file), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
