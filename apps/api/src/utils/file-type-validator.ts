// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 文件类型校验工具(CWE-434 防护)。
 * 校验扩展名白名单 + MIME 类型一致性 + magic number 文件头签名 + 大小限制。
 * 仅依赖 Node.js 内置 Buffer,不引入第三方依赖。
 */

import { fileExtOf } from '@ihui/shared/utils/file-ext'
import { UPLOAD_MIME_ALIASES_BY_EXT } from '@ihui/shared/utils/file-mime'

/** 默认上传大小上限 10MB(无既有限制时使用)。 */
export const MAX_UPLOAD_SIZE = 10 * 1024 * 1024
/** multipart 上传大小上限 100MB(对齐 server.ts @fastify/multipart 配置)。 */
export const MAX_MULTIPART_UPLOAD_SIZE = 100 * 1024 * 1024

/**
 * 扩展名 -> 允许的 MIME 集合。唯一源是 `@ihui/shared/utils/file-mime` 的
 * `UPLOAD_MIME_ALIASES_BY_EXT`(2026-12-14 收口),本文件不再手写第二张表。
 * 集合首项为 canonical MIME。svg / html / htm 等危险类型故意不在白名单
 * (XSS / RCE 风险)。
 */
const EXT_MIME_MAP: Record<string, string[]> = UPLOAD_MIME_ALIASES_BY_EXT

export const ALLOWED_EXTENSIONS = Object.keys(EXT_MIME_MAP)

/**
 * 扩展名 → canonical MIME(本表首项)。
 *
 * 只供**回放/预览/下载**面取 Content-Type 用;准入判断仍必须走 `validateUploadFile`
 * (它还要验 MIME 一致性 + 魔数 + 大小)。不在表里的档返回 undefined,调用侧自行兜底。
 */
export function canonicalMimeOfExtension(ext: string): string | undefined {
  const key = ext.toLowerCase().replace(/^\./, '')
  return EXT_MIME_MAP[key]?.[0]
}

/**
 * 提取小写无点扩展名;nullish ⇒ 空串。
 *
 * 唯一实现是 `@ihui/shared/utils/file-ext` 的 `fileExtOf`(与 web/RN/小程序同源)。
 * 2026-11-01 的全函数约束保留:此前 `path.extname(undefined)` 会抛
 * `ERR_INVALID_ARG_TYPE`,那个 throw 被合并段的 `catch` 折成 500 ⇒ 内容类型闸本该
 * fail-closed(415 + 删产物),却折成了 fail-open 的半成品留盘。判"没有扩展名"是业务
 * 结论,不该是崩溃。
 */
export function extractExt(filename: string | null | undefined): string {
  if (!filename) return ''
  return fileExtOf(filename)
}

/** 去掉 MIME 的 charset 等参数后缀(如 text/plain; charset=utf-8)。 */
function normalizeMime(mime: string): string {
  return (mime.split(';')[0] ?? '').trim().toLowerCase()
}

/**
 * multipart 浏览器声明的 MIME 归一化。
 *
 * Windows 未注册的扩展名(.yaml/.glb/.ttf 等)在 `FormData` 里没有类型,浏览器会按
 * 通用占位 `application/octet-stream` 发送 —— 它不代表真实内容类型,按"未声明"处理:
 * `validateUploadFile` 随后仍会检查扩展名白名单 + 魔数,并把 MIME 收口为 canonical MIME。
 * 显式的错误声明(如 `.mp4` 配 `image/png`)仍交给一致性判据拒绝。
 */
export function normalizeMultipartMime(declaredMime: string): string {
  const normalized = normalizeMime(declaredMime)
  return normalized === 'application/octet-stream' ? '' : normalized
}

/** 获取扩展名对应的 canonical MIME(未命中返回 undefined)。 */
export function getCanonicalMime(ext: string): string | undefined {
  return EXT_MIME_MAP[ext]?.[0]
}

/** 校验 buffer 是否匹配任一签名(从指定偏移开始)。 */
function matchesAny(buf: Buffer, signatures: number[][], offset = 0): boolean {
  return signatures.some((sig) => {
    if (buf.length < sig.length + offset) return false
    for (let i = 0; i < sig.length; i++) {
      if (buf[offset + i] !== sig[i]) return false
    }
    return true
  })
}

