// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildDocx } from '../docx-builder.js'

/** 读取 store ZIP 的本地文件头;本项目 DOCX 不压缩,直接取明文 XML 断言。 */
function readStoredEntries(zip: Buffer): Map<string, string> {
  const entries = new Map<string, string>()
  let offset = 0
  while (offset + 30 <= zip.length && zip.readUInt32LE(offset) === 0x04034b50) {
    const flags = zip.readUInt16LE(offset + 6)
    const method = zip.readUInt16LE(offset + 8)
    const size = zip.readUInt32LE(offset + 18)
    const nameLength = zip.readUInt16LE(offset + 26)
    const extraLength = zip.readUInt16LE(offset + 28)
    const name = zip.subarray(offset + 30, offset + 30 + nameLength).toString('utf8')
    const dataStart = offset + 30 + nameLength + extraLength
    const data = zip.subarray(dataStart, dataStart + size)

    expect(flags & 0x08).toBe(0)
    expect(method).toBe(0)
    entries.set(name, data.toString('utf8'))
    offset = dataStart + size
  }
  return entries
}

function sample() {
  return buildDocx({
    title: 'AI 生涯指导报告',
    subtitle: '生成日期: 2026-12-13',
    brand: 'IHUI AI 平台 · 智能生涯指导',
    footer: '本报告由 IHUI AI 平台生成 · 2026-12-13',
    sections: [
      { heading: '学生信息', content: '学校: 慧仁学校\n目标: 提升数学' },
      { heading: '建议 <&>', content: '第一行\n\n第二行 & "引用"\n坏\u0000字符' },
    ],
    generatedAt: new Date('2026-12-13T00:00:00.000Z'),
  })
}

describe('docx-builder', () => {
  it('生成真正的 DOCX 包,而不是 HTML 改后缀', () => {
    const zip = sample()
    expect(zip.subarray(0, 4).toString('latin1')).toBe('PK\u0003\u0004')

    const entries = readStoredEntries(zip)
    expect([...entries.keys()]).toEqual(
      expect.arrayContaining([
        '[Content_Types].xml',
        '_rels/.rels',
        'docProps/core.xml',
        'word/document.xml',
        'word/styles.xml',
        'word/_rels/document.xml.rels',
      ]),
    )
    expect(entries.get('[Content_Types].xml')).toContain(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml',
    )
    const stylesXml = entries.get('word/styles.xml') ?? ''
    expect(stylesXml).toContain(
      '<w:rFonts w:ascii="HarmonyOS Sans SC" w:hAnsi="HarmonyOS Sans SC" w:eastAsia="HarmonyOS Sans SC" w:cs="HarmonyOS Sans SC"/>',
    )
    expect(entries.get('word/document.xml') ?? '').toContain(
      '<w:rFonts w:ascii="HarmonyOS Sans SC" w:hAnsi="HarmonyOS Sans SC" w:eastAsia="HarmonyOS Sans SC" w:cs="HarmonyOS Sans SC"/>',
    )
  })

  it('正文进入 WordprocessingML,并转义 XML 特殊字符', () => {
    const document = readStoredEntries(sample()).get('word/document.xml') ?? ''
    expect(document).toContain('AI 生涯指导报告')
    expect(document).toContain('学生信息')
    expect(document).toContain('提升数学')
    expect(document).toContain('建议 &lt;&amp;&gt;')
    expect(document).toContain('第二行 &amp; &quot;引用&quot;')
    expect(document).not.toContain('\u0000')
    expect(document).toContain('坏字符')
    expect(document).toContain('<w:sectPr>')
  })

  it('AI 生涯导出已改为 buildDocx + .docx,不再返回伪 .doc', () => {
    const route = readFileSync(new URL('../../routes/user/ai-modules-routes.ts', import.meta.url), 'utf8')
    expect(route).toContain('buildDocx')
    expect(route).toContain('filename="${filenameBase}.docx"')
    expect(route).not.toContain('application/msword')
    expect(route).not.toContain('filename="${filenameBase}.doc"')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
