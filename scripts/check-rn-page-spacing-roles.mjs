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
 *   R3 页面级垂直留白四属性清零(2026-12-16 第三轮扩面):*Screen.tsx 里页面级容器
 *      (body/list/content/container/scrollContent/scrollBody/contentWrap/chatListContent/
 *       articleBody/wizardBody/indexContent/formBody/screen/scroll/… 或内联 contentContainerStyle)
 *      不得再写 `paddingTop / paddingBottom / paddingVertical / padding` + `rnSpacing.*`(引档),
 *      一律走角色 `rnSpacingFor.pagePadTop` / `rnSpacingFor.pageBottom`(水平 pagePadX)。
 *      两处已登记豁免(行内 `// spacing-role-exempt: <原因>` 标注,只在同一行生效):
 *        · TeamsScreen listBody/listBodyFlush 的 `paddingTop: rnSpacing.none`(宿主已供内衬/设计归零);
 *        · CommunityHome container 的 `rnSpacing['6xl'] + rnSpacing['3xl']`(TabBar 遮挡预留 96,非留白语义)。
 *      2026-12-16 第四轮扩到水平:同一批页面级容器与内联 contentContainerStyle 的
 *      `paddingHorizontal / paddingLeft / paddingRight / paddingStart / paddingEnd` 也不得引
 *      `rnSpacing.*` 档位,统一走 `rnSpacingFor.pagePadX`(81 处引档已清零;PageShell 屏幕外层
 *      ScrollView/View style 上的水平 padding 已移除,由骨架 gut=pagePadX 单源承担)。
 *   R4 档位存在:SPACING_STEPS 必须仍含 xl 与 3xl(角色 pagePadTop/pageBottom 的落点档,
 *      删档会让角色解析成 undefined 且不报错 —— 2026-12-16 实测 dist 未重建时正是这种静默 undefined)。
 *   R5 页面级留白零写死数字(2026-12-16 第五轮):R3 只拦「引档 rnSpacing.*」,数字字面量(如 36/80/96)
 *      同样脱离角色(改 spacing.ts 不跟着变)。全仓扫出 5 处 / 4 文件已清零:GenAppViewScreen 与
 *      RecruitmentDetailScreen body 36→pageBottom;PlazaScreen 默认 contentBottomPadding 80→pageBottom;
 *      StudyIndexScreen 两处 FAB 遮挡预留 96→pageBottom + rnGeometry.fabBox + rnSpacing.sm(32+56+8)。
 *      0 放行;角色派生表达式放行;局部容器不判;行内 `// spacing-role-exempt:` 豁免。
 *
 * 取材面:默认工作树(本地自检);`--staged` 判索引面(提交链);`--self-test` 内置正反样本。
 * 应急:HUSKY_SKIP_RN_PAGE_SPACING_ROLES=1(判据误报时用,须在提交信息写定向说明)。
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..')
const STAGED = process.argv.includes('--staged')
const SELF_TEST = process.argv.includes('--self-test')

/** 页面级容器键(与 2026-12-16 三轮收敛口径一致;行内内联 contentContainerStyle 单独判)。 */
const PAGE_NAME_EXACT =
  /^(body|content|scroll|container|scrollContent|listContent|listBody|bodyContent|list|bodyScroll|scrollBody|contentWrap|chatListContent|articleBody|wizardBody|indexContent|formBody|screen)$/
/** 角色唯一落点档(与 spacing.ts 的 pagePadTop/pageBottom 取值同步)。 */
const ROLE_STEPS = { pagePadTop: 'xl', pageBottom: '3xl', pagePadX: 'lg' }
/** RN 三包生产代码根(角色消费统计面)。 */
const RN_ROOTS = ['apps/mobile-rn/src', 'packages/app/src', 'packages/ui-native/src']

/** 索引面批量读正文:`git ls-files -s` 拿 blob sha + 一次 `git cat-file --batch` 取全部正文
 *  (逐文件 spawn `git show` 在 500+ Screen 上要跑 1 分钟,pre-commit 等不起)。
 *
 *  2026-12-16 第四轮修「盲绿」:Windows 命令行上限 32767 字符,748 个 Screen 路径(≈4 万字符)
 *  一次传 `git ls-files -s -- …missing` 会 ENAMETOOLONG,被 catch 吞掉后所有文件变 null ⇒
 *  R3 0 命中假绿。改为按字符预算分批(每批 ≤8000 字符) + R3 读不到一律「未判定」exit 2。 */
