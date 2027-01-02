import { describe, expect, it } from 'vitest'
import * as XLSX from '@e965/xlsx'
import {
  anydocBlocksToParagraphs,
  convertEditableCopyLocally,
  unzipOfficeBuffer,
  zipOfficeEntries,
} from '../../utils/office-local-convert.js'
import { buildBlankOfficeFile } from '../../utils/office-blank.js'
import { convertOfficeToEditableCopy } from '../office-converter.js'

function makeWorkbookBuffer(bookType: 'xls' | 'xlsb' | 'ods'): Buffer {
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet([
    ['名称', '数值'],
    ['销售额', 42],
  ])
  XLSX.utils.book_append_sheet(wb, ws, '数据')
  return XLSX.write(wb, { type: 'buffer', bookType }) as Buffer
}

describe('office-local-convert 自研旧格式转换', () => {
  it('docm 去掉宏部件并改成普通 docx 主内容类型', async () => {    const docx = await buildBlankOfficeFile('docx')
    const entries = unzipOfficeBuffer(docx.buffer)!
    const ct = entries.get('[Content_Types].xml')!.toString('utf8').replace(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml',
      'application/vnd.ms-word.document.macroEnabled.main+xml',
    )
    const list = [...entries.entries()].map(([name, data]) => ({ name, data }))
    const out = await convertEditableCopyLocally(
      zipOfficeEntries([
        ...list.filter((item) => item.name !== '[Content_Types].xml'),
        { name: '[Content_Types].xml', data: Buffer.from(ct, 'utf8') },
        { name: 'word/vbaProject.bin', data: Buffer.from('fake-vba') },
      ]),
      'docm',
    )
    expect(out).toBeTruthy()
    const next = unzipOfficeBuffer(out!)!
    expect(next.has('word/document.xml')).toBe(true)
    expect(next.has('word/vbaProject.bin')).toBe(false)
    const nextCt = next.get('[Content_Types].xml')!.toString('utf8')
    expect(nextCt).toContain('wordprocessingml.document.main+xml')
    expect(nextCt).not.toContain('macroEnabled')
  })

  it('xlsm 与 pptm 同样去掉宏部件并改回普通主内容类型', async () => {
    for (const kind of ['xlsm', 'pptm'] as const) {
      const source =
        kind === 'xlsm'
          ? await buildBlankOfficeFile('xlsx')
          : await buildBlankOfficeFile('pptx')
      const entries = unzipOfficeBuffer(source.buffer)!
      const mainType =
        kind === 'xlsm'
          ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml'
          : 'application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml'
      const macroType =
        kind === 'xlsm'
          ? 'application/vnd.ms-excel.sheet.macroEnabled.main+xml'
          : 'application/vnd.ms-powerpoint.presentation.macroEnabled.main+xml'
      const ct = entries.get('[Content_Types].xml')!.toString('utf8').replace(mainType, macroType)
      const mainPart = kind === 'xlsm' ? 'xl/workbook.xml' : 'ppt/presentation.xml'
      const macroPart = kind === 'xlsm' ? 'xl/vbaProject.bin' : 'ppt/vbaProject.bin'
      const out = await convertEditableCopyLocally(
        zipOfficeEntries([
          ...[...entries.entries()]
            .filter(([name]) => name !== '[Content_Types].xml')
            .map(([name, data]) => ({ name, data })),
          { name: '[Content_Types].xml', data: Buffer.from(ct, 'utf8') },
          { name: macroPart, data: Buffer.from('fake-vba') },
        ]),
        kind,
      )
      expect(out, kind).toBeTruthy()
      const next = unzipOfficeBuffer(out!)!
      expect(next.has(mainPart), kind).toBe(true)
      expect(next.has(macroPart), kind).toBe(false)
      const nextCt = next.get('[Content_Types].xml')!.toString('utf8')
      expect(nextCt, kind).toContain(mainType)
      expect(nextCt, kind).not.toContain('macroEnabled')
    }
  })

  it('xls / xlsb / ods 转成 xlsx 并保留工作表名与单元格数据', async () => {
    for (const ext of ['xls', 'xlsb', 'ods'] as const) {
      const input = makeWorkbookBuffer(ext)
      const out = await convertEditableCopyLocally(input, ext)
      expect(out, ext).toBeTruthy()
      const book = XLSX.read(out!, { type: 'buffer' })
      expect(book.SheetNames, ext).toContain('数据')
      expect(book.Sheets['数据']?.['B2']?.v, ext).toBe(42)
      const entries = unzipOfficeBuffer(out!)!
      const stylesXml = entries.get('xl/styles.xml')?.toString('utf8') ?? ''
      expect(stylesXml, ext).toContain('<name val="HarmonyOS Sans SC"/>')
      expect(stylesXml, ext).not.toContain('Calibri')
      const themeXml = entries.get('xl/theme/theme1.xml')?.toString('utf8') ?? ''
      for (const fontTag of ['majorFont', 'minorFont'] as const) {
        const block =
          new RegExp(`<a:${fontTag}>([\\s\\S]*?)</a:${fontTag}>`).exec(themeXml)?.[1] ?? ''
        expect(block, `${ext} ${fontTag}`).toContain('<a:latin typeface="HarmonyOS Sans SC"/>')
        expect(block, `${ext} ${fontTag}`).toContain('<a:ea typeface="HarmonyOS Sans SC"/>')
        expect(block, `${ext} ${fontTag}`).toContain('<a:cs typeface="HarmonyOS Sans SC"/>')
        expect(block, `${ext} ${fontTag}`).toContain(
          '<a:font script="Hans" typeface="HarmonyOS Sans SC"/>',
        )
        expect(block, `${ext} ${fontTag}`).not.toContain('Cambria')
        expect(block, `${ext} ${fontTag}`).not.toContain('宋体')
      }
    }
  })

  it('rtf 保留中文、加粗与居中对齐生成 docx', async () => {
    const rtf = Buffer.from(
      '{\\rtf1\\ansi\\ansicpg936{\\fonttbl{\\f0 Arial;}}\\pard\\qc\\b \\u20320?\\u22909?\\b0\\par Second paragraph\\par}',
      'latin1',
    )
    const out = await convertEditableCopyLocally(rtf, 'rtf')
    expect(out).toBeTruthy()
    const entries = unzipOfficeBuffer(out!)!
    const xml = entries.get('word/document.xml')!.toString('utf8')
    expect(xml).toContain('你好')
    expect(xml).toContain('<w:b/>')
    expect(xml).toContain('w:jc w:val="center"')
    expect(xml).toContain('Second paragraph')
    expect(xml).toContain(
      '<w:rFonts w:ascii="HarmonyOS Sans SC" w:hAnsi="HarmonyOS Sans SC" w:eastAsia="HarmonyOS Sans SC" w:cs="HarmonyOS Sans SC"/>',
    )
    expect(entries.get('word/styles.xml')?.toString('utf8') ?? '').toContain(
      '<w:rFonts w:ascii="HarmonyOS Sans SC" w:hAnsi="HarmonyOS Sans SC" w:eastAsia="HarmonyOS Sans SC" w:cs="HarmonyOS Sans SC"/>',
    )
    expect(entries.get('word/_rels/document.xml.rels')?.toString('utf8') ?? '').toContain(
      'Target="styles.xml"',
    )
  })

  it('odt 解析正文段落生成 docx', async () => {
    const odt = zipOfficeEntries([
      {
        name: 'content.xml',
        data: Buffer.from(
          '<?xml version="1.0" encoding="UTF-8"?><office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"><office:body><office:text><text:h text:outline-level="1">项目说明</text:h><text:p>第一段<text:span>内容</text:span></text:p><table:table><table:table-row><table:table-cell><text:p>单元格文字</text:p></table:table-cell></table:table-row></table:table></office:text></office:body></office:document-content>',
          'utf8',
        ),
      },
    ])
    const out = await convertEditableCopyLocally(odt, 'odt')
    expect(out).toBeTruthy()
    const entries = unzipOfficeBuffer(out!)!
    const xml = entries.get('word/document.xml')!.toString('utf8')
    expect(xml).toContain('项目说明')
    expect(xml).toContain('第一段内容')
    expect(xml).toContain('单元格文字')
    expect(xml).toContain('w:rFonts w:ascii="HarmonyOS Sans SC"')
    expect(entries.has('word/styles.xml')).toBe(true)
    expect(entries.has('word/_rels/document.xml.rels')).toBe(true)
  })

  it('odp 解析每页文字生成 pptx', async () => {
    const odp = zipOfficeEntries([
      {
        name: 'content.xml',
        data: Buffer.from(
          '<?xml version="1.0" encoding="UTF-8"?><office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:draw="urn:oasis:names:tc:opendocument:xmlns:drawing:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"><office:body><office:presentation><draw:page draw:name="第一页"><draw:frame><draw:text-box><text:p>年度总结</text:p><text:p>增长 20%</text:p></draw:text-box></draw:frame></draw:page><draw:page draw:name="第二页"><draw:frame><draw:text-box><text:p>下一步计划</text:p></draw:text-box></draw:frame></draw:page></office:presentation></office:body></office:document-content>',
          'utf8',
        ),
      },
    ])
    const out = await convertEditableCopyLocally(odp, 'odp')
    expect(out).toBeTruthy()
    const entries = unzipOfficeBuffer(out!)!
    expect([...entries.keys()].some((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))).toBe(true)
    const slides = [...entries.entries()]
      .filter(([name]) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
      .map(([, data]) => data.toString('utf8'))
      .join('\n')
    expect(slides).toContain('年度总结')
    expect(slides).toContain('下一步计划')
    expect(slides).toContain('HarmonyOS Sans SC')
    const themeXml = entries.get('ppt/theme/theme1.xml')?.toString('utf8') ?? ''
    for (const fontTag of ['majorFont', 'minorFont'] as const) {
      const block =
        new RegExp(`<a:${fontTag}>([\\s\\S]*?)</a:${fontTag}>`).exec(themeXml)?.[1] ?? ''
      expect(block, fontTag).toContain('<a:latin typeface="HarmonyOS Sans SC"/>')
      expect(block, fontTag).toContain('<a:ea typeface="HarmonyOS Sans SC"/>')
      expect(block, fontTag).toContain('<a:cs typeface="HarmonyOS Sans SC"/>')
      expect(block, fontTag).toContain(
        '<a:font script="Hans" typeface="HarmonyOS Sans SC"/>',
      )
      expect(block, fontTag).not.toContain('Calibri')
      expect(block, fontTag).not.toContain('宋体')
    }
  })

  it('anydoc 文档块转段落：标题加粗、行内加粗斜体、链接与表格文字保留', () => {
    const paragraphs = anydocBlocksToParagraphs([
      {
        kind: 'heading',
        level: 1,
        content: [{ kind: 'text', text: '项目标题' }],
      },
      {
        kind: 'paragraph',
        content: [
          { kind: 'text', text: '普通', style: { bold: false, italic: false } },
          { kind: 'text', text: '加粗', style: { bold: true, italic: false } },
          { kind: 'text', text: '斜体', style: { bold: false, italic: true } },
          { kind: 'link', content: [{ kind: 'text', text: '链接' }] },
        ],
      },
      {
        kind: 'table',
        table: {
          grid: [
            [{ content: [{ kind: 'text', text: '名称' }] }, { content: [{ kind: 'text', text: '数值' }] }],
            [{ content: [{ kind: 'text', text: '销售额' }] }, { content: [{ kind: 'text', text: '42' }] }],
          ],
        },
      },
    ])
    expect(paragraphs).toHaveLength(4)
    expect(paragraphs[0]?.runs[0]).toMatchObject({ text: '项目标题', bold: true })
    expect(paragraphs[1]?.runs.map((run) => run.text).join('')).toBe('普通加粗斜体链接')
    expect(paragraphs[1]?.runs.some((run) => run.bold && run.text === '加粗')).toBe(true)
    expect(paragraphs[1]?.runs.some((run) => run.italic && run.text === '斜体')).toBe(true)
    expect(paragraphs[2]?.runs[0]?.text).toBe('名称\t数值')
    expect(paragraphs[3]?.runs[0]?.text).toBe('销售额\t42')
  })

  it('损坏或不支持的输入返回 null，不抛出', async () => {
    for (const ext of ['docm', 'xlsm', 'pptm', 'xls', 'xlsb', 'ods', 'rtf', 'odt', 'odp', 'doc', 'ppt']) {
      expect(await convertEditableCopyLocally(Buffer.from('not a real file'), ext), ext).toBeNull()
    }
  })

  it('convertOfficeToEditableCopy 优先走本地转换（真实 xls 不依赖 soffice）', async () => {
    const result = await convertOfficeToEditableCopy(makeWorkbookBuffer('xls'), '旧表格.xls')
    expect(result.targetExt).toBe('xlsx')
    const book = XLSX.read(result.buffer, { type: 'buffer' })
    expect(book.Sheets['数据']?.['B2']?.v).toBe(42)
  })
})
