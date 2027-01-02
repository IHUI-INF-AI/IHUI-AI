// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import {
  extractDocxEditorSeed,
  parseEditorHtmlToParagraphs,
  patchDocxParagraphAlignments,
  patchDocxParagraphMarks,
  patchDocxParagraphTextStyles,
  patchDocxParagraphTexts,
  patchDocxRichParagraphs,
  patchDocxTables,
  type DocxTableCellStyle,
} from '../docx-revision'
import {
  countParagraphs,
  FIXTURE_PNG_A_URL,
  FIXTURE_PNG_B_URL,
  makeDocx,
  makeImageDocx,
  makeTableDocx,
  readDocumentXml,
} from './fixtures/make-docx'

/**
 * docx 段落写回单测(2026-11-28 立)。
 *
 * 锁三条:改一行只动那一行、增删行数能落到段落、对不上结构就拒绝写回。
 * 最后一条最重要 —— 宁可降级 Markdown,也不能把修订错位写进别人的合同。
 */
describe('patchDocxParagraphTexts', () => {
  const original = '总则\n第一条 甲方应于三日内付款。\n第二条 乙方应按期交付。'

  it('改一行只替换该段文字,其余段落与样式保持', async () => {
    const bytes = await makeDocx(original.split('\n'), { stylePerParagraph: true })
    const patched = await patchDocxParagraphTexts(
      bytes,
      original,
      '总则\n第一条 甲方应于五个工作日内付款。\n第二条 乙方应按期交付。',
    )

    expect(patched.bytes).toBeTruthy()
    expect(patched.replacedParagraphs).toBe(1)
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml).toContain('甲方应于五个工作日内付款')
    expect(xml).not.toContain('三日内付款')
    // 首段样式(Heading1)与加粗 run 未被改写
    expect(xml).toContain('w:val="Heading1"')
    expect(xml).toContain('<w:b/>')
    expect(countParagraphs(xml)).toBe(3)
  })

  it('插入新段落:落成新的 <w:p>,并沿用相邻段落样式', async () => {
    const bytes = await makeDocx(original.split('\n'))
    const patched = await patchDocxParagraphTexts(
      bytes,
      original,
      `${original}\n第三条 未尽事宜由双方协商。`,
    )

    expect(patched.insertedParagraphs).toBe(1)
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml).toContain('第三条 未尽事宜由双方协商')
    expect(countParagraphs(xml)).toBe(4)
  })

  it('删除段落:对应 <w:p> 不再出现', async () => {
    const bytes = await makeDocx(original.split('\n'))
    const patched = await patchDocxParagraphTexts(bytes, original, '总则\n第二条 乙方应按期交付。')

    expect(patched.deletedParagraphs).toBe(1)
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml).not.toContain('第一条 甲方应于三日内付款')
    expect(countParagraphs(xml)).toBe(2)
  })

  it('段落数与正文提取不一致时拒绝写回,不猜位置', async () => {
    const bytes = await makeDocx(['第一段', '第二段', '第三段'])
    const patched = await patchDocxParagraphTexts(bytes, '第一段\n第二段', '第一段\n第二段（改）')
    expect(patched.bytes).toBeNull()
    expect(patched.reason).toBe('layout-mismatch')
  })

  it('包含文本框的文档可编辑正文并保留文本框内容原样', async () => {
    const bytes = await makeDocx(['第一段'], { textbox: true })
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.reason).toBeUndefined()
    expect(seed.paragraphs).toEqual(['第一段'])
    expect(seed.html).toContain('第一段')
    expect(seed.html).not.toContain('文本框内容')

    const patched = await patchDocxParagraphTexts(bytes, '第一段', '第一段（改）')
    expect(patched.bytes).toBeTruthy()
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml).toContain('第一段（改）')
    expect(xml).not.toContain('>第一段<')
    expect(xml).toContain('文本框内容')
    expect((xml.match(/<w:txbxContent>/g) ?? []).length).toBe(1)

    const richParagraphs = parseEditorHtmlToParagraphs('<p>第一段（富文本改）</p>')
    const rich = await patchDocxRichParagraphs(bytes, seed.paragraphs.join('\n'), richParagraphs)
    expect(rich.bytes).toBeTruthy()
    const richXml = await readDocumentXml(rich.bytes!)
    expect(richXml).toContain('第一段（富文本改）')
    expect(richXml).toContain('文本框内容')
    expect((richXml.match(/<w:txbxContent>/g) ?? []).length).toBe(1)
  })

  it('非 zip 字节直接判定 not-docx', async () => {
    const patched = await patchDocxParagraphTexts(
      new Uint8Array([1, 2, 3, 4]),
      '第一段',
      '第一段（改）',
    )
    expect(patched.bytes).toBeNull()
    expect(patched.reason).toBe('not-docx')
  })
})

describe('docx 富文本编辑写回', () => {
  it('提取正文得到编辑 HTML，并能解析回可写回段落', async () => {
    const { extractDocxEditorSeed, parseEditorHtmlToParagraphs } = await import('../docx-revision')
    const bytes = await makeDocx(['第一段', '第二段'])
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.reason).toBeUndefined()
    expect(seed.paragraphs).toEqual(['第一段', '第二段'])
    expect(seed.html).toContain('<strong>第一段</strong>')

    const paragraphs = parseEditorHtmlToParagraphs(
      '<h2>新标题</h2><p>正文<strong>加粗</strong><em>斜体</em></p>',
    )
    expect(paragraphs.map((p) => p.text)).toEqual(['新标题', '正文加粗斜体'])
    expect(paragraphs[0]?.heading).toBe(2)
    expect(paragraphs[1]?.runs.some((r) => r.bold)).toBe(true)
    expect(paragraphs[1]?.runs.some((r) => r.italic)).toBe(true)
  })

  it('把编辑器 HTML 写回原 docx，保留段落并落新增粗/标题格式', async () => {
    const { extractDocxEditorSeed, parseEditorHtmlToParagraphs, patchDocxRichParagraphs } =
      await import('../docx-revision')
    const original = '总则\n第一条 甲方应于三日内付款。'
    const bytes = await makeDocx(original.split('\n'), { stylePerParagraph: true })
    const seed = await extractDocxEditorSeed(bytes)
    const paragraphs = parseEditorHtmlToParagraphs(
      '<h1>总则</h1><p>第一条 甲方应于<strong>五个工作日</strong>内付款。</p>',
    )
    const patched = await patchDocxRichParagraphs(bytes, seed.paragraphs.join('\n'), paragraphs)
    expect(patched.bytes).toBeTruthy()
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml).toContain('五个工作日')
    expect(xml).not.toContain('三日内付款')
    expect(xml).toContain('w:val="Heading2"')
    expect(countParagraphs(xml)).toBe(2)
  })

  it('编辑器 HTML 外部超链接解析为 run 标记并拒绝危险协议', () => {
    const paragraphs = parseEditorHtmlToParagraphs(
      '<p>访问<a href="https://example.com/docs?x=1&amp;y=2">示例</a>和<a href="javascript:alert(1)">坏链接</a></p>',
    )
    expect(paragraphs[0]?.runs.map((run) => run.text).join('')).toBe('访问示例和坏链接')
    expect(paragraphs[0]?.runs.find((run) => run.text === '示例')?.hyperlink).toBe(
      'https://example.com/docs?x=1&y=2',
    )
    expect(paragraphs[0]?.runs.find((run) => run.text === '坏链接')?.hyperlink).toBeUndefined()
    const protocolLess = parseEditorHtmlToParagraphs('<p><a href="www.example.com">站点</a></p>')
    expect(protocolLess[0]?.runs[0]?.hyperlink).toBe('https://www.example.com')
  })

  it('把外部超链接写回 docx 关系文件，种子可还原为可点击链接', async () => {
    const bytes = await makeDocx(['访问示例链接'])
    const seed = await extractDocxEditorSeed(bytes)
    const paragraphs = parseEditorHtmlToParagraphs(
      '<p>访问<a href="https://example.com/docs">示例链接</a>完成</p>',
    )
    const patched = await patchDocxRichParagraphs(bytes, seed.paragraphs.join('\n'), paragraphs)
    expect(patched.bytes).toBeTruthy()
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml).toContain('<w:hyperlink r:id="rId')
    expect(xml).toContain('w:history="1"')
    expect(xml).toContain('示例链接')
    const zip = await JSZip.loadAsync(patched.bytes!)
    const rels = (await zip.file('word/_rels/document.xml.rels')?.async('string')) ?? ''
    expect(rels).toContain('/hyperlink')
    expect(rels).toContain('Target="https://example.com/docs"')
    expect(rels).toContain('TargetMode="External"')
    const roundTrip = await extractDocxEditorSeed(patched.bytes!)
    expect(roundTrip.html).toContain('<a href="https://example.com/docs"')
    expect(roundTrip.html).toContain('示例链接')
    const reparsed = parseEditorHtmlToParagraphs(roundTrip.html)
    expect(reparsed[0]?.runs.some((run) => run.hyperlink === 'https://example.com/docs')).toBe(true)
  })

  it('同一段落多个链接各自分配关系，危险协议不写入超链接', async () => {
    const bytes = await makeDocx(['查看官网和邮箱'])
    const seed = await extractDocxEditorSeed(bytes)
    const paragraphs = parseEditorHtmlToParagraphs(
      '<p>查看<a href="https://example.com">官网</a>和<a href="mailto:hi@example.com">邮箱</a></p>',
    )
    const patched = await patchDocxRichParagraphs(bytes, seed.paragraphs.join('\n'), paragraphs)
    const xml = await readDocumentXml(patched.bytes!)
    expect((xml.match(/<w:hyperlink /g) ?? []).length).toBe(2)
    const zip = await JSZip.loadAsync(patched.bytes!)
    const rels = (await zip.file('word/_rels/document.xml.rels')?.async('string')) ?? ''
    expect(rels).toContain('Target="https://example.com"')
    expect(rels).toContain('Target="mailto:hi@example.com"')

    const bad = parseEditorHtmlToParagraphs('<p><a href="javascript:alert(1)">危险链接</a></p>')
    const badPatched = await patchDocxRichParagraphs(bytes, seed.paragraphs.join('\n'), bad)
    expect(badPatched.bytes).toBeTruthy()
    const badXml = await readDocumentXml(badPatched.bytes!)
    expect(badXml).not.toContain('<w:hyperlink')
  })
})

describe('docx 字符与段落格式写回', () => {
  it('读取并写回上标下标，切回普通文字会清除竖排对齐', async () => {
    const { extractDocxEditorSeed, parseEditorHtmlToParagraphs, patchDocxRichParagraphs } =
      await import('../docx-revision')
    const raw = [
      '<w:p><w:r><w:t>水分子 H</w:t></w:r>',
      '<w:r><w:rPr><w:vertAlign w:val="subscript"/></w:rPr><w:t>2</w:t></w:r>',
      '<w:r><w:t>O，质能方程 E=mc</w:t></w:r>',
      '<w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:t>2</w:t></w:r></w:p>',
    ].join('')
    const bytes = await makeDocx([], { rawParagraphs: [raw] })
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.reason).toBeUndefined()
    expect(seed.html).toContain('<sub>2</sub>')
    expect(seed.html).toContain('<sup>2</sup>')

    const paragraphs = parseEditorHtmlToParagraphs(
      '<p>水分子 H<sub>2</sub>O，质能方程 E=mc<sup>2</sup></p>',
    )
    expect(paragraphs[0]?.runs.some((run) => run.text === '2' && run.subscript)).toBe(true)
    expect(paragraphs[0]?.runs.some((run) => run.text === '2' && run.superscript)).toBe(true)
    const patched = await patchDocxRichParagraphs(bytes, seed.paragraphs.join('\n'), paragraphs)
    expect(patched.bytes).toBeTruthy()
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml).toContain('<w:vertAlign w:val="subscript"/>')
    expect(xml).toContain('<w:vertAlign w:val="superscript"/>')

    const plain = await patchDocxRichParagraphs(
      bytes,
      seed.paragraphs.join('\n'),
      parseEditorHtmlToParagraphs('<p>水分子 H2O，质能方程 E=mc2</p>'),
    )
    expect(plain.bytes).toBeTruthy()
    expect(await readDocumentXml(plain.bytes!)).not.toContain('vertAlign')
  })

  it('两端对齐段落可读入并写回 both', async () => {
    const { extractDocxEditorSeed, parseEditorHtmlToParagraphs, patchDocxRichParagraphs } =
      await import('../docx-revision')
    const raw = '<w:p><w:pPr><w:jc w:val="both"/></w:pPr><w:r><w:t>两端对齐正文</w:t></w:r></w:p>'
    const bytes = await makeDocx([], { rawParagraphs: [raw] })
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.html).toContain('text-align:justify')
    const paragraphs = parseEditorHtmlToParagraphs(
      '<p style="text-align:justify">两端对齐正文补充</p>',
    )
    expect(paragraphs[0]?.align).toBe('justify')
    const patched = await patchDocxRichParagraphs(bytes, seed.paragraphs.join('\n'), paragraphs)
    expect(patched.bytes).toBeTruthy()
    expect(await readDocumentXml(patched.bytes!)).toContain('<w:jc w:val="both"/>')
  })

  it('提取种子时保留逐 run 字体/字号/颜色/高亮与段落行距、缩进', async () => {
    const { extractDocxEditorSeed } = await import('../docx-revision')
    const raw = [
      '<w:p><w:pPr><w:spacing w:line="360" w:lineRule="auto" w:before="120"/><w:ind w:firstLineChars="200"/></w:pPr>',
      '<w:r><w:rPr><w:rFonts w:eastAsia="宋体"/><w:sz w:val="32"/><w:color w:val="FF0000"/>',
      '<w:shd w:val="clear" w:fill="FFFF00"/></w:rPr><w:t>红字</w:t></w:r>',
      '<w:r><w:t>普通</w:t></w:r></w:p>',
    ].join('')
    const bytes = await makeDocx([], { rawParagraphs: [raw] })
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.paragraphs).toEqual(['红字普通'])
    expect(seed.html).toContain('line-height:1.5')
    expect(seed.html).toContain('margin-top:6pt')
    expect(seed.html).toContain('text-indent:2em')
    expect(seed.html).toContain('font-family:宋体')
    expect(seed.html).toContain('font-size:16pt')
    expect(seed.html).toContain('color:#FF0000')
    expect(seed.html).toContain('background-color:#FFFF00')
    expect(seed.html).toContain('<span style=')
  })

  it('解析编辑器 HTML 的行内样式与段落排版', async () => {
    const { parseEditorHtmlToParagraphs } = await import('../docx-revision')
    const paragraphs = parseEditorHtmlToParagraphs(
      '<p style="line-height:1.5;margin-top:6pt;margin-bottom:12pt;text-indent:2em">' +
        '<span style="font-family:\'Microsoft YaHei\';font-size:14pt;color:#ff0000;background-color:#ffff00">重点</span>' +
        '正文</p>',
    )
    expect(paragraphs).toHaveLength(1)
    expect(paragraphs[0]?.lineHeight).toBe(1.5)
    expect(paragraphs[0]?.spaceBefore).toBe(6)
    expect(paragraphs[0]?.spaceAfter).toBe(12)
    expect(paragraphs[0]?.firstLineIndent).toBe(2)
    expect(paragraphs[0]?.runs[0]).toMatchObject({
      text: '重点',
      fontSize: 14,
      fontFamily: 'Microsoft YaHei',
      color: 'FF0000',
      highlight: 'FFFF00',
    })
    expect(paragraphs[0]?.runs[1]?.text).toBe('正文')
  })

  it('解析嵌套列表层级并写回 Word 真实编号定义', async () => {
    const { parseEditorHtmlToParagraphs } = await import('../docx-revision')
    const paragraphs = parseEditorHtmlToParagraphs(
      '<ul><li><p>一级条目</p><ul><li><p>二级条目</p></li></ul></li>' +
        '<li><p>同级条目</p></li></ul><ol><li><p>第一步</p></li><li><p>第二步</p></li></ol>',
    )
    expect(paragraphs.map((p) => [p.text, p.list, p.listLevel, p.ordinal])).toEqual([
      ['一级条目', 'bullet', 0, undefined],
      ['二级条目', 'bullet', 1, undefined],
      ['同级条目', 'bullet', 0, undefined],
      ['第一步', 'ordered', 0, 1],
      ['第二步', 'ordered', 0, 2],
    ])
    const bytes = await makeDocx(['占位'])
    const seed = await extractDocxEditorSeed(bytes)
    const patched = await patchDocxRichParagraphs(bytes, seed.paragraphs.join('\n'), paragraphs)
    expect(patched.reason).toBeUndefined()
    expect(patched.bytes).toBeTruthy()
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml.match(/<w:numPr>/g)).toHaveLength(5)
    expect(xml.match(/<w:numId w:val="1"\/>/g)).toHaveLength(3)
    expect(xml.match(/<w:numId w:val="2"\/>/g)).toHaveLength(2)
    expect(xml).toContain('<w:ilvl w:val="1"/>')
    expect(xml).toContain('一级条目')
    expect(xml).not.toContain('• 一级条目')
    expect(xml).not.toContain('1. 第一步')
    const zip = await JSZip.loadAsync(patched.bytes!)
    const numbering = await zip.file('word/numbering.xml')!.async('string')
    expect(numbering).toContain('<w:abstractNum w:abstractNumId="0">')
    expect(numbering).toContain('<w:abstractNum w:abstractNumId="1">')
    expect(numbering).toContain('<w:num w:numId="1">')
    expect(numbering).toContain('<w:num w:numId="2">')
    expect(numbering).toContain('w:numFmt w:val="bullet"')
    expect(numbering).toContain('w:numFmt w:val="decimal"')
    const rels = await zip.file('word/_rels/document.xml.rels')!.async('string')
    expect(rels).toContain('/relationships/numbering')
    expect(rels).toContain('Target="numbering.xml"')
    const types = await zip.file('[Content_Types].xml')!.async('string')
    expect(types).toContain('wordprocessingml.numbering+xml')
    const roundTrip = await extractDocxEditorSeed(patched.bytes!)
    expect(roundTrip.html).toContain('<ul>')
    expect(roundTrip.html).toContain('<ol>')
    const reparsed = parseEditorHtmlToParagraphs(roundTrip.html)
    expect(reparsed.map((p) => [p.text, p.list, p.listLevel])).toEqual([
      ['一级条目', 'bullet', 0],
      ['二级条目', 'bullet', 1],
      ['同级条目', 'bullet', 0],
      ['第一步', 'ordered', 0],
      ['第二步', 'ordered', 0],
    ])
  })

  it('段前分页可在解析、写回与再次提取之间往返，并可取消', async () => {
    const { parseEditorHtmlToParagraphs } = await import('../docx-revision')
    const paragraphs = parseEditorHtmlToParagraphs(
      '<p>第一页</p><p style="break-before:page">第二页</p>',
    )
    expect(paragraphs[0]?.pageBreakBefore).toBeUndefined()
    expect(paragraphs[1]?.pageBreakBefore).toBe(true)
    const bytes = await makeDocx(['第一页', '第二页'])
    const seed = await extractDocxEditorSeed(bytes)
    const patched = await patchDocxRichParagraphs(bytes, seed.paragraphs.join('\n'), paragraphs)
    expect(patched.bytes).toBeTruthy()
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml.match(/<w:pageBreakBefore\/>/g)).toHaveLength(1)
    const roundTrip = await extractDocxEditorSeed(patched.bytes!)
    expect(roundTrip.html).toContain('break-before:page')
    const clearedParagraphs = parseEditorHtmlToParagraphs('<p>第一页</p><p>第二页</p>')
    const cleared = await patchDocxRichParagraphs(
      patched.bytes!,
      roundTrip.paragraphs.join('\n'),
      clearedParagraphs,
    )
    expect(cleared.bytes).toBeTruthy()
    const clearedXml = await readDocumentXml(cleared.bytes!)
    expect(clearedXml).not.toContain('<w:pageBreakBefore')
  })

  it('把字体/字号/颜色/高亮与段落排版写回原 docx', async () => {
    const { extractDocxEditorSeed, parseEditorHtmlToParagraphs, patchDocxRichParagraphs } =
      await import('../docx-revision')
    const bytes = await makeDocx(['格式测试'])
    const seed = await extractDocxEditorSeed(bytes)
    const paragraphs = parseEditorHtmlToParagraphs(
      '<p style="line-height:1.5;margin-top:6pt;text-indent:2em">' +
        '<span style="font-family:宋体;font-size:16pt;color:#ff0000;background-color:#ffff00">格式</span>' +
        '测试</p>',
    )
    const patched = await patchDocxRichParagraphs(bytes, seed.paragraphs.join('\n'), paragraphs)
    expect(patched.bytes).toBeTruthy()
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml).toContain('w:line="360"')
    expect(xml).toContain('w:before="120"')
    expect(xml).toContain('w:firstLineChars="200"')
    expect(xml).toContain('w:ascii="宋体"')
    expect(xml).toContain('w:eastAsia="宋体"')
    expect(xml).toContain('<w:sz w:val="32"/>')
    expect(xml).toContain('<w:color w:val="FF0000"/>')
    expect(xml).toContain('w:fill="FFFF00"')
    expect(xml).toContain('格式')
    expect(xml).toContain('测试')
  })
})

