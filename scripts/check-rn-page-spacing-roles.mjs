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
 *   R4 档位存在:SPACING_STEPS 必须仍含 md 与 3xl(角色 pagePadTop/pageBottom 的落点档,
 *      删档会让角色解析成 undefined 且不报错 —— 2026-12-16 实测 dist 未重建时正是这种静默 undefined)。
 *   R5 页面级留白零写死数字(2026-12-16 第五轮):R3 只拦「引档 rnSpacing.*」,数字字面量(如 36/80/96)
 *      同样脱离角色(改 spacing.ts 不跟着变)。全仓扫出 5 处 / 4 文件已清零:GenAppViewScreen 与
 *      RecruitmentDetailScreen body 36→pageBottom;PlazaScreen 默认 contentBottomPadding 80→pageBottom;
 *      StudyIndexScreen 两处 FAB 遮挡预留 96→pageBottom + rnGeometry.fabBox + rnSpacing.sm(32+56+8)。
 *      0 放行;角色派生表达式放行;局部容器不判;行内 `// spacing-role-exempt:` 豁免。
 *   R6 页面级容器禁再写水平内边距(2026-12-16 第七轮,真机「我的订单」实测):PageFrame 的 gut
 *      (=pagePadX)已统一给固定顶部区与滚动体留白;页面级容器/内联 contentContainerStyle 若再写
 *      `paddingHorizontal: rnSpacingFor.pagePadX` 会与骨架叠成 32dp。全仓 135 处 pagePadX 已清,
 *      页面级零引档;`screenPad` 等早期 loading/error 分支样式名不在页面级容器名单内,放行。
 *   R7 页面级区块禁再写水平外边距(2026-12-16 第七轮):Screen 文件里 `marginHorizontal: rnSpacing.*`
 *      会让该区块比同页其他区块多缩 8/10/12/16dp 且随档位漂移(订单页曾出现 16/26/44/32 四套边距);
 *      全仓 62 处已清,剩余 5 处局部气泡/分隔符/页头标题按行内 `spacing-role-exempt: <原因>` 登记放行。
 *   R10 固定顶部区禁再写水平内边距(2026-12-16 第十一轮):PageFrame 已给固定区每个子节点包 gut,
 *      区内透明容器自带 `paddingHorizontal: rnSpacing.*` 会叠成 24~32dp。第十二轮补 JSX 区扫描:
 *      不再只认样式块名单 —— 主滚动体之前的 `<View style={styles.X}>` 不看名字逐个判
 *      (排行榜 podiumRow 漏网导致前三甲卡片左右比列表窄 10dp,2026-12-16 李总真机指出;
 *      同批清掉 8 个屏的同类前置容器,全仓归零)。
 *   R11 正文透明包装容器禁自带水平留白(2026-12-16 第十三轮,李总「那得根治啊,不能再犯」):
 *      R10 仍只覆盖「固定顶部区 + 样式名名单/多行样式块」;单行样式块、滚动体内部、FlatList 渲染项、
 *      className(NativeWind)、局部 renderX() 都是漏网形态 —— AST 复扫全仓又清掉 31 处(跨 19 屏)。
 *      本轮改结构判据:从 PageShell/PageFrame 正文直接子节点起沿竖向流穿透明容器(遇有面色块停、
 *      遇横向行只判它自己不钻子项、遇竖向滚动体/列表继续、PageShell.Header 与 absolute 浮层不判),
 *      任何透明包装带非零水平 padding/margin(padding 简写/单边/Start/End/margin 同理)即红;
 *      单行样式块与 R10 的 styleBlockOf 单行解析也一并修好。判据唯一实现
 *      scripts/lib/rn-page-wrapper-spacing.mjs,回归锁 packages/app/tests/page-frame-wrapper-spacing.test.tsx。
 *
 * 取材面:默认工作树(本地自检);`--staged` 判索引面(提交链);`--self-test` 内置正反样本。
 * 应急:HUSKY_SKIP_RN_PAGE_SPACING_ROLES=1(判据误报时用,须在提交信息写定向说明)。
 */
import { escapeRegExp as escapeRegex } from './lib/escape-regex.mjs'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pageFrameWrapperSpacingViolations } from './lib/rn-page-wrapper-spacing.mjs'
import {
  rnSpacingTokenViolations,
  sharedSpacingSpecViolations,
  listSeparatorRoleViolations,
  cardGapRoleViolations,
} from './lib/rn-spacing-token-guard.mjs'

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..')
const STAGED = process.argv.includes('--staged')
const SELF_TEST = process.argv.includes('--self-test')

/** 页面级容器键(与 2026-12-16 三轮收敛口径一致;行内内联 contentContainerStyle 单独判)。 */
const PAGE_NAME_EXACT =
  /^(body|content|scroll|container|scrollContent|listContent|listBody|bodyContent|list|bodyScroll|scrollBody|contentWrap|chatListContent|articleBody|wizardBody|indexContent|formBody|screen)$/
/** 角色唯一落点档(与 spacing.ts 的 pagePadTop/pageBottom 取值同步)。 */
const ROLE_STEPS = { pagePadTop: 'md', pageBottom: '3xl', pagePadX: 'sm' }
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
        stdio: ['ignore', 'pipe', 'pipe'],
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
        stdio: ['ignore', 'pipe', 'pipe'],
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

/** R11 穿透独立样式模块(2026-12-17):Screen 里 `styles.x` 定义在 `*-styles.ts` 等相对导入
 *  模块时,按 import 说明符找同目录/子目录候选(与 Metro 解析同序: .tsx/.ts/index),返回该模块正文。
 *  只对带 style 字样的说明符调用(独立样式模块命名约定),避免把普通组件导入也读一遍拖慢 pre-commit。 */
