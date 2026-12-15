#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- CLI 工具,需 console 输出对账报告 */

/**
 * check-rn-page-spacing-roles.mjs — RN 页面容器「上下间距唯一角色」守门(2026-12-16 立)
 *
 * 立因(李总原话):「rn端为什么所有页面的容器上下间距数值乱七八糟各种数值呢?
 * 数值不是项目统一且唯一的数值吗?不能直接引用同一个token 改一个数全局都变吗?」
 *
 * 实测(2026-12-16 00:10):
 *   · 水平留白 2026-12-14 已收口(pagePadX 角色 28 处消费);
 *   · 垂直方向没有归属:顶部呼吸硬编码 `rnSpacing.xl`、底部各屏自写 24/32/40/48/96 五派;
 *   · `rnSpacingFor.pageBottom` 角色定义了却 0 消费(注释指向的 page-spec 文件不存在)。
 *
 * 判据(全部天然为绿、不需要基线,改完即恒绿;任何一条红了都说明回潮):
 *   R1 骨架消费:PageFrame.tsx 必须消费 `rnSpacingFor.pagePadTop` 与 `rnSpacingFor.pageBottom`,
 *      且不得写 `const headerGap = rnSpacing.`(防回潮成硬编码档位 —— 那会让「改一个数」失效)。
 *   R2 角色有消费:pagePadX / pagePadTop / pageBottom 三个页面级角色在 RN 三包生产代码
 *      各有 ≥1 处 `rnSpacingFor.<role>` 消费(防角色被删或断线成死代码)。
 *   R3 页面级 3xl 清零:*Screen.tsx 里页面级容器(body/list/content/container/scrollContent/scroll)
 *      同行不得再有 `paddingBottom: rnSpacing['3xl']` —— 一律引用 `rnSpacingFor.pageBottom`。
 *   R4 档位存在:SPACING_STEPS 必须仍含 xl 与 3xl(角色 pagePadTop/pageBottom 的落点档,
 *      删档会让角色解析成 undefined 且不报错 —— 2026-12-16 实测 dist 未重建时正是这种静默 undefined)。
 *
 * 取材面:默认工作树(本地自检);`--staged` 判索引面(提交链);`--self-test` 内置正反样本。
 * 应急:HUSKY_SKIP_RN_PAGE_SPACING_ROLES=1(判据误报时用,须在提交信息写定向说明)。
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..')
const STAGED = process.argv.includes('--staged')
const SELF_TEST = process.argv.includes('--self-test')

/** 页面级容器键:同行出现即视为「页面容器」样式块(与 2026-12-16 批量收敛口径一致)。 */
const PAGE_KEYS = /(body|list|content|container|scrollContent|scroll)\s*:\s*\{/
/** 角色唯一落点档(与 spacing.ts 的 pagePadTop/pageBottom 取值同步)。 */
const ROLE_STEPS = { pagePadTop: 'xl', pageBottom: '3xl', pagePadX: 'lg' }
/** RN 三包生产代码根(角色消费统计面)。 */
const RN_ROOTS = ['apps/mobile-rn/src', 'packages/app/src', 'packages/ui-native/src']

function readFace(relPath) {
  if (STAGED) {
    try {
      return execFileSync('git', ['show', `:${relPath}`], { cwd: ROOT, encoding: 'utf8' })
    } catch {
      return null // 索引里没有该文件(新增/删除),按缺省处理
    }
  }
  try {
    return readFileSync(join(ROOT, relPath), 'utf8')
  } catch {
    return null
  }
}

function walk(dirAbs, out = []) {
  let entries
  try {
    entries = readdirSync(dirAbs, { withFileTypes: true })
  } catch {
    return out
  }
  for (const e of entries) {
    const p = join(dirAbs, e.name)
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name === '__tests__' || e.name === 'tests') continue
      walk(p, out)
    } else if (/\.(tsx?|jsx?)$/.test(e.name) && !/\.test\./.test(e.name)) {
      out.push(p)
    }
  }
  return out
}

/** R3:在给定源码里找页面级留白违规行号。
 * 2026-12-16 扩档:原只判 3xl;李总定案「一个数管全站」后 4xl(40)/2xl(24) 一并清零,
 * 只保留 96(6xl+3xl 相加,TabBar 遮挡预留)与局部卡片间距。
 * 判据两层:① 同行出现页面级容器名;② 容器名在上一行时向上回溯最近一层容器定义。 */
