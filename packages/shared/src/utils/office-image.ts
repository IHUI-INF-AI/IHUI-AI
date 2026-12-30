// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 统一办公系统图片数据工具：PPTX / DOCX 共用同一套图片校验、尺寸解析与上传读取。 */

export const OFFICE_IMAGE_REL_TYPE =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image'

export interface ParsedOfficeImage {
  readonly ext: 'png' | 'jpeg' | 'gif' | 'webp' | 'bmp' | 'tiff' | 'svg'
  readonly mime: string
  readonly bytes: Uint8Array
  readonly width: number
  readonly height: number
}

export function imageFileMime(file: File): string | null {
  const declared = file.type.toLowerCase()
  if (declared === 'image/png' || declared === 'image/jpeg' || declared === 'image/gif') {
    return declared
  }
  if (declared === 'image/jpg') return 'image/jpeg'
  const ext = file.name.toLowerCase().split('.').pop() ?? ''
  if (ext === 'png') return 'image/png'
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg'
  if (ext === 'gif') return 'image/gif'
  return null
}

export async function readImageFileAsDataUrl(file: File): Promise<string | null> {
  const mime = imageFileMime(file)
  if (!mime) return null
  try {
    const buffer =
      typeof file.arrayBuffer === 'function'
        ? await file.arrayBuffer()
        : await new Promise<ArrayBuffer>((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => resolve(reader.result as ArrayBuffer)
            reader.onerror = () => reject(new Error('read-failed'))
            reader.readAsArrayBuffer(file)
          })
    const bytes = new Uint8Array(buffer)
    let binary = ''
    const chunk = 0x8000
    for (let offset = 0; offset < bytes.length; offset += chunk) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk))
    }
    return `data:${mime};base64,${btoa(binary)}`
  } catch {
    return null
  }
}

export function decodeBase64Bytes(base64: string): Uint8Array | null {
  try {
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index)
    }
    return bytes
  } catch {
    return null
  }
}