describe('docx 图片编辑写回', () => {
  it('提取正文内嵌图片的名称、尺寸与 data URL', async () => {
    const { extractDocxEditorSeed } = await import('../docx-revision')
    const bytes = await makeImageDocx({ paragraphs: ['第一段', '第二段'] })
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.reason).toBeUndefined()
    expect(seed.paragraphs).toEqual(['第一段', '第二段'])
    expect(seed.images).toHaveLength(1)
    expect(seed.images[0]).toMatchObject({
      sourceIndex: 0,
      name: '原有图片',
      src: FIXTURE_PNG_A_URL,
      widthCm: 10,
      heightCm: 5,
      rotation: 0,
      crop: { left: 0, top: 0, right: 0, bottom: 0 },
    })
  })

  it('替换图片、调整尺寸并插入新图片，写回 media、关系与 Content_Types', async () => {
    const { extractDocxEditorSeed, parseEditorHtmlToParagraphs, patchDocxRichParagraphs } =
      await import('../docx-revision')
    const bytes = await makeImageDocx({
      paragraphs: ['第一段', '第二段'],
      includeContentTypeDefault: false,
    })
    const seed = await extractDocxEditorSeed(bytes)
    const patched = await patchDocxRichParagraphs(
      bytes,
      seed.paragraphs.join('\n'),
      parseEditorHtmlToParagraphs(seed.html),
      {
        imageEdits: [{ sourceIndex: 0, dataUrl: FIXTURE_PNG_B_URL }],
        imageSizeEdits: [{ sourceIndex: 0, widthCm: 12, heightCm: 6 }],
        addedImages: [{ name: '新增图片', dataUrl: FIXTURE_PNG_A_URL, widthCm: 8, heightCm: 4 }],
      },
    )
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedImages).toBe(3)
    const zip = await JSZip.loadAsync(patched.bytes!)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('cx="4320000" cy="2160000"')
    expect(xml).toContain('name="新增图片"')
    expect((xml.match(/<w:drawing\b/g) ?? []).length).toBe(2)
    expect(xml).toContain('<w:t xml:space="preserve">第一段</w:t>')
    expect(xml).toContain('<w:t xml:space="preserve">第二段</w:t>')
    const rels = await zip.file('word/_rels/document.xml.rels')!.async('string')
    expect(rels).toContain('Id="rId2"')
    expect(rels).toContain('Id="rId3"')
    expect(rels).toContain('Target="media/image2.png"')
    expect(rels).toContain('Target="media/image3.png"')
    expect(zip.file('word/media/image2.png')).toBeTruthy()
    expect(zip.file('word/media/image3.png')).toBeTruthy()
    const contentTypes = await zip.file('[Content_Types].xml')!.async('string')
    expect((contentTypes.match(/Extension="png"/g) ?? []).length).toBe(1)
    expect(contentTypes.indexOf('Extension="png"')).toBeLessThan(contentTypes.indexOf('<Override'))
  })

  it('调整图片旋转与四边裁剪，并在新增图片时写回旋转裁剪', async () => {
    const { extractDocxEditorSeed, patchDocxImages } = await import('../docx-revision')
    const bytes = await makeImageDocx({ paragraphs: ['第一段'] })
    const patched = await patchDocxImages(bytes, {
      imageSizeEdits: [
        {
          sourceIndex: 0,
          widthCm: 11,
          heightCm: 5.5,
          rotation: 30,
          crop: { left: 0.1, top: 0.05, right: 0.15, bottom: 0.1 },
        },
      ],
      addedImages: [
        {
          name: '新图',
          dataUrl: FIXTURE_PNG_A_URL,
          widthCm: 8,
          heightCm: 4,
          rotation: -45,
          crop: { left: 0, top: 0.2, right: 0, bottom: 0.1 },
        },
      ],
    })
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedImages).toBe(2)
    const zip = await JSZip.loadAsync(patched.bytes!)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('rot="1800000"')
    expect(xml).toContain('<a:srcRect l="10000" t="5000" r="15000" b="10000"/>')
    expect(xml).toContain('rot="18900000"')
    expect(xml).toContain('<a:srcRect l="0" t="20000" r="0" b="10000"/>')
    const seed = await extractDocxEditorSeed(patched.bytes!)
    expect(seed.images[0]).toMatchObject({
      rotation: 30,
      crop: { left: 0.1, top: 0.05, right: 0.15, bottom: 0.1 },
      widthCm: 11,
      heightCm: 5.5,
    })
    expect(seed.images[1]).toMatchObject({
      rotation: 315,
      crop: { left: 0, top: 0.2, right: 0, bottom: 0.1 },
    })
  })

  it('调整图片文字环绕并写回锚点，支持换回嵌入型与紧密型', async () => {
    const { extractDocxEditorSeed, patchDocxImages } = await import('../docx-revision')
    const bytes = await makeImageDocx({ paragraphs: ['第一段'] })
    const patched = await patchDocxImages(bytes, {
      imageSizeEdits: [{ sourceIndex: 0, wrap: 'square' }],
      addedImages: [
        {
          name: '环绕图',
          dataUrl: FIXTURE_PNG_A_URL,
          widthCm: 6,
          heightCm: 3,
          wrap: 'behind',
        },
      ],
    })
    expect(patched.bytes).toBeTruthy()
    const zip = await JSZip.loadAsync(patched.bytes!)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect((xml.match(/<wp:anchor\b/g) ?? []).length).toBe(2)
    expect(xml).toContain('<wp:wrapSquare wrapText="bothSides"/>')
    expect(xml).toContain('behindDoc="1"')
    expect(xml).toContain('<wp:wrapNone/>')
    expect(xml).toContain('<wp:positionH relativeFrom="column">')
    let seed = await extractDocxEditorSeed(patched.bytes!)
    expect(seed.images[0]?.wrap).toBe('square')
    expect(seed.images[1]?.wrap).toBe('behind')

    const patchedBack = await patchDocxImages(patched.bytes!, {
      imageSizeEdits: [
        { sourceIndex: 0, wrap: 'inline' },
        { sourceIndex: 1, wrap: 'tight' },
      ],
    })
    expect(patchedBack.bytes).toBeTruthy()
    const zipBack = await JSZip.loadAsync(patchedBack.bytes!)
    const xmlBack = await zipBack.file('word/document.xml')!.async('string')
    expect((xmlBack.match(/<wp:inline\b/g) ?? []).length).toBe(1)
    expect((xmlBack.match(/<wp:anchor\b/g) ?? []).length).toBe(1)
    expect(xmlBack).not.toContain('<wp:wrapSquare')
    expect(xmlBack).not.toContain('behindDoc="1"')
    expect(xmlBack).toContain('<wp:wrapTight wrapText="bothSides">')
    expect(xmlBack).toContain('<wp:wrapPolygon edited="0">')
    seed = await extractDocxEditorSeed(patchedBack.bytes!)
    expect(seed.images[0]?.wrap).toBe('inline')
    expect(seed.images[1]?.wrap).toBe('tight')
  })

  it('支持跨样式节点查找替换并保留原有格式', async () => {
    const { replaceDocxEditorText } = await import('../docx-revision')
    const html = '<p><strong>重</strong>点内容，重点复制</p><p>其他重点 Word</p>'
    const result = replaceDocxEditorText(html, '重点', '要点')
    expect(result.count).toBe(3)
    expect(result.html).toContain('<strong>要点</strong>内容')
    expect(result.html).toContain('要点复制')
    expect(result.html).toContain('其他要点 Word')

    const caseSensitive = replaceDocxEditorText('<p>Word word WORD</p>', 'word', 'W', {
      matchCase: true,
    })
    expect(caseSensitive.count).toBe(1)
    expect(caseSensitive.html).toBe('<p>Word W WORD</p>')

    const caseInsensitive = replaceDocxEditorText('<p>Word word WORD</p>', 'word', 'W')
    expect(caseInsensitive.count).toBe(3)
    expect(caseInsensitive.html).toBe('<p>W W W</p>')

    const noMatch = replaceDocxEditorText('<p>第一段</p>', '不存在', 'x')
    expect(noMatch.count).toBe(0)
    expect(noMatch.html).toBe('<p>第一段</p>')
  })

  it('统计查找命中数量且不改动原 HTML，口径与全部替换一致', async () => {
    const { countDocxEditorMatches } = await import('../docx-revision')
    const html = '<p><strong>重</strong>点内容，重点复制</p><p>其他重点 Word</p>'
    expect(countDocxEditorMatches(html, '重点')).toBe(3)
    expect(countDocxEditorMatches('<p>Word word WORD</p>', 'word', { matchCase: true })).toBe(1)
    expect(countDocxEditorMatches('<p>Word word WORD</p>', 'word')).toBe(3)
    expect(countDocxEditorMatches('<p>第一段</p>', '不存在')).toBe(0)
    expect(countDocxEditorMatches(html, '')).toBe(0)
    // 计数为只读口径，原 HTML 与大小写状态均不被改动
    expect(html).toBe('<p><strong>重</strong>点内容，重点复制</p><p>其他重点 Word</p>')
  })

  it('删除图片会移除 drawing 与空的图片 run', async () => {
    const { patchDocxImages } = await import('../docx-revision')
    const bytes = await makeImageDocx({ paragraphs: ['第一段', '第二段'] })
    const patched = await patchDocxImages(bytes, { deletedImageSources: [0] })
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedImages).toBe(1)
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml).not.toContain('<w:drawing')
    expect(xml).not.toContain('原有图片')
    expect(xml).toContain('第一段')
    expect(xml).toContain('第二段')
  })

  it('改写带图段落文字时保留段落里的原有图片', async () => {
    const { extractDocxEditorSeed, parseEditorHtmlToParagraphs, patchDocxRichParagraphs } =
      await import('../docx-revision')
    const bytes = await makeImageDocx({
      paragraphs: ['带图文字', '第二段'],
      embedImageInParagraph: true,
    })
    const seed = await extractDocxEditorSeed(bytes)
    const paragraphs = parseEditorHtmlToParagraphs('<p>改后文字</p><p>第二段</p>')
    const patched = await patchDocxRichParagraphs(bytes, seed.paragraphs.join('\n'), paragraphs)
    expect(patched.bytes).toBeTruthy()
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml).toContain('改后文字')
    expect(xml).not.toContain('带图文字')
    expect(xml).toContain('<w:drawing')
    expect(xml).toContain('r:embed="rId1"')
  })

  it('图片数据非法或原图不存在时拒绝写回', async () => {
    const { patchDocxImages } = await import('../docx-revision')
    const bytes = await makeImageDocx()
    const invalid = await patchDocxImages(bytes, {
      imageEdits: [{ sourceIndex: 0, dataUrl: 'data:image/png;base64,AAAA' }],
    })
    expect(invalid.bytes).toBeNull()
    expect(invalid.reason).toBe('image-invalid')

    const missing = await patchDocxImages(bytes, { deletedImageSources: [9] })
    expect(missing.bytes).toBeNull()
    expect(missing.reason).toBe('image-missing')

    const conflict = await patchDocxImages(bytes, {
      deletedImageSources: [0],
      imageEdits: [{ sourceIndex: 0, dataUrl: FIXTURE_PNG_B_URL }],
    })
    expect(conflict.bytes).toBeNull()
    expect(conflict.reason).toBe('image-missing')
  })

  it('按图片真实宽高比给出默认插图尺寸', async () => {
    const { defaultDocxImageSize } = await import('../docx-revision')
    expect(defaultDocxImageSize(FIXTURE_PNG_A_URL)).toEqual({ widthCm: 12, heightCm: 12 })
  })
})