const DRIFT_STEPS = /paddingBottom:\s*rnSpacing\[['"](3xl|4xl|2xl)['"]\]/
const PAGE_NAME_EXACT = /^(body|content|scroll|container|scrollContent|listContent|listBody|bodyContent|list|bodyScroll)$/
const CONTAINER_DEF = /^\s*([A-Za-z_$][\w$]*)\s*:\s*\{/

export function pageLevel3xlViolations(source) {
  const hits = []
  const lines = source.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    if (!DRIFT_STEPS.test(lines[i])) continue
    if (PAGE_KEYS.test(lines[i])) {
      hits.push(i + 1)
      continue
    }
    let owner = null
    for (let j = i - 1; j >= Math.max(0, i - 12); j--) {
      const m = lines[j].match(CONTAINER_DEF)
      if (m) {
        owner = m[1]
        break
      }
      if (/^\s*\},?\s*$/.test(lines[j])) break
    }
    if (owner && PAGE_NAME_EXACT.test(owner)) hits.push(i + 1)
  }
  return hits
}

function runSelfTest() {
  const bad = "  body: { paddingBottom: rnSpacing['3xl'] },\n"
  const bad4 = "  scroll: {\n    paddingBottom: rnSpacing['4xl'],\n  },\n"
  const bad2 = "  body: { paddingBottom: rnSpacing['2xl'] },\n"
  const local = "  card: {\n    paddingBottom: rnSpacing['2xl'],\n  },\n"
  const good = '  body: { paddingBottom: rnSpacingFor.pageBottom },\n'
  const ok =
    pageLevel3xlViolations(bad).length === 1 &&
    pageLevel3xlViolations(bad4).length === 1 &&
    pageLevel3xlViolations(bad2).length === 1 &&
    pageLevel3xlViolations(local).length === 0 &&
    pageLevel3xlViolations(good).length === 0
  console.log(`[self-test] ${ok ? 'PASS' : 'FAIL'} 页面级留白判据(3xl/4xl/2xl 拦、局部豁免、角色放行)`)
  process.exit(ok ? 0 : 2)
}

if (SELF_TEST) runSelfTest()

const errors = []

/* R1 骨架消费角色 */
const frame = readFace('packages/app/src/components/PageFrame.tsx')
if (frame === null) {
  console.error('⚠️  未判定:读不到 packages/app/src/components/PageFrame.tsx')
  process.exit(2)
}
if (!/rnSpacingFor\.pagePadTop/.test(frame)) {
  errors.push('R1 PageFrame 未消费 rnSpacingFor.pagePadTop(页面顶部呼吸必须走角色)')
}
if (!/rnSpacingFor\.pageBottom/.test(frame)) {
  errors.push('R1 PageFrame 未消费 rnSpacingFor.pageBottom(页面底部留白必须走角色)')
}
if (/const\s+headerGap\s*=\s*rnSpacing\./.test(frame)) {
  errors.push('R1 PageFrame 的 headerGap 回潮成硬编码档位(必须 rnSpacingFor.pagePadTop)')
}

/* R2 三个页面级角色必须有消费 */
for (const [role, step] of Object.entries(ROLE_STEPS)) {
  let count = 0
  for (const root of RN_ROOTS) {
    for (const abs of walk(join(ROOT, root))) {
      const rel = relative(ROOT, abs).replaceAll('\\', '/')
      const src = readFace(rel)
      if (src && new RegExp(`rnSpacingFor\\.${role}\\b`).test(src)) count++
    }
  }
  if (count === 0) errors.push(`R2 角色 ${role}(=${step}) 全仓 0 消费 —— 角色被删或断线`)
}

/* R4 档位存在 */
const spacing = readFace('packages/design-tokens/src/spacing.ts')
if (spacing === null) {
  console.error('⚠️  未判定:读不到 packages/design-tokens/src/spacing.ts')
  process.exit(2)
}
for (const [role, step] of Object.entries(ROLE_STEPS)) {
  if (!new RegExp(`'?${step}'?\\s*:`).test(spacing)) {
    errors.push(`R4 档位 ${step} 不存在,角色 ${role} 会解析成 undefined(静默失效)`)
  }
}

/* R3 页面级 3xl 清零 */
for (const root of ['apps/mobile-rn/src', 'packages/app/src']) {
  for (const abs of walk(join(ROOT, root))) {
    if (!/Screen\.tsx$/.test(abs)) continue
    const rel = relative(ROOT, abs).replaceAll('\\', '/')
    const src = readFace(rel)
    if (!src) continue
    const hits = pageLevel3xlViolations(src)
    for (const line of hits) {
      errors.push(`R3 ${rel}:${line} 页面级 paddingBottom 仍写 rnSpacing['3xl'/'4xl'/'2xl'],应引用 rnSpacingFor.pageBottom`)
    }
  }
}

if (errors.length > 0) {
  console.error('❌ RN 页面容器间距唯一角色守门失败:')
  for (const e of errors) console.error(`   - ${e}`)
  console.error(
    '\n出口:页面容器垂直留白只引用角色(rnSpacingFor.pagePadTop / pageBottom),' +
      '档位值只在 packages/design-tokens/src/spacing.ts 改一处;' +
      '改完跑 node scripts/check-rn-page-spacing-roles.mjs --self-test 自检。',
  )
  process.exit(1)
}

console.log(
  `✅ RN 页面容器间距唯一角色守门通过(${STAGED ? '索引面' : '工作树'}):` +
    'PageFrame 消费 pagePadTop/pageBottom,三角色均有消费,页面级 3xl 已清零。',
)
process.exit(0)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
