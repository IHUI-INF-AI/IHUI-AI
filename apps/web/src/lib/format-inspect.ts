// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 高级格式只读解析(2026-12-27 第十批，2026-12-28 第五档补 EXR 像素解码)。
 * 覆盖 EXR/JP2/J2K/JXL 图像元数据、CHM/DjVu/WPD/HWP 文档、DMG 磁盘镜像、
 * WMA/APE/AMR/MKA 音频容器元数据与 MIDI 标准文件(含音符/钢琴卷帘数据)。
 * 只做结构解析与信息展示,不执行解码器代码、不写盘。
 */

import JSZip from 'jszip'
import { decodeDjvuPreview } from './djvu-preview'
import { decodeExrRgba, parseExrHeader } from './exr-decoder'
import { decompressDeflateBytes } from './stream-decompress'

export interface InspectField {
  readonly label: string
  readonly value: string
}

export interface InspectImage {
  readonly width: number
  readonly height: number
  readonly pixels: Uint8ClampedArray
  readonly note: string
}

export interface InspectSection {
  readonly title: string
  readonly columns: string[]
  readonly rows: string[][]
}

export interface MidiNote {
  readonly track: number
  readonly channel: number
  readonly pitch: number
  readonly start: number
  readonly duration: number
  readonly velocity: number
}

export interface MidiInspectData {
  readonly ppq: number
  readonly durationTicks: number
  readonly bpm: number | null
  readonly timeSignature: string | null
  readonly trackNames: string[]
  readonly notes: MidiNote[]
  readonly totalNotes: number
}

export interface InspectDocumentContent {
  readonly paragraphs: string[]
  readonly tables: string[][][]
}

export interface InspectResult {
  readonly kind: string
  readonly title: string
  readonly subtitle: string
  readonly fields: InspectField[]
  readonly sections: InspectSection[]
  readonly midi?: MidiInspectData
  readonly image?: InspectImage
  readonly document?: InspectDocumentContent
  readonly nativeAudioExt?: string
  /** WPD 等加密文档：前端展示密码输入并重新调用解析器。 */
  readonly needsPassword?: boolean
  readonly wrongPassword?: boolean
}

const utf8 = new TextDecoder('utf-8')

function u16le(b: Uint8Array, o: number): number {
  return (b[o] ?? 0) | ((b[o + 1] ?? 0) << 8)
}
function u32leReal(b: Uint8Array, o: number): number {
  return (
    ((b[o] ?? 0) | ((b[o + 1] ?? 0) << 8) | ((b[o + 2] ?? 0) << 16) | ((b[o + 3] ?? 0) << 24)) >>> 0
  )
}
function u16be(b: Uint8Array, o: number): number {
  return ((b[o] ?? 0) << 8) | (b[o + 1] ?? 0)
}
function u32be(b: Uint8Array, o: number): number {
  return (
    (((b[o] ?? 0) << 24) | ((b[o + 1] ?? 0) << 16) | ((b[o + 2] ?? 0) << 8) | (b[o + 3] ?? 0)) >>> 0
  )
}
function u64le(b: Uint8Array, o: number): number {
  return Number(new DataView(b.buffer, b.byteOffset + o, 8).getBigUint64(0, true))
}
function f64be(b: Uint8Array, o: number): number {
  return new DataView(b.buffer, b.byteOffset + o, 8).getFloat64(0, false)
}
function ascii(b: Uint8Array, o: number, n: number): string {
  let s = ''
  for (let i = 0; i < n && o + i < b.length; i++) s += String.fromCharCode(b[o + i] ?? 0)
  return s
}
function hasBytes(b: Uint8Array, start: number, sig: readonly number[]): boolean {
  if (start + sig.length > b.length) return false
  for (let i = 0; i < sig.length; i++) if (b[start + i] !== sig[i]) return false
  return true
}
function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 / 1024).toFixed(2)} MB`
}
function fmtDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '未知'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

async function parseExr(bytes: Uint8Array): Promise<InspectResult> {
  const header = parseExrHeader(bytes)
  const compressionNames = [
    'NO_COMPRESSION',
    'RLE',
    'ZIPS (1 行)',
    'ZIP (16 行)',
    'PIZ',
    'PXR24',
    'B44',
    'B44A',
    'DWAA',
    'DWAB',
    'HTJ2K (256 行)',
    'HTJ2K (32 行)',
    'LJ2K',
    'ZSTD',
  ]
  const fields: InspectField[] = [
    { label: '版本', value: `${header.version & 0xff}.${(header.version >> 8) & 0xff}` },
    { label: '文件大小', value: fmtBytes(bytes.length) },
    { label: '画面尺寸', value: `${header.width} × ${header.height} 像素` },
    {
      label: '压缩方式',
      value: compressionNames[header.compression] ?? `#${header.compression}`,
    },
    {
      label: '扫描顺序',
      value: ['递增 Y', '递减 Y', '无序'][header.lineOrder] ?? `#${header.lineOrder}`,
    },
  ]
  const aspect = header.attrs.get('pixelAspectRatio')
  if (aspect && aspect.length >= 4) {
    fields.push({
      label: '像素宽高比',
      value: String(new DataView(aspect.buffer, aspect.byteOffset, 4).getFloat32(0, true)),
    })
  }
  const rows: string[][] = header.channels.map((channel) => [
    channel.name,
    ['UINT 32 位', 'HALF 16 位浮点', 'FLOAT 32 位浮点'][channel.pixelType] ??
      `#${channel.pixelType}`,
    `${channel.xSampling}×${channel.ySampling}`,
  ])
  let image: InspectImage | undefined
  let pixelSummary = '当前压缩方式暂未内置像素解码'
  try {
    const decoded = await decodeExrRgba(bytes, header)
    if (decoded) {
      image = {
        width: decoded.width,
        height: decoded.height,
        pixels: decoded.pixels,
        note: `${decoded.width} × ${decoded.height} · ${decoded.compressionName} · HDR 色调映射显示`,
      }
      pixelSummary = `已解码（${decoded.compressionName}，16 位半浮点/32 位浮点转 8 位显示）`
    }
  } catch (err) {
    pixelSummary = err instanceof Error ? `解码失败：${err.message}` : '解码失败'
  }
  fields.push({ label: '像素预览', value: pixelSummary })
  return {
    kind: 'exr',
    title: 'OpenEXR 高动态范围图像',
    subtitle: image
      ? '已解析文件头与通道表，并完成像素解码与 HDR 色调映射显示'
      : '已解析文件头、通道表与压缩元数据；当前压缩方式保留结构信息卡',
    fields,
    sections:
      rows.length > 0 ? [{ title: '通道表', columns: ['通道', '采样类型', '采样率'], rows }] : [],
    ...(image ? { image } : {}),
  }
}

