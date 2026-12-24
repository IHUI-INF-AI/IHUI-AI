// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { patchDocxContentControls, readDocxContentControls } from '../docx-content-controls'

const W14_NS = 'http://schemas.microsoft.com/office/word/2010/wordml'

function makeDocx(bodyInner: string): Promise<Uint8Array> {
  return (async () => {
    const zip = new JSZip()
    zip.file(
      'word/document.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:w14="${W14_NS}"><w:body>${bodyInner}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>`,
    )
    return zip.generateAsync({ type: 'uint8array' })
  })()
}

const checkboxXml =
  '<w:sdt><w:sdtPr><w:alias w:val="同意条款"/><w:tag w:val="agree"/><w14:checkbox><w14:checked w14:val="1"/><w14:checkedState w14:val="2612" w14:font="MS Gothic"/><w14:uncheckedState w14:val="2610" w14:font="MS Gothic"/></w14:checkbox></w:sdtPr><w:sdtContent><w:r><w:sym w:font="MS Gothic" w:char="2612"/></w:r></w:sdtContent></w:sdt>'
const dropdownXml =
  '<w:sdt><w:sdtPr><w:alias w:val="优先级"/><w:tag w:val="priority"/><w:dropDownList><w:listItem w:displayText="高" w:value="high"/><w:listItem w:displayText="中" w:value="mid"/><w:listItem w:displayText="低" w:value="low"/></w:dropDownList><w:lastValue w:val="中"/></w:sdtPr><w:sdtContent><w:r><w:t>中</w:t></w:r></w:sdtContent></w:sdt>'
const textXml =
  '<w:sdt><w:sdtPr><w:alias w:val="甲方名称"/><w:tag w:val="party"/><w:text/></w:sdtPr><w:sdtContent><w:r><w:t>示例公司</w:t></w:r></w:sdtContent></w:sdt>'
const dateXml =
  '<w:sdt><w:sdtPr><w:alias w:val="签署日期"/><w:date/><w:dateFormat w:val="yyyy-MM-dd"/></w:sdtPr><w:sdtContent><w:r><w:t>2026-12-25</w:t></w:r></w:sdtContent></w:sdt>'

describe('docx-content-controls', () => {
  it('读取复选框、下拉列表、日期与文本内容控件', async () => {
    const bytes = await makeDocx(
      `<w:p>${checkboxXml}<w:r><w:t> 我已阅读</w:t></w:r></w:p><w:p>${dropdownXml}${textXml}${dateXml}</w:p>`,
    )
    const controls = await readDocxContentControls(bytes)
    expect(controls).toHaveLength(4)
    expect(controls[0]).toMatchObject({
      index: 0,
      kind: 'checkbox',
      title: '同意条款',
      checked: true,
    })
    expect(controls[1]).toMatchObject({
      index: 1,
      kind: 'dropdown',
      title: '优先级',
      value: '中',
      options: ['高', '中', '低'],
    })
    expect(controls[2]).toMatchObject({
      index: 2,
      kind: 'text',
      title: '甲方名称',
      value: '示例公司',
    })
    expect(controls[3]).toMatchObject({
      index: 3,
      kind: 'date',
      title: '签署日期',
      value: '2026-12-25',
    })
  })

  it('修改已有控件：取消勾选、按显示值或选项值切换下拉、更新文本与日期', async () => {
    const bytes = await makeDocx(
      `<w:p>${checkboxXml}</w:p><w:p>${dropdownXml}</w:p><w:p>${textXml}${dateXml}</w:p>`,
    )
    const patched = await patchDocxContentControls(bytes, {
      edits: [
        { index: 0, checked: false },
        { index: 1, value: 'high' },
        { index: 2, value: '智汇科技有限公司' },
        { index: 3, value: '2027-01-01' },
      ],
    })
    expect(patched.reason).toBeUndefined()
    expect(patched.bytes).not.toBeNull()
    expect(patched.applied).toBe(4)
    const controls = await readDocxContentControls(patched.bytes!)
    expect(controls[0]).toMatchObject({ checked: false })
    expect(controls[1]).toMatchObject({ value: '高' })
    expect(controls[2]).toMatchObject({ value: '智汇科技有限公司' })
    expect(controls[3]).toMatchObject({ value: '2027-01-01' })
    const zip = await JSZip.loadAsync(patched.bytes!)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('<w14:checked w14:val="0"/>')
    expect(xml).toContain('w:lastValue w:val="高"')
    expect(xml).toContain('w:fullDate="2027-01-01T00:00:00Z"')
  })

  it('新增复选框、下拉列表、文本与日期控件并追加到正文末尾节属性之前', async () => {
    const bytes = await makeDocx('<w:p><w:r><w:t>正文</w:t></w:r></w:p>')
    const patched = await patchDocxContentControls(bytes, {
      inserts: [
        { kind: 'checkbox', title: '确认无误', checked: true },
        { kind: 'dropdown', title: '等级', options: ['A', 'B', 'C'], value: 'B' },
        { kind: 'text', title: '备注', value: '请填写' },
        { kind: 'date', title: '提交日期', value: '2026-12-31' },
      ],
    })
    expect(patched.reason).toBeUndefined()
    expect(patched.inserted).toBe(4)
    expect(patched.bytes).not.toBeNull()
    const zip = await JSZip.loadAsync(patched.bytes!)
    const xml = await zip.file('word/document.xml')!.async('string')
    expect(xml).toContain('xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"')
    expect(xml.indexOf('确认无误')).toBeLessThan(xml.indexOf('<w:sectPr'))
    const controls = await readDocxContentControls(patched.bytes!)
    expect(controls).toHaveLength(4)
    expect(controls[0]).toMatchObject({ kind: 'checkbox', title: '确认无误', checked: true })
    expect(controls[1]).toMatchObject({
      kind: 'dropdown',
      title: '等级',
      value: 'B',
      options: ['A', 'B', 'C'],
    })
    expect(controls[2]).toMatchObject({ kind: 'text', title: '备注', value: '请填写' })
    expect(controls[3]).toMatchObject({ kind: 'date', title: '提交日期', value: '2026-12-31' })
  })

  it('非 docx 字节返回失败原因而不抛错', async () => {
    const patched = await patchDocxContentControls(new Uint8Array([1, 2, 3]), {
      edits: [{ index: 0, value: 'x' }],
    })
    expect(patched.bytes).toBeNull()
    expect(patched.reason).toBe('zip-failed')
    await expect(readDocxContentControls(new Uint8Array([1, 2, 3]))).resolves.toEqual([])
  })
})