/**
 * 校验文件头 magic number。返回 true 表示签名匹配(或该类型无需 magic 校验)。
 * 读取前 8-16 字节,覆盖任务要求的全部签名:
 *   JPEG  FF D8 FF
 *   PNG   89 50 4E 47 0D 0A 1A 0A
 *   GIF   47 49 46 38 (37 61 / 39 61)
 *   WebP  52 49 46 46 ... 57 45 42 50  (RIFF....WEBP)
 *   BMP   42 4D  (BM)
 *   PDF   25 50 44 46
 *   ZIP   50 4B 03 04  (docx/xlsx/pptx/odt/epub 共用)
 *   OLE2  D0 CF 11 E0 A1 B1 1A E1  (doc/xls/ppt 共用)
 *   RTF   7B 5C 72 74 66  ({\rtf)
 *   OGG   4F 67 67 53  (OggS)
 *   EBML  1A 45 DF A3  (webm/mkv 容器)
 *   ftyp  @偏移 4  (m4a/mp4/mov 共用 MP4 系容器头)
 */
/**
 * 校验文件头魔数(按扩展名选判据)。
 *
 * 2026-10-28 导出:会员批量导入(`routes/member.ts`)需要"只验容器头、不验 MIME 一致性"
 * —— 它的 CSV 会被浏览器/RN 声明成 `application/vnd.ms-excel`、`text/plain` 甚至空,
 * 走 `validateUploadFile` 的 MIME 一致性会误伤真实用户;但 xlsx/xls 的容器头仍必须验,
 * 否则任意二进制改名后就能喂给 `XLSX.read()`(zip bomb 放大)。
 * 判据仍只有这一份,调用方不得自己写魔数表(AGENTS.md §0.6)。
 */