describe('Word 表格编辑写回', () => {
  it('提取文档表格的行列结构与单元格文本，正文段落同步保留', async () => {
    const bytes = await makeTableDocx()
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.tables).toHaveLength(1)
    expect(seed.tables[0]).toMatchObject({
      sourceIndex: 0,
      rowCount: 3,
      colCount: 3,
      rows: [
        ['项目', '数量', '金额'],
        ['办公桌', '2', '800'],
        ['办公椅', '4', '600'],
      ],
    })
    expect(seed.paragraphs).toContain('办公用品采购表')
    expect(seed.paragraphs).toContain('以上为本次采购明细。')
  })

  it('修改单元格并添加行、列后写回表格网格与单元格内容', async () => {
    const bytes = await makeTableDocx()
    const patched = await patchDocxTables(bytes, {
      tables: [
        {
          tableIndex: 0,
          rows: [
            ['项目', '数量', '金额', '备注'],
            ['办公桌', '3', '800', '加急'],
            ['办公椅', '4', '600', ''],
            ['文件柜', '1', '1200', '新增'],
          ],
        },
      ],
    })
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedTables).toBe(1)
    const xml = await readDocumentXml(patched.bytes!)
    expect((xml.match(/<w:tr>/g) ?? []).length).toBe(4)
    expect((xml.match(/<w:tc>/g) ?? []).length).toBe(16)
    expect((xml.match(/<w:gridCol\b/g) ?? []).length).toBe(4)
    expect(xml).toContain('加急')
    expect(xml).toContain('文件柜')
    expect(xml).not.toContain('>2<')
    expect(xml).toContain('办公用品采购表')
    expect(xml).toContain('以上为本次采购明细。')
    expect(xml).toContain('w:eastAsia="宋体"')
    const seed = await extractDocxEditorSeed(patched.bytes!)
    expect(seed.tables[0]!.rowCount).toBe(4)
    expect(seed.tables[0]!.colCount).toBe(4)
    expect(seed.tables[0]!.rows[0]).toEqual(['项目', '数量', '金额', '备注'])
    expect(seed.tables[0]!.rows[3]).toEqual(['文件柜', '1', '1200', '新增'])
  })

  it('删除末尾行与列后写回，保留剩余单元格格式', async () => {
    const bytes = await makeTableDocx()
    const patched = await patchDocxTables(bytes, {
      tables: [
        {
          tableIndex: 0,
          rows: [
            ['项目', '数量'],
            ['办公桌', '2'],
          ],
        },
      ],
    })
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedTables).toBe(1)
    const xml = await readDocumentXml(patched.bytes!)
    expect((xml.match(/<w:tr>/g) ?? []).length).toBe(2)
    expect((xml.match(/<w:tc>/g) ?? []).length).toBe(4)
    expect((xml.match(/<w:gridCol\b/g) ?? []).length).toBe(2)
    expect(xml).not.toContain('办公椅')
    expect(xml).not.toContain('金额')
    expect(xml).toContain('w:tblBorders')
  })

  it('在表格中间插入行与列时按原行列映射写回并保留格式', async () => {
    const bytes = await makeTableDocx()
    const patched = await patchDocxTables(bytes, {
      tables: [
        {
          tableIndex: 0,
          rowOrigins: [0, null, 1, 2],
          colOrigins: [0, 1, null, 2],
          rows: [
            ['项目', '数量', '分类', '金额'],
            ['说明', '', '统一采购', ''],
            ['办公桌', '2', '家具', '800'],
            ['办公椅', '4', '家具', '600'],
          ],
        },
      ],
    })
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedTables).toBe(1)
    const xml = await readDocumentXml(patched.bytes!)
    expect((xml.match(/<w:tr>/g) ?? []).length).toBe(4)
    expect((xml.match(/<w:tc>/g) ?? []).length).toBe(16)
    expect((xml.match(/<w:gridCol\b/g) ?? []).length).toBe(4)
    expect((xml.match(/w:eastAsia="宋体"/g) ?? []).length).toBe(14)
    expect((xml.match(/<w:tcW\b/g) ?? []).length).toBe(16)
    expect(xml.indexOf('项目')).toBeLessThan(xml.indexOf('说明'))
    expect(xml.indexOf('说明')).toBeLessThan(xml.indexOf('办公桌'))
    expect(xml.indexOf('办公桌')).toBeLessThan(xml.indexOf('办公椅'))
    expect(xml).toContain('统一采购')
    expect(xml).toContain('w:tblBorders')
    const seed = await extractDocxEditorSeed(patched.bytes!)
    expect(seed.tables[0]!.rows).toEqual([
      ['项目', '数量', '分类', '金额'],
      ['说明', '', '统一采购', ''],
      ['办公桌', '2', '家具', '800'],
      ['办公椅', '4', '家具', '600'],
    ])
  })

  it('删除中间行与中间列时只移除对应行列并保留剩余内容', async () => {
    const bytes = await makeTableDocx()
    const patched = await patchDocxTables(bytes, {
      tables: [
        {
          tableIndex: 0,
          rowOrigins: [0, 2],
          colOrigins: [0, 2],
          rows: [
            ['项目', '金额'],
            ['办公椅', '600'],
          ],
        },
      ],
    })
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedTables).toBe(1)
    const xml = await readDocumentXml(patched.bytes!)
    expect((xml.match(/<w:tr>/g) ?? []).length).toBe(2)
    expect((xml.match(/<w:tc>/g) ?? []).length).toBe(4)
    expect((xml.match(/<w:gridCol\b/g) ?? []).length).toBe(2)
    expect(xml).not.toContain('办公桌')
    expect(xml).not.toContain('数量')
    expect(xml).toContain('办公椅')
    expect(xml).toContain('600')
    expect(xml).toContain('w:tblBorders')
    const seed = await extractDocxEditorSeed(patched.bytes!)
    expect(seed.tables[0]!.rows).toEqual([
      ['项目', '金额'],
      ['办公椅', '600'],
    ])
  })

  it('富文本段落与表格修改可在同一次保存中一起写回', async () => {
    const bytes = await makeTableDocx()
    const seed = await extractDocxEditorSeed(bytes)
    const paragraphs = parseEditorHtmlToParagraphs(
      seed.html.replace('办公用品采购表', '改后采购标题'),
    )
    const patched = await patchDocxRichParagraphs(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      {
        tables: [
          {
            tableIndex: 0,
            rows: [
              ['项目', '数量', '金额'],
              ['办公桌', '5', '800'],
              ['办公椅', '4', '600'],
              ['打印机', '1', '1500'],
            ],
          },
        ],
      },
    )
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedTables).toBe(1)
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml).toContain('改后采购标题')
    expect(xml).not.toContain('办公用品采购表')
    expect(xml).toContain('打印机')
    expect(xml).toContain('>5<')
    expect((xml.match(/<w:tr>/g) ?? []).length).toBe(4)
  })

  it('提取并写回表格单元格对齐、垂直对齐、加粗与底纹', async () => {
    const bytes = await makeTableDocx()
    const initial = await extractDocxEditorSeed(bytes)
    expect(initial.tables[0]!.cellStyles).toEqual([
      [null, null, null],
      [null, null, null],
      [null, null, null],
    ])
    const rows = initial.tables[0]!.rows.map((row) => [...row])
    const patched = await patchDocxTables(bytes, {
      tables: [
        {
          tableIndex: 0,
          rows,
          cellStyles: [
            [
              { align: 'center', bold: true, shade: 'E8EEF7', vertical: 'center' },
              { align: 'center', bold: true, shade: 'E8EEF7', vertical: 'center' },
              { align: 'center', bold: true, shade: 'E8EEF7', vertical: 'center' },
            ],
            [null, null, { align: 'right' }],
            [
              { bold: true, shade: 'FEF3C7', vertical: 'bottom' },
              null,
              { align: 'right', bold: true },
            ],
          ],
        },
      ],
    })
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedTables).toBe(1)
    const xml = await readDocumentXml(patched.bytes!)
    expect((xml.match(/<w:jc w:val="center"\/>/g) ?? []).length).toBe(3)
    expect((xml.match(/<w:jc w:val="right"\/>/g) ?? []).length).toBe(2)
    expect((xml.match(/w:fill="E8EEF7"/g) ?? []).length).toBe(3)
    expect((xml.match(/w:fill="FEF3C7"/g) ?? []).length).toBe(1)
    expect((xml.match(/<w:b\/>/g) ?? []).length).toBe(5)
    expect((xml.match(/<w:vAlign w:val="center"\/>/g) ?? []).length).toBe(3)
    expect((xml.match(/<w:vAlign w:val="bottom"\/>/g) ?? []).length).toBe(1)
    expect(xml).toContain('w:tblBorders')
    const seed = await extractDocxEditorSeed(patched.bytes!)
    expect(seed.tables[0]!.rows).toEqual(rows)
    expect(seed.tables[0]!.cellStyles).toEqual([
      [
        { align: 'center', bold: true, shade: 'E8EEF7', vertical: 'center' },
        { align: 'center', bold: true, shade: 'E8EEF7', vertical: 'center' },
        { align: 'center', bold: true, shade: 'E8EEF7', vertical: 'center' },
      ],
      [null, null, { align: 'right' }],
      [{ bold: true, shade: 'FEF3C7', vertical: 'bottom' }, null, { align: 'right', bold: true }],
    ])
  })

  it('提取并写回表格单元格边框并支持清除', async () => {
    const bytes = await makeTableDocx()
    const rows = [
      ['项目', '数量', '金额'],
      ['办公桌', '2', '800'],
      ['办公椅', '4', '600'],
    ]
    const patched = await patchDocxTables(bytes, {
      tables: [
        {
          tableIndex: 0,
          rows,
          cellStyles: [
            [{ borders: { top: true, right: true, bottom: true, left: true } }, null, null],
            [null, null, null],
            [null, null, { borders: { top: false, right: false, bottom: true, left: false } }],
          ],
        },
      ],
    })
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedTables).toBe(1)
    const xml = await readDocumentXml(patched.bytes!)
    expect((xml.match(/<w:tcBorders>/g) ?? []).length).toBe(2)
    expect(
      (xml.match(/<w:top w:val="single" w:sz="4" w:space="0" w:color="000000"\/>/g) ?? []).length,
    ).toBe(1)
    expect(
      (xml.match(/<w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"\/>/g) ?? [])
        .length,
    ).toBe(2)
    expect((xml.match(/<w:top w:val="nil"\/>/g) ?? []).length).toBe(1)
    expect((xml.match(/<w:right w:val="nil"\/>/g) ?? []).length).toBe(1)
    expect((xml.match(/<w:left w:val="nil"\/>/g) ?? []).length).toBe(1)
    const seed = await extractDocxEditorSeed(patched.bytes!)
    expect(seed.tables[0]!.cellStyles[0]![0]).toEqual({
      borders: { top: true, right: true, bottom: true, left: true },
    })
    expect(seed.tables[0]!.cellStyles[2]![2]).toEqual({
      borders: { top: false, right: false, bottom: true, left: false },
    })

    const cleared = await patchDocxTables(patched.bytes!, {
      tables: [
        {
          tableIndex: 0,
          rows,
          cellStyles: [
            [{ borders: null }, null, null],
            [null, null, null],
            [null, null, null],
          ],
        },
      ],
    })
    expect(cleared.bytes).toBeTruthy()
    const clearedXml = await readDocumentXml(cleared.bytes!)
    expect((clearedXml.match(/<w:tcBorders>/g) ?? []).length).toBe(1)
    expect(
      (clearedXml.match(/<w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/g) ?? [])
        .length,
    ).toBe(0)
    expect(
      (clearedXml.match(/<w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/g) ?? [])
        .length,
    ).toBe(1)
    const clearedSeed = await extractDocxEditorSeed(cleared.bytes!)
    expect(clearedSeed.tables[0]!.cellStyles[0]![0]).toBeNull()
    expect(clearedSeed.tables[0]!.cellStyles[2]![2]).toEqual({
      borders: { top: false, right: false, bottom: true, left: false },
    })
  })

  it('提取并写回表格列宽与行高，重新提取保持一致并拒绝非法尺寸', async () => {
    const bytes = await makeTableDocx()
    const before = await extractDocxEditorSeed(bytes)
    expect(before.tables[0]!.colWidths).toEqual([2400, 2400, 2400])
    expect(before.tables[0]!.rowHeights).toEqual([null, null, null])

    const rows = [
      ['项目', '数量', '金额'],
      ['办公桌', '2', '800'],
      ['办公椅', '4', '600'],
    ]
    const patched = await patchDocxTables(bytes, {
      tables: [
        {
          tableIndex: 0,
          rows,
          colWidths: [2835, 3402, 2268],
          rowHeights: [567, 850, null],
        },
      ],
    })
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedTables).toBe(1)
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml).toContain('<w:gridCol w:w="2835"/>')
    expect(xml).toContain('<w:gridCol w:w="3402"/>')
    expect(xml).toContain('<w:gridCol w:w="2268"/>')
    expect((xml.match(/<w:tcW w:w="2835"/g) ?? []).length).toBe(3)
    expect((xml.match(/<w:tcW w:w="3402"/g) ?? []).length).toBe(3)
    expect((xml.match(/<w:tcW w:w="2268"/g) ?? []).length).toBe(3)
    expect((xml.match(/<w:trHeight w:val="567"[^>]*\/>/g) ?? []).length).toBe(1)
    expect((xml.match(/<w:trHeight w:val="850"[^>]*\/>/g) ?? []).length).toBe(1)

    const seed = await extractDocxEditorSeed(patched.bytes!)
    expect(seed.tables[0]!.colWidths).toEqual([2835, 3402, 2268])
    expect(seed.tables[0]!.rowHeights).toEqual([567, 850, null])

    const badWidthLength = await patchDocxTables(bytes, {
      tables: [{ tableIndex: 0, rows, colWidths: [2835], rowHeights: [] }],
    })
    expect(badWidthLength).toEqual({ bytes: null, reason: 'table-invalid' })
    const badWidthValue = await patchDocxTables(bytes, {
      tables: [{ tableIndex: 0, rows, colWidths: [2835, 0, 2268] }],
    })
    expect(badWidthValue).toEqual({ bytes: null, reason: 'table-invalid' })
    const badHeightValue = await patchDocxTables(bytes, {
      tables: [{ tableIndex: 0, rows, rowHeights: [567, 100001, null] }],
    })
    expect(badHeightValue).toEqual({ bytes: null, reason: 'table-invalid' })
  })

  it('提取并写回整表对齐与跨页重复标题行并支持清除', async () => {
    const bytes = await makeTableDocx()
    const before = await extractDocxEditorSeed(bytes)
    expect(before.tables[0]!.tableAlign).toBeNull()
    expect(before.tables[0]!.repeatHeader).toBe(false)

    const rows = [
      ['项目', '数量', '金额'],
      ['办公桌', '2', '800'],
      ['办公椅', '4', '600'],
    ]
    const patched = await patchDocxTables(bytes, {
      tables: [{ tableIndex: 0, rows, tableAlign: 'center', repeatHeader: true }],
    })
    expect(patched.bytes).toBeTruthy()
    const xml = await readDocumentXml(patched.bytes!)
    const tblPr = /<w:tblPr>[\s\S]*?<\/w:tblPr>/.exec(xml)?.[0] ?? ''
    expect(tblPr).toContain('<w:jc w:val="center"/>')
    const firstRow = /<w:tr>[\s\S]*?<\/w:tr>/.exec(xml)?.[0] ?? ''
    expect(firstRow).toContain('<w:tblHeader/>')
    const seed = await extractDocxEditorSeed(patched.bytes!)
    expect(seed.tables[0]!.tableAlign).toBe('center')
    expect(seed.tables[0]!.repeatHeader).toBe(true)

    const cleared = await patchDocxTables(patched.bytes!, {
      tables: [{ tableIndex: 0, rows, tableAlign: null, repeatHeader: false }],
    })
    expect(cleared.bytes).toBeTruthy()
    const clearedXml = await readDocumentXml(cleared.bytes!)
    const clearedTblPr = /<w:tblPr>[\s\S]*?<\/w:tblPr>/.exec(clearedXml)?.[0] ?? ''
    expect(clearedTblPr).not.toContain('<w:jc')
    expect(clearedXml).not.toContain('<w:tblHeader')
    const clearedSeed = await extractDocxEditorSeed(cleared.bytes!)
    expect(clearedSeed.tables[0]!.tableAlign).toBeNull()
    expect(clearedSeed.tables[0]!.repeatHeader).toBe(false)

    const badAlign = await patchDocxTables(bytes, {
      tables: [{ tableIndex: 0, rows, tableAlign: 'justify' as never }],
    })
    expect(badAlign).toEqual({ bytes: null, reason: 'table-invalid' })
    const badRepeat = await patchDocxTables(bytes, {
      tables: [{ tableIndex: 0, rows, repeatHeader: 'yes' as never }],
    })
    expect(badRepeat).toEqual({ bytes: null, reason: 'table-invalid' })
  })

  it('提取并写回表格单元格斜体、下划线、删除线、字号与文字颜色', async () => {
    const bytes = await makeTableDocx()
    const before = await extractDocxEditorSeed(bytes)
    expect(before.tables[0]!.cellStyles[0]![0]).toBeNull()

    const rows = [
      ['项目', '数量', '金额'],
      ['办公桌', '2', '800'],
      ['办公椅', '4', '600'],
    ]
    const styled = await patchDocxTables(bytes, {
      tables: [
        {
          tableIndex: 0,
          rows,
          cellStyles: [
            [
              {
                italic: true,
                underline: true,
                strike: true,
                fontSize: 14,
                color: 'FF0000',
              },
              null,
              null,
            ],
            [null, null, null],
            [null, null, null],
          ],
        },
      ],
    })
    expect(styled.bytes).toBeTruthy()
    const styledXml = await readDocumentXml(styled.bytes!)
    const firstCell = /<w:tc>[\s\S]*?<\/w:tc>/.exec(styledXml)?.[0] ?? ''
    expect(firstCell).toContain('<w:i/>')
    expect(firstCell).toContain('<w:u w:val="single"/>')
    expect(firstCell).toContain('<w:strike/>')
    expect(firstCell).toContain('<w:sz w:val="28"/>')
    expect(firstCell).toContain('<w:color w:val="FF0000"/>')
    const seed = await extractDocxEditorSeed(styled.bytes!)
    const style = seed.tables[0]!.cellStyles[0]![0]
    expect(style?.italic).toBe(true)
    expect(style?.underline).toBe(true)
    expect(style?.strike).toBe(true)
    expect(style?.fontSize).toBe(14)
    expect(style?.color).toBe('FF0000')

    const cleared = await patchDocxTables(styled.bytes!, {
      tables: [
        {
          tableIndex: 0,
          rows,
          cellStyles: [
            [
              {
                italic: false,
                underline: false,
                strike: false,
                fontSize: null,
                color: null,
              },
              null,
              null,
            ],
            [null, null, null],
            [null, null, null],
          ],
        },
      ],
    })
    expect(cleared.bytes).toBeTruthy()
    const clearedXml = await readDocumentXml(cleared.bytes!)
    const clearedCell = /<w:tc>[\s\S]*?<\/w:tc>/.exec(clearedXml)?.[0] ?? ''
    expect(clearedCell).not.toContain('<w:i/>')
    expect(clearedCell).not.toContain('<w:u ')
    expect(clearedCell).not.toContain('<w:strike/>')
    expect(clearedCell).not.toContain('<w:sz ')
    expect(clearedCell).not.toContain('<w:color ')
    const clearedSeed = await extractDocxEditorSeed(cleared.bytes!)
    expect(clearedSeed.tables[0]!.cellStyles[0]![0]).toBeNull()

    const badSize = await patchDocxTables(bytes, {
      tables: [{ tableIndex: 0, rows, cellStyles: [[{ fontSize: 200 }, null, null]] }],
    })
    expect(badSize).toEqual({ bytes: null, reason: 'table-invalid' })
    const badColor = await patchDocxTables(bytes, {
      tables: [{ tableIndex: 0, rows, cellStyles: [[{ color: 'red' }, null, null]] }],
    })
    expect(badColor).toEqual({ bytes: null, reason: 'table-invalid' })
  })

  it('提取并写回整表单元格边距与表格边框并支持清除', async () => {
    const bytes = await makeTableDocx()
    const before = await extractDocxEditorSeed(bytes)
    expect(before.tables[0]!.cellPadding).toBeNull()
    expect(before.tables[0]!.tableBorders?.top).toBe(true)
    expect(before.tables[0]!.tableBorders?.insideH).toBe(true)

    const rows = [
      ['项目', '数量', '金额'],
      ['办公桌', '2', '800'],
      ['办公椅', '4', '600'],
    ]
    const allBorders = {
      top: true,
      right: true,
      bottom: true,
      left: true,
      insideH: true,
      insideV: true,
    }
    const patched = await patchDocxTables(bytes, {
      tables: [
        {
          tableIndex: 0,
          rows,
          cellPadding: 108,
          tableBorders: allBorders,
        },
      ],
    })
    expect(patched.bytes).toBeTruthy()
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml).toContain(
      '<w:tblCellMar><w:top w:w="108" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="108" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar>',
    )
    const tblBorders = /<w:tblBorders>[\s\S]*?<\/w:tblBorders>/.exec(xml)?.[0] ?? ''
    expect(tblBorders).toContain('<w:top w:val="single"')
    expect(tblBorders).toContain('<w:insideH w:val="single"')
    expect(tblBorders).toContain('<w:insideV w:val="single"')
    const seed = await extractDocxEditorSeed(patched.bytes!)
    expect(seed.tables[0]!.cellPadding).toBe(108)
    expect(seed.tables[0]!.tableBorders).toEqual(allBorders)

    const outer = await patchDocxTables(patched.bytes!, {
      tables: [
        {
          tableIndex: 0,
          rows,
          cellPadding: 0,
          tableBorders: {
            top: true,
            right: true,
            bottom: true,
            left: true,
            insideH: false,
            insideV: false,
          },
        },
      ],
    })
    expect(outer.bytes).toBeTruthy()
    const outerSeed = await extractDocxEditorSeed(outer.bytes!)
    expect(outerSeed.tables[0]!.cellPadding).toBe(0)
    expect(outerSeed.tables[0]!.tableBorders?.insideH).toBe(false)
    expect(outerSeed.tables[0]!.tableBorders?.insideV).toBe(false)
    const outerXml = await readDocumentXml(outer.bytes!)
    expect(outerXml).toContain('<w:insideH w:val="nil"/>')

    const cleared = await patchDocxTables(outer.bytes!, {
      tables: [{ tableIndex: 0, rows, cellPadding: null, tableBorders: null }],
    })
    expect(cleared.bytes).toBeTruthy()
    const clearedXml = await readDocumentXml(cleared.bytes!)
    expect(clearedXml).not.toContain('<w:tblCellMar>')
    expect(clearedXml).not.toContain('<w:tblBorders>')
    const clearedSeed = await extractDocxEditorSeed(cleared.bytes!)
    expect(clearedSeed.tables[0]!.cellPadding).toBeNull()
    expect(clearedSeed.tables[0]!.tableBorders).toBeNull()

    const badPadding = await patchDocxTables(bytes, {
      tables: [{ tableIndex: 0, rows, cellPadding: -1 }],
    })
    expect(badPadding).toEqual({ bytes: null, reason: 'table-invalid' })
    const badBorders = await patchDocxTables(bytes, {
      tables: [{ tableIndex: 0, rows, tableBorders: { top: true } as never }],
    })
    expect(badBorders).toEqual({ bytes: null, reason: 'table-invalid' })
  })

  it('清除单元格底纹与加粗并改回左对齐时只影响目标单元格', async () => {
    const bytes = await makeTableDocx()
    const rows = [
      ['项目', '数量', '金额'],
      ['办公桌', '2', '800'],
      ['办公椅', '4', '600'],
    ]
    const styled = await patchDocxTables(bytes, {
      tables: [
        {
          tableIndex: 0,
          rows,
          cellStyles: [
            [
              { align: 'center', bold: true, shade: 'E8EEF7', vertical: 'center' },
              { align: 'center', bold: true, shade: 'E8EEF7', vertical: 'center' },
              { align: 'center', bold: true, shade: 'E8EEF7', vertical: 'center' },
            ],
            [null, null, { align: 'right' }],
            [
              { bold: true, shade: 'FEF3C7', vertical: 'bottom' },
              null,
              { align: 'right', bold: true },
            ],
          ],
        },
      ],
    })
    const cleared = await patchDocxTables(styled.bytes!, {
      tables: [
        {
          tableIndex: 0,
          rows,
          cellStyles: [
            [{ align: 'left', bold: false, shade: null, vertical: null }, null, null],
            [null, null, null],
            [null, null, null],
          ],
        },
      ],
    })
    expect(cleared.bytes).toBeTruthy()
    expect(cleared.changedTables).toBe(1)
    const xml = await readDocumentXml(cleared.bytes!)
    expect((xml.match(/<w:jc w:val="center"\/>/g) ?? []).length).toBe(2)
    expect((xml.match(/<w:jc w:val="left"\/>/g) ?? []).length).toBe(1)
    expect((xml.match(/<w:jc w:val="right"\/>/g) ?? []).length).toBe(2)
    expect((xml.match(/w:fill="E8EEF7"/g) ?? []).length).toBe(2)
    expect((xml.match(/w:fill="FEF3C7"/g) ?? []).length).toBe(1)
    expect((xml.match(/<w:b\/>/g) ?? []).length).toBe(4)
    expect((xml.match(/<w:vAlign w:val="center"\/>/g) ?? []).length).toBe(2)
    expect((xml.match(/<w:vAlign w:val="bottom"\/>/g) ?? []).length).toBe(1)
    const seed = await extractDocxEditorSeed(cleared.bytes!)
    expect(seed.tables[0]!.cellStyles[0]![0]).toEqual({ align: 'left' })
    expect(seed.tables[0]!.cellStyles[0]![1]).toEqual({
      align: 'center',
      bold: true,
      shade: 'E8EEF7',
      vertical: 'center',
    })
  })

  it('表格索引对不上或结构非法时拒绝写回', async () => {
    const bytes = await makeTableDocx()
    const missing = await patchDocxTables(bytes, {
      tables: [{ tableIndex: 3, rows: [['x']] }],
    })
    expect(missing.bytes).toBeNull()
    expect(missing.reason).toBe('table-missing')
    const invalid = await patchDocxTables(bytes, {
      tables: [{ tableIndex: 0, rows: [] }],
    })
    expect(invalid.bytes).toBeNull()
    expect(invalid.reason).toBe('table-invalid')
    const ragged = await patchDocxTables(bytes, {
      tables: [{ tableIndex: 0, rows: [['a', 'b'], ['c']] }],
    })
    expect(ragged.bytes).toBeNull()
    expect(ragged.reason).toBe('table-invalid')
    const badRowOrigins = await patchDocxTables(bytes, {
      tables: [{ tableIndex: 0, rows: [['a']], rowOrigins: [] }],
    })
    expect(badRowOrigins.bytes).toBeNull()
    expect(badRowOrigins.reason).toBe('table-invalid')
    const outOfRangeCol = await patchDocxTables(bytes, {
      tables: [{ tableIndex: 0, rows: [['a']], colOrigins: [9] }],
    })
    expect(outOfRangeCol.bytes).toBeNull()
    expect(outOfRangeCol.reason).toBe('table-invalid')
    const badAlign = await patchDocxTables(bytes, {
      tables: [
        {
          tableIndex: 0,
          rows: [['a']],
          cellStyles: [[{ align: 'justify' as never }]],
        },
      ],
    })
    expect(badAlign.bytes).toBeNull()
    expect(badAlign.reason).toBe('table-invalid')
    const badShade = await patchDocxTables(bytes, {
      tables: [
        {
          tableIndex: 0,
          rows: [['a']],
          cellStyles: [[{ shade: 'red' }]],
        },
      ],
    })
    expect(badShade.bytes).toBeNull()
    expect(badShade.reason).toBe('table-invalid')
    const badVertical = await patchDocxTables(bytes, {
      tables: [
        {
          tableIndex: 0,
          rows: [['a']],
          cellStyles: [[{ vertical: 'middle' as never }]],
        },
      ],
    })
    expect(badVertical.bytes).toBeNull()
    expect(badVertical.reason).toBe('table-invalid')
    const badBorders = await patchDocxTables(bytes, {
      tables: [
        {
          tableIndex: 0,
          rows: [['a']],
          cellStyles: [[{ borders: { top: true, right: true, bottom: true } as never }]],
        },
      ],
    })
    expect(badBorders.bytes).toBeNull()
    expect(badBorders.reason).toBe('table-invalid')
    const badStyleShape = await patchDocxTables(bytes, {
      tables: [
        {
          tableIndex: 0,
          rows: [['a']],
          cellStyles: [[null, null]],
        },
      ],
    })
    expect(badStyleShape.bytes).toBeNull()
    expect(badStyleShape.reason).toBe('table-invalid')
  })
})

