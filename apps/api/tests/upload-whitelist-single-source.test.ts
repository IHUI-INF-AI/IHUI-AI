// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 上传白名单"单一真源"回归锁(2026-10-28 立)。
 *
 * 背景:本仓存在两套上传白名单 ——
 *   - `utils/file-type-validator.ts` 的 EXT_MIME_MAP(工具函数 validateUploadFile,
 *     files / file-version / users / v1-public / workspace 五个路由在用)
 *   - `plugins/upload-scanner.ts` 的 DEFAULT_ALLOWED_EXTS(preHandler,
 *     routes/oss.ts 在用)
 * 两者长期漂移(scanner 独有 bmp/ogg/mp4/webm/mov,validator 独有 zip/aac),
 * 违反 AGENTS.md §0.6「同类判据/清单全仓只许一份」。现收敛为 validator 单源、
 * scanner 派生。本文件守四件事:
 *   1) 两套集合必须逐项相等(scanner 只能是 validator 的派生);
 *   2) 并集里每个扩展名都必须有 canonical MIME + 真实魔数判据,
 *      无魔数的纯文本类型必须在 EXEMPT 表里显式列出(不许静默漏);
 *   3) 既有 5 个路由实际在用的扩展名一个都不能少(缩了就是线上回退);
 *   4) 危险类型(svg/html/js/exe)不得被顺手加进白名单。
 */
import { describe, expect, it } from 'vitest'

import {
  ALLOWED_EXTENSIONS,
  checkMagicNumber,
  getCanonicalMime,
  normalizeMultipartMime,
  validateUploadFile,
} from '../src/utils/file-type-validator.js'
import { DEFAULT_ALLOWED_EXTS, scanFileBuffer } from '../src/plugins/upload-scanner.js'

/** 构造 MP4 系容器头:4 字节 box size + 'ftyp' + 4 字节 brand + 4 字节 minor version。 */
function ftypBox(brand: string): Buffer {
  const buf = Buffer.alloc(16)
  buf.writeUInt32BE(16, 0)
  buf.write('ftyp', 4, 'latin1')
  buf.write(brand, 8, 'latin1')
  return buf
}

/**
 * 无固定魔数的纯文本类型 —— 必须显式豁免,不许靠"忘了写 case 就返回 false/true"蒙混。
 * txt/csv 的 checkMagicNumber 语义是"无需校验,直接放行"(见实现注释)。
 *
 * 2026-11-03(票 S1 ③桶)追加:
 *   · tsv —— apps/web/src/lib/file-preview-attachment.ts:94 已把 tsv 当 csv 同族分隔符表格,
 *     IANA 规范 text/tab-separated-values 无容器头;
 *   · json —— apps/ai-service/app/tools/document_tools.py:341 走 json.loads(读全文再校验),
 *     RFC 8259 未定义容器头。
 * 两者与 txt/csv/md 同族 ⇒ 显式进本豁免数组,由下面「需要魔数判据的扩展名清单与正样本表逐项对齐」
 * 那条牙拦"加了白名单忘了登记豁免"的静默漏。
 */
const MAGIC_EXEMPT: readonly string[] = [
  'txt',
  'csv',
  'md',
  'markdown',
  'text',
  'tsv',
  'json',
  // 2026-12-26 多维表格：.ibase 是统一办公自有的 JSON 结构化文本文件，无容器头。
  'ibase',
  // 2026-12-29 统一办公新增纯文本格式：imind 思维导图 / iboard 白板均为 JSON/文本结构，无固定容器头。
  'imind',
  'iboard',
  // 2026-12-27 画布文件互通：统一文件查看器已支持的纯文本/数据/邮件档，无固定容器头。
  'jsonl',
  'log',
  'yaml',
  'yml',
  'xml',
  'toml',
  'ini',
  'cfg',
  'conf',
  'jsonc',
  'json5',
  'srt',
  'vtt',
  'lrc',
  'tex',
  'bib',
  'rst',
  'adoc',
  'diff',
  'patch',
  'mdx',
  'ipynb',
  'nfo',
  'eml',
  'gltf',
  'obj',
]

