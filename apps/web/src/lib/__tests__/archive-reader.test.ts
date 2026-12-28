// @vitest-environment node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import JSZip from 'jszip'
import { deflateRawSync } from 'node:zlib'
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

  it('OFD(ZIP 壳)可按归档列出目录并读取内部条目', async () => {
    const zip = new JSZip()
    zip.file('OFD.xml', '<ofd:OFD/>')
    zip.file('Doc_0/Pages/Page_0/Content.xml', '<ofd:Page/>')
    const bytes = await zip.generateAsync({ type: 'uint8array' })
    const listing = await openArchive('zip', bytes, 'invoice.ofd')
    expect(
      listing.entries
        .filter((e) => !e.dir)
        .map((e) => e.path)
        .sort(),
    ).toEqual(['Doc_0/Pages/Page_0/Content.xml', 'OFD.xml'])
    expect(decoder.decode(await listing.read('OFD.xml'))).toContain('ofd:OFD')
  })

  it('TAR 解析 ustar 头并读出正文', async () => {
    const listing = await openArchive('tar', buildTar([{ name: 'a.txt', content: 'hello tar' }]))
    expect(listing.entries).toHaveLength(1)
    expect(listing.entries[0]).toMatchObject({
      path: 'a.txt',
      dir: false,
      size: 9,
    })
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
    expect(listing.entries[0]).toMatchObject({
      path: 'notes.txt',
      dir: false,
      size: 15,
    })
    expect(decoder.decode(await listing.read('notes.txt'))).toBe('plain gzip body')
  })

  it('无后缀条目的文本兜底嗅探只放行 UTF-8 文本', () => {
    expect(looksLikeUtf8Text(encoder.encode('纯文本 .text 预览样例'))).toBe(true)
    expect(looksLikeUtf8Text(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01]))).toBe(false)
    expect(looksLikeUtf8Text(new Uint8Array([0xff, 0xfe, 0xfd]))).toBe(false)
    expect(looksLikeUtf8Text(new Uint8Array())).toBe(true)
  })

  it('RAR4 列出条目并直读未压缩条目;压缩/加密条目给出明确提示', async () => {
    const stored = buildRar4([{ name: 'readme.txt', text: 'hello rar4' }])
    const listing = await openArchive('rar', stored)
    expect(listing.entries).toEqual([{ path: 'readme.txt', size: 10, dir: false }])
    expect(listing.totalBytes).toBe(10)
    expect(decoder.decode(await listing.read('readme.txt'))).toBe('hello rar4')

    const compressed = buildRar4([
      {
        name: 'text.txt',
        text: 'hello rar4',
        method: 0x31,
        packText: 'packed',
      },
    ])
    const compressedListing = await openArchive('rar', compressed)
    expect(compressedListing.entries[0]).toMatchObject({
      path: 'text.txt',
      size: 10,
      dir: false,
    })
    await expect(compressedListing.read('text.txt')).rejects.toThrow(/压缩/)

    const encrypted = buildRar4([{ name: 'secret.txt', text: 'secret', encrypted: true }])
    const encryptedListing = await openArchive('rar', encrypted)
    await expect(encryptedListing.read('secret.txt')).rejects.toThrow(/加密/)
    await expect(listing.read('missing.txt')).rejects.toThrow()
  })

  it('RAR5 列出条目并直读未压缩条目;压缩条目与坏文件有明确失败', async () => {
    const stored = buildRar5([
      { name: 'doc/hello.txt', text: 'hello rar5' },
      { name: 'empty', text: '', dir: true },
    ])
    const listing = await openArchive('rar', stored)
    expect(listing.entries).toEqual([
      { path: 'doc/hello.txt', size: 10, dir: false },
      { path: 'empty', size: 0, dir: true },
    ])
    expect(decoder.decode(await listing.read('doc/hello.txt'))).toBe('hello rar5')

    const compressed = buildRar5([
      { name: 'text.txt', text: 'hello rar5', packText: 'packed', method: 1 },
    ])
    const compressedListing = await openArchive('rar', compressed)
    await expect(compressedListing.read('text.txt')).rejects.toThrow(/压缩/)
    await expect(openArchive('rar', encoder.encode('not rar'))).rejects.toThrow(/RAR/)
  })
})