async function parseJp2(bytes: Uint8Array): Promise<InspectResult> {
  const fields: InspectField[] = [{ label: '文件大小', value: fmtBytes(bytes.length) }]
  let width = 0
  let height = 0
  let components = 0
  let bitDepth = 0
  let brand = ''
  if (hasBytes(bytes, 0, [0xff, 0x4f])) {
    fields.push({ label: '容器形态', value: 'JPEG 2000 裸码流 (J2K/J2C)' })
    if (hasBytes(bytes, 2, [0xff, 0x51]) && bytes.length >= 44) {
      // SIZ marker: Lsiz(2) Rsiz(2) Xsiz..YTOsiz(32) Csiz(2) Ssiz...
      width = u32be(bytes, 8) - u32be(bytes, 16)
      height = u32be(bytes, 12) - u32be(bytes, 20)
      components = u16be(bytes, 40)
      const ssiz = bytes[42] ?? 0
      bitDepth = (ssiz & 0x7f) + 1
      fields.unshift({ label: '图像尺寸', value: `${width} × ${height} 像素` })
      fields.push({
        label: '分量/位深',
        value: `${components} 个分量 · 每分量 ${bitDepth} 位${ssiz & 0x80 ? '（有符号）' : ''}`,
      })
    }
  } else if (hasBytes(bytes, 4, [0x6a, 0x50, 0x20, 0x20])) {
    fields.push({ label: '容器形态', value: 'JPEG 2000 JP2 标准容器' })
    let pos = 0
    while (pos + 8 <= bytes.length) {
      const length = u32be(bytes, pos)
      const type = ascii(bytes, pos + 4, 4)
      const boxEnd =
        length === 0 ? bytes.length : length === 1 ? pos + u64be(bytes, pos + 8) : pos + length
      if (length === 0 || boxEnd > bytes.length || boxEnd <= pos) break
      if (type === 'ftyp' && pos + 12 <= bytes.length) brand = ascii(bytes, pos + 8, 4)
      if (type === 'jp2h') {
        let p = pos + 8
        while (p + 8 <= boxEnd) {
          const subLen = u32be(bytes, p)
          const subType = ascii(bytes, p + 4, 4)
          if (subLen < 8 || p + subLen > boxEnd) break
          if (subType === 'ihdr' && p + 8 + 14 <= boxEnd) {
            height = u32be(bytes, p + 8)
            width = u32be(bytes, p + 12)
            components = u16be(bytes, p + 16)
            const bpc = bytes[p + 18] ?? 0
            bitDepth = (bpc & 0x7f) + 1
          }
          p += subLen
        }
      }
      pos = boxEnd
    }
    if (brand) fields.push({ label: '品牌', value: brand })
    if (width > 0) {
      fields.unshift({ label: '图像尺寸', value: `${width} × ${height} 像素` })
      fields.push({ label: '分量/位深', value: `${components} 个分量 · 每分量 ${bitDepth} 位` })
    }
  } else if (hasBytes(bytes, 0, [0x00, 0x00, 0x00, 0x0c, 0x6a, 0x58, 0x4c, 0x20])) {
    return parseJxl(bytes)
  } else {
    throw new Error('不是有效的 JPEG 2000 文件(缺少 JP2 签名盒或 FF4F 码流标记)')
  }
  let image: InspectImage | undefined
  let pixelSummary = '缺少图像尺寸，保留元数据信息卡'
  if (width > 0 && height > 0) {
    pixelSummary = '仅元数据（当前环境不支持浏览器画布解码）'
    try {
      const { decodeJp2Preview } = await import('./jp2-preview')
      const decoded = await decodeJp2Preview(bytes, { width, height, components, bitDepth })
      if (decoded) {
        image = {
          width: decoded.width,
          height: decoded.height,
          pixels: decoded.pixels,
          note: decoded.note,
        }
        pixelSummary = `已解码（OpenJPEG WASM 小波解码，${bitDepth} 位分量转 8 位显示）`
      }
    } catch (err) {
      pixelSummary = err instanceof Error ? `解码失败：${err.message}` : '解码失败'
    }
  }
  fields.push({ label: '像素预览', value: pixelSummary })
  return {
    kind: 'jp2',
    title: 'JPEG 2000 图像',
    subtitle: image
      ? '已解析文件头/尺寸/分量，并完成 JPEG 2000 小波像素解码显示'
      : '已解析文件头/尺寸/分量元数据；当前未生成像素预览时保留结构信息卡',
    fields,
    sections: [],
    ...(image ? { image } : {}),
  }
}
function u64be(b: Uint8Array, o: number): number {
  return Number(new DataView(b.buffer, b.byteOffset + o, 8).getBigUint64(0, false))
}

async function parseJxl(bytes: Uint8Array): Promise<InspectResult> {
  if (
    !hasBytes(bytes, 0, [0x00, 0x00, 0x00, 0x0c, 0x4a, 0x58, 0x4c, 0x20, 0x0d, 0x0a, 0x87, 0x0a]) &&
    !hasBytes(bytes, 0, [0xff, 0x0a])
  ) {
    throw new Error('不是有效的 JPEG XL 文件')
  }
  const container = bytes[0] === 0x00
  const fields: InspectField[] = [
    {
      label: '容器形态',
      value: container ? 'JPEG XL 容器 (ISOBMFF 签名盒)' : 'JPEG XL 裸码流 (FF0A)',
    },
    { label: '文件大小', value: fmtBytes(bytes.length) },
  ]
  if (container && bytes.length >= 28) {
    let pos = 12
    while (pos + 8 <= bytes.length) {
      const len = u32be(bytes, pos)
      const type = ascii(bytes, pos + 4, 4)
      if (len < 8 && type !== 'jxlc') break
      if (type === 'ftyp' && pos + 12 <= bytes.length)
        fields.push({ label: '兼容品牌', value: ascii(bytes, pos + 8, 4) })
      if (type === 'jxlc')
        fields.push({ label: '码流数据块', value: `${fmtBytes(Math.max(0, len - 8))} (jxlc)` })
      if (len === 0) break
      pos += len
    }
  }
  let image: InspectImage | undefined
  let pixelSummary = '仅元数据（当前环境不支持浏览器画布解码）'
  try {
    const { decodeJxlPreview } = await import('./jxl-preview')
    const decoded = await decodeJxlPreview(bytes)
    if (decoded) {
      image = {
        width: decoded.width,
        height: decoded.height,
        pixels: decoded.pixels,
        note: decoded.note,
      }
      pixelSummary = '已解码（libjxl WASM 逐块解码，转 8 位显示）'
    }
  } catch (err) {
    pixelSummary = err instanceof Error ? `解码失败：${err.message}` : '解码失败'
  }
  fields.push({ label: '像素预览', value: pixelSummary })
  return {
    kind: 'jxl',
    title: 'JPEG XL 图像',
    subtitle: image
      ? '已识别 JPEG XL 容器/码流，并完成 libjxl WASM 像素解码显示'
      : '已识别 JPEG XL 容器/码流；当前未生成像素预览时保留结构信息卡',
    fields,
    sections: [],
    ...(image ? { image } : {}),
  }
}

function parseChm(bytes: Uint8Array): InspectResult {
  if (ascii(bytes, 0, 4) !== 'ITSF') throw new Error('不是有效的 CHM 帮助文件(缺少 ITSF 文件头)')
  const version = u32leReal(bytes, 4)
  const headerLen = u32leReal(bytes, 8)
  const langId = u32leReal(bytes, 20)
  const fields: InspectField[] = [
    { label: '格式版本', value: `ITSF v${version}` },
    { label: '文件大小', value: fmtBytes(bytes.length) },
    { label: '头部长度', value: `${headerLen} 字节` },
    { label: '语言 ID', value: `0x${langId.toString(16).padStart(4, '0')}` },
  ]
  let chunkSize = 0
  if (headerLen > 0 && headerLen + 8 <= bytes.length && ascii(bytes, headerLen, 4) === 'ITSP') {
    chunkSize = u32leReal(bytes, headerLen + 4)
    fields.push({ label: '目录块大小', value: `${chunkSize} 字节` })
  }
  return {
    kind: 'chm',
    title: 'CHM 编译帮助文档',
    subtitle: '已解析 ITSF/ITSP 头部元数据；正文采用 LZX 压缩，需专用阅读器查看完整页面',
    fields,
    sections: [],
  }
}

async function parseDjvu(bytes: Uint8Array): Promise<InspectResult> {
  if (ascii(bytes, 0, 4) !== 'AT&T') throw new Error('不是有效的 DjVu 文档(缺少 AT&T 文件头)')
  const formType = ascii(bytes, 12, 4)
  const fields: InspectField[] = [
    { label: '容器形态', value: formType || 'FORM' },
    { label: '文件大小', value: fmtBytes(bytes.length) },
  ]
  const infoIndex = findAscii(bytes, 'INFO', 20)
  if (infoIndex >= 0 && infoIndex + 12 <= bytes.length) {
    // INFO 块:4 字节块标识 + 4 字节大端块长度 + width(2)/height(2)/version(1);
    // 块长度≥10 时还有 gamma(1)/dpi(2,真实文件多为小端,历史夹具为大端,按合理范围择一)。
    const infoLength = u32be(bytes, infoIndex + 4)
    const infoPayload = Math.min(infoLength, 10)
    const infoComplete = infoLength >= 5 && infoIndex + 8 + infoPayload <= bytes.length
    if (infoComplete) {
      const width = u16be(bytes, infoIndex + 8)
      const height = u16be(bytes, infoIndex + 10)
      const version = bytes[infoIndex + 12] ?? 0
      fields.unshift({ label: '页面尺寸', value: `${width} × ${height} 像素` })
      fields.push({ label: '版本', value: `v${version}` })
      if (infoLength >= 10) {
        const le = u16le(bytes, infoIndex + 14)
        const be = u16be(bytes, infoIndex + 14)
        const dpi = le >= 24 && le <= 2400 ? le : be >= 24 && be <= 2400 ? be : 0
        if (dpi > 0) fields.push({ label: '分辨率', value: `${dpi} DPI` })
      }
    }
  }
  let image: InspectImage | undefined
  let pixelSummary = '仅元数据（当前环境不支持浏览器画布解码）'
  let pageCount: number | undefined
  let textLength: number | undefined
  try {
    const decoded = await decodeDjvuPreview(bytes)
    if (decoded) {
      pageCount = decoded.pageCount
      textLength = decoded.textLength
      image = {
        width: decoded.width,
        height: decoded.height,
        pixels: decoded.pixels,
        note: decoded.note,
      }
      pixelSummary = `已解码（djvu-rs WASM 渲染第 1 页，${decoded.dpi} DPI 转 8 位显示）`
    }
  } catch (err) {
    pixelSummary = err instanceof Error ? `解码失败：${err.message}` : '解码失败'
  }
  if (pageCount !== undefined) fields.push({ label: '页数', value: `${pageCount} 页` })
  if (textLength !== undefined) {
    fields.push({ label: '文本层', value: textLength > 0 ? `已检测到 ${textLength} 个字符` : '无' })
  }
  fields.push({ label: '像素预览', value: pixelSummary })
  return {
    kind: 'djvu',
    title: 'DjVu 扫描文档',
    subtitle: image
      ? '已解析 DjVu 容器与 INFO 页面信息，并完成第 1 页像素渲染（djvu-rs WASM）'
      : '已解析 DjVu 容器与 INFO 页面信息；正文由分层像素编码组成',
    fields,
    sections: [],
    ...(image ? { image } : {}),
  }
}
function findAscii(b: Uint8Array, text: string, from: number): number {
  const target = Array.from(text, (c) => c.charCodeAt(0))
  for (let i = from; i <= b.length - target.length; i++) {
    let hit = true
    for (let k = 0; k < target.length; k++)
      if (b[i + k] !== target[k]) {
        hit = false
        break
      }
    if (hit) return i
  }
  return -1
}