/** 每个需要魔数判据的扩展名的正样本(必须与"并集 - MAGIC_EXEMPT"逐项对齐)。 */
const MAGIC_FIXTURES: Record<string, Buffer> = {
  jpg: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]),
  jpeg: Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x10]),
  png: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]),
  gif: Buffer.from('GIF89a', 'latin1'),
  webp: Buffer.concat([
    Buffer.from('RIFF', 'latin1'),
    Buffer.from([0x24, 0x00, 0x00, 0x00]),
    Buffer.from('WEBP', 'latin1'),
  ]),
  bmp: Buffer.concat([Buffer.from('BM', 'latin1'), Buffer.alloc(14)]),
  pdf: Buffer.from('%PDF-1.7\n', 'latin1'),
  zip: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
  docx: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
  xlsx: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
  pptx: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
  odt: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
  // 2026-11-03(票 S1 ③桶):OpenDocument 演示/表格与 odt 同 ZIP 容器族 ⇒ 归 checkMagicNumber
  // 的 ZIP 分支;正样本与 odt/epub 同形(PK\x03\x04 前四字节)。
  odp: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
  ods: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
  epub: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
  doc: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
  xls: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
  ppt: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
  // 2026-12-27 Outlook MSG 邮件与 legacy Office 同 OLE2 复合文档容器头
  msg: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
  rtf: Buffer.from('{\\rtf1\\ansi', 'latin1'),
  m4a: ftypBox('M4A '),
  mp4: ftypBox('isom'),
  mov: ftypBox('qt  '),
  mp3: Buffer.from('ID3\x03\x00', 'latin1'),
  wav: Buffer.concat([
    Buffer.from('RIFF', 'latin1'),
    Buffer.from([0x24, 0x00, 0x00, 0x00]),
    Buffer.from('WAVE', 'latin1'),
  ]),
  aac: Buffer.from([0xff, 0xf1, 0x50, 0x80]),
  ogg: Buffer.from('OggS\x00\x02', 'latin1'),
  // 2026-11-04(格式对账尺 ③ 桶收口):flac 正样本 = 首四字节 'fLaC' 流标记(RFC 8258 §10.1)
  flac: Buffer.from('fLaC\x00\x00', 'latin1'),
  opus: Buffer.from('OggS\x00\x02', 'latin1'),
  oga: Buffer.from('OggS\x00\x02', 'latin1'),
  webm: Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x01, 0x00]),
  weba: Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x01, 0x00]),
  // 2026-11-04(同上):m4v 与 m4a/mp4 同 MP4 容器,brand 位为 'M4V '
  m4v: ftypBox('M4V '),
  // 2026-12-27 画布文件互通:统一文件查看器已支持的图片/归档/3D/字体正样本。
  avif: Buffer.from('\x00\x00\x00\x1cftypavif\x00\x00\x00\x00', 'latin1'),
  ico: Buffer.from([0x00, 0x00, 0x01, 0x00, 0x01, 0x00]),
  tar: (() => {
    const b = Buffer.alloc(512)
    b.write('ustar', 257, 'latin1')
    return b
  })(),
  tgz: Buffer.from([0x1f, 0x8b, 0x08, 0x00]),
  gz: Buffer.from([0x1f, 0x8b, 0x08, 0x00]),
  glb: Buffer.from('glTF\x02\x00\x00\x00', 'latin1'),
  stl: Buffer.from('solid canvas-file\n', 'latin1'),
  ply: Buffer.from('ply\nformat ascii 1.0\n', 'latin1'),
  dae: Buffer.from(
    '<?xml version="1.0"?><COLLADA xmlns="http://www.collada.org/2005/11/COLLADASchema"></COLLADA>',
    'utf8',
  ),
  fbx: Buffer.from('Kaydara FBX Binary  \x00\x1a\x00', 'latin1'),
  amf: Buffer.from('<?xml version="1.0"?><amf unit="millimeter"></amf>', 'utf8'),
  wrl: Buffer.from('#VRML V2.0 utf8\n', 'latin1'),
  vrml: Buffer.from('#VRML V2.0 utf8\n', 'latin1'),
  ttf: Buffer.from([0x00, 0x01, 0x00, 0x00, 0x00]),
  otf: Buffer.from('OTTO\x00\x0c\x00\x80', 'latin1'),
  woff: Buffer.from('wOFF\x00\x01\x00\x00', 'latin1'),
  woff2: Buffer.from('wOF2\x00\x01\x00\x00', 'latin1'),
  // 第十档新格式(与 src/utils/__tests__/tier10-upload-formats.test.ts 同源样本)
  pages: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
  numbers: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
  key: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
  xps: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
  oxps: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
  ofd: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
  xlsb: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
  '7z': Buffer.from([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c, 0x00, 0x04]),
  rar: Buffer.from([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00]),
  cab: Buffer.from('MSCF\0\0\0\0', 'latin1'),
  xz: Buffer.from([0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00, 0x00]),
  txz: Buffer.from([0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00, 0x00]),
  bz2: Buffer.from('BZh91AY&SY', 'latin1'),
  tbz: Buffer.from('BZh91AY&SY', 'latin1'),
  tbz2: Buffer.from('BZh91AY&SY', 'latin1'),
  zst: Buffer.from([0x28, 0xb5, 0x2f, 0xfd, 0x00]),
  tzst: Buffer.from([0x28, 0xb5, 0x2f, 0xfd, 0x00]),
  cpio: Buffer.from('07070100000000', 'latin1'),
  ar: Buffer.from('!<arch>\ndebian-binary', 'latin1'),
  deb: Buffer.from('!<arch>\ndebian-binary', 'latin1'),
  rpm: Buffer.from([0xed, 0xab, 0xee, 0xdb, 0x03, 0x00]),
  wpd: Buffer.from([0xff, 0x57, 0x50, 0x43, 0x0e]),
  chm: Buffer.from('ITSF\0\0\0\0', 'latin1'),
  djvu: Buffer.from('AT&TFORM\0\0\0\0', 'latin1'),
  djv: Buffer.from('AT&TFORM\0\0\0\0', 'latin1'),
  hwp: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0x00]),
  hwt: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0x00]),
  mid: Buffer.from('MThd\0\0\0\x06', 'latin1'),
  midi: Buffer.from('MThd\0\0\0\x06', 'latin1'),
  kar: Buffer.from('MThd\0\0\0\x06', 'latin1'),
  rmi: Buffer.from('RIFF\0\0\0\0RMID', 'latin1'),
  ics: Buffer.from('BEGIN:VCALENDAR\r\nEND:VCALENDAR', 'utf8'),
  ical: Buffer.from('BEGIN:VCALENDAR\r\nEND:VCALENDAR', 'utf8'),
  torrent: Buffer.from('d8:announce4:infod4:name4:testee', 'latin1'),
  tif: Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00]),
  tiff: Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00]),
  psd: Buffer.from('8BPS\0\x01\0\0', 'latin1'),
  psb: Buffer.from('8BPS\0\x01\0\0', 'latin1'),
  heic: Buffer.from('\0\0\0\x18ftypheic\0\0\0\0', 'latin1'),
  heif: Buffer.from('\0\0\0\x18ftypheic\0\0\0\0', 'latin1'),
  jp2: Buffer.from([0x00, 0x00, 0x00, 0x0c, 0x6a, 0x50, 0x20, 0x20, 0x0d, 0x0a, 0x87, 0x0a]),
  j2k: Buffer.from([0x00, 0x00, 0x00, 0x0c, 0x6a, 0x50, 0x20, 0x20, 0x0d, 0x0a, 0x87, 0x0a]),
  jpf: Buffer.from([0x00, 0x00, 0x00, 0x0c, 0x6a, 0x50, 0x20, 0x20, 0x0d, 0x0a, 0x87, 0x0a]),
  jpx: Buffer.from([0x00, 0x00, 0x00, 0x0c, 0x6a, 0x50, 0x20, 0x20, 0x0d, 0x0a, 0x87, 0x0a]),
  jpm: Buffer.from([0x00, 0x00, 0x00, 0x0c, 0x6a, 0x50, 0x20, 0x20, 0x0d, 0x0a, 0x87, 0x0a]),
  jxl: Buffer.from([0xff, 0x0a, 0x00, 0x00]),
  exr: Buffer.from([0x76, 0x2f, 0x31, 0x01, 0x02, 0x00, 0x00, 0x00]),
  sqlite: Buffer.from('SQLite format 3\0', 'latin1'),
  sqlite3: Buffer.from('SQLite format 3\0', 'latin1'),
  db: Buffer.from('SQLite format 3\0', 'latin1'),
  parquet: Buffer.from('PAR1\0\0\0\0', 'latin1'),
  avro: Buffer.from([0x4f, 0x62, 0x6a, 0x01, 0x02]),
  orc: Buffer.from('ORC\0', 'latin1'),
  ttc: Buffer.from('ttcf\0\x01\0\0', 'latin1'),
  otc: Buffer.from('ttcf\0\x01\0\0', 'latin1'),
  eot: (() => {
    const b = Buffer.alloc(36, 0)
    b[34] = 0x4c
    b[35] = 0x50
    return b
  })(),
  amr: Buffer.from('#!AMR\n\0\0', 'latin1'),
  wv: Buffer.from('wvpk\0\0\0\0', 'latin1'),
  mpc: Buffer.from('MPCK\0\0\0\0', 'latin1'),
  tta: Buffer.from('TTA1\0\0\0\0', 'latin1'),
  qoa: Buffer.from('qoaf\0\0\0\0', 'latin1'),
  dsf: Buffer.from('DSD \0\0\0\0', 'latin1'),
  dff: Buffer.from('FRM8\0\0\0\0', 'latin1'),
  gsm: Buffer.alloc(33, 0x01),
  mka: Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x00]),
  wma: Buffer.from([
    0x30, 0x26, 0xb2, 0x75, 0x8e, 0x66, 0xcf, 0x11, 0xa6, 0xd9, 0x00, 0xaa, 0x00, 0x62, 0xce,
    0x6c,
  ]),
  ape: Buffer.from('MAC \0\0\0\0', 'latin1'),
}

