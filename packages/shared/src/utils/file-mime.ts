// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 全仓 MIME 唯一源(2026-12-14 立)。
 *
 * 分工:
 *  - `UPLOAD_MIME_ALIASES_BY_EXT` = 上传准入的扩展名 → 允许的 MIME 列表(服务端安全闸的基准);
 *  - `UPLOAD_DOCUMENT/IMAGE/VIDEO/AUDIO_MIME_BY_EXT` = 按档族拆开的 canonical 面;
 *  - `MIME_BY_EXT` = 全档 canonical MIME(含仅浏览器渲染/文本导出需要的扩展名);
 *  - `mimeOfFile` / `mimeOfExt` / `extOfMime` / `textMimeOfExt` 是唯一取 MIME 的入口。
 *
 * 任何端不得再写第二张 `MIME_BY_EXT` / `EXT_BY_MIME` / `MIME_BY_EXTENSION`。
 * 上传准入键集由 `upload-policy.ts` 从本表派生,禁止再维护第二份扩展名数组。
 */
import { fileExtOf } from './file-ext'

/** 上传准入的扩展名 → 允许的 MIME(首项为 canonical;与旧 EXT_MIME_MAP 逐项一致)。 */
export const UPLOAD_MIME_ALIASES_BY_EXT: Record<string, string[]> = {
  jpg: ['image/jpeg'],
  jpeg: ['image/jpeg'],
  png: ['image/png'],
  gif: ['image/gif'],
  webp: ['image/webp'],
  bmp: ['image/bmp', 'image/x-bmp', 'image/x-ms-bmp'],
  avif: ['image/avif'],
  ico: ['image/x-icon', 'image/vnd.microsoft.icon'],
  pdf: ['application/pdf'],
  doc: ['application/msword'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  xls: ['application/vnd.ms-excel'],
  xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ppt: ['application/vnd.ms-powerpoint'],
  pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  txt: ['text/plain'],
  csv: ['text/csv', 'text/plain'],
  tsv: ['text/tab-separated-values', 'text/plain'],
  json: ['application/json', 'text/json', 'text/plain'],
  ibase: ['application/json', 'text/json', 'text/plain'],
  zip: ['application/zip', 'application/x-zip-compressed'],
  md: ['text/markdown', 'text/plain'],
  markdown: ['text/markdown', 'text/x-markdown', 'text/plain'],
  text: ['text/plain'],
  m4a: ['audio/mp4', 'audio/x-m4a', 'audio/m4a'],
  mp3: ['audio/mpeg', 'audio/mp3'],
  wav: ['audio/wav', 'audio/x-wav', 'audio/vnd.wave'],
  aac: ['audio/aac', 'audio/aacp'],
  ogg: ['audio/ogg', 'application/ogg', 'audio/x-ogg'],
  flac: ['audio/flac', 'audio/x-flac'],
  opus: ['audio/opus', 'audio/ogg', 'application/ogg', 'audio/x-opus'],
  oga: ['audio/ogg', 'audio/vorbis', 'audio/opus', 'application/ogg'],
  weba: ['audio/webm', 'video/webm'],
  mp4: ['video/mp4', 'audio/mp4', 'application/mp4'],
  webm: ['video/webm', 'audio/webm'],
  m4v: ['video/x-m4v', 'video/mp4', 'application/mp4'],
  mov: ['video/quicktime', 'video/mov'],
  odt: ['application/vnd.oasis.opendocument.text'],
  odp: ['application/vnd.oasis.opendocument.presentation'],
  ods: ['application/vnd.oasis.opendocument.spreadsheet'],
  rtf: ['application/rtf', 'text/rtf'],
  epub: ['application/epub+zip'],
  jsonl: ['application/x-ndjson', 'text/plain'],
  log: ['text/plain'],
  yaml: ['application/yaml', 'text/plain', 'text/yaml'],
  yml: ['application/yaml', 'text/plain', 'text/yaml'],
  xml: ['application/xml', 'text/xml', 'text/plain'],
  toml: ['application/toml', 'text/plain'],
  ini: ['text/plain'],
  cfg: ['text/plain'],
  conf: ['text/plain'],
  jsonc: ['application/json', 'text/plain'],
  json5: ['application/json', 'text/plain'],
  srt: ['application/x-subrip', 'text/plain'],
  vtt: ['text/vtt', 'text/plain'],
  lrc: ['text/plain'],
  tex: ['application/x-tex', 'text/plain'],
  bib: ['application/x-bibtex', 'text/plain'],
  rst: ['text/x-rst', 'text/plain'],
  adoc: ['text/asciidoc', 'text/plain'],
  diff: ['text/x-diff', 'text/plain'],
  patch: ['text/x-diff', 'text/plain'],
  mdx: ['text/markdown', 'text/plain'],
  ipynb: ['application/x-ipynb+json', 'application/json', 'text/plain'],
  nfo: ['text/plain'],
  eml: ['message/rfc822', 'text/plain'],
  msg: ['application/vnd.ms-outlook', 'application/octet-stream'],
  tar: ['application/x-tar'],
  tgz: ['application/gzip', 'application/x-gzip'],
  gz: ['application/gzip', 'application/x-gzip'],
  glb: ['model/gltf-binary'],
  gltf: ['model/gltf+json'],
  obj: ['model/obj', 'text/plain'],
  stl: ['model/stl'],
  ply: ['application/x-ply'],
  dae: ['model/vnd.collada+xml'],
  fbx: ['application/x-fbx'],
  amf: ['application/x-amf'],
  wrl: ['model/vrml', 'text/plain'],
  vrml: ['model/vrml', 'text/plain'],
  ttf: ['font/ttf'],
  otf: ['font/otf'],
  woff: ['font/woff'],
  woff2: ['font/woff2'],
}

/** 上传档按族拆分的 canonical MIME(供选择器/分型使用)。 */
export const UPLOAD_DOCUMENT_MIME_BY_EXT: Readonly<Record<string, string>> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  txt: 'text/plain',
  csv: 'text/csv',
  tsv: 'text/tab-separated-values',
  json: 'application/json',
  ibase: 'application/json',
  zip: 'application/zip',
  md: 'text/markdown',
  markdown: 'text/markdown',
  text: 'text/plain',
  odt: 'application/vnd.oasis.opendocument.text',
  odp: 'application/vnd.oasis.opendocument.presentation',
  ods: 'application/vnd.oasis.opendocument.spreadsheet',
  rtf: 'application/rtf',
  epub: 'application/epub+zip',
  jsonl: 'application/x-ndjson',
  log: 'text/plain',
  yaml: 'application/yaml',
  yml: 'application/yaml',
  xml: 'application/xml',
  toml: 'application/toml',
  ini: 'text/plain',
  cfg: 'text/plain',
  conf: 'text/plain',
  jsonc: 'application/json',
  json5: 'application/json',
  srt: 'application/x-subrip',
  vtt: 'text/vtt',
  lrc: 'text/plain',
  tex: 'application/x-tex',
  bib: 'application/x-bibtex',
  rst: 'text/x-rst',
  adoc: 'text/asciidoc',
  diff: 'text/x-diff',
  patch: 'text/x-diff',
  mdx: 'text/markdown',
  ipynb: 'application/x-ipynb+json',
  nfo: 'text/plain',
  eml: 'message/rfc822',
  msg: 'application/vnd.ms-outlook',
  tar: 'application/x-tar',
  tgz: 'application/gzip',
  gz: 'application/gzip',
  glb: 'model/gltf-binary',
  gltf: 'model/gltf+json',
  obj: 'model/obj',
  stl: 'model/stl',
  ply: 'application/x-ply',
  dae: 'model/vnd.collada+xml',
  fbx: 'application/x-fbx',
  amf: 'application/x-amf',
  wrl: 'model/vrml',
  vrml: 'model/vrml',
  ttf: 'font/ttf',
  otf: 'font/otf',
  woff: 'font/woff',
  woff2: 'font/woff2',
}

