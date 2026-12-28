// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { B10 } from './batch10-fixtures'
import { openArchive } from '../archive-reader'
import { readAvroTable, readOrcMetadata, readParquetTable, datasetKindOf } from '../dataset-reader'
import { extractEotFont, extractFirstTtcFont } from '../font-collection'
import { inspectAdvancedFormat } from '../format-inspect'
import { readSqliteDatabase } from '../sqlite-reader'
import { decompressBzip2Bytes, decompressXzBytes, decompressZstdBytes } from '../stream-decompress'

function bytesOf(key: keyof typeof B10): Uint8Array {
  const raw = atob(B10[key])
  const out = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}
function textOf(bytes: Uint8Array): string {
  return new TextDecoder('utf-8').decode(bytes)
}
function fieldValue(
  result: Awaited<ReturnType<typeof inspectAdvancedFormat>>,
  label: string,
): string {
  const hit = result.fields.find((f) => f.label === label)
  return hit?.value ?? ''
}

describe('第十批:单文件压缩流(xz / bzip2 / zstd)', () => {
  it('三种流解压结果与原始 UTF-8 文本完全一致', async () => {
    const expected = textOf(bytesOf('hello_txt'))
    expect(textOf(await decompressXzBytes(bytesOf('hello_xz')))).toBe(expected)
    expect(textOf(decompressBzip2Bytes(bytesOf('hello_bz2')))).toBe(expected)
    expect(textOf(decompressZstdBytes(bytesOf('hello_zst')))).toBe(expected)
    expect(expected).toContain('智汇AI')
  })

  it('bzip2 解码能处理多块长文本(霍夫曼/MTF/RLE/BWT 全链路)', () => {
    // 夹具为 Python bz2 压缩的真实数据;重复拼接多段保证跨块运行
    const decoded = textOf(decompressBzip2Bytes(bytesOf('hello_bz2')))
    expect(decoded.split('\n').filter(Boolean).length).toBeGreaterThanOrEqual(2)
    expect(decoded).toContain('bzip2')
  })

  it('压缩归档自动识别内部 TAR 并列出目录', async () => {
    for (const [kind, key] of [
      ['xz', 'tar_xz'],
      ['bz2', 'tar_bz2'],
      ['zst', 'tar_zst'],
    ] as const) {
      const listing = await openArchive(kind, bytesOf(key), `bundle.tar.${kind}`)
      const names = listing.entries.map((e) => e.path)
      expect(names, key).toContain('docs/note.txt')
      expect(names, key).toContain('top.txt')
      expect(textOf(await listing.read('docs/note.txt'))).toContain('tar 压缩归档')
    }
  })

  it('单文件流还原出带后缀的内部文件名,可直接读文本', async () => {
    for (const [kind, key] of [
      ['xz', 'hello_xz'],
      ['bz2', 'hello_bz2'],
      ['zst', 'hello_zst'],
    ] as const) {
      const listing = await openArchive(kind, bytesOf(key), `hello.txt.${kind}`)
      expect(listing.entries.map((e) => e.path)).toEqual(['hello.txt'])
      expect(textOf(await listing.read('hello.txt'))).toContain('智汇AI')
    }
  })
})

describe('第十批:7z 与 RPM 归档', () => {
  it('7z 可列出目录并直读未压缩(COPY)条目', async () => {
    const listing = await openArchive('7z', bytesOf('store_7z'), 'store.7z')
    const names = listing.entries.map((e) => e.path)
    expect(names).toContain('hello.txt')
    expect(names).toContain('docs/readme.txt')
    expect(textOf(await listing.read('hello.txt'))).toContain('7z 存储模式直读成功')
    expect(textOf(await listing.read('docs/readme.txt'))).toContain('7z COPY 条目正文读取成功')
  })

  it('7z 压缩条目(LZMA/LZMA2)能浏览目录并给出下载解压提示', async () => {
    const listing = await openArchive('7z', bytesOf('bundle_7z'), 'bundle.7z')
    const names = listing.entries.map((e) => e.path)
    expect(names).toContain('docs/note.txt')
    expect(names).toContain('top.txt')
    expect(listing.note ?? '').toContain('7z')
    await expect(listing.read('docs/note.txt')).rejects.toThrow()
  })

  it('RPM 解出载荷 CPIO 并读取包内说明文档', async () => {
    const listing = await openArchive('rpm', bytesOf('rpm'), 'demo.rpm')
    const names = listing.entries.map((e) => e.path)
    expect(names).toContain('usr/share/doc/hello.txt')
    expect(textOf(await listing.read('usr/share/doc/hello.txt'))).toContain('RPM 软件包')
    expect(listing.note ?? '').toContain('RPM')
  })
})

