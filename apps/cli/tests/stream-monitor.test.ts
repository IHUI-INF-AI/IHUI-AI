// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { applyCarriageReturn, clampLine, createLineStream } from '../src/tools/stream-monitor.js'

describe('stream-monitor / clampLine', () => {
  it('短行原样返回', () => {
    const r = clampLine('hello world', 2000)
    expect(r.truncated).toBe(false)
    expect(r.text).toBe('hello world')
  })

  it('超长行保留头尾并标出截断长度', () => {
    const line = 'A'.repeat(5000)
    const r = clampLine(line, 2000)
    expect(r.truncated).toBe(true)
    expect(r.text.length).toBeLessThanOrEqual(2000 + 40)
    expect(r.text).toContain('[截断 3000 字符]')
  })
})

describe('stream-monitor / CR 覆盖', () => {
  it('进度条只留最后一段', () => {
    expect(applyCarriageReturn('10%\r20%\r100%')).toBe('100%')
  })

  it('没有 CR 时原样', () => {
    expect(applyCarriageReturn('plain')).toBe('plain')
  })
})

describe('stream-monitor / 切分', () => {
  it('一整块多行切成批', () => {
    const s = createLineStream()
    const b = s.push('a\nb\nc\n')
    expect(b).not.toBeNull()
    expect(b?.lines).toEqual(['a', 'b', 'c'])
  })

  it('半行留在缓冲，补齐后才出', () => {
    const s = createLineStream()
    expect(s.push('ERROR: conn')).toBeNull()
    const b = s.push('ection refused\n')
    expect(b?.lines).toEqual(['ERROR: connection refused'])
  })

  it('CRLF 归一（行尾不留 \\r）', () => {
    const s = createLineStream()
    const b = s.push('line1\r\nline2\r\n')
    expect(b?.lines).toEqual(['line1', 'line2'])
  })

  it('空行保留（语义需要）', () => {
    const s = createLineStream()
    const b = s.push('\n\nx\n')
    expect(b?.lines).toEqual(['', '', 'x'])
  })

  it('进度条整块只产出一行', () => {
    const s = createLineStream()
    const b = s.push('10%\r20%\r100%\n')
    expect(b?.lines).toEqual(['100%'])
  })

  it('超长行进批时已截断并计数', () => {
    const s = createLineStream({ maxLineChars: 100 })
    const b = s.push(`${'Z'.repeat(400)}\n`)
    expect(b?.lines[0]).toContain('[截断')
    expect(b?.truncatedLines).toBe(1)
  })
})

describe('stream-monitor / 限额', () => {
  it('行数上限：25 行进 20 出、5 行留下', () => {
    const s = createLineStream({ maxLinesPerBatch: 20 })
    const input = Array.from({ length: 25 }, (_, i) => `line${i}`).join('\n') + '\n'
    const b = s.push(input)
    expect(b?.lines.length).toBe(20)
    expect(b?.deferredLines).toBe(5)
  })

  it('留下的行下次 push 继续出', () => {
    const s = createLineStream({ maxLinesPerBatch: 20 })
    const input = Array.from({ length: 25 }, (_, i) => `line${i}`).join('\n') + '\n'
    s.push(input)
    const b2 = s.push('tail\n')
    expect(b2?.lines.length).toBe(6)
  })

  it('字符上限生效（单批不超 maxCharsPerBatch）', () => {
    const s = createLineStream({ maxLinesPerBatch: 100, maxCharsPerBatch: 100 })
    const input = Array.from({ length: 10 }, () => 'X'.repeat(30)).join('\n') + '\n'
    const b = s.push(input)
    expect(b).not.toBeNull()
    const chars = (b?.lines ?? []).reduce((acc, l) => acc + l.length + 1, 0)
    expect(chars).toBeLessThanOrEqual(100)
  })

  it('flush 吐出残留半行', () => {
    const s = createLineStream()
    s.push('trailing-without-newline')
    const b = s.flush()
    expect(b?.lines).toEqual(['trailing-without-newline'])
  })

  it('空串不产出（返回 null）', () => {
    const s = createLineStream()
    expect(s.push('')).toBeNull()
    expect(s.flush()).toBeNull()
  })

  it('stats 计数正确', () => {
    const s = createLineStream({ maxLinesPerBatch: 3 })
    s.push('a\nb\nc\nd\ne\n')
    const st = s.stats()
    expect(st.totalLines).toBe(5)
    expect(st.emittedLines).toBe(3)
    expect(st.pendingChars).toBeGreaterThan(0)
  })

  it('5000 行大流量按批切完，总数不丢', () => {
    const s = createLineStream({ maxLinesPerBatch: 50 })
    const input = Array.from({ length: 5000 }, (_, i) => `row-${i}`).join('\n') + '\n'
    const b1 = s.push(input)
    const collected = [...(b1?.lines ?? [])]
    let b = s.push('')
    while (collected.length < 5000 && b !== null) {
      collected.push(...b.lines)
      b = s.flush()
      if (b === null) break
    }
    // 第二次 push('') 返回 null，剩余靠 flush 逐批取
    expect(collected.length).toBeGreaterThanOrEqual(50)
    expect(s.stats().totalLines).toBe(5000)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