function readCfbStreams(bytes: Uint8Array): Map<string, Uint8Array> {
  if (!hasBytes(bytes, 0, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) {
    throw new Error('不是有效的 OLE 复合文档 (CFB)')
  }
  const sectorShift = u16le(bytes, 30)
  const sectorSize = 1 << sectorShift
  const miniSectorSize = 1 << u16le(bytes, 32)
  const firstDir = u32leReal(bytes, 48)
  const miniCutoff = u32leReal(bytes, 56)
  const firstMiniFat = u32leReal(bytes, 60)
  const firstDifat = u32leReal(bytes, 68)
  const difatCount = u32leReal(bytes, 72)
  const fatSectorIds: number[] = []
  for (let i = 0; i < 109; i++) fatSectorIds.push(u32leReal(bytes, 76 + i * 4))
  let difatSector = firstDifat
  const perDifat = sectorSize / 4 - 1
  for (let d = 0; d < difatCount && difatSector < 0xfffffffa; d++) {
    const off = (difatSector + 1) * sectorSize
    if (off + sectorSize > bytes.length) break
    for (let i = 0; i < perDifat; i++) fatSectorIds.push(u32leReal(bytes, off + i * 4))
    difatSector = u32leReal(bytes, off + perDifat * 4)
  }
  const fat: number[] = []
  for (const id of fatSectorIds) {
    if (id >= 0xfffffffa) continue
    const off = (id + 1) * sectorSize
    if (off + sectorSize > bytes.length) continue
    for (let i = 0; i < sectorSize / 4; i++) fat.push(u32leReal(bytes, off + i * 4))
  }
  const readChain = (start: number, table: number[], unitSize: number, base = 0): Uint8Array => {
    const chunks: Uint8Array[] = []
    let sector = start
    const seen = new Set<number>()
    while (sector < 0xfffffffa && !seen.has(sector)) {
      seen.add(sector)
      // 常规扇区 0 紧跟在 512 字节文件头之后
      const off = base + (sector + 1) * unitSize
      if (off < 0 || off + unitSize > bytes.length) break
      chunks.push(bytes.subarray(off, off + unitSize))
      sector = table[sector] ?? 0xfffffffe
    }
    const out = new Uint8Array(chunks.reduce((s, c) => s + c.length, 0))
    let p = 0
    for (const chunk of chunks) {
      out.set(chunk, p)
      p += chunk.length
    }
    return out
  }
  const dirBytes = readChain(firstDir, fat, sectorSize)
  interface Entry {
    name: string
    type: number
    start: number
    size: number
  }
  const entries: Entry[] = []
  for (let off = 0; off + 128 <= dirBytes.length; off += 128) {
    const nameLen = u16le(dirBytes, off + 64)
    const type = dirBytes[off + 66] ?? 0
    const name =
      nameLen >= 2
        ? new TextDecoder('utf-16le').decode(
            dirBytes.subarray(off, off + Math.min(64, nameLen - 2)),
          )
        : ''
    entries.push({
      name,
      type,
      start: u32leReal(dirBytes, off + 116),
      size: u32leReal(dirBytes, off + 120),
    })
  }
  const root = entries.find((e) => e.type === 5)
  const miniStream = root
    ? readChain(root.start, fat, sectorSize).subarray(0, root.size)
    : new Uint8Array(0)
  const miniFatBytes =
    firstMiniFat < 0xfffffffa ? readChain(firstMiniFat, fat, sectorSize) : new Uint8Array(0)
  const miniFat: number[] = []
  for (let i = 0; i + 4 <= miniFatBytes.length; i += 4) miniFat.push(u32leReal(miniFatBytes, i))
  const readMiniChain = (start: number, size: number): Uint8Array => {
    const chunks: Uint8Array[] = []
    let sector = start
    const seen = new Set<number>()
    while (sector < 0xfffffffa && !seen.has(sector)) {
      seen.add(sector)
      const off = sector * miniSectorSize
      if (off + miniSectorSize > miniStream.length) break
      chunks.push(miniStream.subarray(off, off + miniSectorSize))
      sector = miniFat[sector] ?? 0xfffffffe
    }
    const merged = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0))
    let cursor = 0
    for (const chunk of chunks) {
      merged.set(chunk, cursor)
      cursor += chunk.length
    }
    return merged.subarray(0, Math.min(size, merged.length))
  }
  const streams = new Map<string, Uint8Array>()
  for (const e of entries) {
    if (e.type !== 2 || !e.name) continue
    const data =
      e.size < miniCutoff && e.start < 0xfffffffa
        ? readMiniChain(e.start, e.size)
        : readChain(e.start, fat, sectorSize).subarray(0, e.size)
    streams.set(e.name, data)
  }
  return streams
}

async function parseHwp(bytes: Uint8Array): Promise<InspectResult> {
  if (ascii(bytes, 0, 14) === 'HWP Document F') {
    const version = ascii(bytes, 18, 10).replace(/\0/g, '')
    return {
      kind: 'hwp',
      title: 'HWP 文档',
      subtitle: '已识别旧版 HWP 3 文档头；正文排版需专用阅读器',
      fields: [
        { label: '版本', value: version || '3.x' },
        { label: '文件大小', value: fmtBytes(bytes.length) },
      ],
      sections: [],
    }
  }
  const streams = readCfbStreams(bytes)
  const fileHeader = streams.get('FileHeader')
  if (!fileHeader) throw new Error('HWP 复合文档缺少 FileHeader 流')
  const version = u32leReal(fileHeader, 32)
  const flags = u32leReal(fileHeader, 36)
  const compressed = (flags & 1) !== 0
  const fields: InspectField[] = [
    {
      label: '格式版本',
      value: `${(version >> 24) & 0xff}.${(version >> 16) & 0xff}.${(version >> 8) & 0xff}.${version & 0xff}`,
    },
    { label: '正文压缩', value: compressed ? '是(Deflate)' : '否' },
    { label: '内部流数量', value: String(streams.size) },
    { label: '文件大小', value: fmtBytes(bytes.length) },
  ]
  const body = streams.get('BodyText/Section0')
  let paragraphs: string[] = []
  if (body) {
    let raw = body
    if (compressed) {
      try {
        raw = await decompressDeflateBytes(body, 'deflate')
      } catch {
        try {
          raw = await decompressDeflateBytes(body, 'deflate-raw')
        } catch {
          raw = new Uint8Array(0)
        }
      }
    }
    let pos = 0
    const parts: string[] = []
    while (pos + 4 <= raw.length) {
      const header = u32leReal(raw, pos)
      pos += 4
      const tag = header & 0x3ff
      let size = (header >>> 20) & 0xfff
      if (size === 0xfff) {
        if (pos + 4 > raw.length) break
        size = u32leReal(raw, pos)
        pos += 4
      }
      if (pos + size > raw.length) break
      if (tag === 67) {
        const chunk = raw.subarray(pos, pos + size)
        let text = ''
        for (let i = 0; i + 2 <= chunk.length; i += 2) {
          const code = u16le(chunk, i)
          if (code >= 32) text += String.fromCharCode(code)
          else if (code === 9) text += ' '
        }
        if (text.trim()) parts.push(text)
      }
      pos += size
    }
    paragraphs = parts
  }
  return {
    kind: 'hwp',
    title: 'HWP 5 韩文文字处理文档',
    subtitle: body
      ? '已解包 OLE 复合文档并提取 BodyText/Section0 正文记录'
      : '已识别 HWP 复合文档结构，但未找到 Section0 正文流',
    fields,
    sections:
      paragraphs.length > 0
        ? [{ title: '正文摘录', columns: ['段落'], rows: paragraphs.slice(0, 60).map((p) => [p]) }]
        : [],
  }
}

