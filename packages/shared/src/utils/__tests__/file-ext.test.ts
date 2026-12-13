import { describe, expect, it } from 'vitest'
import { fileExtOf } from '../file-ext'

describe('fileExtOf(全仓唯一扩展名解析)', () => {
  it('小写无点,忽略 query/hash,只取最后一段', () => {
    expect(fileExtOf('a/b/Report.PDF?x=1#page=2')).toBe('pdf')
    expect(fileExtOf('https://cdn.example.com/x/y/deck.pptx#slide=1')).toBe('pptx')
    expect(fileExtOf('C:\\tmp\\表.XLSX')).toBe('xlsx')
    expect(fileExtOf('C:\\dir.v1\\README')).toBe('')
    expect(fileExtOf('C:\\dir.v1\\表.DOCX')).toBe('docx')
  })

  it('无扩展名/隐藏文件/尾点归空串,不猜默认值', () => {
    expect(fileExtOf('README')).toBe('')
    expect(fileExtOf('/tmp/noext?x=1')).toBe('')
    expect(fileExtOf('.env')).toBe('')
    expect(fileExtOf('a.')).toBe('')
  })
})