describe('第十批:SQLite 数据库只读浏览器', () => {
  it('解析页信息、表清单并读取多类型行', () => {
    const db = readSqliteDatabase(bytesOf('sqlite'))
    expect(db.pageSize).toBe(512)
    expect(db.encoding).toBe('UTF-8')
    expect(db.tables.map((t) => t.name)).toContain('projects')
    expect(db.tables.map((t) => t.name)).toContain('blobs')
    const table = db.readTable('projects')
    expect(table.columns).toEqual(['id', 'name', 'stars', 'ratio', 'active'])
    expect(table.rows).toHaveLength(5)
    expect(table.rows[0]?.[0]).toBe(1)
    expect(table.rows[0]?.[1]).toBe('智汇AI 桌面端')
    expect(table.rows[0]?.[2]).toBe(1280)
    expect(table.rows[0]?.[3]).toBeCloseTo(4.9)
    expect(table.rows[3]?.[4]).toBe(0)
  })

  it('能跨溢出页读回大 BLOB', () => {
    const db = readSqliteDatabase(bytesOf('sqlite'))
    const blobs = db.readTable('blobs')
    expect(blobs.rows).toHaveLength(1)
    const payload = blobs.rows[0]?.[2]
    expect(payload).toBeInstanceOf(Uint8Array)
    expect((payload as Uint8Array).length).toBe(1536)
    expect((payload as Uint8Array)[0]).toBe(0)
    expect((payload as Uint8Array)[255]).toBe(255)
  })

  it('拒绝非 SQLite 字节', () => {
    expect(() => readSqliteDatabase(new Uint8Array([1, 2, 3]))).toThrow()
  })
})

describe('第十批:Parquet / Avro / ORC 数据集', () => {
  it('datasetKindOf 识别三种扩展名', () => {
    expect(datasetKindOf('parquet')).toBe('parquet')
    expect(datasetKindOf('avro')).toBe('avro')
    expect(datasetKindOf('orc')).toBe('orc')
    expect(datasetKindOf('csv')).toBeNull()
  })

  it('Parquet 读取列名与全部行', async () => {
    const table = await readParquetTable(bytesOf('parquet'))
    expect(table.columns).toEqual(['id', 'name', 'score', 'active'])
    expect(table.rows).toHaveLength(5)
    expect(table.rows[0]?.[1]).toBe('智汇AI 桌面端')
    expect(table.rows[0]?.[3]).toBe(true)
    expect(table.rows[3]?.[3]).toBe(false)
  })

  it('Avro OCF 支持 deflate 与 null 两种编码', async () => {
    for (const key of ['avro', 'avro_null'] as const) {
      const table = await readAvroTable(bytesOf(key))
      expect(table.columns, key).toEqual(['id', 'name', 'score', 'active'])
      expect(table.rows, key).toHaveLength(4)
      expect(table.rows[1]?.[1], key).toBe('格式预览中心')
      expect(table.rows[3]?.[3], key).toBe(false)
    }
  })

  it('ORC 读取列结构与总行数元数据', async () => {
    const table = await readOrcMetadata(bytesOf('orc'))
    expect(table.metadataOnly).toBe(true)
    expect(table.totalRows).toBe(4)
    expect(table.columns).toEqual(['id', 'name', 'score', 'active'])
    expect(table.note ?? '').toContain('ORC')
  })
})