interface WpdBlockLike {
  kind?: unknown
  runs?: unknown
  rows?: unknown
  blocks?: unknown
}
interface WpdDocumentLike {
  metadata?: Record<string, unknown>
  sections?: unknown
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null
}

function wpdBlockText(block: WpdBlockLike, depth = 0): string {
  if (depth > 6) return ''
  const parts: string[] = []
  if (Array.isArray(block.runs)) {
    for (const run of block.runs) {
      const text = asRecord(run)?.text
      if (typeof text === 'string') parts.push(text)
    }
  }
  if (parts.length === 0 && Array.isArray(block.blocks)) {
    for (const child of block.blocks) {
      const rec = asRecord(child)
      if (rec) parts.push(wpdBlockText(rec as WpdBlockLike, depth + 1))
    }
  }
  return parts.join('')
}

function wpdBlocksText(blocks: unknown, depth = 0): string {
  if (!Array.isArray(blocks) || depth > 6) return ''
  const parts: string[] = []
  for (const raw of blocks) {
    const block = asRecord(raw)
    if (!block) continue
    if (block.kind === 'paragraph') parts.push(wpdBlockText(block as WpdBlockLike, depth + 1))
    else if (Array.isArray(block.blocks)) parts.push(wpdBlocksText(block.blocks, depth + 1))
  }
  return parts.join('\n').trim()
}

function collectWpdDocument(value: unknown): InspectDocumentContent {
  const paragraphs: string[] = []
  const tables: string[][][] = []
  const visitBlocks = (blocks: unknown[], depth: number): void => {
    if (!Array.isArray(blocks) || depth > 6) return
    for (const rawBlock of blocks) {
      if (paragraphs.length >= 300 && tables.length >= 20) return
      const block = asRecord(rawBlock)
      if (!block) continue
      const kind = block.kind
      if (kind === 'paragraph') {
        if (paragraphs.length < 300) {
          const text = wpdBlockText(block as WpdBlockLike)
          if (text.trim()) paragraphs.push(text)
        }
        if (Array.isArray(block.blocks)) visitBlocks(block.blocks, depth + 1)
      } else if (kind === 'table') {
        if (tables.length < 20 && Array.isArray(block.rows)) {
          const rows: string[][] = []
          for (const rawRow of block.rows) {
            if (rows.length >= 80) break
            const row = asRecord(rawRow)
            if (!row || !Array.isArray(row.cells)) continue
            const cells: string[] = []
            for (const rawCell of row.cells) {
              if (cells.length >= 20) break
              const cell = asRecord(rawCell)
              const cellBlocks = cell && Array.isArray(cell.blocks) ? cell.blocks : []
              const text: string[] = []
              for (const rawChild of cellBlocks) {
                const child = asRecord(rawChild)
                if (!child) continue
                if (child.kind === 'paragraph') text.push(wpdBlockText(child as WpdBlockLike))
                else if (Array.isArray(child.blocks)) text.push(wpdBlocksText(child.blocks))
              }
              cells.push(text.join('\n').trim())
            }
            rows.push(cells)
          }
          if (rows.length > 0) tables.push(rows)
        }
      } else if (Array.isArray(block.blocks)) {
        visitBlocks(block.blocks, depth + 1)
      }
    }
  }
  const doc = asRecord(value) as WpdDocumentLike | null
  if (doc && Array.isArray(doc.sections)) {
    for (const rawSection of doc.sections) {
      const section = asRecord(rawSection)
      if (section && Array.isArray(section.blocks)) visitBlocks(section.blocks, 0)
    }
  }
  return { paragraphs, tables }
}

function decodeZipXmlText(xml: string): string {
  return xml
    .replace(/<\?[\s\S]*?\?>/g, ' ')
    .replace(/<(w:p|p|paragraph|br|line)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n')
}

async function parseWpd(bytes: Uint8Array, password?: string): Promise<InspectResult> {
  const fields: InspectField[] = [{ label: '文件大小', value: fmtBytes(bytes.length) }]
  const isZip = hasBytes(bytes, 0, [0x50, 0x4b, 0x03, 0x04])
  if (hasBytes(bytes, 0, [0xff, 0x57, 0x50, 0x43])) {
    const version = bytes[4] ?? 0
    fields.unshift({ label: '文件标识', value: 'WordPerfect WPC 文档头 (ÿWPC)' })
    fields.push({ label: '版本字节', value: `0x${version.toString(16).padStart(2, '0')}` })
  } else if (isZip) {
    fields.unshift({ label: '文件标识', value: 'ZIP 复合容器(新版 WordPerfect 文档)' })
  } else {
    throw new Error('不是有效的 WordPerfect 文档(缺少 ÿWPC 头或 ZIP 容器)')
  }
  if (isZip) {
    try {
      const zip = await JSZip.loadAsync(bytes)
      const names = Object.keys(zip.files).filter((name) => !zip.files[name]?.dir)
      let bestText = ''
      let bestName = ''
      for (const name of names) {
        if (names.length > 0 && !/\.(xml|html?|txt|rtf|xhtml)$/i.test(name)) continue
        const raw = await zip.files[name]?.async('uint8array')
        if (!raw || raw.length === 0 || raw.length > 8 * 1024 * 1024) continue
        const decoded = /\.xml$|\.html?$/i.test(name)
          ? decodeZipXmlText(utf8.decode(raw))
          : utf8.decode(raw).trim()
        if (decoded.length > bestText.length) {
          bestText = decoded
          bestName = name
        }
      }
      fields.push({ label: '容器条目', value: `${names.length} 个` })
      fields.push({
        label: '条目清单',
        value: names.slice(0, 20).join('、') + (names.length > 20 ? ` 等 ${names.length} 个` : ''),
      })
      if (bestText) {
        const paragraphs = bestText
          .split(/\n+/)
          .map((line) => line.trim())
          .filter(Boolean)
        fields.push({ label: '正文来源', value: bestName })
        fields.push({ label: '正文段落', value: `${paragraphs.length} 段` })
        return {
          kind: 'wpd',
          title: 'WordPerfect 文档',
          subtitle: `已从 ZIP 复合容器解析正文（${paragraphs.length} 段）`,
          fields,
          sections: [],
          document: { paragraphs, tables: [] },
        }
      }
      return {
        kind: 'wpd',
        title: 'WordPerfect 文档',
        subtitle: `已读取 ZIP 复合容器目录（${names.length} 个条目），未发现可直接显示的文本正文`,
        fields,
        sections: [
          {
            title: 'ZIP 容器条目',
            columns: ['路径', '大小'],
            rows: names.slice(0, 400).map((name) => {
              const entry = zip.files[name]
              const size = Number((entry as { _data?: { uncompressedSize?: number } } | undefined)?._data?.uncompressedSize ?? 0)
              return [name, fmtBytes(size)]
            }),
          },
        ],
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      fields.push({ label: 'ZIP 解析', value: `容器读取失败：${message}` })
      return {
        kind: 'wpd',
        title: 'WordPerfect 文档',
        subtitle: '已识别 ZIP 复合容器结构，但无法读取条目或正文',
        fields,
        sections: [],
      }
    }
  }
  try {
    const mod = await import('wpd-codec')
    const doc = mod.readWpdContent(bytes, { password }) as unknown as WpdDocumentLike
    const content = collectWpdDocument(doc)
    if (content.paragraphs.length > 0 || content.tables.length > 0) {
      fields.push({ label: '正文段落', value: `${content.paragraphs.length} 段` })
      if (content.tables.length > 0) fields.push({ label: '表格', value: `${content.tables.length} 个` })
      return {
        kind: 'wpd',
        title: 'WordPerfect 文档',
        subtitle: `已解析 WordPerfect 正文（${content.paragraphs.length} 段${content.tables.length > 0 ? ` · ${content.tables.length} 个表格` : ''}）`,
        fields,
        sections: [],
        document: content,
      }
    }
    return {
      kind: 'wpd',
      title: 'WordPerfect 文档',
      subtitle: '已识别 WordPerfect 文件结构；未发现可显示的正文段落',
      fields,
      sections: [],
    }
  } catch (error) {
    const name = error instanceof Error ? error.name : ''
    const message = error instanceof Error ? error.message : String(error)
    const wrongPassword = name.includes('WrongPassword')
    const encrypted =
      wrongPassword ||
      name.includes('Encrypted') ||
      /encrypted|password/i.test(message)
    fields.push({
      label: '正文解析',
      value: wrongPassword
        ? '密码不正确，或该文件使用增强加密模式（当前暂不支持）'
        : encrypted
          ? '文档已加密，需要密码才能读取正文'
          : `正文解码失败：${message}`,
    })
    return {
      kind: 'wpd',
      title: 'WordPerfect 文档',
      subtitle: encrypted
        ? wrongPassword
          ? 'WPD 文档密码不匹配，或使用了当前暂不支持的增强加密模式'
          : 'WPD 文档已加密，请输入密码解锁正文'
        : '已识别 WordPerfect 文件结构；当前仅展示结构与元数据',
      fields,
      sections: [],
      needsPassword: encrypted,
      wrongPassword,
    }
  }
}

interface DmgBlkxEntry {
  name: string
  sectorNumber: number
  sectorCount: number
  dataBytes: number
}

function decodeBase64Bytes(text: string): Uint8Array | null {
  const cleaned = text.replace(/\s+/g, '')
  if (!cleaned) return null
  try {
    const binary = atob(cleaned)
    const out = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i)
    return out
  } catch {
    return null
  }
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, '&')
}

