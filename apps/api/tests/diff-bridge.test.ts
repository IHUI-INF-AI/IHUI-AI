// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createHash } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  diffFilesWithRust,
  getDiffMode,
  parseDiffSummary,
} from '../src/services/diff-bridge.js'
import { compareBinaryFiles, compareTextFiles } from '../src/services/diff-service.js'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('Rust 行级差异旁路', () => {
  it('默认 off，不触碰基线', async () => {
    vi.stubEnv('IHUI_DIFF_MODE', '')
    vi.stubEnv('IHUI_DIFF_BIN', '')
    expect(getDiffMode()).toBe('off')
    await expect(diffFilesWithRust('Z:\\missing-a.txt', 'Z:\\missing-b.txt')).resolves.toBeNull()
  })

  it('非法模式一律按 off', () => {
    vi.stubEnv('IHUI_DIFF_MODE', 'yes')
    expect(getDiffMode()).toBe('off')
  })

  it('回包校验拒绝半份/越界结果', () => {
    expect(() => parseDiffSummary('{"additions":-1,"deletions":0,"similarity":1,"changesList":[]}')).toThrow()
    expect(() =>
      parseDiffSummary(
        '{"additions":0,"deletions":0,"similarity":2,"changesList":[]}',
      ),
    ).toThrow()
    expect(() =>
      parseDiffSummary(
        '{"additions":0,"deletions":0,"similarity":1,"changesList":[{"lineNumber":0,"content":"a","diffType":"equal"}]}',
      ),
    ).toThrow()
    expect(
      parseDiffSummary(
        '{"additions":1,"deletions":0,"similarity":0.5,"changesList":[{"lineNumber":0,"content":"a","diffType":"add"}]}',
      ),
    ).toMatchObject({ additions: 1, deletions: 0, similarity: 0.5 })
  })

  it('二进制不存在时回落 Node LCS，结果与本机口径一致', async () => {
    vi.stubEnv('IHUI_DIFF_MODE', 'on')
    vi.stubEnv('IHUI_DIFF_BIN', 'Z:\\definitely-missing\\ihui-diff.exe')
    const dir = await mkdtemp(join(tmpdir(), 'ihui-diff-'))
    try {
      const from = join(dir, 'from.txt')
      const to = join(dir, 'to.txt')
      await writeFile(from, 'a\nb\nc', 'utf8')
      await writeFile(to, 'a\nc\nd', 'utf8')
      const out = await compareTextFiles(from, to)
      expect(out.additions).toBe(1)
      expect(out.deletions).toBe(1)
      expect(out.similarity).toBeCloseTo(2 / 3, 12)
      expect(out.changesList).toEqual([
        { lineNumber: 1, content: 'b', diffType: 'delete' },
        { lineNumber: 2, content: 'd', diffType: 'add' },
      ])
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('二进制比较走流式 SHA-256，内容一致/尺寸差异口径与整文件哈希相同', async () => {
    vi.stubEnv('IHUI_HASH_MODE', 'off')
    vi.stubEnv('IHUI_HASH_BIN', '')
    const dir = await mkdtemp(join(tmpdir(), 'ihui-binary-diff-'))
    try {
      const bytes = Buffer.from([0, 1, 2, 3, 0, 255, 128, 7])
      const from = join(dir, 'from.bin')
      const same = join(dir, 'same.bin')
      const bigger = join(dir, 'bigger.bin')
      await writeFile(from, bytes)
      await writeFile(same, bytes)
      await writeFile(bigger, Buffer.concat([bytes, Buffer.from([9, 9, 9])]))

      const expectedPrefix = createHash('sha256').update(bytes).digest('hex').slice(0, 16)
      const equalOut = await compareBinaryFiles(from, same)
      expect(equalOut).toMatchObject({ additions: 0, deletions: 0, changes: 0, similarity: 1 })
      expect(equalOut.fromContent).toBe(`Binary (hash: ${expectedPrefix}, size: ${bytes.length})`)
      expect(equalOut.changesList).toEqual([])

      const changedOut = await compareBinaryFiles(from, bigger)
      expect(changedOut).toMatchObject({ additions: 3, deletions: 0, changes: 1, similarity: 0 })
      expect(changedOut.changesList).toEqual([
        { lineNumber: 0, content: 'Binary changed, size diff: 3 bytes', diffType: 'modify' },
      ])
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