/** 任意二进制垃圾:除豁免类型外,任何扩展名都不许让它通过魔数闸。 */
const JUNK = Buffer.from('this is definitely not a real media or document file', 'utf8')

/** 既有 5 个路由(files/file-version/users/v1-public/workspace)实际在用的扩展名。 */
const LEGACY_ROUTE_EXTS = [
  'jpg',
  'jpeg',
  'png',
  'webp',
  'pdf',
  'docx',
  'xlsx',
  'pptx',
  'txt',
  'doc',
  'xls',
  'ppt',
  'odt',
  'rtf',
  'epub',
  'm4a',
  'mp3',
  'wav',
] as const

describe('单一真源:scanner 白名单必须派生自 validator', () => {
  it('两套集合逐项相等', () => {
    expect([...DEFAULT_ALLOWED_EXTS].sort()).toEqual([...ALLOWED_EXTENSIONS].sort())
  })

  it('scanner 集合的每一项都来自 ALLOWED_EXTENSIONS(无本地私货)', () => {
    const orphans = [...DEFAULT_ALLOWED_EXTS].filter((ext) => !ALLOWED_EXTENSIONS.includes(ext))
    expect(orphans).toEqual([])
  })

  it('ALLOWED_EXTENSIONS 的每一项都进了 scanner 集合(派生不漏)', () => {
    const missing = ALLOWED_EXTENSIONS.filter((ext) => !DEFAULT_ALLOWED_EXTS.has(ext))
    expect(missing).toEqual([])
    expect(DEFAULT_ALLOWED_EXTS.size).toBe(ALLOWED_EXTENSIONS.length)
  })

  it('并集包含 scanner 原有的 bmp/ogg/mp4/webm/mov 与 validator 原有的 zip/aac', () => {
    for (const ext of ['bmp', 'ogg', 'mp4', 'webm', 'mov', 'zip', 'aac']) {
      expect(ALLOWED_EXTENSIONS, `并集缺 ${ext}`).toContain(ext)
    }
  })
})