function buildRar4(
  files: {
    name: string
    text: string
    method?: number
    packText?: string
    encrypted?: boolean
  }[],
): Uint8Array {
  const chunks: Uint8Array[] = [new Uint8Array([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x00])]
  const main = new Uint8Array(13)
  main[2] = 0x73
  main[5] = 13
  chunks.push(main)
  for (const file of files) {
    const nameBytes = encoder.encode(file.name)
    const payload = encoder.encode(file.packText ?? file.text)
    const header = new Uint8Array(32 + nameBytes.length)
    const view = new DataView(header.buffer)
    header[2] = 0x74
    view.setUint16(3, 0x8000 | (file.encrypted ? 0x0004 : 0), true)
    view.setUint16(5, header.length, true)
    view.setUint32(7, payload.length, true)
    view.setUint32(11, encoder.encode(file.text).length, true)
    header[15] = 3
    header[24] = 20
    header[25] = file.method ?? 0x30
    view.setUint16(26, nameBytes.length, true)
    view.setUint32(28, 0x20, true)
    header.set(nameBytes, 32)
    chunks.push(header, payload)
  }
  const end = new Uint8Array(7)
  end[2] = 0x7b
  end[5] = 7
  chunks.push(end)
  return concatChunks(chunks)
}

function buildRar5(
  files: {
    name: string
    text: string
    packText?: string
    method?: number
    dir?: boolean
  }[],
): Uint8Array {
  const chunks: Uint8Array[] = [new Uint8Array([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00])]
  const block = (
    type: number,
    flags: number,
    fields: Uint8Array,
    data: Uint8Array = new Uint8Array(),
  ): Uint8Array => {
    const prefix = [...vint(flags), ...(flags & 2 ? vint(data.length) : [])]
    const body = [...vint(type), ...prefix, ...fields]
    const serialized = [...vint(body.length), ...body]
    return concatChunks([
      new Uint8Array(4),
      new Uint8Array(serialized),
      ...(flags & 2 ? [data] : []),
    ])
  }
  chunks.push(block(1, 0, new Uint8Array([0])))
  for (const file of files) {
    const nameBytes = encoder.encode(file.name)
    const payload = encoder.encode(file.packText ?? file.text)
    const unpacked = encoder.encode(file.text).length
    const fileFlags = file.dir ? 0x0001 : 0x0004
    const fields: number[] = [
      ...vint(fileFlags),
      ...vint(unpacked),
      ...vint(0x20),
      ...(fileFlags & 4 ? [0, 0, 0, 0] : []),
      ...vint((file.method ?? 0) << 7),
      ...vint(0),
      ...vint(nameBytes.length),
      ...nameBytes,
    ]
    chunks.push(
      block(2, file.dir ? 0 : 2, new Uint8Array(fields), file.dir ? new Uint8Array() : payload),
    )
  }
  chunks.push(block(5, 0, new Uint8Array([0])))
  return concatChunks(chunks)
}

function vint(value: number): number[] {
  const out: number[] = []
  let current = value
  while (true) {
    const byte = current & 0x7f
    current = Math.floor(current / 128)
    if (current > 0) out.push(byte | 0x80)
    else {
      out.push(byte)
      return out
    }
  }
}

function concatChunks(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.length
  }
  return out
}

function put16le(target: Uint8Array, offset: number, value: number): void {
  target[offset] = value & 0xff
  target[offset + 1] = (value >>> 8) & 0xff
}

function put32le(target: Uint8Array, offset: number, value: number): void {
  target[offset] = value & 0xff
  target[offset + 1] = (value >>> 8) & 0xff
  target[offset + 2] = (value >>> 16) & 0xff
  target[offset + 3] = (value >>> 24) & 0xff
}

function isoDirRecord(
  name: readonly number[],
  extent: number,
  size: number,
  flags: number,
): Uint8Array {
  const length = 33 + name.length + (name.length % 2 === 0 ? 1 : 0)
  const record = new Uint8Array(length)
  record[0] = length
  put32le(record, 2, extent)
  put32le(record, 10, size)
  record[25] = flags
  record[32] = name.length
  record.set(name, 33)
  return record
}

function buildIso(): Uint8Array {
  const sector = 2048
  const image = new Uint8Array(sector * 24)
  const pvd = 16 * sector
  image[pvd] = 1
  ascii(image, pvd + 1, 'CD001')
  put32le(image, pvd + 128, sector)
  const rootRecord = isoDirRecord([0], 20, sector, 2)
  image.set(rootRecord, pvd + 156)
  const term = 17 * sector
  image[term] = 255
  ascii(image, term + 1, 'CD001')
  const rootEntries = [
    isoDirRecord([0], 20, sector, 2),
    isoDirRecord([1], 20, sector, 2),
    isoDirRecord([...encoder.encode('README.TXT;1')], 21, 11, 0),
    isoDirRecord([...encoder.encode('DOCS')], 22, sector, 2),
  ]
  let pos = 20 * sector
  for (const entry of rootEntries) {
    image.set(entry, pos)
    pos += entry.length
  }
  image.set(encoder.encode('hello iso!!'), 21 * sector)
  const docsEntries = [
    isoDirRecord([0], 22, sector, 2),
    isoDirRecord([1], 20, sector, 2),
    isoDirRecord([...encoder.encode('HELLO.TXT;1')], 23, 10, 0),
  ]
  pos = 22 * sector
  for (const entry of docsEntries) {
    image.set(entry, pos)
    pos += entry.length
  }
  image.set(encoder.encode('doc text!!'), 23 * sector)
  return image
}