function resolveLocalStyleModule(fromRel, spec) {
  if (!/style/i.test(spec)) return null
  const base = join(ROOT, dirname(fromRel), spec)
  const candidates = [`${base}.tsx`, `${base}.ts`, join(base, 'index.tsx'), join(base, 'index.ts')]
    .map((abs) => relative(ROOT, abs).replaceAll('\\', '/'))
    .filter((r2) => !r2.startsWith('..') && existsSync(join(ROOT, r2)))
  if (candidates.length === 0) return null
  if (STAGED) {
    ensureStaged(candidates)
    for (const c of candidates) {
      const s = stagedBlob.get(c)
      if (s) return s
    }
    return null
  }
  try {
    return readFileSync(join(ROOT, candidates[0]), 'utf8')
  } catch {
    return null
  }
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

function listFace(rootDirs, fileFilter) {
  if (STAGED) {
    const out = execFileSync('git', ['ls-files', '--', ...rootDirs], {
      stdio: ['ignore', 'pipe', 'pipe'],
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      windowsHide: true,
    })
    return out
      .split('\n')
      .filter(
        (p) =>
          p &&
          fileFilter(p) &&
          !/\.test\./.test(p) &&
          !p.includes('__tests__/') &&
          !p.includes('/tests/'),
      )
  }
  const list = []
  for (const root of rootDirs) {
    for (const abs of walk(join(ROOT, root))) {
      const rel = relative(ROOT, abs).replaceAll('\\', '/')
      if (fileFilter(rel)) list.push(rel)
    }
  }
  return list
}

/** R12 全量间距属性扫描面:RN 三包生产代码。 */
function listRnFaceFiles() {
  return listFace(RN_ROOTS, (p) => /\.(tsx?|jsx?)$/.test(p))
}
/** R13 共享规格/外观档案扫描面。 */
function listSharedSpacingSpecFiles() {
  return listFace(['packages/shared/src/ui', 'packages/ui-native/src'], (p) =>
    p.startsWith('packages/shared/src/ui/') ? /-spec\.ts$/.test(p) : /-appearance\.ts$/.test(p),
  )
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
/** R8(2026-12-16 第八轮):页面级容器的上下/左右留白仍用 rpx(…) 写死(如 ShareScreen rpx(32)、
 *  RankingScreen rpx(32)、TopicListScreen rpx(40))同样脱离 pagePadTop/pageBottom/pagePadX 角色,
 *  屏屏数值各写一套;局部控件(卡片内距/输入框)不在此列。 */
const RPX_PROP =
  /(?:^|[^\w$])(paddingTop|paddingBottom|paddingVertical|padding|paddingHorizontal|paddingLeft|paddingRight|paddingStart|paddingEnd)\s*:\s*rpx\(/
/** R6(2026-12-16 第七轮):页面级容器/内联 contentContainerStyle 禁再写 `rnSpacingFor.pagePadX`
 *  水平内边距 —— PageFrame 骨架已统一给 gut 留白,再写一份就是 16+16=32dp 双重留白。 */
const HORIZ_ROLE_PAD =
  /(?:^|[^\w$])(paddingHorizontal|paddingLeft|paddingRight|paddingStart|paddingEnd)\s*:\s*rnSpacingFor\.pagePadX\b/
/** R7(2026-12-16 第七轮):页面级区块禁再写 `marginHorizontal: rnSpacing.*` —— 它会让区块比同页
 *  其他区块多缩一档(8/10/12/16)且不随 pagePadX 角色联动;确属局部(气泡/分隔符/页头标题)按行内
 *  `spacing-role-exempt: <原因>` 登记。 */
const HORIZ_MARGIN_PROP = /(?:^|[^\w$])marginHorizontal\s*:\s*rnSpacing(?:For\b|\[|\.)/
const CONTAINER_DEF = /^\s*([A-Za-z_$][\w$]*)\s*:\s*\{/
/** R9:水平六属性 + 纯数字字面量(1 组=属性名,2 组=数值);`16.5` 也算,`0` 由调用处放行。 */
const BARE_NUM_HORIZ_PROP =
  /(?:^|[^\w$])(marginHorizontal|paddingHorizontal|marginLeft|marginRight|paddingLeft|paddingRight|marginStart|marginEnd|paddingStart|paddingEnd)\s*:\s*(\d+(?:\.\d+)?)\b/g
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

function pageLevelSpacingViolations(source) {
  return scanPageLevelPadding(source, DRIFT_PROP).map((h) => h.line)
}
/** R5(2026-12-16 第五轮):页面级留白写死数字(0 除外)/字符串字面量的违规行号。 */
function pageLevelNumericPaddingViolations(source) {
  return scanPageLevelPadding(source, NUM_PROP, (m) => {
    const v = m[2]
    return v === '0' || v === "'0'" || v === '"0"' || v.startsWith('${')
  }).map((h) => h.line)
}
/** R8(2026-12-16 第八轮):页面级容器/内联 contentContainerStyle 的留白仍用 rpx(…) 写死的违规行号;
 *  行内 `spacing-role-exempt:` 豁免。 */
function pageLevelRpxPaddingViolations(source) {
  return scanPageLevelPadding(source, RPX_PROP).map((h) => h.line)
}
/** R6(2026-12-16 第七轮):页面级容器/内联 contentContainerStyle 写 `paddingHorizontal: rnSpacingFor.pagePadX`
 *  (与 PageFrame gut 叠成 32dp)的违规行号;行内 `spacing-role-exempt:` 豁免;`screenPad` 等局部名不在页面级名单内。 */
function pageLevelHorizontalPaddingRoleViolations(source) {
  return scanPageLevelPadding(source, HORIZ_ROLE_PAD).map((h) => h.line)
}
/** R7(2026-12-16 第七轮):Screen 里页面级区块写 `marginHorizontal: rnSpacing.*` 的违规行号;
 *  行内 `spacing-role-exempt:` 豁免;注释行不判。 */
function pageLevelHorizontalMarginViolations(source) {
  const hits = []
  const lines = source.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const trimmed = line.trim()
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) continue
    const code = line.replace(/\/\/.*$/, '')
    if (!HORIZ_MARGIN_PROP.test(code)) continue
    if (EXEMPT_MARK.test(line)) continue
    hits.push({ line: i + 1 })
  }
  return hits.map((h) => h.line)
}

/** R9(2026-12-16 第十轮):Screen 文件里水平留白写**裸数字**(`marginHorizontal: 16` 这类,
 *  既不是角色也不是 rpx/档位)的违规行号 —— 这是"改 token 一处、全屏不跟着变"的漏网形态,
 *  只能靠人肉记住数值。判据:水平六属性 + 纯数字字面量,`0`(设计归零)放行,
 *  `rpx(…)`/`rnSpacing.*`/`rnSpacingFor.*`/变量都不算裸数字,注释行与行内 `spacing-role-exempt:` 豁免。 */
function inlineNumericHorizontalViolations(source) {
  const hits = []
  const lines = source.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const trimmed = line.trim()
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) continue
    if (EXEMPT_MARK.test(line)) continue
    const code = line.replace(/\/\/.*$/, '')
    for (const m of code.matchAll(BARE_NUM_HORIZ_PROP)) {
      if (Number(m[2]) === 0) continue
      hits.push(i + 1)
      break
    }
  }
  return hits
}

/** R10(2026-12-16 第十一轮):固定顶部区禁再写水平内边距。
 *
 * 立因:PageFrame 把「页头之后、主滚动体之前」的每个子节点各包一层 `paddingHorizontal: gut`
 * (页面水平留白角色)。这一区里的搜索条/筛选条/页签条/说明行若自己再写一份
 * `paddingHorizontal: rnSpacing.md|sm-loose|lg`,就会在 16dp 之外多缩 10/12/16dp ——
 * 真机实证:模型广场的搜索框落在 28dp、厂商胶囊 28dp,而同页「选择供应商」标题与模型卡在 16dp,
 * 一屏四套竖线。判据:样式块名命中固定顶部区名单,且块本身不是有面色块(底色/描边/圆角/阴影/
 * cardSurface 展开——有面的块自带内距是对的),值不是 0 / pagePadX,行内 `spacing-role-exempt:` 豁免。 */
const FIXED_TOP_NAMES =
  /^(searchRow|searchBar|searchWrap|filterRow|filterSection|filterZone|tabRow|head|header|headerBar|headerSection|subtitle|actionRow|customActionRow|topSlot|bannerSlot|modeRow|modelRow|inputRow|tlRow|hintBar|footerBar)$/
/** 有面(自带底色/描边/圆角/阴影)的块:内部内距不参与页面竖线判定。 */
const SURFACE_MARK =
  /(backgroundColor|borderWidth|borderColor|borderRadius|shadowColor|elevation|\.\.\.cardSurface|\.\.\.card\b)/

/** 取「主滚动体之前的前置固定区」JSX:从 <PageShell / <PageFrame 起到首个 <FlatList / <ScrollView 之前,
 *  并剥掉 <PageShell.Header>…</PageShell.Header>(页头是自带底色的悬浮卡,内距不参与页面竖线判定)。 */
function beforeScrollableJsx(source) {
  const at = source.search(/<(?:PageShell|PageFrame)\b/)
  if (at < 0) return ''
  const rest = source.slice(at)
  const flat = rest.search(/<FlatList\b/)
  const scroll = rest.search(/<ScrollView\b/)
  const end = Math.min(flat < 0 ? Infinity : flat, scroll < 0 ? Infinity : scroll)
  if (!Number.isFinite(end)) return ''
  return rest.slice(0, end).replace(/<PageShell\.Header[\s\S]*?<\/PageShell\.Header>/g, '')
}

/** 找样式块:返回声明行号(1-based)与块内各行;找不到返回 null。 */
function styleBlockOf(lines, name) {
  const re = new RegExp(`^\\s*${name}:\\s*\\{`)
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(re)
    if (!m) continue
    const rest = lines[i].slice(m[0].length)
    // 单行样式块(`searchRow: { paddingHorizontal: rnSpacing.md, ... },`):第十三轮补,
    // 旧实现只认 `name: {` 独占一行,单行写法整块被跳过(AiAssistantScreen 等 5 处因此漏网)。
    // firstLine = body[0] 所在的 1-based 行号(单行块就是声明那一行;多行块是声明下一行),
    // 判据行号一律用 firstLine + k,修掉单行块报成下一行(MemoryScreen 531 报 532)的错位。
    if (rest.includes('}')) {
      const close = rest.lastIndexOf('}')
      const inner = rest.slice(0, close)
      const body = inner.trim() ? [inner] : []
      return { declLine: i + 1, firstLine: i + 1, body }
    }
    let depth = 1
    let j = i + 1
    const body = []
    while (j < lines.length) {
      depth += braceDelta(lines[j])
      if (depth <= 0) break
      body.push(lines[j])
      j++
    }
    return { declLine: i + 1, firstLine: i + 2, body }
  }
  return null
}

/** R10:固定顶部区带水平内边距(会与骨架 gut 叠成 24~32dp)的行号;行内 `spacing-role-exempt:` 豁免。
 *  2026-12-16 第十二轮(真机「排行榜前三甲卡片左右比列表窄一档」):名单之外再走 JSX 区扫描 ——
 *  主滚动体之前挂的 `<View style={styles.X}>` 不看名字逐个判,名单漏登的新容器(如 podiumRow)同样拦得住。 */