/** 文档档 canonical MIME 去重集:文件选择器直接取,不得再写第二份 MIME 数组。 */
export const UPLOAD_DOCUMENT_MIMES: readonly string[] = Object.freeze([
  ...new Set(Object.values(UPLOAD_DOCUMENT_MIME_BY_EXT)),
])

export const UPLOAD_IMAGE_MIME_BY_EXT: Readonly<Record<string, string>> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  avif: 'image/avif',
  ico: 'image/x-icon',
}

export const UPLOAD_VIDEO_MIME_BY_EXT: Readonly<Record<string, string>> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  m4v: 'video/x-m4v',
  mov: 'video/quicktime',
}

export const UPLOAD_AUDIO_MIME_BY_EXT: Readonly<Record<string, string>> = {
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  flac: 'audio/flac',
  opus: 'audio/opus',
  oga: 'audio/ogg',
  weba: 'audio/webm',
}

/** 仅渲染/文本导出需要的档(不在上传白名单;不得据此放行上传)。 */
const RENDER_ONLY_MIME_BY_EXT: Readonly<Record<string, string>> = {
  svg: 'image/svg+xml',
  svgz: 'image/svg+xml',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  psd: 'image/vnd.adobe.photoshop',
  psb: 'image/vnd.adobe.photoshop',
  heic: 'image/heic',
  heif: 'image/heif',
  jfif: 'image/jpeg',
  pjpeg: 'image/jpeg',
  pjp: 'image/jpeg',
  apng: 'image/apng',
  cur: 'image/x-icon',
  ai: 'application/pdf',
  m4b: 'audio/mp4',
  '3fr': 'image/x-dcraw',
  arw: 'image/x-dcraw',
  cap: 'image/x-dcraw',
  cr2: 'image/x-dcraw',
  cr3: 'image/x-dcraw',
  crw: 'image/x-dcraw',
  dcr: 'image/x-dcraw',
  dcs: 'image/x-dcraw',
  dng: 'image/x-dcraw',
  drf: 'image/x-dcraw',
  eip: 'image/x-dcraw',
  erf: 'image/x-dcraw',
  fff: 'image/x-dcraw',
  gpr: 'image/x-dcraw',
  iiq: 'image/x-dcraw',
  k25: 'image/x-dcraw',
  kdc: 'image/x-dcraw',
  mdc: 'image/x-dcraw',
  mef: 'image/x-dcraw',
  mfw: 'image/x-dcraw',
  mos: 'image/x-dcraw',
  mrw: 'image/x-dcraw',
  nef: 'image/x-dcraw',
  nrw: 'image/x-dcraw',
  orf: 'image/x-dcraw',
  pef: 'image/x-dcraw',
  pxn: 'image/x-dcraw',
  raf: 'image/x-dcraw',
  raw: 'image/x-dcraw',
  rdc: 'image/x-dcraw',
  rwl: 'image/x-dcraw',
  rw2: 'image/x-dcraw',
  sr2: 'image/x-dcraw',
  srf: 'image/x-dcraw',
  srw: 'image/x-dcraw',
  x3f: 'image/x-dcraw',
  hdr: 'image/vnd.radiance',
  pcx: 'image/x-pcx',
  pbm: 'image/x-portable-bitmap',
  pgm: 'image/x-portable-graymap',
  pnm: 'image/x-portable-anymap',
  pam: 'image/x-portable-anymap',
  ppm: 'image/x-portable-pixmap',
  qoi: 'image/qoi',
  wbmp: 'image/vnd.wap.wbmp',
  dib: 'image/bmp',
  sgi: 'image/x-sgi',
  rgb: 'image/x-rgb',
  ras: 'image/x-cmu-raster',
  fits: 'image/fits',
  fit: 'image/fits',
  fts: 'image/fits',
  aif: 'audio/aiff',
  aiff: 'audio/aiff',
  aifc: 'audio/aiff',
  au: 'audio/basic',
  snd: 'audio/basic',
  caf: 'audio/x-caf',
  fb2: 'application/x-fictionbook+xml',
  mobi: 'application/x-mobipocket-ebook',
  azw: 'application/vnd.amazon.ebook',
  azw3: 'application/vnd.amazon.ebook',
  vrm: 'model/gltf-binary',
  apk: 'application/vnd.android.package-archive',
  apks: 'application/zip',
  xapk: 'application/zip',
  aab: 'application/zip',
  ipa: 'application/zip',
  jar: 'application/java-archive',
  war: 'application/java-archive',
  ear: 'application/java-archive',
  aar: 'application/zip',
  whl: 'application/zip',
  egg: 'application/zip',
  vsix: 'application/zip',
  nupkg: 'application/zip',
  crx: 'application/zip',
  xpi: 'application/zip',
  cbz: 'application/vnd.comicbook+zip',
  cbr: 'application/vnd.comicbook-rar',
  usdz: 'model/vnd.usdz+zip',
  fbz: 'application/zip',
  xps: 'application/vnd.ms-xpsdocument',
  oxps: 'application/oxps',
  pages: 'application/vnd.apple.pages',
  numbers: 'application/vnd.apple.numbers',
  key: 'application/vnd.apple.keynote',
  ora: 'image/openraster',
  kra: 'application/x-krita',
  sketch: 'application/zip',
  odg: 'application/vnd.oasis.opendocument.graphics',
  odf: 'application/vnd.oasis.opendocument.formula',
  sxw: 'application/vnd.sun.xml.writer',
  sxc: 'application/vnd.sun.xml.calc',
  sxi: 'application/vnd.sun.xml.impress',
  hwpx: 'application/hwp+zip',
  iso: 'application/x-iso9660-image',
  cab: 'application/vnd.ms-cab-compressed',
  cpio: 'application/x-cpio',
  ar: 'application/x-archive',
  deb: 'application/vnd.debian.binary-package',
  vsdx: 'application/vnd.ms-visio.drawing',
  vssx: 'application/vnd.ms-visio.stencil',
  vstx: 'application/vnd.ms-visio.template',
  vsdm: 'application/vnd.ms-visio.drawing.macroEnabled.12',
  vssm: 'application/vnd.ms-visio.stencil.macroEnabled.12',
  vstm: 'application/vnd.ms-visio.template.macroEnabled.12',
  mht: 'multipart/related',
  mhtml: 'multipart/related',
  emlx: 'message/rfc822',
  vcs: 'text/calendar',
  warc: 'application/warc',
  bdf: 'application/x-font-bdf',
  afm: 'application/x-font-afm',
  pfa: 'application/x-font-type1',
  html: 'text/html',
  htm: 'text/html',
  '7z': 'application/x-7z-compressed',
  xz: 'application/x-xz',
  txz: 'application/x-xz',
  bz2: 'application/x-bzip2',
  tbz: 'application/x-bzip2',
  tbz2: 'application/x-bzip2',
  zst: 'application/zstd',
  tzst: 'application/zstd',
  rpm: 'application/x-rpm',
  exr: 'image/x-exr',
  jp2: 'image/jp2',
  j2k: 'image/x-jp2-codestream',
  jpf: 'image/jpx',
  jpx: 'image/jpx',
  jpm: 'image/jpm',
  jxl: 'image/jxl',
  chm: 'application/vnd.ms-htmlhelp',
  djvu: 'image/vnd.djvu',
  djv: 'image/vnd.djvu',
  wpd: 'application/vnd.wordperfect',
  hwp: 'application/x-hwp',
  hwt: 'application/x-hwt',
  wma: 'audio/x-ms-wma',
  ape: 'audio/x-ape',
  amr: 'audio/amr',
  mka: 'audio/x-matroska',
  wv: 'audio/wavpack',
  mpc: 'audio/x-musepack',
  tta: 'audio/x-tta',
  qoa: 'audio/qoa',
  dsf: 'audio/x-dsf',
  dff: 'audio/x-dff',
  gsm: 'audio/x-gsm',
  mid: 'audio/midi',
  midi: 'audio/midi',
  rmi: 'audio/mid',
  kar: 'audio/midi',
  sqlite: 'application/vnd.sqlite3',
  sqlite3: 'application/vnd.sqlite3',
  db: 'application/vnd.sqlite3',
  parquet: 'application/vnd.apache.parquet',
  avro: 'application/avro',
  orc: 'application/vnd.apache.orc',
  ttc: 'font/collection',
  otc: 'font/collection',
  eot: 'application/vnd.ms-fontobject',
  dmg: 'application/x-apple-diskimage',
}

