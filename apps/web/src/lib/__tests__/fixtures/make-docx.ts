// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import JSZip from 'jszip'

/** 测试夹具:生成最小可解析 docx(zip + word/document.xml),用于段落写回断言。 */
export async function makeDocx(
  paragraphs: string[],
  options: { textbox?: boolean; stylePerParagraph?: boolean; rawParagraphs?: string[] } = {},
): Promise<Uint8Array> {
  const escape = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

  const body = options.rawParagraphs
    ? options.rawParagraphs.join('')
    : paragraphs
        .map((text, index) => {
          const pPr = options.stylePerParagraph
            ? `<w:pPr><w:pStyle w:val="Heading${index + 1}"/></w:pPr>`
            : ''
          const textbox = options.textbox
            ? `<w:r><w:txbxContent><w:p><w:r><w:t>文本框内容</w:t></w:r></w:p></w:txbxContent></w:r>`
            : ''
          return `<w:p>${pPr}${textbox}<w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${escape(
            text,
          )}</w:t></w:r></w:p>`
        })
        .join('')

  const xml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>',
    body,
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr>',
    '</w:body></w:document>',
  ].join('')

  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>',
  )
  zip.file(
    '_rels/.rels',
    '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  )
  zip.file('word/document.xml', xml)
  return zip.generateAsync({ type: 'uint8array' })
}

export async function readDocumentXml(bytes: Uint8Array): Promise<string> {
  const zip = await JSZip.loadAsync(bytes)
  const entry = zip.file('word/document.xml')
  if (!entry) throw new Error('fixture missing word/document.xml')
  return entry.async('string')
}

export const FIXTURE_PNG_A_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
export const FIXTURE_PNG_B_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
export const FIXTURE_PNG_A_URL = `data:image/png;base64,${FIXTURE_PNG_A_BASE64}`
export const FIXTURE_PNG_B_URL = `data:image/png;base64,${FIXTURE_PNG_B_BASE64}`

export interface ImageDocxOptions {
  readonly paragraphs?: string[]
  readonly imageName?: string
  readonly imageDocPrId?: number
  readonly widthEmu?: number
  readonly heightEmu?: number
  /** 把图片 run 放进首个文字段落，而不是独立成段。 */
  readonly embedImageInParagraph?: boolean
  readonly includeContentTypeDefault?: boolean
}

/** 生成带一张内嵌 PNG 图片的最小 docx，用于图片提取、替换、删除与尺寸写回测试。 */
export async function makeImageDocx(options: ImageDocxOptions = {}): Promise<Uint8Array> {
  const escape = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const paragraphs = options.paragraphs ?? ['第一段', '第二段']
  const name = options.imageName ?? '原有图片'
  const docPrId = options.imageDocPrId ?? 1
  const widthEmu = options.widthEmu ?? 3600000
  const heightEmu = options.heightEmu ?? 1800000
  const textParagraph = (text: string) =>
    `<w:p><w:r><w:t xml:space="preserve">${escape(text)}</w:t></w:r></w:p>`
  const imageRun =
    `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">` +
    `<wp:extent cx="${widthEmu}" cy="${heightEmu}"/>` +
    `<wp:effectExtent l="0" t="0" r="0" b="0"/>` +
    `<wp:docPr id="${docPrId}" name="${escape(name)}"/>` +
    `<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>` +
    `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:pic><pic:nvPicPr><pic:cNvPr id="${docPrId}" name="${escape(name)}"/><pic:cNvPicPr/></pic:nvPicPr>` +
    `<pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${widthEmu}" cy="${heightEmu}"/></a:xfrm>` +
    `<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>` +
    `</a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`

  const body: string[] = []
  if (options.embedImageInParagraph) {
    const first = paragraphs[0] ?? ''
    body.push(`<w:p><w:r><w:t xml:space="preserve">${escape(first)}</w:t></w:r>${imageRun}</w:p>`)
    for (const text of paragraphs.slice(1)) body.push(textParagraph(text))
  } else if (paragraphs.length > 0) {
    body.push(textParagraph(paragraphs[0]!))
    body.push(`<w:p>${imageRun}</w:p>`)
    for (const text of paragraphs.slice(1)) body.push(textParagraph(text))
  } else {
    body.push(`<w:p>${imageRun}</w:p>`)
  }

  const xml = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"',
    ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"',
    ' xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"',
    ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"',
    ' xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>',
    body.join(''),
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr>',
    '</w:body></w:document>',
  ].join('')
  const pngDefault = options.includeContentTypeDefault
    ? '<Default Extension="png" ContentType="image/png"/>'
    : ''
  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      `<Default Extension="xml" ContentType="application/xml"/>${pngDefault}` +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '</Types>',
  )
  zip.file(
    '_rels/.rels',
    '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>',
  )
  zip.file('word/document.xml', xml)
  zip.file(
    'word/_rels/document.xml.rels',
    '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/>' +
      '</Relationships>',
  )
  zip.file('word/media/image1.png', FIXTURE_PNG_A_BASE64, { base64: true })
  return zip.generateAsync({ type: 'uint8array' })
}

export interface TableDocxOptions {
  readonly before?: string[]
  readonly rows?: string[][]
  readonly after?: string[]
}

/** 生成包含一张标准表格与前后段落的最小 docx，用于表格提取、编辑与结构写回测试。 */
export async function makeTableDocx(options: TableDocxOptions = {}): Promise<Uint8Array> {
  const escape = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const rows = options.rows ?? [
    ['项目', '数量', '金额'],
    ['办公桌', '2', '800'],
    ['办公椅', '4', '600'],
  ]
  const cols = Math.max(1, ...rows.map((row) => row.length))
  const paragraph = (text: string) =>
    `<w:p><w:r><w:t xml:space="preserve">${escape(text)}</w:t></w:r></w:p>`
  const grid = Array.from({ length: cols }, () => '<w:gridCol w:w="2400"/>').join('')
  const tableRows = rows
    .map(
      (row) =>
        `<w:tr>${Array.from({ length: cols }, (_, col) => {
          const value = row[col] ?? ''
          return (
            `<w:tc><w:tcPr><w:tcW w:w="2400" w:type="dxa"/></w:tcPr>` +
            `<w:p><w:r><w:rPr><w:rFonts w:eastAsia="宋体"/></w:rPr>` +
            `<w:t xml:space="preserve">${escape(value)}</w:t></w:r></w:p></w:tc>`
          )
        }).join('')}</w:tr>`,
    )
    .join('')
  const tableXml =
    `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>` +
    '<w:top w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
    '<w:left w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
    '<w:bottom w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
    '<w:right w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
    '<w:insideH w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
    '<w:insideV w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
    `</w:tblBorders></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${tableRows}</w:tbl>`
  const rawParagraphs = [
    ...(options.before ?? ['办公用品采购表']).map(paragraph),
    tableXml,
    ...(options.after ?? ['以上为本次采购明细。']).map(paragraph),
  ]
  return makeDocx([], { rawParagraphs })
}

export function countParagraphs(xml: string): number {
  return (xml.match(/<w:p(?:\s|>)/g) ?? []).length
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
