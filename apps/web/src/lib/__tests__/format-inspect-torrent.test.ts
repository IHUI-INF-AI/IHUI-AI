// @vitest-environment node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { inspectAdvancedFormat } from '@/lib/format-inspect'

type BValue = string | number | Uint8Array | BValue[] | { [key: string]: BValue }

function encodeBencode(value: BValue): Uint8Array {
  const encoder = new TextEncoder()
  const chunks: number[] = []
  const pushBytes = (bytes: Uint8Array): void => {
    for (const byte of bytes) chunks.push(byte)
  }
  const pushText = (text: string): void => pushBytes(encoder.encode(text))
  const walk = (node: BValue): void => {
    if (typeof node === 'string') {
      pushText(`${encoder.encode(node).length}:`)
      pushText(node)
      return
    }
    if (typeof node === 'number') {
      pushText(`i${node}e`)
      return
    }
    if (node instanceof Uint8Array) {
      pushText(`${node.length}:`)
      pushBytes(node)
      return
    }
    if (Array.isArray(node)) {
      pushText('l')
      for (const item of node) walk(item)
      pushText('e')
      return
    }
    pushText('d')
    for (const key of Object.keys(node).sort()) {
      pushText(`${encoder.encode(key).length}:${key}`)
      walk(node[key]!)
    }
    pushText('e')
  }
  walk(value)
  return new Uint8Array(chunks)
}

function field(result: Awaited<ReturnType<typeof inspectAdvancedFormat>>, label: string): string {
  return result.fields.find((item) => item.label === label)?.value ?? ''
}

describe('TORRENT 种子结构解析', () => {
  it('解析多文件种子的名称/总大小/文件清单/Tracker,并计算 Info Hash', async () => {
    const torrent: BValue = {
      announce: 'https://tracker.example/announce',
      'announce-list': [['https://tracker.example/announce', 'udp://tracker2.example:80']],
      'created by': 'IHUI Test',
      'creation date': 1798430000,
      info: {
        'piece length': 16384,
        pieces: new Uint8Array(40),
        private: 1,
        name: '示例合集',
        files: [
          { length: 2048, path: ['docs', '说明.txt'] },
          { length: 1048576, path: ['video', 'demo.mp4'] },
        ],
      },
    }
    const result = await inspectAdvancedFormat('torrent', encodeBencode(torrent))
    expect(result.kind).toBe('torrent')
    expect(result.title).toContain('BitTorrent')
    expect(field(result, '名称')).toBe('示例合集')
    expect(field(result, '文件数')).toBe('2')
    expect(field(result, '分块数')).toBe('2')
    expect(field(result, '私有种子')).toContain('是')
    expect(field(result, 'Tracker 数')).toBe('2')
    expect(field(result, 'Info Hash (SHA-1)')).toMatch(/^[0-9a-f]{40}$/)
    expect(field(result, '创建程序')).toBe('IHUI Test')
    expect(result.sections.map((section) => section.title)).toEqual(['Tracker 服务器', '文件清单'])
    expect(result.sections[1]?.rows.map((row) => row[1])).toEqual([
      'docs/说明.txt',
      'video/demo.mp4',
    ])
  })

  it('解析单文件种子;损坏数据明确报错', async () => {
    const single = encodeBencode({
      announce: 'http://tracker.local/announce',
      info: { 'piece length': 32768, pieces: new Uint8Array(20), name: 'single.bin', length: 12 },
    })
    const result = await inspectAdvancedFormat('torrent', single)
    expect(field(result, '名称')).toBe('single.bin')
    expect(field(result, '文件数')).toBe('1')
    expect(field(result, '总大小')).toContain('12')
    expect(result.sections[1]?.rows[0]?.[1]).toBe('single.bin')
    await expect(
      inspectAdvancedFormat('torrent', new TextEncoder().encode('d4:info')),
    ).rejects.toThrow()
    await expect(
      inspectAdvancedFormat('torrent', new TextEncoder().encode('i123e')),
    ).rejects.toThrow(/顶层必须是字典/)
  })
})
