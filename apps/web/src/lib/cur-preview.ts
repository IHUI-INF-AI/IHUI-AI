// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * Windows 光标 CUR 预览：CUR 与 ICO 共用容器布局，只是头类型为 2 且目录项里存的是热点坐标。
 * 这里按 ICO 规范改写头类型与目录项（平面数=1、位深取 DIB/PNG 实际值），交给浏览器原生 ICO 解码。
 */

import { RasterPreviewError } from './raster-preview'

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const

export function isCurExt(ext: string | undefined): boolean {
  return (ext?.replace(/^\./, '').toLowerCase() ?? '') === 'cur'
}

export async function curBlobToIcoBlob(blob: Blob): Promise<Blob> {
  let buffer: ArrayBuffer
  try {
    buffer = await blob.arrayBuffer()
  } catch {
    throw new RasterPreviewError('failed')
  }
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer)
  if (bytes.length < 6) throw new RasterPreviewError('corrupt')
  if (view.getUint16(0, true) !== 0 || view.getUint16(2, true) !== 2) {
    throw new RasterPreviewError('corrupt')
  }
  const count = view.getUint16(4, true)
  if (count === 0 || 6 + count * 16 > bytes.length) throw new RasterPreviewError('corrupt')
  const out = new Uint8Array(bytes.length)
  out.set(bytes)
  const outView = new DataView(out.buffer)
  outView.setUint16(2, 1, true)
  for (let i = 0; i < count; i += 1) {
    const base = 6 + i * 16
    const bytesInRes = view.getUint32(base + 8, true)
    const imageOffset = view.getUint32(base + 12, true)
    if (bytesInRes === 0 || imageOffset + bytesInRes > bytes.length) {
      throw new RasterPreviewError('corrupt')
    }
    out[base + 3] = 0
    outView.setUint16(base + 4, 1, true)
    let bitCount = 32
    const isPng = PNG_SIGNATURE.every((sig, index) => bytes[imageOffset + index] === sig)
    if (!isPng && imageOffset + 16 <= bytes.length && view.getUint32(imageOffset, true) >= 40) {
      const dibBitCount = view.getUint16(imageOffset + 14, true)
      if (dibBitCount > 0) bitCount = dibBitCount
    }
    outView.setUint16(base + 6, bitCount, true)
  }
  return new Blob([out.buffer], { type: 'image/x-icon' })
}