/** 解析 plist 中 resource-fork.blkx 数组的块描述，并读取 mish 头里的扇区范围。 */
function parseBlkxEntries(xml: string): DmgBlkxEntry[] {
  const keyMatch = /<key>\s*blkx\s*<\/key>/i.exec(xml)
  if (!keyMatch) return []
  const arrayStart = xml.indexOf('<array>', keyMatch.index)
  const arrayEnd = arrayStart >= 0 ? xml.indexOf('</array>', arrayStart) : -1
  if (arrayStart < 0 || arrayEnd <= arrayStart) return []
  const entries: DmgBlkxEntry[] = []
  const tag = /<(\/?)dict\b[^>]*>/gi
  tag.lastIndex = arrayStart + '<array>'.length
  let depth = 0
  let blockStart = -1
  for (;;) {
    const match = tag.exec(xml)
    if (!match || match.index >= arrayEnd) break
    if (match[1] === '/') {
      depth -= 1
      if (depth === 0 && blockStart >= 0) {
        const block = xml.slice(blockStart, match.index)
        const nameMatch = /<key>\s*(?:CF)?Name\s*<\/key>\s*<string>([\s\S]*?)<\/string>/i.exec(block)
        const dataMatch = /<key>\s*Data\s*<\/key>\s*<data>([\s\S]*?)<\/data>/i.exec(block)
        const decoded = dataMatch ? decodeBase64Bytes(dataMatch[1] ?? '') : null
        let sectorNumber = 0
        let sectorCount = 0
        if (
          decoded &&
          decoded.length >= 24 &&
          ascii(decoded, 0, 4) === 'mish'
        ) {
          sectorNumber = u32leReal(decoded, 8) + u32leReal(decoded, 12) * 4294967296
          sectorCount = u32leReal(decoded, 16) + u32leReal(decoded, 20) * 4294967296
        }
        entries.push({
          name: nameMatch ? decodeXmlEntities(nameMatch[1] ?? '').trim() : `分区 ${entries.length + 1}`,
          sectorNumber,
          sectorCount,
          dataBytes: decoded?.length ?? 0,
        })
      }
    } else {
      if (depth === 0) blockStart = match.index
      depth += 1
    }
  }
  return entries
}

function parseDmg(bytes: Uint8Array): InspectResult {
  if (bytes.length < 512 || ascii(bytes, bytes.length - 512, 4) !== 'koly') {
    throw new Error('不是有效的 DMG 磁盘映像(缺少 koly 尾部)')
  }
  const t = bytes.length - 512
  // UDIF koly 尾部全部字段为大端序
  const version = u32be(bytes, t + 4)
  const headerSize = u32be(bytes, t + 8)
  const flags = u32be(bytes, t + 12)
  const dataForkOffset = u64be(bytes, t + 24)
  const dataForkLength = u64be(bytes, t + 32)
  const segmentNumber = u32be(bytes, t + 56)
  const segmentCount = u32be(bytes, t + 60)
  const xmlOffset = u64be(bytes, t + 216)
  const xmlLength = u64be(bytes, t + 224)
  const fields: InspectField[] = [
    { label: 'UDIF 版本', value: String(version) },
    { label: '头部大小', value: `${headerSize} 字节` },
    { label: '数据区', value: `偏移 ${dataForkOffset} · ${fmtBytes(dataForkLength)}` },
    { label: '分卷', value: `${segmentNumber + 1} / ${Math.max(1, segmentCount)}` },
    { label: '标志位', value: `0x${flags.toString(16)}` },
    { label: '文件大小', value: fmtBytes(bytes.length) },
  ]
  let entries: DmgBlkxEntry[] = []
  if (xmlLength > 0 && xmlOffset + xmlLength <= bytes.length) {
    const xml = utf8.decode(bytes.subarray(xmlOffset, xmlOffset + xmlLength))
    entries = parseBlkxEntries(xml)
    fields.push({ label: '属性表', value: `${fmtBytes(xmlLength)} · ${entries.length} 个块描述 (blkx)` })
    if (entries.length > 0) {
      const totalSectors = entries.reduce((sum, entry) => sum + entry.sectorCount, 0)
      fields.push({
        label: '分区扇区总量',
        value: `${totalSectors.toLocaleString('en-US')} 扇区 · 约 ${fmtBytes(totalSectors * 512)}`,
      })
    }
  }
  return {
    kind: 'dmg',
    title: 'Apple DMG 磁盘映像',
    subtitle: entries.length > 0
      ? '已解析 UDIF koly 尾部与 blkx 分区表；HFS/APFS 文件系统解包需 macOS 磁盘工具'
      : '已解析 UDIF koly 尾部与分卷/数据区元数据；解包安装需 macOS 磁盘工具或转换工具',
    fields,
    sections:
      entries.length > 0
        ? [
            {
              title: 'UDIF 分区表 (blkx)',
              columns: ['#', '名称', '起始扇区', '扇区数', '数据字节'],
              rows: entries.map((entry, index) => [
                String(index + 1),
                entry.name,
                String(entry.sectorNumber),
                String(entry.sectorCount),
                entry.dataBytes > 0 ? fmtBytes(entry.dataBytes) : '—',
              ]),
            },
          ]
        : [],
  }
}

function parseWma(bytes: Uint8Array): InspectResult {
  if (
    !hasBytes(
      bytes,
      0,
      [
        0x30, 0x26, 0xb2, 0x75, 0x8e, 0x66, 0xcf, 0x11, 0xa6, 0xd9, 0x00, 0xaa, 0x00, 0x62, 0xce,
        0x6c,
      ],
    )
  ) {
    throw new Error('不是有效的 WMA/ASF 文件(缺少 ASF 头部 GUID)')
  }
  const headerSize = u64le(bytes, 16)
  const objectCount = u32leReal(bytes, 24)
  const fields: InspectField[] = [
    { label: '容器', value: 'Advanced Systems Format (ASF / WMA)' },
    { label: '头部大小', value: fmtBytes(headerSize) },
    { label: '对象数量', value: String(objectCount) },
    { label: '文件大小', value: fmtBytes(bytes.length) },
  ]
  const filePropsGuid = [
    0xa1, 0xdc, 0xab, 0x8c, 0x47, 0xa9, 0xcf, 0x11, 0x8e, 0xe4, 0x00, 0xc0, 0x0c, 0x20, 0x53, 0x65,
  ]
  let pos = 30
  while (pos + 24 <= Math.min(bytes.length, headerSize)) {
    const objSize = u64le(bytes, pos + 16)
    if (objSize < 24 || pos + objSize > bytes.length) break
    if (hasBytes(bytes, pos, filePropsGuid) && objSize >= 104) {
      const fileSize = u64le(bytes, pos + 40)
      const playDuration = u64le(bytes, pos + 64)
      const preroll = u64le(bytes, pos + 80)
      const maxBitrate = u32leReal(bytes, pos + 100)
      fields.push({ label: '媒体时长', value: fmtDuration(playDuration / 1e7 - preroll / 1000) })
      fields.push({ label: '最大码率', value: `${Math.round(maxBitrate / 1000)} kbps` })
      fields.push({ label: '媒体负载大小', value: fmtBytes(fileSize) })
      break
    }
    pos += objSize
  }
  return {
    kind: 'wma',
    title: 'WMA 音频(ASF 容器)',
    subtitle: '已解析 ASF 头部与文件属性对象；当前仅提供结构与元数据预览，播放请使用本地播放器',
    fields,
    sections: [],
  }
}