export function checkMagicNumber(ext: string, buf: Buffer): boolean {
  switch (ext) {
    case 'jpg':
    case 'jpeg':
      return matchesAny(buf, [[0xff, 0xd8, 0xff]])
    case 'png':
      return matchesAny(buf, [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]])
    case 'gif':
      return matchesAny(buf, [
        [0x47, 0x49, 0x46, 0x38, 0x37, 0x61],
        [0x47, 0x49, 0x46, 0x38, 0x39, 0x61],
      ])
    case 'webp': {
      if (buf.length < 12) return false
      const riff = buf.subarray(0, 4).toString('latin1') === 'RIFF'
      const webp = buf.subarray(8, 12).toString('latin1') === 'WEBP'
      return riff && webp
    }
    case 'bmp':
      // BMP:文件头固定 'BM'
      return matchesAny(buf, [[0x42, 0x4d]])
    case 'ico':
      return matchesAny(buf, [[0x00, 0x00, 0x01, 0x00]])
    case 'avif': {
      if (buf.length < 12) return false
      if (buf.subarray(4, 8).toString('latin1') !== 'ftyp') return false
      const brands = buf.subarray(8, Math.min(buf.length, 40)).toString('latin1')
      return brands.includes('avif') || brands.includes('avis')
    }
    case 'pdf':
      return matchesAny(buf, [[0x25, 0x50, 0x44, 0x46]])
    case 'zip':
    case 'docx':
    case 'xlsx':
    case 'xlsb':
    case 'pptx':
    case 'odt':
    case 'odp':
    case 'ods':
    case 'epub':
    case 'pages':
    case 'numbers':
    case 'key':
    case 'xps':
    case 'oxps':
    case 'ofd':
      // docx/xlsx/pptx(OOXML)与 odt/odp/ods/epub(开放文档)物理结构均为 ZIP;
      // 空归档与跨卷归档亦放行
      return matchesAny(buf, [
        [0x50, 0x4b, 0x03, 0x04],
        [0x50, 0x4b, 0x05, 0x06],
        [0x50, 0x4b, 0x07, 0x08],
      ])
    case '7z':
      return matchesAny(buf, [[0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]])
    case 'rar':
      return matchesAny(buf, [
        [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x00],
        [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00],
      ])
    case 'cab':
      return buf.length >= 4 && buf.subarray(0, 4).toString('latin1') === 'MSCF'
    case 'xz':
    case 'txz':
      return matchesAny(buf, [[0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00]])
    case 'bz2':
    case 'tbz':
    case 'tbz2':
      return (
        buf.length >= 4 &&
        buf[0] === 0x42 &&
        buf[1] === 0x5a &&
        buf[2] === 0x68 &&
        buf[3]! >= 0x31 &&
        buf[3]! <= 0x39
      )
    case 'zst':
    case 'tzst':
      return matchesAny(buf, [[0x28, 0xb5, 0x2f, 0xfd]])
    case 'cpio':
      return buf.length >= 6 && /^0707\d\d$/.test(buf.subarray(0, 6).toString('latin1'))
    case 'ar':
    case 'deb':
      return buf.length >= 8 && buf.subarray(0, 8).toString('latin1') === '!<arch>\n'
    case 'rpm':
      return matchesAny(buf, [[0xed, 0xab, 0xee, 0xdb]])
    case 'wpd':
      return (
        matchesAny(buf, [[0xff, 0x57, 0x50, 0x43]]) ||
        matchesAny(buf, [
          [0x50, 0x4b, 0x03, 0x04],
          [0x50, 0x4b, 0x05, 0x06],
        ])
      )
    case 'chm':
      return buf.length >= 4 && buf.subarray(0, 4).toString('latin1') === 'ITSF'
    case 'djvu':
    case 'djv':
      return (
        buf.subarray(0, 8).toString('latin1') === 'AT&TFORM' ||
        buf.subarray(0, 4).toString('latin1') === 'FORM'
      )
    case 'hwp':
    case 'hwt':
      return matchesAny(buf, [[0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]])
    case 'mid':
    case 'midi':
    case 'kar':
      return buf.length >= 4 && buf.subarray(0, 4).toString('latin1') === 'MThd'
    case 'rmi':
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('latin1') === 'RIFF' &&
        buf.subarray(8, 12).toString('latin1') === 'RMID'
      )
    case 'ics':
    case 'ical':
      return true
    case 'torrent':
      return buf.length > 0 && buf[0] === 0x64 && buf.includes('4:info')
    case 'tif':
    case 'tiff':
      return matchesAny(buf, [
        [0x49, 0x49, 0x2a, 0x00],
        [0x4d, 0x4d, 0x00, 0x2a],
        [0x49, 0x49, 0x2b, 0x00],
        [0x4d, 0x4d, 0x00, 0x2b],
      ])
    case 'psd':
    case 'psb':
      return matchesAny(buf, [[0x38, 0x42, 0x50, 0x53]])
    case 'heic':
    case 'heif':
      if (buf.length < 12 || buf.subarray(4, 8).toString('latin1') !== 'ftyp') return false
      return /heic|heix|hevc|hevx|mif1|msf1/.test(
        buf.subarray(8, Math.min(buf.length, 48)).toString('latin1'),
      )
    case 'jp2':
    case 'j2k':
    case 'jpf':
    case 'jpx':
    case 'jpm':
      return (
        matchesAny(buf, [[0xff, 0x4f]]) ||
        matchesAny(buf, [[0x00, 0x00, 0x00, 0x0c, 0x6a, 0x50, 0x20, 0x20, 0x0d, 0x0a, 0x87, 0x0a]])
      )
    case 'jxl':
      return matchesAny(buf, [[0xff, 0x0a]]) || buf.includes('JXL ')
    case 'exr':
      return matchesAny(buf, [[0x76, 0x2f, 0x31, 0x01]])
    case 'sqlite':
    case 'sqlite3':
    case 'db':
      return buf.length >= 16 && buf.subarray(0, 16).toString('latin1') === 'SQLite format 3\u0000'
    case 'parquet':
      return buf.length >= 4 && buf.subarray(0, 4).toString('latin1') === 'PAR1'
    case 'avro':
      return matchesAny(buf, [[0x4f, 0x62, 0x6a, 0x01]])
    case 'orc':
      return buf.length >= 3 && buf.subarray(0, 3).toString('latin1') === 'ORC'
    case 'ttc':
    case 'otc':
      return buf.length >= 4 && buf.subarray(0, 4).toString('latin1') === 'ttcf'
    case 'eot':
      return buf.length >= 36 && buf[34] === 0x4c && buf[35] === 0x50
    case 'tar':
      return buf.length >= 262 && buf.subarray(257, 262).toString('latin1') === 'ustar'
    case 'tgz':
    case 'gz':
      return matchesAny(buf, [[0x1f, 0x8b]])
    case 'doc':
    case 'xls':
    case 'ppt':
    case 'msg':
      // OLE2 Compound Document(legacy Office 二进制格式 / Outlook MSG 邮件容器)
      return matchesAny(buf, [[0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]])
    case 'rtf':
      // RTF 文件头 '{\rtf'
      return matchesAny(buf, [
        [0x7b, 0x5c, 0x72, 0x74, 0x66], // {\rtf
      ])
    case 'txt':
    case 'csv':
    case 'md':
    case 'markdown':
    case 'text':
    case 'tsv':
    case 'json':
    case 'ibase':
    case 'imind':
    case 'iboard':
    case 'jsonl':
    case 'log':
    case 'yaml':
    case 'yml':
    case 'xml':
    case 'toml':
    case 'ini':
    case 'cfg':
    case 'conf':
    case 'jsonc':
    case 'json5':
    case 'srt':
    case 'vtt':
    case 'lrc':
    case 'tex':
    case 'bib':
    case 'rst':
    case 'adoc':
    case 'diff':
    case 'patch':
    case 'mdx':
    case 'ipynb':
    case 'nfo':
    case 'eml':
    case 'gltf':
    case 'obj':
      // 纯文本/结构化文本无固定 magic number,跳过文件头校验
      return true
    // ── 3D / 字体(统一文件查看器已支持,2026-12-27 接入安全上传面)──
    case 'glb':
      return matchesAny(buf, [[0x67, 0x6c, 0x54, 0x46]]) // 'glTF'
    case 'ply':
      return buf.subarray(0, 3).toString('latin1') === 'ply'
    case 'stl': {
      if (buf.subarray(0, 5).toString('latin1') === 'solid') return true
      if (buf.length < 84) return false
      const triangles = buf.readUInt32LE(80)
      return triangles > 0 && buf.length >= 84 + triangles * 50
    }
    case 'dae': {
      const head = buf.subarray(0, Math.min(buf.length, 2048)).toString('utf8')
      return head.trimStart().startsWith('<') && head.includes('COLLADA')
    }
    case 'amf': {
      const head = buf.subarray(0, Math.min(buf.length, 1024)).toString('utf8')
      return head.trimStart().startsWith('<') && head.includes('<amf')
    }
    case 'fbx': {
      const head = buf.subarray(0, 32).toString('latin1')
      return head.startsWith('Kaydara FBX Binary  \u0000') || head.startsWith('; FBX')
    }
    case 'wrl':
    case 'vrml':
      return /^#(?:VRML|X3D)/.test(buf.subarray(0, 16).toString('utf8').trimStart())
    case 'ttf':
      return matchesAny(buf, [
        [0x00, 0x01, 0x00, 0x00],
        [0x74, 0x72, 0x75, 0x65], // 'true'
        [0x74, 0x74, 0x63, 0x66], // 'ttcf'
      ])
    case 'otf':
      return matchesAny(buf, [[0x4f, 0x54, 0x54, 0x4f]]) // 'OTTO'
    case 'woff':
      return matchesAny(buf, [[0x77, 0x4f, 0x46, 0x46]]) // 'wOFF'
    case 'woff2':
      return matchesAny(buf, [[0x77, 0x4f, 0x46, 0x32]]) // 'wOF2'
    // ── 音频(2026-10-16 语音消息上线)──
    case 'm4a':
    case 'mp4':
    case 'm4v':
      // MP4 容器:偏移 4 起为 'ftyp'(expo-audio 录音 = ftypM4A;视频 = ftypisom/mp42;m4v = ftypM4V )
      return buf.length >= 8 && buf.subarray(4, 8).toString('latin1') === 'ftyp'
    case 'mov':
      // QuickTime 与 MP4 同源:绝大多数 .mov 也是 'ftyp' 容器(brand 多为 'qt  '),
      // 但老式 QuickTime 无 ftyp,首个 atom 直接是 moov/mdat/wide/free 等。
      // 两者都放行 —— 此处只做"不是随便一个二进制"的判据,不做 brand 精确识别,
      // 否则会误杀 ffmpeg 导出的 ftypisom 版 .mov(功能回退)。
      if (buf.length >= 8 && buf.subarray(4, 8).toString('latin1') === 'ftyp') return true
      return (
        buf.length >= 8 &&
        ['moov', 'mdat', 'wide', 'free', 'skip', 'pnot'].includes(
          buf.subarray(4, 8).toString('latin1'),
        )
      )
    case 'ogg':
    case 'opus':
    case 'oga':
      // Ogg 容器页头 'OggS'（Opus/Vorbis 音频均封装在 Ogg 里，.opus/.oga 是同一容器）
      return matchesAny(buf, [[0x4f, 0x67, 0x67, 0x53]])
    case 'flac':
      // 原生 FLAC 流:首四字节即 'fLaC' 流标记(RFC 8258 §10.1)。
      // FLAC-in-Ogg 封装不改 .flac 扩展名的话首字节是 OggS —— 那是容器与扩展名不一致,
      // 按本函数既有口径拒(宁可 400 也不放行无对应解码路径的字节流),用户应改投 .oga。
      return matchesAny(buf, [[0x66, 0x4c, 0x61, 0x43]])
    case 'webm':
    case 'weba':
      // EBML 头(webm/weba 和 mkv 共用；.weba 是 WebM 纯音频容器)
      return matchesAny(buf, [[0x1a, 0x45, 0xdf, 0xa3]])
    case 'mp3':
      // ID3v2 标签头 或 MPEG 帧同步(0xFFE0 掩码)
      if (buf.length >= 3 && buf.subarray(0, 3).toString('latin1') === 'ID3') return true
      return buf.length >= 2 && buf[0] === 0xff && (buf[1]! & 0xe0) === 0xe0
    case 'aac':
      // ADTS 帧同步(0xFFF0 掩码)
      return buf.length >= 2 && buf[0] === 0xff && (buf[1]! & 0xf0) === 0xf0
    case 'wav':
      // RIFF 容器 + 偏移 8 'WAVE'
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('latin1') === 'RIFF' &&
        buf.subarray(8, 12).toString('latin1') === 'WAVE'
      )
    case 'amr':
      return (
        matchesAny(buf, [[0x23, 0x21, 0x41, 0x4d, 0x52, 0x0a]]) ||
        matchesAny(buf, [[0x23, 0x21, 0x41, 0x4d, 0x52, 0x2d, 0x57, 0x42, 0x0a]])
      )
    case 'wv':
      return matchesAny(buf, [[0x77, 0x76, 0x70, 0x6b]])
    case 'mpc':
      return (
        matchesAny(buf, [[0x4d, 0x50, 0x43, 0x4b]]) ||
        matchesAny(buf, [[0x4d, 0x50, 0x2b]])
      )
    case 'tta':
      return matchesAny(buf, [[0x54, 0x54, 0x41, 0x31]])
    case 'qoa':
      return matchesAny(buf, [[0x71, 0x6f, 0x61, 0x66]])
    case 'dsf':
      return matchesAny(buf, [[0x44, 0x53, 0x44, 0x20]])
    case 'dff':
      return matchesAny(buf, [[0x46, 0x52, 0x4d, 0x38]])
    case 'gsm':
      // GSM 06.10 裸流没有文件头，按最短有效帧长度放行，避免任意空文件
      return buf.length >= 33
    case 'mka':
      return matchesAny(buf, [[0x1a, 0x45, 0xdf, 0xa3]])
    case 'wma':
      return matchesAny(buf, [
        [
          0x30, 0x26, 0xb2, 0x75, 0x8e, 0x66, 0xcf, 0x11, 0xa6, 0xd9, 0x00, 0xaa, 0x00, 0x62, 0xce,
          0x6c,
        ],
      ])
    case 'ape':
      return matchesAny(buf, [[0x4d, 0x41, 0x43, 0x20]])
    default:
      return false
  }
}

