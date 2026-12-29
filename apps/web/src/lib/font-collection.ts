// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 字体集合预处理(2026-12-27 第十批):把浏览器 FontFace 不能直接吃的 TTC/OTC/EOT
 * 还原为独立 SFNT(TTF/OTF)字节。只做内存重排,不写盘、不安装字体。
 */

function u16be(b: Uint8Array, o: number): number {
  return ((b[o] ?? 0) << 8) | (b[o + 1] ?? 0)
}
function u32be(b: Uint8Array, o: number): number {
  return (
    (((b[o] ?? 0) << 24) | ((b[o + 1] ?? 0) << 16) | ((b[o + 2] ?? 0) << 8) | (b[o + 3] ?? 0)) >>> 0
  )
}
function u16le(b: Uint8Array, o: number): number {
  return (b[o] ?? 0) | ((b[o + 1] ?? 0) << 8)
}
function u32le(b: Uint8Array, o: number): number {
  return (
    ((b[o] ?? 0) | ((b[o + 1] ?? 0) << 8) | ((b[o + 2] ?? 0) << 16) | ((b[o + 3] ?? 0) << 24)) >>> 0
  )
}
function tableChecksum(bytes: Uint8Array): number {
  let sum = 0
  for (let i = 0; i < bytes.length; i += 4) {
    const word =
      (((bytes[i] ?? 0) << 24) |
        ((bytes[i + 1] ?? 0) << 16) |
        ((bytes[i + 2] ?? 0) << 8) |
        (bytes[i + 3] ?? 0)) >>>
      0
    sum = (sum + word) >>> 0
  }
  return sum
}

/** TTC/OTC 字体集合:抽出第一个子字体并重建为独立 SFNT(表偏移改为相对新文件头)。 */
export function extractFirstTtcFont(bytes: Uint8Array): Uint8Array {
  if (
    bytes.length < 16 ||
    bytes[0] !== 0x74 ||
    bytes[1] !== 0x74 ||
    bytes[2] !== 0x63 ||
    bytes[3] !== 0x66
  ) {
    throw new Error('不是有效的 TTC/OTC 字体集合(缺少 ttcf 文件头)')
  }
  const numFonts = u32be(bytes, 8)
  if (numFonts < 1 || 12 + numFonts * 4 > bytes.length) throw new Error('TTC/OTC 字体数量无效')
  const fontOffset = u32be(bytes, 12)
  if (fontOffset + 12 > bytes.length) throw new Error('TTC/OTC 首个子字体偏移越界')
  const numTables = u16be(bytes, fontOffset + 4)
  if (numTables < 1 || numTables > 512) throw new Error('TTC/OTC 子字体表数量无效')
  const recordsStart = fontOffset + 12
  if (recordsStart + numTables * 16 > bytes.length) throw new Error('TTC/OTC 表目录被截断')
  let total = 12 + numTables * 16
  for (let i = 0; i < numTables; i++) {
    const rec = recordsStart + i * 16
    const length = u32be(bytes, rec + 12)
    total += (length + 3) & ~3
  }
  const out = new Uint8Array(total)
  out.set(bytes.subarray(fontOffset, fontOffset + 12), 0)
  let dataCursor = 12 + numTables * 16
  const dv = new DataView(out.buffer)
  for (let i = 0; i < numTables; i++) {
    const rec = recordsStart + i * 16
    const tag = bytes.subarray(rec, rec + 4)
    const srcOffset = u32be(bytes, rec + 8)
    const length = u32be(bytes, rec + 12)
    if (srcOffset + length > bytes.length) throw new Error('TTC/OTC 字体表数据越界')
    const tableData = bytes.slice(srcOffset, srcOffset + length)
    out.set(tag, 12 + i * 16)
    dv.setUint32(12 + i * 16 + 8, dataCursor, false)
    dv.setUint32(12 + i * 16 + 12, length, false)
    // head.checkSumAdjustment 必须清零后再算 head 表校验和(整文件校验和规定)
    if (
      tag[0] === 0x68 &&
      tag[1] === 0x65 &&
      tag[2] === 0x61 &&
      tag[3] === 0x64 &&
      tableData.length >= 12
    ) {
      tableData[8] = 0
      tableData[9] = 0
      tableData[10] = 0
      tableData[11] = 0
    }
    dv.setUint32(12 + i * 16 + 4, tableChecksum(tableData), false)
    out.set(tableData, dataCursor)
    dataCursor += (length + 3) & ~3
  }
  // 计算整文件校验和,把差值写入 head.checkSumAdjustment;head 表目录校验和保持按清零态计算
  for (let i = 0; i < numTables; i++) {
    const rec = 12 + i * 16
    if (
      out[rec] === 0x68 &&
      out[rec + 1] === 0x65 &&
      out[rec + 2] === 0x61 &&
      out[rec + 3] === 0x64
    ) {
      const headOffset = u32be(out, rec + 8)
      if (headOffset + 12 <= out.length) {
        const whole = tableChecksum(out)
        dv.setUint32(headOffset + 8, (0xb1b0afba - whole) >>> 0, false)
      }
      break
    }
  }
  return out
}

/** EOT:解析 EOT 头可变名称段得到内嵌字体起点,拿出原始 TTF/OTF 字节。 */
export function extractEotFont(bytes: Uint8Array): Uint8Array {
  if (bytes.length < 86) throw new Error('EOT 文件过短')
  if (u32le(bytes, 0) !== bytes.length || u16le(bytes, 34) !== 0x504c) {
    throw new Error('不是有效的 EOT 文件(EOTSize/MagicNumber 不匹配)')
  }
  const version = u32le(bytes, 8)
  const fontDataSize = u32le(bytes, 4)
  let pos = 82
  const nameCount = version === 0x00020001 || version === 0x00020002 ? 4 : 1
  try {
    for (let i = 0; i < nameCount; i++) {
      const nameSize = u16le(bytes, pos)
      pos += 2 + nameSize + 2
    }
    // v2 在 FullName 之后还有 RootString
    if (version === 0x00020001 || version === 0x00020002) {
      const rootSize = u16le(bytes, pos)
      pos += 2 + rootSize
    }
  } catch {
    pos = 0
  }
  const isSfnt = (off: number): boolean =>
    off + 4 <= bytes.length &&
    ((bytes[off] === 0 && bytes[off + 1] === 1 && bytes[off + 2] === 0 && bytes[off + 3] === 0) ||
      (bytes[off] === 0x4f &&
        bytes[off + 1] === 0x54 &&
        bytes[off + 2] === 0x54 &&
        bytes[off + 3] === 0x4f) ||
      (bytes[off] === 0x74 &&
        bytes[off + 1] === 0x72 &&
        bytes[off + 2] === 0x75 &&
        bytes[off + 3] === 0x65))
  if (pos < 0 || pos + 4 > bytes.length || !isSfnt(pos)) {
    let found = -1
    for (let off = 84; off + 4 <= Math.min(bytes.length, 16384); off++) {
      if (isSfnt(off)) {
        found = off
        break
      }
    }
    if (found < 0) throw new Error('EOT 中未找到内嵌的 TTF/OTF 字体数据')
    pos = found
  }
  const declaredEnd = Math.min(bytes.length, pos + fontDataSize)
  const end = declaredEnd > pos ? declaredEnd : bytes.length
  return bytes.slice(pos, end)
}

export function prepareFontBytes(ext: string, bytes: Uint8Array): Uint8Array {
  if (ext === 'ttc' || ext === 'otc') return extractFirstTtcFont(bytes)
  if (ext === 'eot') return extractEotFont(bytes)
  return bytes
}