function parseApe(bytes: Uint8Array): InspectResult {
  if (ascii(bytes, 0, 4) !== 'MAC ')
    throw new Error("不是有效的 Monkey's Audio 文件(缺少 MAC 文件头)")
  const version = u16le(bytes, 4)
  const fields: InspectField[] = [
    { label: '编码版本', value: `v${(version / 1000).toFixed(3)}` },
    { label: '文件大小', value: fmtBytes(bytes.length) },
  ]
  const candidates: number[] = []
  if (version >= 3980 && bytes.length >= 12) {
    const descriptorBytes = u32leReal(bytes, 8)
    if (descriptorBytes > 0 && descriptorBytes < 4096 && 8 + descriptorBytes + 24 <= bytes.length)
      candidates.push(8 + descriptorBytes)
  } else {
    candidates.push(6)
  }
  for (let off = 8; off + 24 <= Math.min(bytes.length, 160); off += 2) candidates.push(off)
  for (const off of candidates) {
    if (off + 24 > bytes.length) continue
    const compression = u16le(bytes, off)
    const formatFlags = u16le(bytes, off + 2)
    const blocksPerFrame = u32leReal(bytes, off + 4)
    const finalFrameBlocks = u32leReal(bytes, off + 8)
    const totalFrames = u32leReal(bytes, off + 12)
    const bitsPerSample = u16le(bytes, off + 16)
    const channels = u16le(bytes, off + 18)
    const sampleRate = u32leReal(bytes, off + 20)
    if (
      sampleRate < 8000 ||
      sampleRate > 768000 ||
      channels < 1 ||
      channels > 8 ||
      ![8, 16, 24, 32].includes(bitsPerSample) ||
      totalFrames === 0
    )
      continue
    const totalBlocks = Math.max(0, totalFrames - 1) * blocksPerFrame + finalFrameBlocks
    fields.unshift({
      label: '音频参数',
      value: `${channels} 声道 · ${sampleRate} Hz · ${bitsPerSample} 位 · ${fmtDuration(totalBlocks / sampleRate)}`,
    })
    fields.push({
      label: '压缩等级',
      value: `${compression} · 格式标志 0x${formatFlags.toString(16)}`,
    })
    fields.push({ label: '帧结构', value: `${totalFrames} 帧 · 每帧 ${blocksPerFrame} 采样块` })
    break
  }
  return {
    kind: 'ape',
    title: "Monkey's Audio (APE) 无损音频",
    subtitle: '已解析 MAC 头部与音频参数；当前仅提供结构与元数据预览，播放请使用本地播放器',
    fields,
    sections: [],
  }
}

const AMR_NB_SIZES = [12, 13, 15, 17, 19, 20, 26, 31]
const AMR_WB_SIZES = [17, 23, 32, 36, 40, 46, 50, 58]

function parseAmr(bytes: Uint8Array): InspectResult {
  const head = ascii(bytes, 0, 12)
  let wideband = false
  let offset = 0
  if (head.startsWith('#!AMR-WB\n')) {
    wideband = true
    offset = 9
  } else if (head.startsWith('#!AMR\n')) {
    offset = 6
  } else if (head.startsWith('#!AMR_MC1.0\n')) {
    offset = 12
  } else throw new Error('不是有效的 AMR 音频(缺少 #!AMR 文件头)')
  const sizes = wideband ? AMR_WB_SIZES : AMR_NB_SIZES
  let frames = 0
  let pos = offset
  while (pos < bytes.length) {
    const toc = bytes[pos] ?? 0
    const ft = (toc >> 3) & 0x0f
    if (ft >= sizes.length) break
    const frameSize = sizes[ft]!
    if (pos + frameSize > bytes.length) break
    frames += 1
    pos += frameSize
  }
  return {
    kind: 'amr',
    title: wideband ? 'AMR-WB 宽带语音音频' : 'AMR-NB 窄带语音音频',
    subtitle: '已按帧头统计帧数与时长；内置 opencore-amr WASM 解码，可在下方直接播放',
    fields: [
      { label: '采样率', value: wideband ? '16000 Hz (宽带)' : '8000 Hz (窄带)' },
      { label: '音频帧数', value: `${frames} 帧` },
      { label: '估算时长', value: fmtDuration(frames * 0.02) },
      { label: '文件大小', value: fmtBytes(bytes.length) },
    ],
    sections: [],
  }
}

function readEbmlVint(
  bytes: Uint8Array,
  pos: number,
  keepMarker: boolean,
): readonly [number, number, boolean] {
  const first = bytes[pos]
  if (first === undefined) throw new Error('EBML 数据结束')
  let length = 1
  let mask = 0x80
  while (length <= 8 && (first & mask) === 0) {
    length += 1
    mask >>= 1
  }
  if (length > 8 || pos + length > bytes.length) throw new Error('EBML 变长整数损坏')
  let value = keepMarker ? first : first & (mask - 1)
  let allOnes = (first & (mask - 1)) === mask - 1
  for (let i = 1; i < length; i++) {
    const b = bytes[pos + i] ?? 0
    value = value * 256 + b
    if (b !== 0xff) allOnes = false
  }
  return [value, pos + length, !keepMarker && allOnes]
}

function parseMka(bytes: Uint8Array): InspectResult {
  if (!hasBytes(bytes, 0, [0x1a, 0x45, 0xdf, 0xa3]))
    throw new Error('不是有效的 Matroska/MKA 文件(缺少 EBML 头)')
  const fields: InspectField[] = [
    { label: '容器', value: 'Matroska (EBML)' },
    { label: '文件大小', value: fmtBytes(bytes.length) },
  ]
  const tracks: string[][] = []
  let docType = 'matroska'
  let timecodeScale = 1000000
  let duration = 0
  let samplingRate = 0
  let channels = 0
  let codecId = ''
  const scan = (start: number, end: number, depth: number): void => {
    let pos = start
    while (pos < end && depth < 5) {
      let id: number
      let afterId: number
      try {
        ;[id, afterId] = readEbmlVint(bytes, pos, true)
      } catch {
        break
      }
      let size: number
      let dataStart: number
      let unknown: boolean
      try {
        ;[size, dataStart, unknown] = readEbmlVint(bytes, afterId, false)
      } catch {
        break
      }
      const dataEnd = unknown ? end : Math.min(end, dataStart + size)
      if (dataEnd < dataStart) break
      const payload = bytes.subarray(dataStart, dataEnd)
      if (id === 0x4282) docType = utf8.decode(payload).replace(/\0+$/, '')
      else if (id === 0x2ad7b1) timecodeScale = readUnsigned(payload)
      else if (id === 0x4489)
        duration =
          payload.length >= 8
            ? f64be(payload, 0)
            : payload.length >= 4
              ? new DataView(payload.buffer, payload.byteOffset, 4).getFloat32(0, false)
              : 0
      else if (id === 0x86) codecId = utf8.decode(payload).replace(/\0+$/, '')
      else if (id === 0x83) {
        /* TrackType */
      } else if (id === 0xb5)
        samplingRate =
          payload.length >= 8
            ? f64be(payload, 0)
            : payload.length >= 4
              ? new DataView(payload.buffer, payload.byteOffset, 4).getFloat32(0, false)
              : 0
      else if (id === 0x9f) channels = readUnsigned(payload)
      else if (id === 0xae) {
        const before = { codecId, samplingRate, channels }
        scan(dataStart, dataEnd, depth + 1)
        if (codecId)
          tracks.push([
            codecId,
            samplingRate ? `${Math.round(samplingRate)} Hz` : '—',
            channels ? `${channels} 声道` : '—',
          ])
        codecId = ''
        void before
      } else if ([0x1a45dfa3, 0x18538067, 0x1549a966, 0x1654ae6b, 0xe1].includes(id)) {
        scan(dataStart, dataEnd, depth + 1)
      }
      if (id === 0x1f43b675) break // 进入 Cluster 后不再扫描
      if (dataEnd <= pos) break
      pos = dataEnd
    }
  }
  scan(0, bytes.length, 0)
  fields.push({ label: '文档类型', value: docType })
  if (duration > 0)
    fields.push({ label: '时长', value: fmtDuration((duration * timecodeScale) / 1e9) })
  fields.push({ label: '轨道数量', value: String(tracks.length) })
  return {
    kind: 'mka',
    title: docType === 'webm' ? 'WebM 音频容器' : 'Matroska (MKA/MKV) 媒体容器',
    subtitle: '已解析 EBML 头与音轨元数据；可直接在下方播放（取决于浏览器内核支持的 Opus/FLAC/Vorbis 等编码）',
    fields,
    sections:
      tracks.length > 0
        ? [{ title: '轨道列表', columns: ['编码', '采样率', '声道'], rows: tracks }]
        : [],
    nativeAudioExt: 'mka',
  }
}
function readUnsigned(bytes: Uint8Array): number {
  let v = 0
  for (const b of bytes) v = v * 256 + b
  return v
}

