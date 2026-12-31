// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 文档能力唯一源(2026-12-14 立)。
 *
 * 这些集合回答"某档能不能做某件事",不是 MIME 表,也不是上传白名单:
 *  - AI_ANALYZE_EXTS: 可做正文分析(与 API document-text-extract 的 DOCUMENT_TEXT_EXTS 同集);
 *  - MARKDOWN_CONVERT_EXTS: 可转 Markdown(与 API anydoc 主路径 + 纯文本直读同集);
 *  - TEXT_REVISION_EXTS: AI 修订稿可按原扩展名安全回写;
 *  - REVISE_EXTS: AI 修订入口可接的文档面(doc/docx/pdf + 文本类)。
 *
 * web 的 `file-preview-kind.ts`、RN 的 PDF 工具、后续任何端都必须从这里取,
 * 不得再写第二张 `new Set([...])` 能力表。
 */

import {
  UPLOAD_AUDIO_MIME_BY_EXT,
  UPLOAD_DOCUMENT_MIME_BY_EXT,
  UPLOAD_IMAGE_MIME_BY_EXT,
  UPLOAD_VIDEO_MIME_BY_EXT,
} from './file-mime'

export const AI_ANALYZE_EXTS: ReadonlySet<string> = new Set([
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  // 与 LIBREOFFICE_INPUT_EXTS 的 Office 宏/模板/旧版放映档同集:统一查看器可打开,AI 正文提取同步支持
  'xlsm',
  'docm',
  'dot',
  'dotx',
  'dotm',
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
  'ppt',
  'pptx',
  'odt',
  'odp',
  'ods',
  'rtf',
  'epub',
  'csv',
  'tsv',
  'txt',
  'md',
  'markdown',
  'json',
  'ibase',
  'imind',
  'iboard',
  'html',
  'htm',
  // 2026-12-27 画布文件互通：随安全上传面接入的统一查看器纯文本/结构化数据/邮件档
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
])

export const MARKDOWN_CONVERT_EXTS: ReadonlySet<string> = new Set([
  'doc',
  'docx',
  'ppt',
  'pptx',
  'xls',
  'xlsx',
  'xlsm',
  'ods',
  'odt',
  'odp',
  'rtf',
  'epub',
  'csv',
  'pdf',
  'txt',
  'md',
  'markdown',
])

export const TEXT_REVISION_EXTS: ReadonlySet<string> = new Set([
  'txt',
  'text',
  'md',
  'markdown',
  'csv',
  'tsv',
  'log',
  'jsonl',
  'json',
  'html',
  'htm',
])

export const REVISE_EXTS: ReadonlySet<string> = new Set([
  'doc',
  'docx',
  'pdf',
  ...TEXT_REVISION_EXTS,
])

/**
 * 文档中心可浏览的非 Markdown 文件档(办公/表格/文本/图片/音视频/归档)。
 * 从 MIME 档族派生,避免在路由里再抄一份扩展名;md/markdown 由 Markdown 列表单独收。
 */
export const DOCUMENT_CENTER_FILE_EXTS: ReadonlySet<string> = new Set([
  ...Object.keys(UPLOAD_DOCUMENT_MIME_BY_EXT).filter((ext) => ext !== 'md' && ext !== 'markdown'),
  ...Object.keys(UPLOAD_IMAGE_MIME_BY_EXT),
  'svg',
  'avif',
  ...Object.keys(UPLOAD_VIDEO_MIME_BY_EXT),
  ...Object.keys(UPLOAD_AUDIO_MIME_BY_EXT),
  'glb',
  'gltf',
  'obj',
  'stl',
])

/**
 * LibreOffice 可安全转换的输入档(API /office/preview 与 Web OFFICE_CONVERT_EXTS 同一份):
 *  - 基础集从 Markdown 转换能力集派生,去掉 PDF/纯文本直读档(epub 由 Web 阅读器承载,不进转换);
 *  - 另含 Office 宏/模板/旧版放映档(docm/dotx/xlsm/xltx/pptm/pps/pot 等),LibreOffice 只读内容、
 *    不执行宏,统一转 PDF 预览。
 */
export const LIBREOFFICE_INPUT_EXTS: ReadonlySet<string> = new Set([
  ...[...MARKDOWN_CONVERT_EXTS].filter(
    (ext) => !['pdf', 'epub', 'csv', 'md', 'markdown', 'xlsm'].includes(ext),
  ),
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

/**
 * 旧版 Office / OpenDocument 档 → 可编辑副本目标格式(2026-01-01 立)。
 *
 * 只回答「这档转成哪种可编辑 OOXML」:Writer 族 → docx,Calc 族 → xlsx,Impress 族 → pptx。
 * 已经是可编辑 OOXML 的 docx/xlsx/pptx 不需要副本,刻意不入表。Web 入口、API 端点与
 * 服务端转换都从这张表取,不得再抄第二张映射。
 */
export type EditableCopyTargetExt = 'docx' | 'pptx' | 'xlsx'

export const EDITABLE_COPY_TARGET_EXTS: ReadonlyMap<string, EditableCopyTargetExt> = new Map([
  // Writer 族 → Word 可编辑文档
  ['doc', 'docx'],
  ['docm', 'docx'],
  ['dot', 'docx'],
  ['dotx', 'docx'],
  ['dotm', 'docx'],
  ['rtf', 'docx'],
  ['odt', 'docx'],
  // Calc 族 → Excel 可编辑工作簿
  ['xls', 'xlsx'],
  ['xlsm', 'xlsx'],
  ['xlsb', 'xlsx'],
  ['xlt', 'xlsx'],
  ['xltx', 'xlsx'],
  ['xltm', 'xlsx'],
  ['ods', 'xlsx'],
  // Impress 族 → PowerPoint 可编辑演示
  ['ppt', 'pptx'],
  ['pptm', 'pptx'],
  ['pot', 'pptx'],
  ['potx', 'pptx'],
  ['potm', 'pptx'],
  ['pps', 'pptx'],
  ['ppsx', 'pptx'],
  ['ppsm', 'pptx'],
  ['odp', 'pptx'],
])

/** 可编辑副本允许的输入扩展名集合(从上面的映射表派生,保持单一真相源)。 */
export const EDITABLE_COPY_INPUT_EXTS: ReadonlySet<string> = new Set(
  EDITABLE_COPY_TARGET_EXTS.keys(),
)

/** v1 知识库上传契约:在通用文档档上额外接受 xlsm/log/html/htm(仅解析,不执行)。 */
export const KNOWLEDGE_UPLOAD_EXTS: ReadonlySet<string> = new Set([
  'xlsx',
  'xlsm',
  'xls',
  'csv',
  'pdf',
  'docx',
  'md',
  'markdown',
  'txt',
  'log',
  'html',
  'htm',
])

/** 会员名册导入:只收表格档。 */
export const SPREADSHEET_IMPORT_EXTS: ReadonlySet<string> = new Set(['csv', 'xlsx', 'xls'])

/** Excel-only 导入端点:CSV 有独立语义,不在本集。 */
export const SPREADSHEET_EXCEL_EXTS: ReadonlySet<string> = new Set(['xlsx', 'xls'])

/** exceljs 原生工作簿读写面:只认 OOXML 工作簿(宏档只读不执行)。 */
export const SPREADSHEET_WORKBOOK_EXTS: ReadonlySet<string> = new Set(['xlsx', 'xlsm'])

/** 纯文本档:本地直读,不进 anydoc/LibreOffice。 */
export const PLAIN_TEXT_EXTS: ReadonlySet<string> = new Set(['txt', 'md', 'markdown'])
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
