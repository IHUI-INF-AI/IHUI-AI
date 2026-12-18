// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { Term } from './study-plan/types'

/** 学期表单的五个受控字段（两个学期的弹层用的是同一套）。 */
export interface TermFormSetters {
  setName: (v: string) => void
  setStartDate: (v: string) => void
  setEndDate: (v: string) => void
  setIsCurrent: (v: boolean) => void
  setEditTerm: (v: Term | null) => void
}

/**
 * 把学期表单重置到「某条学期」或「新建空表单」。
 *
 * 这段口径原先在排课页与学期弹层各写一遍（逐字相同）：两处各改各的，
 * 一边加了「回填 isCurrent」、另一边漏了，同一学期在列表与弹层里就会显示两种状态。
 */
export function applyTermToForm(term: Term | null | undefined, s: TermFormSetters) {
  if (term) {
    s.setName(term.name)
    s.setStartDate(term.startDate)
    s.setEndDate(term.endDate)
    s.setIsCurrent(term.isCurrent)
    s.setEditTerm(term)
    return
  }
  s.setName('')
  s.setStartDate('')
  s.setEndDate('')
  s.setIsCurrent(false)
  s.setEditTerm(null)
}