describe('docx 页面设置与页眉页脚写回', () => {
  it('提取默认页面设置，并在不改正文时写入纸张、方向、边距与页眉页脚', async () => {
    const bytes = await makeDocx(['第一段', '第二段'])
    const initial = await extractDocxEditorSeed(bytes)
    const { sections: initialSections, ...initialLayout } = initial.pageLayout
    expect(initialSections).toHaveLength(1)
    expect(initialSections?.[0]?.linkedToPrevious).toEqual({
      header: false,
      footer: false,
      firstHeader: false,
      firstFooter: false,
      evenHeader: false,
      evenFooter: false,
    })
    expect(initialLayout).toEqual({
      paper: 'A4',
      orientation: 'portrait',
      margin: 'normal',
      margins: { top: 1440, right: 1800, bottom: 1440, left: 1800 },
      backgroundColor: null,
      pageBorders: null,
      header: '',
      footer: '',
      pageNumber: false,
      pageNumberFormat: 'decimal',
      pageNumberStart: null,
      differentFirstPage: false,
      firstHeader: '',
      firstFooter: '',
      differentOddEvenPages: false,
      evenHeader: '',
      evenFooter: '',
      verticalAlignment: 'top',
      mirrorMargins: false,
      gutter: 0,
      headerDistance: 0,
      footerDistance: 0,
      lineNumbering: null,
      watermark: '',
      columns: 1,
    })

    const paragraphs = parseEditorHtmlToParagraphs(initial.html)
    const patched = await patchDocxRichParagraphs(
      bytes,
      initial.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      {
        paper: 'A3',
        orientation: 'landscape',
        margin: 'narrow',
        header: '合同 & 附件 <2026>',
        footer: '第 1 页',
      },
    )
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedPageLayout).toBe(true)
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml).toContain('<w:pgSz w:w="23811" w:h="16838" w:orient="landscape"/>')
    expect(xml).toContain('<w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720"')
    expect(xml).toContain('<w:headerReference w:type="default" r:id="rId1"/>')
    expect(xml).toContain('<w:footerReference w:type="default" r:id="rId2"/>')

    const zip = await JSZip.loadAsync(patched.bytes!)
    expect(await zip.file('word/headerIhui1.xml')!.async('string')).toContain(
      '合同 &amp; 附件 &lt;2026&gt;',
    )
    expect(await zip.file('word/footerIhui1.xml')!.async('string')).toContain('第 1 页')
    const rels = await zip.file('word/_rels/document.xml.rels')!.async('string')
    expect(rels).toContain('relationships/header')
    expect(rels).toContain('relationships/footer')
    const types = await zip.file('[Content_Types].xml')!.async('string')
    expect(types).toContain('wordprocessingml.header+xml')
    expect(types).toContain('wordprocessingml.footer+xml')

    const after = await extractDocxEditorSeed(patched.bytes!)
    const { sections: afterSections, ...afterLayout } = after.pageLayout
    expect(afterSections?.[0]?.header).toEqual([
      {
        alignment: 'center',
        runs: [{ text: '合同 & 附件 <2026>', fontSize: 9, color: '666666' }],
      },
    ])
    expect(afterLayout).toEqual({
      paper: 'A3',
      orientation: 'landscape',
      margin: 'narrow',
      margins: { top: 720, right: 720, bottom: 720, left: 720 },
      backgroundColor: null,
      pageBorders: null,
      header: '合同 & 附件 <2026>',
      footer: '第 1 页',
      pageNumber: false,
      pageNumberFormat: 'decimal',
      pageNumberStart: null,
      differentFirstPage: false,
      firstHeader: '',
      firstFooter: '',
      differentOddEvenPages: false,
      evenHeader: '',
      evenFooter: '',
      verticalAlignment: 'top',
      mirrorMargins: false,
      gutter: 0,
      headerDistance: 0,
      footerDistance: 0,
      lineNumbering: null,
      watermark: '',
      columns: 1,
    })
    expect(after.paragraphs).toEqual(['第一段', '第二段'])
  })

  it('支持文字水印与页脚自动页码，局部修改时保留已有页眉页脚内容', async () => {
    const bytes = await makeDocx(['正文内容'])
    const seed = await extractDocxEditorSeed(bytes)
    const paragraphs = parseEditorHtmlToParagraphs(seed.html)
    const baseArgs = [bytes, seed.paragraphs.join('\n'), paragraphs] as const

    const styled = await patchDocxRichParagraphs(...baseArgs, undefined, undefined, {
      footer: '内部资料',
      pageNumber: true,
      pageNumberFormat: 'decimal',
      pageNumberStart: null,
      differentFirstPage: false,
      firstHeader: '',
      firstFooter: '',
      differentOddEvenPages: false,
      evenHeader: '',
      evenFooter: '',
      verticalAlignment: 'top',
      mirrorMargins: false,
      gutter: 0,
      headerDistance: 0,
      footerDistance: 0,
      lineNumbering: null,
      watermark: '机密 & 请勿外传',
    })
    expect(styled.bytes).toBeTruthy()
    const zip = await JSZip.loadAsync(styled.bytes!)
    const headerXml = await zip.file('word/headerIhui1.xml')!.async('string')
    const footerXml = await zip.file('word/footerIhui1.xml')!.async('string')
    expect(headerXml).toContain('urn:schemas-microsoft-com:vml')
    expect(headerXml).toContain('<v:textpath')
    expect(headerXml).toContain('string="机密 &amp; 请勿外传"')
    expect(footerXml).toContain('<w:fldSimple w:instr=" PAGE ">')
    expect(footerXml).toContain('内部资料')
    const afterStyled = await extractDocxEditorSeed(styled.bytes!)
    const { sections: styledSections, ...styledLayout } = afterStyled.pageLayout
    expect(styledSections?.[0]?.footer).toEqual([
      {
        alignment: 'center',
        runs: [{ text: '内部资料', fontSize: 9, color: '666666' }],
      },
    ])
    expect(styledLayout).toEqual({
      paper: 'A4',
      orientation: 'portrait',
      margin: 'normal',
      margins: { top: 1440, right: 1800, bottom: 1440, left: 1800 },
      backgroundColor: null,
      pageBorders: null,
      header: '',
      footer: '内部资料',
      pageNumber: true,
      pageNumberFormat: 'decimal',
      pageNumberStart: null,
      differentFirstPage: false,
      firstHeader: '',
      firstFooter: '',
      differentOddEvenPages: false,
      evenHeader: '',
      evenFooter: '',
      verticalAlignment: 'top',
      mirrorMargins: false,
      gutter: 0,
      headerDistance: 0,
      footerDistance: 0,
      lineNumbering: null,
      watermark: '机密 & 请勿外传',
      columns: 1,
    })

    const noNumber = await patchDocxRichParagraphs(
      styled.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { pageNumber: false },
    )
    expect(noNumber.bytes).toBeTruthy()
    const noNumberZip = await JSZip.loadAsync(noNumber.bytes!)
    const noNumberFooter = await noNumberZip.file('word/footerIhui1.xml')!.async('string')
    expect(noNumberFooter).not.toContain('<w:fldSimple')
    expect(noNumberFooter).toContain('内部资料')
    const afterNoNumber = await extractDocxEditorSeed(noNumber.bytes!)
    expect(afterNoNumber.pageLayout.pageNumber).toBe(false)
    expect(afterNoNumber.pageLayout.footer).toBe('内部资料')

    const noWatermark = await patchDocxRichParagraphs(
      noNumber.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { watermark: '' },
    )
    expect(noWatermark.bytes).toBeTruthy()
    const noWatermarkZip = await JSZip.loadAsync(noWatermark.bytes!)
    expect(noWatermarkZip.file('word/headerIhui1.xml')).toBeNull()
    const afterNoWatermark = await extractDocxEditorSeed(noWatermark.bytes!)
    expect(afterNoWatermark.pageLayout.watermark).toBe('')
    expect(afterNoWatermark.pageLayout.footer).toBe('内部资料')
  })

  it('支持写入、读取与移除页面四边边框', async () => {
    const bytes = await makeDocx(['正文内容'])
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.pageLayout.pageBorders).toBeNull()
    const paragraphs = parseEditorHtmlToParagraphs(seed.html)
    const styled = await patchDocxRichParagraphs(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      {
        pageBorders: {
          top: true,
          right: true,
          bottom: true,
          left: false,
          style: 'double',
          size: 12,
          color: '336699',
        },
      },
    )
    expect(styled.bytes).toBeTruthy()
    const xml = await readDocumentXml(styled.bytes!)
    expect(xml).toContain('<w:pgBorders w:offsetFrom="page">')
    expect(xml).toContain('<w:top w:val="double" w:sz="12" w:space="24" w:color="336699"/>')
    expect(xml).toContain('<w:right w:val="double" w:sz="12" w:space="24" w:color="336699"/>')
    expect(xml).toContain('<w:bottom w:val="double" w:sz="12" w:space="24" w:color="336699"/>')
    expect(xml).not.toContain('<w:left w:val="double"')

    const afterStyled = await extractDocxEditorSeed(styled.bytes!)
    expect(afterStyled.pageLayout.pageBorders).toEqual({
      top: true,
      right: true,
      bottom: true,
      left: false,
      style: 'double',
      size: 12,
      color: '336699',
    })

    const removed = await patchDocxRichParagraphs(
      styled.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { pageBorders: null },
    )
    expect(removed.bytes).toBeTruthy()
    const removedXml = await readDocumentXml(removed.bytes!)
    expect(removedXml).not.toContain('<w:pgBorders')
    const afterRemoved = await extractDocxEditorSeed(removed.bytes!)
    expect(afterRemoved.pageLayout.pageBorders).toBeNull()
  })

  it('支持页码格式与起始页码写回，局部修改保留另一项并拒绝非法值', async () => {
    const bytes = await makeDocx(['正文内容'])
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.pageLayout.pageNumberFormat).toBe('decimal')
    expect(seed.pageLayout.pageNumberStart).toBeNull()
    const paragraphs = parseEditorHtmlToParagraphs(seed.html)
    const baseArgs = [bytes, seed.paragraphs.join('\n'), paragraphs] as const

    const styled = await patchDocxRichParagraphs(...baseArgs, undefined, undefined, {
      pageNumber: true,
      pageNumberFormat: 'upperRoman',
      pageNumberStart: 3,
    })
    expect(styled.bytes).toBeTruthy()
    const xml = await readDocumentXml(styled.bytes!)
    expect(xml).toContain('<w:pgNumType w:fmt="upperRoman" w:start="3"/>')
    const footerZip = await JSZip.loadAsync(styled.bytes!)
    expect(await footerZip.file('word/footerIhui1.xml')!.async('string')).toContain('PAGE')
    const afterStyled = await extractDocxEditorSeed(styled.bytes!)
    expect(afterStyled.pageLayout.pageNumberFormat).toBe('upperRoman')
    expect(afterStyled.pageLayout.pageNumberStart).toBe(3)

    const changedStart = await patchDocxRichParagraphs(
      styled.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { pageNumberStart: 5 },
    )
    expect(changedStart.bytes).toBeTruthy()
    const changedXml = await readDocumentXml(changedStart.bytes!)
    expect(changedXml).toContain('<w:pgNumType w:fmt="upperRoman" w:start="5"/>')
    expect((await extractDocxEditorSeed(changedStart.bytes!)).pageLayout.pageNumberFormat).toBe(
      'upperRoman',
    )

    const restored = await patchDocxRichParagraphs(
      changedStart.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { pageNumberFormat: 'decimal', pageNumberStart: null },
    )
    expect(restored.bytes).toBeTruthy()
    const restoredXml = await readDocumentXml(restored.bytes!)
    expect(restoredXml).not.toContain('<w:pgNumType')
    const afterRestored = await extractDocxEditorSeed(restored.bytes!)
    expect(afterRestored.pageLayout.pageNumberFormat).toBe('decimal')
    expect(afterRestored.pageLayout.pageNumberStart).toBeNull()
    expect(afterRestored.pageLayout.pageNumber).toBe(true)

    const badFormat = await patchDocxRichParagraphs(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { pageNumberFormat: 'hindi' as unknown as 'decimal' },
    )
    expect(badFormat.bytes).toBeNull()
    const badStart = await patchDocxRichParagraphs(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { pageNumberStart: 0 },
    )
    expect(badStart.bytes).toBeNull()
  })

  it('支持首页独立页眉页脚，局部修改保留另一项并在关闭时清理部件', async () => {
    const bytes = await makeDocx(['正文内容'])
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.pageLayout.differentFirstPage).toBe(false)
    expect(seed.pageLayout.firstHeader).toBe('')
    expect(seed.pageLayout.firstFooter).toBe('')
    const paragraphs = parseEditorHtmlToParagraphs(seed.html)
    const baseArgs = [bytes, seed.paragraphs.join('\n'), paragraphs] as const

    const styled = await patchDocxRichParagraphs(...baseArgs, undefined, undefined, {
      header: '默认页眉',
      footer: '默认页脚',
      pageNumber: true,
      differentFirstPage: true,
      firstHeader: '封面页眉',
      firstFooter: '封面页脚',
    })
    expect(styled.bytes).toBeTruthy()
    const xml = await readDocumentXml(styled.bytes!)
    expect(xml).toContain('<w:titlePg/>')
    expect(xml).toContain('w:type="first"')
    const zip = await JSZip.loadAsync(styled.bytes!)
    const headerParts = Object.keys(zip.files).filter((name) =>
      /^word\/headerIhui\d+\.xml$/.test(name),
    )
    const footerParts = Object.keys(zip.files).filter((name) =>
      /^word\/footerIhui\d+\.xml$/.test(name),
    )
    expect(headerParts).toHaveLength(2)
    expect(footerParts).toHaveLength(2)
    const headerContents = await Promise.all(
      headerParts.map((name) => zip.file(name)!.async('string')),
    )
    const footerContents = await Promise.all(
      footerParts.map((name) => zip.file(name)!.async('string')),
    )
    expect(headerContents.some((content) => content.includes('默认页眉'))).toBe(true)
    expect(headerContents.some((content) => content.includes('封面页眉'))).toBe(true)
    expect(footerContents.some((content) => content.includes('默认页脚'))).toBe(true)
    const firstFooterContent = footerContents.find((content) => content.includes('封面页脚'))
    expect(firstFooterContent).toBeTruthy()
    expect(firstFooterContent).not.toContain('PAGE')

    const afterStyled = await extractDocxEditorSeed(styled.bytes!)
    expect(afterStyled.pageLayout).toMatchObject({
      differentFirstPage: true,
      firstHeader: '封面页眉',
      firstFooter: '封面页脚',
      header: '默认页眉',
      footer: '默认页脚',
      pageNumber: true,
    })

    const changedFirstFooter = await patchDocxRichParagraphs(
      styled.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { firstFooter: '更新后的封面页脚' },
    )
    expect(changedFirstFooter.bytes).toBeTruthy()
    const changedFooterZip = await JSZip.loadAsync(changedFirstFooter.bytes!)
    const footerPartsAfter = Object.keys(changedFooterZip.files).filter((name) =>
      /^word\/footerIhui\d+\.xml$/.test(name),
    )
    const footerContentsAfter = await Promise.all(
      footerPartsAfter.map((name) => changedFooterZip.file(name)!.async('string')),
    )
    expect(footerContentsAfter.some((content) => content.includes('更新后的封面页脚'))).toBe(true)
    expect(footerContentsAfter.some((content) => content.includes('默认页脚'))).toBe(true)
    const afterChanged = await extractDocxEditorSeed(changedFirstFooter.bytes!)
    expect(afterChanged.pageLayout.firstHeader).toBe('封面页眉')
    expect(afterChanged.pageLayout.firstFooter).toBe('更新后的封面页脚')
    expect(afterChanged.pageLayout.differentFirstPage).toBe(true)

    const disabled = await patchDocxRichParagraphs(
      changedFirstFooter.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { differentFirstPage: false },
    )
    expect(disabled.bytes).toBeTruthy()
    const disabledXml = await readDocumentXml(disabled.bytes!)
    expect(disabledXml).not.toContain('<w:titlePg')
    expect(disabledXml).not.toContain('w:type="first"')
    const disabledZip = await JSZip.loadAsync(disabled.bytes!)
    expect(
      Object.keys(disabledZip.files).filter((name) => /^word\/headerIhui\d+\.xml$/.test(name)),
    ).toHaveLength(1)
    expect(
      Object.keys(disabledZip.files).filter((name) => /^word\/footerIhui\d+\.xml$/.test(name)),
    ).toHaveLength(1)
    expect(await disabledZip.file('word/headerIhui1.xml')!.async('string')).toContain('默认页眉')
    const afterDisabled = await extractDocxEditorSeed(disabled.bytes!)
    expect(afterDisabled.pageLayout).toMatchObject({
      differentFirstPage: false,
      firstHeader: '',
      firstFooter: '',
      header: '默认页眉',
      footer: '默认页脚',
      pageNumber: true,
    })
  })

  it('支持奇偶页不同页眉页脚，写回设置与偶数页部件并同步关闭清理', async () => {
    const bytes = await makeDocx(['正文内容'])
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.pageLayout.differentOddEvenPages).toBe(false)
    expect(seed.pageLayout.evenHeader).toBe('')
    expect(seed.pageLayout.evenFooter).toBe('')
    const paragraphs = parseEditorHtmlToParagraphs(seed.html)
    const baseArgs = [bytes, seed.paragraphs.join('\n'), paragraphs] as const

    const styled = await patchDocxRichParagraphs(...baseArgs, undefined, undefined, {
      header: '默认页眉',
      footer: '默认页脚',
      pageNumber: true,
      differentOddEvenPages: true,
      evenHeader: '偶数页眉',
      evenFooter: '偶数页脚',
    })
    expect(styled.bytes).toBeTruthy()
    const xml = await readDocumentXml(styled.bytes!)
    expect((xml.match(/w:type="even"/g) ?? []).length).toBe(2)
    const zip = await JSZip.loadAsync(styled.bytes!)
    const settingsXml = await zip.file('word/settings.xml')?.async('string')
    expect(settingsXml).toContain('<w:evenAndOddHeaders/>')
    const relsXml = await zip.file('word/_rels/document.xml.rels')?.async('string')
    expect(relsXml).toContain('relationships/settings')
    expect(relsXml).toContain('settings.xml')
    const typesXml = await zip.file('[Content_Types].xml')?.async('string')
    expect(typesXml).toContain('/word/settings.xml')
    const headerParts = Object.keys(zip.files).filter((name) =>
      /^word\/headerIhui\d+\.xml$/.test(name),
    )
    const footerParts = Object.keys(zip.files).filter((name) =>
      /^word\/footerIhui\d+\.xml$/.test(name),
    )
    expect(headerParts).toHaveLength(2)
    expect(footerParts).toHaveLength(2)
    const headerContents = await Promise.all(
      headerParts.map((name) => zip.file(name)!.async('string')),
    )
    const footerContents = await Promise.all(
      footerParts.map((name) => zip.file(name)!.async('string')),
    )
    expect(headerContents.some((content) => content.includes('默认页眉'))).toBe(true)
    expect(headerContents.some((content) => content.includes('偶数页眉'))).toBe(true)
    const evenFooterContent = footerContents.find((content) => content.includes('偶数页脚'))
    expect(evenFooterContent).toBeTruthy()
    expect(evenFooterContent).toContain('PAGE')
    const defaultFooterContent = footerContents.find((content) => content.includes('默认页脚'))
    expect(defaultFooterContent).toContain('PAGE')

    const afterStyled = await extractDocxEditorSeed(styled.bytes!)
    expect(afterStyled.pageLayout).toMatchObject({
      differentOddEvenPages: true,
      evenHeader: '偶数页眉',
      evenFooter: '偶数页脚',
      header: '默认页眉',
      footer: '默认页脚',
      pageNumber: true,
    })

    const changedHeader = await patchDocxRichParagraphs(
      styled.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { evenHeader: '更新后的偶数页眉' },
    )
    expect(changedHeader.bytes).toBeTruthy()
    const changedHeaderAfter = await extractDocxEditorSeed(changedHeader.bytes!)
    expect(changedHeaderAfter.pageLayout.evenHeader).toBe('更新后的偶数页眉')
    expect(changedHeaderAfter.pageLayout.evenFooter).toBe('偶数页脚')
    expect(changedHeaderAfter.pageLayout.differentOddEvenPages).toBe(true)

    const noNumber = await patchDocxRichParagraphs(
      changedHeader.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { pageNumber: false },
    )
    expect(noNumber.bytes).toBeTruthy()
    const noNumberZip = await JSZip.loadAsync(noNumber.bytes!)
    const noNumberFooterParts = Object.keys(noNumberZip.files).filter((name) =>
      /^word\/footerIhui\d+\.xml$/.test(name),
    )
    const noNumberFooters = await Promise.all(
      noNumberFooterParts.map((name) => noNumberZip.file(name)!.async('string')),
    )
    expect(noNumberFooters.every((content) => !content.includes('PAGE'))).toBe(true)
    expect(noNumberFooters.some((content) => content.includes('偶数页脚'))).toBe(true)
    expect(noNumberFooters.some((content) => content.includes('默认页脚'))).toBe(true)

    const disabled = await patchDocxRichParagraphs(
      noNumber.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { differentOddEvenPages: false },
    )
    expect(disabled.bytes).toBeTruthy()
    const disabledXml = await readDocumentXml(disabled.bytes!)
    expect(disabledXml).not.toContain('w:type="even"')
    const disabledZip = await JSZip.loadAsync(disabled.bytes!)
    const disabledSettings = await disabledZip.file('word/settings.xml')?.async('string')
    expect(disabledSettings).not.toContain('evenAndOddHeaders')
    expect(
      Object.keys(disabledZip.files).filter((name) => /^word\/headerIhui\d+\.xml$/.test(name)),
    ).toHaveLength(1)
    expect(
      Object.keys(disabledZip.files).filter((name) => /^word\/footerIhui\d+\.xml$/.test(name)),
    ).toHaveLength(1)
    expect(await disabledZip.file('word/headerIhui1.xml')!.async('string')).toContain('默认页眉')
    const afterDisabled = await extractDocxEditorSeed(disabled.bytes!)
    expect(afterDisabled.pageLayout).toMatchObject({
      differentOddEvenPages: false,
      evenHeader: '',
      evenFooter: '',
      header: '默认页眉',
      footer: '默认页脚',
      pageNumber: false,
    })
  })

  it('支持页面垂直对齐与对称页边距，局部修改保留另一项设置', async () => {
    const bytes = await makeDocx(['正文内容'])
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.pageLayout.verticalAlignment).toBe('top')
    expect(seed.pageLayout.mirrorMargins).toBe(false)
    const paragraphs = parseEditorHtmlToParagraphs(seed.html)
    const baseArgs = [bytes, seed.paragraphs.join('\n'), paragraphs] as const

    const styled = await patchDocxRichParagraphs(...baseArgs, undefined, undefined, {
      verticalAlignment: 'center',
      mirrorMargins: true,
    })
    expect(styled.bytes).toBeTruthy()
    expect(await readDocumentXml(styled.bytes!)).toContain('<w:vAlign w:val="center"/>')
    const styledZip = await JSZip.loadAsync(styled.bytes!)
    expect(await styledZip.file('word/settings.xml')?.async('string')).toContain(
      '<w:mirrorMargins/>',
    )
    const afterStyled = await extractDocxEditorSeed(styled.bytes!)
    expect(afterStyled.pageLayout).toMatchObject({
      verticalAlignment: 'center',
      mirrorMargins: true,
    })

    const bottom = await patchDocxRichParagraphs(
      styled.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { verticalAlignment: 'bottom' },
    )
    expect(bottom.bytes).toBeTruthy()
    expect(await readDocumentXml(bottom.bytes!)).toContain('<w:vAlign w:val="bottom"/>')
    const afterBottom = await extractDocxEditorSeed(bottom.bytes!)
    expect(afterBottom.pageLayout.verticalAlignment).toBe('bottom')
    expect(afterBottom.pageLayout.mirrorMargins).toBe(true)

    const withOddEven = await patchDocxRichParagraphs(
      bottom.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { differentOddEvenPages: true, evenHeader: '偶页眉', evenFooter: '偶页脚' },
    )
    expect(withOddEven.bytes).toBeTruthy()
    const withOddEvenZip = await JSZip.loadAsync(withOddEven.bytes!)
    const combinedSettings = await withOddEvenZip.file('word/settings.xml')?.async('string')
    expect(combinedSettings).toContain('<w:mirrorMargins/>')
    expect(combinedSettings).toContain('<w:evenAndOddHeaders/>')

    const reset = await patchDocxRichParagraphs(
      withOddEven.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { verticalAlignment: 'top', mirrorMargins: false },
    )
    expect(reset.bytes).toBeTruthy()
    const resetXml = await readDocumentXml(reset.bytes!)
    expect(resetXml).not.toContain('<w:vAlign')
    const resetZip = await JSZip.loadAsync(reset.bytes!)
    const resetSettings = await resetZip.file('word/settings.xml')?.async('string')
    expect(resetSettings).not.toContain('mirrorMargins')
    expect(resetSettings).toContain('<w:evenAndOddHeaders/>')
    const afterReset = await extractDocxEditorSeed(reset.bytes!)
    expect(afterReset.pageLayout.verticalAlignment).toBe('top')
    expect(afterReset.pageLayout.mirrorMargins).toBe(false)

    const invalid = await patchDocxRichParagraphs(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { verticalAlignment: 'middle' as 'center' },
    )
    expect(invalid.bytes).toBeNull()
  })

  it('支持装订线宽度与页眉页脚距边界，局部修改保留其余边距', async () => {
    const bytes = await makeDocx(['正文内容'])
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.pageLayout.gutter).toBe(0)
    expect(seed.pageLayout.headerDistance).toBe(0)
    expect(seed.pageLayout.footerDistance).toBe(0)
    const paragraphs = parseEditorHtmlToParagraphs(seed.html)
    const baseArgs = [bytes, seed.paragraphs.join('\n'), paragraphs] as const

    const styled = await patchDocxRichParagraphs(...baseArgs, undefined, undefined, {
      gutter: 720,
      headerDistance: 567,
      footerDistance: 680,
      margins: { top: 1440, right: 1800, bottom: 1440, left: 1800 },
    })
    expect(styled.bytes).toBeTruthy()
    const xml = await readDocumentXml(styled.bytes!)
    expect(xml).toContain('w:header="567"')
    expect(xml).toContain('w:footer="680"')
    expect(xml).toContain('w:gutter="720"')
    const afterStyled = await extractDocxEditorSeed(styled.bytes!)
    expect(afterStyled.pageLayout).toMatchObject({
      gutter: 720,
      headerDistance: 567,
      footerDistance: 680,
    })

    const changed = await patchDocxRichParagraphs(
      styled.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { gutter: 360 },
    )
    expect(changed.bytes).toBeTruthy()
    const changedXml = await readDocumentXml(changed.bytes!)
    expect(changedXml).toContain('w:gutter="360"')
    expect(changedXml).toContain('w:header="567"')
    expect(changedXml).toContain('w:footer="680"')
    expect(changedXml).toContain('w:top="1440"')
    const afterChanged = await extractDocxEditorSeed(changed.bytes!)
    expect(afterChanged.pageLayout).toMatchObject({
      gutter: 360,
      headerDistance: 567,
      footerDistance: 680,
    })

    const invalid = await patchDocxRichParagraphs(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { gutter: -1 },
    )
    expect(invalid.bytes).toBeNull()
  })

  it('支持启用行号并设置编号方式、间隔与起始行号，关闭后清理', async () => {
    const bytes = await makeDocx(['正文内容'])
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.pageLayout.lineNumbering).toBeNull()
    const paragraphs = parseEditorHtmlToParagraphs(seed.html)
    const baseArgs = [bytes, seed.paragraphs.join('\n'), paragraphs] as const

    const styled = await patchDocxRichParagraphs(...baseArgs, undefined, undefined, {
      lineNumbering: { restart: 'newPage', countBy: 5, start: 10 },
    })
    expect(styled.bytes).toBeTruthy()
    expect(await readDocumentXml(styled.bytes!)).toContain(
      '<w:lnNumType w:restart="newPage" w:countBy="5" w:start="10"/>',
    )
    const afterStyled = await extractDocxEditorSeed(styled.bytes!)
    expect(afterStyled.pageLayout.lineNumbering).toEqual({
      restart: 'newPage',
      countBy: 5,
      start: 10,
    })

    const changed = await patchDocxRichParagraphs(
      styled.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { lineNumbering: { restart: 'continuous', countBy: 1, start: 3 } },
    )
    expect(changed.bytes).toBeTruthy()
    const changedXml = await readDocumentXml(changed.bytes!)
    expect(changedXml).toContain('<w:lnNumType w:restart="continuous" w:countBy="1" w:start="3"/>')
    expect((await extractDocxEditorSeed(changed.bytes!)).pageLayout.lineNumbering).toEqual({
      restart: 'continuous',
      countBy: 1,
      start: 3,
    })

    const disabled = await patchDocxRichParagraphs(
      changed.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { lineNumbering: null },
    )
    expect(disabled.bytes).toBeTruthy()
    expect(await readDocumentXml(disabled.bytes!)).not.toContain('lnNumType')
    expect((await extractDocxEditorSeed(disabled.bytes!)).pageLayout.lineNumbering).toBeNull()

    const invalid = await patchDocxRichParagraphs(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { lineNumbering: { restart: 'newPage', countBy: 0, start: 1 } },
    )
    expect(invalid.bytes).toBeNull()
    const invalidMode = await patchDocxRichParagraphs(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { lineNumbering: { restart: 'never' as 'continuous', countBy: 1, start: 1 } },
    )
    expect(invalidMode.bytes).toBeNull()
  })

  it('支持插入下一页分节符，并按节独立设置纸张与方向', async () => {
    const bytes = await makeDocx(['第一段', '第二段'])
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.sectionCount).toBe(1)
    const paragraphs = parseEditorHtmlToParagraphs(seed.html)
    const baseArgs = [bytes, seed.paragraphs.join('\n'), paragraphs] as const

    const split = await patchDocxRichParagraphs(...baseArgs, undefined, undefined, {
      sectionBreakAfterParagraph: 1,
      orientation: 'landscape',
    })
    expect(split.bytes).toBeTruthy()
    const xml = await readDocumentXml(split.bytes!)
    expect((xml.match(/<w:sectPr\b/g) ?? []).length).toBe(2)
    const sectionSects = xml.match(/<w:sectPr\b[^>]*>[\s\S]*?<\/w:sectPr>/g) ?? []
    expect(sectionSects).toHaveLength(2)
    expect(sectionSects[0]).toContain('w:w="11906" w:h="16838"')
    expect(sectionSects[1]).toContain('w:orient="landscape"')
    const afterSplit = await extractDocxEditorSeed(split.bytes!)
    expect(afterSplit.sectionCount).toBe(2)
    expect(afterSplit.pageLayout.orientation).toBe('landscape')
    expect(afterSplit.paragraphs).toEqual(['第一段', '第二段'])

    const firstSectionA3 = await patchDocxRichParagraphs(
      split.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { sectionIndex: 0, paper: 'A3', orientation: 'portrait' },
    )
    expect(firstSectionA3.bytes).toBeTruthy()
    const changedXml = await readDocumentXml(firstSectionA3.bytes!)
    const changedSects = changedXml.match(/<w:sectPr\b[^>]*>[\s\S]*?<\/w:sectPr>/g) ?? []
    expect(changedSects[0]).toContain('w:w="16838" w:h="23811"')
    expect(changedSects[0]).toContain('w:orient="portrait"')
    expect(changedSects[1]).toContain('w:orient="landscape"')
    expect((await extractDocxEditorSeed(firstSectionA3.bytes!)).pageLayout.orientation).toBe(
      'landscape',
    )

    const invalidParagraph = await patchDocxRichParagraphs(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { sectionBreakAfterParagraph: 99 },
    )
    expect(invalidParagraph.bytes).toBeNull()
    const invalidSection = await patchDocxRichParagraphs(
      split.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { sectionIndex: 5, paper: 'A4' },
    )
    expect(invalidSection.bytes).toBeNull()
  })

  it('再次修改页眉复用已有部件，清空后移除引用与部件', async () => {
    const bytes = await makeDocx(['正文内容'])
    const seed = await extractDocxEditorSeed(bytes)
    const paragraphs = parseEditorHtmlToParagraphs(seed.html)
    const baseArgs = [bytes, seed.paragraphs.join('\n'), paragraphs] as const

    const added = await patchDocxRichParagraphs(...baseArgs, undefined, undefined, {
      header: '第一版页眉',
    })
    expect(added.bytes).toBeTruthy()
    const updated = await patchDocxRichParagraphs(
      added.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { header: '第二版页眉' },
    )
    expect(updated.bytes).toBeTruthy()
    const xml = await readDocumentXml(updated.bytes!)
    expect(xml.match(/<w:headerReference\b/g)?.length).toBe(1)
    const zip = await JSZip.loadAsync(updated.bytes!)
    expect(await zip.file('word/headerIhui1.xml')!.async('string')).toContain('第二版页眉')
    expect(zip.file('word/headerIhui2.xml')).toBeNull()

    const cleared = await patchDocxRichParagraphs(
      updated.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { header: '' },
    )
    expect(cleared.bytes).toBeTruthy()
    const clearedXml = await readDocumentXml(cleared.bytes!)
    expect(clearedXml).not.toContain('<w:headerReference')
    const clearedZip = await JSZip.loadAsync(cleared.bytes!)
    expect(clearedZip.file('word/headerIhui1.xml')).toBeNull()
    const clearedSeed = await extractDocxEditorSeed(cleared.bytes!)
    expect(clearedSeed.pageLayout.header).toBe('')
  })

  it('只改正文时不重写原有页面设置', async () => {
    const bytes = await makeDocx(['原文'])
    const seed = await extractDocxEditorSeed(bytes)
    const paragraphs = parseEditorHtmlToParagraphs('<p>改后正文</p>')
    const patched = await patchDocxRichParagraphs(bytes, seed.paragraphs.join('\n'), paragraphs)
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedPageLayout).toBe(false)
    const xml = await readDocumentXml(patched.bytes!)
    expect(xml).toContain('<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr>')
    expect(xml).toContain('改后正文')
  })

  it('支持页面分栏读写并在改回单栏时保留其他版式', async () => {
    const bytes = await makeDocx(['正文内容'])
    const seed = await extractDocxEditorSeed(bytes)
    const paragraphs = parseEditorHtmlToParagraphs(seed.html)

    const twoCols = await patchDocxRichParagraphs(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { columns: 2, header: '栏头' },
    )
    expect(twoCols.bytes).toBeTruthy()
    const twoXml = await readDocumentXml(twoCols.bytes!)
    expect(twoXml).toContain('<w:cols w:num="2" w:space="425"/>')
    const afterTwo = await extractDocxEditorSeed(twoCols.bytes!)
    expect(afterTwo.pageLayout.columns).toBe(2)
    expect(afterTwo.pageLayout.header).toBe('栏头')

    const oneCol = await patchDocxRichParagraphs(
      twoCols.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { columns: 1 },
    )
    expect(oneCol.bytes).toBeTruthy()
    const oneXml = await readDocumentXml(oneCol.bytes!)
    expect(oneXml).toContain('<w:cols w:space="425"/>')
    expect(oneXml).not.toContain('w:num="2"')
    const afterOne = await extractDocxEditorSeed(oneCol.bytes!)
    expect(afterOne.pageLayout.columns).toBe(1)
    expect(afterOne.pageLayout.header).toBe('栏头')
  })

  it('支持自定义四边页边距与页面背景色读写', async () => {
    const bytes = await makeDocx(['正文内容'])
    const seed = await extractDocxEditorSeed(bytes)
    const paragraphs = parseEditorHtmlToParagraphs(seed.html)

    const margins = { top: 1000, right: 1200, bottom: 1400, left: 1600 }
    const styled = await patchDocxRichParagraphs(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { margins, backgroundColor: 'fff2cc' },
    )
    expect(styled.bytes).toBeTruthy()
    const xml = await readDocumentXml(styled.bytes!)
    expect(xml).toContain('<w:pgMar w:top="1000" w:right="1200" w:bottom="1400" w:left="1600"')
    const docOpen = /<w:document\b[^>]*>/.exec(xml)!
    const backgroundIndex = xml.indexOf('<w:background w:color="FFF2CC"/>')
    expect(backgroundIndex).toBeGreaterThan(docOpen.index)
    expect(backgroundIndex).toBeLessThan(xml.indexOf('<w:body>'))

    const after = await extractDocxEditorSeed(styled.bytes!)
    expect(after.pageLayout.margin).toBe('custom')
    expect(after.pageLayout.margins).toEqual(margins)
    expect(after.pageLayout.backgroundColor).toBe('FFF2CC')

    const cleared = await patchDocxRichParagraphs(
      styled.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { backgroundColor: null },
    )
    expect(cleared.bytes).toBeTruthy()
    const clearedXml = await readDocumentXml(cleared.bytes!)
    expect(clearedXml).not.toContain('<w:background')
    expect(clearedXml).toContain(
      '<w:pgMar w:top="1000" w:right="1200" w:bottom="1400" w:left="1600"',
    )
    const afterCleared = await extractDocxEditorSeed(cleared.bytes!)
    expect(afterCleared.pageLayout.backgroundColor).toBeNull()
    expect(afterCleared.pageLayout.margins).toEqual(margins)

    const invalidMargins = await patchDocxRichParagraphs(
      cleared.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { margins: { top: -1, right: 1200, bottom: 1400, left: 1600 } },
    )
    expect(invalidMargins.bytes).toBeNull()
    expect(invalidMargins.reason).toBe('xml-failed')

    const invalidBackground = await patchDocxRichParagraphs(
      cleared.bytes!,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { backgroundColor: 'red' },
    )
    expect(invalidBackground.bytes).toBeNull()
    expect(invalidBackground.reason).toBe('xml-failed')
  })
})

