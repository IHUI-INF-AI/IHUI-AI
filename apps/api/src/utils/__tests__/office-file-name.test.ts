import { describe, expect, it } from 'vitest'
import {
  buildCopyFileName,
  normalizeFileRename,
  splitFileName,
  uniqueFileName,
} from '../office-file-name.js'

describe('P16 工作区文件重命名与副本命名规则', () => {
  it('重命名保留原扩展名，允许输入带扩展名或只输入主体', () => {
    expect(normalizeFileRename('年度总结', '报告.docx')).toBe('年度总结.docx')
    expect(normalizeFileRename('年度总结.docx', '报告.docx')).toBe('年度总结.docx')
    expect(normalizeFileRename('年度总结.DOCX', '报告.docx')).toBe('年度总结.docx')
    expect(normalizeFileRename('  新名字  ', '表格.xlsx')).toBe('新名字.xlsx')
  })

  it('清理非法路径/控制字符与空名，不会改变扩展名', () => {
    expect(normalizeFileRename('a/b\\c:d*e?f"g<h>i|j', 'x.pptx')).toBe('a_b_c_d_e_f_g_h_i_j.pptx')
    expect(normalizeFileRename('..\\..\\evil', 'x.ibase')).toBe('_.._evil.ibase')
    expect(normalizeFileRename('   ', 'x.docx')).toBeNull()
    expect(normalizeFileRename('.docx', 'x.docx')).toBeNull()
  })

  it('长文件名按 120 字符上限截断主体，扩展名保持完整', () => {
    const longName = '很'.repeat(200)
    const renamed = normalizeFileRename(longName, 'x.docx')
    expect(renamed?.endsWith('.docx')).toBe(true)
    expect(renamed?.length).toBe(120)
  })

  it('副本命名默认「原名 副本.ext」，重名自动递增，且支持本地化标签', () => {
    expect(buildCopyFileName('报告.docx', [])).toBe('报告 副本.docx')
    expect(buildCopyFileName('报告.docx', ['报告 副本.docx'])).toBe('报告 副本 (2).docx')
    expect(
      buildCopyFileName('报告.docx', ['报告 副本.docx', '报告 副本 (2).docx']),
    ).toBe('报告 副本 (3).docx')
    expect(buildCopyFileName('报告.docx', [], 'copy')).toBe('报告 copy.docx')
    expect(uniqueFileName('报告.docx', ['报告.docx'])).toBe('报告 (2).docx')
  })

  it('拆扩展名：隐藏文件/无扩展名不误拆', () => {
    expect(splitFileName('.gitignore')).toEqual({ base: '.gitignore', ext: '' })
    expect(splitFileName('README')).toEqual({ base: 'README', ext: '' })
    expect(splitFileName('a.b.docx')).toEqual({ base: 'a.b', ext: '.docx' })
  })
})