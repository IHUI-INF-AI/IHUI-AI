// @vitest-environment node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { looksLikeUtf8Text, openArchive } from '@/lib/archive-reader'

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function ascii(target: Uint8Array, offset: number, text: string): void {
  target.set(encoder.encode(text), offset)
}

function octal(target: Uint8Array, offset: number, length: number, value: number): void {
  ascii(target, offset, value.toString(8).padStart(length - 1, '0') + '\0')
}

function tarHeader(name: string, content: Uint8Array): Uint8Array {
  const header = new Uint8Array(512)
  ascii(header, 0, name)
  octal(header, 100, 8, 0o644)
  octal(header, 108, 8, 0)
  octal(header, 116, 8, 0)
  octal(header, 124, 12, content.length)
  octal(header, 136, 12, 0)
  header.fill(0x20, 148, 156)
  ascii(header, 156, '0')
  ascii(header, 257, 'ustar\0')
  ascii(header, 263, '00')
  let sum = 0
  for (const byte of header) sum += byte
  ascii(header, 148, sum.toString(8).padStart(6, '0') + '\0 ')
  return header
}

function buildTar(files: { name: string; content: string }[]): Uint8Array {
  const chunks: Uint8Array[] = []
  for (const file of files) {
    const data = encoder.encode(file.content)
    chunks.push(tarHeader(file.name, data), data, new Uint8Array((512 - (data.length % 512)) % 512))
  }
  chunks.push(new Uint8Array(1024))
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.length
  }
  return out
}

async function gzip(bytes: Uint8Array): Promise<Uint8Array> {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const stream = new Response(copy.buffer).body!.pipeThrough(new CompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

describe('archive-reader', () => {
  it('ZIP 列出目录并按路径读出字节', async () => {
    const zip = new JSZip()
    zip.file('dir/hello.txt', '你好 archive')
    zip.file('data.json', '{"a":1}')
    const bytes = await zip.generateAsync({ type: 'uint8array' })
    const listing = await openArchive('zip', bytes)
    const files = listing.entries
      .filter((e) => !e.dir)
      .map((e) => e.path)
      .sort()
    expect(files).toEqual(['data.json', 'dir/hello.txt'])
    expect(listing.totalBytes).toBeGreaterThan(0)
    expect(decoder.decode(await listing.read('dir/hello.txt'))).toBe('你好 archive')
    expect(decoder.decode(await listing.read('data.json'))).toBe('{"a":1}')
    await expect(listing.read('missing.txt')).rejects.toThrow()
  })

  it('TAR 解析 ustar 头并读出正文', async () => {
    const listing = await openArchive('tar', buildTar([{ name: 'a.txt', content: 'hello tar' }]))
    expect(listing.entries).toHaveLength(1)
    expect(listing.entries[0]).toMatchObject({ path: 'a.txt', dir: false, size: 9 })
    expect(decoder.decode(await listing.read('a.txt'))).toBe('hello tar')
  })

  it('TAR.GZ 先解 gzip 再按 TAR 浏览', async () => {
    const gz = await gzip(buildTar([{ name: 'logs/app.log', content: 'line1\nline2' }]))
    const listing = await openArchive('tgz', gz)
    expect(listing.entries.map((e) => e.path)).toEqual(['logs/app.log'])
    expect(decoder.decode(await listing.read('logs/app.log'))).toBe('line1\nline2')
  })

  it('GZ 单文件还原内部文件名并解压正文', async () => {
    const gz = await gzip(encoder.encode('plain gzip body'))
    const listing = await openArchive('gz', gz, 'notes.txt.gz')
    expect(listing.entries).toHaveLength(1)
    expect(listing.entries[0]).toMatchObject({ path: 'notes.txt', dir: false, size: 15 })
    expect(decoder.decode(await listing.read('notes.txt'))).toBe('plain gzip body')
  })

  it('无后缀条目的文本兜底嗅探只放行 UTF-8 文本', () => {
    expect(looksLikeUtf8Text(encoder.encode('纯文本 .text 预览样例'))).toBe(true)
    expect(looksLikeUtf8Text(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]))).toBe(false)
    expect(looksLikeUtf8Text(new Uint8Array([0xff, 0xfe, 0xfd]))).toBe(false)
    expect(looksLikeUtf8Text(new Uint8Array())).toBe(true)
  })
})