let stagedBlob = null
function ensureStaged(paths) {
  if (stagedBlob === null) stagedBlob = new Map()
  const missing = [...new Set(paths)].filter((p) => !stagedBlob.has(p))
  if (missing.length === 0) return
  const entries = []
  let batch = []
  let batchChars = 0
  const flush = () => {
    if (batch.length === 0) return
    let ls = ''
    try {
      ls = execFileSync('git', ['ls-files', '-s', '--', ...batch], {
        cwd: ROOT,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
        windowsHide: true,
      })
    } catch {
      ls = ''
    }
    for (const line of ls.split('\n')) {
      const m = line.match(/^\d+ ([0-9a-f]+) \d\t(.+)$/)
      if (m) entries.push([m[1], m[2]])
    }
    batch = []
    batchChars = 0
  }
  for (const p of missing) {
    if (batch.length > 0 && batchChars + p.length + 1 > 8000) flush()
    batch.push(p)
    batchChars += p.length + 1
  }
  flush()
  if (entries.length > 0) {
    try {
      const out = execFileSync('git', ['cat-file', '--batch'], {
        cwd: ROOT,
        input: entries.map(([sha]) => sha).join('\n') + '\n',
        maxBuffer: 512 * 1024 * 1024,
        windowsHide: true,
      })
      let pos = 0
      for (const [, rel] of entries) {
        const nl = out.indexOf(10, pos)
        if (nl < 0) break
        const header = out.slice(pos, nl).toString('utf8')
        pos = nl + 1
        const m = header.match(/^([0-9a-f]+) \S+ (\d+)$/)
        if (!m) {
          stagedBlob.set(rel, null)
          continue
        }
        const size = Number(m[2])
        stagedBlob.set(rel, out.slice(pos, pos + size).toString('utf8'))
        pos += size + 1
      }
    } catch {
      /* 取不到就按 null 处理(下游按未判定/缺省) */
    }
  }
  for (const p of missing) if (!stagedBlob.has(p)) stagedBlob.set(p, null)
}

