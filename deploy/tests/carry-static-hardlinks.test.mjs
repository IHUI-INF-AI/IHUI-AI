import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const script = path.join(repoRoot, 'scripts', 'carry-static-hardlinks.mjs')

test('carry-static-hardlinks 用硬链接补缺、不覆盖已存在文件', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carry-static-test-'))
  try {
    const dst = path.join(tmp, 'dst')
    const s1 = path.join(tmp, 'src1')
    const s2 = path.join(tmp, 'src2')
    fs.mkdirSync(path.join(s1, 'a'), { recursive: true })
    fs.mkdirSync(path.join(s2, 'b'), { recursive: true })
    fs.mkdirSync(path.join(dst, 'a'), { recursive: true })
    fs.writeFileSync(path.join(s1, 'a', 'old.js'), 'old')
    fs.writeFileSync(path.join(s1, 'a', 'dup.js'), 'new')
    fs.writeFileSync(path.join(dst, 'a', 'dup.js'), 'keep')
    fs.writeFileSync(path.join(s2, 'b', 'other.js'), 'other')
    const r = spawnSync(process.execPath, [script, dst, s1, s2], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /linked=2 copied=0 skipped=1 failed=0/)
    assert.equal(fs.readFileSync(path.join(dst, 'a', 'dup.js'), 'utf8'), 'keep')
    assert.equal(fs.readFileSync(path.join(dst, 'b', 'other.js'), 'utf8'), 'other')
    // 硬链接：同卷同 inode，源目录删除不影响
    fs.rmSync(s1, { recursive: true, force: true })
    assert.equal(fs.readFileSync(path.join(dst, 'a', 'old.js'), 'utf8'), 'old')
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})