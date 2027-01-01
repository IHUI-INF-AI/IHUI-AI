import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Writable, type WritableOptions } from 'node:stream';
import { logger } from '../utils/logger.js';
import { DOC_BG, DOC_BORDER, DOC_BRAND, DOC_BRAND_SOFT, DOC_TEXT_BODY, DOC_TEXT_STRONG } from '@ihui/design-tokens';

// 中文字体探测(2026-08-01 立:修复 PDF 中文乱码,Helvetica 不含中文字符集)
// 2027-01-01 统一项目字体:仓库内置 HarmonyOS Sans SC TTF 放首位,任何平台导出一致
// 次选 Windows 仿宋/黑体、Linux wqy、Mac PingFang 作环境兜底
// 全部不存在 → fallback Helvetica(英文,中文会显示方块,但至少不报错)
const assetFontPath = (name: string) =>
  fileURLToPath(new URL(`../assets/fonts/${name}`, import.meta.url))

const CN_FONT_CANDIDATES = [
  {
    regular: assetFontPath('HarmonyOS_Sans_SC.ttf'),
    bold: assetFontPath('HarmonyOS_Sans_SC_Bold.ttf'),
    name: 'harmonyos',
  },
  {
    regular: 'C:/Windows/Fonts/simfang.ttf',
    bold: 'C:/Windows/Fonts/simhei.ttf',
    name: 'cnsong',
  },
  {
    regular: 'C:/Windows/Fonts/simhei.ttf',
    bold: 'C:/Windows/Fonts/simhei.ttf',
    name: 'cnhei',
  },
  {
    regular: '/usr/share/fonts/truetype/wqy/wqy-microhei.ttc',
    bold: '/usr/share/fonts/truetype/wqy/wqy-microhei.ttc',
    name: 'wqy',
  },
  {
    regular: '/System/Library/Fonts/PingFang.ttc',
    bold: '/System/Library/Fonts/PingFang.ttc',
    name: 'pingfang',
  },
]

const cnFont = CN_FONT_CANDIDATES.find((f) => existsSync(f.regular) && existsSync(f.bold)) ?? null

/** 注册中文字体到 pdfkit 文档(注册后可用 doc.font(name) 切换)。 */
function registerChineseFonts(doc: PDFDocumentLike): void {
  if (!cnFont) return
  // PDFDocumentLike 接口未声明 registerFont,用类型断言扩展
  const d = doc as PDFDocumentLike & {
    registerFont(name: string, path: string): void
  }
  try {
    d.registerFont(cnFont.name, cnFont.regular)
    d.registerFont(`${cnFont.name}-bold`, cnFont.bold)
  } catch (err) {
    // ttc 字体注册失败时降级 Helvetica(中文会显示方块,但不阻塞导出)
    logger.warn('[pdf-service] registerFont failed, fallback to Helvetica', {
      err: (err as Error).message,
    })
  }
}

/** 获取正文字体名(有中文字体用中文字体,否则 Helvetica)。 */
function bodyFont(): string {
  return cnFont?.name ?? 'Helvetica'
}

/** 获取粗体字体名(有中文字体用中文字体 bold,否则 Helvetica-Bold)。 */
function boldFont(): string {
  return cnFont ? `${cnFont.name}-bold` : 'Helvetica-Bold'
}

/** 供其他专用 PDF 文档复用同一套中文字体探测与注册结果，避免各处重复挑字体。 */
export function registerPdfChineseFonts(doc: unknown): void {
  registerChineseFonts(doc as PDFDocumentLike)
}

export function pdfBodyFontName(): string {
  return bodyFont()
}

export function pdfBoldFontName(): string {
  return boldFont()
}

// 最小类型描摹，避免未安装时类型解析失败
type PDFTextOptions = {
  align?: 'left' | 'center' | 'right' | 'justify'
  width?: number
  height?: number
  lineBreak?: boolean
  ellipsis?: boolean | string
}

interface PDFDocumentLike {
  pipe(writable: NodeJS.WritableStream): void
  fontSize(n: number): PDFDocumentLike
  font(name: string): PDFDocumentLike
  fillColor(color: string): PDFDocumentLike
  strokeColor(color: string): PDFDocumentLike
  lineWidth(n: number): PDFDocumentLike
  text(content: string, x?: number, y?: number, options?: PDFTextOptions): PDFDocumentLike
  moveTo(x: number, y: number): PDFDocumentLike
  lineTo(x: number, y: number): PDFDocumentLike
  stroke(): PDFDocumentLike
  rect(x: number, y: number, w: number, h: number): PDFDocumentLike
  fill(color?: string): PDFDocumentLike
  addPage(): PDFDocumentLike
  widthOfString(text: string): number
  fillOpacity(n: number): PDFDocumentLike
  save(): PDFDocumentLike
  restore(): PDFDocumentLike
  translate(x: number, y: number): PDFDocumentLike
  rotate(angle: number): PDFDocumentLike
  end(): void
  on(event: 'end' | 'finish' | 'error', cb: () => void): PDFDocumentLike
}