describe('docx 表格合并单元格', () => {
  it('支持横向与纵向合并单元格的写回和再次读取', async () => {
    const bytes = await makeTableDocx()
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.tables[0]?.merges).toEqual([])

    const horizontal = await patchDocxTables(bytes, {
      tables: [
        {
          tableIndex: 0,
          rows: [
            ['合并标题', '', '备注'],
            ['A', 'B', 'C'],
            ['D', 'E', 'F'],
          ],
          colOrigins: [0, 1, 2],
          merges: [{ row: 0, col: 0, rowSpan: 1, colSpan: 2 }],
        },
      ],
    })
    expect(horizontal.bytes).toBeTruthy()
    const horizontalXml = await readDocumentXml(horizontal.bytes!)
    expect(horizontalXml).toContain('<w:gridSpan w:val="2"/>')
    const afterHorizontal = await extractDocxEditorSeed(horizontal.bytes!)
    expect(afterHorizontal.tables[0]?.merges).toEqual([{ row: 0, col: 0, rowSpan: 1, colSpan: 2 }])
    expect(afterHorizontal.tables[0]?.rows[0]).toEqual(['合并标题', '', '备注'])
    expect(afterHorizontal.tables[0]?.rows[1]).toEqual(['A', 'B', 'C'])

    const vertical = await patchDocxTables(horizontal.bytes!, {
      tables: [
        {
          tableIndex: 0,
          rows: [
            ['合并标题', '', '备注'],
            ['', 'B', 'C'],
            ['D', 'E', 'F'],
          ],
          colOrigins: [0, 1, 2],
          merges: [{ row: 0, col: 0, rowSpan: 2, colSpan: 2 }],
        },
      ],
    })
    expect(vertical.bytes).toBeTruthy()
    const verticalXml = await readDocumentXml(vertical.bytes!)
    expect(verticalXml).toContain('<w:vMerge w:val="restart"/>')
    expect(verticalXml).toContain('<w:vMerge/>')
    const afterVertical = await extractDocxEditorSeed(vertical.bytes!)
    expect(afterVertical.tables[0]?.merges).toEqual([{ row: 0, col: 0, rowSpan: 2, colSpan: 2 }])
    expect(afterVertical.tables[0]?.rows[1]?.[0]).toBe('')
    expect(afterVertical.tables[0]?.rows[1]?.[1]).toBe('')
    expect(afterVertical.tables[0]?.rows[1]?.[2]).toBe('C')
  })

  it('拒绝越界或重叠的合并区域', async () => {
    const bytes = await makeTableDocx()
    const rows = [
      ['A', 'B', 'C'],
      ['D', 'E', 'F'],
      ['G', 'H', 'I'],
    ]
    const outOfBounds = await patchDocxTables(bytes, {
      tables: [
        {
          tableIndex: 0,
          rows,
          colOrigins: [0, 1, 2],
          merges: [{ row: 2, col: 2, rowSpan: 2, colSpan: 1 }],
        },
      ],
    })
    expect(outOfBounds.bytes).toBeNull()
    expect(outOfBounds.reason).toBe('table-invalid')

    const overlapping = await patchDocxTables(bytes, {
      tables: [
        {
          tableIndex: 0,
          rows,
          colOrigins: [0, 1, 2],
          merges: [
            { row: 0, col: 0, rowSpan: 2, colSpan: 1 },
            { row: 1, col: 0, rowSpan: 1, colSpan: 2 },
          ],
        },
      ],
    })
    expect(overlapping.bytes).toBeNull()
    expect(overlapping.reason).toBe('table-invalid')
  })
})