function fixedTopHorizontalPaddingViolations(source) {
  const lines = source.split(/\r?\n/)
  const hits = new Set()
  const judged = new Set()
  const judge = (name) => {
    if (judged.has(name)) return
    judged.add(name)
    const block = styleBlockOf(lines, name)
    if (!block) return
    if (SURFACE_MARK.test(block.body.join('\n'))) return
    block.body.forEach((l, k) => {
      if (EXEMPT_MARK.test(l)) return
      if (!/^\s*(paddingHorizontal|paddingLeft|paddingRight)\s*:/.test(l)) return
      if (
        /^\s*(paddingHorizontal|paddingLeft|paddingRight)\s*:\s*(0|rnSpacingFor\.pagePadX)\b/.test(
          l,
        )
      )
        return
      hits.add(block.firstLine + k)
    })
  }
  // 一路(第十一轮):样式块名命中固定顶部区名单,且确实挂在 JSX 上、不全挂在页头里。
  const headerRanges = []
  for (let idx = 0; ;) {
    const open = source.indexOf('<PageShell.Header', idx)
    if (open < 0) break
    const close = source.indexOf('</PageShell.Header>', open)
    if (close < 0) break
    headerRanges.push([open, close])
    idx = close + 1
  }
  for (const l of lines) {
    const decl = l.match(/^\s*(\w+):\s*\{\s*$/)
    if (!decl || !FIXED_TOP_NAMES.test(decl[1])) continue
    const uses = [...source.matchAll(new RegExp(`styles\\.${decl[1]}\\b`, 'g'))].map(
      (m) => m.index ?? -1,
    )
    if (uses.length === 0) continue
    if (headerRanges.length && uses.every((at) => headerRanges.some(([a, b]) => at > a && at < b)))
      continue
    judge(decl[1])
  }
  // 二路(第十二轮):主滚动体之前 JSX 上挂的 <View style={styles.X}> 容器,不看名单逐个判。
  const region = beforeScrollableJsx(source)
  if (region) {
    for (const m of region.matchAll(/<View\b[\s\S]*?>/g)) {
      const tag = m[0]
      if (!/\bstyle\s*=/.test(tag)) continue
      for (const s of tag.matchAll(/styles\.(\w+)/g)) judge(s[1])
    }
  }
  return [...hits].sort((a, b) => a - b)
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

/* ===== R16-R21(2026-12-19 李总「顶部标题栏到底部第一个容器间距必须所有页都统一 做好守门」) ===== */

/** R16 PageFrame 顶部呼吸锁死:有页头时必须等于 effectiveHeaderHeight + rnSpacingFor.pagePadTop,
 *  不得再用 max(baseTop, headerGap) 让屏内 paddingTop 放大顶部间距。 */
function pageHeaderGapLockViolations(source) {
  const out = []
  if (!/rnSpacingFor\.pagePadTop/.test(source)) {
    out.push('PageFrame 未消费 rnSpacingFor.pagePadTop(顶部呼吸必须走唯一角色)')
  }
  if (
    /Math\.max\(0,\s*headerGap\s*-\s*baseTop\)/.test(source) ||
    /Math\.max\(\s*baseTop/.test(source) ||
    /baseTop\s*\+\s*extraTop/.test(source)
  ) {
    out.push('PageFrame 顶部呼吸仍允许屏内 baseTop 覆写(必须锁死页头高 + pagePadTop)')
  }
  if (!/effectiveHeaderHeight\s*\+\s*headerGap/.test(source)) {
    out.push('PageFrame 未按 effectiveHeaderHeight + headerGap 计算页头下沿统一呼吸')
  }
  return out
}

/** R17 悬浮顶栏让位常量契约:NAV_CHROME_BAR_HEIGHT = 顶栏壳高;
 *  NAV_CHROME_OVERLAY_HEIGHT = 顶栏壳高 + rnSpacingFor.pagePadTop;禁再用 TAB_BAR_GAP_TOP_PX 参与让位。 */
function navChromeOverlayContractViolations(source) {
  const out = []
  if (!/NAV_CHROME_BAR_HEIGHT\s*=\s*HEADER_HEIGHT_PX\b/.test(source)) {
    out.push('NavChrome 未定义 NAV_CHROME_BAR_HEIGHT = HEADER_HEIGHT_PX(共享屏自消费 pagePadTop 的宿主只让出壳高)')
  }
  if (
    !/NAV_CHROME_OVERLAY_HEIGHT\s*=\s*HEADER_HEIGHT_PX\s*\+\s*rnSpacingFor\.pagePadTop\b/.test(
      source,
    )
  ) {
    out.push('NavChrome 的 NAV_CHROME_OVERLAY_HEIGHT 必须 = HEADER_HEIGHT_PX + rnSpacingFor.pagePadTop')
  }
  if (/TAB_BAR_GAP_TOP_PX/.test(source)) {
    out.push('NavChrome 仍引用 TAB_BAR_GAP_TOP_PX 旧顶隙常量(会让顶部呼吸变成 6 而非统一 pagePadTop)')
  }
  return out
}

/** R17 悬浮顶栏屏:必须使用 NAV_CHROME_OVERLAY_HEIGHT / NAV_CHROME_BAR_HEIGHT 统一让位;
 *  使用 BAR_HEIGHT 的宿主所渲染共享屏必须自带 rnSpacingFor.pagePadTop(否则顶部间距会变 0)。 */
function overlayScreenTopGapViolations(source, { sharedHasPagePadTop = false } = {}) {
  const out = []
  const hasFull = /NAV_CHROME_OVERLAY_HEIGHT/.test(source)
  const hasBar = /NAV_CHROME_BAR_HEIGHT/.test(source)
  if (!hasFull && !hasBar) {
    out.push('悬浮顶栏屏未使用 NAV_CHROME_OVERLAY_HEIGHT / NAV_CHROME_BAR_HEIGHT 统一顶部让位')
  }
  if (hasBar && !sharedHasPagePadTop) {
    out.push('使用 NAV_CHROME_BAR_HEIGHT 但渲染的共享屏首块未消费 rnSpacingFor.pagePadTop(顶部呼吸会变 0)')
  }
  if (/TAB_BAR_GAP_TOP_PX/.test(source)) {
    out.push('悬浮顶栏屏仍引用 TAB_BAR_GAP_TOP_PX 旧让位常量')
  }
  return out
}

/** R18 进流 NavChrome 屏:自身或所渲染共享屏必须消费 rnSpacingFor.pagePadTop;
 *  </NavChrome> 后首个 JSX 容器不得用 className 的 pt-N 硬编码顶部间距。 */
function navFlowScreenTopGapViolations(source, { sharedHasPagePadTop = false } = {}) {
  const out = []
  if (!/rnSpacingFor\.pagePadTop/.test(source) && !sharedHasPagePadTop) {
    out.push('进流 NavChrome 屏标题栏下沿到首块未消费 rnSpacingFor.pagePadTop(自身与共享屏源文件都未命中)')
  }
  const closeAt = source.indexOf('</NavChrome>')
  if (closeAt >= 0) {
    const after = source.slice(closeAt + '</NavChrome>'.length, closeAt + 1500)
    const firstTag = after.match(/<[A-Za-z][\w.]*[^>]*>/)
    if (firstTag) {
      const pt = firstTag[0].match(/\bpt-(?:[1-9]\d*|\[[^\]]+\])/)
      if (pt) {
        out.push(`</NavChrome> 后首个容器用 className 硬编码顶部间距 ${pt[0]}(应使用 rnSpacingFor.pagePadTop)`)
      }
    }
  }
  return out
}

/** R19 嵌入式 PageShell/PageFrame:宿主只让出页头高度,内层共享屏/子组件必须消费 pagePadTop。 */
function embeddedPageShellTopGapViolations(source, { childHasPagePadTop = false } = {}) {
  const hasEmbedded = /<(?:PageShell|PageFrame)\b[^>]*\bembedded\b/.test(source)
  if (!hasEmbedded) return []
  if (/rnSpacingFor\.pagePadTop/.test(source) || childHasPagePadTop) return []
  return ['嵌入式 PageShell/PageFrame 屏未消费 rnSpacingFor.pagePadTop(渲染的子组件源文件也未命中,顶部呼吸会变 0)']
}

/** R20 自带页头的共享独立屏(未走 PageShell/NavChrome):文件或其独立样式模块必须消费 pagePadTop。 */
function customHeaderScreenTopGapViolations(source, { sideSources = [] } = {}) {
  const looksCustomHeader =
    !/<(?:PageShell|PageFrame|NavChrome)\b/.test(source) &&
    (/BackChevron/.test(source) || /<MasterTasksHeader\b/.test(source))
  if (!looksCustomHeader) return []
  if (/rnSpacingFor\.pagePadTop/.test(source) || sideSources.some((s) => /rnSpacingFor\.pagePadTop/.test(s))) {
    return []
  }
  return ['自带页头的共享独立屏未消费 rnSpacingFor.pagePadTop(文件与独立样式模块均未命中)']
}

/** R21 Metro 实际打包读 packages/design-tokens/dist(工作树 dist 不入库)。只改 src 不重建 dist 时,
 *  App 仍会渲染旧档间距(2026-12-19 真机实测:src 已改 12dp,dist 仍为 xl=20dp,首卡间距仍 20dp)。
 *  本地 dist 存在时,其 pagePadTop 必须与 src 同档;dist 不存在则跳过(CI 干净检出无 dist)。 */
function designTokensDistParityViolations(srcSpacing, distSpacing) {
  if (!distSpacing) return []
  const srcRole = srcSpacing?.match(/pagePadTop\s*:\s*'([^']+)'/)?.[1]
  const distRole = distSpacing.match(/pagePadTop\s*:\s*'([^']+)'/)?.[1]
  if (!srcRole || !distRole) return []
  if (srcRole === distRole) return []
  return [
    `packages/design-tokens/src/spacing.ts 的 pagePadTop='${srcRole}' 与 dist/spacing.js 的 '${distRole}' 不一致(Metro 打包读 dist,真机会渲染旧值;请重建 packages/design-tokens)`,
  ]
}

function tryReadRel(relPath) {
  if (!relPath || relPath.startsWith('..')) return null
  return readFace(relPath)
}

function resolveModuleCandidates(baseRel) {
  const norm = baseRel.replaceAll('\\', '/')
  return [`${norm}.tsx`, `${norm}.ts`, `${norm}/index.tsx`, `${norm}/index.ts`]
}