interface PDFKitModule {
  default: new (opts: { size: string | [number, number]; margin: number }) => PDFDocumentLike
}

interface ReportPDFInput {
  title: string
  subtitle?: string
  sections: Array<{ heading: string; content: string }>
  generatedAt: Date
}

interface PDFResult {
  /** 是否产出真实 PDF；false 时调用方必须按失败处理，禁止发送 buffer。 */
  ok: boolean
  buffer: Buffer
  stub: boolean
  error?: string
}

/**
 * 动态加载 pdfkit（避免未安装时崩溃）。
 * 调用方负责捕获 stub 场景。
 */
async function loadPdfKit(): Promise<PDFKitModule | null> {
  const moduleName = 'pdfkit'
  const mod = (await import(moduleName).catch(() => null)) as PDFKitModule | null
  return mod
}

/** 生成证书 PDF。 */

/** 生成发票 PDF。 */

/** 生成报表 PDF(2026-08-01 重写:中文字体支持 + 精美排版)。 */
export async function generateReportPDF(input: ReportPDFInput): Promise<PDFResult> {
  const mod = await loadPdfKit()
  if (!mod) {
    logger.warn('[pdf-service] report skipped: pdfkit not installed', { title: input.title })
    return failure('PDF 生成组件未安装')
  }
  return new Promise<PDFResult>((resolve) => {
    try {
      // A4 = 595 x 842 pt,margin 50,可用宽度 495
      const doc = new mod.default({ size: 'A4', margin: 50 })
      const buf = new WritableBuffer()
      buf.on('finish', () => resolve({ ok: true, buffer: buf.getBuffer(), stub: false }))
      doc.pipe(buf as unknown as NodeJS.WritableStream)

      // 注册中文字体(注册后 doc.font(name) 切换)
      registerChineseFonts(doc as unknown as PDFDocumentLike)

      // 品牌色(深蓝 DOC_BRAND 主色 + 浅蓝 DOC_BRAND_SOFT 强调 + 灰 DOC_TEXT_BODY 次要)

      // ====================== 封面页 ======================
      // 顶部品牌色横带(高 6pt,贯穿整宽)
      doc.rect(0, 800, 595, 42).fill(DOC_BRAND).fillColor(DOC_BG)

      // 主标题(居中,微软雅黑 Bold 28pt)
      doc
        .fontSize(28)
        .font(boldFont())
        .fillColor(DOC_TEXT_STRONG)
        .text(input.title, 50, 320, { align: 'center', width: 495 } as never)

      // 副标题(居中,微软雅黑 13pt 灰色)
      if (input.subtitle) {
        doc
          .fontSize(13)
          .font(bodyFont())
          .fillColor(DOC_TEXT_BODY)
          .text(input.subtitle, 50, 370, { align: 'center', width: 495 } as never)
      }

      // 中间装饰横线(品牌色,120pt 宽,居中)
      doc.rect(237, 410, 120, 2).fill(DOC_BRAND)

      // 底部品牌署名
      doc
        .fontSize(11)
        .font(bodyFont())
        .fillColor(DOC_TEXT_BODY)
        .text('IHUI AI 平台 · 智能生涯指导', 50, 760, {
          align: 'center',
          width: 495,
        } as never)

      // ====================== 内容页(每个 section 一段) ======================
      doc.addPage()

      let y = 60
      const pageBottom = 760
      for (const section of input.sections) {
        // 分页检查:剩余空间不足 120pt → 新页
        if (y > pageBottom - 120) {
          doc.addPage()
          y = 60
        }

        // 章节卡片背景(浅蓝底色,高度自适应估算:每 25 字符 +1 行,行高 18pt)
        const contentLines = Math.ceil(section.content.length / 35)
        const cardHeight = Math.min(220, 40 + contentLines * 18 + 16)
        doc
          .rect(50, y - 8, 495, cardHeight)
          .fill(DOC_BRAND_SOFT)
          .fillColor(DOC_TEXT_STRONG)

        // 左侧品牌色竖线(3pt 宽,与卡片同高)
        doc.rect(50, y - 8, 3, cardHeight).fill(DOC_BRAND)

        // 章节标题(微软雅黑 Bold 14pt 品牌色)
        doc
          .fontSize(14)
          .font(boldFont())
          .fillColor(DOC_BRAND)
          .text(section.heading, 66, y, { width: 470 } as never)
        y += 26

        // 章节内容(微软雅黑 11pt 深灰,行高 1.6)
        doc
          .fontSize(11)
          .font(bodyFont())
          .fillColor(DOC_TEXT_STRONG)
          .text(section.content, 66, y, {
            width: 470,
            lineGap: 4,
          } as never)

        // 估算内容高度,移动 y(每行 ~18pt,最少 40pt 间距)
        const estimatedHeight = contentLines * 18 + 16
        y += Math.max(estimatedHeight, 60)
      }

      // ====================== 页脚(最后一页) ======================
      // 顶部细分隔线
      doc
        .moveTo(50, y + 10)
        .lineTo(545, y + 10)
        .strokeColor(DOC_BORDER)
        .lineWidth(0.5)
        .stroke()
      // 页脚文字
      doc
        .fontSize(9)
        .font(bodyFont())
        .fillColor(DOC_TEXT_BODY)
        .text(
          `本报告由 IHUI AI 平台生成 · ${input.generatedAt.toISOString().slice(0, 10)}`,
          50,
          y + 18,
          { align: 'center', width: 495 } as never,
        )

      doc.end()
    } catch (err) {
      // pdfkit 实例化/调用失败(字体缺失/WritableBuffer 接口不全等):显式失败,不再用空白 PDF 冒充成功
      logger.error('[pdf-service] generateReportPDF error:', { err: err as Error })
      resolve(failure('报表 PDF 渲染失败'))
    }
  })
}

