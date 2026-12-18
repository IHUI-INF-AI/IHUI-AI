// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第二十三轮：证明参数组约束在**默认档（shadow）**下真的被记账。
 *
 * 上一轮把 `argGroups` 接进了校验器，但"能观测"只是设计意图 —— 影子档走的是
 * `buildShadowSchema`（`resolveSchemaOrThrow` 的一层投影），如果它没把 `argGroups`
 * 带过去，这条约束在生产里就永远是哑的。这四条测试把它钉死：
 *   ① 缺组 ⇒ `invalidRuns` +1、`byReason.missing_group` +1、`firstErrorField='(args)'`；
 *   ② 合规 ⇒ 不记违规；
 *   ③ off 档 ⇒ 一次都不判、不记账；
 *   ④ enforce 档 ⇒ 不进影子账（账在 enforce 那一栏单独立），不串账。
 *
 * 隐私口径同既有台账：只记字段名与类别，断言里刻意不碰 `expected` / `actual`。
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  resetToolArgShadowTelemetry,
  shadowValidateToolArguments,
  snapshotToolArgShadow,
  TOOL_ARG_VALIDATION_ENV,
} from '../src/tools/argument-validation-telemetry.js'
import { createFileEditTools } from '../src/tools/file-edit.js'
import type { Tool } from '../src/tools/index.js'

const edit_file: Tool = createFileEditTools({ workspacePath: process.cwd() }).find(
  (tool) => tool.name === 'edit_file',
)!

function bucket() {
  return snapshotToolArgShadow().tools.find((item) => item.tool === 'edit_file')
}

beforeEach(() => {
  process.env[TOOL_ARG_VALIDATION_ENV] = 'shadow'
  resetToolArgShadowTelemetry()
})

afterEach(() => {
  delete process.env[TOOL_ARG_VALIDATION_ENV]
  resetToolArgShadowTelemetry()
})

describe('shadow 档把 missing_group 记进台账', () => {
  it('缺组 ⇒ invalidRuns 与 byReason.missing_group 各 +1，首个错误字段是 (args)', () => {
    shadowValidateToolArguments(edit_file, { path: 'src/a.ts' })

    const b = bucket()
    expect(b).toBeDefined()
    expect(b!.shadowRuns).toBe(1)
    expect(b!.invalidRuns).toBe(1)
    expect(b!.errorCount).toBe(1)
    expect(b!.byReason.missing_group).toBe(1)
    expect(b!.firstErrorField).toBe('(args)')
  })

  it('合规的 search+replace ⇒ 记成通过，不记违规', () => {
    shadowValidateToolArguments(edit_file, { path: 'src/a.ts', search: 'old', replace: 'new' })

    const b = bucket()
    expect(b!.shadowRuns).toBe(1)
    expect(b!.invalidRuns).toBe(0)
    expect(b!.byReason.missing_group).toBeUndefined()
  })

  it('off 档 ⇒ 一次都不判、不记账', () => {
    process.env[TOOL_ARG_VALIDATION_ENV] = 'off'
    shadowValidateToolArguments(edit_file, { path: 'src/a.ts' })

    expect(bucket()).toBeUndefined()
    expect(snapshotToolArgShadow().totalShadowRuns).toBe(0)
  })

  it('enforce 档 ⇒ 不进影子账（不串账）', () => {
    process.env[TOOL_ARG_VALIDATION_ENV] = 'enforce'
    shadowValidateToolArguments(edit_file, { path: 'src/a.ts' })

    expect(bucket()).toBeUndefined()
    expect(snapshotToolArgShadow().enforceRequested).toBe(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
