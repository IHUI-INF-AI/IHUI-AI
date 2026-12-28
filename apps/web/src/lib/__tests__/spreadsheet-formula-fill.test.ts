// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { shiftFormulaByOffset } from '../spreadsheet-workbook'

describe('shiftFormulaByOffset 选区填充公式偏移', () => {
  it('相对引用随行列偏移，$ 绝对引用保持不动', () => {
    expect(shiftFormulaByOffset('=ROUND((C2-B2)/B2,2)', 1, 0)).toBe('=ROUND((C3-B3)/B3,2)')
    expect(shiftFormulaByOffset('=ROUND((C2-B2)/B2,2)', 0, 1)).toBe('=ROUND((D2-C2)/C2,2)')
    expect(shiftFormulaByOffset('=$B$2+C2', 2, 1)).toBe('=$B$2+D4')
    expect(shiftFormulaByOffset('=$B2+B$2', 1, 1)).toBe('=$B3+C$2')
  })

  it('字符串字面量与函数名不会被改写', () => {
    expect(shiftFormulaByOffset('=IF(A2="B2","C2",A2+1)', 2, 0)).toBe('=IF(A4="B2","C2",A4+1)')
    expect(shiftFormulaByOffset('=LOG10(B2)+SUM(A2:A5)', 1, 0)).toBe('=LOG10(B3)+SUM(A3:A6)')
  })

  it('偏移到边界时钳制到第一行/第一列，空偏移原样返回', () => {
    expect(shiftFormulaByOffset('=A1+B1', -1, -1)).toBe('=A1+A1')
    expect(shiftFormulaByOffset('=A1', 0, 0)).toBe('=A1')
    expect(shiftFormulaByOffset('普通文本', 1, 1)).toBe('普通文本')
  })
})