describe('RN 办公编辑底座：docx 段落读取→改写→写回', () => {
  it('extractDocxEditorSeed 段落改写后经 patchDocxParagraphTexts 写回并保持其余段落', async () => {
    const bytes = await makeDocx(['第一段', '第二段'])
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.paragraphs).toEqual(['第一段', '第二段'])
    const merged = seed.paragraphs
      .map((text, index) => (index === 1 ? '第二段（改）' : text))
      .join('\n')
    const patched = await patchDocxParagraphTexts(bytes, seed.paragraphs.join('\n'), merged)
    expect(patched.bytes).toBeTruthy()
    const round = await extractDocxEditorSeed(patched.bytes!)
    expect(round.paragraphs).toEqual(['第一段', '第二段（改）'])
  })

  it('bodyParagraphIndexes 只指向表格外正文段落，表格单元格段落不混进正文输入框', async () => {
    const bytes = await makeTableDocx()
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.bodyParagraphIndexes.map((index) => seed.paragraphs[index])).toEqual([
      '办公用品采购表',
      '以上为本次采购明细。',
    ])
    // 表格单元格文本仍在 paragraphs 里（全量对齐写回要用），但不在正文下标集合内。
    expect(seed.paragraphs.length).toBeGreaterThan(seed.bodyParagraphIndexes.length)
    expect(seed.bodyParagraphIndexes.length + 9).toBe(seed.paragraphs.length)
  })

  it('RN 保存链路：按正文段落下标改写 + 表格单元格写回叠加后两处都生效', async () => {
    const bytes = await makeTableDocx()
    const seed = await extractDocxEditorSeed(bytes)
    const paragraphs = [...seed.paragraphs]
    paragraphs[seed.bodyParagraphIndexes[0]!] = '办公用品采购清单'
    const afterText = await patchDocxParagraphTexts(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs.join('\n'),
    )
    expect(afterText.bytes).toBeTruthy()
    const table = seed.tables[0]!
    const rows = table.rows.map((row) => [...row])
    rows[1]![1] = '5'
    rows[2]![2] = '650'
    const afterTable = await patchDocxTables(afterText.bytes!, {
      tables: [{ tableIndex: table.sourceIndex, rows }],
    })
    expect(afterTable.bytes).toBeTruthy()
    const round = await extractDocxEditorSeed(afterTable.bytes!)
    expect(round.bodyParagraphIndexes.map((index) => round.paragraphs[index])).toEqual([
      '办公用品采购清单',
      '以上为本次采购明细。',
    ])
    expect(round.tables[0]!.rows).toEqual([
      ['项目', '数量', '金额'],
      ['办公桌', '5', '800'],
      ['办公椅', '4', '650'],
    ])
  })

  it('在最后一段正文后插入新段落后写回，重新提取正文新增该段且保留原段', async () => {
    const bytes = await makeDocx(['第一段', '第二段'])
    const seed = await extractDocxEditorSeed(bytes)
    const paragraphs = [...seed.paragraphs]
    const insertAt = seed.bodyParagraphIndexes[seed.bodyParagraphIndexes.length - 1]! + 1
    paragraphs.splice(insertAt, 0, '新增段落')
    const patched = await patchDocxParagraphTexts(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs.join('\n'),
    )
    expect(patched.bytes).toBeTruthy()
    expect(patched.insertedParagraphs).toBe(1)
    const round = await extractDocxEditorSeed(patched.bytes!)
    expect(round.paragraphs).toEqual(['第一段', '第二段', '新增段落'])
    expect(round.bodyParagraphIndexes.map((index) => round.paragraphs[index])).toEqual([
      '第一段',
      '第二段',
      '新增段落',
    ])
  })

  it('删除正文段落后写回，重新提取不再包含该段且表格保留', async () => {
    const bytes = await makeTableDocx()
    const seed = await extractDocxEditorSeed(bytes)
    const removeIndex = seed.bodyParagraphIndexes[0]!
    const paragraphs = seed.paragraphs.filter((_, index) => index !== removeIndex)
    const patched = await patchDocxParagraphTexts(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs.join('\n'),
    )
    expect(patched.bytes).toBeTruthy()
    expect(patched.deletedParagraphs).toBe(1)
    const round = await extractDocxEditorSeed(patched.bytes!)
    expect(round.bodyParagraphIndexes.map((index) => round.paragraphs[index])).toEqual([
      '以上为本次采购明细。',
    ])
    expect(round.tables[0]!.rows).toEqual([
      ['项目', '数量', '金额'],
      ['办公桌', '2', '800'],
      ['办公椅', '4', '600'],
    ])
  })

  it('RN 办公编辑底座：段落对齐读取与写回（居中/右/两端/清除）', async () => {
    const bytes = await makeDocx(['第一段', '第二段', '第三段'])
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.paragraphAligns).toEqual(['left', 'left', 'left'])
    const center = await patchDocxParagraphAlignments(bytes, [
      { paragraphIndex: 1, align: 'center' },
    ])
    expect(center.bytes).toBeTruthy()
    expect(center.changedParagraphs).toBe(1)
    const rightAndBoth = await patchDocxParagraphAlignments(center.bytes!, [
      { paragraphIndex: 0, align: 'right' },
      { paragraphIndex: 2, align: 'justify' },
    ])
    expect(rightAndBoth.bytes).toBeTruthy()
    const seed2 = await extractDocxEditorSeed(rightAndBoth.bytes!)
    expect(seed2.paragraphAligns).toEqual(['right', 'center', 'justify'])
    expect(seed2.paragraphs).toEqual(['第一段', '第二段', '第三段'])
    const cleared = await patchDocxParagraphAlignments(rightAndBoth.bytes!, [
      { paragraphIndex: 1, align: null },
    ])
    expect(cleared.bytes).toBeTruthy()
    const seed3 = await extractDocxEditorSeed(cleared.bytes!)
    expect(seed3.paragraphAligns).toEqual(['right', 'left', 'justify'])
    const bad = await patchDocxParagraphAlignments(bytes, [{ paragraphIndex: 9, align: 'center' }])
    expect(bad.bytes).toBeNull()
    expect(bad.reason).toBe('layout-mismatch')
  })

  it('RN 办公编辑底座：改对齐不覆盖已改文字，段落增删后对齐按新段落序生效', async () => {
    const bytes = await makeDocx(['第一段', '第二段'])
    const first = await patchDocxParagraphTexts(bytes, '第一段\n第二段', '第一段改\n第二段')
    expect(first.bytes).toBeTruthy()
    const aligned = await patchDocxParagraphAlignments(first.bytes!, [
      { paragraphIndex: 0, align: 'center' },
    ])
    const round = await extractDocxEditorSeed(aligned.bytes!)
    expect(round.paragraphs).toEqual(['第一段改', '第二段'])
    expect(round.paragraphAligns).toEqual(['center', 'left'])
  })

  it('RN 办公编辑底座：整段加粗/斜体/下划线写回与读回', async () => {
    const bytes = await makeDocx(['第一段', '第二段'])
    const seed0 = await extractDocxEditorSeed(bytes)
    expect(seed0.paragraphMarks).toEqual([
      { bold: true, italic: false, underline: false },
      { bold: true, italic: false, underline: false },
    ])
    const patched = await patchDocxParagraphMarks(bytes, [
      { paragraphIndex: 0, bold: true, italic: true, underline: true },
      { paragraphIndex: 1, italic: true },
    ])
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedParagraphs).toBe(2)
    const seed = await extractDocxEditorSeed(patched.bytes!)
    expect(seed.paragraphs).toEqual(['第一段', '第二段'])
    expect(seed.paragraphMarks).toEqual([
      { bold: true, italic: true, underline: true },
      { bold: true, italic: true, underline: false },
    ])
    const cleared = await patchDocxParagraphMarks(patched.bytes!, [
      { paragraphIndex: 0, bold: false, underline: false },
    ])
    const seed2 = await extractDocxEditorSeed(cleared.bytes!)
    expect(seed2.paragraphMarks).toEqual([
      { bold: false, italic: true, underline: false },
      { bold: true, italic: true, underline: false },
    ])
    const bad = await patchDocxParagraphMarks(bytes, [{ paragraphIndex: 9, bold: true }])
    expect(bad.bytes).toBeNull()
    expect(bad.reason).toBe('layout-mismatch')
  })

  it('RN 办公编辑底座：整段字号与文字颜色写回与读回', async () => {
    const bytes = await makeDocx(['第一段', '第二段'])
    const seed0 = await extractDocxEditorSeed(bytes)
    expect(seed0.paragraphTextStyles).toEqual([{}, {}])
    const patched = await patchDocxParagraphTextStyles(bytes, [
      { paragraphIndex: 0, fontSize: 18, color: 'FF0000' },
      { paragraphIndex: 1, fontSize: 14 },
    ])
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedParagraphs).toBe(2)
    const seed = await extractDocxEditorSeed(patched.bytes!)
    expect(seed.paragraphTextStyles).toEqual([{ fontSize: 18, color: 'FF0000' }, { fontSize: 14 }])
    expect(seed.paragraphMarks[0]).toEqual({ bold: true, italic: false, underline: false })
    const clearedColor = await patchDocxParagraphTextStyles(patched.bytes!, [
      { paragraphIndex: 0, color: null },
    ])
    const seed2 = await extractDocxEditorSeed(clearedColor.bytes!)
    expect(seed2.paragraphTextStyles).toEqual([{ fontSize: 18 }, { fontSize: 14 }])
    const clearedSize = await patchDocxParagraphTextStyles(clearedColor.bytes!, [
      { paragraphIndex: 0, fontSize: null },
    ])
    const seed3 = await extractDocxEditorSeed(clearedSize.bytes!)
    expect(seed3.paragraphTextStyles).toEqual([{}, { fontSize: 14 }])
    const badIndex = await patchDocxParagraphTextStyles(bytes, [
      { paragraphIndex: 9, fontSize: 12 },
    ])
    expect(badIndex.bytes).toBeNull()
    expect(badIndex.reason).toBe('layout-mismatch')
    const badColor = await patchDocxParagraphTextStyles(bytes, [
      { paragraphIndex: 0, color: 'zzz' },
    ])
    expect(badColor.bytes).toBeNull()
    expect(badColor.reason).toBe('layout-mismatch')
  })

  it('RN 办公编辑底座：整段字体名称写回与读回', async () => {
    const bytes = await makeDocx(['第一段', '第二段'])
    const patched = await patchDocxParagraphTextStyles(bytes, [
      { paragraphIndex: 0, fontFamily: '微软雅黑' },
      { paragraphIndex: 1, fontFamily: 'Arial' },
    ])
    expect(patched.bytes).toBeTruthy()
    const seed = await extractDocxEditorSeed(patched.bytes!)
    expect(seed.paragraphTextStyles).toEqual([{ fontFamily: '微软雅黑' }, { fontFamily: 'Arial' }])
    expect(seed.paragraphMarks[0]).toEqual({ bold: true, italic: false, underline: false })
    const cleared = await patchDocxParagraphTextStyles(patched.bytes!, [
      { paragraphIndex: 0, fontFamily: null },
    ])
    const seed2 = await extractDocxEditorSeed(cleared.bytes!)
    expect(seed2.paragraphTextStyles).toEqual([{}, { fontFamily: 'Arial' }])
    const bad = await patchDocxParagraphTextStyles(bytes, [
      { paragraphIndex: 0, fontFamily: '   ' },
    ])
    expect(bad.bytes).toBeNull()
    expect(bad.reason).toBe('layout-mismatch')
  })

  it('RN 办公编辑底座：自定义十六进制字色写回与读回', async () => {
    const bytes = await makeDocx(['第一段'])
    const patched = await patchDocxParagraphTextStyles(bytes, [
      { paragraphIndex: 0, color: '#0080ff' },
    ])
    expect(patched.bytes).toBeTruthy()
    const seed = await extractDocxEditorSeed(patched.bytes!)
    expect(seed.paragraphTextStyles[0]).toEqual({ color: '0080FF' })
  })

  it('RN 办公编辑底座：DOCX 表格单元格格式写回并保留文字与其他单元格', async () => {
    const bytes = await makeTableDocx()
    const seed = await extractDocxEditorSeed(bytes)
    const table = seed.tables[0]!
    const rows = table.rows.map((row) => [...row])
    rows[1]![1] = '3'
    const cellStyles: (DocxTableCellStyle | null | undefined)[][] = rows.map((row) =>
      row.map(() => undefined),
    )
    cellStyles[1]![1] = { bold: true, align: 'center', fontSize: 16, shade: 'FFF2CC' }
    const patched = await patchDocxTables(bytes, {
      tables: [{ tableIndex: table.sourceIndex, rows, cellStyles }],
    })
    expect(patched.bytes).toBeTruthy()
    const round = await extractDocxEditorSeed(patched.bytes!)
    expect(round.tables[0]!.rows[1]![1]).toBe('3')
    expect(round.tables[0]!.cellStyles[1]![1]).toEqual({
      bold: true,
      align: 'center',
      fontSize: 16,
      shade: 'FFF2CC',
    })
    expect(round.tables[0]!.rows[0]).toEqual(['项目', '数量', '金额'])
  })

  it('RN 办公编辑底座：DOCX 表格删除中间行并末尾新增行列后写回读回', async () => {
    const bytes = await makeTableDocx()
    const seed = await extractDocxEditorSeed(bytes)
    const table = seed.tables[0]!
    const rows = table.rows.map((row) => [...row])
    const rowOrigins: (number | null)[] = rows.map((_, index) => index)
    rows.splice(1, 1)
    rowOrigins.splice(1, 1)
    rows.push(['新行1', '新行2', '新行3'])
    rowOrigins.push(null)
    const colOrigins: (number | null)[] = table.colWidths.map((_, index) => index)
    for (const row of rows) row.push('')
    colOrigins.push(null)
    const patched = await patchDocxTables(bytes, {
      tables: [{ tableIndex: table.sourceIndex, rows, rowOrigins, colOrigins }],
    })
    expect(patched.bytes).toBeTruthy()
    const round = await extractDocxEditorSeed(patched.bytes!)
    const rt = round.tables[0]!
    expect(rt.rowCount).toBe(3)
    expect(rt.colCount).toBe(4)
    expect(rt.rows[0]).toEqual(['项目', '数量', '金额', ''])
    expect(rt.rows[1]).toEqual(['办公椅', '4', '600', ''])
    expect(rt.rows[2]).toEqual(['新行1', '新行2', '新行3', ''])
  })

  it('RN 办公编辑底座：DOCX 表格整表居中与标题行跨页重复写回读回', async () => {
    const bytes = await makeTableDocx()
    const seed = await extractDocxEditorSeed(bytes)
    const table = seed.tables[0]!
    const rows = table.rows.map((row) => [...row])
    const patched = await patchDocxTables(bytes, {
      tables: [{ tableIndex: table.sourceIndex, rows, tableAlign: 'center', repeatHeader: true }],
    })
    expect(patched.bytes).toBeTruthy()
    const round = await extractDocxEditorSeed(patched.bytes!)
    expect(round.tables[0]!.tableAlign).toBe('center')
    expect(round.tables[0]!.repeatHeader).toBe(true)
    const toggled = await patchDocxTables(patched.bytes!, {
      tables: [{ tableIndex: table.sourceIndex, rows, repeatHeader: false }],
    })
    expect(toggled.bytes).toBeTruthy()
    const round2 = await extractDocxEditorSeed(toggled.bytes!)
    expect(round2.tables[0]!.repeatHeader).toBe(false)
    expect(round2.tables[0]!.tableAlign).toBe('center')
  })

  it('RN 办公编辑底座：DOCX 表格边框与内边距写回读回', async () => {
    const bytes = await makeTableDocx()
    const seed = await extractDocxEditorSeed(bytes)
    const table = seed.tables[0]!
    const rows = table.rows.map((row) => [...row])
    const borders = {
      top: true,
      right: true,
      bottom: true,
      left: true,
      insideH: true,
      insideV: true,
    }
    const patched = await patchDocxTables(bytes, {
      tables: [{ tableIndex: table.sourceIndex, rows, tableBorders: borders, cellPadding: 180 }],
    })
    expect(patched.bytes).toBeTruthy()
    const round = await extractDocxEditorSeed(patched.bytes!)
    expect(round.tables[0]!.tableBorders).toEqual(borders)
    expect(round.tables[0]!.cellPadding).toBe(180)
    const cleared = await patchDocxTables(patched.bytes!, {
      tables: [{ tableIndex: table.sourceIndex, rows, tableBorders: null, cellPadding: null }],
    })
    expect(cleared.bytes).toBeTruthy()
    const round2 = await extractDocxEditorSeed(cleared.bytes!)
    expect(round2.tables[0]!.tableBorders).toBeNull()
    expect(round2.tables[0]!.cellPadding).toBeNull()
  })

  it('RN 办公编辑底座：DOCX 表格单元格边框与垂直对齐写回读回', async () => {
    const bytes = await makeTableDocx()
    const seed = await extractDocxEditorSeed(bytes)
    const table = seed.tables[0]!
    const rows = table.rows.map((row) => [...row])
    const cellStyles: (DocxTableCellStyle | null | undefined)[][] = rows.map((row) =>
      row.map(() => undefined),
    )
    cellStyles[1]![1] = {
      vertical: 'center',
      borders: { top: true, right: true, bottom: true, left: true },
    }
    const patched = await patchDocxTables(bytes, {
      tables: [{ tableIndex: table.sourceIndex, rows, cellStyles }],
    })
    expect(patched.bytes).toBeTruthy()
    const round = await extractDocxEditorSeed(patched.bytes!)
    expect(round.tables[0]!.cellStyles[1]![1]).toEqual({
      vertical: 'center',
      borders: { top: true, right: true, bottom: true, left: true },
    })
  })

  it('RN 办公编辑底座：DOCX 表格向右合并与取消合并写回读回', async () => {
    const bytes = await makeTableDocx()
    const seed = await extractDocxEditorSeed(bytes)
    const table = seed.tables[0]!
    const rows = table.rows.map((row) => [...row])
    rows[0]![1] = ''
    const merges = [{ row: 0, col: 0, rowSpan: 1, colSpan: 2 }]
    const patched = await patchDocxTables(bytes, {
      tables: [{ tableIndex: table.sourceIndex, rows, merges }],
    })
    expect(patched.bytes).toBeTruthy()
    const round = await extractDocxEditorSeed(patched.bytes!)
    expect(round.tables[0]!.merges).toEqual(merges)
    expect(round.tables[0]!.rows[0]).toEqual(['项目', '', '金额'])
    const unmerged = await patchDocxTables(patched.bytes!, {
      tables: [{ tableIndex: table.sourceIndex, rows, merges: [] }],
    })
    expect(unmerged.bytes).toBeTruthy()
    const round2 = await extractDocxEditorSeed(unmerged.bytes!)
    expect(round2.tables[0]!.merges).toEqual([])
    expect(round2.tables[0]!.rows[0]).toEqual(['项目', '', '金额'])
  })

  it('提取并局部改写正文 run 级富文本格式，不影响同段其他 run', async () => {
    const { extractDocxRichTextSeed, patchDocxRichTextRuns } = await import('../docx-revision')
    const base = await makeDocx(['第一段内容'])
    const zip = await JSZip.loadAsync(base)
    const xml = await zip.file('word/document.xml')!.async('string')
    const firstEnd = xml.indexOf('</w:r>')
    expect(firstEnd).toBeGreaterThan(0)
    const withExtraRun =
      xml.slice(0, firstEnd + '</w:r>'.length) +
      '<w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>补充文字</w:t></w:r>' +
      xml.slice(firstEnd + '</w:r>'.length)
    zip.file('word/document.xml', withExtraRun)
    const bytes = await zip.generateAsync({ type: 'uint8array' })
    const seed = await extractDocxRichTextSeed(bytes)
    expect(seed.reason).toBeUndefined()
    expect(seed.bodyParagraphIndexes).toEqual([0])
    expect(seed.paragraphs[0]!.runs.map((run) => run.text)).toEqual(['第一段内容', '补充文字'])
    expect(seed.paragraphs[0]!.runs[1]).toMatchObject({
      paragraphIndex: 0,
      runIndex: 1,
      fontSize: 10,
    })
    const patched = await patchDocxRichTextRuns(bytes, [
      {
        paragraphIndex: 0,
        runIndex: 1,
        bold: true,
        italic: true,
        underline: true,
        fontSize: 14,
        color: '#ff0000',
        fontFamily: '黑体',
        highlight: '#FFFF00',
      },
    ])
    expect(patched.reason).toBeUndefined()
    expect(patched.changedRuns).toBe(1)
    const round = await extractDocxRichTextSeed(patched.bytes!)
    expect(round.paragraphs[0]!.runs[0]).toEqual(seed.paragraphs[0]!.runs[0])
    expect(round.paragraphs[0]!.runs[1]).toMatchObject({
      text: '补充文字',
      bold: true,
      italic: true,
      underline: true,
      fontSize: 14,
      color: 'FF0000',
      fontFamily: '黑体',
      highlight: 'FFFF00',
    })
    const bad = await patchDocxRichTextRuns(bytes, [
      { paragraphIndex: 0, runIndex: 1, color: '不是颜色' },
    ])
    expect(bad.reason).toBe('invalid-style')
    const missing = await patchDocxRichTextRuns(bytes, [
      { paragraphIndex: 0, runIndex: 9, bold: true },
    ])
    expect(missing.reason).toBe('run-missing')
  })

  it('支持在文档末尾追加空白表格并生成网格', async () => {
    const bytes = await makeDocx(['第一段'])
    const patched = await patchDocxTables(bytes, { appendTable: { rows: 2, cols: 3 } })
    expect(patched.bytes).toBeTruthy()
    const zip = await JSZip.loadAsync(patched.bytes!)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('<w:tbl>')
    expect((xml.match(/<w:tr>/g) ?? []).length).toBe(2)
    expect((xml.match(/<w:tc>/g) ?? []).length).toBe(6)
    expect((xml.match(/<w:gridCol/g) ?? []).length).toBe(3)
    expect(xml.indexOf('<w:tbl>')).toBeLessThan(
      xml.lastIndexOf('<w:sectPr') > 0 ? xml.lastIndexOf('<w:sectPr') : xml.length,
    )
  })

  it('支持跨相邻段落查找计数与全部替换', async () => {
    const { countDocxEditorMatches, replaceDocxEditorText } = await import('../docx-revision')
    const html = '<p>第一段结尾</p><p>第二段开头</p>'
    expect(countDocxEditorMatches(html, '结尾第二')).toBe(1)
    const result = replaceDocxEditorText(html, '结尾第二', '衔接')
    expect(result.count).toBe(1)
    expect(result.html).toContain('衔接')
    expect(result.html).not.toContain('结尾')
    expect(result.html).not.toContain('第二段开头')
  })
})

