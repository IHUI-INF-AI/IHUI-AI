import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { mkScratch, rmScratch } from '../lib/scratch-dir.mjs'
import { listJsonFilesDeep } from '../lib/json-dir-walk.mjs'

test('listJsonFilesDeep: 递归收集 JSON 并忽略其他后缀', () => {
  const dir = mkScratch('ihui-json-walk-')
  try {
    mkdirSync(join(dir, 'nested', 'deep'), { recursive: true })
    writeFileSync(join(dir, 'a.json'), '{}')
    writeFileSync(join(dir, 'ignore.txt'), 'x')
    writeFileSync(join(dir, 'nested', 'b.json'), '{}')
    writeFileSync(join(dir, 'nested', 'deep', 'c.json'), '{}')

    const got = listJsonFilesDeep(dir).map((p) => p.slice(dir.length + 1).replaceAll('\\', '/'))
    assert.deepEqual(got.sort(), ['a.json', 'nested/b.json', 'nested/deep/c.json'])
  } finally {
    rmScratch(dir)
  }
})