describe('第十批:高级格式信息卡(EXR/JP2/JXL/CHM/DjVu/WPD/HWP/DMG/WMA/APE/AMR/MKA/MIDI)', () => {
  it('EXR 解析画面尺寸、压缩与通道表', async () => {
    const result = await inspectAdvancedFormat('exr', bytesOf('exr'))
    expect(result.kind).toBe('exr')
    expect(fieldValue(result, '画面尺寸')).toBe('1280 × 720 像素')
    expect(fieldValue(result, '压缩方式')).toContain('ZIP')
    expect(result.sections[0]?.rows.map((r) => r[0])).toEqual(['R', 'G', 'B', 'A'])
  })

  it('JP2/J2K/JXL 解析尺寸、分量与容器类型', async () => {
    const jp2 = await inspectAdvancedFormat('jp2', bytesOf('jp2'))
    expect(fieldValue(jp2, '图像尺寸')).toBe('1280 × 720 像素')
    expect(fieldValue(jp2, '分量/位深')).toContain('3 个分量')
    const j2k = await inspectAdvancedFormat('j2k', bytesOf('j2k'))
    expect(fieldValue(j2k, '图像尺寸')).toBe('1280 × 720 像素')
    expect(fieldValue(j2k, '容器形态')).toContain('裸码流')
    const jxl = await inspectAdvancedFormat('jxl', bytesOf('jxl'))
    expect(fieldValue(jxl, '兼容品牌')).toBe('jxl ')
    expect(fieldValue(jxl, '码流数据块')).toContain('128')
  })

  it('CHM / DjVu / WPD 解析头部元数据', async () => {
    const chm = await inspectAdvancedFormat('chm', bytesOf('chm'))
    expect(fieldValue(chm, '格式版本')).toBe('ITSF v3')
    expect(fieldValue(chm, '目录块大小')).toBe('4096 字节')
    const djvu = await inspectAdvancedFormat('djvu', bytesOf('djvu'))
    expect(fieldValue(djvu, '页面尺寸')).toBe('1240 × 1754 像素')
    expect(fieldValue(djvu, '分辨率')).toBe('300 DPI')
    const wpd = await inspectAdvancedFormat('wpd', bytesOf('wpd'))
    expect(fieldValue(wpd, '文件标识')).toContain('WPC')
    expect(fieldValue(wpd, '版本字节')).toBe('0x03')
  })

  it('HWP 5 解包 CFB 并提取 Section0 正文', async () => {
    const result = await inspectAdvancedFormat('hwp', bytesOf('hwp'))
    expect(fieldValue(result, '格式版本')).toBe('5.0.0.0')
    expect(fieldValue(result, '内部流数量')).toBe('2')
    expect(result.sections[0]?.rows[0]?.[0]).toContain('HWP 韩文文字处理文档正文解析成功')
  })

  it('DMG 解析 koly 尾部、数据区与 blkx 数量', async () => {
    const result = await inspectAdvancedFormat('dmg', bytesOf('dmg'))
    expect(fieldValue(result, 'UDIF 版本')).toBe('4')
    expect(fieldValue(result, '分卷')).toBe('1 / 1')
    expect(fieldValue(result, '属性表')).toContain('2 个块描述')
  })

  it('WMA / APE / AMR / MKA 解析媒体参数', async () => {
    const wma = await inspectAdvancedFormat('wma', bytesOf('wma'))
    expect(fieldValue(wma, '媒体时长')).toBe('4:05')
    expect(fieldValue(wma, '最大码率')).toBe('320 kbps')
    const ape = await inspectAdvancedFormat('ape', bytesOf('ape'))
    expect(fieldValue(ape, '音频参数')).toContain('2 声道 · 44100 Hz · 16 位')
    const amr = await inspectAdvancedFormat('amr', bytesOf('amr'))
    expect(fieldValue(amr, '音频帧数')).toBe('150 帧')
    expect(fieldValue(amr, '估算时长')).toBe('0:03')
    const mka = await inspectAdvancedFormat('mka', bytesOf('mka'))
    expect(fieldValue(mka, '时长')).toBe('3:00')
    expect(mka.sections[0]?.rows[0]).toEqual(['A_AAC', '48000 Hz', '2 声道'])
  })

  it('MIDI 与 RMID 解析音符并生成钢琴卷帘数据', async () => {
    for (const key of ['mid', 'rmi'] as const) {
      const result = await inspectAdvancedFormat(key, bytesOf(key))
      expect(fieldValue(result, 'SMF 格式'), key).toBe('Format 1')
      expect(fieldValue(result, '音符数量'), key).toBe('8')
      expect(fieldValue(result, '速度'), key).toBe('120 BPM')
      expect(fieldValue(result, '拍号'), key).toBe('4/4')
      expect(result.midi?.notes).toHaveLength(8)
      expect(result.midi?.trackNames).toContain('钢琴')
      expect(result.sections[0]?.rows[0]?.[1]).toBe('钢琴')
    }
  })

  it('损坏输入抛出可读错误', async () => {
    await expect(inspectAdvancedFormat('exr', new Uint8Array([1, 2, 3]))).rejects.toThrow()
    await expect(inspectAdvancedFormat('mid', new Uint8Array([1, 2, 3]))).rejects.toThrow()
  })
})

