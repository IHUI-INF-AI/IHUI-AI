// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { fetchRaw } from '@/lib/api'

/**
 * 预览组件统一取字节:优先裸 fetch(blob:/已签名 URL),失败时回落统一 fetchRaw(带鉴权/设备头)。
 * 只做字节获取,不解析、不建第二套预览判型。
 */
export async function fetchPreviewBytes(src: string, signal?: AbortSignal): Promise<Uint8Array> {
  try {
    const response = await fetch(src, signal ? { signal } : undefined)
    if (response.ok) return new Uint8Array(await response.arrayBuffer())
  } catch (error) {
    if (signal?.aborted) throw error
  }
  const blob = await fetchRaw(src, signal ? { signal } : undefined)
  return new Uint8Array(await blob.arrayBuffer())
}

/** 人类可读字节数(预览信息行统一实现,不另起多份格式化)。 */
export function formatPreviewBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`
}

/** 常见格式的 Blob MIME(只服务于新窗口/解包条目生成 blob: URL,不参与判型选路)。 */
const BLOB_MIME_BY_EXT: Readonly<Record<string, string>> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  svg: 'image/svg+xml',
  svgz: 'image/svg+xml',
  avif: 'image/avif',
  apng: 'image/apng',
  ico: 'image/x-icon',
  cur: 'image/x-icon',
  jfif: 'image/jpeg',
  pjpeg: 'image/jpeg',
  pjp: 'image/jpeg',
  psd: 'image/vnd.adobe.photoshop',
  psb: 'image/vnd.adobe.photoshop',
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
  rar: 'application/vnd.rar',
  cbr: 'application/vnd.comicbook-rar',
  cbz: 'application/vnd.comicbook+zip',
  usdz: 'model/vnd.usdz+zip',
  kmz: 'application/vnd.google-earth.kmz',
  ai: 'application/pdf',
  pdf: 'application/pdf',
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
  mp4: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  m4v: 'video/mp4',
  ogg: 'audio/ogg',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  m4b: 'audio/mp4',
  aac: 'audio/aac',
  flac: 'audio/flac',
  opus: 'audio/opus',
  oga: 'audio/ogg',
  weba: 'audio/webm',
  ttf: 'font/ttf',
  otf: 'font/otf',
  woff: 'font/woff',
  woff2: 'font/woff2',
  epub: 'application/epub+zip',
  eml: 'message/rfc822',
  msg: 'application/vnd.ms-outlook',
}

export function blobForBytes(bytes: Uint8Array, ext = ''): Blob {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return new Blob([copy.buffer], {
    type: BLOB_MIME_BY_EXT[ext.toLowerCase()] ?? 'application/octet-stream',
  })
}