describe('docx 按节页眉页脚富格式', () => {
  const HEADER_XML =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:p><w:pPr><w:jc w:val="right"/></w:pPr>' +
    '<w:r><w:rPr><w:b/><w:sz w:val="32"/><w:color w:val="FF0000"/></w:rPr><w:t>年度</w:t></w:r>' +
    '<w:r><w:rPr><w:i/><w:u w:val="single"/><w:sz w:val="20"/></w:rPr><w:t>报告</w:t></w:r>' +
    '</w:p>' +
    '<w:p><w:r><w:t>第二段页眉</w:t></w:r></w:p>' +
    '</w:hdr>'

  const makeSectionedDocx = async (): Promise<Uint8Array> => {
    const zip = new JSZip()
    zip.file(
      'word/document.xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>' +
        '<w:p><w:pPr><w:sectPr>' +
        '<w:headerReference w:type="default" r:id="rIdHeader1"/>' +
        '<w:footerReference w:type="default" r:id="rIdFooter1"/>' +
        '<w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:pPr>' +
        '<w:r><w:t>第一节正文</w:t></w:r></w:p>' +
        '<w:p><w:r><w:t>第二节正文</w:t></w:r></w:p>' +
        '<w:sectPr><w:footerReference w:type="default" r:id="rIdFooter2"/>' +
        '<w:pgSz w:w="11906" w:h="16838"/></w:sectPr>' +
        '</w:body></w:document>',
    )
    zip.file('word/header1.xml', HEADER_XML)
    zip.file(
      'word/footer1.xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
        '<w:p><w:r><w:t>第一节页脚</w:t></w:r></w:p></w:ftr>',
    )
    zip.file(
      'word/footer2.xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
        '<w:p><w:r><w:t>第二节页脚</w:t></w:r></w:p></w:ftr>',
    )
    zip.file(
      'word/_rels/document.xml.rels',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rIdHeader1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>' +
        '<Relationship Id="rIdFooter1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' +
        '<Relationship Id="rIdFooter2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer2.xml"/>' +
        '</Relationships>',
    )
    zip.file(
      '[Content_Types].xml',
      '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '</Types>',
    )
    return zip.generateAsync({ type: 'uint8array' })
  }

  it('解析全部节的页眉页脚引用、链接前节语义与段落/字符级富格式', async () => {
    const bytes = await makeSectionedDocx()
    const seed = await extractDocxEditorSeed(bytes)
    expect(seed.reason).toBeUndefined()
    const sections = seed.pageLayout.sections
    expect(sections).toHaveLength(2)

    const first = sections[0]!
    expect(first.index).toBe(0)
    expect(first.linkedToPrevious).toEqual({
      header: false,
      footer: false,
      firstHeader: false,
      firstFooter: false,
      evenHeader: false,
      evenFooter: false,
    })
    expect(first.header).toEqual([
      {
        alignment: 'right',
        runs: [
          { text: '年度', bold: true, fontSize: 16, color: 'FF0000' },
          { text: '报告', italic: true, underline: true, fontSize: 10 },
        ],
      },
      { runs: [{ text: '第二段页眉' }] },
    ])
    expect(first.footer).toEqual([{ runs: [{ text: '第一节页脚' }] }])

    const second = sections[1]!
    expect(second.index).toBe(1)
    expect(second.linkedToPrevious).toEqual({
      header: true,
      footer: false,
      firstHeader: true,
      firstFooter: true,
      evenHeader: true,
      evenFooter: true,
    })
    // 未声明 headerReference 的节继承前一节内容；自己的页脚独立。
    expect(second.header).toEqual(first.header)
    expect(second.footer).toEqual([{ runs: [{ text: '第二节页脚' }] }])
    // 顶层字段沿用最后一节的生效内容。
    expect(seed.pageLayout.header).toBe('年度报告\n第二段页眉')
    expect(seed.pageLayout.footer).toBe('第二节页脚')
  })

  it('按节写回富格式页眉并保持其他节与链接前节语义', async () => {
    const bytes = await makeSectionedDocx()
    const seed = await extractDocxEditorSeed(bytes)
    const paragraphs = parseEditorHtmlToParagraphs(seed.html)
    const patched = await patchDocxRichParagraphs(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      {
        sectionHeadersFooters: [
          {
            sectionIndex: 0,
            header: [
              {
                alignment: 'left',
                runs: [
                  {
                    text: '机密',
                    bold: true,
                    italic: true,
                    underline: true,
                    fontSize: 18,
                    color: '00AA55',
                  },
                  { text: '文件', fontSize: 12, color: '333333' },
                ],
              },
            ],
          },
        ],
      },
    )
    expect(patched.bytes).toBeTruthy()
    expect(patched.changedPageLayout).toBe(true)
    const zip = await JSZip.loadAsync(patched.bytes!)
    const xml = await zip.file('word/document.xml')!.async('string')
    // 第一节引用被更新，第二节仍沿用“无 headerReference = 继承前一节”。
    const headerRefs = xml.match(/<w:headerReference\b[^>]*>/g) ?? []
    expect(headerRefs).toHaveLength(1)
    const headerPartNames = Object.keys(zip.files).filter((name) =>
      /^word\/header\d+\.xml$/.test(name),
    )
    const headerParts = await Promise.all(
      headerPartNames.map((name) => zip.file(name)!.async('string')),
    )
    const rewritten = headerParts.find((part) => part.includes('机密') && part.includes('文件'))
    expect(rewritten).toBeTruthy()
    expect(rewritten).toContain('<w:b/>')
    expect(rewritten).toContain('<w:i/>')
    expect(rewritten).toContain('<w:u w:val="single"/>')
    expect(rewritten).toContain('<w:sz w:val="36"/>')
    expect(rewritten).toContain('<w:color w:val="00AA55"/>')
    expect(rewritten).toContain('<w:jc w:val="left"/>')

    const after = await extractDocxEditorSeed(patched.bytes!)
    expect(after.pageLayout.sections[0]!.header).toEqual([
      {
        alignment: 'left',
        runs: [
          {
            text: '机密',
            bold: true,
            italic: true,
            underline: true,
            fontSize: 18,
            color: '00AA55',
          },
          { text: '文件', fontSize: 12, color: '333333' },
        ],
      },
    ])
    expect(after.pageLayout.sections[1]!.linkedToPrevious.header).toBe(true)
    expect(after.pageLayout.sections[1]!.header).toEqual(after.pageLayout.sections[0]!.header)
    expect(after.pageLayout.sections[0]!.footer).toEqual([{ runs: [{ text: '第一节页脚' }] }])
    expect(after.pageLayout.sections[1]!.footer).toEqual([{ runs: [{ text: '第二节页脚' }] }])
  })

  it('传 null 取消本节引用恢复链接前节并清理不再使用的部件，非法富格式拒绝写回', async () => {
    const bytes = await makeSectionedDocx()
    const seed = await extractDocxEditorSeed(bytes)
    const paragraphs = parseEditorHtmlToParagraphs(seed.html)
    const unlinked = await patchDocxRichParagraphs(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      { sectionHeadersFooters: [{ sectionIndex: 0, header: null, footer: null }] },
    )
    expect(unlinked.bytes).toBeTruthy()
    const afterUnlink = await extractDocxEditorSeed(unlinked.bytes!)
    // 第一节不再有独立引用 → 变为空内容；第二节原本也继承，仍为空。
    expect(afterUnlink.pageLayout.sections[0]!.linkedToPrevious.header).toBe(false)
    expect(afterUnlink.pageLayout.sections[0]!.header).toEqual([])
    expect(afterUnlink.pageLayout.sections[1]!.linkedToPrevious.header).toBe(true)
    expect(afterUnlink.pageLayout.sections[1]!.header).toEqual([])
    const zip = await JSZip.loadAsync(unlinked.bytes!)
    expect(
      Object.keys(zip.files).filter((name) => /^word\/header\d+\.xml$/.test(name)),
    ).toHaveLength(0)
    expect(
      Object.keys(zip.files).filter((name) => /^word\/footer\d+\.xml$/.test(name)),
    ).toHaveLength(1)

    const invalid = await patchDocxRichParagraphs(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      {
        sectionHeadersFooters: [
          { sectionIndex: 0, header: [{ runs: [{ text: '坏颜色', color: 'ZZZZZZ' }] }] },
        ],
      },
    )
    expect(invalid.bytes).toBeNull()
    expect(invalid.reason).toBe('xml-failed')

    const outOfRange = await patchDocxRichParagraphs(
      bytes,
      seed.paragraphs.join('\n'),
      paragraphs,
      undefined,
      undefined,
      {
        sectionHeadersFooters: [{ sectionIndex: 9, header: [{ runs: [{ text: '越界' }] }] }],
      },
    )
    expect(outOfRange.bytes).toBeNull()
    expect(outOfRange.reason).toBe('xml-failed')
  })
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