function parseMidiInspection(rawBytes: Uint8Array): InspectResult {
  let bytes = rawBytes
  // RMID:RIFF 外壳包裹标准 MIDI 数据,先定位 data 子块
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'RMID') {
    let chunk = 12
    const riffEnd = Math.min(bytes.length, 8 + u32leReal(bytes, 4))
    while (chunk + 8 <= riffEnd) {
      const id = ascii(bytes, chunk, 4)
      const length = u32leReal(bytes, chunk + 4)
      const start = chunk + 8
      const end = Math.min(riffEnd, start + length)
      if (id === 'data') {
        bytes = bytes.subarray(start, end)
        break
      }
      chunk = end + (length & 1)
    }
  }
  if (ascii(bytes, 0, 4) !== 'MThd') throw new Error('不是有效的 MIDI 文件(缺少 MThd 头)')
  const headerLen = u32be(bytes, 4)
  const format = u16be(bytes, 8)
  const trackCount = u16be(bytes, 10)
  const division = u16be(bytes, 12)
  const ppq = division & 0x8000 ? 480 : division || 480
  const notes: MidiNote[] = []
  const trackNames: string[] = []
  let bpm: number | null = null
  let timeSignature: string | null = null
  let maxTick = 0
  let pos = 8 + headerLen
  let trackNumber = 0
  while (pos + 8 <= bytes.length) {
    const chunkId = ascii(bytes, pos, 4)
    const chunkLen = u32be(bytes, pos + 4)
    const end = Math.min(bytes.length, pos + 8 + chunkLen)
    if (chunkId !== 'MTrk') {
      pos = pos + 8 + chunkLen
      continue
    }
    let p = pos + 8
    let tick = 0
    let running = 0
    const active = new Map<number, { start: number; velocity: number }>()
    let name = `轨道 ${trackNumber + 1}`
    const variable = (): number => {
      let value = 0
      for (let i = 0; i < 4 && p < end; i++) {
        const b = bytes[p++] ?? 0
        value = (value << 7) | (b & 0x7f)
        if ((b & 0x80) === 0) break
      }
      return value
    }
    while (p < end) {
      tick += variable()
      if (p >= end) break
      let status = bytes[p] ?? 0
      if (status & 0x80) p += 1
      else status = running
      if (status < 0xf0) running = status
      const type = status & 0xf0
      const channel = status & 0x0f
      if (type === 0x80 || type === 0x90 || type === 0xa0 || type === 0xb0 || type === 0xe0) {
        const d1 = bytes[p] ?? 0
        const d2 = bytes[p + 1] ?? 0
        p += 2
        if (type === 0x90 && d2 > 0) {
          active.set(d1 * 16 + channel, { start: tick, velocity: d2 })
        } else if (type === 0x80 || type === 0x90) {
          const key = d1 * 16 + channel
          const start = active.get(key)
          if (start) {
            notes.push({
              track: trackNumber,
              channel,
              pitch: d1,
              start: start.start,
              duration: Math.max(1, tick - start.start),
              velocity: start.velocity,
            })
            active.delete(key)
          }
        }
      } else if (type === 0xc0 || type === 0xd0) {
        p += 1
      } else if (status === 0xf0 || status === 0xf7) {
        const length = variable()
        p += length
      } else if (status === 0xff) {
        const metaType = bytes[p++] ?? 0
        const length = variable()
        const data = bytes.subarray(p, p + length)
        p += length
        if (metaType === 0x51 && length === 3)
          bpm = Math.round(
            60000000 / (((data[0] ?? 0) << 16) | ((data[1] ?? 0) << 8) | (data[2] ?? 0)),
          )
        else if (metaType === 0x58 && length >= 2)
          timeSignature = `${data[0]}/${2 ** (data[1] ?? 0)}`
        else if (metaType === 0x03) name = utf8.decode(data) || name
        else if (metaType === 0x2f) {
          maxTick = Math.max(maxTick, tick)
          break
        }
      } else {
        break
      }
    }
    for (const [key, value] of active) {
      notes.push({
        track: trackNumber,
        channel: key % 16,
        pitch: Math.floor(key / 16),
        start: value.start,
        duration: 1,
        velocity: value.velocity,
      })
    }
    trackNames.push(name)
    maxTick = Math.max(maxTick, tick)
    pos = end
    trackNumber += 1
  }
  for (const note of notes) maxTick = Math.max(maxTick, note.start + note.duration)
  const bpmValue = bpm ?? 120
  const durationSeconds = (maxTick / ppq) * (60 / bpmValue)
  return {
    kind: 'midi',
    title: 'MIDI 音乐序列',
    subtitle: '已解析标准 MIDI 文件并生成钢琴卷帘预览',
    fields: [
      { label: 'SMF 格式', value: `Format ${format}` },
      { label: '轨道数', value: String(Math.max(trackCount, trackNames.length)) },
      { label: '时间分辨率', value: `${ppq} PPQ (每四分音符脉冲数)` },
      { label: '音符数量', value: String(notes.length) },
      { label: '速度', value: `${bpmValue} BPM` },
      { label: '拍号', value: timeSignature ?? '4/4' },
      { label: '估算时长', value: fmtDuration(durationSeconds) },
    ],
    sections:
      trackNames.length > 0
        ? [
            {
              title: '轨道名称',
              columns: ['轨号', '名称'],
              rows: trackNames.map((n, i) => [`${i + 1}`, n]),
            },
          ]
        : [],
    midi: {
      ppq,
      durationTicks: Math.max(1, maxTick),
      bpm,
      timeSignature,
      trackNames,
      notes,
      totalNotes: notes.length,
    },
  }
}

type BencodeNode =
  | { readonly type: 'bytes'; readonly start: number; readonly end: number }
  | { readonly type: 'int'; readonly value: number }
  | { readonly type: 'list'; readonly items: readonly BencodeNode[] }
  | {
      readonly type: 'dict'
      readonly entries: ReadonlyMap<string, BencodeNode>
      readonly start: number
      readonly end: number
    }