interface ValidationResultOk {
  ok: true
  extension: string
  mimeType: string
}

interface ValidationResultErr {
  ok: false
  reason: string
}

type ValidationResult = ValidationResultOk | ValidationResultErr

/**
 * 只按「文件头」校验类型：扩展名白名单 + MIME 一致性 + magic number，**不含大小判定**。
 *
 * 2026-10-31 安全强化第 10 批 R10 抽出（供分片上传合并后校验用）：
 * 分片上传是为大文件设计的（`MAX_UPLOAD_SIZE` 10MB 对它是硬回退），但此前合并完
 * 只比对客户端声明的 md5（且 `fileMd5` 可选 ⇒ 不声明就完全不校验内容），
 * 任意二进制都能落进 `uploads/public` 在可信域托管。合并后无法把整包读进内存，
 * 只能读头部 —— 该函数就是"头部能判的那部分"，判据与 `validateUploadFile` 同一份
 * （后者内部复用它，AGENTS.md §0.6 单一真相源）。
 *
 * @param head         文件前若干字节（建议 ≥ 4096，覆盖全部已定义魔数的最长前缀）
 * @param filename     原始文件名（用于提取扩展名）；nullish 按"无扩展名"拒绝，不抛
 * @param declaredMime 客户端声明的 MIME；空串表示"未声明"（跳过一致性判，只验魔数）
 */