let rnAppIndexCache = null
function rnAppExportMap() {
  if (rnAppIndexCache) return rnAppIndexCache
  const map = new Map()
  const idx = readFace('packages/app/src/index.ts') || ''
  for (const m of idx.matchAll(/export\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"]/g)) {
    const mod = m[2]
    for (const raw of m[1].split(',')) {
      const entry = raw.replace(/\/\*[\s\S]*?\*\//g, '').trim()
      if (!entry || /^type\b/.test(entry)) continue
      const parts = entry.split(/\s+as\s+/)
      const exported = (parts[1] || parts[0]).trim()
      if (exported) map.set(exported, mod)
    }
  }
  rnAppIndexCache = map
  return map
}

function resolveImportFile(fromRel, spec, importedName) {
  if (spec.startsWith('@ihui/rn-app/')) {
    const sub = spec.slice('@ihui/rn-app/'.length)
    return resolveModuleCandidates(`packages/app/src/${sub}`).find((p) => tryReadRel(p))
  }
  if (spec === '@ihui/rn-app') {
    const mod = rnAppExportMap().get(importedName)
    if (!mod) return null
    const base = mod.startsWith('@ihui/rn-app/')
      ? `packages/app/src/${mod.slice('@ihui/rn-app/'.length)}`
      : `packages/app/src/${mod.replace(/^\.\//, '')}`
    return resolveModuleCandidates(base).find((p) => tryReadRel(p))
  }
  if (spec.startsWith('.')) {
    const base = join(dirname(fromRel), spec).replaceAll('\\', '/')
    return resolveModuleCandidates(base).find((p) => tryReadRel(p))
  }
  return null
}

/** 解析文件 import 中真正以 JSX 形式渲染的组件,找出其中是否有源文件(或独立样式模块)消费 pagePadTop。 */
function resolveRenderedComponentHasPagePad(fromRel, source) {
  const importRe = /import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g
  for (const m of source.matchAll(importRe)) {
    const clause = m[1].trim()
    const spec = m[2]
    if (/^type\b/.test(clause)) continue
    const bindings = []
    const named = clause.match(/\{([\s\S]*?)\}/)
    if (named) {
      for (const raw of named[1].split(',')) {
        const entry = raw.replace(/\/\*[\s\S]*?\*\//g, '').trim()
        if (!entry || /^type\b/.test(entry)) continue
        const parts = entry.split(/\s+as\s+/)
        const imported = parts[0].trim()
        const local = (parts[1] || parts[0]).trim()
        if (imported && local) bindings.push({ imported, local })
      }
    }
    const defaultBind = clause.match(/^([A-Za-z_$][\w$]*)\s*(?:,|$)/)
    if (defaultBind) bindings.push({ imported: 'default', local: defaultBind[1] })
    for (const b of bindings) {
      if (!new RegExp(`<\\s*${escapeRegex(b.local)}\\b`).test(source)) continue
      const resolved = resolveImportFile(fromRel, spec, b.imported)
      if (!resolved) continue
      const compSrc = tryReadRel(resolved)
      if (!compSrc) continue
      if (/rnSpacingFor\.pagePadTop/.test(compSrc)) return true
      // 独立样式模块
      for (const s of compSrc.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
        if (!/style/i.test(s[1])) continue
        const ss = resolveLocalStyleModule(resolved, s[1])
        if (ss && /rnSpacingFor\.pagePadTop/.test(ss)) return true
      }
    }
  }
  return false
}

function localStyleSources(rel, source) {
  const out = []
  for (const m of source.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
    if (!/style/i.test(m[1])) continue
    const mod = resolveLocalStyleModule(rel, m[1])
    if (mod) out.push(mod)
  }
  return out
}

function runSelfTest() {
  const badTop = '  body: { paddingTop: rnSpacing.xl },\n'
  const badBottom = "  scroll: {\n    paddingBottom: rnSpacing['2xl'],\n  },\n"
  const badVertical = '  listBody: { paddingVertical: rnSpacing.md },\n'
  const badShorthand = '  content: { padding: rnSpacing.lg },\n'
  const badInline = "        contentContainerStyle={{ paddingBottom: rnSpacing['3xl'] }}\n"
  const badInlineMulti =
    '        contentContainerStyle={{\n          paddingTop: rnSpacing.md,\n        }}\n'
  const badExtraKey = '    contentWrap: {\n      paddingBottom: rnSpacing.lg,\n    },\n'
  const badHoriz = '  content: { paddingHorizontal: rnSpacing.lg },\n'
  const badHorizInline = '        contentContainerStyle={{ paddingHorizontal: rnSpacing.md }}\n'
  const badHorizSide = '  body: { paddingLeft: rnSpacing.sm },\n'
  const local = "  card: {\n    paddingBottom: rnSpacing['2xl'],\n  },\n"
  const localInline = '  <View style={{ paddingVertical: rnSpacing.sm }} />\n'
  const localHoriz = '  card: { paddingHorizontal: rnSpacing.md },\n'
  const exempt =
    "  container: { paddingBottom: rnSpacing['6xl'] + rnSpacing['3xl'] }, // spacing-role-exempt: TabBar 遮挡预留\n"
  const good =
    '  body: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },\n'
  const goodInline =
    '  contentContainerStyle={{ paddingHorizontal: rnSpacingFor.pagePadX, paddingBottom: rnSpacingFor.pageBottom }}\n'
  const commentOnly = '    // 原来是 padding: rnSpacing.lg / paddingBottom: rnSpacing.xl\n'
  const badNum = '  body: { paddingBottom: 36 },\n'
  const badNumInline = '        contentContainerStyle={{ paddingHorizontal: 16 }}\n'
  const zeroNum = '  container: { paddingBottom: 0 },\n'
  const localNum = '  card: { paddingBottom: 36 },\n'
  const derivedNum =
    '  content: { paddingBottom: rnSpacingFor.pageBottom + rnGeometry.fabBox + rnSpacing.sm },\n'
  const exemptNum =
    '  listContent: { paddingBottom: 96 }, // spacing-role-exempt: TabBar 遮挡预留\n'
  const badPadx = '  body: { paddingHorizontal: rnSpacingFor.pagePadX },\n'
  const badPadxInline =
    '        contentContainerStyle={{ paddingHorizontal: rnSpacingFor.pagePadX }}\n'
  const screenPad = '  screenPad: { paddingHorizontal: rnSpacingFor.pagePadX },\n'
  const exemptPadx =
    '  body: { paddingHorizontal: rnSpacingFor.pagePadX }, // spacing-role-exempt: 早期分支\n'
  const badMargh = '  section: { marginHorizontal: rnSpacing.lg },\n'
  const badMarghInline = '  <View style={{ marginHorizontal: rnSpacing.sm }} />\n'
  const exemptMargh = '  marginHorizontal: rnSpacing.sm, // spacing-role-exempt: 气泡局部对齐\n'
  const zeroMargh = '  card: { marginHorizontal: 0 },\n'
  const badRpx = '  scrollContent: { paddingBottom: rpx(40) },\n'
  const badRpxInline = '        contentContainerStyle={{ paddingHorizontal: rpx(32) }}\n'
  const localRpx = '  card: { padding: rpx(24) },\n'
  const exemptRpx =
    '  scrollContent: { paddingBottom: rpx(40) }, // spacing-role-exempt: 历史遗留\n'
  const cases = [
    ['body paddingTop 引档', pageLevelSpacingViolations(badTop).length === 1],
    ['跨行 paddingBottom 引档', pageLevelSpacingViolations(badBottom).length === 1],
    ['paddingVertical 引档', pageLevelSpacingViolations(badVertical).length === 1],
    ['padding 简写引档', pageLevelSpacingViolations(badShorthand).length === 1],
    ['内联 contentContainerStyle 单行', pageLevelSpacingViolations(badInline).length === 1],
    ['内联 contentContainerStyle 跨行', pageLevelSpacingViolations(badInlineMulti).length === 1],
    ['扩充容器名 contentWrap', pageLevelSpacingViolations(badExtraKey).length === 1],
    ['页面级容器 paddingHorizontal 引档', pageLevelSpacingViolations(badHoriz).length === 1],
    [
      '内联 contentContainerStyle paddingHorizontal 引档',
      pageLevelSpacingViolations(badHorizInline).length === 1,
    ],
    ['页面级容器单边 paddingLeft 引档', pageLevelSpacingViolations(badHorizSide).length === 1],
    ['局部容器 card 豁免', pageLevelSpacingViolations(local).length === 0],
    ['局部容器 paddingHorizontal 不判', pageLevelSpacingViolations(localHoriz).length === 0],
    ['非 contentContainerStyle 内联不判', pageLevelSpacingViolations(localInline).length === 0],
    ['行内 spacing-role-exempt 豁免', pageLevelSpacingViolations(exempt).length === 0],
    ['角色写法放行', pageLevelSpacingViolations(good).length === 0],
    ['内联水平角色 pagePadX 放行', pageLevelSpacingViolations(goodInline).length === 0],
    ['注释行不判', pageLevelSpacingViolations(commentOnly).length === 0],
    ['页面级容器 paddingBottom 写死数字', pageLevelNumericPaddingViolations(badNum).length === 1],
    [
      '内联 contentContainerStyle 写死数字',
      pageLevelNumericPaddingViolations(badNumInline).length === 1,
    ],
    ['padding 0 设计归零放行', pageLevelNumericPaddingViolations(zeroNum).length === 0],
    ['局部容器数字不判', pageLevelNumericPaddingViolations(localNum).length === 0],
    ['角色派生表达式放行', pageLevelNumericPaddingViolations(derivedNum).length === 0],
    ['行内豁免数字放行', pageLevelNumericPaddingViolations(exemptNum).length === 0],
    [
      '页面级容器再写 pagePadX 判红',
      pageLevelHorizontalPaddingRoleViolations(badPadx).length === 1,
    ],
    [
      '内联 contentContainerStyle 再写 pagePadX 判红',
      pageLevelHorizontalPaddingRoleViolations(badPadxInline).length === 1,
    ],
    [
      'screenPad 局部样式名不在页面级名单放行',
      pageLevelHorizontalPaddingRoleViolations(screenPad).length === 0,
    ],
    ['行内豁免 pagePadX 放行', pageLevelHorizontalPaddingRoleViolations(exemptPadx).length === 0],
    [
      '页面级区块 marginHorizontal 引档判红',
      pageLevelHorizontalMarginViolations(badMargh).length === 1,
    ],
    [
      '内联 marginHorizontal 引档判红',
      pageLevelHorizontalMarginViolations(badMarghInline).length === 1,
    ],
    [
      '行内豁免 marginHorizontal 放行',
      pageLevelHorizontalMarginViolations(exemptMargh).length === 0,
    ],
    ['marginHorizontal 0 放行', pageLevelHorizontalMarginViolations(zeroMargh).length === 0],
    ['页面级容器 padding 写 rpx() 判红', pageLevelRpxPaddingViolations(badRpx).length === 1],
    [
      '内联 contentContainerStyle 写 rpx() 判红',
      pageLevelRpxPaddingViolations(badRpxInline).length === 1,
    ],
    ['局部容器 card 写 rpx() 不判', pageLevelRpxPaddingViolations(localRpx).length === 0],
    ['行内豁免 rpx() 放行', pageLevelRpxPaddingViolations(exemptRpx).length === 0],
    [
      '屏内裸数字 marginHorizontal 判红',
      inlineNumericHorizontalViolations('  <View style={{ marginHorizontal: 16 }} />\n').length ===
        1,
    ],
    [
      '屏内裸数字 paddingHorizontal 判红',
      inlineNumericHorizontalViolations('  card: { paddingHorizontal: 12 },\n').length === 1,
    ],
    [
      '裸数字单边 paddingLeft 判红',
      inlineNumericHorizontalViolations('  row: { paddingLeft: 20 },\n').length === 1,
    ],
    [
      '裸数字 0 设计归零放行',
      inlineNumericHorizontalViolations('  card: { marginHorizontal: 0 },\n').length === 0,
    ],
    [
      'rpx/档位/角色都不算裸数字',
      inlineNumericHorizontalViolations(
        '  a: { paddingHorizontal: rpx(12) },\n  b: { paddingHorizontal: rnSpacing.sm },\n  c: { paddingHorizontal: rnSpacingFor.pagePadX },\n  d: { paddingHorizontal: pad },\n',
      ).length === 0,
    ],
    [
      '裸数字注释行不判',
      inlineNumericHorizontalViolations('  // 旧写法 paddingHorizontal: 16\n').length === 0,
    ],
    [
      '裸数字行内豁免放行',
      inlineNumericHorizontalViolations(
        '  a: { paddingHorizontal: 12 }, // spacing-role-exempt: 气泡内缩\n',
      ).length === 0,
    ],
    [
      '固定顶部区搜索条自带水平内距判红',
      fixedTopHorizontalPaddingViolations(
        "  searchRow: {\n    paddingHorizontal: rnSpacing['sm-loose'],\n  },\n  <View style={styles.searchRow} />\n",
      ).length === 1,
    ],
    [
      '固定顶部区筛选条自带水平内距判红',
      fixedTopHorizontalPaddingViolations(
        '  filterRow: {\n    paddingHorizontal: rnSpacing.md,\n  },\n  <View style={styles.filterRow} />\n',
      ).length === 1,
    ],
    [
      '零引用样式块不在 R10 计数面',
      fixedTopHorizontalPaddingViolations(
        '  headerBar: {\n    paddingHorizontal: rnSpacing.lg,\n  },\n',
      ).length === 0,
    ],
    [
      '挂在页头卡里的页签条不算固定顶部区',
      fixedTopHorizontalPaddingViolations(
        '  tabRow: {\n    paddingHorizontal: rnSpacing.lg,\n  },\n  <PageShell.Header footer={<ScrollView contentContainerStyle={styles.tabRow} />}></PageShell.Header>\n',
      ).length === 0,
    ],
    [
      '有面色块自带内距放行',
      fixedTopHorizontalPaddingViolations(
        '  header: {\n    backgroundColor: tk.surface.card,\n    paddingHorizontal: rnSpacing.md,\n  },\n',
      ).length === 0,
    ],
    [
      'cardSurface 展开的面块放行',
      fixedTopHorizontalPaddingViolations(
        '  header: {\n    ...cardSurface(tk),\n    paddingHorizontal: rnSpacing.md,\n  },\n',
      ).length === 0,
    ],
    [
      '固定顶部区 0 / pagePadX 放行',
      fixedTopHorizontalPaddingViolations(
        '  searchRow: {\n    paddingHorizontal: 0,\n  },\n  tabRow: {\n    paddingHorizontal: rnSpacingFor.pagePadX,\n  },\n',
      ).length === 0,
    ],
    [
      '非固定顶部区名字(card)不判',
      fixedTopHorizontalPaddingViolations('  card: {\n    paddingHorizontal: rnSpacing.md,\n  },\n')
        .length === 0,
    ],
    [
      '固定顶部区行内豁免放行',
      fixedTopHorizontalPaddingViolations(
        '  searchRow: {\n    paddingHorizontal: rnSpacing.sm, // spacing-role-exempt: 输入框凹槽\n  },\n',
      ).length === 0,
    ],
    [
      '固定顶部区名单外的新容器(podiumRow)同样判红',
      fixedTopHorizontalPaddingViolations(
        "  podiumRow: {\n    paddingHorizontal: rnSpacing['sm-loose'],\n  },\n  <PageShell>\n    <View style={styles.podiumRow} />\n    <FlatList />\n  </PageShell>\n",
      ).length === 1,
    ],
    [
      '名单外容器已有面色自带内距放行',
      fixedTopHorizontalPaddingViolations(
        '  podiumRow: {\n    backgroundColor: tk.surface.card,\n    paddingHorizontal: rnSpacing.md,\n  },\n  <PageShell>\n    <View style={styles.podiumRow} />\n    <FlatList />\n  </PageShell>\n',
      ).length === 0,
    ],
    [
      '名单外容器行内豁免放行',
      fixedTopHorizontalPaddingViolations(
        "  podiumRow: {\n    paddingHorizontal: rnSpacing['sm-loose'], // spacing-role-exempt: 凹槽\n  },\n  <PageShell>\n    <View style={styles.podiumRow} />\n    <FlatList />\n  </PageShell>\n",
      ).length === 0,
    ],
    [
      'Text 文本节点不算固定区容器',
      fixedTopHorizontalPaddingViolations(
        '  errorText: {\n    paddingHorizontal: rnSpacing.sm,\n  },\n  <PageShell>\n    <Text style={styles.errorText}>x</Text>\n    <FlatList />\n  </PageShell>\n',
      ).length === 0,
    ],
    [
      '页头区间在 JSX 区扫描里同样剔除',
      fixedTopHorizontalPaddingViolations(
        '  tabRow: {\n    paddingHorizontal: rnSpacing.lg,\n  },\n  <PageShell>\n    <PageShell.Header>\n      <View style={styles.tabRow} />\n    </PageShell.Header>\n    <FlatList />\n  </PageShell>\n',
      ).length === 0,
    ],
    [
      '名单与 JSX 区两路命中同一块不重复计数',
      fixedTopHorizontalPaddingViolations(
        "  searchRow: {\n    paddingHorizontal: rnSpacing['sm-loose'],\n  },\n  <PageShell>\n    <View style={styles.searchRow} />\n    <FlatList />\n  </PageShell>\n",
      ).length === 1,
    ],
    [
      '单行样式块固定顶部区同样判红(第十三轮补漏)',
      fixedTopHorizontalPaddingViolations(
        "  searchRow: { paddingHorizontal: rnSpacing['sm-loose'], marginTop: rnSpacing.sm },\n  <PageShell>\n    <View style={styles.searchRow} />\n    <FlatList />\n  </PageShell>\n",
      ).length === 1,
    ],
    [
      '单行样式块固定顶部区行号落在声明行不错位',
      fixedTopHorizontalPaddingViolations(
        "  searchRow: { paddingHorizontal: rnSpacing['sm-loose'], marginTop: rnSpacing.sm },\n  <PageShell>\n    <View style={styles.searchRow} />\n    <FlatList />\n  </PageShell>\n",
      )[0] === 1,
    ],
    // R11(第十三轮):PageFrame 正文顶层透明包装容器的结构判据(TS AST,详见 scripts/lib/rn-page-wrapper-spacing.mjs)
    [
      'R11 样式表带 as / satisfies 同样识别(第十三轮补漏)',
      pageFrameWrapperSpacingViolations(
        '<PageShell><View style={styles.section} /></PageShell>\nconst s = StyleSheet.create({ section: { padding: rnSpacing.md } } satisfies Record<string, ViewStyle>)',
      ).length === 1 &&
        pageFrameWrapperSpacingViolations(
          '<PageShell><View style={styles.actions} /></PageShell>\nconst s = StyleSheet.create({ actions: { paddingHorizontal: rnSpacing.lg } } as Record<string, ViewStyle>)',
        ).length === 1,
    ],
    [
      'R11 顶层行容器 paddingHorizontal 判红',
      pageFrameWrapperSpacingViolations(
        "<PageShell><View style={styles.podiumRow} /><FlatList /></PageShell>\nconst s=StyleSheet.create({ podiumRow: { flexDirection: 'row', paddingHorizontal: rnSpacing['sm-loose'], gap: 8 } })",
      ).length === 1,
    ],
    [
      'R11 滚动体内透明竖向包装 padding 判红',
      pageFrameWrapperSpacingViolations(
        '<PageShell><ScrollView><View style={styles.wrap}><Text>x</Text></View></ScrollView></PageShell>\nconst s=StyleSheet.create({ wrap: { padding: rnSpacing.lg } })',
      ).length === 1,
    ],
    [
      'R11 有面色块卡片内距放行',
      pageFrameWrapperSpacingViolations(
        "<PageShell><ScrollView><View style={styles.card}><Text>x</Text></View></ScrollView></PageShell>\nconst s=StyleSheet.create({ card: { backgroundColor: '#fff', paddingHorizontal: rnSpacing.md } })",
      ).length === 0,
    ],
    [
      'R11 cardSurface 展开的面块放行',
      pageFrameWrapperSpacingViolations(
        '<PageShell><ScrollView><View style={styles.card} /></ScrollView></PageShell>\nconst s=StyleSheet.create({ card: { ...cardSurface(tk), padding: rnSpacing.md } })',
      ).length === 0,
    ],
    [
      'R11 内联 paddingHorizontal 判红',
      pageFrameWrapperSpacingViolations(
        '<PageShell><ScrollView><View style={{ paddingHorizontal: 12 }} /></ScrollView></PageShell>',
      ).length === 1,
    ],
    [
      'R11 单行样式块 paddingHorizontal 判红',
      pageFrameWrapperSpacingViolations(
        "<PageShell><View style={styles.searchRow} /><FlatList /></PageShell>\nconst s=StyleSheet.create({ searchRow: { paddingHorizontal: rnSpacing['sm-loose'], marginTop: rnSpacing.sm } })",
      ).length === 1,
    ],
    [
      'R11 行内 spacing-role-exempt 豁免',
      pageFrameWrapperSpacingViolations(
        '<PageShell><View style={styles.searchRow} /><FlatList /></PageShell>\nconst s=StyleSheet.create({ searchRow: { paddingHorizontal: rnSpacing.sm, // spacing-role-exempt: 凹槽\n } })',
      ).length === 0,
    ],
    [
      'R11 marginLeft auto 放行',
      pageFrameWrapperSpacingViolations(
        "<PageShell><View style={styles.w} /></PageShell>\nconst s=StyleSheet.create({ w: { marginLeft: 'auto' } })",
      ).length === 0,
    ],
    [
      'R11 页头卡内部不判',
      pageFrameWrapperSpacingViolations(
        '<PageShell><PageShell.Header><View style={styles.h} /></PageShell.Header><View style={styles.w} /></PageShell>\nconst s=StyleSheet.create({ h: { paddingHorizontal: rnSpacing.md }, w: { paddingVertical: rnSpacing.md } })',
      ).length === 0,
    ],
    [
      'R11 Fragment 内包装同样判红',
      pageFrameWrapperSpacingViolations(
        '<PageShell><><View style={styles.w} /></></PageShell>\nconst s=StyleSheet.create({ w: { marginHorizontal: rnSpacing.sm } })',
      ).length === 1,
    ],
    [
      'R11 FlatList renderItem 透明行 paddingHorizontal 判红',
      pageFrameWrapperSpacingViolations(
        '<PageShell><FlatList renderItem={({item}) => <View style={styles.row}><Text>{item}</Text></View>} /></PageShell>\nconst s=StyleSheet.create({ row: { paddingHorizontal: rnSpacing.md } })',
      ).length === 1,
    ],
    [
      'R11 主滚动体 style 自带 paddingHorizontal 判红',
      pageFrameWrapperSpacingViolations(
        '<PageShell><ScrollView style={styles.wrap} /></PageShell>\nconst s=StyleSheet.create({ wrap: { paddingHorizontal: rnSpacing.md } })',
      ).length === 1,
    ],
    [
      'R11 导入样式模块(createXxxStyles)里的水平留白同样判红',
      pageFrameWrapperSpacingViolations(
        "<PageShell><View style={styles.hero} /></PageShell>\nimport { createXStyles } from './x-styles'\nconst styles = useMemo(() => createXStyles(tk), [tk])",
        {
          resolveSource: (spec) =>
            spec === './x-styles'
              ? 'export const createXStyles = (tk) => StyleSheet.create({ hero: { paddingHorizontal: rnSpacing.md } })'
              : null,
        },
      ).length === 1,
    ],
    [
      'R11 同页导入的无关样式模块同名键不冒充(不误报)',
      pageFrameWrapperSpacingViolations(
        "<PageShell><ScrollView style={styles.scroll} /></PageShell>\nimport { STUDENT_PALETTE } from './student-styles'\nimport { createXStyles } from './x-styles'\nconst styles = createXStyles()",
        {
          resolveSource: (spec) =>
            spec === './x-styles'
              ? 'export const createXStyles = () => StyleSheet.create({ scroll: { paddingVertical: rnSpacing.md } })'
              : 'export const STUDENT_PALETTE = {}\nexport const createStudentStyles = () => StyleSheet.create({ scroll: { padding: rnSpacing.md } })',
        },
      ).length === 0,
    ],
    [
      'R11 主滚动体 contentContainerStyle 单边 paddingLeft 判红',
      pageFrameWrapperSpacingViolations(
        '<PageShell><ScrollView contentContainerStyle={styles.sc} /></PageShell>\nconst s=StyleSheet.create({ sc: { paddingLeft: rnSpacing.sm } })',
      ).length === 1,
    ],
    [
      'R11 主滚动体 contentContainerStyle paddingHorizontal 被骨架覆盖放行',
      pageFrameWrapperSpacingViolations(
        '<PageShell><ScrollView contentContainerStyle={styles.sc} /></PageShell>\nconst s=StyleSheet.create({ sc: { paddingHorizontal: rnSpacing.sm } })',
      ).length === 0,
    ],
    [
      'R11 局部 renderX() 里的透明容器同样判红',
      pageFrameWrapperSpacingViolations(
        '<PageShell>{renderBar()}<FlatList /></PageShell>\nconst renderBar = () => (<View style={{ paddingHorizontal: rnSpacing.md }} />)\nconst s=StyleSheet.create({})',
      ).length === 1,
    ],
    [
      'R11 className 的 px-4 同样判红(NativeWind)',
      pageFrameWrapperSpacingViolations(
        '<PageShell><View className="flex-row px-4"><Text>x</Text></View><FlatList /></PageShell>',
      ).length === 1,
    ],
    [
      'R11 className 的 px-0 归零放行',
      pageFrameWrapperSpacingViolations(
        '<PageShell><View className="px-0"><Text>x</Text></View></PageShell>',
      ).length === 0,
    ],
    [
      'R11 className 有面色块放行',
      pageFrameWrapperSpacingViolations(
        '<PageShell><View className="rounded-md bg-card p-3"><Text>x</Text></View></PageShell>',
      ).length === 0,
    ],
    [
      'R11 absolute 浮层不判',
      pageFrameWrapperSpacingViolations(
        "<PageShell><View style={styles.overlay}></View></PageShell>\nconst s=StyleSheet.create({ overlay: { position: 'absolute', padding: rnSpacing.lg } })",
      ).length === 0,
    ],
    [
      'R11 无 PageShell 的独立屏不判',
      pageFrameWrapperSpacingViolations(
        '<View style={styles.w} />\nconst s=StyleSheet.create({ w: { paddingHorizontal: rnSpacing.md } })',
      ).length === 0,
    ],
    // R12(第十四轮):全量间距属性/局部常量/className 任意值必须走 token
    [
      'R12 裸数字 padding 判红',
      rnSpacingTokenViolations('const s={ card: { padding: 12 } }').length === 1,
    ],
    [
      'R12 rnSpacing token 放行',
      rnSpacingTokenViolations(
        'const s={ card: { padding: rnSpacing.md, gap: rnSpacingFor.cardGap } }',
      ).length === 0,
    ],
    [
      'R12 rpx 裸数字判红',
      rnSpacingTokenViolations('const s={ card: { padding: rpx(24) } }').length === 1,
    ],
    [
      'R12 rpx(taroSpacing) token 放行',
      rnSpacingTokenViolations('const s={ card: { padding: rpx(taroSpacing.md) } }').length === 0,
    ],
    [
      'R12 局部写死间距常量判红',
      rnSpacingTokenViolations('const CARD_GAP = 12\nconst s={ list: { gap: CARD_GAP } }')
        .length === 2,
    ],
    [
      'R12 token 派生表达式放行',
      rnSpacingTokenViolations('const s={ card: { padding: rnSpacingFor.cardPad + rnSpacing.xs } }')
        .length === 0,
    ],
    [
      'R12 行内 spacing-role-exempt 豁免',
      rnSpacingTokenViolations('const s={ card: { gap: 2 } } // spacing-role-exempt: 发丝缝')
        .length === 0,
    ],
    [
      'R12 className 裸任意间距判红',
      rnSpacingTokenViolations('<View className="px-[16px] py-[4rpx]" />', 'a.tsx').length === 1,
    ],
    [
      'R12 className 历史 r 刻度类判红',
      rnSpacingTokenViolations('<View className="p-r40" />', 'a.tsx').length === 1,
    ],
    [
      'R12 className 标准档位与 token 名放行',
      rnSpacingTokenViolations('<View className="px-4 py-md gap-2" />', 'a.tsx').length === 0,
    ],
    // R13:共享规格/外观档案常量必须走 rnSpacing / rnSpacingFor
    [
      'R13 共享规格裸数字间距常量判红',
      sharedSpacingSpecViolations('export const CARD_GAP_PX = 12').length === 1,
    ],
    [
      'R13 共享规格 token 常量放行',
      sharedSpacingSpecViolations(
        'import { rnSpacing } from "@ihui/design-tokens"\nexport const CARD_GAP_PX = rnSpacing.md',
      ).length === 0,
    ],
    [
      'R13 排版字距 letterSpacing 不误判',
      sharedSpacingSpecViolations('export const TITLE_LETTER_SPACING_PX = 0.5').length === 0,
    ],
    // R14:列表分隔器高度必须走卡片间距角色
    [
      'R14 列表分隔器 height 走 cardGap 放行',
      listSeparatorRoleViolations(
        '<FlatList ItemSeparatorComponent={() => <View style={{ height: rnSpacingFor.cardGap }} />} />',
        'x.tsx',
      ).length === 0,
    ],
    [
      'R14 列表分隔器 height 写普通档位判红',
      listSeparatorRoleViolations(
        '<FlatList ItemSeparatorComponent={() => <View style={{ height: rnSpacing.md }} />} />',
        'x.tsx',
      ).length === 1,
    ],
    [
      'R14 列表分隔器引用样式表 cardGap 放行',
      listSeparatorRoleViolations(
        '<FlatList ItemSeparatorComponent={Separator} />\nconst Separator = () => <View style={styles.sep} />\nconst styles = { sep: { height: rnSpacingFor.cardGap } }',
        'x.tsx',
      ).length === 0,
    ],
    // R15:卡片间距唯一语义角色 rnSpacingFor.cardGap(2026-12-18 第十五轮)
    [
      'R15 卡片容器 gap 写普通档位判红',
      cardGapRoleViolations(
        `const styles = StyleSheet.create({ root: { gap: rnSpacing.sm }, a: { ...cardSurface(tk) }, b: { ...cardSurface(tk) } })
const X = () => <View style={styles.root}><View style={styles.a} /><View style={styles.b} /></View>`,
        'x.tsx',
      ).some((v) => v.detail.includes('相邻卡片间距')),
    ],
    [
      'R15 卡片容器 gap 走 cardGap 放行',
      cardGapRoleViolations(
        `const styles = StyleSheet.create({ root: { gap: rnSpacingFor.cardGap }, a: { ...cardSurface(tk) }, b: { ...cardSurface(tk) } })
const X = () => <View style={styles.root}><View style={styles.a} /><View style={styles.b} /></View>`,
        'x.tsx',
      ).length === 0,
    ],
    [
      'R15 卡片纵向 margin 写普通档位判红',
      cardGapRoleViolations(
        `const styles = StyleSheet.create({ root: {}, a: { ...cardSurface(tk), marginBottom: rnSpacing.sm }, b: { ...cardSurface(tk) } })
const X = () => <View style={styles.root}><View style={styles.a} /><View style={styles.b} /></View>`,
        'x.tsx',
      ).some((v) => v.detail.includes('卡片样式')),
    ],
    [
      'R15 卡片纵向 margin 走 cardGap 放行',
      cardGapRoleViolations(
        `const styles = StyleSheet.create({ root: {}, a: { ...cardSurface(tk), marginBottom: rnSpacingFor.cardGap }, b: { ...cardSurface(tk) } })
const X = () => <View style={styles.root}><View style={styles.a} /><View style={styles.b} /></View>`,
        'x.tsx',
      ).length === 0,
    ],
    [
      'R15 容器 gap 与卡片 margin 叠加成双倍判红',
      cardGapRoleViolations(
        `const styles = StyleSheet.create({ root: { gap: rnSpacingFor.cardGap }, a: { ...cardSurface(tk), marginBottom: rnSpacingFor.cardGap }, b: { ...cardSurface(tk) } })
const X = () => <View style={styles.root}><View style={styles.a} /><View style={styles.b} /></View>`,
        'x.tsx',
      ).some((v) => v.detail.includes('相邻卡片间距')),
    ],
    [
      'R15 横向行容器不误判',
      cardGapRoleViolations(
        `const styles = StyleSheet.create({ root: { flexDirection: 'row', gap: rnSpacing.sm }, a: { ...cardSurface(tk) }, b: { ...cardSurface(tk) } })
const X = () => <View style={styles.root}><View style={styles.a} /><View style={styles.b} /></View>`,
        'x.tsx',
      ).length === 0,
    ],
    [
      'R15 内联卡片 margin 写普通档位判红',
      cardGapRoleViolations(
        `const X = () => <View style={[cardSurface(tk), { marginBottom: rnSpacing.sm }]} />`,
        'x.tsx',
      ).some((v) => v.detail.includes('内联卡片样式')),
    ],
    [
      'R15 无分隔器 FlatList 卡片内容 gap 写普通档位判红',
      cardGapRoleViolations(
        `const styles = StyleSheet.create({ list: { gap: rnSpacing.sm }, card: { ...cardSurface(tk) } })
const X = () => <FlatList data={[]} contentContainerStyle={styles.list} renderItem={() => <View style={styles.card} />} />`,
        'x.tsx',
      ).some((v) => v.detail.includes('FlatList')),
    ],
    [
      'R15 无分隔器 FlatList 卡片内容 gap 走 cardGap 放行',
      cardGapRoleViolations(
        `const styles = StyleSheet.create({ list: { gap: rnSpacingFor.cardGap }, card: { ...cardSurface(tk) } })
const X = () => <FlatList data={[]} contentContainerStyle={styles.list} renderItem={() => <View style={styles.card} />} />`,
        'x.tsx',
      ).length === 0,
    ],
    [
      'R15 手写 surface.card 卡片样式纵向 margin 写普通档位判红',
      cardGapRoleViolations(
        `const styles = StyleSheet.create({ card: { backgroundColor: tk.surface.card, borderRadius: rnRadiusFor.card, padding: rnSpacing.md, marginTop: rnSpacing.sm } })`,
        'x.tsx',
      ).some((v) => v.detail.includes('卡片样式')),
    ],
    [
      'R15 手写 surface.card 卡片样式纵向 margin 走 cardGap 放行',
      cardGapRoleViolations(
        `const styles = StyleSheet.create({ card: { backgroundColor: tk.surface.card, borderRadius: rnRadiusFor.card, padding: rnSpacing.md, marginTop: rnSpacingFor.cardGap } })`,
        'x.tsx',
      ).length === 0,
    ],
    // R16-R20(2026-12-19):顶部标题栏下沿到首块容器统一 pagePadTop
    [
      'R16 PageFrame 锁死页头高 + pagePadTop 放行',
      pageHeaderGapLockViolations(
        'const headerGap = rnSpacingFor.pagePadTop; const lockedTop = effectiveHeaderHeight + headerGap',
      ).length === 0,
    ],
    [
      'R16 PageFrame 仍用 max(baseTop, headerGap) 判红',
      pageHeaderGapLockViolations(
        'const headerGap = rnSpacingFor.pagePadTop; const extraTop = effectiveHeaderHeight + Math.max(0, headerGap - baseTop)',
      ).length > 0,
    ],
    [
      'R17 NavChrome 统一让位常量契约放行',
      navChromeOverlayContractViolations(
        'export const NAV_CHROME_BAR_HEIGHT = HEADER_HEIGHT_PX\nexport const NAV_CHROME_OVERLAY_HEIGHT = HEADER_HEIGHT_PX + rnSpacingFor.pagePadTop',
      ).length === 0,
    ],
    [
      'R17 NavChrome 回潮 TAB_BAR_GAP_TOP_PX 判红',
      navChromeOverlayContractViolations(
        'export const NAV_CHROME_OVERLAY_HEIGHT = HEADER_HEIGHT_PX + TAB_BAR_GAP_TOP_PX',
      ).length > 0,
    ],
    [
      'R17 悬浮屏使用 OVERLAY_HEIGHT 放行',
      overlayScreenTopGapViolations('paddingTop: NAV_CHROME_OVERLAY_HEIGHT').length === 0,
    ],
    [
      'R17 悬浮屏用 BAR_HEIGHT 且共享屏自消费 pagePadTop 放行',
      overlayScreenTopGapViolations('paddingTop: NAV_CHROME_BAR_HEIGHT', {
        sharedHasPagePadTop: true,
      }).length === 0,
    ],
    [
      'R17 悬浮屏用 BAR_HEIGHT 但共享屏未消费 pagePadTop 判红',
      overlayScreenTopGapViolations('paddingTop: NAV_CHROME_BAR_HEIGHT', {
        sharedHasPagePadTop: false,
      }).length > 0,
    ],
    [
      'R17 悬浮屏不用统一常量判红',
      overlayScreenTopGapViolations('paddingTop: 62').length > 0,
    ],
    [
      'R18 进流屏自身消费 pagePadTop 放行',
      navFlowScreenTopGapViolations('paddingTop: rnSpacingFor.pagePadTop').length === 0,
    ],
    [
      'R18 进流屏壳子依赖共享屏 pagePadTop 放行',
      navFlowScreenTopGapViolations('</NavChrome><ScrollView />', {
        sharedHasPagePadTop: true,
      }).length === 0,
    ],
    [
      'R18 进流屏无人消费 pagePadTop 判红',
      navFlowScreenTopGapViolations('</NavChrome><ScrollView />', {
        sharedHasPagePadTop: false,
      }).length > 0,
    ],
    [
      'R18 NavChrome 后首容器 className pt-3 硬编码判红',
      navFlowScreenTopGapViolations(
        'paddingTop: rnSpacingFor.pagePadTop\n</NavChrome>\n<View className="pb-3 pt-3">',
      ).length > 0,
    ],
    [
      'R19 嵌入式 PageShell 有子组件消费 pagePadTop 放行',
      embeddedPageShellTopGapViolations('<PageShell embedded><View /></PageShell>', {
        childHasPagePadTop: true,
      }).length === 0,
    ],
    [
      'R19 嵌入式 PageShell 无人消费 pagePadTop 判红',
      embeddedPageShellTopGapViolations('<PageShell embedded><View /></PageShell>', {
        childHasPagePadTop: false,
      }).length > 0,
    ],
    [
      'R20 自带页头共享屏独立样式含 pagePadTop 放行',
      customHeaderScreenTopGapViolations('<BackChevron />', {
        sideSources: ['listContent: { paddingTop: rnSpacingFor.pagePadTop }'],
      }).length === 0,
    ],
    [
      'R20 自带页头共享屏及样式都未消费 pagePadTop 判红',
      customHeaderScreenTopGapViolations('<BackChevron />', { sideSources: [] }).length > 0,
    ],
    // R21(2026-12-19):Metro 打包读 design-tokens dist,src 与 dist 必须同档
    [
      'R21 design-tokens src 与 dist 同档放行',
      designTokensDistParityViolations("pagePadTop: 'md'", "pagePadTop: 'md'").length === 0,
    ],
    [
      'R21 design-tokens dist 仍是旧档判红',
      designTokensDistParityViolations("pagePadTop: 'md'", "pagePadTop: 'xl'").length > 0,
    ],
  ]
  const failed = cases.filter(([, ok]) => !ok).map(([name]) => name)
  console.log(
    `[self-test] ${failed.length === 0 ? 'PASS' : 'FAIL'} 页面级垂直+水平留白判据(${cases.length} 例)${failed.length ? ' 失败: ' + failed.join('、') : ''}`,
  )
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

/* R16 PageFrame 页头下沿统一呼吸锁死 */
for (const msg of pageHeaderGapLockViolations(frame)) errors.push(`R16 ${msg}`)

/* R17 NavChrome 悬浮顶栏让位常量契约 */
const navChromeSrc = readFace('apps/mobile-rn/src/components/NavChrome.tsx')
if (navChromeSrc === null) {
  console.error('⚠️  未判定:读不到 apps/mobile-rn/src/components/NavChrome.tsx')
  process.exit(2)
}
for (const msg of navChromeOverlayContractViolations(navChromeSrc)) errors.push(`R17 ${msg}`)

/* R2 三个页面级角色必须有消费(索引面走 git grep --cached 一次调用;工作树面走 walk) */
function countRoleConsumers(role) {
  if (STAGED) {
    try {
      const out = execFileSync(
        'git',
        ['grep', '--cached', '-l', '-F', `rnSpacingFor.${role}`, '--', ...RN_ROOTS],
        { stdio: ['ignore', 'pipe', 'pipe'], cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true },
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
  if (countRoleConsumers(role) === 0)
    errors.push(`R2 角色 ${role}(=${step}) 全仓 0 消费 —— 角色被删或断线`)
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
      stdio: ['ignore', 'pipe', 'pipe'],
      cwd: ROOT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      windowsHide: true,
    })
    return out
      .split('\n')
      .filter(
        (p) =>
          /Screen\.tsx$/.test(p) &&
          !/\.test\./.test(p) &&
          !p.includes('__tests__/') &&
          !p.includes('/tests/'),
      )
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
let r6Count = 0
let r7Count = 0
let r8Count = 0
let r9Count = 0
let r10Count = 0
let r11Count = 0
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
  const rpxHits = pageLevelRpxPaddingViolations(src)
  for (const line of rpxHits) {
    r8Count++
    if (r8Count <= R3_LIMIT) {
      errors.push(
        `R8 ${rel}:${line} 页面级容器留白仍用 rpx() 写死(屏屏各写一套,脱离唯一 token 角色):` +
          '改为 rnSpacingFor.pagePadTop / pageBottom / pagePadX(局部控件不受此判)',
      )
    }
  }
  const bareNumHits = inlineNumericHorizontalViolations(src)
  for (const line of bareNumHits) {
    r9Count++
    if (r9Count <= R3_LIMIT) {
      errors.push(
        `R9 ${rel}:${line} 屏内水平留白写成裸数字(人肉记数值,改 token 一处本屏不跟着变):` +
          '页面级改 rnSpacingFor.pagePadX,局部控件改 rnSpacing.* 档位或 rpx();设计归零写 0,确属特例行内加 `// spacing-role-exempt: <原因>`',
      )
    }
  }
  if (/<PageShell|<PageFrame/.test(src)) {
    // R6/R7 只判走骨架的屏:骨架已统一给 gut 留白,屏内再写水平内/外边距必然叠加或错位;
    // 未用骨架的独立 Screen(自带根布局)仍允许显式引用 pagePadX 角色做水平留白。
    const padxHits = pageLevelHorizontalPaddingRoleViolations(src)
    for (const line of padxHits) {
      r6Count++
      if (r6Count <= R3_LIMIT) {
        errors.push(
          `R6 ${rel}:${line} 页面级容器/内联 contentContainerStyle 又写了 paddingHorizontal: rnSpacingFor.pagePadX ` +
            '(PageFrame 骨架已统一给 gut 留白,再写一份会叠成 32dp 双重留白;删掉本行即可由骨架单源给留白)',
        )
      }
    }
    const marghHits = pageLevelHorizontalMarginViolations(src)
    for (const line of marghHits) {
      r7Count++
      if (r7Count <= R3_LIMIT) {
        errors.push(
          `R7 ${rel}:${line} 页面级区块写了 marginHorizontal: rnSpacing.*(比同页其他区块多缩一档且不随 pagePadX 联动,` +
            '水平留白只由 PageFrame 骨架统一给;确属局部气泡/分隔符/页头标题的按行内 `spacing-role-exempt: <原因>` 登记)',
        )
      }
    }
    const fixedTopHits = fixedTopHorizontalPaddingViolations(src)
    for (const line of fixedTopHits) {
      r10Count++
      if (r10Count <= R3_LIMIT) {
        errors.push(
          `R10 ${rel}:${line} 固定顶部区(搜索条/筛选条/页签条/说明行)自己又写了水平内边距 ` +
            '(PageFrame 已给这一区每个子节点包 16dp,再写一份就叠成 24~32dp,同页竖线对不齐;删掉本行即由骨架单源给留白)',
        )
      }
    }
    // R11(2026-12-16 第十三轮):结构判据 —— PageFrame 正文顶层透明包装容器(沿竖向流穿过
    // Fragment/条件/map/局部 renderX/FlatList 渲染项/className)禁再自写水平留白;不认样式名,
    // 单行样式块、内联对象、NativeWind className 全判。详见 scripts/lib/rn-page-wrapper-spacing.mjs。
    const wrapperHits = pageFrameWrapperSpacingViolations(src, {
      resolveSource: (spec) => resolveLocalStyleModule(rel, spec),
    })
    for (const hit of wrapperHits) {
      r11Count++
      if (r11Count <= R3_LIMIT) {
        errors.push(
          `R11 ${rel}:${hit.line} 页面正文透明包装容器 <${hit.tag}> 自带水平留白(${hit.detail}) —— ` +
            'PageFrame 已统一给每屏 gut=pagePadX,再写就叠成 2×pagePadX、同页竖线对不齐(排行榜前三甲曾因此在左右各缩 10dp);' +
            '删掉水平 padding/margin(行内间距用 gap,纵向间距保留 paddingVertical/paddingTop/Bottom),确属特例行内加 `spacing-role-exempt: <原因>`',
        )
      }
    }
  }
}
if (r3Count > R3_LIMIT) errors.push(`R3 共 ${r3Count} 处违规(仅列前 ${R3_LIMIT} 条)`)
if (r5Count > R3_LIMIT) errors.push(`R5 共 ${r5Count} 处违规(仅列前 ${R3_LIMIT} 条)`)
if (r6Count > R3_LIMIT) errors.push(`R6 共 ${r6Count} 处违规(仅列前 ${R3_LIMIT} 条)`)
if (r7Count > R3_LIMIT) errors.push(`R7 共 ${r7Count} 处违规(仅列前 ${R3_LIMIT} 条)`)
if (r8Count > R3_LIMIT) errors.push(`R8 共 ${r8Count} 处违规(仅列前 ${R3_LIMIT} 条)`)
if (r9Count > R3_LIMIT) errors.push(`R9 共 ${r9Count} 处违规(仅列前 ${R3_LIMIT} 条)`)
if (r10Count > R3_LIMIT) errors.push(`R10 共 ${r10Count} 处违规(仅列前 ${R3_LIMIT} 条)`)
if (r11Count > R3_LIMIT) errors.push(`R11 共 ${r11Count} 处违规(仅列前 ${R3_LIMIT} 条)`)

/* R17-R20(2026-12-19):顶部标题栏下沿到首块容器间距全页统一 pagePadTop */
let r17Count = 0
let r18Count = 0
let r19Count = 0
let r20Count = 0
let rTopUnread = 0
const mobileScreenFiles = listFace(
  ['apps/mobile-rn/src/screens'],
  (p) => /Screen\.tsx$/.test(p) && !/\.test\./.test(p),
)
const featureScreenFiles = listFace(
  ['packages/app/src/features'],
  (p) => /Screen\.tsx$/.test(p) && !/\.test\./.test(p),
)
if (STAGED) ensureStaged([...mobileScreenFiles, ...featureScreenFiles])
for (const rel of mobileScreenFiles) {
  const src = readFace(rel)
  if (!src) {
    rTopUnread++
    continue
  }
  const sharedHas = resolveRenderedComponentHasPagePad(rel, src)
  if (/<NavChrome\b[^>]*\boverlay\b/.test(src)) {
    for (const msg of overlayScreenTopGapViolations(src, { sharedHasPagePadTop: sharedHas })) {
      r17Count++
      if (r17Count <= R3_LIMIT) errors.push(`R17 ${rel} ${msg}`)
    }
  } else if (/<NavChrome\b/.test(src)) {
    for (const msg of navFlowScreenTopGapViolations(src, { sharedHasPagePadTop: sharedHas })) {
      r18Count++
      if (r18Count <= R3_LIMIT) errors.push(`R18 ${rel} ${msg}`)
    }
  }
  if (/<(?:PageShell|PageFrame)\b[^>]*\bembedded\b/.test(src)) {
    const childHas = /rnSpacingFor\.pagePadTop/.test(src) || sharedHas
    for (const msg of embeddedPageShellTopGapViolations(src, { childHasPagePadTop: childHas })) {
      r19Count++
      if (r19Count <= R3_LIMIT) errors.push(`R19 ${rel} ${msg}`)
    }
  }
}
for (const rel of featureScreenFiles) {
  const src = readFace(rel)
  if (!src) {
    rTopUnread++
    continue
  }
  if (/<(?:PageShell|PageFrame)\b[^>]*\bembedded\b/.test(src)) {
    const childHas = /rnSpacingFor\.pagePadTop/.test(src) || resolveRenderedComponentHasPagePad(rel, src)
    for (const msg of embeddedPageShellTopGapViolations(src, { childHasPagePadTop: childHas })) {
      r19Count++
      if (r19Count <= R3_LIMIT) errors.push(`R19 ${rel} ${msg}`)
    }
  }
  const sideSources = localStyleSources(rel, src)
  for (const msg of customHeaderScreenTopGapViolations(src, { sideSources })) {
    r20Count++
    if (r20Count <= R3_LIMIT) errors.push(`R20 ${rel} ${msg}`)
  }
}
if (r17Count > R3_LIMIT) errors.push(`R17 共 ${r17Count} 处违规(仅列前 ${R3_LIMIT} 条)`)
if (r18Count > R3_LIMIT) errors.push(`R18 共 ${r18Count} 处违规(仅列前 ${R3_LIMIT} 条)`)
if (r19Count > R3_LIMIT) errors.push(`R19 共 ${r19Count} 处违规(仅列前 ${R3_LIMIT} 条)`)
if (r20Count > R3_LIMIT) errors.push(`R20 共 ${r20Count} 处违规(仅列前 ${R3_LIMIT} 条)`)
/* R21(2026-12-19):design-tokens src 与 Metro 实际打包读取的 dist 必须同档 */
{
  const srcSpacing = readFace('packages/design-tokens/src/spacing.ts') ?? ''
  const distPath = join(ROOT, 'packages/design-tokens/dist/spacing.js')
  const distSpacing = existsSync(distPath) ? readFileSync(distPath, 'utf8') : ''
  for (const msg of designTokensDistParityViolations(srcSpacing, distSpacing)) errors.push(`R21 ${msg}`)
}
if (rTopUnread > 0) {
  console.error(`⚠️  未判定:R17-R20 有 ${rTopUnread} 个 Screen 文件读不到正文(禁止按 0 违规记绿)`)
  process.exit(2)
}

/* R12/R14/R15(第十四、十五轮):RN 三包全量间距属性/局部常量/className 任意值 token 判据 + 列表分隔器/卡片间距角色判据 */
const rnFaceFiles = listRnFaceFiles()
if (STAGED) ensureStaged(rnFaceFiles)
let r12Count = 0
let r12Unread = 0
let r14Count = 0
let r14Unread = 0
let r15Count = 0
let r15Unread = 0
for (const rel of rnFaceFiles) {
  const src = readFace(rel)
  if (src === null) {
    r12Unread++
    r14Unread++
    r15Unread++
    continue
  }
  for (const v of rnSpacingTokenViolations(src, rel)) {
    r12Count++
    if (r12Count <= R3_LIMIT) {
      errors.push(
        `R12 ${rel}:${v.line}:${v.column} 间距属性 ${v.prop} ${v.detail} —— ` +
          '改走 rnSpacing.* / rnSpacingFor.* 档位或角色(共享规格常量除外);' +
          '确属特例行内加 `// spacing-role-exempt: <原因>`',
      )
    }
  }
  for (const v of listSeparatorRoleViolations(src, rel)) {
    r14Count++
    if (r14Count <= R3_LIMIT) {
      errors.push(
        `R14 ${rel}:${v.line} ${v.detail}(列表/卡片分隔器统一走 rnSpacingFor.cardGap,聊天消息列表走 rnSpacingFor.gap)`,
      )
    }
  }
  for (const v of cardGapRoleViolations(src, rel)) {
    r15Count++
    if (r15Count <= R3_LIMIT) {
      errors.push(
        `R15 ${rel}:${v.line} ${v.detail}(卡片纵向间距统一走 rnSpacingFor.cardGap,容器 gap 与卡片 margin 只留一份)`,
      )
    }
  }
}
if (r12Count > R3_LIMIT) errors.push(`R12 共 ${r12Count} 处违规(仅列前 ${R3_LIMIT} 条)`)
if (r14Count > R3_LIMIT) errors.push(`R14 共 ${r14Count} 处违规(仅列前 ${R3_LIMIT} 条)`)
if (r15Count > R3_LIMIT) errors.push(`R15 共 ${r15Count} 处违规(仅列前 ${R3_LIMIT} 条)`)

/* R13(第十四轮):共享规格/外观档案的间距常量必须继续从 rnSpacing / rnSpacingFor 派生 */
const specFaceFiles = listSharedSpacingSpecFiles()
if (STAGED) ensureStaged(specFaceFiles)
let r13Count = 0
let r13Unread = 0
for (const rel of specFaceFiles) {
  const src = readFace(rel)
  if (src === null) {
    r13Unread++
    continue
  }
  for (const v of sharedSpacingSpecViolations(src, rel)) {
    r13Count++
    if (r13Count <= R3_LIMIT) {
      errors.push(
        `R13 ${rel}:${v.line} 共享规格间距常量 ${v.name} ${v.detail}(必须从 rnSpacing / rnSpacingFor 取值,不得另写一份裸数字)`,
      )
    }
  }
}
if (r13Count > R3_LIMIT) errors.push(`R13 共 ${r13Count} 处违规(仅列前 ${R3_LIMIT} 条)`)
if (r13Unread > 0)
  errors.push(`R13 有 ${r13Unread} 个共享规格文件在${STAGED ? '索引面' : '工作树'}读不到正文`)

if (r3Unread > 0 || r12Unread > 0 || r14Unread > 0 || r15Unread > 0) {
  // 铁律 3「没判≠判过」:读不到正文绝不能按 0 违规记绿(2026-12-16 实测 ENAMETOOLONG 盲绿就出在这)
  console.error(
    `⚠️  未判定:R3 有 ${r3Unread} 个、R12/R14/R15 有 ${r12Unread}/${r14Unread}/${r15Unread} 个文件在${STAGED ? '索引面' : '工作树'}读不到正文(禁止按 0 违规记绿)`,
  )
  process.exit(2)
}
if (r13Unread > 0) {
  console.error(`⚠️  未判定:R13 有 ${r13Unread} 个共享规格文件读不到正文(禁止按 0 违规记绿)`)
  process.exit(2)
}

if (errors.length > 0) {
  console.error('❌ RN 页面容器间距唯一角色守门失败:')
  for (const e of errors) console.error(`   - ${e}`)
  console.error(
    '\n出口:页面容器留白只引用角色(垂直 pagePadTop / pageBottom,水平 pagePadX 只由 PageFrame 骨架单源给),' +
      '页面级区块不再写水平内/外边距;档位值只在 packages/design-tokens/src/spacing.ts 改一处;' +
      '改完跑 node scripts/check-rn-page-spacing-roles.mjs --self-test 自检。',
  )
  process.exit(1)
}

console.log(
  `✅ RN 页面容器间距唯一角色守门通过(${STAGED ? '索引面' : '工作树'}):` +
    'PageFrame 消费 pagePadTop/pageBottom/pagePadX,三角色均有消费,页面级留白零引档、零写死数字、零裸数字、零重复水平内边距、零水平外边距、' +
    `正文透明包装零叠加水平留白(R11),全量间距属性/className 走 token(R12 扫描 ${rnFaceFiles.length} 文件 0 违规),` +
    `共享规格间距常量走 token(R13 扫描 ${specFaceFiles.length} 文件 0 违规),列表分隔器走 cardGap(R14 0 违规),` +
    '卡片纵向间距走 cardGap(R15 0 违规)。',
)
process.exit(0)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
