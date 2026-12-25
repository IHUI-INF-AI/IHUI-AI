#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * check-money-number-single-source.mjs — 金额数字动效唯一实现与金色高亮语义守门。
 *
 * 李总 2026-12-24 定规：
 * - 全项目金额数字动效只能有「共享 spec + 每端一个原生实现」这一套，不得另写 RollingBalanceText
 *   或第二套滚数字/扫金实现；
 * - 金色高亮只允许涉钱语义（tone="money"），默认 neutral 不扫金；组件不得接受外部任意高亮色；
 * - 唯一规范源：packages/shared/src/ui/money-number-spec.ts；
 *   唯一 RN 实现：packages/app/src/components/MoneyNumberText.tsx；
 *   唯一 Web 实现：apps/web/src/components/common/MoneyNumberText.tsx。
 *
 * 用法：node scripts/check-money-number-single-source.mjs [--staged]
 */

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const ROOT = process.cwd()
const SPEC = 'packages/shared/src/ui/money-number-spec.ts'
const RN_IMPL = 'packages/app/src/components/MoneyNumberText.tsx'
const WEB_IMPL = 'apps/web/src/components/common/MoneyNumberText.tsx'
const WEB_LEGACY_WRAPPER = 'apps/web/src/components/common/AnimatedNumber.tsx'
const IMPLS = new Set([RN_IMPL, WEB_IMPL])

const SCAN_ROOTS = [
  'apps/mobile-rn/src',
  'apps/web/app',
  'apps/web/src',
  'packages/app/src',
  'packages/shared/src',
  'packages/ui-react/src',
]
const EXCLUDE_DIR = new Set([
  'node_modules',
  '__tests__',
  'tests',
  'dist',
  '.next',
  'android',
  'ios',
  '.turbo',
])

function toPosix(p) {
  return p.split(sep).join('/')
}

function walk(dir, out) {
  let entries
  try {
    entries = readdirSync(dir)
  } catch {
    return
  }
  for (const name of entries) {
    if (EXCLUDE_DIR.has(name) || name.includes('.test.') || name.startsWith('.')) continue
    const full = join(dir, name)
    let st
    try {
      st = statSync(full)
    } catch {
      continue
    }
    if (st.isDirectory()) walk(full, out)
    else if (/\.(ts|tsx)$/.test(name)) out.push(full)
  }
}

const violations = []
const files = []
for (const root of SCAN_ROOTS) walk(join(ROOT, root), files)

for (const full of files) {
  const rel = toPosix(relative(ROOT, full))
  const src = readFileSync(full, 'utf8')
  if (/RollingBalanceText/.test(rel)) {
    violations.push(`${rel}: 存在旧版 RollingBalanceText，必须删除并改用统一 MoneyNumberText`)
  }
  if (
    rel !== SPEC &&
    /function\s+(rollSequence|canRollDigitByDigit)\b|const\s+ENTER_MS\s*=\s*800\b/.test(src)
  ) {
    violations.push(`${rel}: 发现第二套滚数字实现，动效规则必须只住 ${SPEC}`)
  }
  if (!IMPLS.has(rel) && /(?:export\s+)?(?:function|const)\s+MoneyNumberText\b/.test(src)) {
    violations.push(
      `${rel}: 发现第二份 MoneyNumberText 定义，两端实现只能是 ${RN_IMPL} / ${WEB_IMPL}`,
    )
  }
  const codeOnly = src.replace(/(['"`])(?:\\.|(?!\1)[^\\])*\1/gs, "''")
  if (!IMPLS.has(rel) && /\bstartHighlight\b|\bhighlightColor\b/.test(codeOnly)) {
    violations.push(`${rel}: 金色高亮逻辑只允许住在金额数字唯一实现，禁止在业务侧另写扫金`)
  }
  if (rel === WEB_LEGACY_WRAPPER && !/MoneyNumberText/.test(src)) {
    violations.push(`${rel}: 旧计数器必须委托 Web 唯一实现 MoneyNumberText，禁止保留第二套数字动画`)
  }
}

try {
  const spec = readFileSync(join(ROOT, SPEC), 'utf8')
  if (!/export const MONEY_NUMBER_SPEC\b/.test(spec)) {
    violations.push(`${SPEC}: 缺少 MONEY_NUMBER_SPEC 唯一时长/曲线规范导出`)
  }
  if (!/export function moneyNumberHighlightEnabled/.test(spec)) {
    violations.push(`${SPEC}: 缺少 moneyNumberHighlightEnabled 唯一语义判据`)
  }
  const impl = readFileSync(join(ROOT, RN_IMPL), 'utf8')
  if (
    !/moneyNumberHighlightEnabled\(tone\)/.test(impl) ||
    !/if\s*\(!highlightEnabled\)\s*return/.test(impl)
  ) {
    violations.push(
      `${RN_IMPL}: 必须用 moneyNumberHighlightEnabled(tone) 门控金色高亮（默认 neutral）`,
    )
  }
  if (!/MONEY_NUMBER_SPEC\.enterMs/.test(impl) || !/MONEY_NUMBER_SPEC\.rollMs/.test(impl)) {
    violations.push(`${RN_IMPL}: 必须从共享规范读取入场/滚动时长，禁止硬编码第二份时长`)
  }
  if (
    /highlightColor\s*:/.test(
      impl.match(/export interface MoneyNumberTextProps[\s\S]*?\n\}/)?.[0] ?? '',
    )
  ) {
    violations.push(
      `${RN_IMPL}: 不得对外暴露 highlightColor 任意色参数，金色只能由 tone="money" 启用`,
    )
  }
  if (!/@ihui\/shared\/ui\/money-number-spec/.test(impl)) {
    violations.push(`${RN_IMPL}: 必须复用共享规范 ${SPEC}`)
  }
  const webImpl = readFileSync(join(ROOT, WEB_IMPL), 'utf8')
  if (
    !/moneyNumberHighlightEnabled\(tone\)/.test(webImpl) ||
    !/@ihui\/shared\/ui\/money-number-spec/.test(webImpl)
  ) {
    violations.push(
      `${WEB_IMPL}: 必须复用共享规范 ${SPEC} 并用 moneyNumberHighlightEnabled(tone) 门控金色高亮`,
    )
  }
  if (!/MONEY_NUMBER_SPEC\.enterMs/.test(webImpl) || !/MONEY_NUMBER_SPEC\.rollMs/.test(webImpl)) {
    violations.push(`${WEB_IMPL}: 必须从共享规范读取入场/滚动时长，禁止硬编码第二份时长`)
  }
  if (
    /highlightColor\s*:/.test(
      webImpl.match(/export interface MoneyNumberTextProps[\s\S]*?\n\}/)?.[0] ?? '',
    )
  ) {
    violations.push(
      `${WEB_IMPL}: 不得对外暴露 highlightColor 任意色参数，金色只能由 tone="money" 启用`,
    )
  }
} catch (err) {
  violations.push(`未判定：缺少唯一实现/规范文件（${SPEC} 或 ${RN_IMPL}）：${err?.message ?? err}`)
}

if (violations.length) {
  console.error('❌ 金额数字动效单一来源/金色高亮语义守门未通过：')
  for (const v of violations) console.error(`   - ${v}`)
  process.exit(1)
}

console.log(
  `✅ 金额数字动效单一来源守门通过（扫描 ${files.length} 个源文件；规范 ${SPEC}，RN 实现 ${RN_IMPL}，Web 实现 ${WEB_IMPL}）`,
)
