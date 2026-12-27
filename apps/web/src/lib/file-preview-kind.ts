// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 全格式预览判型(2026-11-26 立)。
 *
 * 单一真相源:文档中心 / AI 面板 / 工作区项目文件都从这里拿"这个后缀该用哪个渲染器",
 * 调用侧不得再写第二张支持表。判型只按扩展名(不嗅内容):文件名不可信时,
 * 渲染器自身仍会做类型校验与失败卡,这里是**选路**不是**担保**。
 *
 * 与后端的对应关系:
 *  - apps/api/src/utils/file-type-validator.ts EXT_MIME_MAP 是上传准入表(image/audio/video);
 *  - office-preview 的 SUPPORTED_EXTS 只是本表 OFFICE_RENDER_EXTS 的别名;
 *  - FilePreview 画廊的视频判据直接用本表 VIDEO_EXTS。
 * 本表是全仓唯一的"档 → 渲染器"判型/能力表,调用侧不得再写第二张支持表。
 */

import {
  AI_ANALYZE_EXTS,
  MARKDOWN_CONVERT_EXTS,
  REVISE_EXTS as SHARED_REVISE_EXTS,
  TEXT_REVISION_EXTS,
  fileExtOf,
  UPLOADABLE_EXTS,
  UPLOAD_IMAGE_MIME_BY_EXT,
} from '@ihui/shared/utils'

export { UPLOADABLE_EXTS }

type PreviewKind =
  | 'image'
  | 'video'
  | 'audio'
  | 'pdf'
  | 'office'
  | 'delimited'
  | 'bitable'
  | 'text'
  | 'three'
  | 'font'
  | 'archive'
  | 'epub'
  | 'email'
  | 'download'

/** 相机 RAW 档:统一提取内嵌 JPEG 预览图(各品牌容器共用 raw-preview.ts)。 */
export const RAW_IMAGE_EXTS: ReadonlySet<string> = new Set([
  '3fr',
  'arw',
  'cap',
  'cr2',
  'cr3',
  'crw',
  'dcr',
  'dcs',
  'dng',
  'drf',
  'eip',
  'erf',
  'fff',
  'gpr',
  'iiq',
  'k25',
  'kdc',
  'mdc',
  'mef',
  'mfw',
  'mos',
  'mrw',
  'nef',
  'nrw',
  'orf',
  'pef',
  'pxn',
  'raf',
  'raw',
  'rdc',
  'rwl',
  'rw2',
  'sr2',
  'srf',
  'srw',
  'x3f',
])
/** 浏览器原生不能解码的小众/历史位图:由 legacy-image-preview.ts 在内存中解码。 */
export const ADDITIONAL_IMAGE_EXTS: ReadonlySet<string> = new Set([
  'hdr',
  'pcx',
  'pbm',
  'pgm',
  'pnm',
  'pam',
  'ppm',
  'qoi',
  'wbmp',
])
/** 图片档:从 shared 图片 MIME 档派生,svg/avif/ico/tif/tiff/psd/psb/heic/heif/tga/dds/raw/小众位图 仅渲染。 */
const IMAGE_EXTS: ReadonlySet<string> = new Set([
  ...Object.keys(UPLOAD_IMAGE_MIME_BY_EXT),
  'svg',
  'avif',
  'ico',
  'tif',
  'tiff',
  'psd',
  'psb',
  'heic',
  'heif',
  'tga',
  'dds',
  'jfif',
  'pjpeg',
  'pjp',
  'apng',
  'svgz',
  'cur',
  ...ADDITIONAL_IMAGE_EXTS,
  ...RAW_IMAGE_EXTS,
])
/** 视频档:全仓唯一“档 → 视频渲染器”判据;能力口径仍以 shared 媒体 MIME 档为准。 */
const VIDEO_EXTS: ReadonlySet<string> = new Set(['mp4', 'webm', 'mov', 'm4v', 'ogg'])
/** 音频档:全仓唯一“档 → 音频渲染器”判据;ogg 归视频判据,避免双分支。opus/oga 为 Ogg Opus/Vorbis 音频,weba 为 WebM 音频,m4b 为 MP4 有声书。 */
const AUDIO_EXTS: ReadonlySet<string> = new Set([
  'm4a',
  'm4b',
  'mp3',
  'wav',
  'aac',
  'flac',
  'opus',
  'oga',
  'weba',
])
/** 浏览器内真渲染的 Office 扩展名(OfficePreview 能力边界,全仓唯一一份)。 */
export const OFFICE_RENDER_EXTS: ReadonlySet<string> = new Set(['docx', 'xlsx', 'xls', 'pptx'])
/**
 * 浏览器不解析、交服务端 LibreOffice 转 PDF 的旧版 Office/ODF/宏与模板扩展名。
 * 与 shared document-capabilities 的 LIBREOFFICE_INPUT_EXTS 同集(API 转换准入表同一份)。
 */
