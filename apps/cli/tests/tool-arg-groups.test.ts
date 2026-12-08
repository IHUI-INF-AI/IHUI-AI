// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第二十二轮：参数组约束（`Tool.argGroups`）。
 *
 * 要钉住四件事：
 *   ① `edit_file` 只给 path 时**在进工具之前**就被判违规（执行期 523 行原本也会报，
 *      但那要等权限检查、读基线、拍快照都做完，代价是一次快照 + 一次权限往返）；
 *   ② 空串算"在场"——`replace: ""` 是合法的删除动作，不能判成漏组；
 *   ③ `null` 算缺席，与"可选字段传 null 等同缺席"同一条规则；
 *   ④ 组约束与 required 是**收集式同一次返回**，模型一次能看全「缺 path、组也没凑齐」。
 */
import { describe, expect, it } from 'vitest'

import { resolveSchemaOrThrow, validateToolArguments } from '../src/tools/argument-validator.js'
import { read_file } from '../src/tools/builtins.js'
import { createFileEditTools } from '../src/tools/file-edit.js'
import type { Tool } from '../src/tools/index.js'

const FILE_TOOLS = createFileEditTools({ workspacePath: process.cwd() })
const edit_file = FILE_TOOLS.find((tool) => tool.name === 'edit_file')!

function check(tool: Tool, args: Record<string, unknown>) {
  return validateToolArguments(args, resolveSchemaOrThrow(tool))
}

function reasons(tool: Tool, args: Record<string, unknown>): string[] {
  return check(tool, args).errors.map((error) => `${error.field}:${error.reason}`)
}

describe('edit_file 的 search+replace / patch 二选一', () => {
  it('只给 path ⇒ missing_group（不用等到执行期才报）', () => {
    const result = check(edit_file, { path: 'src/a.ts' })
    expect(result.valid).toBe(false)
    expect(result.errors).toHaveLength(1)
    expect(result.errors[0].field).toBe('(args)')
    expect(result.errors[0].reason).toBe('missing_group')
    expect(result.errors[0].expected).toContain('search+replace')
    expect(result.errors[0].expected).toContain('patch')
  })

  it('search + replace ⇒ 通过', () => {
    expect(check(edit_file, { path: 'src/a.ts', search: 'old', replace: 'new' }).valid).toBe(true)
  })

  it('只给 patch ⇒ 通过', () => {
    expect(check(edit_file, { path: 'src/a.ts', patch: '<<<<<<< SEARCH\nold\n=======\nnew\n>>>>>>> REPLACE' }).valid).toBe(true)
  })

  it('只给 search、缺 replace ⇒ missing_group', () => {
    expect(reasons(edit_file, { path: 'src/a.ts', search: 'old' })).toEqual(['(args):missing_group'])
  })

  it('只给 replace、缺 search ⇒ missing_group', () => {
    expect(reasons(edit_file, { path: 'src/a.ts', replace: 'new' })).toEqual(['(args):missing_group'])
  })

  it('replace 是空串（删除动作）⇒ 通过，空串算"在场"', () => {
    expect(check(edit_file, { path: 'src/a.ts', search: 'old', replace: '' }).valid).toBe(true)
  })

  it('replace 是 null ⇒ 算缺席（与"可选字段传 null 等同缺席"同一条规则）', () => {
    expect(reasons(edit_file, { path: 'src/a.ts', search: 'old', replace: null })).toEqual(['(args):missing_group'])
  })

  it('连 path 都没有 ⇒ required 与组约束一次返回（收集式，不遇首错即停）', () => {
    expect(reasons(edit_file, {})).toEqual(['path:missing_required', '(args):missing_group'])
  })
})

describe('没有声明 argGroups 的工具不受影响', () => {
  it('read_file 只给 path 仍是通过（组约束是逐工具声明，不是全局规则）', () => {
    expect(check(read_file, { path: 'src/a.ts' }).valid).toBe(true)
  })

  it('schema 里没有 argGroups 时 runValidation 不进第 4 步', () => {
    expect(resolveSchemaOrThrow(read_file).argGroups).toBeUndefined()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