function readFace(relPath) {
  if (STAGED) {
    ensureStaged([relPath])
    return stagedBlob.get(relPath) ?? null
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

/** R3(2026-12-16 第三轮):页面级垂直留白四属性引档违规行号;第四轮并判水平留白五属性。
 *
 * 判据:① 属性为 paddingTop/paddingBottom/paddingVertical/padding(简写)或
 * paddingHorizontal/paddingLeft/paddingRight/paddingStart/paddingEnd,值以 `rnSpacing.` 或
 * `rnSpacing[` 开头(引档,不是角色 `rnSpacingFor.*`);② 所在位置是页面级容器:同一行的
 * `owner: {` 或向上回溯最近一层容器定义命中 PAGE_NAME_EXACT,或位于内联 `contentContainerStyle={{…}}`
 * 块内;③ 同一行带 `spacing-role-exempt:` 注记的豁免。 */
const DRIFT_PROP =
  /(?:^|[^\w$])(paddingTop|paddingBottom|paddingVertical|padding|paddingHorizontal|paddingLeft|paddingRight|paddingStart|paddingEnd)\s*:\s*rnSpacing(?:\[|\.)/
/** R5(2026-12-16 第五轮):页面级留白的值写成数字/字符串字面量(0 除外)同样脱离角色 ——
 *  改 spacing.ts 一处时这些屏不会跟着变。派生表达式(如 `rnSpacingFor.pageBottom + rnGeometry.fabBox + rnSpacing.sm`)
 *  以角色为基,放行;`paddingBottom: 0` 设计归零,放行。 */
const NUM_PROP =
  /(?:^|[^\w$])(paddingTop|paddingBottom|paddingVertical|padding|paddingHorizontal|paddingLeft|paddingRight|paddingStart|paddingEnd)\s*:\s*(\d+(?:\.\d+)?|'[^']*'|"[^"]*"|\$\{[^}]*\})/
const CONTAINER_DEF = /^\s*([A-Za-z_$][\w$]*)\s*:\s*\{/
const EXEMPT_MARK = /spacing-role-exempt\s*:/

function braceDelta(s) {
  const t = s
    .replace(/\/\/.*$/, '')
    .replace(/'(?:\\.|[^'])*'/g, "''")
    .replace(/"(?:\\.|[^"])*"/g, '""')
  let n = 0
  for (const ch of t) {
    if (ch === '{') n++
    else if (ch === '}') n--
  }
  return n
}

export function pageLevelSpacingViolations(source) {
  return scanPageLevelPadding(source, DRIFT_PROP).map((h) => h.line)
}
/** R5(2026-12-16 第五轮):页面级留白写死数字(0 除外)/字符串字面量的违规行号。 */
export function pageLevelNumericPaddingViolations(source) {
  return scanPageLevelPadding(source, NUM_PROP, (m) => {
    const v = m[2]
    return v === '0' || v === "'0'" || v === '"0"' || v.startsWith('${')
  }).map((h) => h.line)
}

/** R3/R5 共用扫描核心:propRe 命中 ⇒ 页面级容器(同行 owner / 向上 12 行回溯)或内联
 *  contentContainerStyle 块内 ⇒ 记违规;行内 `spacing-role-exempt:` 豁免。 */
function scanPageLevelPadding(source, propRe, allowMatch) {
  const hits = []
  const lines = source.split(/\r?\n/)
  let inlineDepth = 0
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    let isInline = false
    if (inlineDepth > 0) {
      inlineDepth += braceDelta(line)
      isInline = true
    } else {
      const at = line.indexOf('contentContainerStyle={{')
      if (at >= 0) {
        inlineDepth = braceDelta(line.slice(at))
        isInline = true
      }
    }
    const trimmed = line.trim()
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) continue
    // 先剥行内注释再判(注释里写「原来是 paddingBottom: rnSpacing.xl」不算违规)
    const code = line.replace(/\/\/.*$/, '')
    const m = code.match(propRe)
    if (!m) continue
    if (allowMatch && allowMatch(m)) continue
    if (EXEMPT_MARK.test(line)) continue
    if (isInline) {
      hits.push({ line: i + 1 })
      continue
    }
    let owner = null
    const same = line.match(CONTAINER_DEF)
    if (same) owner = same[1]
    else {
      for (let j = i - 1; j >= Math.max(0, i - 12); j--) {
        const mm = lines[j].match(CONTAINER_DEF)
        if (mm) {
          owner = mm[1]
          break
        }
        if (/^\s*\},?\s*$/.test(lines[j])) break
      }
    }
    if (owner && PAGE_NAME_EXACT.test(owner)) hits.push({ line: i + 1 })
  }
  return hits
}
/** 旧名保留:第二轮判据名,外部若仍 import 走同一实现(单一真相源)。 */
export const pageLevel3xlViolations = pageLevelSpacingViolations

