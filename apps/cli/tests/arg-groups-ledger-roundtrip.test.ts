// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第二十四轮：`missing_group` 在**落盘台账**里必须活着。
 *
 * 第二十三轮证明了"影子档记账看得见"——但那只到进程内快照为止。真正拿来排期的出口是
 * `argument-validation-report.ts` 的 JSONL 台账 + 聚合器,而它的 reason 白名单
 * (`REASONS`)是第二十二轮之前立的,不含 `missing_group`。于是链条断在最后一步:
 *
 *   写侧 `recordOne` 原样落 `reason: 'missing_group'`  ⇒ 行确实写进文件;
 *   读侧 `parseRecordLine` 过 `isArgRejectionReason` 白名单 ⇒ 整行判为坏行丢掉;
 *   聚合侧拿不到 ⇒ 报告说"没有记录",而人明明漏了组。
 *
 * 还有两处连带失真(都在 `recordOne`):
 *   `observed` 把 `'none-of-groups-satisfied'` 折成 `'string'`(JS 类型口径套不上组约束);
 *   `expected` 把 `argGroups.hint` 整句中文原样落账(台账该只有形态,不是提示词)。
 *
 * 这六条钉住的是"漏组能被落盘、读回、聚合成可排期的一行"这条闭环。
 * 判据同既有台账:只留形态与类别,不留任何入参值。
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  aggregateArgRejections,
  appendArgRejectionLedger,
  readArgLedger,
  recordsForValidation,
  recordsFromSnapshot,
  TOOL_ARG_LEDGER_ENV,
} from '../src/tools/argument-validation-report.js'
import { resolveSchemaOrThrow, validateToolArguments } from '../src/tools/argument-validator.js'
import { createFileEditTools } from '../src/tools/file-edit.js'
import type { Tool } from '../src/tools/index.js'

const edit_file: Tool = createFileEditTools({ workspacePath: process.cwd() }).find(
  (tool) => tool.name === 'edit_file',
)!
const schema = resolveSchemaOrThrow(edit_file)

/** 只给 path ⇒ 一个组都没凑齐。 */
const MISSING = { path: 'src/a.ts' }
/** 走 search+replace 那一组 ⇒ 合规。 */
const GOOD = { path: 'src/a.ts', search: 'old', replace: 'new' }

function recordsOf(args: Record<string, unknown>) {
  const result = validateToolArguments(args, schema)
  return recordsForValidation(schema, args, result)
}

afterEach(() => {
  delete process.env[TOOL_ARG_LEDGER_ENV]
})

describe('missing_group 进落盘台账', () => {
  it('缺组记录：字段是 (args)、形态是 no-group、期望折成 groups(count=1)', () => {
    const records = recordsOf(MISSING)
    const rec = records.find((r) => r.reason === 'missing_group')

    expect(rec).toBeDefined()
    expect(rec!.field).toBe('(args)')
    // 不是 'string'：组约束不是 JS 类型，套类型形态会把"取舍没讲清"报成"类型不符"
    expect(rec!.observed).toBe('no-group')
    // 不是 argGroups.hint 整句中文：台账只留形态，prompt 文本不进账
    expect(rec!.expected).toBe('groups(count=1)')
  })

  it('写成 JSONL 再读回：不落坏行，reason 原样是 missing_group', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ihui-arg-groups-'))
    const file = join(dir, 'ledger.jsonl')
    try {
      const records = recordsOf(MISSING)
      writeFileSync(file, `${records.map((r) => JSON.stringify(r)).join('\n')}\n`, 'utf-8')
      const read = readArgLedger(file)

      expect(read.missing).toBe(false)
      expect(read.malformedLines).toBe(0)
      expect(read.records.some((r) => r.reason === 'missing_group')).toBe(true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('端到端：开关打开真的落盘，读回来还是 missing_group', () => {
    const repoRoot = resolve(process.cwd(), '../..')
    const rel = `.ihui-agent/tmp/arg-groups-roundtrip-${process.pid}.jsonl`
    const abs = resolve(repoRoot, rel)
    const result = validateToolArguments(MISSING, schema)
    try {
      const out = appendArgRejectionLedger(schema, MISSING, result, {
        [TOOL_ARG_LEDGER_ENV]: rel,
      })
      expect(out.skippedReason).toBeNull()
      expect(out.appended).toBe(1)

      const read = readArgLedger(abs)
      expect(read.malformedLines).toBe(0)
      expect(read.records[0]?.reason).toBe('missing_group')
    } finally {
      rmSync(abs, { force: true })
    }
  })

  it('聚合：reasons 里有 missing_group 计数，结论指向描述面而不是类型标注', () => {
    const rec = recordsOf(MISSING).find((r) => r.reason === 'missing_group')!
    const agg = aggregateArgRejections([rec, rec, rec], {})
    const row = agg.rows.find((r) => r.tool === 'edit_file')!

    expect(row.reasons.missing_group).toBe(3)
    expect(row.verdict).toBe('description-suspect')
    expect(row.clue).toContain('group')
    // 落到类型那套说辞就说明分支没写，等于把组约束报成类型错
    expect(row.clue).not.toContain('type annotation')
  })

  it('快照投影：byReason 的 top 是 missing_group 时保留类别，不改写成 type_mismatch', () => {
    const out = recordsFromSnapshot({
      tools: [
        {
          tool: 'edit_file',
          shadowRuns: 3,
          invalidRuns: 3,
          errorCount: 3,
          byReason: { missing_group: 3 },
          firstErrorField: '(args)',
          validatorThrew: 0,
          undeterminedRequired: 0,
        },
      ],
      totalShadowRuns: 3,
    })

    expect(out.malformed).toBe(false)
    expect(out.records[0]?.reason).toBe('missing_group')
    expect(out.excludedTools).toEqual([])
  })

  it('合规调用一条都不记（不把通过写进拒判台账）', () => {
    expect(recordsOf(GOOD)).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
