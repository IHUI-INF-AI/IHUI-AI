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
  AI_ANALYZE_EXTS as SHARED_AI_ANALYZE_EXTS,
  MARKDOWN_CONVERT_EXTS as SHARED_MARKDOWN_CONVERT_EXTS,
  REVISE_EXTS as SHARED_REVISE_EXTS,
  TEXT_REVISION_EXTS as SHARED_TEXT_REVISION_EXTS,
  fileExtOf,
  UPLOADABLE_EXTS,
  UPLOAD_AUDIO_MIME_BY_EXT,
  UPLOAD_IMAGE_MIME_BY_EXT,
  UPLOAD_VIDEO_MIME_BY_EXT,
} from '@ihui/shared/utils'

export { UPLOADABLE_EXTS }

export type PreviewKind =
  'image' | 'video' | 'audio' | 'pdf' | 'office' | 'delimited' | 'text' | 'three' | 'download'

/** 图片档:从 shared 图片 MIME 档派生,svg/avif 仅渲染。 */
const IMAGE_EXTS: ReadonlySet<string> = new Set([
  ...Object.keys(UPLOAD_IMAGE_MIME_BY_EXT),
  'svg',
  'avif',
])
/** 视频档:从 shared 视频 MIME 档派生,ogg 作为历史视频容器保留。 */
const VIDEO_EXTS: ReadonlySet<string> = new Set([
  ...Object.keys(UPLOAD_VIDEO_MIME_BY_EXT),
  'ogg',
])
/** 音频档:从 shared 音频 MIME 档派生;ogg 归视频判据,避免双分支。 */
const AUDIO_EXTS: ReadonlySet<string> = new Set(
  Object.keys(UPLOAD_AUDIO_MIME_BY_EXT).filter((ext) => ext !== 'ogg'),
)
/** 浏览器内真渲染的 Office 扩展名(OfficePreview 能力边界,全仓唯一一份)。 */
export const OFFICE_RENDER_EXTS: ReadonlySet<string> = new Set(['docx', 'xlsx', 'xls', 'pptx'])
/** 浏览器不解析、交服务端 LibreOffice 转 PDF 的旧版 Office/ODF 扩展名。 */
export const OFFICE_CONVERT_EXTS: ReadonlySet<string> = new Set([
  'doc',
  'ppt',
  'odt',
  'odp',
  'ods',
  'rtf',
])
/** Office 族 = 真渲染 + 服务端转换 + 只给"不支持"卡的 epub。 */
const OFFICE_EXTS: ReadonlySet<string> = new Set([
  ...OFFICE_RENDER_EXTS,
  ...OFFICE_CONVERT_EXTS,
  'epub',
])
/** AI 正文分析支持面(唯一源 `@ihui/shared/utils` 的 document-capabilities)。 */
export const AI_ANALYZE_EXTS: ReadonlySet<string> = SHARED_AI_ANALYZE_EXTS
/** 工作区“转 Markdown”支持面(唯一源同上)。 */
export const MARKDOWN_CONVERT_EXTS: ReadonlySet<string> = SHARED_MARKDOWN_CONVERT_EXTS

/** AI 修订稿可按原扩展名安全回写的文本类格式。 */
export const TEXT_REVISION_EXTS: ReadonlySet<string> = SHARED_TEXT_REVISION_EXTS
/** AI 修订入口可接的文档面:doc/docx/pdf/纯文本;xlsx/pptx 走导出兜底,不在正文改写面。 */
export const REVISE_EXTS: ReadonlySet<string> = SHARED_REVISE_EXTS
export function canReviseDocumentName(name: string): boolean {
  const ext = previewExtOf(name)
  return ext.length > 0 && REVISE_EXTS.has(ext)
}

/** 3D 档(与 FilePreview 的 ThreeDViewer 分支同集)。 */
const THREE_EXTS: ReadonlySet<string> = new Set(['glb', 'gltf', 'obj', 'stl'])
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
])

/**
 * 从地址取扩展名(去 query/hash,小写无点;无扩展名返回空串)。
 *
 * 唯一实现是 `packages/shared/src/utils/file-ext.ts` 的 `fileExtOf`;
 * 这里只薄委托,走 `@ihui/shared/utils` 桶导出(不再碰曾被判型页 500 的深路径子入口)。
 */
export function previewExtOf(src: string): string {
  return fileExtOf(src)
}

/** 判型(封闭集;未知档一律落 download,由渲染器给"不支持预览 + 下载"出口)。 */
export function previewKindOf(ext: string): PreviewKind {
  const normalized = ext.replace(/^\./, '').toLowerCase()
  if (IMAGE_EXTS.has(normalized)) return 'image'
  if (VIDEO_EXTS.has(normalized)) return 'video'
  if (AUDIO_EXTS.has(normalized)) return 'audio'
  if (normalized === 'pdf') return 'pdf'
  if (OFFICE_EXTS.has(normalized)) return 'office'
  if (normalized === 'csv' || normalized === 'tsv') return 'delimited'
  if (THREE_EXTS.has(normalized)) return 'three'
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
 * 只有明确判为媒体/文档/表格/3D 或 zip 归档案才换查看器。
 */
export function needsFileViewer(ext: string): boolean {
  const normalized = ext.replace(/^\./, '').toLowerCase()
  if (normalized === 'zip') return true
  return previewKindOf(normalized) !== 'text' && previewKindOf(normalized) !== 'download'
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
