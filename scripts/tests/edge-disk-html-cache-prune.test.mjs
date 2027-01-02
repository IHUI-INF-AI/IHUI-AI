// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 回归：外语长尾页磁盘 HTML 缓存按构建版本分目录，切版后旧版本目录必须定期回收，
// 否则每次构建都新开约 120MB 的版本目录，实测 32 小时累积 124 个目录 / 14.19GB（约 10GB/天）。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, readFileSync, utimesSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pruneStaleDiskHtmlCacheRevisions } from '../../deploy/win/lib/disk-html-cache-prune.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

function makeRevisionDir(root, name, ageMinutes) {
  const dir = join(root, name)
  mkdirSync(join(dir, 'ab'), { recursive: true })
  writeFileSync(join(dir, 'ab', 'entry.bin'), `${name}-payload`)
  const t = new Date(Date.now() - ageMinutes * 60 * 1000)
  utimesSync(dir, t, t)
  return dir
}

test('磁盘 HTML 缓存回收：保留当前版本目录与最近 2 个旧版本，其余整目录删除', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ihui-disk-html-cache-'))
  try {
    makeRevisionDir(root, 'aaaaaaaaaa', 1)
    makeRevisionDir(root, 'bbbbbbbbbb', 120)
    makeRevisionDir(root, 'cccccccccc', 60)
    makeRevisionDir(root, 'dddddddddd', 240)
    makeRevisionDir(root, 'eeeeeeeeee', 360)
    writeFileSync(join(root, 'README.txt'), 'not-a-revision-dir')
    const summary = await pruneStaleDiskHtmlCacheRevisions(root, 'aaaaaaaaaa:full-sha')
    assert.equal(summary.removed, 2)
    assert.deepEqual(summary.removedNames.sort(), ['dddddddddd', 'eeeeeeeeee'])
    assert.equal(summary.failed, 0)
    for (const kept of ['aaaaaaaaaa', 'bbbbbbbbbb', 'cccccccccc']) {
      assert.equal(existsSync(join(root, kept, 'ab', 'entry.bin')), true, `${kept} 应保留`)
    }
    assert.equal(existsSync(join(root, 'dddddddddd')), false)
    assert.equal(existsSync(join(root, 'eeeeeeeeee')), false)
    assert.equal(existsSync(join(root, 'README.txt')), true, '非版本目录文件不得删除')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('磁盘 HTML 缓存回收：keepOldRevisions=0 只留当前版本；当前版本目录尚未生成时默认保留最近 2 个旧版本', async () => {
  const root = mkdtempSync(join(tmpdir(), 'ihui-disk-html-cache-'))
  try {
    makeRevisionDir(root, 'aaaaaaaaaa', 1)
    makeRevisionDir(root, 'bbbbbbbbbb', 30)
    const zero = await pruneStaleDiskHtmlCacheRevisions(root, 'aaaaaaaaaa', { keepOldRevisions: 0 })
    assert.equal(zero.removed, 1)
    assert.equal(zero.removedNames.includes('bbbbbbbbbb'), true)
    assert.equal(existsSync(join(root, 'aaaaaaaaaa')), true)

    makeRevisionDir(root, 'cccccccccc', 20)
    const missingCurrent = await pruneStaleDiskHtmlCacheRevisions(root, 'ffffffffff')
    assert.equal(missingCurrent.removed, 0)
    assert.equal(existsSync(join(root, 'cccccccccc')), true)
    assert.equal(existsSync(join(root, 'aaaaaaaaaa')), true)

    const zeroMissingCurrent = await pruneStaleDiskHtmlCacheRevisions(root, 'ffffffffff', { keepOldRevisions: 0 })
    assert.equal(zeroMissingCurrent.removed, 2)
    assert.equal(existsSync(join(root, 'cccccccccc')), false)
    assert.equal(existsSync(join(root, 'aaaaaaaaaa')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('磁盘 HTML 缓存回收：空参数或缺目录时直接返回空结果', async () => {
  const missing = await pruneStaleDiskHtmlCacheRevisions('', 'aaaaaaaaaa')
  assert.equal(missing.removed, 0)
  const emptyRevision = await pruneStaleDiskHtmlCacheRevisions(tmpdir(), '')
  assert.equal(emptyRevision.removed, 0)
  const noDir = await pruneStaleDiskHtmlCacheRevisions(join(tmpdir(), `ihui-not-exist-${Date.now()}`), 'aaaaaaaaaa')
  assert.equal(noDir.removed, 0)
})

test('边缘脚本接线：定期回收旧版本磁盘缓存目录且不删除当前版本', () => {
  const edge = readFileSync(join(ROOT, 'deploy/win/ihui-local-edge.mjs'), 'utf8')
  assert.match(edge, /import \{ pruneStaleDiskHtmlCacheRevisions \} from '\.\/lib\/disk-html-cache-prune\.mjs'/)
  assert.match(edge, /IHUI_LOCAL_EDGE_DISK_HTML_KEEP_OLD_REVISIONS/)
  assert.match(edge, /IHUI_LOCAL_EDGE_DISK_HTML_PRUNE_INTERVAL_MS/)
  assert.match(edge, /pruneStaleDiskHtmlCacheRevisions\(DISK_HTML_CACHE_ROOT, revision, \{/)
  assert.match(edge, /keepOldRevisions: DISK_HTML_CACHE_KEEP_OLD_REVISIONS/)
  assert.match(edge, /setInterval\(\(\) => \{ runDiskHtmlCachePrune\(\) \}, DISK_HTML_CACHE_PRUNE_INTERVAL_MS\)/)
  assert.match(edge, /setTimeout\(\(\) => \{ runDiskHtmlCachePrune\(\) \}, 60 \* 1000\)/)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
