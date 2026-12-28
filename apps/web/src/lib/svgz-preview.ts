// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * SVGZ（gzip 压缩 SVG）预览：复用 archive-reader 的 gunzipBytes 解压后，
 * 校验内容确实含 <svg 根节点，再以 image/svg+xml Blob 交给统一图片视口（<img> 内不执行脚本）。
 */

import { gunzipBytes } from './archive-reader'
import { RasterPreviewError } from './raster-preview'

const MAX_SVGZ_DECOMPRESSED_BYTES = 32 * 1024 * 1024

export function isSvgzExt(ext: string | undefined): boolean {
  return (ext?.replace(/^\./, '').toLowerCase() ?? '') === 'svgz'
}

export async function svgzBlobToSvgBlob(blob: Blob): Promise<Blob> {
  if (blob.size < 2) throw new RasterPreviewError('corrupt')
  let bytes: Uint8Array
  try {
    bytes = new Uint8Array(await blob.arrayBuffer())
  } catch {
    throw new RasterPreviewError('failed')
  }
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) throw new RasterPreviewError('corrupt')
  let inflated: Uint8Array
  try {
    inflated = await gunzipBytes(bytes)
  } catch {
    throw new RasterPreviewError('corrupt')
  }
  if (inflated.byteLength > MAX_SVGZ_DECOMPRESSED_BYTES) throw new RasterPreviewError('tooLarge')
  let text: string
  try {
    text = new TextDecoder('utf-8').decode(inflated)
  } catch {
    throw new RasterPreviewError('corrupt')
  }
  const head = text
    .replace(/^\uFEFF/, '')
    .trimStart()
    .slice(0, 8192)
  if (!/<svg[\s>]/i.test(head)) throw new RasterPreviewError('corrupt')
  const copy = new Uint8Array(inflated.byteLength)
  copy.set(inflated)
  return new Blob([copy.buffer], { type: 'image/svg+xml' })
}