export const OFFICE_CONVERT_EXTS: ReadonlySet<string> = new Set([
  'doc',
  'ppt',
  'odt',
  'odp',
  'ods',
  'rtf',
  'docm',
  'dot',
  'dotx',
  'dotm',
  'xlsm',
  'xlt',
  'xltx',
  'xltm',
  'pptm',
  'pot',
  'potx',
  'potm',
  'pps',
  'ppsx',
  'ppsm',
])
/** 统一办公链可在线编辑的表格扩展名：xlsx 走 XML 写回，xls/ods 走表格库写回，csv/tsv 按分隔文本编辑导出。 */
export const SPREADSHEET_EDIT_EXTS: ReadonlySet<string> = new Set([
  'xlsx',
  'xls',
  'csv',
  'tsv',
  'ods',
])
export function isSpreadsheetEditExt(ext: string): ext is 'xlsx' | 'xls' | 'csv' | 'tsv' | 'ods' {
  return SPREADSHEET_EDIT_EXTS.has(ext.replace(/^\./, '').toLowerCase())
}
/** 多维表格档：统一办公链自有的结构化数据文件（JSON 结构，扩展名 .ibase）。 */
export const BITABLE_EXTS: ReadonlySet<string> = new Set(['ibase'])
/** 统一办公打印支持的格式：PDF + 浏览器真渲染 Office + 服务端转 PDF 的旧格式 Office。 */
export const PRINTABLE_EXTS: ReadonlySet<string> = new Set([
  'pdf',
  ...OFFICE_RENDER_EXTS,
  ...OFFICE_CONVERT_EXTS,
])
export function isPrintableExt(ext: string): boolean {
  return PRINTABLE_EXTS.has(ext.replace(/^\./, '').toLowerCase())
}
/** Office 族 = 浏览器真渲染 + 服务端 LibreOffice 转换(epub 已由独立阅读器承载,不在此列)。 */
const OFFICE_EXTS: ReadonlySet<string> = new Set([...OFFICE_RENDER_EXTS, ...OFFICE_CONVERT_EXTS])
/** AI 正文分析 / 转 Markdown / AI 修订三个文档能力面:实现只在 shared `document-capabilities`,这里同源转出 */
export { AI_ANALYZE_EXTS, MARKDOWN_CONVERT_EXTS, TEXT_REVISION_EXTS }
/** 会议纪要可处理的来源：可提取正文的文档，或可转写为文字的音频文件。 */
export function isMeetingMinutesSource(name: string): boolean {
  const ext = previewExtOf(name)
  return (AI_ANALYZE_EXTS.has(ext) && !BITABLE_EXTS.has(ext)) || previewKindOf(ext) === 'audio'
}

export function canReviseDocumentName(name: string): boolean {
  const ext = previewExtOf(name)
  return ext.length > 0 && SHARED_REVISE_EXTS.has(ext)
}

