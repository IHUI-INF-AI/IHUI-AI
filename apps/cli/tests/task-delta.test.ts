// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { readTaskDelta, zeroCursor } from '../src/tools/task-delta.js'

function mk(stdout: string, stderr = '', status = 'running'): {
  id: string; status: string; totalStdoutChars: number; stdoutBuf: string; totalStderrChars: number; stderrBuf: string
} {
  return {
    id: 'task-1',
    status,
    totalStdoutChars: stdout.length,
    stdoutBuf: stdout,
    totalStderrChars: stderr.length,
    stderrBuf: stderr,
  }
}

describe('task-delta / 基本增量', () => {
  it('首次读拿到全部完整行', () => {
    const d = readTaskDelta(mk('a\nb\nc\n'), zeroCursor())
    expect(d.stdoutLines).toEqual(['a', 'b', 'c'])
    expect(d.gapStdoutChars).toBe(0)
  })

  it('二次读只出新增', () => {
    const src = mk('a\nb\n')
    const d1 = readTaskDelta(src, zeroCursor())
    const d2 = readTaskDelta(src, d1.nextCursor)
    expect(d2.stdoutLines).toEqual([])
    expect(d2.nextCursor.stdout).toBe(d1.nextCursor.stdout)
  })

  it('追加后读只出新增部分', () => {
    const d1 = readTaskDelta(mk('a\nb\n'), zeroCursor())
    const d2 = readTaskDelta(mk('a\nb\nc\nd\n'), d1.nextCursor)
    expect(d2.stdoutLines).toEqual(['c', 'd'])
  })

  it('末尾半行不出，补齐后一次出', () => {
    const src1 = mk('a\npart')
    const d1 = readTaskDelta(src1, zeroCursor())
    expect(d1.stdoutLines).toEqual(['a'])
    const src2 = mk('a\npartial\n')
    const d2 = readTaskDelta(src2, d1.nextCursor)
    expect(d2.stdoutLines).toEqual(['partial'])
  })

  it('stderr 独立游标', () => {
    const src = mk('out\n', 'err1\nerr2\n')
    const d1 = readTaskDelta(src, zeroCursor())
    expect(d1.stdoutLines).toEqual(['out'])
    expect(d1.stderrLines).toEqual(['err1', 'err2'])
  })
})

describe('task-delta / 窗口覆盖', () => {
  it('尾窗滑走后如实报 gap', () => {
    // 模拟：总量 100，窗口只保留最后 10 字符
    const full = 'x'.repeat(90) + '\n' + 'last-line\n'
    const src = {
      id: 't', status: 'running',
      totalStdoutChars: full.length,
      stdoutBuf: full.slice(-10), // 只留尾巴
      totalStderrChars: 0, stderrBuf: '',
    }
    const d = readTaskDelta(src, { stdout: 0, stderr: 0 })
    expect(d.gapStdoutChars).toBeGreaterThan(0)
  })

  it('游标落在窗口内时 gap 为 0', () => {
    const src = mk('a\nb\nc\n')
    const d1 = readTaskDelta(src, zeroCursor())
    const d2 = readTaskDelta(src, d1.nextCursor)
    expect(d2.gapStdoutChars).toBe(0)
  })
})

describe('task-delta / 限额', () => {
  it('行数限额：100 行只出 50，其余标记为延迟', () => {
    const lines = Array.from({ length: 100 }, (_, i) => `l${i}`).join('\n') + '\n'
    const d = readTaskDelta(mk(lines), zeroCursor(), { maxLinesPerBatch: 50 })
    expect(d.stdoutLines.length).toBe(50)
    expect(d.deferredLines).toBe(50)
  })

  it('限额后游标只推进到已出部分，下一批接得上', () => {
    const lines = Array.from({ length: 100 }, (_, i) => `l${i}`).join('\n') + '\n'
    const src = mk(lines)
    const d1 = readTaskDelta(src, zeroCursor(), { maxLinesPerBatch: 50 })
    const d2 = readTaskDelta(src, d1.nextCursor, { maxLinesPerBatch: 50 })
    expect(d2.stdoutLines[0]).toBe('l50')
    expect(d2.stdoutLines.length).toBe(50)
  })

  it('字符限额生效', () => {
    const lines = Array.from({ length: 10 }, () => 'X'.repeat(40)).join('\n') + '\n'
    const d = readTaskDelta(mk(lines), zeroCursor(), { maxLinesPerBatch: 100, maxCharsPerBatch: 100 })
    const chars = d.stdoutLines.reduce((a, l) => a + l.length + 1, 0)
    expect(chars).toBeLessThanOrEqual(100)
  })

  it('超长行被截断并计数', () => {
    const d = readTaskDelta(mk(`${'Z'.repeat(5000)}\n`), zeroCursor(), { maxLineChars: 100 })
    expect(d.stdoutLines[0]).toContain('[截断')
    expect(d.truncatedLines).toBe(1)
  })
})

describe('task-delta / 终态', () => {
  it('终态任务照常返回退出信息', () => {
    const src = { ...mk('done\n', '', 'completed'), exitedAt: '2026-12-01T00:00:00Z', exitCode: 0 }
    const d = readTaskDelta(src, zeroCursor())
    expect(d.status).toBe('completed')
    expect(d.exitCode).toBe(0)
    expect(d.exitedAt).toBe('2026-12-01T00:00:00Z')
  })

  it('空输出不抛，行数组为空', () => {
    const d = readTaskDelta(mk(''), zeroCursor())
    expect(d.stdoutLines).toEqual([])
    expect(d.nextCursor).toEqual({ stdout: 0, stderr: 0 })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
