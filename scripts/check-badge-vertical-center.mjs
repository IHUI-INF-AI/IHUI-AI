#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 徽章 / 小文字盒垂直居中守门(门 350,2026-12-15 立;同日扩为全项目文字盒)
 *
 * 背景(用户连续两次报「徽章文字偏上」,随后升级为「整个项目都不能有类似问题」):
 *   `flex items-center` 居中的是**文字行盒**,不是中文字形的墨迹中心。
 *   旧徽章用 `py-0.5 + leading-tight`(或 `leading-4`)时,行盒比 10–12px 字形高,
 *   中文墨迹中心天然比行盒中心高约 1px;放大字号/行高后肉眼就能看出偏上。
 *   2026-09-15 的全局 translate 补偿因为「整盒下推会把徽章压得偏下」把 flex 徽章豁免了,
 *   但豁免后各组件仍各写一套相对行高,于是同类问题在不同页面反复出现。
 *
 * 本门判**可机械判定**的四型:
 *   R1 横排徽章( flex + items-center + rounded + px + py + 小字号 )出现非 none 行高 ⇒ 红;
 *   R2 任意小字号圆角块( rounded + px + py + 小字号 )出现 `leading-tight` ⇒ 红;
 *   R3 文字 span 同时写 `transform: translateY(...)` ⇒ 红(会与全局 translate 叠加成 1px 偏移);
 *   R4 手写 `[&>span]:translate-y-[<数字>px]` ⇒ 红(位移量必须取 CSS 变量单一源)。
 *
 * 正确写法(三选一):
 *   - 直接用 @ihui/ui-react 的 `<Badge size="md">`(模型行/菜单行);
 *   - 或 `h-* + items-center + justify-center + leading-none + pt-px`(固定高度 + 顶部光学补偿);
 *   - 文字居中统一用 `<CenteredText>`(只输出 `data-text-vcenter`,位移由 tokens.css 单源提供)。
 *
 * 用法:
 *   node scripts/check-badge-vertical-center.mjs              # 判 HEAD 面(guardian 全量档)
 *   node scripts/check-badge-vertical-center.mjs --staged     # 判索引面(提交链)
 *   node scripts/check-badge-vertical-center.mjs --worktree   # 判工作区(仅人工)
 *   node scripts/check-badge-vertical-center.mjs --self-test  # 固定正反样本
 * 退出码:0 通过 / 1 发现违规 / 2 未判定或脚本异常
 * 紧急跳过:HUSKY_SKIP_BADGE_VERTICAL_CENTER=1 git commit ...
 */
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { selectFace } from './lib/face-reader.mjs'

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(SCRIPT_DIR, '..')
const TARGET_PATHS = ['apps/web/src', 'apps/web/app', 'packages/ui-react/src']
const SOURCE_EXT = /\.(tsx|ts)$/
const TEST_PATH = /(?:^|\/)(?:__tests__|tests|e2e)\/|\.(?:test|spec)\.(?:tsx|ts)$/