/** 全档 canonical MIME(上传档 + 仅渲染档)。 */
export const MIME_BY_EXT: Readonly<Record<string, string>> = {
  ...UPLOAD_DOCUMENT_MIME_BY_EXT,
  ...UPLOAD_IMAGE_MIME_BY_EXT,
  ...UPLOAD_VIDEO_MIME_BY_EXT,
  ...UPLOAD_AUDIO_MIME_BY_EXT,
  ...RENDER_ONLY_MIME_BY_EXT,
}

/** canonical MIME → 首选扩展名(无点;固定首选,避免同名 MIME 的多个扩展名+jitter)。 */
const EXT_BY_CANONICAL_MIME: Readonly<Record<string, string>> = {
  ...Object.fromEntries(
    Object.entries(MIME_BY_EXT).map(([ext, mime]) => [mime.toLowerCase(), ext]),
  ),
  'text/plain': 'txt',
  'text/markdown': 'md',
  'image/jpeg': 'jpg',
  'application/zip': 'zip',
}

/** 服务端/客户端常见的非 canonical MIME 别名(只用于反查扩展名,不进上传白名单)。 */
const EXT_BY_MIME_ALIAS: Readonly<Record<string, string>> = {
  'image/jpg': 'jpg',
  'image/pjpeg': 'jpg',
  'image/x-png': 'png',
  'image/x-icon': 'ico',
  'application/x-zip-compressed': 'zip',
  'text/x-markdown': 'md',
  'audio/x-m4a': 'm4a',
  'audio/mp3': 'mp3',
  'audio/x-wav': 'wav',
  'audio/vnd.wave': 'wav',
  'audio/x-ogg': 'ogg',
  'audio/x-flac': 'flac',
  'audio/vorbis': 'oga',
  'audio/webm': 'weba',
  'video/x-m4v': 'm4v',
  'video/mov': 'mov',
}