export interface PdfWatermarkOverlayInput {
  width: number
  height: number
  text: string
  fontSize: number
  color: string
  opacity: number
  rotation: number
  row: 'top' | 'middle' | 'bottom'
  col: 'left' | 'center' | 'right'
  margin: number
}

/**
 * 生成单页透明水印叠加层，交给 pdf-lib 合并到原 PDF 页面。
 * 复用 pdf-service 统一的 HarmonyOS Sans SC 中文字体，支持中文水印并与其他 PDF 导出一致。
 */
export async function renderPdfWatermarkOverlay(input: PdfWatermarkOverlayInput): Promise<Buffer> {
  const mod = await loadPdfKit()
  if (!mod) throw new Error('PDF 生成组件未安装')
  return new Promise<Buffer>((resolve, reject) => {
    try {
      const doc = new mod.default({ size: [input.width, input.height], margin: 0 })
      const buf = new WritableBuffer()
      buf.on('finish', () => resolve(buf.getBuffer()))
      buf.on('error', reject)
      doc.pipe(buf as unknown as NodeJS.WritableStream)
      registerChineseFonts(doc as unknown as PDFDocumentLike)
      const d = doc as unknown as PDFDocumentLike
      d.font(bodyFont()).fontSize(input.fontSize)
      const textWidth = d.widthOfString(input.text)
      const x =
        input.col === 'left'
          ? input.margin
          : input.col === 'right'
            ? input.width - textWidth - input.margin
            : (input.width - textWidth) / 2
      const y =
        input.row === 'top'
          ? input.margin
          : input.row === 'bottom'
            ? input.height - input.fontSize - input.margin
            : (input.height - input.fontSize) / 2
      d.save()
      d.translate(x + textWidth / 2, y + input.fontSize / 2)
      d.rotate(-input.rotation)
      d.fillColor(input.color).fillOpacity(input.opacity).font(bodyFont()).fontSize(input.fontSize)
      d.text(input.text, -textWidth / 2, -input.fontSize / 2, { lineBreak: false })
      d.restore()
      d.end()
    } catch (err) {
      reject(err instanceof Error ? err : new Error(String(err)))
    }
  })
}

// =============================================================================
// 内部工具
// =============================================================================

/**
 * 简易 Writable 流，收集 PDF 输出为 Buffer 数组。
 * 继承 node:stream.Writable 正确实现 pipe 协议,让 pdfkit 触发 'finish' 事件。
 * 之前版本(自实现 write/end/on/once)的 end() 是 noop,导致 pdfkit 误以为"流已 flush",
 * 最终 chunk 永远不刷出,只返回 208 字节 stub PDF。
 */
class WritableBuffer extends Writable {
  private chunks: Buffer[] = []

  constructor(opts: WritableOptions = {}) {
    super(opts)
  }

  _write(
    chunk: Buffer | string,
    _encoding: BufferEncoding,
    cb: (error?: Error | null) => void,
  ): void {
    this.chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
    cb()
  }

  getBuffer(): Buffer {
    return Buffer.concat(this.chunks)
  }
}

/**
 * 生成失败结果：ok:false 显式标记，调用方必须返回错误而不是发送空白 PDF。
 * error 只用固定文案，不透出内部异常/栈（细节已由 logger 记录）。
 */
function failure(error: string): PDFResult {
  logger.warn('[pdf-service] PDF generation failed', { error })
  return { ok: false, buffer: Buffer.alloc(0), stub: true, error }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