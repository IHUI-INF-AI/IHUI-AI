// @vitest-environment node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { RAW_IMAGE_EXTS, previewKindOf } from '@/lib/file-preview-kind'
import { findEmbeddedJpegCandidates, isRawExt, rawBlobToJpegBlob } from '@/lib/raw-preview'
import { isSvgzExt, svgzBlobToSvgBlob } from '@/lib/svgz-preview'
import { curBlobToIcoBlob, isCurExt } from '@/lib/cur-preview'

async function gzip(bytes: Uint8Array): Promise<Uint8Array> {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const stream = new Response(copy.buffer).body!.pipeThrough(new CompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

function jpegStub(width: number, height: number, length: number): Uint8Array {
  const bodyLength = Math.max(0, length - 37)
  const bytes = new Uint8Array(37 + bodyLength)
  const view = new DataView(bytes.buffer)
  bytes.set([0xff, 0xd8], 0)
  bytes.set([0xff, 0xc0], 2)
  view.setUint16(4, 17, false)
  bytes[6] = 8
  view.setUint16(7, height, false)
  view.setUint16(9, width, false)
  bytes[11] = 3
  bytes.set([1, 0x11, 0, 2, 0x11, 0, 3, 0x11, 0], 12)
  bytes.set([0xff, 0xda], 21)
  view.setUint16(23, 12, false)
  bytes.fill(0x11, 25, 35)
  bytes.fill(0x22, 35, 35 + bodyLength)
  bytes.set([0xff, 0xd9], 35 + bodyLength)
  return bytes
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

function curWithPng(): Uint8Array {
  const png = new Uint8Array(32)
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0)
  const bytes = new Uint8Array(22 + png.length)
  const view = new DataView(bytes.buffer)
  view.setUint16(0, 0, true)
  view.setUint16(2, 2, true)
  view.setUint16(4, 1, true)
  bytes[6] = 16
  bytes[7] = 16
  view.setUint16(10, 5, true)
  view.setUint16(12, 7, true)
  view.setUint32(14, png.length, true)
  view.setUint32(18, 22, true)
  bytes.set(png, 22)
  return bytes
}

function curWithDib(): Uint8Array {
  const dib = new Uint8Array(40 + 16)
  const dibView = new DataView(dib.buffer)
  dibView.setUint32(0, 40, true)
  dibView.setUint16(14, 24, true)
  const bytes = new Uint8Array(22 + dib.length)
  const view = new DataView(bytes.buffer)
  view.setUint16(2, 2, true)
  view.setUint16(4, 1, true)
  bytes[6] = 16
  bytes[7] = 16
  view.setUint32(14, dib.length, true)
  view.setUint32(18, 22, true)
  bytes.set(dib, 22)
  return bytes
}

describe('第五批格式判型', () => {
  it('新图片/RAW/图标/AI/PSB/M4B 全部命中正确渲染档', () => {
    for (const ext of ['jfif', 'pjpeg', 'pjp', 'apng', 'svgz', 'cur', 'psb']) {
      expect(previewKindOf(ext), ext).toBe('image')
    }
    for (const ext of [
      'arw',
      'cr2',
      'cr3',
      'dng',
      'nef',
      'nrw',
      'orf',
      'pef',
      'raf',
      'raw',
      'rw2',
      'srw',
    ]) {
      expect(RAW_IMAGE_EXTS.has(ext), ext).toBe(true)
      expect(isRawExt(ext), ext).toBe(true)
      expect(previewKindOf(ext), ext).toBe('image')
    }
    expect(previewKindOf('ai')).toBe('pdf')
    expect(previewKindOf('m4b')).toBe('audio')
    expect(isSvgzExt('.SVGZ')).toBe(true)
    expect(isCurExt('.CUR')).toBe(true)
    expect(isRawExt('.DNG')).toBe(true)
    expect(isRawExt('png')).toBe(false)
  })
})

describe('raw-preview', () => {
  it('扫描内嵌 JPEG 并按面积挑最大预览图', async () => {
    const small = jpegStub(1, 1, 600)
    const big = jpegStub(4, 3, 1000)
    const container = concatBytes([
      new Uint8Array([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00]),
      new Uint8Array(16),
      small,
      new Uint8Array(8),
      big,
    ])
    const candidates = findEmbeddedJpegCandidates(container)
    expect(candidates.map((c) => [c.width, c.height])).toEqual([
      [1, 1],
      [4, 3],
    ])
    const jpeg = await rawBlobToJpegBlob(new Blob([container as unknown as BlobPart]))
    expect(jpeg.type).toBe('image/jpeg')
    expect(jpeg.size).toBe(big.length)
    const out = new Uint8Array(await jpeg.arrayBuffer())
    expect(Array.from(out.subarray(0, 2))).toEqual([0xff, 0xd8])
    expect(Array.from(out.subarray(out.length - 2))).toEqual([0xff, 0xd9])
  })

  it('损坏 RAW / 不含内嵌预览的合法 RAW / 截断 JPEG 分别明确报错', async () => {
    await expect(
      rawBlobToJpegBlob(new Blob([new TextEncoder().encode('not a raw file')])),
    ).rejects.toMatchObject({
      failure: 'corrupt',
    })
    const validNoPreview = new Uint8Array(32)
    validNoPreview.set([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00])
    await expect(rawBlobToJpegBlob(new Blob([validNoPreview as unknown as BlobPart]))).rejects.toMatchObject({
      failure: 'unsupported',
    })
    const truncated = jpegStub(4, 3, 1000).slice(0, 300)
    await expect(rawBlobToJpegBlob(new Blob([truncated as unknown as BlobPart]))).rejects.toMatchObject({
      failure: 'corrupt',
    })
  })
})

describe('svgz-preview', () => {
  it('gzip 压缩 SVG 解压为 image/svg+xml Blob', async () => {
    const svg = new TextEncoder().encode(
      '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="red"/></svg>',
    )
    const compressed = await gzip(svg)
    const blob = await svgzBlobToSvgBlob(new Blob([compressed as unknown as BlobPart]))
    expect(blob.type).toBe('image/svg+xml')
    expect(await blob.text()).toContain('<svg')
  })

  it('非 gzip 或解压后不是 SVG 时报损坏', async () => {
    await expect(
      svgzBlobToSvgBlob(new Blob([new TextEncoder().encode('<svg></svg>')])),
    ).rejects.toMatchObject({
      failure: 'corrupt',
    })
    const notSvg = await gzip(new TextEncoder().encode('hello plain text'))
    await expect(svgzBlobToSvgBlob(new Blob([notSvg as unknown as BlobPart]))).rejects.toMatchObject({
      failure: 'corrupt',
    })
  })
})

describe('cur-preview', () => {
  it('PNG 与 DIB 两种 CUR 目录项都改写为可解码 ICO', async () => {
    for (const [cur, expectedBitCount] of [
      [curWithPng(), 32],
      [curWithDib(), 24],
    ] as const) {
      const blob = await curBlobToIcoBlob(new Blob([cur as unknown as BlobPart]))
      expect(blob.type).toBe('image/x-icon')
      const bytes = new Uint8Array(await blob.arrayBuffer())
      const view = new DataView(bytes.buffer)
      expect(view.getUint16(2, true)).toBe(1)
      expect(view.getUint16(10, true)).toBe(1)
      expect(view.getUint16(12, true)).toBe(expectedBitCount)
      expect(bytes.length).toBe(cur.length)
      expect(bytes[bytes.length - 1]).toBe(cur[cur.length - 1])
    }
  })

  it('非 CUR 容器、目录越界或图像数据截断时报损坏', async () => {
    const wrongType = curWithPng()
    new DataView(wrongType.buffer).setUint16(2, 1, true)
    await expect(curBlobToIcoBlob(new Blob([wrongType as unknown as BlobPart]))).rejects.toMatchObject({
      failure: 'corrupt',
    })
    const truncated = curWithPng().slice(0, 20)
    await expect(curBlobToIcoBlob(new Blob([truncated as unknown as BlobPart]))).rejects.toMatchObject({
      failure: 'corrupt',
    })
  })
})
