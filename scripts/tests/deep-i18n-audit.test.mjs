// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

/**
 * deep-i18n-audit.mjs 回归测试：
 *   1) 只读聚合正式门禁，不再维护 OpenCC/词表/长度等第二套启发式规则；
 *   2) 覆盖七端 × ja/ko/zh-TW 残留扫描、三端破碎英文与五项全局正式门禁，脚本全部真实存在；
 *   3) 旧 fix-i18n-deep.mjs 已退役为 exit 2 兼容占位，不得读写语言包；
 *   4) 报告结构把失败归到 official:<checkId>，全部通过时 0 问题。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { VALID_TARGETS } from '../lib/i18n-sync-core.mjs'
import { buildChecks, buildReport } from '../deep-i18n-audit.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SCRIPTS_DIR = path.resolve(HERE, '..')

test('正式门禁聚合清单覆盖七端三语残留与全局门禁，脚本真实存在且编号唯一', () => {
  const checks = buildChecks()
  const expectedTotal = 5 + VALID_TARGETS.length * 3 + 3
  assert.equal(checks.length, expectedTotal)

  const ids = checks.map((item) => item.id)
  assert.equal(new Set(ids).size, ids.length, '检查编号必须唯一')

  for (const target of VALID_TARGETS) {
    for (const locale of ['ja', 'ko', 'zh-TW']) {
      const check = checks.find((item) => item.id === `residue-${locale}-${target}`)
      assert.ok(check, `缺少 ${locale}/${target} 残留检查`)
      assert.equal(check.script, 'scan-i18n-zh-residue.mjs')
      assert.deepEqual(check.args, [locale, `--target=${target}`])
    }
  }
  for (const target of ['web', 'extension', 'shared']) {
    const check = checks.find((item) => item.id === `broken-en-${target}`)
    assert.ok(check, `缺少 ${target} 破碎英文检查`)
    assert.equal(check.script, 'check-i18n-broken-en.mjs')
    assert.deepEqual(check.args, [`--target=${target}`])
  }
  for (const id of ['verify-i18n', 'icu-syntax', 'glossary', 'parity', 'pending']) {
    assert.ok(checks.some((item) => item.id === id), `缺少全局门禁 ${id}`)
  }

  for (const check of checks) {
    assert.ok(
      fs.existsSync(path.join(SCRIPTS_DIR, check.script)),
      `聚合的正式门禁脚本不存在：${check.script}`,
    )
  }
})

test('审计脚本不复制启发式规则，不引入 OpenCC 或语言包读写修复逻辑', () => {
  const src = fs.readFileSync(path.join(SCRIPTS_DIR, 'deep-i18n-audit.mjs'), 'utf8')
  assert.doesNotMatch(src, /from\s+['"]opencc(?:-js)?['"]/)
  assert.doesNotMatch(src, /ZH_TW_VOCAB|TW_VOCAB|TRAD_TO_SIMP|REPLACEMENTS|TERM_PATTERNS/)
  assert.doesNotMatch(src, /fix-i18n-deep\.mjs['"]\s*\)/)
  assert.match(src, /spawnSync\(process\.execPath/)
  assert.match(src, /VALID_TARGETS/)
})

test('旧 fix-i18n-deep.mjs 已退役为 exit 2 兼容占位，不读写语言包', () => {
  const src = fs.readFileSync(path.join(SCRIPTS_DIR, 'fix-i18n-deep.mjs'), 'utf8')
  assert.match(src, /process\.exit\(2\)/)
  assert.match(src, /已退役/)
  assert.doesNotMatch(src, /from\s+['"]node:fs['"]/)
  assert.doesNotMatch(src, /writeFileSync|readFileSync|atomicWriteFileSync|acquireI18nWriteLock/)
  assert.doesNotMatch(src, /opencc-js|OpenCC\s*\.|convertToTraditional/)
})

test('报告把失败归到 official:<checkId>，全部通过时为 0 问题', () => {
  const sample = buildChecks().slice(0, 2).map((check, index) => ({
    ...check,
    ok: index === 0,
    exitCode: index === 0 ? 0 : 1,
    durationMs: 1,
    output: index === 0 ? 'ok' : 'failed detail',
  }))

  const failed = buildReport(sample)
  assert.equal(failed.schemaVersion, 2)
  assert.equal(failed.mode, 'official-gates')
  assert.equal(failed.totalIssues, 1)
  assert.deepEqual(Object.keys(failed.byRule), ['official:icu-syntax'])
  assert.equal(failed.issues[0].rule, 'official:icu-syntax')
  assert.match(failed.issues[0].current, /failed detail/)

  const passed = buildReport(sample.map((item) => ({ ...item, ok: true, exitCode: 0 })))
  assert.equal(passed.totalIssues, 0)
  assert.deepEqual(passed.byRule, {})
  assert.deepEqual(passed.issues, [])
})