function parseBencode(bytes: Uint8Array): BencodeNode {
  const cursor = { pos: 0 }
  const readNode = (depth: number): BencodeNode => {
    if (depth > 64) throw new Error('种子文件嵌套层级过深，无法解析')
    const start = cursor.pos
    const mark = bytes[start]
    if (mark === undefined) throw new Error('种子文件不完整（数据意外结束）')
    if (mark === 0x69) {
      const end = bytes.indexOf(0x65, start + 1)
      if (end < 0) throw new Error('种子文件整数未闭合')
      const raw = utf8.decode(bytes.subarray(start + 1, end))
      if (!/^-?(0|[1-9]\d*)$/.test(raw)) throw new Error('种子文件整数格式损坏')
      const value = Number(raw)
      if (!Number.isSafeInteger(value)) throw new Error('种子文件整数超出安全范围')
      cursor.pos = end + 1
      return { type: 'int', value }
    }
    if (mark === 0x6c) {
      cursor.pos = start + 1
      const items: BencodeNode[] = []
      while (bytes[cursor.pos] !== 0x65) {
        if (cursor.pos >= bytes.length) throw new Error('种子文件列表未闭合')
        if (items.length >= 50000) throw new Error('种子文件列表过长，已停止解析')
        items.push(readNode(depth + 1))
      }
      cursor.pos += 1
      return { type: 'list', items }
    }
    if (mark === 0x64) {
      cursor.pos = start + 1
      const entries = new Map<string, BencodeNode>()
      while (bytes[cursor.pos] !== 0x65) {
        if (cursor.pos >= bytes.length) throw new Error('种子文件字典未闭合')
        if (entries.size >= 50000) throw new Error('种子文件字典过大，已停止解析')
        const keyNode = readNode(depth + 1)
        if (keyNode.type !== 'bytes') throw new Error('种子文件字典键必须是字符串')
        const key = utf8.decode(bytes.subarray(keyNode.start, keyNode.end))
        entries.set(key, readNode(depth + 1))
      }
      cursor.pos += 1
      return { type: 'dict', entries, start, end: cursor.pos }
    }
    if (mark >= 0x30 && mark <= 0x39) {
      const colon = bytes.indexOf(0x3a, start)
      if (colon < 0 || colon - start > 16) throw new Error('种子文件字符串长度损坏')
      const lenText = utf8.decode(bytes.subarray(start, colon))
      if (!/^\d+$/.test(lenText)) throw new Error('种子文件字符串长度损坏')
      const len = Number(lenText)
      if (!Number.isSafeInteger(len)) throw new Error('种子文件字符串长度超出安全范围')
      const dataStart = colon + 1
      const dataEnd = dataStart + len
      if (dataEnd > bytes.length) throw new Error('种子文件字符串内容已被截断')
      cursor.pos = dataEnd
      return { type: 'bytes', start: dataStart, end: dataEnd }
    }
    throw new Error('种子文件包含无法识别的 bencode 标记')
  }
  const root = readNode(0)
  if (cursor.pos !== bytes.length) throw new Error('种子文件末尾存在多余数据')
  return root
}

function bencodeText(bytes: Uint8Array, node: BencodeNode | undefined): string | null {
  if (!node || node.type !== 'bytes') return null
  return utf8.decode(bytes.subarray(node.start, node.end))
}

function bencodeInt(node: BencodeNode | undefined): number | null {
  return node?.type === 'int' ? node.value : null
}

function torrentTrackerList(bytes: Uint8Array, root: ReadonlyMap<string, BencodeNode>): string[] {
  const found: string[] = []
  const add = (value: string | null): void => {
    const trimmed = value?.trim()
    if (trimmed && !found.includes(trimmed)) found.push(trimmed)
  }
  add(bencodeText(bytes, root.get('announce')))
  const list = root.get('announce-list')
  if (list?.type === 'list') {
    for (const tier of list.items) {
      if (tier.type === 'list') {
        for (const item of tier.items) add(bencodeText(bytes, item))
      } else {
        add(bencodeText(bytes, tier))
      }
    }
  }
  return found
}

async function parseTorrent(bytes: Uint8Array): Promise<InspectResult> {
  const rootNode = parseBencode(bytes)
  if (rootNode.type !== 'dict') throw new Error('不是有效的种子文件（顶层必须是字典）')
  const infoNode = rootNode.entries.get('info')
  if (!infoNode || infoNode.type !== 'dict') throw new Error('种子文件缺少 info 字典')
  const info = infoNode.entries
  const name =
    bencodeText(bytes, info.get('name.utf-8')) ??
    bencodeText(bytes, info.get('name')) ??
    '未命名种子'
  const pieceLength = bencodeInt(info.get('piece length')) ?? 0
  const piecesNode = info.get('pieces')
  const pieceCount =
    piecesNode?.type === 'bytes' ? Math.floor((piecesNode.end - piecesNode.start) / 20) : 0
  const files: Array<{ path: string; size: number }> = []
  const filesNode = info.get('files')
  if (filesNode?.type === 'list') {
    for (const item of filesNode.items) {
      if (item.type !== 'dict') continue
      const size = Math.max(0, bencodeInt(item.entries.get('length')) ?? 0)
      const pathNode = item.entries.get('path.utf-8') ?? item.entries.get('path')
      const segments: string[] = []
      if (pathNode?.type === 'list') {
        for (const segment of pathNode.items) {
          const part = bencodeText(bytes, segment)
          if (part) segments.push(part)
        }
      }
      files.push({ path: segments.join('/') || '(未命名文件)', size })
    }
  } else {
    files.push({ path: name, size: Math.max(0, bencodeInt(info.get('length')) ?? 0) })
  }
  const totalSize = files.reduce((sum, file) => sum + file.size, 0)
  const trackers = torrentTrackerList(bytes, rootNode.entries)
  const createdBy = bencodeText(bytes, rootNode.entries.get('created by'))
  const creationDate = bencodeInt(rootNode.entries.get('creation date'))
  let createdText = ''
  if (creationDate && creationDate > 0) {
    try {
      createdText = new Intl.DateTimeFormat('zh-CN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(creationDate * 1000))
    } catch {
      createdText = ''
    }
  }
  let infoHash = ''
  try {
    const digest = await globalThis.crypto.subtle.digest(
      'SHA-1',
      bytes.slice(infoNode.start, infoNode.end) as BufferSource,
    )
    infoHash = [...new Uint8Array(digest)]
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
  } catch {
    infoHash = ''
  }
  const isPrivate = bencodeInt(info.get('private')) === 1
  const fields: InspectField[] = [
    { label: '名称', value: name },
    { label: '总大小', value: fmtBytes(totalSize) },
    { label: '文件数', value: String(files.length) },
    { label: 'Info Hash (SHA-1)', value: infoHash || '当前环境无法计算' },
    { label: '分块大小', value: pieceLength > 0 ? fmtBytes(pieceLength) : '未声明' },
    { label: '分块数', value: String(pieceCount) },
    { label: '私有种子', value: isPrivate ? '是（仅限私有 Tracker）' : '否' },
    { label: 'Tracker 数', value: String(trackers.length) },
  ]
  if (createdBy) fields.push({ label: '创建程序', value: createdBy })
  if (createdText) fields.push({ label: '创建时间', value: createdText })
  fields.push({ label: '种子文件大小', value: fmtBytes(bytes.length) })
  if (files.length > 200) {
    fields.push({ label: '文件清单', value: `仅展示前 200 项，共 ${files.length} 个文件` })
  }
  const sections: InspectSection[] = []
  if (trackers.length > 0) {
    sections.push({
      title: 'Tracker 服务器',
      columns: ['序号', '地址'],
      rows: trackers.map((tracker, index) => [`${index + 1}`, tracker]),
    })
  }
  if (files.length > 0) {
    sections.push({
      title: '文件清单',
      columns: ['序号', '路径', '大小'],
      rows: files
        .slice(0, 200)
        .map((file, index) => [`${index + 1}`, file.path, fmtBytes(file.size)]),
    })
  }
  return {
    kind: 'torrent',
    title: 'BitTorrent 种子',
    subtitle: `只读解析种子元数据（不下载、不联网）：${files.length} 个文件，共 ${fmtBytes(totalSize)}`,
    fields,
    sections,
  }
}

/** 按扩展名分发到对应的高级格式解析器。 */
export async function inspectAdvancedFormat(
  ext: string,
  bytes: Uint8Array,
  password?: string,
): Promise<InspectResult> {
  switch (ext) {
    case 'exr':
      return parseExr(bytes)
    case 'jp2':
    case 'j2k':
    case 'jpf':
    case 'jpx':
    case 'jpm':
      return parseJp2(bytes)
    case 'jxl':
      return parseJxl(bytes)
    case 'chm':
      return parseChm(bytes)
    case 'djvu':
    case 'djv':
      return parseDjvu(bytes)
    case 'wpd':
      return parseWpd(bytes, password)
    case 'hwp':
    case 'hwt':
      return parseHwp(bytes)
    case 'dmg':
      return parseDmg(bytes)
    case 'wma':
      return parseWma(bytes)
    case 'ape':
      return parseApe(bytes)
    case 'amr':
      return parseAmr(bytes)
    case 'mka':
      return parseMka(bytes)
    case 'mid':
    case 'midi':
    case 'rmi':
    case 'kar':
      return parseMidiInspection(bytes)
    case 'torrent':
      return parseTorrent(bytes)
    default:
      throw new Error(`未注册的高级格式:${ext}`)
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