export function validateUploadHead(
  head: Buffer,
  filename: string | null | undefined,
  declaredMime: string,
): ValidationResult {
  if (head.length === 0) {
    return { ok: false, reason: '文件内容为空' }
  }

  const ext = extractExt(filename)
  if (!ext) {
    return { ok: false, reason: '文件名缺少扩展名' }
  }
  const allowedMimes = EXT_MIME_MAP[ext]
  if (!allowedMimes) {
    return { ok: false, reason: `不支持的文件类型: .${ext}` }
  }

  // 未声明 MIME 时不判一致性（很多客户端对大文件分片上传根本不发 Content-Type，
  // 硬要它匹配会把正常用户挡在门外）；魔数判据仍在下一关生效。
  if (declaredMime) {
    const normalizedMime = normalizeMime(declaredMime)
    if (!allowedMimes.includes(normalizedMime)) {
      return { ok: false, reason: `MIME 类型 ${declaredMime} 与扩展名 .${ext} 不匹配` }
    }
  }

  if (!checkMagicNumber(ext, head)) {
    return { ok: false, reason: '文件内容与声明的类型不一致(magic number 校验失败)' }
  }

  const canonicalMime = allowedMimes[0]
  if (!canonicalMime) {
    return { ok: false, reason: '内部错误:文件类型映射异常' }
  }
  return { ok: true, extension: ext, mimeType: canonicalMime }
}