function runSelfTest() {
  const badTop = "  body: { paddingTop: rnSpacing.xl },\n"
  const badBottom = "  scroll: {\n    paddingBottom: rnSpacing['2xl'],\n  },\n"
  const badVertical = '  listBody: { paddingVertical: rnSpacing.md },\n'
  const badShorthand = '  content: { padding: rnSpacing.lg },\n'
  const badInline = "        contentContainerStyle={{ paddingBottom: rnSpacing['3xl'] }}\n"
  const badInlineMulti = '        contentContainerStyle={{\n          paddingTop: rnSpacing.md,\n        }}\n'
  const badExtraKey = '    contentWrap: {\n      paddingBottom: rnSpacing.lg,\n    },\n'
  const badHoriz = '  content: { paddingHorizontal: rnSpacing.lg },\n'
  const badHorizInline = '        contentContainerStyle={{ paddingHorizontal: rnSpacing.md }}\n'
  const badHorizSide = '  body: { paddingLeft: rnSpacing.sm },\n'
  const local = "  card: {\n    paddingBottom: rnSpacing['2xl'],\n  },\n"
  const localInline = '  <View style={{ paddingVertical: rnSpacing.sm }} />\n'
  const localHoriz = '  card: { paddingHorizontal: rnSpacing.md },\n'
  const exempt = "  container: { paddingBottom: rnSpacing['6xl'] + rnSpacing['3xl'] }, // spacing-role-exempt: TabBar 遮挡预留\n"
  const good = '  body: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },\n'
  const goodInline = '  contentContainerStyle={{ paddingHorizontal: rnSpacingFor.pagePadX, paddingBottom: rnSpacingFor.pageBottom }}\n'
  const commentOnly = '    // 原来是 padding: rnSpacing.lg / paddingBottom: rnSpacing.xl\n'
  const badNum = '  body: { paddingBottom: 36 },\n'
  const badNumInline = '        contentContainerStyle={{ paddingHorizontal: 16 }}\n'
  const zeroNum = '  container: { paddingBottom: 0 },\n'
  const localNum = '  card: { paddingBottom: 36 },\n'
  const derivedNum = '  content: { paddingBottom: rnSpacingFor.pageBottom + rnGeometry.fabBox + rnSpacing.sm },\n'
  const exemptNum = '  listContent: { paddingBottom: 96 }, // spacing-role-exempt: TabBar 遮挡预留\n'
  const cases = [
    ['body paddingTop 引档', pageLevelSpacingViolations(badTop).length === 1],
    ['跨行 paddingBottom 引档', pageLevelSpacingViolations(badBottom).length === 1],
    ['paddingVertical 引档', pageLevelSpacingViolations(badVertical).length === 1],
    ['padding 简写引档', pageLevelSpacingViolations(badShorthand).length === 1],
    ['内联 contentContainerStyle 单行', pageLevelSpacingViolations(badInline).length === 1],
    ['内联 contentContainerStyle 跨行', pageLevelSpacingViolations(badInlineMulti).length === 1],
    ['扩充容器名 contentWrap', pageLevelSpacingViolations(badExtraKey).length === 1],
    ['页面级容器 paddingHorizontal 引档', pageLevelSpacingViolations(badHoriz).length === 1],
    ['内联 contentContainerStyle paddingHorizontal 引档', pageLevelSpacingViolations(badHorizInline).length === 1],
    ['页面级容器单边 paddingLeft 引档', pageLevelSpacingViolations(badHorizSide).length === 1],
    ['局部容器 card 豁免', pageLevelSpacingViolations(local).length === 0],
    ['局部容器 paddingHorizontal 不判', pageLevelSpacingViolations(localHoriz).length === 0],
    ['非 contentContainerStyle 内联不判', pageLevelSpacingViolations(localInline).length === 0],
    ['行内 spacing-role-exempt 豁免', pageLevelSpacingViolations(exempt).length === 0],
    ['角色写法放行', pageLevelSpacingViolations(good).length === 0],
    ['内联水平角色 pagePadX 放行', pageLevelSpacingViolations(goodInline).length === 0],
    ['注释行不判', pageLevelSpacingViolations(commentOnly).length === 0],
    ['页面级容器 paddingBottom 写死数字', pageLevelNumericPaddingViolations(badNum).length === 1],
    ['内联 contentContainerStyle 写死数字', pageLevelNumericPaddingViolations(badNumInline).length === 1],
    ['padding 0 设计归零放行', pageLevelNumericPaddingViolations(zeroNum).length === 0],
    ['局部容器数字不判', pageLevelNumericPaddingViolations(localNum).length === 0],
    ['角色派生表达式放行', pageLevelNumericPaddingViolations(derivedNum).length === 0],
    ['行内豁免数字放行', pageLevelNumericPaddingViolations(exemptNum).length === 0],
  ]
  const failed = cases.filter(([, ok]) => !ok).map(([name]) => name)
  console.log(`[self-test] ${failed.length === 0 ? 'PASS' : 'FAIL'} 页面级垂直+水平留白判据(${cases.length} 例)${failed.length ? ' 失败: ' + failed.join('、') : ''}`)
  process.exit(failed.length === 0 ? 0 : 2)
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
if (!/rnSpacingFor\.pagePadX/.test(frame)) {
  errors.push('R1 PageFrame 未消费 rnSpacingFor.pagePadX(页面水平留白必须走角色)')
}
if (/const\s+headerGap\s*=\s*rnSpacing\./.test(frame)) {
  errors.push('R1 PageFrame 的 headerGap 回潮成硬编码档位(必须 rnSpacingFor.pagePadTop)')
}

/* R2 三个页面级角色必须有消费(索引面走 git grep --cached 一次调用;工作树面走 walk) */
function countRoleConsumers(role) {
  if (STAGED) {
    try {
      const out = execFileSync(
        'git',
        ['grep', '--cached', '-l', '-F', `rnSpacingFor.${role}`, '--', ...RN_ROOTS],
        { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true },
      )
      return out.split('\n').filter(Boolean).length
    } catch {
      return 0 // git grep 无命中时 exit 1
    }
  }
  const re = new RegExp(`rnSpacingFor\\.${role}\\b`)
  let count = 0
  for (const root of RN_ROOTS) {
    for (const abs of walk(join(ROOT, root))) {
      const rel = relative(ROOT, abs).replaceAll('\\', '/')
      const src = readFace(rel)
      if (src && re.test(src)) count++
    }
  }
  return count
}
for (const [role, step] of Object.entries(ROLE_STEPS)) {
  if (countRoleConsumers(role) === 0) errors.push(`R2 角色 ${role}(=${step}) 全仓 0 消费 —— 角色被删或断线`)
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

/* R3 页面级垂直留白四属性清零 */
function listScreenFiles() {
  if (STAGED) {
    const out = execFileSync('git', ['ls-files', '--', 'apps/mobile-rn/src', 'packages/app/src'], {
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      windowsHide: true,
    })
    return out
      .split('\n')
      .filter((p) => /Screen\.tsx$/.test(p) && !/\.test\./.test(p) && !p.includes('__tests__/') && !p.includes('/tests/'))
  }
  const list = []
  for (const root of ['apps/mobile-rn/src', 'packages/app/src']) {
    for (const abs of walk(join(ROOT, root))) {
      if (!/Screen\.tsx$/.test(abs)) continue
      list.push(relative(ROOT, abs).replaceAll('\\', '/'))
    }
  }
  return list
}
const R3_LIMIT = 40
let r3Count = 0
let r5Count = 0
let r3Unread = 0
const screenFiles = listScreenFiles()
if (STAGED) ensureStaged(screenFiles)
for (const rel of screenFiles) {
  const src = readFace(rel)
  if (!src) {
    r3Unread++
    continue
  }
  const hits = pageLevelSpacingViolations(src)
  for (const line of hits) {
    r3Count++
    if (r3Count <= R3_LIMIT) {
      errors.push(
        `R3 ${rel}:${line} 页面级留白仍写 rnSpacing(引档),垂直应引用 rnSpacingFor.pagePadTop / pageBottom,水平应引用 rnSpacingFor.pagePadX` +
          '(确属设计归零/遮挡预留的,行内加 `// spacing-role-exempt: <原因>`)',
      )
    }
  }
  const numHits = pageLevelNumericPaddingViolations(src)
  for (const line of numHits) {
    r5Count++
    if (r5Count <= R3_LIMIT) {
      errors.push(
        `R5 ${rel}:${line} 页面级留白写死数字(脱离唯一 token 角色):改 spacing.ts 一处时本屏不会跟着变 —— ` +
          '改为 rnSpacingFor.pagePadTop / pageBottom / pagePadX,或以其为基的派生表达式(设计归零写 0,遮挡预留行内加 `// spacing-role-exempt: <原因>`)',
      )
    }
  }
}
if (r3Count > R3_LIMIT) errors.push(`R3 共 ${r3Count} 处违规(仅列前 ${R3_LIMIT} 条)`)
if (r5Count > R3_LIMIT) errors.push(`R5 共 ${r5Count} 处违规(仅列前 ${R3_LIMIT} 条)`)
if (r3Unread > 0) {
  // 铁律 3「没判≠判过」:读不到正文绝不能按 0 违规记绿(2026-12-16 实测 ENAMETOOLONG 盲绿就出在这)
  console.error(
    `⚠️  未判定:R3 有 ${r3Unread} 个 Screen 文件在${STAGED ? '索引面' : '工作树'}读不到正文(禁止按 0 违规记绿)`,
  )
  process.exit(2)
}

if (errors.length > 0) {
  console.error('❌ RN 页面容器间距唯一角色守门失败:')
  for (const e of errors) console.error(`   - ${e}`)
  console.error(
    '\n出口:页面容器留白只引用角色(垂直 pagePadTop / pageBottom,水平 pagePadX),' +
      '档位值只在 packages/design-tokens/src/spacing.ts 改一处;' +
      '改完跑 node scripts/check-rn-page-spacing-roles.mjs --self-test 自检。',
  )
  process.exit(1)
}

console.log(
  `✅ RN 页面容器间距唯一角色守门通过(${STAGED ? '索引面' : '工作树'}):` +
    'PageFrame 消费 pagePadTop/pageBottom/pagePadX,三角色均有消费,页面级垂直+水平留白零引档、零写死数字。',
)
process.exit(0)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