describe('每个扩展名都有 MIME 与魔数判据', () => {
  it('每个扩展名都有 canonical MIME', () => {
    for (const ext of ALLOWED_EXTENSIONS) {
      expect(getCanonicalMime(ext), `${ext} 缺 canonical MIME`).toBeTruthy()
    }
  })

  it('需要魔数判据的扩展名清单与正样本表逐项对齐(不许静默漏)', () => {
    const needMagic = ALLOWED_EXTENSIONS.filter((ext) => !MAGIC_EXEMPT.includes(ext)).sort()
    expect(Object.keys(MAGIC_FIXTURES).sort()).toEqual(needMagic)
  })

  it.each(ALLOWED_EXTENSIONS.filter((ext) => !MAGIC_EXEMPT.includes(ext)))(
    '%s 的正样本能通过魔数校验',
    (ext) => {
      expect(checkMagicNumber(ext, MAGIC_FIXTURES[ext]!)).toBe(true)
    },
  )

  it.each(ALLOWED_EXTENSIONS.filter(
      (ext) => !MAGIC_EXEMPT.includes(ext) && !['ics', 'ical', 'gsm'].includes(ext),
    ))(
    '%s 的垃圾内容被魔数闸拒绝(防改名绕过)',
    (ext) => {
      expect(checkMagicNumber(ext, JUNK)).toBe(false)
    },
  )

  it('无固定文件头格式的边界:ics 纯文本放行,gsm 过短内容拒绝', () => {
    expect(checkMagicNumber('ics', JUNK)).toBe(true)
    expect(checkMagicNumber('gsm', Buffer.from('too short', 'utf8'))).toBe(false)
  })

  it.each(MAGIC_EXEMPT)('%s 是显式豁免的纯文本类型(无需魔数)', (ext) => {
    expect(ALLOWED_EXTENSIONS).toContain(ext)
    expect(checkMagicNumber(ext, JUNK)).toBe(true)
  })
})