const BADGE_TEXT_RE = /text-size-(?:badge|caption)|text-xs|text-label/
const BADGE_BOX_RE = /rounded/
const BADGE_PAD_X_RE = /\bpx-/
const BADGE_PAD_Y_RE = /\bpy-/
const BADGE_FLEX_RE = /inline-flex|\bflex\b/
const LEADING_RE = /(?:^|\s)leading-(?!none(?:\s|$|['"`]))[^\s'"`]+/

/**
 * 纯判据:一行源码是否命中文字盒居中问题。
 * @param {string} line
 * @returns {Array<'R1'|'R2'|'R3'|'R4'>}
 */
export function badgeGeometryProblems(line) {
  const text = String(line)
  const problems = []

  // R1/R2:旧徽章几何(仅在同时具备小字号 + 圆角 + 横内距 + 纵内距时判)
  if (BADGE_TEXT_RE.test(text) && BADGE_BOX_RE.test(text) && BADGE_PAD_X_RE.test(text) && BADGE_PAD_Y_RE.test(text)) {
    if (BADGE_FLEX_RE.test(text) && /\bitems-center\b/.test(text) && LEADING_RE.test(text)) {
      problems.push('R1')
    }
    if (/leading-tight/.test(text)) problems.push('R2')
  }

  // R3:文字 span 再写 transform 位移,会与全局 translate 几何叠加(1.0px 双重补偿)。
  if (/<span\b/.test(text) && /transform:\s*['"]translateY\(/.test(text)) problems.push('R3')

  // R4:child-span 位移写成字面量,必须取 tokens.css 的 --text-vcenter-offset* 变量。
  if (/\[&>span\]:translate-y-\[[0-9.]+px\]/.test(text)) problems.push('R4')

  return [...new Set(problems)]
}

/**
 * 跳过注释行(整行注释/块注释续行),避免说明文字里的旧类名被误判。
 * @param {string} line
 * @returns {boolean}
 */
export function isCommentLine(line) {
  const t = String(line).trim()
  return t.startsWith('//') || t.startsWith('/*') || t.startsWith('*') || t.startsWith('*/')
}

/**
 * 解析 git grep 输出。HEAD 面带 `HEAD:` 前缀,索引/工作区面不带。
 * @param {string} stdout
 * @param {boolean} hasRevisionPrefix
 * @returns {Array<{ file: string, line: number, content: string }>}
 */
function parseGrep(stdout, hasRevisionPrefix) {
  const out = []
  for (const raw of String(stdout).split(/\r?\n/)) {
    if (!raw) continue
    const parts = raw.split(':')
    const offset = hasRevisionPrefix ? 1 : 0
    if (parts.length < offset + 4) continue
    const file = parts[offset]
    const line = Number(parts[offset + 1])
    const content = parts.slice(offset + 2).join(':')
    if (!Number.isFinite(line)) continue
    out.push({ file, line, content })
  }
  return out
}

/**
 * 用 git grep 取材,避免整仓 readFile;取含行高、行内位移或 transform 位移的行。
 * @param {'head'|'staged'|'worktree'} mode
 */
function loadCandidates(mode) {
  const args = [
    'grep',
    '-n',
    '-E',
    '-e',
    'leading-',
    '-e',
    'transform:.*translateY',
    '-e',
    '\\[&>span\\]:translate-y-\\[',
  ]
  if (mode === 'staged') args.push('--cached')
  if (mode === 'head') args.push('HEAD')
  args.push('--', ...TARGET_PATHS)
  const result = spawnSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    windowsHide: true,
  })
  if (result.status !== 0 && result.status !== 1) {
    throw new Error(
      `git grep 取材失败(mode=${mode}, status=${result.status}): ${result.stderr || result.error?.message || 'unknown'}`,
    )
  }
  return parseGrep(result.stdout, mode === 'head')
}

/** @param {'head'|'staged'|'worktree'} mode */
function run(mode) {
  const candidates = loadCandidates(mode)
  const violations = []
  for (const item of candidates) {
    if (!SOURCE_EXT.test(item.file)) continue
    if (TEST_PATH.test(item.file)) continue
    if (isCommentLine(item.content)) continue
    const problems = badgeGeometryProblems(item.content)
    if (problems.length > 0) violations.push({ ...item, problems })
  }
  if (violations.length === 0) {
    console.log(`OK: 徽章文字垂直居中守门(${mode} 面,候选 ${candidates.length} 行,违规 0)`)
    return 0
  }
  console.error(`❌ 徽章文字垂直居中守门失败:${violations.length} 处(mode=${mode})`)
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line} [${v.problems.join('+')}] ${v.content.trim()}`)
  }
  console.error('')
  console.error('修复:徽章改用 @ihui/ui-react 的 <Badge size="md">;')
  console.error(
    '      或 h-* + items-center + justify-center + leading-none + pt-px(固定高度 + 顶部光学补偿)。',
  )
  console.error('      文字居中统一用 <CenteredText>;不要写 transform: translateY,会与全局 translate 叠加。')
  console.error(
    '根因:flex 只居中行盒,中文字形墨迹比行盒高约 1px;位移量必须取 tokens.css 的单一变量。',
  )
  console.error('自检:node scripts/check-badge-vertical-center.mjs --self-test')
  console.error('紧急跳过:HUSKY_SKIP_BADGE_VERTICAL_CENTER=1 git commit ...')
  return 1
}

function selfTest() {
  const cases = [
    [
      'R1 leading-4',
      'inline-flex items-center rounded px-2 py-0.5 text-size-badge leading-4',
      ['R1'],
    ],
    [
      'R1 leading-relaxed',
      'flex items-center rounded-md px-2 py-1 text-size-caption leading-relaxed',
      ['R1'],
    ],
    ['R2 leading-tight', 'rounded-md px-1.5 py-0.5 text-size-caption leading-tight', ['R2']],
    [
      'R1 text-label leading-tight',
      'inline-flex items-center rounded px-2 py-0.5 text-label leading-tight',
      ['R1', 'R2'],
    ],
    [
      'R1+R2',
      'inline-flex items-center rounded px-2 py-0.5 text-size-badge leading-tight',
      ['R1', 'R2'],
    ],
    [
      'good Badge md',
      'inline-flex h-6 items-center justify-center rounded-md px-2 pt-0.5 text-label leading-none',
      [],
    ],
    [
      'good height+pt',
      'inline-flex h-5 items-center rounded px-1.5 pt-px text-size-badge leading-none',
      [],
    ],
    ['text-xs no leading passes', 'inline-flex items-center rounded px-2 py-0.5 text-xs', []],
    ['text panel not badge', 'rounded-md px-2 py-2 text-size-caption leading-relaxed', []],
    ['no padding', 'inline-flex items-center rounded px-2 text-size-badge leading-4', []],
    [
      'R3 transform double',
      "<span style={{ transform: 'translateY(0.3px)' }}>文字</span>",
      ['R3'],
    ],
    [
      'R4 hardcoded child offset',
      '<div className="flex [&>span]:translate-y-[0.5px]">文字</div>',
      ['R4'],
    ],
    [
      'R4 variable passes',
      '<div className="flex [&>span]:translate-y-[var(--text-vcenter-offset)]">文字</div>',
      [],
    ],
  ]
  let failed = 0
  for (const [name, line, expected] of cases) {
    const actual = badgeGeometryProblems(line)
    const ok = JSON.stringify(actual) === JSON.stringify(expected)
    if (!ok) {
      failed += 1
      console.error(
        `  ❌ ${name}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
      )
    }
  }
  if (failed > 0) {
    console.error(`self-test FAILED: ${failed}/${cases.length}`)
    return 1
  }
  console.log(`OK: self-test ${cases.length} 个正反样本`)
  return 0
}

function parseMode(argv) {
  // 判面统一走 face-reader 的入口(守门 312 R1):手写 --staged/--worktree 判定会绕过
  // 门体同代自检,直跑时那道自检就整条消失。互斥关系与默认面由 selectFace 一处裁定。
  const { face, error } = selectFace({
    staged: argv.includes('--staged'),
    worktree: argv.includes('--worktree'),
    def: 'head',
  })
  if (error) throw new Error(error)
  return face
}

function main() {
  const argv = process.argv.slice(2)
  try {
    if (argv.includes('--self-test')) return selfTest()
    return run(parseMode(argv))
  } catch (error) {
    console.error(
      `❌ 徽章文字垂直居中守门未判定:${error instanceof Error ? error.message : String(error)}`,
    )
    return 2
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
