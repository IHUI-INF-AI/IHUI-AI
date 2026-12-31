// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { KNOWLEDGE_UPLOAD_EXTS } from '@ihui/shared/utils'
import { OFFICE_CONVERT_EXTS, OFFICE_RENDER_EXTS } from '@/lib/file-preview-kind'

/**
 * 办公能力单一真相源守卫(2026-12-13 机主定案)。
 *
 * 这里不测渲染细节,只钉住"入口只有一套":
 *  - 业务页面不得绕过统一查看器直接引 PDF/Office 底层渲染器;
 *  - 已删除的 PdfFilePreview 不得复活;
 *  - RichFilePreview 别名层与 file-preview barrel 已删除,不得回潮;
 *  - 统一派发器仍以 file-preview-kind.ts 为唯一判型入口。
 */

const HERE = path.dirname(fileURLToPath(import.meta.url))
const WEB_ROOT = path.resolve(HERE, '..', '..', '..', '..')
const SRC_ROOT = path.join(WEB_ROOT, 'src')
const APP_ROOT = path.join(WEB_ROOT, 'app')

const MEDIA_DIR = 'src/components/media/'
const API_FEATURE_CENTER = path.resolve(WEB_ROOT, '..', 'api/src/routes/feature-center.ts')
const ALLOWED_PDF_VIEWER_IMPORTERS = new Set([
  `${MEDIA_DIR}FilePreview.tsx`,
  `${MEDIA_DIR}office-convert-preview.tsx`,
])
const ALLOWED_OFFICE_PREVIEW_IMPORTERS = new Set([`${MEDIA_DIR}FilePreview.tsx`])


function walk(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === 'node_modules' || entry.name === '__tests__' || entry.name === '__mocks__') {
      return []
    }
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return walk(full)
    if (!/\.(ts|tsx)$/.test(entry.name) || /\.(test|spec)\./.test(entry.name)) return []
    return [full]
  })
}

function relativeOf(file: string): string {
  return path.relative(WEB_ROOT, file).replaceAll('\\', '/')
}

function sourceFiles(): string[] {
  return [...walk(SRC_ROOT), ...walk(APP_ROOT)]
}

function violationsOf(pattern: RegExp, allowed: ReadonlySet<string>): string[] {
  return sourceFiles()
    .filter((file) => pattern.test(readFileSync(file, 'utf8')))
    .map(relativeOf)
    .filter((file) => !allowed.has(file))
}