/** 3D 档(与 ThreeDViewer 的加载器分支同集)。 */
const THREE_EXTS: ReadonlySet<string> = new Set([
  'glb',
  'gltf',
  'obj',
  'stl',
  'ply',
  'dae',
  'fbx',
  '3ds',
  '3mf',
  'amf',
  'wrl',
  'vrml',
])
/** 字体档:浏览器 FontFace 原样渲染的本机/网络字体。 */
const FONT_EXTS: ReadonlySet<string> = new Set(['ttf', 'otf', 'woff', 'woff2'])
/** 压缩归档档:ZIP(含 KMZ)/TAR/TAR.GZ/GZ/RAR(目录浏览 + 未压缩条目)解包预览。 */
const ARCHIVE_EXTS: ReadonlySet<string> = new Set(['zip', 'tar', 'tgz', 'gz', 'rar', 'kmz'])
/** EPUB 电子书档:JSZip + OPF spine 章节阅读。 */
const EPUB_EXTS: ReadonlySet<string> = new Set(['epub'])
/** 邮件档:EML (RFC 822) 与 Outlook MSG 头/正文/附件解析预览(同一邮件预览组件)。 */
const EMAIL_EXTS: ReadonlySet<string> = new Set(['eml', 'msg'])
/** 文本档(含代码与网页源码;html 只按源码读,不当 HTML 执行)。 */
const TEXT_EXTS: ReadonlySet<string> = new Set([
  'txt',
  'md',
  'markdown',
  'json',
  'jsonl',
  'log',
  'yaml',
  'yml',
  'toml',
  'ini',
  'cfg',
  'conf',
  'xml',
  'html',
  'htm',
  'css',
  'scss',
  'less',
  'js',
  'jsx',
  'mjs',
  'cjs',
  'ts',
  'tsx',
  'py',
  'go',
  'rs',
  'java',
  'kt',
  'c',
  'cpp',
  'h',
  'hpp',
  'cs',
  'php',
  'rb',
  'swift',
  'sh',
  'bash',
  'sql',
  'diff',
  'patch',
  'env',
  'text',
  'jsonc',
  'json5',
  'mdx',
  'mdown',
  'mkd',
  'rmd',
  'ipynb',
  'rst',
  'adoc',
  'asciidoc',
  'org',
  'srt',
  'vtt',
  'ass',
  'ssa',
  'lrc',
  'nfo',
  'tex',
  'bib',
  'sty',
  'cls',
  'xsl',
  'xslt',
  'xsd',
  'dtd',
  'plist',
  'csproj',
  'sln',
  'vcxproj',
  'fsproj',
  'props',
  'targets',
  'http',
  'rest',
  'lock',
  'tsbuildinfo',
  'map',
  'vue',
  'svelte',
  'astro',
  'dart',
  'lua',
  'r',
  'jl',
  'scala',
  'sbt',
  'kts',
  'groovy',
  'gradle',
  'pl',
  'pm',
  'ex',
  'exs',
  'erl',
  'hrl',
  'fs',
  'fsx',
  'clj',
  'cljs',
  'hs',
  'nim',
  'zig',
  'v',
  'sv',
  'svh',
  'vhd',
  'vhdl',
  'asm',
  's',
  'm',
  'mm',
  'vb',
  'vbs',
  'vbe',
  'wsf',
  'bat',
  'cmd',
  'ps1',
  'psm1',
  'psd1',
  'reg',
  'inf',
  'awk',
  'sed',
  'tcl',
  'zsh',
  'fish',
  'ksh',
  'csh',
  'pas',
  'elm',
  'cu',
  'cuh',
  'glsl',
  'hlsl',
  'wgsl',
  'frag',
  'vert',
  'proto',
  'graphql',
  'gql',
  'thrift',
  'avsc',
  'tf',
  'tfvars',
  'hcl',
  'nix',
  'sol',
  'properties',
  'cmake',
  'mk',
  'editorconfig',
  'gitignore',
  'gitattributes',
  'gitmodules',
  'npmrc',
  'nvmrc',
  'yarnrc',
  'babelrc',
  'browserslistrc',
  'dockerignore',
  'eslintrc',
  'prettierrc',
  'stylelintrc',
  'envrc',
  'dockerfile',
  'makefile',
  'license',
  'licence',
  'readme',
  'changelog',
  'authors',
  'notice',
  'gemfile',
  'rakefile',
  'procfile',
  'vagrantfile',
  'jenkinsfile',
  'ps',
  'eps',
  'ics',
  'vcf',
  'm3u',
  'm3u8',
  'cue',
  'kml',
  'gpx',
  'geojson',
  'topojson',
  'har',
  'wkt',
  'webmanifest',
  'mts',
  'cts',
  'coffee',
  'hbs',
  'handlebars',
  'ejs',
  'pug',
  'jade',
  'slim',
  'haml',
  'styl',
  'sass',
  'jinja',
  'jinja2',
  'j2',
  'twig',
  'liquid',
  'njk',
  'mustache',
  'jsonnet',
  'libsonnet',
  'rego',
  'url',
  'webloc',
  'desktop',
  'service',
  'socket',
  'timer',
  'mount',
  'rules',
  'prisma',
  'pem',
  'crt',
  'csr',
  'xbm',
  'xpm',
  'sbv',
  'smi',
])