function buildCab(compression: 0 | 1, text: string): Uint8Array {
  const name = encoder.encode('hello.txt')
  const payload = encoder.encode(text)
  const compressed =
    compression === 1
      ? new Uint8Array([0x43, 0x4b, ...deflateRawSync(Buffer.from(payload))])
      : payload
  const folderTableSize = 8
  const fileEntrySize = 16 + name.length + 1
  const dataStart = 36 + folderTableSize + fileEntrySize
  const total = dataStart + 8 + compressed.length
  const out = new Uint8Array(total)
  ascii(out, 0, 'MSCF')
  put32le(out, 16, 44)
  put16le(out, 26, 1)
  put16le(out, 28, 1)
  put32le(out, 36, dataStart)
  put16le(out, 40, 1)
  put16le(out, 42, compression)
  put32le(out, 44, payload.length)
  put32le(out, 48, 0)
  put16le(out, 52, 0)
  out.set(name, 60)
  put16le(out, dataStart + 4, compressed.length)
  put16le(out, dataStart + 6, payload.length)
  out.set(compressed, dataStart + 8)
  return out
}

function cpioRecord(name: string, content: Uint8Array, mode: string): Uint8Array {
  const nameBytes = encoder.encode(name + '\0')
  const header = encoder.encode(
    '070701' +
      '00000001' +
      mode +
      '00000000' +
      '00000000' +
      '00000001' +
      '00000000' +
      content.length.toString(16).padStart(8, '0') +
      '00000000' +
      '00000000' +
      '00000000' +
      '00000000' +
      nameBytes.length.toString(16).padStart(8, '0') +
      '00000000',
  )
  const namePad = (4 - ((110 + nameBytes.length) % 4)) % 4
  const dataPad = (4 - (content.length % 4)) % 4
  return concatChunks([
    header,
    nameBytes,
    new Uint8Array(namePad),
    content,
    new Uint8Array(dataPad),
  ])
}

function buildCpio(): Uint8Array {
  return concatChunks([
    cpioRecord('docs', new Uint8Array(), '000041ed'),
    cpioRecord('docs/hello.txt', encoder.encode('hello cpio'), '000081a4'),
    cpioRecord('TRAILER!!!', new Uint8Array(), '00000000'),
  ])
}

function buildAr(): Uint8Array {
  const content = encoder.encode('hello ar!!')
  const header = encoder.encode(
    'hello.txt/'.padEnd(16, ' ') +
      '0'.padEnd(12, ' ') +
      '0'.padEnd(6, ' ') +
      '0'.padEnd(6, ' ') +
      '100644'.padEnd(8, ' ') +
      content.length.toString().padEnd(10, ' ') +
      '`\n',
  )
  return concatChunks([encoder.encode('!<arch>\n'), header, content])
}

describe('archive reader 第九轮(ISO9660/CAB/CPIO/AR)', () => {
  it('ISO9660 目录树与文件读取', async () => {
    const listing = await openArchive('iso', buildIso())
    expect(listing.entries.map((e) => e.path)).toEqual(['README.TXT', 'DOCS', 'DOCS/HELLO.TXT'])
    expect(decoder.decode(await listing.read('README.TXT'))).toBe('hello iso!!')
    expect(decoder.decode(await listing.read('DOCS/HELLO.TXT'))).toBe('doc text!!')
  })

  it('CAB 未压缩与 MSZIP 单块条目读取', async () => {
    const stored = await openArchive('cab', buildCab(0, 'hello cab'))
    expect(stored.entries).toEqual([{ path: 'hello.txt', size: 9, dir: false }])
    expect(decoder.decode(await stored.read('hello.txt'))).toBe('hello cab')
    const mszip = await openArchive('cab', buildCab(1, 'hello mszip cabinet preview payload'))
    expect(decoder.decode(await mszip.read('hello.txt'))).toBe(
      'hello mszip cabinet preview payload',
    )
  })

  it('newc CPIO 目录与条目读取', async () => {
    const listing = await openArchive('cpio', buildCpio())
    expect(listing.entries.map((e) => e.path)).toEqual(['docs', 'docs/hello.txt'])
    expect(decoder.decode(await listing.read('docs/hello.txt'))).toBe('hello cpio')
  })

  it('ar/deb 成员列表与内容读取', async () => {
    const listing = await openArchive('ar', buildAr())
    expect(listing.entries).toEqual([{ path: 'hello.txt', size: 10, dir: false }])
    expect(decoder.decode(await listing.read('hello.txt'))).toBe('hello ar!!')
    await expect(openArchive('ar', encoder.encode('not ar'))).rejects.toThrow(/ar/)
  })
})