describe('第十批:字体集合 TTC/OTC 与 EOT 还原为 SFNT', () => {
  function buildSfnt(): Uint8Array {
    // 合成最小 SFNT(head + cmap 两张表),用于验证抽取/重排/校验和重算
    const head = new Uint8Array(54)
    const cmap = new Uint8Array(12)
    cmap.set([0, 0, 0, 1, 0, 0, 0, 12, 0, 0, 0, 0])
    const numTables = 2
    const dirEnd = 12 + numTables * 16
    const total = dirEnd + 56 + 12
    const out = new Uint8Array(total)
    out.set([0, 1, 0, 0, 0, numTables, 0, 0, 0, 0, 0, 0])
    const dv = new DataView(out.buffer)
    const writeRecord = (i: number, tag: string, offset: number, length: number) => {
      for (let k = 0; k < 4; k++) out[12 + i * 16 + k] = tag.charCodeAt(k)
      dv.setUint32(12 + i * 16 + 8, offset, false)
      dv.setUint32(12 + i * 16 + 12, length, false)
    }
    writeRecord(0, 'cmap', dirEnd, 12)
    writeRecord(1, 'head', dirEnd + 12, 54)
    out.set(cmap, dirEnd)
    out.set(head, dirEnd + 12)
    return out
  }

  it('TTC 抽出首个子字体并重算 head.checkSumAdjustment', () => {
    const sfnt = buildSfnt()
    const ttc = new Uint8Array(16 + sfnt.length)
    ttc.set([0x74, 0x74, 0x63, 0x66, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 16])
    ttc.set(sfnt, 16)
    const extracted = extractFirstTtcFont(ttc)
    expect(Array.from(extracted.subarray(0, 4))).toEqual([0, 1, 0, 0])
    expect(extracted.length).toBe(sfnt.length)
    // 重算后整文件校验和必须回到 0xB1B0AFBA
    let sum = 0
    for (let i = 0; i < extracted.length; i += 4) {
      const word =
        (((extracted[i] ?? 0) << 24) |
          ((extracted[i + 1] ?? 0) << 16) |
          ((extracted[i + 2] ?? 0) << 8) |
          (extracted[i + 3] ?? 0)) >>>
        0
      sum = (sum + word) >>> 0
    }
    expect(sum).toBe(0xb1b0afba)
  })

  it('EOT v2 可变名称段后正确取出内嵌 TTF 字节', () => {
    const sfnt = buildSfnt()
    const names = ['DemoFamily', 'Regular', 'Version 1.0', 'Demo Family'].flatMap((s) => {
      const encoded = new TextEncoder().encode(`${s}\0`)
      const utf16 = new Uint8Array(encoded.length * 2)
      for (let i = 0; i < encoded.length; i++) utf16[i * 2] = encoded[i] ?? 0
      const out = new Uint8Array(2 + utf16.length + 2)
      new DataView(out.buffer).setUint16(0, utf16.length, true)
      out.set(utf16, 2)
      return Array.from(out)
    })
    const root = [0, 0]
    const padding = [0, 0]
    const header = new Uint8Array(80)
    const hv = new DataView(header.buffer)
    hv.setUint32(0, 80 + padding.length + names.length + root.length + sfnt.length, true)
    hv.setUint32(4, sfnt.length, true)
    hv.setUint32(8, 0x00020001, true)
    hv.setUint32(28, 400, true)
    hv.setUint16(34, 0x504c, true)
    const eot = new Uint8Array(80 + padding.length + names.length + root.length + sfnt.length)
    eot.set(header, 0)
    eot.set(padding, 80)
    eot.set(names, 82)
    eot.set(root, 82 + names.length)
    eot.set(sfnt, 82 + names.length + root.length)
    const extracted = extractEotFont(eot)
    expect(extracted.length).toBe(sfnt.length)
    expect(Array.from(extracted.subarray(0, 4))).toEqual([0, 1, 0, 0])
  })
})
