// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it, vi } from 'vitest'
import { B10 } from './batch10-fixtures'
import { openArchive, type ArchiveEntry, type ArchiveListing } from '../archive-reader'
import {
  archiveEntrySaveName,
  archiveExtractionFolderName,
  buildExtractPlan,
  bytesToBase64,
  extractArchive,
  joinLocalPath,
  readArchiveEntry,
  sanitizeArchiveRelativePath,
  type ArchiveSource,
} from '../archive-extract'

function bytesOf(key: keyof typeof B10): Uint8Array {
  const raw = atob(B10[key])
  const out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

function textOf(bytes: Uint8Array): string {
  return new TextDecoder('utf-8').decode(bytes)
}

function encodeText(text: string): Uint8Array {
  return new TextEncoder().encode(text)
}

function fakeListing(
  entries: readonly ArchiveEntry[],
  read: (path: string) => Promise<Uint8Array>,
): ArchiveListing {
  return {
    entries,
    totalBytes: entries.reduce((sum, entry) => sum + (entry.dir ? 0 : entry.size), 0),
    read,
  }
}

describe('归档解压:路径消毒与解压计划', () => {
  it('拒绝目录穿越并清洗 Windows 非法字符与保留设备名', () => {
    expect(sanitizeArchiveRelativePath('docs/note.txt')).toBe('docs/note.txt')
    expect(sanitizeArchiveRelativePath('./docs\\note.txt')).toBe('docs/note.txt')
    expect(sanitizeArchiveRelativePath('../escape.txt')).toBeNull()
    expect(sanitizeArchiveRelativePath('docs/../../escape.txt')).toBeNull()
    expect(sanitizeArchiveRelativePath('/etc/passwd')).toBe('etc/passwd')
    expect(sanitizeArchiveRelativePath('C:\\Windows\\evil.txt')).toBe('C_/Windows/evil.txt')
    expect(sanitizeArchiveRelativePath('bad:name?.txt')).toBe('bad_name_.txt')
    expect(sanitizeArchiveRelativePath('docs/CON')).toBe('docs/_CON')
    expect(sanitizeArchiveRelativePath('...')).toBeNull()
    expect(sanitizeArchiveRelativePath('')).toBeNull()
  })

  it('从压缩包文件名推导子目录名,正确处理复合扩展名', () => {
    expect(archiveExtractionFolderName('bundle.tar.xz')).toBe('bundle')
    expect(archiveExtractionFolderName('bundle.tar.bz2')).toBe('bundle')
    expect(archiveExtractionFolderName('bundle.tar.zst')).toBe('bundle')
    expect(archiveExtractionFolderName('demo.7z')).toBe('demo')
    expect(archiveExtractionFolderName('hello.txt.xz')).toBe('hello.txt')
    expect(archiveExtractionFolderName('C:\\temp\\资料包.zip')).toBe('资料包')
    expect(archiveExtractionFolderName('.zip')).toBe('zip')
  })

  it('多文件自动建子目录并跳过非法条目,单文件直接落出文件', () => {
    const multi = fakeListing(
      [
        { path: 'docs/note.txt', size: 10, dir: false },
        { path: 'top.txt', size: 5, dir: false },
        { path: '../escape.txt', size: 3, dir: false },
        { path: 'docs', size: 0, dir: true },
      ],
      async () => new Uint8Array(),
    )
    const plan = buildExtractPlan(multi, 'bundle.tar.xz')
    expect(plan.folderName).toBe('bundle')
    expect(plan.skipped).toBe(1)
    expect(plan.items.map((item) => item.targetRelPath)).toEqual([
      'bundle/docs/note.txt',
      'bundle/top.txt',
    ])
    expect(plan.totalBytes).toBe(15)

    const single = fakeListing([{ path: 'hello.txt', size: 8, dir: false }], async () =>
      encodeText('hello'),
    )
    const singlePlan = buildExtractPlan(single, 'hello.txt.xz')
    expect(singlePlan.folderName).toBeNull()
    expect(singlePlan.items.map((item) => item.targetRelPath)).toEqual(['hello.txt'])
  })

  it('Windows 大小写不敏感重名自动去重,不互相覆盖', () => {
    const listing = fakeListing(
      [
        { path: 'README.md', size: 1, dir: false },
        { path: 'readme.md', size: 1, dir: false },
        { path: 'readme.md', size: 1, dir: false },
      ],
      async () => encodeText('x'),
    )
    const plan = buildExtractPlan(listing, 'docs.zip')
    expect(plan.items.map((item) => item.targetRelPath)).toEqual([
      'docs/README.md',
      'docs/readme (2).md',
      'docs/readme (3).md',
    ])
  })
})

describe('归档解压:条目读取回退', () => {
  it('7z 压缩条目优先用 WASM 兜底解码,同一归档只解码一次', async () => {
    const listing = await openArchive('7z', bytesOf('bundle_7z'), 'bundle.7z')
    await expect(listing.read('docs/note.txt')).rejects.toThrow()
    const source: ArchiveSource = {
      bytes: bytesOf('bundle_7z'),
      name: 'bundle.7z',
      kind: '7z',
      listing,
    }
    const fallback = vi.fn(
      async () =>
        new Map<string, Uint8Array>([
          ['docs/note.txt', encodeText('7z LZMA2 条目正文')],
          ['top.txt', encodeText('顶层文件')],
        ]),
    )
    expect(textOf(await readArchiveEntry(source, 'docs/note.txt', fallback))).toBe(
      '7z LZMA2 条目正文',
    )
    expect(textOf(await readArchiveEntry(source, 'top.txt', fallback))).toBe('顶层文件')
    expect(fallback).toHaveBeenCalledTimes(1)
  })

  it('普通 ZIP 解析器失败时才回退,不存在条目直接报错不加载 WASM', async () => {
    const listing = fakeListing([{ path: 'dir/file.txt', size: 4, dir: false }], async () => {
      throw new Error('当前版本仅支持读取未压缩条目')
    })
    const source: ArchiveSource = {
      bytes: new Uint8Array(),
      name: 'legacy.zip',
      kind: 'zip',
      listing,
    }
    const fallback = vi.fn(
      async () => new Map<string, Uint8Array>([['dir/file.txt', encodeText('fallback')]]),
    )
    expect(textOf(await readArchiveEntry(source, 'dir/file.txt', fallback))).toBe('fallback')
    expect(fallback).toHaveBeenCalledTimes(1)

    const missingSource: ArchiveSource = {
      bytes: new Uint8Array(),
      name: 'missing.zip',
      kind: 'zip',
      listing: fakeListing([], async () => {
        throw new Error('压缩包内不存在条目:missing.txt')
      }),
    }
    const unusedFallback = vi.fn(async () => new Map<string, Uint8Array>())
    await expect(readArchiveEntry(missingSource, 'missing.txt', unusedFallback)).rejects.toThrow(
      '不存在条目',
    )
    expect(unusedFallback).not.toHaveBeenCalled()
  })
})

describe('归档解压:真实执行与保存工具', () => {
  it('解压真实 tar.xz:写入计划内全部文件并汇报进度', async () => {
    const bytes = bytesOf('tar_xz')
    const listing = await openArchive('xz', bytes, 'bundle.tar.xz')
    const source: ArchiveSource = { bytes, name: 'bundle.tar.xz', kind: 'xz', listing }
    const written = new Map<string, string>()
    const progress: string[] = []
    const result = await extractArchive(source, {
      onProgress: (done, total) => progress.push(`${done}/${total}`),
      writeFile: async (targetRelPath, data) => {
        written.set(targetRelPath, textOf(data))
      },
    })
    expect(result.written).toBe(2)
    expect(result.skipped).toBe(0)
    expect([...written.keys()].sort()).toEqual(['bundle/docs/note.txt', 'bundle/top.txt'])
    expect(written.get('bundle/docs/note.txt')).toContain('tar 压缩归档')
    expect(progress).toEqual(['1/2', '2/2'])
  })

  it('解压真实 tar.bz2/tar.zst、单文件 bz2/zst 与 7z 存储条目', async () => {
    for (const [kind, key] of [
      ['bz2', 'tar_bz2'],
      ['zst', 'tar_zst'],
    ] as const) {
      const bytes = bytesOf(key)
      const listing = await openArchive(kind, bytes, `bundle.tar.${kind}`)
      const written = new Map<string, string>()
      const result = await extractArchive(
        { bytes, name: `bundle.tar.${kind}`, kind, listing },
        {
          writeFile: async (targetRelPath, data) => {
            written.set(targetRelPath, textOf(data))
          },
        },
      )
      expect(result.written, key).toBe(2)
      expect([...written.keys()].sort(), key).toEqual(['bundle/docs/note.txt', 'bundle/top.txt'])
      expect(written.get('bundle/docs/note.txt'), key).toContain('tar 压缩归档')
    }

    for (const [kind, key] of [
      ['bz2', 'hello_bz2'],
      ['zst', 'hello_zst'],
    ] as const) {
      const bytes = bytesOf(key)
      const listing = await openArchive(kind, bytes, `hello.txt.${kind}`)
      const written = new Map<string, string>()
      const result = await extractArchive(
        { bytes, name: `hello.txt.${kind}`, kind, listing },
        {
          writeFile: async (targetRelPath, data) => {
            written.set(targetRelPath, textOf(data))
          },
        },
      )
      expect(result.written, key).toBe(1)
      expect([...written.keys()], key).toEqual(['hello.txt'])
      expect(written.get('hello.txt'), key).toContain('智汇AI')
    }

    const sevenBytes = bytesOf('store_7z')
    const sevenListing = await openArchive('7z', sevenBytes, 'store.7z')
    const sevenWritten = new Map<string, string>()
    const sevenResult = await extractArchive(
      { bytes: sevenBytes, name: 'store.7z', kind: '7z', listing: sevenListing },
      {
        fallback: async () => new Map<string, Uint8Array>(),
        writeFile: async (targetRelPath, data) => {
          sevenWritten.set(targetRelPath, textOf(data))
        },
      },
    )
    expect(sevenResult.written).toBe(2)
    expect(sevenWritten.get('store/hello.txt')).toContain('7z 存储模式直读成功')
    expect(sevenWritten.get('store/docs/readme.txt')).toContain('7z COPY 条目正文读取成功')
  })

  it('全部条目非法时拒绝执行;写入失败时带目标路径报错', async () => {
    const unsafeSource: ArchiveSource = {
      bytes: new Uint8Array(),
      name: 'evil.zip',
      kind: 'zip',
      listing: fakeListing([{ path: '../evil.txt', size: 4, dir: false }], async () =>
        encodeText('evil'),
      ),
    }
    await expect(
      extractArchive(unsafeSource, {
        writeFile: async () => undefined,
      }),
    ).rejects.toThrow('没有可安全解压的文件')

    const source: ArchiveSource = {
      bytes: new Uint8Array(),
      name: 'demo.zip',
      kind: 'zip',
      listing: fakeListing(
        [
          { path: 'a.txt', size: 2, dir: false },
          { path: 'b.txt', size: 2, dir: false },
        ],
        async () => encodeText('hi'),
      ),
    }
    await expect(
      extractArchive(source, {
        writeFile: async () => {
          throw new Error('磁盘已满')
        },
      }),
    ).rejects.toThrow('写入 demo/a.txt 失败：磁盘已满')
  })

  it('base64 写入通道与本地路径拼接可跨平台使用', () => {
    const encoded = bytesToBase64(encodeText('智汇AI-7z'))
    expect(atob(encoded)).toBe(
      Array.from(encodeText('智汇AI-7z'))
        .map((byte) => String.fromCharCode(byte))
        .join(''),
    )
    expect(joinLocalPath('C:\\Users\\李总\\下载', 'bundle/docs/note.txt')).toBe(
      'C:\\Users\\李总\\下载\\bundle\\docs\\note.txt',
    )
    expect(joinLocalPath('C:\\Users\\李总\\下载\\', 'bundle/top.txt')).toBe(
      'C:\\Users\\李总\\下载\\bundle\\top.txt',
    )
    expect(joinLocalPath('/home/user/Downloads', 'bundle/top.txt')).toBe(
      '/home/user/Downloads/bundle/top.txt',
    )
    expect(archiveEntrySaveName('docs/note.txt')).toBe('note.txt')
    expect(archiveEntrySaveName('docs/CON')).toBe('_CON')
  })
})