describe('办公能力单一真相源', () => {
  it('业务页面不得绕过统一查看器直接引 PDFViewer', () => {
    const violations = violationsOf(/from\s+['"][^'"]*PDFViewer['"]/, ALLOWED_PDF_VIEWER_IMPORTERS)
    expect(violations, `只允许 ${[...ALLOWED_PDF_VIEWER_IMPORTERS].join(', ')}`).toEqual([])
  })

  it('业务页面不得绕过 FilePreview 直接引 OfficePreview', () => {
    const violations = violationsOf(
      /import\s*\{[^}]*\bOfficePreview\b[^}]*\}\s*from\s*['"][^'"]*office-preview['"]/s,
      ALLOWED_OFFICE_PREVIEW_IMPORTERS,
    )
    expect(violations, `只允许 ${[...ALLOWED_OFFICE_PREVIEW_IMPORTERS].join(', ')}`).toEqual([])
  })

  it('已退役的 PdfFilePreview 不得被新入口引用', () => {
    const violations = violationsOf(/\bPdfFilePreview\b/, new Set())
    expect(violations).toEqual([])
  })

  it('旧别名测试文件名也不得残留', () => {
    expect(
      existsSync(
        path.join(WEB_ROOT, 'src/components/file-preview/__tests__/rich-file-preview.test.tsx'),
      ),
    ).toBe(false)
  })
  it('RichFilePreview 别名层已删除且不得回潮', () => {
    expect(
      existsSync(path.join(WEB_ROOT, 'src/components/file-preview/rich-file-preview.tsx')),
    ).toBe(false)
    const violations = sourceFiles()
      .filter((file) => /\bRichFilePreview\b/.test(readFileSync(file, 'utf8')))
      .map(relativeOf)
    expect(violations).toEqual([])
  })

  it('file-preview barrel 已删除,业务只可按文件直引', () => {
    expect(existsSync(path.join(WEB_ROOT, 'src/components/file-preview/index.ts'))).toBe(false)
    const violations = sourceFiles()
      .filter((file) =>
        /from\s+['"][^'"]*\/components\/file-preview['"]/.test(readFileSync(file, 'utf8')),
      )
      .map(relativeOf)
    expect(violations).toEqual([])
  })

  it('会话流直连统一派发器,不得回到别名层', () => {
    const wired = readFileSync(
      path.join(WEB_ROOT, 'src/components/ai/markdown-stream.tsx'),
      'utf8',
    )
    const links = readFileSync(
      path.join(WEB_ROOT, 'src/components/ai/markdown-stream-links.tsx'),
      'utf8',
    )
    const primitives = readFileSync(
      path.join(WEB_ROOT, 'src/components/ai/markdown-stream-primitives.tsx'),
      'utf8',
    )
    // 2026-12-17 首屏瘦身拆分后:入口 markdown-stream 把链接/图片/视频渲染委托 links 子模块,
    // 派发器组件经 primitives 动态直连唯一统一派发器(仍是同一唯一实现,不得绕回别名层)。
    expect(wired).toMatch(
      /import\s*\{[^}]*\bMarkdown(?:Link|Image|Video)\b[^}]*\}\s*from\s*['"]\.\/markdown-stream-links['"]/,
    )
    expect(primitives).toMatch(
      /import\(['"]@\/components\/media\/universal-file-preview['"]\)/,
    )
    expect(primitives).toContain('UniversalFilePreview')
    expect(links).toContain('<UniversalFilePreview')
    expect(wired).not.toContain('RichFilePreview')
    expect(links).not.toContain('RichFilePreview')
    expect(primitives).not.toContain('RichFilePreview')
  })

  it('知识库上传 accept 覆盖后端可解析格式,不把图片/压缩包写成可入库', () => {
    const dialog = readFileSync(
      path.join(WEB_ROOT, 'app/(main)/knowledge-rag/UploadDialog.tsx'),
      'utf8',
    )
    const match = /accept="([^"]+)"/.exec(dialog)
    expect(match).not.toBeNull()
    const accepted = new Set((match?.[1] ?? '').split(',').map((ext) => ext.trim()))
    expect([...accepted].sort()).toEqual([...KNOWLEDGE_UPLOAD_EXTS].map((ext) => `.${ext}`).sort())
    expect(accepted.has('.png')).toBe(false)
    expect(accepted.has('.zip')).toBe(false)
    expect(accepted.has('.doc')).toBe(false)
    expect(accepted.has('.ppt')).toBe(false)
    expect(accepted.has('.odt')).toBe(false)
  })

  it('统一派发器仍以 file-preview-kind 为唯一判型入口', () => {
    const source = readFileSync(
      path.join(WEB_ROOT, 'src/components/media/universal-file-preview.tsx'),
      'utf8',
    )
    expect(source).toContain("from '@/lib/file-preview-kind'")
    expect(source).toContain('previewKindOf(resolvedExt)')
  })

  it('Office 能力表只允许在 file-preview-kind 定义', () => {
    // 2026-12 拆分:SUPPORTED_EXTS 别名沉淀到 office-preview-helpers,源头仍是 file-preview-kind 的 OFFICE_RENDER_EXTS
    const office = readFileSync(
      path.join(WEB_ROOT, 'src/components/media/office-preview-helpers.ts'),
      'utf8',
    )
    expect(office).toContain('SUPPORTED_EXTS = OFFICE_RENDER_EXTS')
    expect(office).not.toMatch(/export const SUPPORTED_EXTS = new Set/)

    const viewer = readFileSync(
      path.join(WEB_ROOT, 'src/components/media/office-preview.tsx'),
      'utf8',
    )
    expect(viewer).not.toMatch(/export const SUPPORTED_EXTS = new Set/)

    const universal = readFileSync(
      path.join(WEB_ROOT, 'src/components/media/universal-file-preview.tsx'),
      'utf8',
    )
    expect(universal).toContain('OFFICE_RENDER_EXTS.has(resolvedExt)')
    expect(universal).toContain('OFFICE_CONVERT_EXTS.has(resolvedExt)')
    expect(universal).not.toMatch(/CONVERTIBLE_OFFICE_EXTS|SUPPORTED_EXTS/)

    const kind = readFileSync(path.join(WEB_ROOT, 'src/lib/file-preview-kind.ts'), 'utf8')
    expect(kind).toContain('export const OFFICE_RENDER_EXTS')
    expect(kind).toContain('export const OFFICE_CONVERT_EXTS')
  })

  it('对象存储旧页面目录已物理删除，不得回潮', () => {
    expect(existsSync(path.join(WEB_ROOT, 'app/(main)/admin/oss/files'))).toBe(false)
  })

  it('media barrel 不得再导出 PDFViewer 给业务页直用', () => {
    const source = readFileSync(path.join(WEB_ROOT, 'src/components/media/index.ts'), 'utf8')
    expect(source).not.toContain('export { PDFViewer }')
  })

  it('FilePreview 自动判型也必须走唯一判型表,不得再维护扩展名数组', () => {
    const source = readFileSync(path.join(WEB_ROOT, 'src/components/media/FilePreview.tsx'), 'utf8')
    expect(source).toContain('previewKindOf(normalizedExt || previewExtOf(url))')
    expect(source).not.toMatch(/\[\s*'doc'\s*,\s*'docx'/)
    expect(source).not.toMatch(/\[\s*'glb'\s*,\s*'gltf'/)
    expect(source).not.toMatch(/\[\s*'png'\s*,\s*'jpg'/)
  })

  it('附件层不得再长出第二张扩展名判型表', () => {
    const source = readFileSync(path.join(WEB_ROOT, 'src/lib/file-preview-attachment.ts'), 'utf8')
    expect(source).not.toMatch(
      /RichPreviewKind|richPreviewKindOf|previewExtFromHref|OFFICEISH_EXTS/,
    )
  })

  it('AI 正文里的文件链接判型也走唯一判型表,不得再写扩展名正则', () => {
    const source = readFileSync(
      path.join(WEB_ROOT, 'src/components/ai/markdown-stream-links.tsx'),
      'utf8',
    )
    expect(source).toContain('previewExtOf(href)')
    expect(source).not.toMatch(/OFFICE_EXT|OFFICEISH_EXTS/)
    expect(source).not.toMatch(/mp4\|webm\|ogg/)
  })

  it('AI 文档分析的前后端格式表必须同集,且前端只在 file-preview-kind 定义', () => {
    const web = readFileSync(
      path.join(WEB_ROOT, 'src/components/media/ai-document-panel.tsx'),
      'utf8',
    )
    const kind = readFileSync(path.join(WEB_ROOT, 'src/lib/file-preview-kind.ts'), 'utf8')
    const api = readFileSync(
      path.join(WEB_ROOT, '..', 'api', 'src', 'services', 'document-text-extract.ts'),
      'utf8',
    )
    expect(web).toContain("from '@/lib/file-preview-kind'")
    expect(web).toContain('AI_ANALYZE_EXTS')
    expect(web).not.toMatch(/const AI_ANALYZE_EXTS = new Set/)
    expect(kind).toMatch(/import\s*\{[\s\S]*?\bAI_ANALYZE_EXTS\b[\s\S]*?\}\s*from\s*'@ihui\/shared\/utils'/)
    expect(kind).not.toMatch(/export const AI_ANALYZE_EXTS/)
    expect(api).toContain('AI_ANALYZE_EXTS')
    expect(api).toContain('export const DOCUMENT_TEXT_EXTS = AI_ANALYZE_EXTS')
    expect(api).not.toMatch(/const DOCUMENT_TEXT_EXTS = new Set/)
  })

  it('media barrel 不得再导出低层 FilePreview', () => {
    const source = readFileSync(path.join(WEB_ROOT, 'src/components/media/index.ts'), 'utf8')
    expect(source).not.toMatch(/export \{ FilePreview \}/)
  })

  it('工作区“转 Markdown”前端只在 file-preview-kind 定义,且与后端支持面同集', () => {
    const web = readFileSync(
      path.join(WEB_ROOT, 'src/components/workspace/file-list.tsx'),
      'utf8',
    )
    const kind = readFileSync(path.join(WEB_ROOT, 'src/lib/file-preview-kind.ts'), 'utf8')
    const api = readFileSync(
      path.join(WEB_ROOT, '..', 'api', 'src', 'services', 'markdown-converter-service.ts'),
      'utf8',
    )
    expect(web).toContain('MARKDOWN_CONVERT_EXTS')
    expect(web).not.toMatch(/const CONVERTIBLE_EXTS = new Set/)
    expect(kind).toMatch(/import\s*\{[\s\S]*?\bMARKDOWN_CONVERT_EXTS\b[\s\S]*?\}\s*from\s*'@ihui\/shared\/utils'/)
    expect(kind).not.toMatch(/export const MARKDOWN_CONVERT_EXTS/)
    expect(api).toContain('MARKDOWN_CONVERT_EXTS')
    expect(api).toContain('const ANYDOC_EXTS = new Set(')
    expect(api).toContain('...MARKDOWN_CONVERT_EXTS')
    expect(api).not.toMatch(/ANYDOC_EXTS = new Set\(\[\s*['"]\.doc/)
    expect(api).not.toMatch(/const CONVERTIBLE_EXTS = new Set/)
  })

  it('退役的 PDF 包装文件必须从工作树消失,不得靠白名单留壳', () => {
    expect(
      existsSync(path.join(WEB_ROOT, 'src/components/file-preview/pdf-file-preview.tsx')),
    ).toBe(false)
  })

  it('API 旧版 Office 转换输入表只在 office-converter 一份', () => {
    const apiRoot = path.join(WEB_ROOT, '..', 'api', 'src')
    const converter = readFileSync(path.join(apiRoot, 'services', 'office-converter.ts'), 'utf8')
    expect(converter).toContain('LIBREOFFICE_INPUT_EXTS as OFFICE_CONVERT_INPUT_EXTS')
    expect(converter).toContain('export { OFFICE_CONVERT_INPUT_EXTS }')
    expect(converter).not.toMatch(/const OFFICE_CONVERT_INPUT_EXTS = new Set/)
    for (const rel of ['routes/office-preview.ts', 'services/document-text-extract.ts']) {
      const src = readFileSync(path.join(apiRoot, rel), 'utf8')
      expect(src, rel).toContain('OFFICE_CONVERT_INPUT_EXTS')
      expect(src, rel).not.toMatch(/const CONVERTIBLE_EXTS = new Set/)
    }
  })

  it('文档中心只在 Web 唯一判型表算展示档,API 不再复制预览分型表', () => {
    const api = readFileSync(API_FEATURE_CENTER, 'utf8')
    expect(api).not.toContain('function docFormatOf')
    expect(api).not.toMatch(/format:\s*'office'/)
    expect(api).toContain('markdown: boolean')

    const page = readFileSync(
      path.join(APP_ROOT, '(main)/feature-center/documents/page.tsx'),
      'utf8',
    )
    expect(page).toContain('documentFormatOf')
    expect(page).not.toMatch(/format:\s*\n?\s*'markdown'/)
  })

  it('AI 修订能力表只在 file-preview-kind 定义并驱动上下文入口', () => {
    const kind = readFileSync(path.join(WEB_ROOT, 'src/lib/file-preview-kind.ts'), 'utf8')
    const revision = readFileSync(path.join(WEB_ROOT, 'src/lib/document-revision.ts'), 'utf8')
    const panel = readFileSync(
      path.join(WEB_ROOT, 'src/components/ai/context-reference-panel.tsx'),
      'utf8',
    )
    // 2026-12-15 收敛:四个能力集只住 shared document-capabilities,web 以 import 薄引用 + canReviseDocumentName 封装出现
    expect(kind).toMatch(/import\s*\{[\s\S]*?\bREVISE_EXTS\b[\s\S]*?\}\s*from\s*'@ihui\/shared\/utils'/)
    expect(kind).toMatch(/import\s*\{[\s\S]*?\bTEXT_REVISION_EXTS\b[\s\S]*?\}\s*from\s*'@ihui\/shared\/utils'/)
    expect(kind).not.toMatch(/export const (REVISE_EXTS|TEXT_REVISION_EXTS|AI_ANALYZE_EXTS|MARKDOWN_CONVERT_EXTS)/)
    expect(kind).toContain('export function canReviseDocumentName')
    expect(revision).not.toMatch(/const (REVISE_EXTS|TEXT_REVISION_EXTS) = new Set/)
    expect(revision).not.toMatch(/function extOfRevisionName/)
    expect(panel).toContain("from '@/lib/file-preview-kind'")
    expect(panel).not.toContain("from '@/lib/document-revision'")
  })

  it('上传白名单只在共享 upload-policy 一份,web 只薄再导出', () => {
    const kind = readFileSync(path.join(WEB_ROOT, 'src/lib/file-preview-kind.ts'), 'utf8')
    const policy = readFileSync(
      path.resolve(WEB_ROOT, '..', '..', 'packages/shared/src/utils/upload-policy.ts'),
      'utf8',
    )
    const refs = readFileSync(path.join(WEB_ROOT, 'src/hooks/use-message-references.ts'), 'utf8')
    const dialog = readFileSync(
      path.join(WEB_ROOT, 'src/components/media/file-viewer-dialog.tsx'),
      'utf8',
    )
    expect(policy).toContain('export const UPLOADABLE_EXTS')
    expect(policy).toContain('export const UPLOAD_VIDEO_EXTS')
    expect(policy).toContain('export function uploadKindOfName')
    expect(kind).toContain("from '@ihui/shared/utils'")
    expect(kind).toContain('export { UPLOADABLE_EXTS }')
    expect(kind).not.toMatch(/const UPLOADABLE_EXTS = new Set/)
    expect(refs).toContain('UPLOADABLE_EXTS')
    // 附件准入(类型/大小/数量三档)已上移 shared master attachments,refs 只保留 File 入参出口,不再本地判扩展名
    expect(refs).toContain('screenMasterAttachmentCandidates')
    expect(refs).not.toContain('UPLOADABLE_EXTENSIONS')
    expect(refs).not.toMatch(/function extOfName/)
    expect(dialog).toContain('previewExtOf(target.name)')
    expect(dialog).not.toMatch(/function extOf\(/)
    for (const [name, src] of [
      ['use-message-references', refs],
      ['file-viewer-dialog', dialog],
    ] as const) {
      expect(src, name).not.toMatch(/lastIndexOf\(['"]\.['"]\)/)
    }
    const agents = readFileSync(path.resolve(WEB_ROOT, '..', '..', 'AGENTS.md'), 'utf8')
    expect(agents).toContain('upload-policy.ts')
    expect(agents).toContain(
      '`RichFilePreview` 别名层与 `file-preview/index.ts` barrel;后两者已删除,不得重建。',
    )
    expect(agents).not.toContain('只允许是 `UniversalFilePreview` 的无判型纯别名')
  })

  it('服务端业务入口与客户端选择器不得再抄档集/MIME 数组', () => {
    const api = path.join(WEB_ROOT, '..', 'api', 'src')
    const aiAudio = readFileSync(path.join(api, 'routes/ai-audio.ts'), 'utf8')
    const hrImport = readFileSync(path.join(api, 'routes/hr-import.ts'), 'utf8')
    const workbook = readFileSync(path.join(api, 'services/workbook-service.ts'), 'utf8')
    const feature = readFileSync(path.join(api, 'routes/feature-center.ts'), 'utf8')
    expect(aiAudio).toContain('UPLOAD_AUDIO_EXTS')
    expect(aiAudio).not.toMatch(/AUDIO_ALLOWED_EXTS = \['\.wav'/)
    expect(hrImport).toContain('SPREADSHEET_IMPORT_EXTS')
    expect(hrImport).not.toContain("IMPORT_ALLOWED_EXTS = ['.xlsx'")
    expect(workbook).toContain('SPREADSHEET_WORKBOOK_EXTS')
    expect(workbook).not.toContain("WORKBOOK_ALLOWED_EXTENSIONS = ['.xlsx'")
    expect(feature).toContain('mimeOfExt(ext')
    expect(feature).not.toContain('const MIME_MAP')
    const rn = path.join(WEB_ROOT, '..', 'mobile-rn', 'src', 'screens')
    for (const name of ['ChatScreen.tsx', 'HomeScreen.tsx']) {
      const src = readFileSync(path.join(rn, name), 'utf8')
      expect(src, name).toContain('UPLOAD_DOCUMENT_MIMES')
      expect(src, name).not.toContain("'application/msword'")
    }
    const cliArtifact = readFileSync(
      path.resolve(WEB_ROOT, '..', '..', 'apps/cli/src/tools/result-envelope/artifact-store.ts'),
      'utf8',
    )
    expect(cliArtifact).toContain('extOfMime(normalized)')
    expect(cliArtifact).not.toContain("const known: Record<string, string>")
  })

  it('产物分型表覆盖 Office 全族,新增格式不得漏登', () => {
    const shared = readFileSync(
      path.resolve(WEB_ROOT, '..', '..', 'packages/shared/src/chat/artifact-turn.ts'),
      'utf8',
    )
    for (const ext of [...OFFICE_RENDER_EXTS, ...OFFICE_CONVERT_EXTS]) {
      expect(shared, ext).toContain(`  ${ext}:`)
    }
  })
  it('扩展名解析全仓只留 fileExtOf 一份', () => {
    const fileExt = readFileSync(
      path.resolve(WEB_ROOT, '..', '..', 'packages/shared/src/utils/file-ext.ts'),
      'utf8',
    )
    const artifact = readFileSync(
      path.resolve(WEB_ROOT, '..', '..', 'packages/shared/src/chat/artifact-turn.ts'),
      'utf8',
    )
    const kind = readFileSync(path.join(WEB_ROOT, 'src/lib/file-preview-kind.ts'), 'utf8')
    expect(fileExt).toContain('export function fileExtOf')
    expect(artifact).toContain('fileExtOf(nameOrPath)')
    expect(artifact).not.toMatch(/lastIndexOf\(['"]\.['"]\)/)
    expect(kind).toContain('return fileExtOf(src)')
    expect(kind).not.toMatch(/lastIndexOf\(['"]\.['"]\)/)
  })
  it('web 源码不得再写本地扩展名解析', () => {
    const allowed = new Set([
      'src/lib/file-utils.ts', // getBaseName 是去后缀取名,不是取扩展名
      // —— 以下为"文件名主体/后缀拆分、列名/通道名点号"用途,不是本地扩展名选型 ——
      'src/components/workspace/file-actions.ts', // fileBaseName/fileExtension:重命名弹窗拆主体名与含点后缀
      'src/lib/archive-extract.ts', // uniqueTargetPath:去重改名时拆 stem/ext 生成避让名
      'src/lib/dataset-reader.ts', // 列名嵌套点号的 leaf 字段 key,非扩展名
      'src/lib/exr-decoder.ts', // EXR 通道名点号前缀/后缀,非扩展名
      'src/lib/spreadsheet-workbook.ts', // editedSpreadsheetName:改名拼接(选型 spreadsheetExtOf 已走 previewExtOf)
      // —— 以下文件被并发会话持有在飞改动,本次不碰实现,残留待他人收敛 ——
      'src/components/media/archive-preview.tsx', // extensionOfFilename 在飞,待收敛到 previewExtOf
      'src/components/media/doc-edit-panel.tsx', // editedFileName 改名拼接,在飞
      'src/components/media/pptx-edit-panel.tsx', // editedFileName 改名拼接,在飞
    ])
    const violations = sourceFiles()
      .filter((file) =>
        /split\(['"]\.['"]\)\.pop|lastIndexOf\(['"]\.['"]\)/.test(readFileSync(file, 'utf8')),
      )
      .map(relativeOf)
      .filter((file) => !allowed.has(file))
    expect(violations).toEqual([])
  })
  it('扩展名解析残留清零:web/共享/小程序只走 fileExtOf', () => {
    const cases = [
      { rel: 'apps/web/src/components/ide/search-panel.tsx', needle: 'fileExtOf(', dotLastIndexOf: true },
      { rel: 'apps/web/app/(main)/repo-wiki/page.tsx', needle: 'fileExtOf(path)', dotLastIndexOf: true },
      {
        rel: 'packages/shared/src/chat/workspace-context-loader.ts',
        needle: 'fileExtOf(path)',
        dotLastIndexOf: true,
      },
      {
        rel: 'apps/miniapp-taro/src/rn-compat/native-document.ts',
        needle: 'fileExtOf(name)',
        dotLastIndexOf: true,
      },
      {
        rel: 'apps/miniapp-taro/src/rn-compat/platform.tsx',
        needle: 'mimeOfFile(path, DEFAULT_IMAGE_MIME)',
        dotLastIndexOf: true,
      },
    ]
    for (const { rel, needle, dotLastIndexOf } of cases) {
      const src = readFileSync(path.resolve(WEB_ROOT, '..', '..', rel), 'utf8')
      expect(src, rel).toContain(needle)
      expect(src, rel).not.toMatch(/function getExtension|function getExt\(/)
      expect(src, rel).not.toMatch(/split\(['"]\.['"]\)\.pop|exec\(path\.split/)
      if (dotLastIndexOf) expect(src, rel).not.toMatch(/lastIndexOf\(['"]\.['"]\)/)
    }
  })
  it('服务端与 CLI 扩展名解析必须复用 fileExtOf,不得留第二份实现', () => {
    const root = path.resolve(WEB_ROOT, '..', '..')
    const read = (rel: string): string => readFileSync(path.join(root, rel), 'utf8')
    const fnBody = (src: string, name: string): string => {
      const at = src.indexOf(`function ${name}`)
      if (at < 0) throw new Error(`missing ${name}`)
      const end = src.indexOf('\n}', at)
      return src.slice(at, end < 0 ? undefined : end)
    }
    const scanner = read('apps/api/src/plugins/upload-scanner.ts')
    expect(fnBody(scanner, 'extractExt')).toContain('fileExtOf(filename)')
    expect(fnBody(scanner, 'extractExt')).not.toMatch(/split\(['"]\.['"]\)\.pop/)
    const validator = read('apps/api/src/utils/file-type-validator.ts')
    expect(fnBody(validator, 'extractExt')).toContain('fileExtOf(filename)')
    expect(validator).not.toContain("from 'node:path'")
    for (const rel of [
      'apps/api/src/routes/feature-center.ts',
      'apps/api/src/routes/ai-audio.ts',
      'apps/api/src/routes/hr-import.ts',
      'apps/api/src/services/cli-import/index.ts',
      'apps/cli/src/lsp/language-table.ts',
    ]) {
      const src = read(rel)
      expect(src, rel).toContain('fileExtOf(')
      expect(src, rel).not.toMatch(/lastIndexOf\(['"]\.['"]\)/)
    }
  })
  it('低层 FilePreview 只允许统一派发器直引', () => {
    const allowed = new Set([
      'src/components/media/universal-file-preview.tsx',
      // iwork-preview 被并发会话持有在飞改动,本次不碰实现;内嵌预览暂直引 FilePreview,待他人收敛到 UniversalFilePreview
      'src/components/media/iwork-preview.tsx',
    ])
    const violations = violationsOf(
      /import\s*\{[^}]*\bFilePreview\b[^}]*\}\s*from\s*['"][^'"]*FilePreview['"]/s,
      allowed,
    )
    expect(violations, '只允许 ' + [...allowed].join(', ')).toEqual([])
  })
  it('RN 与小程序上传分型只认共享 upload-policy', () => {
    const rn = readFileSync(
      path.resolve(WEB_ROOT, '..', 'mobile-rn/src/hooks/useChatInput.ts'),
      'utf8',
    )
    const mini = readFileSync(
      path.resolve(WEB_ROOT, '..', 'miniapp-taro/src/pkg-ai/ai/chat.tsx'),
      'utf8',
    )
    expect(rn).toContain("from '@ihui/shared/utils'")
    expect(rn).toContain('uploadKindOfName(name)')
    expect(rn).not.toContain('isUploadVideoName')
    expect(rn).not.toMatch(/png\|jpe\?g\|gif\|webp/)
    expect(rn).not.toMatch(/mp4\|mov\|m4v\|avi\|mkv/)
    expect(mini).toContain("from '@ihui/shared/utils'")
    expect(mini).toContain('uploadKindOfName(filePath)')
    expect(mini).toContain("kind === 'audio'")
    expect(mini).not.toMatch(/\['mp4', 'mov', 'avi', 'mkv'\]/)
  })
  it('Word 导出必须是真实 DOCX,禁止 HTML 伪 .doc 回潮', () => {    const apiRoot = path.join(WEB_ROOT, '..', 'api', 'src')
    const route = readFileSync(path.join(apiRoot, 'routes/user/ai-modules-routes.ts'), 'utf8')
    const builder = readFileSync(path.join(apiRoot, 'utils/docx-builder.ts'), 'utf8')
    expect(route).toContain('buildDocx')
    expect(route).toContain('filename="${filenameBase}.docx"')
    expect(route).not.toContain('application/msword')
    expect(route).not.toContain('filename="${filenameBase}.doc"')
    expect(builder).toContain(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml',
    )
    const agents = readFileSync(path.resolve(WEB_ROOT, '..', '..', 'AGENTS.md'), 'utf8')
    expect(agents).toContain('Word 导出必须真实 OOXML')
    expect(agents).toContain('课堂工作台边界')
    expect(agents).toContain('只保留打印/PDF 与本地 JSON')
  })
  it('Web 办公编辑器旧路径只允许薄转发共享层，禁止回写第二份实现', () => {
    const thin: Record<string, string> = {
      'src/lib/pptx-revision.ts': '@ihui/shared/utils/pptx-revision',
      'src/lib/docx-revision.ts': '@ihui/shared/utils/docx-revision',
      'src/lib/xlsx-revision.ts': '@ihui/shared/utils/xlsx-revision',
      'src/lib/pptx-chart.ts': '@ihui/shared/utils/pptx-chart',
      'src/lib/office-image.ts': '@ihui/shared/utils/office-image',
      'src/components/media/pptx-visual-parser.ts': '@ihui/shared/utils/pptx-visual-parser',
    }
    for (const [rel, target] of Object.entries(thin)) {
      const src = readFileSync(path.resolve(WEB_ROOT, rel), 'utf8')
      expect(src, rel).toContain(`export * from '${target}'`)
      expect(src, rel).not.toMatch(/\b(?:async\s+)?function\s+\w+/)
      expect(src, rel).not.toMatch(/\b(?:const|let)\s+(?:P_NS|SLIDE_CONTENT_TYPE)\b/)
    }
  })
  it('PPTX 共享引擎不得回潮浏览器 DOM 依赖，保证 RN 可直接复用', () => {
    for (const rel of [
      'packages/shared/src/utils/pptx-revision.ts',
      'packages/shared/src/utils/pptx-visual-parser.ts',
    ]) {
      const src = readFileSync(path.resolve(WEB_ROOT, '..', '..', rel), 'utf8')
      expect(src, rel).not.toMatch(/\b(?:DOMParser|XMLSerializer|document\.|window\.)\b/)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