/** 扩展名(可带点/可带路径)→ canonical MIME;未登记返回 fallback。 */
export function mimeOfExt(ext: string, fallback = 'application/octet-stream'): string {
  const key = ext.toLowerCase().replace(/^\./, '')
  return MIME_BY_EXT[key] ?? fallback
}

/** 文件名/路径/URL → canonical MIME;未登记返回 fallback。 */
export function mimeOfFile(
  name: string | null | undefined,
  fallback = 'application/octet-stream',
): string {
  return mimeOfExt(fileExtOf(name ?? ''), fallback)
}

/** MIME → 首选扩展名(无点);忽略 charset 等参数;未登记返回空串。 */
export function extOfMime(mime: string | null | undefined): string {
  const normalized = (mime ?? '').split(';')[0]?.trim().toLowerCase() ?? ''
  return EXT_BY_CANONICAL_MIME[normalized] ?? EXT_BY_MIME_ALIAS[normalized] ?? ''
}

/** 图片档 canonical MIME;非图片档(含未知)返回 fallback。 */
export function imageMimeOfFile(name: string | null | undefined, fallback = 'image/jpeg'): string {
  const mime = mimeOfFile(name, fallback)
  return mime.startsWith('image/') ? mime : fallback
}

/** 文本导出用 MIME(统一带 charset=utf-8);未知文本档回退 text/plain。 */
export function textMimeOfExt(ext: string): string {
  const mime = mimeOfExt(ext, 'text/plain')
  if (
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    mime === 'application/x-ndjson' ||
    mime === 'application/xml' ||
    mime === 'application/yaml'
  ) {
    return `${mime};charset=utf-8`
  }
  return 'text/plain;charset=utf-8'
}

/** 上传准入键集(唯一派生入口;upload-policy 直接用,不再维护第二份数组)。 */
export const UPLOAD_MIME_EXTS: readonly string[] = Object.freeze(
  Object.keys(UPLOAD_MIME_ALIASES_BY_EXT),
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