describe('既有路由接受面不缩小', () => {
  it.each(LEGACY_ROUTE_EXTS)('%s 仍在白名单且有 MIME', (ext) => {
    expect(ALLOWED_EXTENSIONS, `${ext} 被移出白名单 = 线上回退`).toContain(ext)
    expect(DEFAULT_ALLOWED_EXTS.has(ext)).toBe(true)
    expect(getCanonicalMime(ext)).toBeTruthy()
  })

  it.each(LEGACY_ROUTE_EXTS.filter((ext) => !MAGIC_EXEMPT.includes(ext as string)))(
    'validator 端到端放行 %s(canonical MIME + 正样本)',
    (ext) => {
      const result = validateUploadFile(
        MAGIC_FIXTURES[ext]!,
        `sample.${ext}`,
        getCanonicalMime(ext)!,
      )
      expect(result.ok).toBe(true)
    },
  )

  it('validator 端到端放行 txt(声明 text/plain)', () => {
    const result = validateUploadFile(Buffer.from('hello\n', 'utf8'), 'a.txt', 'text/plain')
    expect(result.ok).toBe(true)
  })

  // 票 D53(2026-11-03):解析面/小程序/前端 accept 三处都实现了 Markdown,唯独白名单不收
  // ⇒ 用户在知识库上传框选中 .md 必吃 400。浏览器值与退回值两档都得放行。
  it('validator 端到端放行 md(text/markdown 与 text/plain 两种声明值)', () => {
    const body = Buffer.from('# 标题\n\n正文\n', 'utf8')
    expect(validateUploadFile(body, 'note.md', 'text/markdown').ok).toBe(true)
    expect(validateUploadFile(body, 'note.md', 'text/plain').ok).toBe(true)
  })

  // 票 S1 ③桶(2026-11-03):web 富预览的 tsv 分支与 ai-service 的 json 分支都被本白名单挡在门外,
  // 用户选了必吃 400;两档都是纯文本族 ⇒ 显式放行,同时把"文本档不能借魔数把二进制伪装放过"
  // 那一面反证留档(反例由下面的 JUNK 拒绝用例覆盖,不重复)。
  it('validator 端到端放行 tsv(text/tab-separated-values 与 text/plain 两种声明值)', () => {
    const body = Buffer.from('a\tb\tc\n1\t2\t3\n', 'utf8')
    expect(validateUploadFile(body, 'grid.tsv', 'text/tab-separated-values').ok).toBe(true)
    expect(validateUploadFile(body, 'grid.tsv', 'text/plain').ok).toBe(true)
  })

  it('validator 端到端放行 json(application/json 与 text/plain 两种声明值)', () => {
    const body = Buffer.from('{"k":1}', 'utf8')
    expect(validateUploadFile(body, 'data.json', 'application/json').ok).toBe(true)
    expect(validateUploadFile(body, 'data.json', 'text/plain').ok).toBe(true)
  })

  it('validator 端到端放行 ibase 多维表格(application/json 与 text/plain 两种声明值)', () => {
    const body = Buffer.from('{"version":1,"name":"任务","tables":[]}', 'utf8')
    expect(validateUploadFile(body, '任务.ibase', 'application/json').ok).toBe(true)
    expect(validateUploadFile(body, '任务.ibase', 'text/plain').ok).toBe(true)
  })

  // odp/ods 与 odt 同族(ZIP 容器 + anydoc 主路径),正样本走 PK\x03\x04 头;
  // 垃圾内容改名成 .ods 必须被魔数闸拒绝 ⇒ 由下面的 JUNK 拒绝用例承接。
  it.each(['odp', 'ods'])('validator 端到端放行 %s(OOXML/ODF 系 ZIP 容器)', (ext) => {
    const result = validateUploadFile(MAGIC_FIXTURES[ext]!, `sample.${ext}`, getCanonicalMime(ext)!)
    expect(result.ok).toBe(true)
  })
})