/** 无后缀常见文本文件名:统一归到同名小写键,进 TEXT_EXTS 走文本预览。 */
const NO_EXT_TEXT_NAMES: ReadonlySet<string> = new Set([
  'makefile',
  'dockerfile',
  'license',
  'licence',
  'readme',
  'changelog',
  'authors',
  'notice',
  'gemfile',
  'rakefile',
  'procfile',
  'vagrantfile',
  'jenkinsfile',
])

/**
 * 从地址取扩展名(去 query/hash,小写无点;无扩展名返回空串)。
 *
 * 唯一实现是 `packages/shared/src/utils/file-ext.ts` 的 `fileExtOf`;
 * 这里只薄委托,走 `@ihui/shared/utils` 桶导出(不再碰曾被判型页 500 的深路径子入口)。
 * 额外只做两层"文件名即类型"的归一(不写第二套扩展名判型):
 *  - dotfile/无后缀文本名(.env / .gitignore / Makefile / LICENSE 等):fileExtOf 会返回空串,
 *    这里按完整文件名回落为同名小写键,否则资源管理器双击这类文件永远只能得到下载卡;
 *  - .env.local / .env.production 等环境档:统一归到 env。
 */
export function previewExtOf(src: string): string {
  const pathPart = (src.split(/[?#]/, 1)[0] ?? '').split(/[\\/]/).pop() ?? ''
  const lowerName = pathPart.toLowerCase()
  if (lowerName.startsWith('.env.')) return 'env'
  if (lowerName.startsWith('.') && lowerName.length > 1 && !lowerName.slice(1).includes('.')) {
    return lowerName.slice(1)
  }
  if (NO_EXT_TEXT_NAMES.has(lowerName)) return lowerName
  return fileExtOf(src)
}

/** 判型(封闭集;未知档一律落 download,由渲染器给"不支持预览 + 下载"出口)。 */
export function previewKindOf(ext: string): PreviewKind {
  const normalized = ext.replace(/^\./, '').toLowerCase()
  if (IMAGE_EXTS.has(normalized)) return 'image'
  if (VIDEO_EXTS.has(normalized)) return 'video'
  if (AUDIO_EXTS.has(normalized)) return 'audio'
  if (normalized === 'pdf' || normalized === 'ai') return 'pdf'
  if (OFFICE_EXTS.has(normalized)) return 'office'
  if (normalized === 'csv' || normalized === 'tsv') return 'delimited'
  if (BITABLE_EXTS.has(normalized)) return 'bitable'
  if (THREE_EXTS.has(normalized)) return 'three'
  if (FONT_EXTS.has(normalized)) return 'font'
  if (ARCHIVE_EXTS.has(normalized)) return 'archive'
  if (EPUB_EXTS.has(normalized)) return 'epub'
  if (EMAIL_EXTS.has(normalized)) return 'email'
  if (TEXT_EXTS.has(normalized)) return 'text'
  return 'download'
}

/**
 * 文档中心的展示档:markdown 单列,其余一律取 previewKindOf。
 * 文档中心/列表徽章/筛选项只认这一处,API 不再自行分型。
 */
export type DocumentFormat = 'markdown' | PreviewKind

export function documentFormatOf(nameOrPath: string): DocumentFormat {
  const ext = previewExtOf(nameOrPath)
  if (ext === 'md' || ext === 'markdown') return 'markdown'
  return previewKindOf(ext)
}

/**
 * 该档是否应该交给"文件查看器"打开(IDE 文件树、工作区文件列表用)。
 * 文本/代码档仍进编辑器;未知无扩展名档也保持编辑器(可能是无后缀的文本);
 * 只有明确判为媒体/文档/表格/3D/字体/归档/EPUB/邮件才换查看器。
 */
export function needsFileViewer(ext: string): boolean {
  const normalized = ext.replace(/^\./, '').toLowerCase()
  return previewKindOf(normalized) !== 'text' && previewKindOf(normalized) !== 'download'
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