/**
 * 校验上传文件:扩展名白名单 + MIME 一致性 + magic number + 大小限制。
 * @param buffer       文件二进制内容
 * @param filename     原始文件名(用于提取扩展名)
 * @param declaredMime 客户端声明的 MIME 类型
 * @param maxSize      最大字节数(默认 10MB)
 * @returns 校验通过返回 canonical extension + mimeType,失败返回 reason
 */
export function validateUploadFile(
  buffer: Buffer,
  filename: string,
  declaredMime: string,
  maxSize: number = MAX_UPLOAD_SIZE,
): ValidationResult {
  if (buffer.length === 0) {
    return { ok: false, reason: '文件内容为空' }
  }
  if (buffer.length > maxSize) {
    const mb = (maxSize / (1024 * 1024)).toFixed(0)
    return { ok: false, reason: `文件大小超过 ${mb}MB 限制` }
  }
  return validateUploadHead(buffer, filename, declaredMime)
}

/**
 * 净化存储文件名:取 basename、去控制字符与空字节、去前导点。
 * 丢弃路径分隔符,防止路径穿越;保留原始名用于展示。
 *
 * 2026-08-25 上传链路审计加固:
 * - 追加替换 Windows 保留字符(`< > : " | ? *`),避免含非法字符的文件名写入 DB/回显
 * - 折叠连续点号(`..` → `.`),防展示层把文件名误读为上级目录
 * - 保留中文等 Unicode 字符,仅替换 ASCII 危险字符
 */
export function sanitizeFilename(filename: string): string {
  const base = filename.split(/[\/\\]/).pop() ?? filename
  const cleaned = base
    .replace(/[\x00-\x1f]/g, '')
    .replace(/[<>:"|?*]/g, '_')
    .replace(/^\.+/, '')
    .replace(/\.\.+/g, '.')
  return cleaned || 'unnamed'
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