describe('新增到 validator 的 5 个扩展名端到端可用', () => {
  it.each([
    ['bmp', 'image/bmp'],
    ['ogg', 'audio/ogg'],
    ['mp4', 'video/mp4'],
    ['webm', 'video/webm'],
    ['mov', 'video/quicktime'],
  ])('%s 声明 %s 时放行', (ext, mime) => {
    const result = validateUploadFile(MAGIC_FIXTURES[ext]!, `sample.${ext}`, mime)
    expect(result.ok).toBe(true)
  })

  it('mov 伪装成垃圾内容 ⇒ 拒', () => {
    const result = validateUploadFile(JUNK, 'fake.mov', 'video/quicktime')
    expect(result.ok).toBe(false)
  })

  it('mp4 声明成 image/png ⇒ 拒(MIME 与扩展名不一致)', () => {
    const result = validateUploadFile(MAGIC_FIXTURES.mp4!, 'x.mp4', 'image/png')
    expect(result.ok).toBe(false)
  })
})

describe('multipart 通用占位 MIME 归一化', () => {
  const normalize = (mime: string): string => normalizeMultipartMime(mime)

  it('application/octet-stream 视为未声明 MIME,其余显式声明保留', () => {
    expect(normalize('application/octet-stream')).toBe('')
    expect(normalize('application/octet-stream; charset=binary')).toBe('')
    expect(normalize('text/plain; charset=utf-8')).toBe('text/plain')
    expect(normalize('image/png')).toBe('image/png')
  })

  it('Windows 浏览器对 .yaml 发送 octet-stream 时可按新增白名单通过', () => {
    const result = validateUploadFile(
      Buffer.from('title: 验收\nformats: [yaml, glb, ttf]\n'),
      'canvas-format-verify.yaml',
      normalizeMultipartMime('application/octet-stream'),
    )
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.mimeType).toBe(getCanonicalMime('yaml'))
  })

  it('二进制新格式仍须通过魔数校验:合法 GLB 放行,垃圾字节拒绝', () => {
    const good = validateUploadFile(
      MAGIC_FIXTURES.glb!,
      'model.glb',
      normalizeMultipartMime('application/octet-stream'),
    )
    expect(good.ok).toBe(true)
    const bad = validateUploadFile(
      JUNK,
      'model.glb',
      normalizeMultipartMime('application/octet-stream'),
    )
    expect(bad.ok).toBe(false)
  })

  it('显式的错误 MIME 声明不被归一化放行', () => {
    const result = validateUploadFile(
      MAGIC_FIXTURES.mp4!,
      'x.mp4',
      normalizeMultipartMime('image/png'),
    )
    expect(result.ok).toBe(false)
  })
})

describe('scanner 侧行为不回归', () => {
  it('派生后 mp4 仍按签名严格校验(正样本放行 / 垃圾拒绝)', () => {
    expect(scanFileBuffer(MAGIC_FIXTURES.mp4!, 'a.mp4').ok).toBe(true)
    expect(scanFileBuffer(JUNK, 'a.mp4').ok).toBe(false)
  })

  it('派生后 bmp 仍按签名严格校验', () => {
    expect(scanFileBuffer(MAGIC_FIXTURES.bmp!, 'a.bmp').ok).toBe(true)
    expect(scanFileBuffer(JUNK, 'a.bmp').ok).toBe(false)
  })

  it('无签名条目的类型(ogg/webm/mov/txt)仍放行,不因收敛被误杀', () => {
    for (const [name, buf] of [
      ['a.ogg', MAGIC_FIXTURES.ogg!],
      ['a.webm', MAGIC_FIXTURES.webm!],
      ['a.mov', MAGIC_FIXTURES.mov!],
      ['a.txt', Buffer.from('hello', 'utf8')],
    ] as const) {
      expect(scanFileBuffer(buf, name).ok, `${name} 被误杀`).toBe(true)
    }
  })

  it('调用方仍可覆盖白名单(allowedExts 语义不变)', () => {
    expect(scanFileBuffer(MAGIC_FIXTURES.png!, 'a.png', { allowedExts: new Set(['png']) }).ok).toBe(
      true,
    )
    expect(scanFileBuffer(MAGIC_FIXTURES.png!, 'a.png', { allowedExts: new Set(['jpg']) }).ok).toBe(
      false,
    )
  })
})

describe('危险类型不得混入白名单', () => {
  it.each(['svg', 'html', 'htm', 'js', 'exe', 'sh', 'php'])('%s 不在白名单', (ext) => {
    expect(ALLOWED_EXTENSIONS).not.toContain(ext)
    expect(DEFAULT_ALLOWED_EXTS.has(ext)).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