export function imageDimensionsOf(
  bytes: Uint8Array,
  mime: string,
): { width: number; height: number } | null {
  if (mime === 'image/png') {
    if (bytes.length < 24 || bytes[0] !== 0x89 || bytes[1] !== 0x50 || bytes[2] !== 0x4e) {
      return null
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const width = view.getUint32(16, false)
    const height = view.getUint32(20, false)
    return width > 0 && height > 0 ? { width, height } : null
  }
  if (mime === 'image/webp') {
    if (bytes.length < 30 || String.fromCharCode(...bytes.subarray(0, 4)) !== 'RIFF') return null
    if (String.fromCharCode(...bytes.subarray(8, 12)) !== 'WEBP') return null
    const chunk = String.fromCharCode(...bytes.subarray(12, 16))
    if (chunk === 'VP8X') {
      const width = 1 + bytes[24]! + (bytes[25]! << 8) + (bytes[26]! << 16)
      const height = 1 + bytes[27]! + (bytes[28]! << 8) + (bytes[29]! << 16)
      return width > 0 && height > 0 ? { width, height } : null
    }
    if (chunk === 'VP8 ' && bytes.length >= 30) {
      const width = (bytes[26]! | (bytes[27]! << 8)) & 0x3fff
      const height = (bytes[28]! | (bytes[29]! << 8)) & 0x3fff
      return width > 0 && height > 0 ? { width, height } : null
    }
    if (chunk === 'VP8L' && bytes.length >= 25) {
      const b0 = bytes[21]!
      const b1 = bytes[22]!
      const b2 = bytes[23]!
      const b3 = bytes[24]!
      const width = 1 + (((b1 & 0x3f) << 8) | b0)
      const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6))
      return width > 0 && height > 0 ? { width, height } : null
    }
    return null
  }
  if (mime === 'image/bmp') {
    if (bytes.length < 26 || bytes[0] !== 0x42 || bytes[1] !== 0x4d) return null
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const width = Math.abs(view.getInt32(18, true))
    const height = Math.abs(view.getInt32(22, true))
    return width > 0 && height > 0 ? { width, height } : null
  }
  if (mime === 'image/tiff') {
    if (bytes.length < 8) return null
    const little = bytes[0] === 0x49 && bytes[1] === 0x49
    const big = bytes[0] === 0x4d && bytes[1] === 0x4d
    if (!little && !big) return null
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const ifd = view.getUint32(4, little)
    if (ifd + 2 > bytes.length) return null
    const count = view.getUint16(ifd, little)
    let width = 0
    let height = 0
    for (let i = 0; i < count; i += 1) {
      const at = ifd + 2 + i * 12
      if (at + 12 > bytes.length) break
      const tag = view.getUint16(at, little)
      const type = view.getUint16(at + 2, little)
      const value = type === 3 ? view.getUint16(at + 8, little) : view.getUint32(at + 8, little)
      if (tag === 256) width = value
      if (tag === 257) height = value
    }
    return width > 0 && height > 0 ? { width, height } : null
  }
  if (mime === 'image/svg+xml') {
    let text = ''
    try {
      text = new TextDecoder().decode(bytes)
    } catch {
      return null
    }
    if (!/<svg\b/i.test(text)) return null
    const open = /<svg\b[^>]*>/i.exec(text)?.[0] ?? ''
    const read = (name: string): number => {
      const raw = new RegExp(`\\b${name}="\\s*([0-9.]+)(?:px)?\\s*"`, 'i').exec(open)?.[1]
      return raw ? Number(raw) : 0
    }
    let width = read('width')
    let height = read('height')
    if ((!width || !height) && /\bviewBox="/i.test(open)) {
      const box = /\bviewBox="\s*[0-9.-]+[\s,]+[0-9.-]+[\s,]+([0-9.]+)[\s,]+([0-9.]+)\s*"/i.exec(open)
      width = width || Number(box?.[1] ?? 0)
      height = height || Number(box?.[2] ?? 0)
    }
    return width > 0 && height > 0 ? { width, height } : null
  }
  if (mime === 'image/gif') {
    if (bytes.length < 10 || bytes[0] !== 0x47 || bytes[1] !== 0x49 || bytes[2] !== 0x46) {
      return null
    }
    const width = bytes[6]! | (bytes[7]! << 8)
    const height = bytes[8]! | (bytes[9]! << 8)
    return width > 0 && height > 0 ? { width, height } : null
  }
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null
  let offset = 2
  while (offset + 3 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1
      continue
    }
    const marker = bytes[offset + 1]!
    offset += 2
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue
    if (marker === 0xd9 || marker === 0xda || offset + 1 >= bytes.length) break
    const segmentLength = (bytes[offset]! << 8) | bytes[offset + 1]!
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf)
    if (isSof && offset + 7 <= bytes.length) {
      const height = (bytes[offset + 3]! << 8) | bytes[offset + 4]!
      const width = (bytes[offset + 5]! << 8) | bytes[offset + 6]!
      return width > 0 && height > 0 ? { width, height } : null
    }
    if (segmentLength < 2) break
    offset += segmentLength
  }
  return null
}

export function parseOfficeImageDataUrl(dataUrl: string): ParsedOfficeImage | null {
  const match = /^data:(image\/[a-z0-9.+-]+);base64,([\s\S]+)$/i.exec(dataUrl.trim())
  if (!match) return null
  const rawMime = (match[1] ?? '').toLowerCase()
  const mime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime
  const ext =
    mime === 'image/png'
      ? 'png'
      : mime === 'image/jpeg'
        ? 'jpeg'
        : mime === 'image/gif'
          ? 'gif'
          : mime === 'image/webp'
            ? 'webp'
            : mime === 'image/bmp'
              ? 'bmp'
              : mime === 'image/tiff'
                ? 'tiff'
                : mime === 'image/svg+xml'
                  ? 'svg'
                  : null
  if (!ext) return null
  const bytes = decodeBase64Bytes(match[2] ?? '')
  if (!bytes || bytes.length === 0) return null
  const dimensions = imageDimensionsOf(bytes, mime)
  if (!dimensions) return null
  return { ext, mime, bytes, width: dimensions.width, height: dimensions.height }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
