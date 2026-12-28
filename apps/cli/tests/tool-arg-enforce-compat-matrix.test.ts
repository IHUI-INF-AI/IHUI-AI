// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第十九轮：enforce 档的兼容性矩阵。
 *
 * 背景：`IHUI_TOOL_ARG_VALIDATION` 默认是 `shadow`（只记账不拦）。要不要切 `enforce`，
 * 取决于"模型常见的宽松形态会不会被误拒"。这份矩阵不猜，逐格实测。
 *
 * 七种形态 × 六枚真实工具：
 *   ① 正确参数
 *   ② 可选字段省略
 *   ③ number 位传字符串（靠 coercion）
 *   ④ 可选字段传 null（按"等同缺席"放行）
 *   ⑤ 多传一个未声明字段（默认忽略；闭集声明才拒）
 *   ⑥ 必填位传 null / 缺失（必须拒）
 *   ⑦ string 位传数字（coercion 会 String() 归一，实测放行）
 */
import { describe, expect, it } from 'vitest'

import { resolveSchemaOrThrow, validateToolArguments } from '../src/tools/argument-validator.js'
import { glob, grep, read_file, run_command } from '../src/tools/builtins.js'
import { createFileEditTools } from '../src/tools/file-edit.js'
import { GIT_TOOLS } from '../src/tools/git.js'
import type { Tool } from '../src/tools/index.js'

const FILE_TOOLS = createFileEditTools({ workspacePath: process.cwd() })
const write_file = FILE_TOOLS.find((t) => t.name === 'write_file')!
const git_commit = GIT_TOOLS.find((t) => t.name === 'git_commit')!

const TOOLS: Tool[] = [read_file, run_command, grep, glob, git_commit, write_file]

function check(toolName: string, args: Record<string, unknown>) {
  const tool = TOOLS.find((t) => t.name === toolName)
  if (!tool) throw new Error(`未找到工具 ${toolName}`)
  const { valid, errors } = validateToolArguments(args, resolveSchemaOrThrow(tool))
  return { valid, reasons: errors.map((e) => `${e.field}:${e.reason}`) }
}

interface Cell {
  tool: string
  label: string
  args: Record<string, unknown>
  /** 期望（true = 应放行，false = 应拒绝） */
  allow: boolean
}

const MATRIX: Cell[] = [
  // ① 正确参数：全部应放行
  { tool: 'read_file', label: '正确', args: { path: 'src/index.ts' }, allow: true },
  { tool: 'run_command', label: '正确', args: { command: 'pnpm test' }, allow: true },
  { tool: 'grep', label: '正确', args: { pattern: 'retry', path: 'src' }, allow: true },
  { tool: 'glob', label: '正确', args: { pattern: '**/*.ts' }, allow: true },
  { tool: 'git_commit', label: '正确', args: { message: 'fix: 登录态' }, allow: true },
  { tool: 'write_file', label: '正确', args: { path: 'docs/a.md', content: 'x' }, allow: true },

  // ② 可选字段省略：全部应放行
  { tool: 'read_file', label: '可选省略', args: { path: 'a.ts' }, allow: true },
  { tool: 'run_command', label: '可选省略', args: { command: 'ls' }, allow: true },
  { tool: 'grep', label: '可选省略', args: { pattern: 'x' }, allow: true },

  // ③ number 位传字符串：靠 coercion，应放行
  { tool: 'read_file', label: 'number传字符串', args: { path: 'a.ts', limit: '10' }, allow: true },
  { tool: 'run_command', label: 'number传字符串', args: { command: 'ls', timeout_ms: '30000' }, allow: true },

  // ④ 可选字段传 null：按"等同缺席"应放行
  { tool: 'read_file', label: '可选传null', args: { path: 'a.ts', limit: null }, allow: true },
  { tool: 'grep', label: '可选传null', args: { pattern: 'x', path: null }, allow: true },

  // ⑤ 多传未声明字段：默认忽略（应放行）
  { tool: 'read_file', label: '多传字段', args: { path: 'a.ts', foo: 1 }, allow: true },
  { tool: 'run_command', label: '多传字段', args: { command: 'ls', foo: 1 }, allow: true },
  { tool: 'grep', label: '多传字段', args: { pattern: 'x', foo: 1 }, allow: true },
  { tool: 'git_commit', label: '多传字段', args: { message: 'x', foo: 1 }, allow: true },

  // ⑥ 必填为 null / 缺失：必须拒
  { tool: 'read_file', label: '必填传null', args: { path: null }, allow: false },
  { tool: 'run_command', label: '必填传null', args: { command: null }, allow: false },
  { tool: 'grep', label: '必填缺失', args: { path: 'src' }, allow: false },

  // ⑦ string 位传数字：coercion 会 String() 归一 —— 实测**放行**（容错设计，不是误伤）
  { tool: 'read_file', label: 'string位传数字', args: { path: 123 }, allow: true },
]

describe('enforce 兼容性矩阵', () => {
  for (const cell of MATRIX) {
    it(`${cell.tool} / ${cell.label} ⇒ ${cell.allow ? '放行' : '拒绝'}`, () => {
      const out = check(cell.tool, cell.args)
      expect(out.valid, `${cell.tool} ${cell.label} reasons=${out.reasons.join(',')}`).toBe(cell.allow)
    })
  }
})

describe('write_file 的闭集声明是否传导到校验器', () => {
  it('strictSchema 工具多传未声明字段：实测放行（strictSchema 只作用于 provider 渲染面）', () => {
    const out = check('write_file', { path: 'a.md', content: 'x', foo: 1 })
    expect(out).toEqual({ valid: true, reasons: [] })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
