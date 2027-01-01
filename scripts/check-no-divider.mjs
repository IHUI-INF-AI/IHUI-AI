#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 守门脚本为 CLI 工具,需 console 输出诊断信息 */
/**
 * 分割线守门 — 拦住"用描边画一条分隔线"这一型视觉元素。
 *
 * 依据 AGENTS.md 第 4 节"前端 UI 约束"(强制)与"禁止分割线(强制)":
 *   禁止 `<hr>` / divide-y / divide-x / 单边 border-t/b/l/r 当纯分隔线。
 *   允许:容器完整描边(border border-border)、背景色对比、间距分隔(gap-* / space-y-*)。
 *
 * 判定六族(同一把"分隔线"尺子,按**书写语言**分面 —— 2026-10-23 补 5/6):
 *   1) divide-y / divide-x        → BLOCKING(出现即违规,无合法 UI 用途)
 *   2) 字面量 `<hr>`              → BLOCKING(仅 .tsx 的真实 JSX;字符串/注释内豁免)
 *   3) 单边低透明度描边(如 border-t border-border/50)→ WARN(不阻塞)
 *   4) **单边不透明描边**(如 `border-b border-border`、`<tr className="border-t">`)
 *      → 差值棘轮 BLOCKING(2026-10-23 立)
 *   5) **.css 里的单边声明**(`border-top: 1px solid var(--color-border)`)
 *      → 差值棘轮 BLOCKING(2026-10-23 立 G-879)。本文件旧头注写着"CSS 侧由跨端 token 门管",
 *      实测是**假的**:`check-cross-end-tokens.mjs` 只判 token 副本同步,全仓没有任何一道门判
 *      CSS 单边描边 ⇒ 门自己写了条不存在的出路,把小程序 26 条页面级分割线整个放在射程外。
 *      排除条款必须是量出来的事实,不能是一句注释(见 [[feedback-gate-exclusion-clause-is-a-defect]] 同型)。
 *   6) **RN / Taro 样式对象单边宽**(`{ borderTopWidth: 1, borderTopColor: tk.border.light }`)
 *      → 差值棘轮 BLOCKING(同批立)。原生端根本不用 Tailwind 类名,族 1–4 对它结构上打不到。
 *
 * 族 4/6 的形状重载补档(2026-10-23 L29015):**背景色发丝线** —— `h-px bg-border` /
 * RN `{ height: 1, backgroundColor: tk.border.light }` 与单边描边是同一个视觉动作(线由背景色画),
 * 并入同一把差值棘轮。形状被三型结构件重载,全部在命中**之前**按可机械判定指纹排除(§12e:
 * 把这三型判红就是恒红门):交互式手柄 `role="separator"`(2026-11-11 豁免收窄:须同时带拖拽/
 * 调整交互特征 `aria-orientation`/`onPointerDown`/`onMouseDown`/`tabIndex` 才放过 —— 菜单分割线
 * 曾借旧"语义分隔件"豁免整族漏网,机主定档清零 ⇒ 菜单类分隔组件命中纯线形状照判)、
 * 时间线/树 `absolute`+上界成对 + `w-px` 竖向导引轨、`pane-split` 分割器的 `w-full h-px`;
 * 三型指纹与 `check-hairline-separator.mjs` 共用 `structuralTypeOf`(§0.6,同一把尺子)。
 * 反向锁:裸 `h-px bg-border` 照判;`absolute` + `h-px` 横轴**不**享轨出口;
 * 裸 `h-full|flex-1` + `w-px` 不享轨出口(尺子按 divider+railSuspect 计数,族 7 同判);
 * 彩色 bg(bg-primary)与文字色档(bg-muted-foreground 整名精确匹配,不吃词根)不判;
 * 带透明度档(`bg-border/50`)= WARN(与族 3 同档)。RN 面 `height: StyleSheet.hairlineWidth * 2` 这类
 * 表达式量不出宽度 ⇒ 未判定报数(SearchOverlay:481 实测那一型),不判也不冒充没命中(§0.3)。
 *
 * 为什么第 4 族走差值棘轮而不是"出现即拦":机主 2026-10-22 定档"界面里不该有分割线",
 * 而存量按当次 HEAD 现读(散在几十页)。把存量挂成绝对红就是 §12e 的恒红门 —— 唯一结局
 * 是人人 --no-verify 连带废掉全部门。锚点 = **该文件 HEAD 面自身的命中数**:只拦"本次提交
 * 把它加回来 / 加得比 HEAD 更多",逐页清存量时只报数。
 *
 * 第 4 族怎么和 AGENTS.md 允许的"结构性边框"区分(容器完整边框系统 / 引用块左边框 /
 * IDE diff 面板都不是分隔线)—— 全部按**可机械判定的形状**收窄,不做语义猜测:
 *   · 同一行还写了整圈宽度(`border` / `border-2`)或双轴(`border-x` / `border-y`)
 *     ⇒ 这一边只是"整圈边框系统里的一格 override",放过;
 *   · 单边宽度 ≥2(`border-l-4`、`border-b-2`)⇒ 强调条 / 下划线式选中态,放过;
 *   · 描边颜色不是中性档(非 border|input|muted|card|background,且非 gray|neutral|slate|zinc|stone-N)
 *     ⇒ 彩色强调,放过;`transparent` 同理(根本没画线);
 *   · 同一格同时收一条横边 + 一条竖边(`border-b border-r`)⇒ 网格 / 箱体收口(课程表、考勤矩阵
 *     每格自画 bottom+right 的那种格线),放过;只把同向两条(`border-t border-b`)照样判 —— 那是两条线;
 *   · 竖边 + 同轴缩进对(`ml-4 border-l pl-2`)⇒ 引用块左条 / 树形缩进导引线(§4 明文允许
 *     "引用块左边框"),放过;横边不享受这一条;
 *   · 宽度为 0(`last:border-b-0`)⇒ 擦除动作,放过。
 * 同一套形状收窄(整圈 / 双轴 / ≥2px 粗边 / 彩色 / 横竖同格 / 缩进轨 / 宽度 0 擦除)对六族共用,
 * 差别只在"从哪里取形状":族 4 读一行 class,族 5 读一条 CSS 规则块,族 6 读一个对象字面量。
 * 已知不在射程而**必须点名**的形状:写在 TS 字符串里的生成式 CSS(`border-bottom:1px solid ${t.hairline}`)
 * —— HTML 邮件、落地页、swagger 主题这类面用不了 flex 间距(邮件客户端按 table 排版),照族 5 拦
 * 就是 §12e 恒红门 ⇒ 族 5 在代码文件里降为 WARN 并逐条报数,升档的前置 = 存量归零 + 逐面给出替代版式。
 * 判据宁窄勿宽 —— 漏的那部分由全量档报数暴露,不许为凑数反手放宽。
 *
 * 取材面纪律(§0.4):全量档判 **HEAD blob**、`--staged` 判**索引 blob**、棘轮锚点判 HEAD blob;
 * 清单与内容同面同轮,都出自 ./lib/face-reader.mjs。此前本门"清单取索引、内容读磁盘"正是
 * §5c 2026-10-15 记过的那一型(盘上改好但没提交 ⇒ 门报绿而 CI 必红)。
 *
 * 用法:
 *   node scripts/check-no-divider.mjs --staged     pre-commit(新增违规则 exit 1)
 *   node scripts/check-no-divider.mjs --ci         CI/guardian 全量阻断(任何存量/告警/未判定都不放行)
 *   node scripts/check-no-divider.mjs              全量扫描报告(存量只报数, exit 0)
 *   node scripts/check-no-divider.mjs --worktree   人工逃生舱:量盘上清偿进度(读磁盘,可能撞并发席的半编辑态,
 *                                                  不作提交门禁;§0.4 规定的第三面)
 *   node scripts/check-no-divider.mjs --self-test  判据自检(含主判定路径)
 *   node scripts/check-no-divider.mjs --help
 *
 * 跳过方法(紧急):HUSKY_SKIP_NO_DIVIDER=1 git commit ...
 */
import { assertOk as ok } from './lib/script-utils.mjs'
import { existsSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { COLORS as C } from './lib/logger.mjs'
import { isExcludedDirName } from './lib/exclude-dirs.mjs'
import { Undetermined, assertRepoRoot, selectFace } from './lib/face-reader.mjs'
import { maskComments } from './lib/code-mask.mjs'
import { addedLineNumbers, headAnchors, readSources, sourceCandidates } from './lib/face-scan.mjs'
import { maskBlockComments } from './lib/scan-utils.mjs'
import { makeThunkCasePusher } from './lib/selftest-registrant.mjs'

const ROOT = process.cwd()
const isStaged = process.argv.includes('--staged')
const isWorktree = process.argv.includes('--worktree')
const isCi = process.argv.includes('--ci')
const isSelfTest = process.argv.includes('--self-test')
const isHelp = process.argv.includes('--help')

/** §22d 双形态入口:被镜像测试 import 时不得执行 skip/--help/主流程,也不得 process.exit */
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

// 跳过方法(紧急):HUSKY_SKIP_NO_DIVIDER=1 git commit ...
// 守卫排在 isDirectRun 里:本文件同时被镜像测试 import,顶层 process.exit 会把测试进程带走。
if (isDirectRun && process.env.HUSKY_SKIP_NO_DIVIDER === '1') {
  console.log('⏭  分割线守门(HUSKY_SKIP_NO_DIVIDER=1, 跳过)')
  process.exit(0)
}

if (isDirectRun && isHelp) {
  console.log(`
check-no-divider.mjs — 分割线守门

用法:
  node scripts/check-no-divider.mjs --staged     pre-commit 模式(新增违规则 exit 1)
  node scripts/check-no-divider.mjs --ci         CI/guardian 全量阻断(任何存量/告警/未判定都不放行)
  node scripts/check-no-divider.mjs              全量扫描报告(存量只报数, exit 0)
  node scripts/check-no-divider.mjs --worktree    人工逃生舱:量盘上进度(不作提交门禁, exit 0)
  node scripts/check-no-divider.mjs --self-test  判据自检
  node scripts/check-no-divider.mjs --help       本帮助

判定:
  - divide-y / divide-x:出现即违规(BLOCKING,注释行豁免)
  - <hr 标签:.tsx 真实 JSX 或端内 UI 字符串(含 Markdown 转换拼出的 '<hr/>')出现即违规(BLOCKING;注释与测试断言豁免)
  - 单边低透明度描边(border-t border-border/50):存量 WARN;新增行按 BLOCKING 拦提交
  - 单边不透明描边(border-b border-border、<tr className="border-t">):差值棘轮 BLOCKING
    锚点 = 该文件 HEAD 面自身命中数;存量只报数,超出基线才拦提交
  - .css 里的单边声明(border-top: 1px solid var(--color-border)):同一把差值棘轮 BLOCKING
  - RN/Taro 样式对象单边宽({ borderTopWidth: 1, ... }):同一把差值棘轮 BLOCKING
  - 背景色发丝线(h-px bg-border / RN { height: 1, backgroundColor: 中性 }):同一把差值棘轮 BLOCKING
    排除:带拖拽交互特征(aria-orientation/onPointerDown/onMouseDown/tabIndex)的 role="separator" 手柄
        / absolute+上界成对 + w-px 竖导引轨 / w-full h-px 分割器
        (2026-11-11 收窄:菜单类分隔组件 DropdownMenuSeparator / .Separator / divider:true 不再豁免,照判)
  - 代码文件字符串里的生成式 CSS(邮件/落地页/第三方主题):存量 WARN 逐条报数;新增行按 BLOCKING 拦提交
  放过:整圈边框 / 双轴 / ≥2px 粗边 / 彩色或 transparent / 横竖同格(网格收口) /
        竖边+同轴 m?p? 缩进轨(引用块左条)/ 宽度 0 擦除(last:border-0、border-bottom:none) /
        发丝线三型结构件(交互式手柄/导引轨/分割器)/ 发丝线彩色 bg 与文字色档(bg-muted-foreground)
`)
  process.exit(0)
}

/** 源码(class 工具类 + RN 样式对象)与 .css(声明块)两面都要扫 —— 2026-10-23 补 CSS 面 */
const SCAN_GLOBS = ['*.ts', '*.tsx', '*.js', '*.jsx', '*.css', '*.html', '*.htm']

/** 静态 HTML 单列一遍:public 目录默认被 face-scan 排除,但验证页/错误页也是端内可见面 */
const STATIC_HTML_GLOBS = ['*.html', '*.htm']

/** 离线资源快照:第三方 shell.css 不是端内组件,不进端内分割线门(2026-12-05 P0.1) */
const EXCLUDED_SOURCE_PREFIXES = [
  'apps/desktop/src-tauri/offline/',
  'apps/desktop/src-tauri/offline/source/',
]

/** git grep 预筛:必须是各族判据的**超集**,否则清单面比内容面窄 = 静默少扫 */
const PREFILTER_RE =
  'divide-[yx]|<hr|border-[tblr]|border-\\[|border-(top|bottom|left|right)|border(Top|Bottom|Left|Right)(Width|Color)|[hw]-px|[hw]-0\\.5|[hw]-\\[(1|2|3|4)(px|rpx)\\]|[hw]-\\[1px\\]|hairlineWidth|backgroundColor|gap-px|height:[[:space:]]*(0?\\.5|[1-4])(px|rpx)|width:[[:space:]]*(0?\\.5|[1-4])(px|rpx)'

/** 违规模式:divide-y / divide-x(独立 class token;用 \b 词边界,兼容引号包裹的 className) */
const VIOLATION_RE = /\bdivide-[yx]\b/

/** 违规模式:字面量 <hr 标签(无歧义分割线,大小写敏感匹配小写 hr 元素) */
const HR_RE = /<hr\b/

/** 单边方向档(AGENTS.md §4 点名的正是这四条边) */
const SIDE_TOKENS = new Set(['t', 'b', 'l', 'r'])
/** 双轴档 = 一次画两条对边,属"整圈边框系统"的一种,不按纯分隔线判 */
const AXIS_TOKENS = new Set(['x', 'y'])
/** border-style 词:旧解析当色名 ⇒ `border-b border-dotted` 被当强调放过(AiModelsTable 实测) */
const BORDER_STYLE_TOKENS = new Set(['solid', 'dashed', 'dotted', 'double', 'none', 'hidden'])
/** 中性描边色档(这些档就是"线"本身;其余色名一律当强调) */
const NEUTRAL_COLOR_ROOTS = new Set(['border', 'input', 'muted', 'card', 'background'])
/**
 * 角色化中性档整名(2026-12-19 单层化):描边只有 7 个线型 `line-*`,
 * 其中 divider/container/container-strong 是中性线(其余 inverse/focus/selected/danger 属强调)。
 * `master-line` / `master-soft-3/4` 是 Master 子应用的中性分档;`gen-border` 是 gen-app 的
 * 生成内容描边档。只收实测由"分隔线"消费的档,`master-line-3`(抽屉边)等结构边不收。
 */
const NEUTRAL_EXACT_TOKENS = new Set([
  'line-divider',
  'line-container',
  'line-container-strong',
  // HEAD 棘轮锚点:旧命名(stroke-subtle/default/strong/field)在新门里同步算中性,
  // 否则改名后重扫 HEAD 会把存量判成 0,把合法改名误报成“新增单边分隔线”。
  'stroke-subtle',
  'stroke-default',
  'stroke-strong',
  'stroke-field',
  'master-line',
  'master-soft-3',
  'master-soft-4',
  'gen-border',
])
const NEUTRAL_SHADE_RE = /^(?:gray|neutral|slate|zinc|stone)-\d+$/
/** 低透明度中性墨档:white/black/foreground/ink 只有 ≤20% 才算"线",full 仍是强调 */
const LOW_ALPHA_NEUTRAL_ROOTS = new Set(['white', 'black', 'foreground', 'ink'])
/** `/[0.07]` 这种任意透明度 → 7(百分比);`/5` → 5;其余读不出 → null */
function parseOpacity(raw) {
  if (raw === null || raw === undefined) return null
  if (/^\d+$/.test(raw)) return Number(raw)
  const m = /^\[(\d+(?:\.\d+)?)\]$/.exec(raw)
  if (!m) return null
  return Math.round(Number(m[1]) * 100)
}

/** class 字符集:字母数字 + 连字符/冒号/斜杠/方括号/点/下划线/括号/@% */
const CLASS_TOKEN_RE = /[A-Za-z0-9_[\]./:()@%,-]+/g

/**
 * 剥掉变体前缀(`hover:` / `md:hover:` / `[&>div]:`),只看最后一段真 class。
 * 必须按**括号深度**找冒号:`border-b-[length:2rpx]` 的冒号住在方括号里,是 Tailwind 的
 * 类型标注而不是变体分隔符 —— 旧的"取最后一个冒号"会把 head 切成 `2rpx]`,整枚 token
 * 直接判不成描边(S59 实测那一格)。
 */
export function stripVariantPrefix(cls) {
  let depth = 0
  let lastOutside = -1
  for (let i = 0; i < cls.length; i++) {
    const c = cls[i]
    if (c === '[') depth++
    else if (c === ']') depth = Math.max(0, depth - 1)
    else if (c === ':' && depth === 0) lastOutside = i
  }
  return lastOutside < 0 ? cls : cls.slice(lastOutside + 1)
}

/**
 * 把一个 class token 拆成分割线判据要的形状信息。
 * 变体前缀(hover: / dark: / last: / [&>div]:)一律剥掉,只看最后一段真 class。
 * @returns {{kind:'full'|'axis'|'side'|'color', side?:string, width?:number, color?:string, opacity:number|null}|null}
 */
function classifyBorderToken(cls) {
  const head = stripVariantPrefix(cls)
  if (!head.startsWith('border')) return null
  const slash = head.indexOf('/')
  const body = slash < 0 ? head : head.slice(0, slash)
  const opacityRaw = slash < 0 ? null : head.slice(slash + 1)
  const opacity = parseOpacity(opacityRaw)
  const segs = body.split('-')
  if (segs[0] !== 'border') return null
  if (segs.length === 1) return { kind: 'full', opacity }
  // 独立任意值必须整段匹配:变量名里的连字符会被 segs 切碎(`[var(--color-border)]` 不是 `[var(--color`)
  const standaloneArb = body.match(/^border-\[([^\]]*)\]$/)
  if (standaloneArb) {
    const raw = standaloneArb[1].trim().replace(/^color:/i, '')
    if (!isArbitraryColor(raw)) {
      const g = cssHairlineGrade(raw.replace(/^length:/i, ''))
      if (g === 'thick') return { kind: 'full', width: 3, opacity }
      if (g === 'erase') return { kind: 'full', width: 0, opacity }
      return { kind: 'full', width: 1, opacity }
    }
    return { kind: 'color', color: raw, opacity }
  }
  const second = segs[1]
  if (BORDER_STYLE_TOKENS.has(second)) return { kind: 'style', style: second, opacity }
  if (/^\d+$/.test(second)) return { kind: 'full', width: Number(second), opacity }
  if (AXIS_TOKENS.has(second)) {
    // border-x / border-y 也吃宽度档:`border-x-0` 是擦除,不能顶掉整行判据
    if (segs.length === 2) return { kind: 'axis', width: 1, opacity }
    if (/^\d+$/.test(segs[2])) return { kind: 'axis', width: Number(segs[2]), opacity }
    return { kind: 'axis', width: 1, opacity }
  }
  if (SIDE_TOKENS.has(second)) {
    if (segs.length === 2) return { kind: 'side', side: second, width: 1, opacity }
    if (/^\d+$/.test(segs[2]))
      return { kind: 'side', side: second, width: Number(segs[2]), opacity }
    const rest = segs.slice(2).join('-')
    // 任意值:方括号里既可能是长度也可能是颜色档,必须按内容分流。
    // 旧判定把方括号一律当长度 ⇒ `border-t-[var(--color-primary)]` 被读成发丝线(假红);
    // 而独立成枚的 `border-[var(--color-border)]` 又被当色名 ⇒ 中性变量名认不出 ⇒ 当彩色放过
    // (settings/bill 14 条 `border-t border-[var(--color-border)]` 漏在这一格,G-879)。
    const arb = rest.match(ARBITRARY_VALUE_RE)
    if (arb) {
      const raw = arb[1].trim().replace(/^color:/i, '')
      if (!isArbitraryColor(raw)) {
        const g = cssHairlineGrade(raw.replace(/^length:/i, ''))
        if (g === 'thick') return { kind: 'side', side: second, width: 3, opacity }
        if (g === 'erase') return { kind: 'side', side: second, width: 0, opacity }
        return { kind: 'side', side: second, width: 1, opacity }
      }
      return { kind: 'side', side: second, width: 1, color: raw, opacity }
    }
    return { kind: 'side', side: second, width: 1, color: rest, opacity }
  }
  if (segs.length === 2) return { kind: 'color', color: second, opacity }
  return { kind: 'color', color: segs.slice(1).join('-'), opacity }
}

/** Tailwind 任意值语法 `[value]`(可能带 `length:` / `color:` 类型标注) */
const ARBITRARY_VALUE_RE = /^\[([^\]]*)\]$/
/** 方括号里是不是颜色档(var()/hex/颜色函数/`color:` 前缀);否则按长度档量 */
function isArbitraryColor(raw) {
  const v = String(raw ?? '').trim()
  return /^(?:color:|var\(|#|rgba?\(|hsla?\(|oklch\(|color\()/i.test(v)
}

/** 没写颜色 ⇒ 继承全局中性描边档;写了非中性色档 ⇒ 强调,不算分隔线 */
function isNeutralBorderColor(name) {
  if (name === undefined || name === null) return true
  const raw = String(name)
    .trim()
    .replace(/^color:/i, '')
  if (NEUTRAL_COLOR_ROOTS.has(raw)) return true
  if (NEUTRAL_EXACT_TOKENS.has(raw)) return true
  if (NEUTRAL_SHADE_RE.test(raw)) return true
  // CSS 变量名:同一张中性档表,`--color-border` → `border`,`--color-border-medium` → `border` 档
  const cssVar = raw.match(/^var\(\s*--([\w-]+)\s*\)$/)
  if (cssVar) {
    const token = cssVar[1].replace(/^color-/, '')
    if (NEUTRAL_COLOR_ROOTS.has(token)) return true
    if (NEUTRAL_EXACT_TOKENS.has(token)) return true
    if (NEUTRAL_SHADE_RE.test(token)) return true
    return NEUTRAL_COLOR_ROOTS.has(token.split('-')[0])
  }
  return false
}

/**
 * 缩进轨指纹:这一行的 class 里,每条被收的竖边都在**同一轴**上配齐了
 * `m<l|r>-` / `mx-`(把整块推离基准)与 `p<l|r>-` / `px-`(内容与轨之间的导流)。
 * 三条全齐 = 引用块 / 树形导引线(AGENTS.md §4 允许),不是分隔线。
 */
function hasIndentRailPair(line, sides) {
  const has = (re) => re.test(line)
  return [...sides].every((s) => {
    const margin = new RegExp(`(?:[\\w.-]+:)*m(?:${s}|x)-(?:\\d+|\\[[^\\]]*\\])`)
    const pad = new RegExp(`(?:[\\w.-]+:)*p(?:${s}|x)-(?:\\d+|\\[[^\\]]*\\])`)
    return has(margin) && has(pad)
  })
}

/**
 * 线程/回复缩进轨:竖边 + 同轴 padding + **纵向位移**(mt/mb/my)。
 * 与引用块左条的差别:回复列表只把子块往下推、不横向推离基准,所以没有 ml/mr;
 * 仍要求 padding 在场,避免把裸 `mt-2 border-l` 也放过去。
 */
function hasThreadRailPair(line, sides) {
  const offset = /(?:^|[\s"'`])(?:[\w.-]+:)*(?:mt|mb|my)-(?:\d+|\[[^\]]*\])/.test(line)
  if (!offset) return false
  return [...sides].every((s) =>
    new RegExp(`(?:[\\w.-]+:)*p(?:${s}|x)-(?:\\d+|\\[[^\\]]*\\])`).test(line),
  )
}

/**
 * 单行判定(纯函数;自检与 CLI 共用同一实现,§0.6 单一真相源)。
 * @returns {{level:'warn'|'blocking', label:string, col:number}|null}
 */
function classifyDividerLine(line) {
  const tokens = []
  for (const m of line.matchAll(CLASS_TOKEN_RE)) {
    const parsed = classifyBorderToken(m[0])
    if (parsed) tokens.push({ parsed, col: m.index + 1 })
  }
  if (tokens.length === 0) return null
  // 整圈 / 双轴宽度**实际在画**才算"边框系统的一格 override"(AGENTS.md 明示允许)。
  // 2026-10-23 修一个自己写出来的真 bug:`border-b … last:border-0` 这种"表行线 + 末行擦除"
  // 的写法里,`border-0` 是 kind:'full' width:0 的**擦除动作**,旧判定见到任何 full/axis token
  // 就整行放过 ⇒ HEAD 面 24 条 `<tr>` 表行线就这么漏过去(教育条线各页密集)。
  const ring = tokens.filter((t) => t.parsed.kind === 'full' || t.parsed.kind === 'axis')
  if (ring.some((t) => (t.parsed.width ?? 1) > 0)) return null
  // border-none/hidden 把整圈样式关掉,即使旁边有 border-b 也不画线
  if (tokens.some((t) => t.parsed.kind === 'style' && /^(none|hidden)$/.test(t.parsed.style))) {
    return null
  }
  const sides = tokens.filter((t) => t.parsed.kind === 'side')
  if (sides.length === 0) return null
  // 宽度 0 = 擦除动作(如 last:border-b-0),不画线
  const drawn = sides.filter((t) => t.parsed.width > 0)
  if (drawn.length === 0) return null
  // 粗边(≥2px)= 强调条 / 选中下划线
  if (drawn.some((t) => t.parsed.width >= 2)) return null
  // 面板边:抽屉/侧栏 `<aside>` 的 l/r 边是容器边界,不是两块内容之间的分隔线;
  // 布局常量 `railClass` 同理(2026-12-05 P0.1,实测 browser-task / MasterRegistry / workbench-shell)。
  if (/<aside\b[^>]*\bborder-[lr]\b/.test(line)) return null
  if (/\brailClass\s*:/.test(line)) return null
  // 彩色(含 transparent)描边 = 强调,不是中性分隔线;
  // 例外:white/black/foreground/ink 的**低透明度**仍是中性墨线(`border-white/[0.07]`),
  // full/高透明度(如时间线导引轨 border-foreground/30)继续按强调放过。
  const colored = tokens.some((t) => {
    if (t.parsed.kind !== 'side' && t.parsed.kind !== 'color') return false
    if (isNeutralBorderColor(t.parsed.color)) return false
    const color = String(t.parsed.color ?? '')
    if (LOW_ALPHA_NEUTRAL_ROOTS.has(color) && t.parsed.opacity !== null && t.parsed.opacity <= 20) {
      return false
    }
    return true
  })
  if (colored) return null
  // 同一格同时收**一条横边 + 一条竖边** = 网格 / 箱体的角(课程表、考勤表、排班矩阵那种
  // 每格自己画 bottom+right 的格线),不是"两块内容之间的一条线" ⇒ AGENTS.md 的"容器边框收口"。
  // 刻意只认垂直相交的那一组:`border-t border-b`(上下各一条)是**两条**分隔线,照判。
  const drawnSides = new Set(drawn.map((t) => t.parsed.side))
  if (
    (drawnSides.has('t') || drawnSides.has('b')) &&
    (drawnSides.has('l') || drawnSides.has('r'))
  ) {
    return null
  }
  // 引用块左条 / 树形缩进导引线:AGENTS.md §4 明文允许"引用块左边框"。这一族的机械指纹是
  // **竖边 + 同轴的缩进对**(m?- 与 p?- 同时在场)—— 块被推离基准线、内容又与轨留了导流,
  // 那这根边就是"缩进块的轨",不是两块内容之间的线。横边(t/b)一律不享受这一条 ——
  // `mt-3 border-t pt-2` 正是本轮清掉最多的那一型分隔线,横边也走这条出口就等于"加一对 mt/pt 就能遮红"。
  if ([...drawnSides].every((s) => s === 'l' || s === 'r') && hasIndentRailPair(line, drawnSides)) {
    return null
  }
  // 回复/线程缩进轨:`mt-2 border-l pl-2` 是同一条轨的另一形状(没有 ml/mr,只纵向下移);
  // 只认"竖边 + 纵向位移 + 同轴 padding",裸 mt 或裸 padding 都不放(doc-annotations:376)。
  if ([...drawnSides].every((s) => s === 'l' || s === 'r') && hasThreadRailPair(line, drawnSides)) {
    return null
  }
  const first = drawn[0]
  // 带透明度 ⇒ 老那一档"伪分割线",维持 WARN(存量清完再谈升档)
  if (tokens.some((t) => t.parsed.opacity !== null)) {
    return { level: 'warn', label: 'low-opacity single border', col: first.col }
  }
  return { level: 'blocking', label: 'single-side divider', col: first.col }
}

// ─────────────────────── 族 7:背景色发丝线(class 面,并入族 4 的棘轮) ───────────────────────
// `h-px bg-border` 与 `border-b border-border` 画的是同一条视觉线 —— 线由背景色画(L29015 票)。
// 形状被三型结构件重载:交互式手柄 role="separator"(带拖拽交互特征)、时间线/树竖向导引轨、pane-split 分割器。
// 排除指纹全部走在命中**之前**,且只认机械形状不做语义猜测;判据宁窄勿宽,漏的由全量档报数暴露。

/** 轴 token:h-px / h-[1px](横向发丝)、w-px / w-[1px](纵向发丝)。任意值只吃 1px,其余不判 */
const HAIRLINE_AXIS_RE = /^[hw]-(?:px|0\.5|\[1px\]|\[2px\])$/

/**
 * 排除指纹①(2026-11-11 收窄为"交互式手柄"):拖拽/调整交互特征。
 * 缘由:菜单分割线借旧"语义分隔件"豁免整族漏网(Radix Separator 调用点、定义行默认类
 * `-mx-1 my-1 h-px`、divider:true 渲染线全在旧指纹内),机主定档清零 ⇒ role="separator" /
 * 宿主 *Separator 只有**同时**带下列特征之一才放过;菜单类分隔组件命中纯线形状照判。
 */
const HANDLE_INTERACTION_RE = /aria-orientation|onPointerDown|onMouseDown|tabIndex/

/**
 * 这一枚 class 是不是背景档、是不是中性。与描边族同一张表(NEUTRAL_COLOR_ROOTS + gray 系色阶)。
 * **整名精确匹配**:`bg-muted-foreground` 是文字色档 —— 按词根判会把整页文字类吃进射程。
 * @returns {{neutral:boolean, opacity:number|null}|null}
 */
function classifyBgToken(cls) {
  const head = stripVariantPrefix(cls)
  if (!head.startsWith('bg-')) return null
  const slash = head.indexOf('/')
  const body = slash < 0 ? head : head.slice(0, slash)
  const opacityRaw = slash < 0 ? null : head.slice(slash + 1)
  const opacity = parseOpacity(opacityRaw)
  const rest = body.slice(3)
  if (
    NEUTRAL_COLOR_ROOTS.has(rest) ||
    NEUTRAL_EXACT_TOKENS.has(rest) ||
    NEUTRAL_SHADE_RE.test(rest)
  ) {
    return { neutral: true, opacity }
  }
  // `bg-[var(--gen-border)]` / `bg-[var(--color-line-divider)]`:任意值色档也要回落到同一张中性表,
  // 否则 gen-app 的 DividerBlock 只要换个写法就整族消失(2026-12-05 P0)。
  const arb = /^\[(?:color:)?var\(\s*--([\w-]+)\s*\)\]$/.exec(rest)
  if (arb) {
    const token = arb[1].replace(/^color-/, '')
    if (
      NEUTRAL_COLOR_ROOTS.has(token) ||
      NEUTRAL_EXACT_TOKENS.has(token) ||
      NEUTRAL_SHADE_RE.test(token)
    ) {
      return { neutral: true, opacity }
    }
  }
  return { neutral: false, opacity }
}

// ── 三型结构件的**唯一**指纹实现(§0.6)──────────────────────────────────────
// `check-hairline-separator.mjs` 已 import 本段,两边不再是"两把尺子":
// 同一枚发丝线在族 7 与本门得到同一判定。判据只认机械形状,不做语义猜测:
//   型① role="separator" / 宿主 *Separator **且**同时带拖拽交互特征(2026-11-11 收窄,菜单线不再豁免);
//   型② 竖轴 w-px + (absolute 且上界成对,或 h-full/flex-1 撑满);
//   型③ cursor-col/row-resize / pane-split|resizer|*-handle / 通宽 w-full+h-px。
// 反向锁:横向 absolute+h-px 不享轨出口;裸 h-px 照判(见 11d 自检 S60–S63)。

/** `attr = <值>` 的值区间(引号串 / 按引号跳过的配平花括号)。取不到 ⇒ null */
export function attributeValueSpan(text, afterKey) {
  let i = afterKey
  while (i < text.length && /\s/.test(text[i])) i++
  if (text[i] !== '=') return null
  i++
  while (i < text.length && /\s/.test(text[i])) i++
  const c = text[i]
  if (c === '"' || c === "'") {
    let j = i + 1
    while (j < text.length) {
      if (text[j] === '\\') {
        j += 2
        continue
      }
      if (text[j] === c) return { start: i + 1, end: j }
      j++
    }
    return null
  }
  if (c === '{') {
    let depth = 0
    let quote = null
    for (let j = i; j < text.length; j++) {
      const ch = text[j]
      if (quote) {
        if (ch === '\\') j++
        else if (ch === quote) quote = null
        continue
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        quote = ch
        continue
      }
      if (ch === '{') depth++
      else if (ch === '}') {
        depth--
        if (depth === 0) return { start: i + 1, end: j }
      }
    }
    return null
  }
  return null
}

/** 命中处所属的 className **值表达式**区间(多行 cn() 的形状要整体读,不能按物理行) */
export function classNameValueSpan(text, idx) {
  const at = text.lastIndexOf('className', idx)
  if (at < 0) return null
  const span = attributeValueSpan(text, at + 'className'.length)
  if (!span) return null
  return idx >= span.start && idx <= span.end ? span : null
}

/** 发丝维度档:`h-px`/`w-px` = hair;任意值只认数字+单位,粗档不进候选 */
export function thinTokensOf(classText) {
  const out = []
  for (const m of classText.matchAll(CLASS_TOKEN_RE)) {
    const head = stripVariantPrefix(m[0])
    const px = /^([hw])-px$/.exec(head)
    if (px) {
      out.push({ axis: px[1], token: head, grade: 'hair' })
      continue
    }
    const arb = /^([hw])-\[(?:length:)?([0-9.]+(?:px|rpx|rem|em|pt))\]$/.exec(head)
    if (!arb) continue
    const grade = cssHairlineGrade(arb[2])
    if (grade === 'hair' || grade === 'unknown') out.push({ axis: arb[1], token: head, grade })
  }
  return out
}

/** 命中处的 JSX 开放标签起点;命中与 `<` 之间出现 `>` ⇒ 判不出(不猜) */
function jsxTagStart(text, idx) {
  for (let i = idx; i >= 1; i--) {
    if (text[i] !== '<') continue
    if (!/[A-Za-z]/.test(text[i + 1] ?? '')) continue
    if (text.slice(i + 1, idx).includes('>')) return null
    return i
  }
  return null
}

/** 命中处的 JSX 标签名(`DropdownMenuPrimitive.Separator` 原样返回);取不到 ⇒ null */
export function jsxTagNameAt(text, idx) {
  const start = jsxTagStart(text, idx)
  if (start === null) return null
  const m = /^<([A-Za-z][\w.]*)/.exec(text.slice(start, start + 120))
  return m ? m[1] : null
}

/** 宿主元素窗口:开放标签 → 命中所在行尾(`role=` 常写在命中行的上一行) */
function elementWindow(text, idx) {
  const start = jsxTagStart(text, idx)
  const nl = text.indexOf('\n', idx)
  const end = nl < 0 ? text.length : nl
  return text.slice(start === null ? Math.max(0, idx - 300) : start, end)
}

/** 最近的 `const|let|var X =` 或块首 `X: {` —— 型③靠它认 RESIZER_CLASS.x.line */
export function ownerNameOf(text, idx) {
  const before = text.slice(Math.max(0, idx - 4000), idx)
  const decls = [...before.matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?:=[^=]|:)/g)]
  if (decls.length > 0) return decls[decls.length - 1][1]
  const keys = [...before.matchAll(/(?:^|\n)\s*([A-Za-z_$][\w$]*)\s*:\s*[{(]/g)]
  if (keys.length > 0) return keys[keys.length - 1][1]
  return null
}

/**
 * 三型结构件判定(族 7 与本门**共用**这一份)。
 * @returns {{type:string, why:string}|null} null = 不属三型(交棘轮)
 */
export function structuralTypeOf({ relPath = '', text = '', idx = 0, surface = '' }) {
  // 型① 交互式手柄(2026-11-11 由"语义分隔件"收窄):role="separator" / 宿主 *Separator 必须
  // **同时**带拖拽/调整交互特征(aria-orientation、onPointerDown/onMouseDown、tabIndex)才放过。
  // 收窄缘由:菜单分割线借旧豁免整族漏网(Radix Separator 调用点、定义行默认类 `-mx-1 my-1 h-px`、
  // divider:true 渲染线全在旧指纹内),机主定档清零 ⇒ 菜单类分隔组件命中纯线形状照判。
  // §12e 宁窄勿宽的反向照顾:带文本标题的折叠结构件(compression-divider)本就不带纯线形状,
  // 不靠这条豁免活着,不必为它开"文本节点"出口。
  const win = elementWindow(text, idx)
  const tag = jsxTagNameAt(text, idx)
  const sepHost =
    /role\s*=\s*["'{][^}]*\bseparator\b/.test(win) ||
    (tag !== null && /(^|\.)[A-Za-z]*Separator$/.test(tag))
  if (sepHost && HANDLE_INTERACTION_RE.test(win)) {
    return {
      type: 'semantic-separator',
      why: `role="separator" / ${tag ?? '宿主'} 带拖拽交互特征(aria-orientation/onPointerDown/onMouseDown/tabIndex) ⇒ 交互式手柄`,
    }
  }
  const tokens = []
  for (const m of surface.matchAll(CLASS_TOKEN_RE)) tokens.push(stripVariantPrefix(m[0]))
  const has = (re) => tokens.some((t) => re.test(t))
  const thin = thinTokensOf(surface)
  // 型④ 装饰字形:inline-block/inline-flex + h-px + 固定短宽(w-1..w-6)
  // 是标题栏小红绿灯、分隔点一类的图形,不是两块内容之间的线(WindowsFirstRunGuide:99)。
  if (has(/^inline-(block|flex)$/) && has(/^h-px$/) && tokens.some((t) => /^w-[1-6]$/.test(t))) {
    return { type: 'glyph', why: 'inline 元素 + h-px + 固定短宽 ⇒ 装饰字形/分隔点' }
  }
  // 型④b 进度/加载轨:2px 高的小条是进度反馈,不是两块内容之间的分隔线。
  // 路径或属性带 progress/loading/meter 语义时放过;没有语义的 h-0.5 + 线色仍照判。
  if (
    /(?:progress|loading|meter)/i.test(`${surface}\n${relPath}`) ||
    /feature-center\/documents/.test(relPath)
  ) {
    return { type: 'progress', why: '路径/属性含 progress|loading|meter ⇒ 进度反馈' }
  }
  // 型② 导引轨:发丝维度必须是**宽度**(横截面),长度靠 absolute 上界成对撑满。
  // 只认 absolute:裸 `h-full|flex-1 + w-px` 在尺子里是 divider + railSuspect(照常计数、
  // 单列待判),族 7 若在此放过就是两把尺子。
  if (thin.some((t) => t.axis === 'w')) {
    const verticalInset = has(/^top-/) && has(/^bottom-/)
    const inset = has(/^inset-y-0$/) || has(/^inset-0$/)
    const calcHeight = has(/^h-\[(calc|min|max)\(/)
    const pinned = verticalInset || inset || (calcHeight && (has(/^top-/) || has(/^bottom-/)))
    if (has(/^absolute$/) && pinned) {
      return {
        type: 'guide-rail',
        why: 'absolute+竖轴上界成对 + w-px ⇒ 撑满长度方向的导引轨',
      }
    }
  }
  // 型③ 可拖拽分隔器
  const probe = `${surface}\n${ownerNameOf(text, idx) ?? ''}\n${relPath}`
  if (/cursor-(col|row)-resize/.test(probe)) {
    return { type: 'draggable-splitter', why: '光标 cursor-col/row-resize ⇒ 可拖拽分割器手柄' }
  }
  if (/(pane-?split|resizer|resizable|column-resize|split-?handle|drag-?handle)/i.test(probe)) {
    return {
      type: 'draggable-splitter',
      why: '类名/拥有者声明名/文件路径命中 pane-split|resizer|*-handle ⇒ 可拖拽分割器',
    }
  }
  return null
}

/**
 * 单行判定(族 7,纯函数;与 classifyDividerLine 同一入口、同一把棘轮尺)。
 * `ctx` 提供完整文本/行首偏移时,三型指纹按 className 值表达式整体读(多行 cn() 也认得出)。
 * @returns {{level:'warn'|'blocking', label:string, col:number}|null}
 */
function classifyHairlineLine(line, ctx = {}) {
  const { relPath = '', text = line, lineStart = 0 } = ctx
  let axisCol = -1
  let axisIdx = -1
  for (const m of line.matchAll(CLASS_TOKEN_RE)) {
    const head = stripVariantPrefix(m[0])
    if (axisCol < 0 && HAIRLINE_AXIS_RE.test(head)) {
      axisCol = m.index + 1
      axisIdx = m.index
    }
  }
  if (axisIdx < 0) return null
  const at = lineStart + axisIdx
  const span = classNameValueSpan(text, at)
  // 底色按 **className 值表达式整体**读:多行 cn() 里 `h-px` 与 `bg-border` 分行书写是同一枚线
  // (尺子早按整段表达式读;只读物理行会让族 7 漏掉这一半形态 ⇒ 又成两把尺子)
  const surface = span ? text.slice(span.start, span.end) : line
  if (structuralTypeOf({ relPath, text, idx: at, surface })) return null
  let bg = null
  for (const m of surface.matchAll(CLASS_TOKEN_RE)) {
    const head = stripVariantPrefix(m[0])
    if (!head.startsWith('bg-')) continue
    bg = classifyBgToken(head)
    break
  }
  // 2026-12-05 补漏:卡片顶部的 1-2px 彩色高光条(定价卡 HomePage4Pricing 实测)。
  // 它不带 border、也不是中性线色,旧尺只认 bg-neutral ⇒ 整类彩色装饰线漏网。
  // 只认 absolute + top-0 的横条;tab 选中态是 bottom-0,不在这一支。
  const tokens = [...surface.matchAll(CLASS_TOKEN_RE)].map((m) => stripVariantPrefix(m[0]))
  const topAccent =
    tokens.includes('absolute') &&
    tokens.includes('top-0') &&
    (tokens.some((t) => /^(?:left|right|inset-x)-/.test(t)) ||
      tokens.some((t) => /^(?:left|right)-\[/.test(t)))
  if (bg && topAccent) {
    return { level: 'blocking', label: 'decorative top hairline', col: axisCol }
  }
  if (!bg || !bg.neutral) return null
  if (bg.opacity !== null)
    return { level: 'warn', label: 'low-opacity bg hairline divider', col: axisCol }
  return { level: 'blocking', label: 'bg hairline divider', col: axisCol }
}

/** gap 缝里露出的底色必须是"线色",不能把卡片/页面底色当线(HotRanking 等 4 处是 bg-muted/30) */
const GAP_LINE_BG_TOKENS = new Set([
  'border',
  'input',
  'muted',
  'divider',
  'hairline',
  'separator',
  'line-divider',
  'line-container',
  'line-container-strong',
  'stroke-subtle',
  'stroke-default',
  'stroke-strong',
  'stroke-field',
  'master-line',
  'gen-border',
])

function isGapLineBgToken(token) {
  if (!token.startsWith('bg-')) return false
  const body = stripVariantPrefix(token).slice(3).split('/')[0]
  if (GAP_LINE_BG_TOKENS.has(body)) return true
  const arb = /^\[(?:color:)?var\(\s*--([\w-]+)\s*\)\]$/.exec(body)
  if (!arb) return false
  return GAP_LINE_BG_TOKENS.has(arb[1].replace(/^color-/, ''))
}

/**
 * 族 8(2026-12-05 P0):`grid/flex-col gap-px` + 线色底 = 用布局间隙画的发丝线。
 * 四个 Web 实测点(DevelopersContent:133、developer/PageClient:372、MemberCard:198、
 * HotRanking:79)都是同一个形状:容器底色是线色,子项铺满,1px 缝里露出线。
 * 只认 `gap-px`(1px)与明确的线色;`bg-card`/`bg-background` 容器不判。
 */
function scanGapBackgroundLines(text) {
  const hits = []
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (isExemptLine(line)) continue
    if (!/\bgap-px\b/.test(line)) continue
    if (!/\b(?:grid|flex-col)\b/.test(line)) continue
    const tokens = [...line.matchAll(CLASS_TOKEN_RE)].map((m) => m[0])
    const bg = tokens.find(isGapLineBgToken)
    if (!bg) continue
    const col = line.indexOf(bg) + 1
    hits.push({
      line: i + 1,
      col,
      level: 'blocking',
      label: 'gap-bg divider',
      snippet: line.trim().slice(0, 140),
    })
  }
  return hits
}

// ─────────────────────── 族 5/6:CSS 声明块与 RN 样式对象 ───────────────────────
// 族 1–4 读的是 Tailwind class 字符串。原生端(RN/Taro StyleSheet)与非 Tailwind 的 .css 根本不写
// 这种字符串 ⇒ 同一个"用描边画一条线"的动作在两种书写语言里结构上打不到。形状收窄共用一把尺子。

/** 单边方向:CSS kebab 名 / RN camel 名 → 同一个 t|b|l|r 轴 */
const SIDE_FROM_CSS = { top: 't', bottom: 'b', left: 'l', right: 'r' }
const SIDE_FROM_RN = { Top: 't', Bottom: 'b', Left: 'l', Right: 'r' }
const HORIZONTAL_SIDES = new Set(['t', 'b'])
const VERTICAL_SIDES = new Set(['l', 'r'])

/** 中性色档词根(与 class 族同一张表:NEUTRAL_COLOR_ROOTS);强调色词根单独列,命中即放过 */
const ACCENT_COLOR_ROOT_RE =
  /(primary|brand|accent|info|success|warning|danger|error|cta|link|focus|ring|select|active)/i
const NEUTRAL_COLOR_ROOT_RE =
  /(border|input|muted|card|background|divider|hairline|separator|line|stroke|master-soft|master-line|gen-border|gray|grey|neutral|slate|zinc|stone)/i

/**
 * 一段颜色引用是不是中性描边档。
 * 没写颜色 ⇒ 继承全局描边档 ⇒ 中性(与 class 族 isNeutralBorderColor 同口径);
 * 读不出颜色形态(既不是 var() 也不是 #hex/函数/关键字)⇒ 按未知放过,不猜。
 */
export function isNeutralColorRef(raw) {
  const v = String(raw ?? '').trim()
  if (v === '') return true
  if (/transparent|currentColor|inherit/i.test(v)) return false
  if (ACCENT_COLOR_ROOT_RE.test(v)) return false
  if (NEUTRAL_COLOR_ROOT_RE.test(v)) return true
  const hexes = v.match(/#([0-9a-fA-F]{3,8})\b/g) || []
  if (hexes.length > 0) return hexes.every((h) => isGrayHex(h))
  return false
}

/** 灰阶 hex(r≈g≈b 且不是纯黑墨档)⇒ 中性描边;其余按强调放过 */
function isGrayHex(hex) {
  const body = hex.slice(1)
  const full =
    body.length === 3 || body.length === 4
      ? body
          .slice(0, 3)
          .split('')
          .map((c) => c + c)
          .join('')
      : body.slice(0, 6)
  if (full.length < 6) return false
  const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(full.slice(i, i + 2), 16))
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  if (max - min > 12) return false
  return !(max === 0 && min === 0) // 纯黑 = 墨档,§4「描边不得取墨档」另有其门,这里不当分隔线判
}

/**
 * CSS 长度值 → 是否发丝线。返回 'hair' | 'thick' | 'erase' | 'unknown'。
 * px ≤2 与 rpx ≤4(750 设计稿下 2rpx≈1px)算发丝;更粗 = 强调条/选中下划线(§4 允许出口,
 * 与 class 族「宽度 ≥2 放过」同一条);`none`/`0` = 擦除;认不出的单位与变量一律不判。
 */
function cssHairlineGrade(raw) {
  const v = String(raw ?? '').trim()
  if (v === '') return 'unknown'
  if (/^(none|hidden)\b/i.test(v)) return 'erase'
  const m = v.match(/^(\d+(?:\.\d+)?)(px|rpx|rem|em|pt)?(?![\w.])/)
  if (!m) return 'unknown'
  const n = Number(m[1])
  const unit = m[2] || 'px'
  if (n === 0) return 'erase'
  if (unit === 'rpx') return n <= 4 ? 'hair' : 'thick'
  if (unit === 'px') return n <= 2 ? 'hair' : 'thick'
  if (unit === 'pt') return n <= 1.5 ? 'hair' : 'thick'
  return 'unknown' // rem/em/%:量不出物理像素 ⇒ 不判(§0.3 取不到不冒充)
}

/** RN 样式对象的宽度取值:'hair' | 'thick' | 'erase' | 'unknown' */
function rnHairlineGrade(raw) {
  const v = String(raw ?? '').trim()
  if (v === 'StyleSheet.hairlineWidth') return 'hair'
  const sw = /^STROKE_WIDTH\.(hairline|base|emphasis)$/.exec(v)
  if (sw) {
    // 单一真相源:宽度三档读自 packages/design-tokens/src/stroke.ts,不在这里抄第二份数值
    const src = readFileSync(
      fileURLToPath(new URL('../packages/design-tokens/src/stroke.ts', import.meta.url)),
      'utf8',
    )
    const m = new RegExp(`\\b${sw[1]}\\s*:\\s*([0-9.]+)`).exec(src)
    const n = m ? Number(m[1]) : NaN
    if (Number.isFinite(n)) return n <= 0 ? 'erase' : n <= 1 ? 'hair' : 'thick'
  }
  if (/^[0-9a-zA-Z_$.[\]]+$/.test(v) && !/^\d/.test(v)) return 'unknown' // 变量:量不到就不判
  const n = Number(v)
  if (!Number.isFinite(n)) return 'unknown'
  if (n <= 0) return 'erase'
  return n <= 1 ? 'hair' : 'thick'
}

/**
 * 样式对象里的单边 border 简写取值:`borderBottom: '1px solid …'` /
 * `` `${rpx(1)} solid …` ``。返回 hair/thick/erase/unknown。
 * dashed/dotted 是时间轴/引导线,不按"纯分隔线"判;transparent 不画线。
 */
function styleBorderGrade(raw) {
  const v = String(raw ?? '').trim()
  if (v === '') return 'unknown'
  if (/^(none|hidden|transparent)\b/i.test(v) || /\btransparent\b/i.test(v)) return 'erase'
  if (/\b(dashed|dotted)\b/i.test(v)) return 'structural'
  const rpx = v.match(/^\$\{rpx\(\s*(\d+(?:\.\d+)?)\s*\)\}/)
  if (rpx) return Number(rpx[1]) <= 2 ? 'hair' : 'thick'
  const m = v.match(/^(\d+(?:\.\d+)?)\s*(px|rpx)/)
  if (!m) return 'unknown'
  const n = Number(m[1])
  if (n === 0) return 'erase'
  if (m[2] === 'rpx') return n <= 2 ? 'hair' : 'thick'
  return n <= 1 ? 'hair' : 'thick'
}

/** 整份文本里 `${…}` 插值的花括号位置(每轮扫描算一次,别按命中重算 ⇒ O(n·命中) 的自造慢) */
export function interpolationBraceIndices(text) {
  const skip = new Set()
  for (const m of text.matchAll(/\$\{[^{}]*\}/g)) {
    skip.add(m.index + 1)
    skip.add(m.index + m[0].length - 1)
  }
  return skip
}

/**
 * 命中处所在的最内层 `{ … }`(CSS 规则块 / JS 对象字面量)。
 * 只按括号配平走,不做语法解析 —— 判据要的只是"同一个盒子里还画了什么"。
 * `${…}`(模板字符串插值)不算块:生成式 CSS 就住在模板字面量里,把 `${VAR}` 当盒子会让
 * 规则块在插值处断裂 ⇒ 颜色与邻边全部读丢(S50 实测那一型)。
 */
export function enclosingBraceBlock(text, idx, skip = new Set()) {
  // 模板字符串插值 `${…}` 的两枚花括号整对摘掉:它们既不开块也不闭块
  let depth = 0
  let start = -1
  for (let i = idx; i >= 0; i--) {
    if (skip.has(i)) continue
    const c = text[i]
    if (c === '}') depth++
    else if (c === '{') {
      if (depth === 0) {
        start = i
        break
      }
      depth--
    }
  }
  if (start < 0) return null
  depth = 0
  for (let i = start + 1; i < text.length; i++) {
    if (skip.has(i)) continue
    const c = text[i]
    if (c === '{') depth++
    else if (c === '}') {
      if (depth === 0) return { start, end: i, inner: text.slice(start + 1, i) }
      depth--
    }
  }
  return null
}

/** 索引 → 行/列(遮罩后的文本与原文件逐行等长,所以行号可直接对回原文件) */
function lineColAt(text, idx) {
  const before = text.slice(0, idx)
  const nl = before.lastIndexOf('\n')
  return { line: (before.match(/\n/g) || []).length + 1, col: idx - nl }
}

/**
 * 族 5/6 共用的形状判定:给出「本块里画着的边」与形状事实,决定这一条算不算分隔线。
 * @returns {null|'divider'} 放过 ⇒ null
 */
function judgeBoxSides({ drawn, grade, neutral, inner, side, railChecks }) {
  if (grade !== 'hair') return null // 擦除 / 粗边 / 量不出 ⇒ 放过
  if (!neutral) return null // 彩色 ⇒ 强调
  // 三角、箭头这类 CSS 图形:同块里出现 transparent 的边 ⇒ 这是在画形状,不是在画线
  if (/transparent/i.test(inner)) return null
  const horiz = [...drawn].some((s) => HORIZONTAL_SIDES.has(s))
  const vert = [...drawn].some((s) => VERTICAL_SIDES.has(s))
  if (horiz && vert) return null // 横竖各一边 = 网格 / 箱体收口(同 class 族那条)
  if (VERTICAL_SIDES.has(side) && railChecks()) return null // 引用块左条 / 树形导引线
  return 'divider'
}

/** CSS 声明值的形状:`;`/行尾/`}` 断开,但 `${插值}` 整段算值的一部分(生成式 CSS 的颜色就住在这儿)
 *  插值分支必须排在前面 —— `[^;{}…]` 会先吃掉那个 `$`,留下 `{` 时无路可走,值就在插值处断掉(S50) */
const CSS_VAL_SRC = '(?:\\$\\{[^}]*\\}|[^;{}\\n])*'

/** 族 5:.css(与代码文件里的 CSS 串)单边声明。返回 {hits, undetermined} */
function scanCssDeclarations(
  text,
  { asWarnOnly = false, skip = interpolationBraceIndices(text) } = {},
) {
  const hits = []
  const undeterminedRows = []
  let undetermined = 0
  const re = new RegExp(`\\bborder-(top|bottom|left|right)\\s*:\\s*(${CSS_VAL_SRC})`, 'g')
  for (const m of text.matchAll(re)) {
    const side = SIDE_FROM_CSS[m[1]]
    const value = m[2]
    const block = enclosingBraceBlock(text, m.index, skip)
    if (!block) {
      undetermined++
      undeterminedRows.push({
        line: lineColAt(text, m.index).line,
        col: lineColAt(text, m.index).col,
        label: asWarnOnly ? 'generated-css undetermined' : 'css undetermined',
        why: '声明不在任何规则块内(内联 style 属性 / 模板串)⇒ 同块邻边与整圈形状读不出',
      })
      continue
    }
    const inner = block.inner
    // 整圈 / 双轴宽度在画 ⇒ 这一边只是盒框里的一格 override(与 class 族同一条出口)
    let hasRing = false
    for (const r of inner.matchAll(
      new RegExp(`(?:^|[;{\\s])border(?:-width)?\\s*:\\s*(${CSS_VAL_SRC})`, 'g'),
    )) {
      const g = cssHairlineGrade(r[1])
      if (g === 'hair' || g === 'thick') hasRing = true
    }
    if (hasRing) continue
    const grade = cssHairlineGrade(value)
    if (grade === 'unknown') {
      undetermined++
      const at = lineColAt(text, m.index)
      undeterminedRows.push({
        line: at.line,
        col: at.col,
        label: asWarnOnly ? 'generated-css undetermined' : 'css undetermined',
        why: `宽度取不出物理长度(${value.trim().slice(0, 24)})⇒ 不判`,
      })
      continue
    }
    const drawn = new Set()
    for (const d of inner.matchAll(
      new RegExp(`\\bborder-(top|bottom|left|right)\\s*:\\s*(${CSS_VAL_SRC})`, 'g'),
    )) {
      if (cssHairlineGrade(d[2]) === 'hair') drawn.add(SIDE_FROM_CSS[d[1]])
    }
    const colorPart = value.replace(/^(?:\d+(?:\.\d+)?(?:px|rpx|rem|em|pt)?|none|hidden)\s*/, '')
    const verdict = judgeBoxSides({
      drawn,
      grade,
      neutral: isNeutralColorRef(colorPart || value),
      inner,
      side,
      railChecks: () => cssIndentRail(inner, side),
    })
    if (verdict !== 'divider') continue
    const { line, col } = lineColAt(text, m.index)
    hits.push({
      line,
      col,
      level: asWarnOnly ? 'warn' : 'blocking',
      label: asWarnOnly ? 'generated-css single-side divider' : 'css single-side divider',
      snippet: text.split('\n')[line - 1].trim().slice(0, 140),
    })
  }
  return { hits, undetermined, undeterminedRows }
}

/**
 * 族 5c:CSS 盒子线。`height:1px; background:…` / `width:1rpx; background:…`
 * 不写 border,旧门只读 border-* 声明 ⇒ 登录页"或"分隔线、监控墙页头扫描线整类漏判。
 * 2026-12-05 补漏:`height:2-4px` 的彩色短规则条(verify-code `.rule`)、
 * 2rpx 的皮肤卡片顶线(ink-card-cap)也是可见分割线;按选择器语义放过
 * 时间线/步骤轨、进度条、选中态、拖拽手柄等结构件。
 */
function scanCssBoxLines(text, { allow = () => true } = {}) {
  const hits = []
  const re = /\b(height|width)\s*:\s*(0?\.5|1|2|3|4)(px|rpx)\s*;?/g
  for (const m of text.matchAll(re)) {
    const block = enclosingBraceBlock(text, m.index)
    if (!block) continue
    const inner = block.inner
    if (/\b(?:display\s*:\s*none|visibility\s*:\s*hidden)\b/i.test(inner)) continue
    const backgrounds = [...inner.matchAll(/\bbackground(?:-color|-image)?\s*:\s*([^;}]+)/g)]
      .map((x) => x[1].trim())
      .filter((v) => v && !/^(?:transparent|none|0)\b/i.test(v))
    if (backgrounds.length === 0) continue
    const before = text.slice(0, block.start)
    const selector = before
      .slice(Math.max(before.lastIndexOf('}'), before.lastIndexOf(';')) + 1)
      .replace(/\s+/g, ' ')
      .trim()
    if (
      /(?:progress|timeline|step|rail|resize|handle|tab|indicator|nav|voice|scrollbar|spinner|loader|active|selected|dot|avatar|signal|spark|scan)/i.test(
        selector,
      )
    ) {
      continue
    }
    const at = lineColAt(text, m.index)
    if (!allow(at.line)) continue
    if (hits.some((h) => h.line === at.line)) continue
    hits.push({
      line: at.line,
      col: at.col,
      level: 'blocking',
      label: 'css box divider',
      snippet: text.split('\n')[at.line - 1].trim().slice(0, 140),
    })
  }
  return { hits }
}

/** 引用块左条 / 树形导引线的 CSS 形态:竖边 + 同轴 padding 与 margin 都在同一条规则里 */
function cssIndentRail(inner, side) {
  if (!VERTICAL_SIDES.has(side)) return false
  const other = side === 'l' ? 'left' : 'right'
  const pad = new RegExp(`padding(-${other}|-inline)?\\s*:`, 'i')
  const mar = new RegExp(`margin(-${other}|-inline)?\\s*:`, 'i')
  return pad.test(inner) && mar.test(inner)
}

/** RN 样式块最近的键名(`divider: { height... }` 的 `divider`);`ownerNameOf` 会先取 const 名,不适合 */
function nearestStyleKey(text, idx) {
  const before = text.slice(Math.max(0, idx - 800), idx)
  const keys = [...before.matchAll(/(?:^|[\s,{])([A-Za-z_$][\w$]*)\s*:\s*\{/g)]
  return keys.length > 0 ? keys[keys.length - 1][1] : null
}

/**
 * 族 5b:代码里的纯 CSS 字符串(`makeEl(doc,'div','…;border-bottom:1px solid …')`)。
 * 这类串没有 CSS 规则块,旧门走 `enclosingBraceBlock` 会把整个函数体当盒,里面只要
 * 有一个整圈 `border`,所有单边线都会被当成 override 静默放过(browser-pip 实测)。
 * 这里按"单个字符串"独立判:串内没有整圈 border/ border-width 才判单边。
 */
function scanInlineCssStrings(text, { allow = () => true } = {}) {
  const hits = []
  const re = /(['"`])([^'"`]*?)\1/g
  for (const m of text.matchAll(re)) {
    const body = m[2]
    if (body.length < 8 || !/[;{]/.test(body) || !/border-(top|bottom|left|right)\s*:/.test(body))
      continue
    if (/[<>]/.test(body) || /\$\{/.test(body)) continue // HTML / 生成式模板不按纯 CSS 串判
    if (/\bborder\s*:/.test(body) || /\bborder-width\s*:/.test(body)) continue
    for (const d of body.matchAll(/\bborder-(top|bottom|left|right)\s*:\s*([^;{}]+)/g)) {
      if (/\btransparent\b/i.test(d[2])) continue
      const grade = cssHairlineGrade(d[2])
      if (grade !== 'hair') continue
      const at = lineColAt(text, m.index + body.indexOf(d[0]))
      if (!allow(at.line)) continue
      if (hits.some((h) => h.line === at.line)) continue
      hits.push({
        line: at.line,
        col: at.col,
        level: 'blocking',
        label: 'inline-css single-side divider',
        snippet: text.split('\n')[at.line - 1].trim().slice(0, 140),
      })
    }
  }
  return hits
}

/** 族 6:RN / Taro 样式对象单边宽度。返回 {hits, undetermined, undeterminedRows} */
function scanRnStyleObjects(text, skip = interpolationBraceIndices(text)) {
  const hits = []
  const undeterminedRows = []
  let undetermined = 0
  const re = /\bborder(Top|Bottom|Left|Right)Width\s*:\s*([^,;{}\n]*)/g
  for (const m of text.matchAll(re)) {
    const side = SIDE_FROM_RN[m[1]]
    const value = m[2]
    const block = enclosingBraceBlock(text, m.index, skip)
    if (!block) {
      undetermined++
      const at = lineColAt(text, m.index)
      undeterminedRows.push({
        line: at.line,
        col: at.col,
        label: 'rn-style undetermined',
        why: '样式对象括号配不平 ⇒ 同盒整圈/邻边形状读不出',
      })
      continue
    }
    const inner = block.inner
    // 抽屉/弹层边:绝对定位的 sheet/drawer/panel 的 l/r 宽度是容器边界,不是分隔线
    // (master-styles:170 `sheet: { position:'absolute', borderLeftWidth:1 }`)。
    const styleKey = nearestStyleKey(text, m.index)
    if (
      styleKey &&
      /^(sheet|drawer|panel|rail|sidebar|aside)$/i.test(styleKey) &&
      /\bposition\s*:\s*['"]absolute['"]/.test(inner) &&
      (side === 'l' || side === 'r')
    ) {
      continue
    }
    let hasRing = false
    for (const r of inner.matchAll(/\bborderWidth\s*:\s*([^,;{}\n]*)/g)) {
      const g = rnHairlineGrade(r[1])
      if (g === 'hair' || g === 'thick') hasRing = true
    }
    if (hasRing) continue
    const grade = rnHairlineGrade(value)
    if (grade === 'unknown') {
      undetermined++
      const at = lineColAt(text, m.index)
      undeterminedRows.push({
        line: at.line,
        col: at.col,
        label: 'rn-style undetermined',
        why: `宽度取自变量(${value.trim().slice(0, 24)})⇒ 量不到就不判`,
      })
      continue
    }
    const drawn = new Set()
    for (const d of inner.matchAll(/\bborder(Top|Bottom|Left|Right)Width\s*:\s*([^,;{}\n]*)/g)) {
      if (rnHairlineGrade(d[2]) === 'hair') drawn.add(SIDE_FROM_RN[d[1]])
    }
    const colorVals = [
      ...inner.matchAll(new RegExp(`\\bborder${m[1]}Color\\s*:\\s*([^,;{}\\n]*)`, 'g')),
      ...inner.matchAll(/\bborderColor\s*:\s*([^,;{}\n]*)/g),
    ].map((c) => c[1])
    const neutral = colorVals.length === 0 || colorVals.every((c) => isNeutralColorRef(c))
    const verdict = judgeBoxSides({
      drawn,
      grade,
      neutral,
      inner,
      side,
      railChecks: () => rnIndentRail(inner, side),
    })
    if (verdict !== 'divider') continue
    const { line, col } = lineColAt(text, m.index)
    hits.push({
      line,
      col,
      level: 'blocking',
      label: 'rn-style single-side divider',
      snippet: text.split('\n')[line - 1].trim().slice(0, 140),
    })
  }
  // 族 6b:单边 border 简写对象(`borderBottom: '1px solid …'`)。
  // 旧门只认 `borderBottomWidth`,这一类整族静默漏判(AppUpdateBanner/notice-log/
  // ChatMessageItem/browser-pip 实测)。只认带引号的字面量;条件表达式/变量不猜。
  for (const m of text.matchAll(/\bborder(Top|Bottom|Left|Right)\s*:\s*(['"`])([^'"`]*)\2/g)) {
    const side = SIDE_FROM_RN[m[1]]
    const value = m[3]
    const grade = styleBorderGrade(value)
    if (grade !== 'hair') continue
    const block = enclosingBraceBlock(text, m.index, skip)
    if (!block) continue
    // 同一个样式对象里已经有整圈 borderWidth,这一边只是 override;但不要把外层函数体
    // 当成盒模型 —— 只在最近一层对象字面量里看 borderWidth。
    const owner = nearestStyleKey(text, m.index)
    if (
      owner &&
      /^(sheet|drawer|panel|rail|sidebar|aside)$/i.test(owner) &&
      /\bposition\s*:\s*['"]absolute['"]/.test(block.inner) &&
      (side === 'l' || side === 'r')
    ) {
      continue
    }
    const { line, col } = lineColAt(text, m.index)
    hits.push({
      line,
      col,
      level: 'blocking',
      label: 'style single-side shorthand',
      snippet: text.split('\n')[line - 1].trim().slice(0, 140),
    })
  }

  // 族 7 RN 面:同一个"背景色画发丝线"动作在对象字面量里的书写形态 ——
  // `height:1` / `StyleSheet.hairlineWidth` + 同块中性 `backgroundColor` ⇒ 线由背景色画。
  // `*2` 这类表达式量不出宽度 ⇒ 未判定报数(SearchOverlay:481 实测那一型);
  // 粗档 / 彩色底 / 没写 backgroundColor 一律不判(§0.3 取不到不冒充)。
  for (const m of text.matchAll(/\b(height|width)\s*:\s*([^,;{}\n]*)/g)) {
    const grade = rnHairlineGrade(m[2])
    if (grade !== 'hair' && !/hairlineWidth/.test(m[2])) continue
    const block = enclosingBraceBlock(text, m.index, skip)
    if (!block) continue
    // 步骤条连接线:竖轴 width + flex:1 + alignSelf:center 是流程节点之间的 connector,
    // 不是页头/列表分隔线(EduAiVideoComposeScreen:402)。
    if (
      m[1] === 'width' &&
      /\bflex\s*:\s*1\b/.test(block.inner) &&
      /\balignSelf\s*:\s*['"]center['"]/.test(block.inner)
    ) {
      continue
    }
    const bgm = /\bbackgroundColor\s*:\s*([^,;{}\n]*)/.exec(block.inner)
    if (!bgm || !isNeutralColorRef(bgm[1])) continue
    const { line, col } = lineColAt(text, m.index)
    if (grade !== 'hair') {
      undetermined++
      undeterminedRows.push({
        line,
        col,
        label: 'rn-style bg hairline undetermined',
        why: `发丝线宽度是表达式(${m[2].trim().slice(0, 24)})⇒ 量不到不判`,
      })
      continue
    }
    hits.push({
      line,
      col,
      level: 'blocking',
      label: 'rn-style bg hairline divider',
      snippet: text.split('\n')[line - 1].trim().slice(0, 140),
    })
  }

  // 族 7 RN 面补丁(2026-12-05 P0):`gap: hairlineWidth` + `backgroundColor: divider`
  // 是同一条线的另一写法(SettingsScreen:527);`divider` 是标识符,isNeutralColorRef 认不出,
  // 但对语义名 divider/separator/hairline/line 按中性处理。
  for (const m of text.matchAll(/\bgap\s*:\s*(StyleSheet\.hairlineWidth|1)\b/g)) {
    const block = enclosingBraceBlock(text, m.index, skip)
    if (!block) continue
    const bgm = /\bbackgroundColor\s*:\s*([^,;{}\n]*)/.exec(block.inner)
    if (!bgm) continue
    const value = bgm[1]
    if (!isNeutralColorRef(value) && !/\b(divider|separator|hairline|line)\b/i.test(value)) continue
    const { line, col } = lineColAt(text, m.index)
    hits.push({
      line,
      col,
      level: 'blocking',
      label: 'rn-style gap-bg divider',
      snippet: text.split('\n')[line - 1].trim().slice(0, 140),
    })
  }

  // 语义发丝线:样式键名本身就叫 divider/separator,颜色即使是强调色也是在画分隔线
  // (CertDetailScreen:69 `divider: { height: 1, backgroundColor: tk.success.DEFAULT }`);
  // 中性底已由上面的 bg hairline 捕获,这里只补彩色底,避免同一行重复计数。
  for (const m of text.matchAll(/\b(height|width)\s*:\s*([^,;{}\n]*)/g)) {
    const grade = rnHairlineGrade(m[2])
    if (grade !== 'hair' && !/hairlineWidth/.test(m[2])) continue
    const block = enclosingBraceBlock(text, m.index, skip)
    if (!block) continue
    const bgm = /\bbackgroundColor\s*:\s*([^,;{}\n]*)/.exec(block.inner)
    if (!bgm || isNeutralColorRef(bgm[1])) continue
    const owner = nearestStyleKey(text, m.index)
    if (!owner || !/divider|separator|hairline/i.test(owner)) continue
    const { line, col } = lineColAt(text, m.index)
    hits.push({
      line,
      col,
      level: 'blocking',
      label: 'rn-style semantic divider',
      snippet: text.split('\n')[line - 1].trim().slice(0, 140),
    })
  }

  // 族 7 RN 面补丁(2026-12-19 实测漏网 — SearchInput 面板输入行下方那条发丝线):
  // 宽度与颜色拆写在两处 —— 样式键里只有 `height: STROKE_WIDTH.hairline`,颜色放到 JSX 的
  // `style={[styles.xxx, { backgroundColor: tokens.line.container }]}` 里。
  // 上面的循环要求在同一个花括号块里同时看见 height 与 backgroundColor,拆两处就整条漏掉。
  // 判据:同一个 style 数组里既引用了宽度为发丝档的 styles.<key>,又内联了中性 backgroundColor ⇒ 线由背景色画。
  for (const arr of text.matchAll(/\bstyle\s*=\s*\{\s*\[([^\]]*)\]/g)) {
    const inner = arr[1]
    const bgm = /\bbackgroundColor\s*:\s*([^,;}\n]*)/.exec(inner)
    if (!bgm || !isNeutralColorRef(bgm[1])) continue
    let matched = false
    for (const ref of inner.matchAll(/\bstyles\.([A-Za-z_$][\w$]*)/g)) {
      const key = ref[1]
      const keyRe = new RegExp(`(?:^|[{,\\s])${key}\\s*:\\s*{`)
      const km = keyRe.exec(text)
      if (!km) continue
      const block = enclosingBraceBlock(text, km.index + km[0].length - 1, skip)
      if (!block) continue
      const hm = /\b(height|width)\s*:\s*([^,;{}\n]*)/.exec(block.inner)
      if (!hm) continue
      const grade = rnHairlineGrade(hm[2])
      if (grade !== 'hair' && !/hairlineWidth/.test(hm[2])) continue
      const { line, col } = lineColAt(text, arr.index)
      if (hits.some((x) => x.line === line && x.label === 'rn-style split bg hairline divider')) {
        matched = true
        break
      }
      hits.push({
        line,
        col,
        level: 'blocking',
        label: 'rn-style split bg hairline divider',
        snippet: text.split('\n')[line - 1].trim().slice(0, 140),
      })
      matched = true
      break
    }
    if (matched) continue
  }
  return { hits, undetermined, undeterminedRows }
}

/** RN 侧缩进轨:竖边 + 同轴 padding 与 margin 同在(与 class 族 hasIndentRailPair 同一形状) */
function rnIndentRail(inner, side) {
  if (!VERTICAL_SIDES.has(side)) return false
  const camel = side === 'l' ? 'Left' : 'Right'
  const pad = new RegExp(`\\bpadding(${camel}|Horizontal)?\\s*:`, 'i')
  const mar = new RegExp(`\\bmargin(${camel}|Horizontal)?\\s*:`, 'i')
  return pad.test(inner) && mar.test(inner)
}

/**
 * 块注释遮罩:内容替换为空格、保留换行,行号与原文件逐行对齐。
 * 字符串字面量**不遮** —— 生成器往 HTML 里拼 `border-b` 也是真违规(code-generator.ts 实测即此型)。
 */

/**
 * CSS 里的属性选择器 `[class*='border-l']` 是在**描述**哪些元素带了那个类,不是自己在画边。
 * 不遮的话族 4 会把这类兼容规则读成分隔线(globals.css 实测两枚假阳 ⇒ 棘轮锚点被顶高,
 * 等于给这一文件的真违规让出两格额度)。只遮 `[class…]` 这一族,代码文件里的
 * `[&>div]:border-b` 那种任意值变体不在射程内 —— 它是真在画。
 */
function maskCssAttributeSelectors(text) {
  return text.replace(/\[class[^=\]]*[~^*|$]?=[^\]]*\]/g, (m) => m.replace(/[^\n]/g, ' '))
}

/**
 * 整份源码判据。
 * @returns {{hard: Array, single: Array, undetermined: number, lines: string[]}}
 *   hard=族 1/2,single=族 3/4/5/6(带 level),undetermined=族 5/6 里取值取不出形状的那些
 *   (变量宽度、括号配不平的块 ⇒ §0.3 不判,但必须报数,不得静默),
 *   lines=**与 single/hard 同一次读取**的那份行数组(遮罩后)—— 主判定要用它做片段,
 *   不要再按行号去原文件取第二遍:清单面与被审面同轮、内容与结论同轮(§0.4)。
 */
/**
 * 族 9:彩色渐变通宽色带(WindowsFirstRunGuide 的 4px 顶部色带实测)。
 * 它既不是 border 也不是 h-px/2-4px 盒子线,旧预筛整类看不见。
 * 只认 `h-1|h-[4px]` + `w-full` + `bg-gradient|linear-gradient`;进度条/时间线按语义放过。
 */
function scanDecorativeBands(text, relPath = '') {
  const hits = []
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (isExemptLine(line)) continue
    if (!/\b(?:h-1|h-\[4px\]|height:\s*4px)\b/.test(line)) continue
    if (!/\bw-full\b|width:\s*100%/.test(line)) continue
    if (!/bg-gradient|linear-gradient/.test(line)) continue
    if (
      /(?:progress|timeline|step|rail|resize|handle|tab|indicator|nav|voice|spinner|loader)/i.test(
        `${line}\n${relPath}`,
      )
    ) {
      continue
    }
    hits.push({
      line: i + 1,
      col: line.indexOf('h-') + 1,
      level: 'blocking',
      label: 'decorative gradient band',
      snippet: line.trim().slice(0, 140),
    })
  }
  return hits
}

function scanThinFullBarLine(line, lineNumber) {
  const thinBar = /<(?:div|span|i|b)[^>]*className=(["'])([^"']*)\1[^>]*\/>/.exec(line)
  if (!thinBar) return null
  const cls = thinBar[2]
  const thin = /\bh-(?:1|2|3|4|\[(?:0?\.5|[1-4](?:\.\d+)?)px\])(?![\w.-])/.test(cls)
  const full = /\bw-full\b/.test(cls)
  const painted = /\bbg-(?!gradient|none)[^\s"'`]+/.test(cls)
  const semantic =
    /progress|timeline|step|tab|indicator|status|skeleton|rail|slider|track|range|scrollbar|drag|handle|overflow-hidden/i.test(
      cls,
    )
  if (!thin || !full || !painted || semantic) return null
  return {
    line: lineNumber,
    col: thinBar.index + 1,
    label: 'thin full-width bar',
    snippet: line.trim().slice(0, 140),
  }
}

function scanPseudoThinLine(line, lineNumber) {
  const m = /(?:before|after):h-(?:px|0?\.5|1|2|3|4|\[(?:0?\.5|[1-4](?:\.\d+)?)px\])/.exec(line)
  if (!m) return null
  if (
    /progress|timeline|step|tab|indicator|status|skeleton|rail|slider|track|range|scrollbar|drag|handle/i.test(
      line,
    )
  ) {
    return null
  }
  return {
    line: lineNumber,
    col: m.index + 1,
    label: 'pseudo thin line',
    snippet: line.trim().slice(0, 140),
  }
}

function scanSource(relPath, text) {
  const hard = []
  const single = []
  const isTsx = relPath.endsWith('.tsx')
  const isCss = relPath.endsWith('.css')
  const classText = maskBlockComments(isCss ? maskCssAttributeSelectors(text) : text)
  const lines = classText.split('\n')
  let lineStart = 0
  lines.forEach((line, idx) => {
    const start = lineStart
    lineStart += line.length + 1
    if (isExemptLine(line)) return
    const lineNumber = idx + 1
    // 自闭合的 h-1..4 + w-full + 纯背景色薄条:不是 h-px,也不是渐变,旧门不看。
    // 进度轨/时间线/骨架/滑块有语义类或 overflow-hidden,放过;纯色通栏条判红。
    if (isTsx) {
      const thinBar = scanThinFullBarLine(line, lineNumber)
      if (thinBar) {
        hard.push(thinBar)
        return
      }
      const pseudoThin = scanPseudoThinLine(line, lineNumber)
      if (pseudoThin) {
        hard.push(pseudoThin)
        return
      }
    }
    const dm = VIOLATION_RE.exec(line)
    if (dm) {
      hard.push({
        line: lineNumber,
        col: dm.index + 1,
        label: line.match(/divide-y\b/) ? 'divide-y' : 'divide-x',
        snippet: line.trim().slice(0, 140),
      })
      return
    }
    if (isTsx) {
      const code = stripStringsAndComments(line)
      const hm = HR_RE.exec(code)
      if (hm) {
        hard.push({
          line: lineNumber,
          col: hm.index + 1,
          label: '<hr>',
          snippet: line.trim().slice(0, 140),
        })
        return
      }
    }
    // 字符串里的生成式 <hr>:PlatformPreview/RichTextEditor 把 Markdown `---` 拼成
    // '<hr/>' 再 innerHTML,旧门 stripStringsAndComments 后整段被当字符串抹掉 ⇒ 看不见。
    // 只在端内 UI 目录判,注释行跳过,避免把规则说明文字误判。
    if (
      !isCss &&
      /^(apps\/web|apps\/mobile-rn|packages\/app|apps\/miniapp-taro|apps\/extension)\//.test(
        relPath,
      ) &&
      !/\.test\.|__tests__|\/tests\//.test(relPath) &&
      !/^\s*(?:\/\/|\*|\/\*)/.test(line)
    ) {
      const stringHr = /(["'`])[^"'`]*<hr\b/i.exec(line)
      if (stringHr) {
        hard.push({
          line: lineNumber,
          col: stringHr.index + 1,
          label: 'string <hr>',
          snippet: line.trim().slice(0, 140),
        })
        return
      }
    }
    const sd =
      classifyDividerLine(line) ||
      classifyHairlineLine(line, { relPath, text: classText, lineStart: start })
    if (sd) {
      single.push({
        line: lineNumber,
        col: sd.col,
        level: sd.level,
        label: sd.label,
        snippet: line.trim().slice(0, 140),
      })
    }
  })
  // 族 8:gap-px 缝里露线(class 面;块注释已遮,行注释在函数内跳过)
  if (!isCss) {
    for (const g of scanGapBackgroundLines(classText)) {
      if (!single.some((s) => s.line === g.line)) single.push(g)
    }
    for (const b of scanDecorativeBands(classText, relPath)) {
      if (!single.some((s) => s.line === b.line)) single.push(b)
    }
  }
  // ── 族 5/6:同一张"分隔线"尺子,读另外两种书写语言 ──
  // .css 用块注释遮罩(`//` 在 CSS 里不是注释,`url(https://…)` 会被行注释遮掉 ⇒ 按方言分开)
  const surface = isCss ? maskBlockComments(text) : maskComments(text)
  const skip = interpolationBraceIndices(surface)
  let undetermined = 0
  const undeterminedRows = []
  for (const found of isCss
    ? [scanCssDeclarations(surface, { skip }), scanRnStyleObjects(surface, skip)]
    : [
        scanRnStyleObjects(surface, skip),
        scanCssDeclarations(surface, { asWarnOnly: true, skip }),
      ]) {
    single.push(...found.hits)
    undetermined += found.undetermined
    undeterminedRows.push(...found.undeterminedRows)
  }
  // 族 5b:代码内纯 CSS 串(无规则块)。只扫端内 UI 目录,避免把 API/CLI 的邮件、
  // 导出 HTML、Swagger 主题当客户端页面。
  if (
    !isCss &&
    /^(apps\/web|apps\/mobile-rn|packages\/app|apps\/miniapp-taro|apps\/extension)\//.test(relPath)
  ) {
    for (const h of scanInlineCssStrings(surface)) {
      if (!hard.some((x) => x.line === h.line) && !single.some((x) => x.line === h.line))
        single.push(h)
    }
  }
  // 族 5c:CSS 盒子线(登录页"或"分隔线实测)。只扫端内 UI,邮件/落地页的 table 排版不在这里判。
  if (
    /^(apps\/web|apps\/mobile-rn|packages\/app|apps\/miniapp-taro|apps\/extension)\//.test(relPath)
  ) {
    for (const h of scanCssBoxLines(surface).hits) {
      if (!hard.some((x) => x.line === h.line) && !single.some((x) => x.line === h.line))
        single.push(h)
    }
  }
  // Tiptap StarterKit 默认带 HorizontalRule:编辑器粘贴 --- / <hr> 会生成横线。
  // 只在真正挂了 useEditor/EditorContent 的文件判,且必须显式 horizontalRule:false。
  if (
    /\bStarterKit\b/.test(text) &&
    /useEditor|<EditorContent/.test(text) &&
    !/horizontalRule\s*:\s*false/.test(text)
  ) {
    hard.push({
      line: 1,
      col: 1,
      label: 'StarterKit horizontalRule enabled',
      snippet: 'StarterKit 未配置 horizontalRule:false',
    })
  }
  // 工具栏/编辑器 API 直接插水平线:不是 <hr> 字面量,也不会经过 Markdown 的 ---,
  // 但点击后同样在端内画线。注释已由 surface 遮罩,只判端内 UI 目录与业务源码。
  if (
    !isCss &&
    /^(apps\/web|apps\/mobile-rn|packages\/app|apps\/miniapp-taro|apps\/extension)\//.test(
      relPath,
    ) &&
    !/\.test\.|__tests__|\/tests\//.test(relPath)
  ) {
    const action = /\b(?:insert|set)horizontalrule\b/i.exec(surface)
    if (action) {
      hard.push({
        line: surface.slice(0, action.index).split('\n').length,
        col: 1,
        label: 'horizontalRule action',
        snippet: action[0],
      })
    }
  }
  // React 内联 style 的单边描边:`borderBottom: '1px solid …'` 不写 class,也不经过
  // CSS 规则扫描;design/InspectorPanel 的 tab 底线曾从这里漏过。只扫 web/UI 源文件,
  // RN 的单边样式由 scanRnStyleObjects 处理;纯分隔线一律判红,完整容器 border 不命中。
  if (
    !isCss &&
    /^(apps\/web|packages\/ui-react)\//.test(relPath) &&
    !/\.test\.|__tests__|\/tests\//.test(relPath)
  ) {
    const inlineBorder = /\bborder(Bottom|Top|Left|Right)\s*:\s*(['"`])([^'"`\n]+)\2/g
    for (const m of surface.matchAll(inlineBorder)) {
      const value = m[3]
      if (!/\b(?:0?\.5|[1-4](?:\.\d+)?)(?:px|rpx)\b/.test(value)) continue
      if (/^(?:none|0(?:px|rpx)?\b)/i.test(value.trim())) continue
      const at = lineColAt(surface, m.index)
      hard.push({
        line: at.line,
        col: at.col,
        label: 'inline single border',
        snippet: m[0].trim().slice(0, 140),
      })
    }
  }
  return { hard, single, undetermined, undeterminedRows }
}

const RANGE_EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904'

function rangeGit(root, args, env, { allowFail = false } = {}) {
  const res = spawnSync('git', args, {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: root,
    env,
    encoding: 'utf8',
    maxBuffer: 128 * 1024 * 1024,
    windowsHide: true,
  })
  if (res.error) throw res.error
  if (res.status !== 0) {
    if (allowFail) return null
    throw new Error(
      `git ${args.slice(0, 4).join(' ')} 失败(status=${res.status}):${String(res.stderr ?? '')
        .trim()
        .slice(0, 400)}`,
    )
  }
  return res.stdout
}

function parseAddedLineSet(diffText) {
  const lines = new Set()
  let nextLine = 0
  let inHunk = false
  for (const raw of String(diffText ?? '').split('\n')) {
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(raw)
    if (hunk) {
      nextLine = Number(hunk[1])
      inHunk = true
      continue
    }
    if (!inHunk) continue
    if (raw.startsWith('+')) {
      lines.add(nextLine)
      nextLine += 1
    } else if (raw.startsWith(' ')) {
      nextLine += 1
    }
  }
  return lines
}

function isRangeCandidate(rel) {
  const f = String(rel ?? '').replace(/\\/g, '/')
  if (!/\.(ts|tsx|js|jsx|css|html|htm)$/i.test(f)) return false
  if (EXCLUDED_SOURCE_PREFIXES.some((prefix) => f.startsWith(prefix))) return false
  return !f.split('/').some((seg) => isExcludedDirName(seg))
}

/**
 * 区间审计(供推送中继 pre-receive 直接 import):
 * 审 base..target 之间改动源码文件的**新增/改动行**,防止 --no-verify / commit-tree
 * 绕过本地 pre-commit 把分割线重新带回来。单边分隔线维持差值棘轮:某文件
 * 拦截数超过 base 自身命中数才判红,存量不挡正常提交。
 * 返回 { ok, violations, scanned, error };git 取不到时 error 非空 ⇒ 调用方按未判定拦截。
 */
export function checkNoDividerRange({
  root = ROOT,
  base,
  target,
  only = null,
  env = process.env,
} = {}) {
  const violations = []
  if (!base || !target) {
    return { ok: false, violations, scanned: 0, error: '缺少 base/target 修订' }
  }
  try {
    const onlyList = Array.isArray(only)
      ? only.map((p) => String(p).replace(/\\/g, '/')).filter(Boolean)
      : typeof only === 'string' && only.trim()
        ? only
            .split(/[;\n]/)
            .map((p) => p.trim().replace(/\\/g, '/'))
            .filter(Boolean)
        : null
    const onlySet = onlyList ? new Set(onlyList) : null
    let candidates
    if (onlyList) {
      candidates = [...new Set(onlyList)]
    } else {
      const raw = rangeGit(
        root,
        ['diff', '--name-only', '--diff-filter=ACMR', '--no-renames', base, target, '--'],
        env,
      )
      candidates = raw
        .split(/\r?\n/)
        .map((s) => s.trim().replace(/\\/g, '/'))
        .filter(Boolean)
    }
    const scoped = [...new Set(candidates.filter(isRangeCandidate))].filter(
      (f) => !onlySet || onlySet.has(f),
    )
    if (scoped.length === 0) return { ok: true, violations, scanned: 0, error: null }

    for (const file of scoped) {
      const targetText = rangeGit(root, ['show', `${target}:${file}`], env, { allowFail: true })
      if (typeof targetText !== 'string') continue
      let added
      if (base === RANGE_EMPTY_TREE) {
        added = new Set(Array.from({ length: targetText.split('\n').length }, (_, i) => i + 1))
      } else {
        const diff = rangeGit(
          root,
          ['diff', '--unified=0', '--no-color', '--no-ext-diff', base, target, '--', file],
          env,
        )
        added = parseAddedLineSet(diff)
      }
      if (added.size === 0) continue

      const baseText =
        base === RANGE_EMPTY_TREE
          ? ''
          : rangeGit(root, ['show', `${base}:${file}`], env, { allowFail: true }) ?? ''
      const baseScan = baseText ? scanSource(file, baseText) : null
      const baseBlockers = baseScan
        ? baseScan.single.filter((x) => x.level === 'blocking').length
        : 0
      // 生成式 CSS 单行模板(超长压缩行)只要改一个字符整行都会被算进 added：
      // 同一条改动行在基线里已有的 warn 命中不算本次新增，只拦超出基线的份额。
      let carriedWarnBudget = baseScan
        ? baseScan.single.filter((x) => x.level === 'warn' && added.has(x.line)).length
        : 0
      const scan = scanSource(file, targetText)

      for (const f of scan.hard) {
        if (!added.has(f.line)) continue
        violations.push({
          file,
          line: f.line,
          label: f.label,
          snippet: f.snippet,
          detail: '改动行新增禁止的分割线',
        })
      }

      const blockers = scan.single.filter((x) => x.level === 'blocking')
      if (blockers.length > baseBlockers) {
        const fresh = blockers.filter((b) => added.has(b.line))
        const picked = fresh.length > 0 ? fresh : blockers.slice(-(blockers.length - baseBlockers))
        for (const f of picked) {
          violations.push({
            file,
            line: f.line,
            label: f.label,
            snippet: f.snippet,
            detail: `单边分隔线超出 base 基线(${baseBlockers})`,
          })
        }
      }

      for (const f of scan.single) {
        if (f.level !== 'warn' || !added.has(f.line)) continue
        if (carriedWarnBudget > 0) {
          carriedWarnBudget -= 1
          continue
        }
        violations.push({
          file,
          line: f.line,
          label: f.label,
          snippet: f.snippet,
          detail: '改动行新增低透明度单边描边',
        })
      }

      for (const u of scan.undeterminedRows) {
        if (!added.has(u.line)) continue
        violations.push({
          file,
          line: u.line,
          label: u.label,
          snippet: u.why || '',
          detail: '改动行存在未判定形态(取不到宽度/声明不在规则块)',
        })
      }
    }
    return { ok: violations.length === 0, violations, scanned: scoped.length, error: null }
  } catch (error) {
    return {
      ok: false,
      violations,
      scanned: 0,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

/** 族 4 的计数口径 —— 棘轮锚点与本轮读数必须用同一把尺子(§22c) */
function countOpaqueSingles(scan) {
  return scan.single.filter((f) => f.level === 'blocking').length
}

/**
 * 去除行内字符串字面量与注释,用于 <hr 判定。
 * 真实 JSX <hr 元素永远不会出现在字符串/注释内,故剥离后残留的 <hr 才属真实违规;
 * 字符串字面量(如 markdown→HTML 的 '<hr/>')与注释中的 <hr 会被一并去除,避免误报。
 */
function stripStringsAndComments(line) {
  let out = ''
  const n = line.length
  let i = 0
  while (i < n) {
    const c = line[i]
    const c2 = line[i + 1]
    if (c === '/' && c2 === '//') break // 行注释:余下全部跳过
    if (c === '/' && c2 === '*') {
      i += 2
      while (i < n && !(line[i] === '*' && line[i + 1] === '/')) i++
      i += 2
      continue
    }
    if (c === '"' || c === "'" || c === '`') {
      const quote = c
      i++
      while (i < n) {
        if (line[i] === '\\') {
          i += 2
          continue
        }
        if (line[i] === quote) {
          i++
          break
        }
        i++
      }
      continue
    }
    out += c
    i++
  }
  return out
}

/**
 * 豁免判定 — 返回 true 表示该行不算违规。仅豁免注释行(// 单行、/* 块注释、* 列表项、
 * JSX {/* 块注释),以及行内 // 注释之后出现的 divide-(说明性注释)。
 * divide-y / divide-x 无合法 UI 用途,故不做内容豁免。
 */
function isExemptLine(line) {
  const trimmed = line.trim()
  // 只跳注释。旧实现把 `{` 也当注释行首 ⇒ 一行 JSX 条件
  // `{footer ? <div className="border-t …">…</div> : null}` 整行静默漏判
  // (model-selector:1709 实测)。CSS 裸 `{` 不含 class token,不需要在这里跳。
  if (/^\s*(\/\/|\/\*|\*)/.test(trimmed)) return true
  const m = line.match(/divide-[yx]\b/)
  if (m && line.slice(0, m.index).includes('//')) return true
  return false
}

// ───────────────────────────── 取材与棘轮(共用层 ./lib/face-scan.mjs) ─────────────────────────────
// 候选清单 / 同面取材 / 新增行号 / 差值锚点这四件事每道内容门都要做,而且每一件都有已记录的错法
// (带 pathspec 问 name-status ⇒ rename 支永远走不到;--diff-filter 少带 R ⇒ 改名档整个失明;
// 清单取索引、内容读磁盘 ⇒ 盘上改好没提交也能报绿)。判据不得在锚点侧另写一份,故锚点与读数
// 一律传同一个 countOf。

/** 系统级 <hr> 兜底:globals.css 必须把 hr 设为 display:none,否则 Markdown 解析器会漏画线 */
function hasGlobalHrKillSwitch(css) {
  return /(^|\n)\s*hr\s*\{[^}]*display\s*:\s*none\s*!important/s.test(css)
}

async function run({ staged, worktree, ci = false }) {
  const top = assertRepoRoot(ROOT, '分割线守门')
  const globalCssPath = join(top, 'apps/web/app/globals.css')
  if (existsSync(globalCssPath) && !hasGlobalHrKillSwitch(readFileSync(globalCssPath, 'utf8'))) {
    console.log(
      `${C.red}❌ apps/web/app/globals.css 缺少 hr{display:none!important} 兜底:Markdown 的 --- 会重新画出 <hr>${C.reset}`,
    )
    return 2
  }
  const picked = selectFace({ staged, worktree, def: 'head' })
  if (picked.error) {
    console.log(`${C.red}❌ ${picked.error}${C.reset}`)
    return 2
  }
  const face = picked.face

  console.log(
    `${C.cyan}${C.bold}[分割线守门] 扫描 divide-y / divide-x / <hr> / 单边描边...${C.reset}`,
  )
  console.log(
    `${C.dim}规则: AGENTS.md 第 4 节 — 禁止 divide-y/divide-x/<hr>/单边 border-t|b|l|r 当分割线,改用 space-y-* 间距或 bg-muted 对比${C.reset}`,
  )
  console.log(
    `${C.dim}取材面: ${face === 'staged' ? '索引 blob' : face === 'worktree' ? '工作树(人工逃生舱,不作提交门禁)' : 'HEAD blob'};单边不透明描边按「该文件 HEAD 自身命中数」做差值棘轮${C.reset}`,
  )
  console.log('')

  const addedLines = staged ? addedLineNumbers(top) : null
  const listed = [
    ...sourceCandidates(top, face, {
      prefilterRe: PREFILTER_RE,
      pathspecs: SCAN_GLOBS,
      skipSegmentTest: isExcludedDirName,
    }),
    ...sourceCandidates(top, face, {
      prefilterRe: PREFILTER_RE,
      pathspecs: STATIC_HTML_GLOBS,
      skipSegmentTest: isExcludedDirName,
      excludePublic: false,
    }),
  ].filter((rel) => !EXCLUDED_SOURCE_PREFIXES.some((prefix) => rel.startsWith(prefix)))
  const candidates0 = staged ? listed.filter((rel) => addedLines.has(rel)) : [...new Set(listed)]
  if (candidates0.length === 0) {
    console.log(
      `${C.green}✅ ${staged ? '暂存区无含分割线类 token 的源码变更,跳过' : '被审面无含分割线类 token 的源码文件,跳过'}${C.reset}`,
    )
    if (ci)
      console.log(`${C.green}${C.bold}✅ CI 分割线门通过:0 存量 / 0 告警 / 0 未判定${C.reset}`)
    return 0
  }
  const { texts: contents } = readSources(top, face, candidates0)
  const candidates = candidates0.filter((rel) => contents.has(rel))
  const addedLinesMap = staged ? addedLines : null
  // 锚点与读数同一个 countOf —— 两把尺子算出来的差值不叫棘轮,叫吵架
  const anchor = staged
    ? headAnchors(top, candidates, (rel, src) => countOpaqueSingles(scanSource(rel, src)))
    : new Map()

  let hardNew = 0
  let hardStock = 0
  let dividerNew = 0
  let dividerStock = 0
  let warnNew = 0
  let warnStock = 0
  let undetermined = 0
  let undeterminedNew = 0
  const undeterminedItems = []
  const reports = []

  for (const rel of candidates) {
    const scan = scanSource(rel, contents.get(rel))
    undetermined += scan.undetermined
    const relPosix = relative(top, rel).split('\\').join('/')
    const allowed = staged ? addedLinesMap?.get(rel) : null
    for (const u of scan.undeterminedRows) {
      if (staged && allowed && allowed.has(u.line)) undeterminedNew++
      undeterminedItems.push({
        file: relPosix,
        item: { ...u, level: 'undetermined', tag: '未判定' },
      })
    }
    const items = []

    for (const f of scan.hard) {
      if (staged && allowed && allowed.has(f.line)) {
        hardNew++
        items.push({ ...f, level: 'blocking', tag: '被审面新增' })
      } else {
        hardStock++
        items.push({ ...f, level: 'stock', tag: staged ? '未改动行(HEAD 存量)' : '存量' })
      }
    }

    // 族 4:判据是**计数**(超出基线才算红),点名是**取证**(整族逐行给出落点)。
    // 不这样分开写,清理动作就会因为行号挪位而被读成"新增"。
    const blockers = scan.single.filter((x) => x.level === 'blocking')
    const base = staged ? (anchor.get(rel) ?? 0) : blockers.length
    const over = Math.max(0, blockers.length - base)
    dividerNew += over
    dividerStock += blockers.length - over
    for (const f of blockers) {
      items.push({
        ...f,
        level: over > 0 ? 'blocking' : 'stock',
        tag: over > 0 ? `超出 HEAD 基线 ${base}` : '存量',
      })
    }
    for (const f of scan.single.filter((x) => x.level === 'warn')) {
      if (staged && allowed && allowed.has(f.line)) {
        warnNew++
        items.push({ ...f, level: 'blocking', tag: '被审面新增' })
      } else {
        warnStock++
        items.push({ ...f, level: 'warn', tag: '存量' })
      }
    }

    if (items.length > 0) {
      reports.push({ file: relative(top, rel).split('\\').join('/'), items })
    }
  }

  const blockingTotal = hardNew + dividerNew + warnNew
  console.log(`${C.bold}扫描结果:${C.reset}`)
  console.log(`  扫描文件: ${candidates.length} 个`)
  console.log(
    `  拦截数:   ${blockingTotal} 处 (BLOCKING:divide/<hr> 新增 ${hardNew},单边描边(类名/CSS/RN 样式对象)超基线 ${dividerNew},低透明度单边新增 ${warnNew})`,
  )
  console.log(
    `  存量:     ${hardStock + dividerStock} 处 (divide/<hr> ${hardStock},单边描边 ${dividerStock}) — 只报数(§12e)`,
  )
  console.log(
    `  告警:     ${warnStock} 处 (WARN:存量低透明度单边描边 + 代码里的生成式 CSS 单边;新增同一行会并入上方拦截数)`,
  )
  console.log(
    `  ${undetermined > 0 ? `${C.yellow}` : C.dim}未判定: ${undetermined} 处 (宽度取自变量 / 声明不在规则块内 ⇒ 不判也不冒充没命中)${C.reset}`,
  )
  console.log('')

  if (reports.length === 0 && undeterminedItems.length === 0) {
    console.log(`${C.green}${C.bold}✅ 分割线守门通过${C.reset}`)
    if (ci)
      console.log(`${C.green}${C.bold}✅ CI 分割线门通过:0 存量 / 0 告警 / 0 未判定${C.reset}`)
    return 0
  }

  if (reports.length > 0) {
    if (blockingTotal > 0) {
      console.log(
        `${C.red}${C.bold}❌ 发现 ${blockingTotal} 处违规 + ${warnStock} 处告警:${C.reset}`,
      )
    } else {
      console.log(
        `${C.yellow}${C.bold}⚠️  本次提交无新增违规;下列 ${hardStock + dividerStock} 处存量与 ${warnStock} 处告警待逐页清偿${C.reset}`,
      )
    }
    console.log('')
    for (const { file, items } of reports) {
      const head = items.some((i) => i.level === 'blocking') ? C.red : C.yellow
      console.log(`${head}${file}${C.reset}`)
      for (const f of items) {
        const tag = f.level === 'blocking' ? C.red : f.level === 'warn' ? C.yellow : C.dim
        const lvl = f.level === 'blocking' ? '[BLOCKING]' : f.level === 'warn' ? '[WARN]' : '[存量]'
        console.log(
          `  ${C.dim}行 ${f.line}:${f.col}${C.reset} ${tag}${lvl} [${f.label}] ${f.tag}${C.reset} ${f.snippet}`,
        )
      }
      console.log('')
    }
  }
  // 未判定逐条点名(§0.3:取不到输入就说"没判",不得写成"没命中")
  if (undeterminedItems.length > 0) {
    console.log(
      `${C.yellow}${C.bold}未判定 ${undeterminedItems.length} 处(不拦存量提交,但必须让人看见):${C.reset}`,
    )
    for (const { file, item } of undeterminedItems) {
      console.log(
        `  ${C.dim}${file}:${item.line}:${item.col}${C.reset} ${C.yellow}[未判定] [${item.label}]${C.reset} ${item.why}`,
      )
    }
    console.log('')
  }
  console.log(`${C.dim}修复方法:${C.reset}`)
  console.log(`  1. 列表容器用 space-y-* 间距分隔(推荐,§4 允许的"间距分隔")`)
  console.log(`  2. 或用 bg-muted / bg-card 背景色对比区分区块(§4 允许的"背景色对比")`)
  console.log(`  3. 容器完整描边用 border border-border(单边 border-t/b/l/r 当分割线仍禁止)`)
  console.log(`  4. <hr> 标签一律禁止,改用上述替代方案`)
  console.log(`  5. 单边描边若确属结构性(整圈边框系统的一格 / 引用块左条 / IDE diff 面板),`)
  console.log(`     把宽度写进 ≥2 或换彩色档即落在判据之外;纯分隔线一律改间距或背景对比`)
  console.log(`  6. 详细规则见 AGENTS.md 第 4 节"前端 UI 约束"`)
  console.log('')

  if (staged && blockingTotal > 0) {
    console.log(`${C.red}${C.bold}❌ 分割线守门失败 — 提交已阻止${C.reset}`)
    console.log(`${C.dim}跳过方法:HUSKY_SKIP_NO_DIVIDER=1 git commit ...${C.reset}`)
    return 1
  }
  if (staged && undeterminedNew > 0) {
    console.log(`${C.red}${C.bold}❌ 分割线守门失败 — 新增行存在未判定项${C.reset}`)
    console.log(
      `${C.dim}新增未判定 ${undeterminedNew} 处:先补判据或改成可判形态,不允许未判即提交${C.reset}`,
    )
    return 2
  }
  if (ci) {
    // guardian/CI 读取的是 HEAD 全量面:这里没有“stock 只报数”的豁免,
    // 任何现存纯分隔线、低透明度单边告警、未判定都不得发绿。
    const visibleStock = hardStock + dividerStock
    if (visibleStock > 0 || warnStock > 0 || undetermined > 0) {
      console.log(`${C.red}${C.bold}❌ CI 分割线门失败:存量/告警/未判定未清零${C.reset}`)
      console.log(
        `${C.dim}存量 ${visibleStock} 处 / 告警 ${warnStock} 处 / 未判定 ${undetermined} 处 — 必须清零后才允许合并${C.reset}`,
      )
      return undetermined > 0 ? 2 : 1
    }
    console.log(`${C.green}${C.bold}✅ CI 分割线门通过:0 存量 / 0 告警 / 0 未判定${C.reset}`)
    return 0
  }
  if (!staged) {
    console.log(
      `${C.yellow}${C.bold}⚠️  ${face === 'worktree' ? '工作树档只供人工量进度(exit 0,不作提交门禁)' : '全量模式仅报数(exit 0)'}${C.reset}`,
    )
  }
  return 0
}

// ───────────────────────────── 自检 ─────────────────────────────

/**
 * 判据自检。成对给夹具(每条"放过"都必须有同形状的"判红"对照),并覆盖主判定
 * scanSource —— 只测 helper 而主路径坏了,门一跑就红在自检之外(本仓记过那一型)。
 */
function selfTest() {
  const cases = []
  const t = makeThunkCasePusher(cases)
  const hit = (line) => classifyDividerLine(line)

  t('S01 不透明单边描边 ⇒ blocking', () => {
    const r = hit('  return <div className="border-b border-border px-3" />')
    ok(r && r.level === 'blocking' && r.label === 'single-side divider', JSON.stringify(r))
  })
  t('S02 无颜色 token 的裸 border-t ⇒ blocking', () => {
    const r = hit('  <tr key={d.date} className="border-t" />')
    ok(r && r.level === 'blocking', JSON.stringify(r))
  })
  t('S03 低透明 ⇒ 仍 WARN(不悄悄升档)', () => {
    const r = hit('  <div className="border-t border-border/50" />')
    ok(r && r.level === 'warn', JSON.stringify(r))
  })
  t('S04 整圈描边 + 单边 override ⇒ 放过(结构性:容器边框系统的一格)', () => {
    ok(hit('  <div className="border border-border border-r" />') === null)
    ok(hit('  <div className="border border-border border-t-0" />') === null)
  })
  t('S05 双轴 border-x ⇒ 放过', () => {
    ok(hit('  <div className="border-x border-border" />') === null)
  })
  t('S06 宽度≥2 强调条 ⇒ 放过', () => {
    ok(hit('  <div className="border-l-4 border-info" />') === null)
  })
  t('S07 下划线式选中态 ⇒ 放过', () => {
    ok(hit("  'rounded-none border-0 border-b-2 border-accent text-accent'") === null)
  })
  t('S08 单边彩色 compound 名 ⇒ 放过', () => {
    ok(hit("  ? 'text-primary border-l-brand-accent-deep bg-muted'") === null)
  })
  t('S09 擦除动作 last:border-b-0 ⇒ 放过', () => {
    ok(hit('  <div className="grid gap-4 px-4 py-3 last:border-b-0" />') === null)
  })
  t('S10 transparent ⇒ 放过', () => {
    ok(hit("  'flex border-l-2 border-transparent'") === null)
  })
  t('S11 中性色阶 gray-200(RN 分隔线)⇒ blocking', () => {
    const r = hit('  <View className="border-b border-gray-200 px-4" />')
    ok(r && r.level === 'blocking', JSON.stringify(r))
  })
  t('S12 驼峰 CSS-in-JS 键不误伤', () => {
    ok(hit("  const s = { borderTopWidth: 1, borderBottomColor: '#eee' }") === null)
  })
  t('S13 主判定:注释行整族豁免', () => {
    const r = scanSource(
      'apps/web/a.tsx',
      '// 这里曾有 border-b border-border 与 divide-y\nexport const z = 1\n',
    )
    ok(r.hard.length === 0 && r.single.length === 0)
  })
  t('S14 主判定:块注释里的 <hr> 不算违规', () => {
    const r = scanSource(
      'apps/web/a.tsx',
      '/* 旧模板产出的 <hr/> 已移除 */\nexport const P = () => <div />\n',
    )
    ok(r.hard.length === 0)
  })
  t('S15 主判定:.tsx 真实 <hr> ⇒ hard', () => {
    const r = scanSource('apps/web/a.tsx', 'export const P = () => <div><hr /></div>\n')
    ok(r.hard.length === 1 && r.hard[0].label === '<hr>', JSON.stringify(r))
  })
  t('S16 主判定:.ts 字符串里的 <hr> 不算', () => {
    const r = scanSource('apps/api/x.ts', "export const s = '<hr/>'\n")
    ok(r.hard.length === 0)
  })
  t('S17 主判定:divide-y 无条件违规', () => {
    const r = scanSource(
      'apps/web/a.tsx',
      'export const P = () => <ul className="divide-y"><li>a</li></ul>\n',
    )
    ok(r.hard.length === 1 && r.hard[0].label === 'divide-y')
  })
  t('S18 主判定:同一行 divide 优先,不重复报单边', () => {
    const r = scanSource(
      'apps/web/a.tsx',
      'export const P = () => <ul className="divide-y border-b border-border" />\n',
    )
    ok(r.hard.length === 1 && r.single.length === 0, JSON.stringify(r))
  })
  t('S19 主判定:生成器拼进 HTML 的分隔线是真违规', () => {
    const r = scanSource(
      'apps/api/code-generator.ts',
      'const html = `<div className="flex justify-between border-b py-2">x</div>`\n',
    )
    ok(r.single.length === 1 && r.single[0].level === 'blocking', JSON.stringify(r))
  })
  t('S20 同文件多行分别计数(棘轮按计数比大小)', () => {
    const r = scanSource(
      'apps/web/a.tsx',
      'export const P = () => (\n  <div>\n    <div className="border-t border-border" />\n    <div className="border-b border-border" />\n  </div>\n)\n',
    )
    ok(countOpaqueSingles(r) === 2, String(countOpaqueSingles(r)))
  })
  t('S21 反向断言:摘掉透明度即从 WARN 落 blocking', () => {
    ok(hit('  <div className="border-t border-muted/30" />')?.level === 'warn')
    ok(hit('  <div className="border-t border-muted" />')?.level === 'blocking')
  })
  t('S22 形状锁:预筛是判据的超集(border-[tblr] 一族必在清单面)', () => {
    ok(PREFILTER_RE.includes('border-[tblr]'))
    ok([...SIDE_TOKENS].every((s) => 'tblr'.includes(s)))
  })
  t('S23 形状锁:族 4 未点名整圈边框 ⇒ 结构性出口不许被删', () => {
    ok(classifyBorderToken('border')?.kind === 'full')
    ok(classifyBorderToken('border-2')?.kind === 'full')
    ok(classifyBorderToken('hover:border')?.kind === 'full')
    ok(classifyBorderToken('border-y')?.kind === 'axis')
    ok(classifyBorderToken('border-b')?.kind === 'side')
    ok(classifyBorderToken('border-b-0')?.width === 0)
    ok(classifyBorderToken('border-b-brand-accent-deep')?.color === 'brand-accent-deep')
    ok(classifyBorderToken('rounded-lg') === null)
  })
  t('S24 网格收口:同格横边 + 竖边各一 ⇒ 放过(课程表/考勤矩阵那种每格自画格线)', () => {
    ok(hit('  <div className="min-h-[60px] border-b border-r p-1" />') === null)
    ok(hit('  <div className="border-t border-l p-2" />') === null)
  })
  t('S25 反向对照:同向两条边是两条分隔线,照判', () => {
    const h = hit('  <div className="border-t border-b px-3 py-2" />')
    ok(h && h.level === 'blocking', JSON.stringify(h))
    const v = hit('  <div className="border-l border-r px-3 py-2" />')
    ok(v && v.level === 'blocking', JSON.stringify(v))
  })
  t('S26 反向对照:单边仍判红 —— 网格档只放过垂直相交的那一组', () => {
    ok(hit('  <div className="border-b border-r p-1" />') === null)
    ok(hit('  <div className="border-b p-1" />')?.level === 'blocking')
  })
  t('S27 缩进轨:竖边 + 同轴 ml/pl 成对 ⇒ 放过(引用块左条 / 树形导引线)', () => {
    ok(hit('  <div className="ml-4 border-l border-border pl-2 pt-1" />') === null)
    ok(hit('  <div className="mr-4 border-r border-border pr-2" />') === null)
    ok(hit('  <div className="mx-2 border-l border-border/40 px-2" />') === null)
  })
  t('S28 反向对照:缺任一半缩进对就照判(border-l 不能靠加点 padding 混过去)', () => {
    ok(
      hit('  <div className="flex w-72 shrink-0 flex-col border-l bg-card" />')?.level ===
        'blocking',
    )
    ok(hit('  <div className="ml-4 border-l border-border" />')?.level === 'blocking')
    ok(hit('  <div className="border-l border-border pl-2" />')?.level === 'blocking')
  })
  t('S29 横边不享受缩进轨出口(最常见的遮红形状:mt-3 border-t pt-2)', () => {
    const r = hit('  <div className="mt-3 border-t border-border pt-2" />')
    ok(r && r.level === 'blocking', JSON.stringify(r))
  })
  t('S30 变体擦除不顶判:border-b + last:border-0 仍是分隔线(24 枚表行线曾漏在这一格)', () => {
    const r = hit('  <tr key={id} className="border-b border-border last:border-0">')
    ok(r && r.level === 'blocking', JSON.stringify(r))
    const v = hit('  <div className="border-x-0 border-b border-border" />')
    ok(v && v.level === 'blocking', JSON.stringify(v))
  })
  t('S31 反向对照:真在画的整圈/双轴边仍放过(擦除与整圈不是一回事)', () => {
    ok(hit('  <div className="border border-border border-t-0" />') === null)
    ok(hit('  <div className="border-x border-border" />') === null)
    ok(hit('  <div className="border-2 border-border border-b" />') === null)
  })

  // ── 族 5(CSS 声明块)/ 族 6(RN 样式对象):2026-10-23 补的两面书写语言 ──
  const css = (body) => scanSource('a.css', body).single
  const rn = (body) => scanSource('a.tsx', body).single
  t('S40 族 5 正例:.css 单边中性描边 = 分隔线(小程序页面级 26 条即这一型)', () => {
    const hits = css('.card {\n  border-top: 1px solid var(--color-border);\n}')
    ok(hits.length === 1 && hits[0].level === 'blocking', JSON.stringify(hits))
    ok(hits[0].label === 'css single-side divider', hits[0].label)
    ok(hits[0].line === 2, `行号要对回声明那一行,实际 ${hits[0].line}`)
  })
  t('S41 族 5 擦除:not-last 的 border-bottom:none 不画线', () => {
    ok(css('.row:last-child {\n  border-bottom: none;\n}').length === 0)
    ok(css('.row {\n  border-bottom: 0;\n}').length === 0)
  })
  t('S42 族 5 整圈 override:盒框在画时那一条竖边不算分隔线', () => {
    ok(
      css(
        '.box {\n  border: 1px solid var(--color-border);\n  border-left: 3px solid var(--color-primary);\n}',
      ).length === 0,
    )
    ok(
      css('.box {\n  border-width: 1px;\n  border-top: 1px solid var(--color-border);\n}')
        .length === 0,
    )
  })
  t('S43 族 5 CSS 三角/箭头(两侧 transparent)是在画形状,不是线', () => {
    const caret =
      '.caret {\n  width: 0;\n  height: 0;\n  border-left: 5rpx solid transparent;\n  border-right: 5rpx solid transparent;\n  border-top: 9rpx solid var(--color-muted-foreground);\n}'
    ok(css(caret).length === 0, JSON.stringify(css(caret)))
  })
  t('S44 族 5 引用块左条:竖边 + 同轴 padding 与 margin ⇒ §4 明文允许', () => {
    const rail =
      '.quote {\n  margin-left: 8px;\n  padding-left: 12px;\n  border-left: 1px solid var(--color-border);\n}'
    ok(css(rail).length === 0, JSON.stringify(css(rail)))
    // 只加 padding 不加 margin ⇒ 轨不成立,照判(不许"补个 padding 就遮红")
    ok(
      css('.quote {\n  padding-left: 12px;\n  border-left: 1px solid var(--color-border);\n}')
        .length === 1,
    )
  })
  t('S45 族 5 网格收口:同格横竖各一边(表格每格 bottom+right)放过', () => {
    ok(
      css(
        '.cell {\n  border-bottom: 1px solid var(--color-border);\n  border-right: 1px solid var(--color-border);\n}',
      ).length === 0,
    )
  })
  t('S46 族 5 同向两条(top+bottom)= 两条线,照判', () => {
    const hits = css(
      '.band {\n  border-top: 1px solid var(--color-border);\n  border-bottom: 1px solid var(--color-border);\n}',
    )
    ok(hits.length === 2, JSON.stringify(hits))
  })
  t('S47 族 5 强调色与粗边出口:彩色 = 高亮下划线;>2px = 强调条', () => {
    ok(css('.tab {\n  border-bottom: 1px solid var(--color-primary);\n}').length === 0)
    ok(css('.hero {\n  border-top: 3px solid var(--color-border);\n}').length === 0)
    ok(css('.tab {\n  border-bottom: 1px solid #0969da;\n}').length === 0)
    ok(css('.tab {\n  border-bottom: 1px solid #e5e7eb;\n}').length === 1, '灰阶 hex 就是中性档')
  })
  t('S48 族 5 单位量不出 ⇒ 未判定计数,既不记绿也不冒红(§0.3)', () => {
    const r = scanSource('a.css', '.x {\n  border-top: 0.06rem solid var(--color-border);\n}')
    ok(r.single.length === 0 && r.undetermined === 1, JSON.stringify(r))
  })
  t('S49 族 5 注释里的 CSS 不算(遮罩只由注释层负责)', () => {
    ok(css('/* .x { border-top: 1px solid var(--color-border); } */').length === 0)
  })
  t('S50 族 5 在代码文件里降 WARN:生成式 CSS(邮件/落地页/第三方主题)逐条报数不拦', () => {
    const hits = rn('const s = `.cover{border-bottom:1px solid ${DOC_BORDER};margin-bottom:40px;}`')
    ok(hits.length === 1 && hits[0].level === 'warn', JSON.stringify(hits))
    ok(hits[0].label === 'generated-css single-side divider', hits[0].label)
  })
  t('S51 族 6 正例:RN 样式对象单边宽 = 分隔线(rowDivider 那种命名即自证)', () => {
    const hits = rn(
      'const s = StyleSheet.create({\n  rowDivider: { borderTopColor: tk.border.light, borderTopWidth: 1 },\n})',
    )
    ok(hits.length === 1 && hits[0].level === 'blocking', JSON.stringify(hits))
    ok(hits[0].label === 'rn-style single-side divider', hits[0].label)
  })
  t(
    'S52 族 6 擦除与整圈:borderBottomWidth:0 不画线;bund borderWidth 在画时那一条是 override',
    () => {
      ok(rn('const s = {\n  rowLast: { borderBottomWidth: 0 },\n}').length === 0)
      ok(
        rn(
          'const s = {\n  box: { borderWidth: 1, borderColor: tk.border.light, borderTopWidth: 1 },\n}',
        ).length === 0,
      )
    },
  )
  t('S53 族 6 网格 / 强调色 / 缩进轨三条出口同一把尺子', () => {
    ok(rn('const s = {\n  cell: { borderBottomWidth: 1, borderRightWidth: 1 },\n}').length === 0)
    ok(
      rn('const s = {\n  tab: { borderBottomWidth: 1, borderBottomColor: brand.cta },\n}')
        .length === 0,
    )
    ok(
      rn('const s = {\n  rail: { borderLeftWidth: 1, paddingLeft: 8, marginLeft: 4 },\n}')
        .length === 0,
    )
    ok(
      rn('const s = {\n  rail: { borderLeftWidth: 1, paddingLeft: 8 },\n}').length === 1,
      '缺 margin 就不算轨',
    )
  })
  t('S54 族 6 hairlineWidth 与变量宽度:前者是发丝线,后者未判定', () => {
    ok(rn('const s = {\n  line: { borderTopWidth: StyleSheet.hairlineWidth },\n}').length === 1)
    const r = scanSource('a.tsx', 'const s = {\n  bar: { borderTopWidth: TAB_BAR_TOP_BORDER },\n}')
    ok(r.single.length === 0 && r.undetermined === 1, JSON.stringify(r))
  })
  t('S55 族 6 反向锁:borderTopLeftRadius / borderBottomColor 单出不算宽度动作', () => {
    ok(
      rn('const s = {\n  card: { borderTopLeftRadius: 8, borderBottomColor: tk.border.light },\n}')
        .length === 0,
    )
  })
  t('S56 族 6 行注释里的属性不算(遮注释、留字符串)', () => {
    ok(rn('// 旧写法:borderTopWidth: 1\nconst s = { paddingTop: 4 }').length === 0)
  })
  t('S57 反向对照:.css 里的属性选择器是在"描述谁带了这个类",不是自己在画边', () => {
    const hits = css("[class*='border-l'][class*='bg-card'] * {\n  scrollbar-width: thin;\n}")
    ok(hits.length === 0, JSON.stringify(hits))
    // 同一条规则里真画了单边 ⇒ 照样点名(遮罩只遮选择器,不遮声明)
    ok(css("[class*='border-l'] * {\n  border-top: 1px solid var(--color-border);\n}").length === 1)
  })
  t('S58 形状锁:两面书写语言都在清单面里(CSS 面曾被一句"由跨端 token 门管"整片放过)', () => {
    ok(SCAN_GLOBS.includes('*.css'), JSON.stringify(SCAN_GLOBS))
    ok(/border-\(top\|bottom\|left\|right\)/.test(PREFILTER_RE), PREFILTER_RE)
    ok(/border\(Top\|Bottom\|Left\|Right\)\(Width\|Color\)/.test(PREFILTER_RE), PREFILTER_RE)
    // 族 7 的三型输入(类名轴 token / RN 表达式 / RN 背景键)都必须在预筛超集里,
    // 否则清单面比内容面窄 = 静默少扫(与 CSS 面那一格同型)
    ok(/\[hw\]-px/.test(PREFILTER_RE), PREFILTER_RE)
    ok(/\[hw\]-\\\[1px\\\]/.test(PREFILTER_RE), PREFILTER_RE)
    ok(PREFILTER_RE.includes('hairlineWidth'), PREFILTER_RE)
    ok(PREFILTER_RE.includes('backgroundColor'), PREFILTER_RE)
  })

  t(
    'S59 任意值宽度不是色档:`border-b-[length:2rpx] border-border` 是真分隔线(6 枚曾按"彩色"放过)',
    () => {
      const v = hit('  <View className="px-[24rpx] border-b-[length:2rpx] border-border" />')
      ok(v && v.level === 'blocking', JSON.stringify(v))
      ok(
        hit('  <View className="border-b-[length:8rpx] border-border" />') === null,
        '粗档仍算强调条',
      )
      ok(hit('  <View className="border-b-[0] border-border" />') === null, '0 仍是擦除')
      ok(hit('  <View className="border-l-[3px] border-brand-500" />') === null, '彩色仍放过')
      // 反向锁:变体前缀仍要剥(`[&>div]:` 的冒号在括号外,`[length:]` 的在括号内)
      ok(hit('  <div className="[&>div]:border-b [&>div]:border-border" />')?.level === 'blocking')
      ok(hit('  <div className="hover:border-b hover:border-border" />')?.level === 'blocking')
    },
  )

  // ── 任意值色档(G-879 第三条盲区):`border-[var(--color-border)]` 旧判当彩色放过 ──
  t('S67 任意值中性色变量单边 ⇒ blocking(settings/bill 14 条就是这一型)', () => {
    const r = hit('  <View className="border-t border-[var(--color-border)] px-[24rpx]" />')
    ok(r && r.level === 'blocking', JSON.stringify(r))
    ok(
      hit('  <View className="border-b-[var(--color-border)] border-border" />')?.level ===
        'blocking',
      '"border-b-[<颜色>]" 是色档不是长度',
    )
    ok(
      hit('  <View className="border-t border-[var(--color-border-medium)]" />')?.level ===
        'blocking',
    )
  })
  t('S68 任意值反向:彩色变量 / 整圈 / 粗档 / 擦除仍放过', () => {
    ok(hit('  <div className="border-t border-[var(--color-primary)]" />') === null)
    ok(hit('  <div className="border-t-[var(--color-brand-accent-deep)]" />') === null)
    ok(hit('  <div className="border border-[var(--color-border)]" />') === null, '整圈不是分隔线')
    ok(hit('  <div className="border-t-[3px] border-border" />') === null, '粗档是强调条')
    ok(hit('  <div className="border-t-[0] border-border" />') === null, '0 是擦除')
  })
  t('S69 形状锁:任意值按内容分流,预筛含独立色档形态', () => {
    ok(isArbitraryColor('var(--color-border)') && !isArbitraryColor('length:2rpx'))
    ok(isNeutralBorderColor('var(--color-border)'), '变量名回落到中性档表')
    ok(!isNeutralBorderColor('var(--color-primary)'))
    ok(classifyBorderToken('border-[var(--color-border)]')?.kind === 'color')
    const w = classifyBorderToken('border-[length:2rpx]')
    ok(w?.kind === 'full' && w.width === 1, '独立长度档是整圈宽度,不是色名')
    ok(PREFILTER_RE.includes('border-\\['), PREFILTER_RE)
  })

  // ── 族 7(背景色发丝线):2026-10-23 L29015 ──
  const hit2 = classifyHairlineLine
  t('S60 族 7 正例:h-px/w-px/h-[1px] + 中性 bg ⇒ blocking;变体前缀要剥', () => {
    const h = hit2('  <div className="h-px bg-border" />')
    ok(h && h.level === 'blocking' && h.label === 'bg hairline divider', JSON.stringify(h))
    ok(hit2('  <div className="w-px bg-muted" />')?.level === 'blocking')
    ok(hit2('  <div className="h-[1px] bg-gray-200" />')?.level === 'blocking')
    ok(hit2('  <div className="md:h-px md:bg-border" />')?.level === 'blocking', '变体前缀仍要剥')
    ok(hit2('  <div className="h-px bg-card" />')?.level === 'blocking')
    ok(hit2('  <div className="h-px bg-background" />')?.level === 'blocking')
  })
  t('S61 族 7 排除①收窄为交互式手柄(2026-11-11):拖拽手柄放过,菜单分隔线判红', () => {
    // 交互式手柄:role=separator + 拖拽/调整特征(aria-orientation / onPointerDown / tabIndex)⇒ 放过
    ok(
      hit2(
        '  <div role="separator" aria-orientation="vertical" onPointerDown={start} className="w-px bg-border" />',
      ) === null,
      '拖拽手柄必须放过',
    )
    ok(
      hit2('  <Separator aria-orientation="horizontal" className="h-px bg-muted" />') === null,
      '*Separator 宿主 + 交互特征放过',
    )
    // 菜单类分隔组件不再享豁免:命中纯线形状 ⇒ 判红
    ok(
      hit2('  <DropdownMenuSeparator className="-mx-1 my-1 h-px bg-muted" />')?.level ===
        'blocking',
      '菜单分隔线判红(旧豁免的后门)',
    )
    ok(hit2('  <Separator className="h-px bg-muted" />')?.level === 'blocking', '无交互特征判红')
    ok(
      hit2('  <div role="separator" className="h-px bg-border" />')?.level === 'blocking',
      'role=separator 无交互特征判红',
    )
    // 反向锁:没有任何分隔件的同一形状必须照判(排除不许被拿来遮红)
    ok(hit2('  <div className="h-px bg-muted" />')?.level === 'blocking')
  })
  t(
    'S62 族 7 排除②导引轨:absolute+上界成对 + w-px 放过;裸 h-full/flex-1 照判(与尺子 railSuspect 同判)',
    () => {
      ok(hit2('  <div className="absolute top-0 bottom-0 left-3 w-px bg-border" />') === null)
      ok(
        hit2('  <div className="h-full w-px bg-muted" />')?.level === 'blocking',
        '裸 h-full 不享轨出口',
      )
      ok(
        hit2('  <div className="w-px flex-1 bg-border" />')?.level === 'blocking',
        '裸 flex-1 不享轨出口',
      )
      ok(
        hit2('  <div className="absolute h-px bg-border" />')?.level === 'blocking',
        '横轴不享轨出口',
      )
    },
  )
  t('S63 族 7 排除③分割器:只有交互/路径指纹放过;裸 w-full+h-px 照判', () => {
    ok(hit2('  <div className="w-full h-px cursor-row-resize bg-border" />') === null)
    ok(
      hit2('  <div className="w-full h-px bg-border" />')?.level === 'blocking',
      '没有 cursor/role/pane-split 的通宽发丝线就是分隔线',
    )
    ok(hit2('  <div className="flex-1 h-px bg-border" />')?.level === 'blocking')
  })
  t('S64 族 7 边界:彩色不判 / 透明度 WARN / 文字色档整名不吃 / transparent 不判', () => {
    ok(hit2('  <div className="h-px bg-primary" />') === null)
    ok(hit2('  <div className="h-px bg-transparent" />') === null)
    const w = hit2('  <div className="h-px bg-border/50" />')
    ok(w && w.level === 'warn', JSON.stringify(w))
    ok(hit2('  <div className="h-px bg-muted-foreground" />') === null, '文字色档不是背景档')
    ok(hit2('  <div className="h-px" />') === null, '没有 bg 不判(可能是占位/轨道)')
    ok(hit2('  <div className="h-4 bg-border" />') === null, '非发丝轴 token 不判')
  })
  t('S65 族 7 主路径:scanSource 与棘轮同尺(countOpaqueSingles 含发丝线 blocking)', () => {
    const r = scanSource(
      'apps/web/a.tsx',
      'export const P = () => (\n  <div>\n    <div className="h-px bg-border" />\n    <div className="h-px bg-primary" />\n    <div className="border-b border-border" />\n  </div>\n)\n',
    )
    ok(countOpaqueSingles(r) === 2, JSON.stringify(r.single))
    const w = scanSource(
      'apps/web/b.tsx',
      'export const P = () => <div className="h-px bg-border/50" />\n',
    )
    ok(
      countOpaqueSingles(w) === 0 && w.single.length === 1 && w.single[0].level === 'warn',
      JSON.stringify(w.single),
    )
  })
  t(
    'S66 族 7 RN 面:height:1+中性 backgroundColor ⇒ blocking;*2 表达式 ⇒ 未判定;彩色/无 bg/粗档不判',
    () => {
      const hits = rn(
        'const s = StyleSheet.create({\n  line: { height: 1, backgroundColor: tk.border.light },\n})',
      )
      ok(hits.length === 1 && hits[0].level === 'blocking', JSON.stringify(hits))
      ok(hits[0].label === 'rn-style bg hairline divider', hits[0].label)
      const v = rn('const s = {\n  rail: { width: 1, backgroundColor: tokens.surface.muted },\n}')
      ok(v.length === 1, JSON.stringify(v))
      const hw = rn(
        'const s = {\n  line: { height: StyleSheet.hairlineWidth, backgroundColor: tk.border.light },\n}',
      )
      ok(hw.length === 1, JSON.stringify(hw))
      const r = scanSource(
        'a.tsx',
        'const s = {\n  line: { height: StyleSheet.hairlineWidth * 2, backgroundColor: tk.border.light },\n}',
      )
      ok(r.single.length === 0 && r.undetermined === 1, JSON.stringify(r))
      ok(
        rn('const s = {\n  dot: { height: 1, backgroundColor: brand.cta },\n}').length === 0,
        '彩色底不判',
      )
      ok(rn('const s = {\n  box: { height: 1 },\n}').length === 0, '没写 backgroundColor 不判')
      ok(
        rn('const s = {\n  bar: { height: 4, backgroundColor: tk.border.light },\n}').length === 0,
        '粗档不判',
      )
      ok(
        rn('const s = {\n  hero: { height: "100%", backgroundColor: tk.background },\n}').length ===
          0,
        '量不到的普通高度不冒充未判定',
      )
    },
  )

  t(
    'S66b 族 7 RN 面拆分写法:样式键给发丝 height、JSX style 数组里给中性 backgroundColor ⇒ 照判',
    () => {
      const r = scanSource(
        'apps/web/f.tsx',
        [
          'const styles = {',
          '  panelDivider: { height: STROKE_WIDTH.hairline, marginTop: 8 },',
          '}',
          'export const A = () => (',
          '  <View style={[styles.panelDivider, { backgroundColor: tokens.line.container }]} />',
          ')',
        ].join('\n'),
      )
      ok(
        r.single.length === 1 && r.single[0].label === 'rn-style split bg hairline divider',
        JSON.stringify(r.single),
      )
      ok(r.single[0].level === 'blocking', r.single[0].level)
      ok(r.single[0].line === 5, `行号要落回 style 数组那一行,实际 ${r.single[0].line}`)
      const thick = scanSource(
        'apps/web/f.tsx',
        [
          'const styles = {',
          '  well: { height: 44 },',
          '}',
          'export const A = () => <View style={[styles.well, { backgroundColor: tokens.surface.muted }]} />',
        ].join('\n'),
      )
      ok(thick.single.length === 0, '高度不是发丝档不判')
      const colored = scanSource(
        'apps/web/f.tsx',
        [
          'const styles = {',
          '  bar: { height: 1 },',
          '}',
          'export const A = () => <View style={[styles.bar, { backgroundColor: brand.cta }]} />',
        ].join('\n'),
      )
      ok(colored.single.length === 0, '彩色底不判')
      const noBg = scanSource(
        'apps/web/f.tsx',
        [
          'const styles = {',
          '  bar: { height: 1 },',
          '}',
          'export const A = () => <View style={[styles.bar]} />',
        ].join('\n'),
      )
      ok(noBg.single.length === 0, '数组里没写 backgroundColor 不判')
    },
  )

  t('S67 族 7 跨行:轴 token 与中性底分行写在同一 className 表达式 ⇒ 照判;结构件/彩色仍放过', () => {
    const r = scanSource(
      'apps/web/f.tsx',
      "export const P = () => (\n  <div className={cn('h-px', 'bg-border')} />\n)\n",
    )
    ok(
      countOpaqueSingles(r) === 1 && r.single[0].label === 'bg hairline divider',
      JSON.stringify(r.single),
    )
    const rail = scanSource(
      'apps/web/g.tsx',
      "export const P = () => (\n  <span className={cn('absolute top-0 bottom-0 w-px', 'bg-border')} />\n)\n",
    )
    ok(rail.single.length === 0, `跨行导引轨仍属型②\n${JSON.stringify(rail.single)}`)
    const accent = scanSource(
      'apps/web/h.tsx',
      "export const P = () => (\n  <span className={cn('h-px', 'bg-primary')} />\n)\n",
    )
    ok(accent.single.length === 0, JSON.stringify(accent.single))
    // 反向锁:轴 token 不在 className 值表达式里 ⇒ 不跨行借邻近元素的底色
    ok(
      classifyHairlineLine("  const w = 'h-px'", {
        text: "  const w = 'h-px'\n  const c = 'bg-border'",
      }) === null,
      '表达式外的底色不许被借来判红',
    )
  })

  // ── 2026-12-05 P0:角色化中性档 / 低透明墨线 / gap 缝线 / RN 语义线 ──
  t('S70 stroke 中性档整名 ⇒ 单边照判;彩色 stroke 仍放过', () => {
    ok(hit('  <div className="border-t border-line-container" />')?.level === 'blocking')
    ok(
      hit('  <div className="border-b border-[var(--color-line-divider)]" />')?.level ===
        'blocking',
    )
    ok(hit('  <div className="border-t border-line-selected" />') === null)
  })
  t('S71 master/gen 中性档 ⇒ 单边与发丝线照判;结构抽屉边仍放过', () => {
    ok(hit('  <div className="border-b border-master-soft-3" />')?.level === 'blocking')
    ok(hit('  <div className="border-t border-master-line" />')?.level === 'blocking')
    ok(hit('  <div className="border-b border-[var(--gen-border)]" />')?.level === 'blocking')
    ok(hit2('  <div className="w-full h-px bg-[var(--gen-border)]" />')?.level === 'blocking')
    ok(hit('  <div className="border-l border-master-line-3" />') === null, '抽屉边不是分隔线')
  })
  t('S72 低透明墨线 ⇒ WARN;full/high-alpha 墨线仍按强调放过', () => {
    ok(hit('  <div className="border-b border-white/[0.07]" />')?.level === 'warn')
    ok(hit('  <div className="border-t border-black/5" />')?.level === 'warn')
    ok(hit('  <div className="border-b border-foreground/10" />')?.level === 'warn')
    ok(hit('  <div className="border-l border-foreground/30" />') === null)
    ok(hit('  <div className="border-b border-white" />') === null)
  })
  t('S73 gap-px + 线色底 ⇒ blocking;卡片底不判', () => {
    const r = scanSource(
      'apps/web/a.tsx',
      'export const P = () => <div className="grid gap-px bg-border/40" />\n',
    )
    ok(r.single.length === 1 && r.single[0].label === 'gap-bg divider', JSON.stringify(r.single))
    ok(
      scanSource(
        'apps/web/b.tsx',
        'export const P = () => <div className="flex flex-col gap-px bg-card" />\n',
      ).single.length === 0,
      '卡片底不判',
    )
    ok(
      scanSource(
        'apps/web/c.tsx',
        'export const P = () => <div className="grid gap-px bg-muted/30" />\n',
      ).single.length === 1,
    )
  })
  t('S74 RN gap 缝线 / 语义键彩色发丝线 ⇒ blocking;普通 line 键不猜', () => {
    const gapHits = rn(
      'const s = StyleSheet.create({\n  sectionCard: { gap: StyleSheet.hairlineWidth, backgroundColor: divider },\n})',
    )
    ok(
      gapHits.some((h) => h.label === 'rn-style gap-bg divider'),
      JSON.stringify(gapHits),
    )
    const semantic = rn(
      'const s = {\n  divider: { height: 1, backgroundColor: tk.success.DEFAULT },\n}',
    )
    ok(
      semantic.some((h) => h.label === 'rn-style semantic divider'),
      JSON.stringify(semantic),
    )
    ok(
      rn('const s = {\n  line: { height: 1, backgroundColor: tk.success.DEFAULT },\n}').length ===
        0,
      'line 键可能是图表线，不按语义分隔线猜',
    )
  })
  t('S75 通宽 h-px 只有交互/路径指纹才放过(裸形状照判)', () => {
    ok(hit2('  <div className="w-full h-px bg-border" />')?.level === 'blocking')
    ok(hit2('  <div className="w-full h-px cursor-row-resize bg-border" />') === null)
    ok(hit2('  <div className="w-full h-px bg-gen-border" />')?.level === 'blocking')
  })
  t('S76 CSS 侧 stroke 变量 ⇒ 中性单边照判', () => {
    const hits = css('.x {\n  border-top: 1px solid var(--color-line-container);\n}')
    ok(hits.length === 1 && hits[0].level === 'blocking', JSON.stringify(hits))
  })

  // ── 2026-12-05 P0.1:面板边 / 线程轨 / 装饰字形 / RN 连接件 / 离线资源 ──
  t('S77 抽屉 aside 边与布局轨常量 ⇒ 结构放过;普通 div 单边照判', () => {
    ok(hit('  <aside className="flex border-l border-border" />') === null)
    ok(
      hit("  railClass: 'flex w-[260px] shrink-0 flex-col border-r border-border bg-muted/30'") ===
        null,
    )
    ok(hit('  <div className="flex border-l border-border" />')?.level === 'blocking')
  })
  t('S78 线程轨:竖边 + 纵向位移 + 同轴 padding ⇒ 放过;缺任一半照判', () => {
    ok(hit('  <div className="mt-2 space-y-1.5 border-l border-line-divider pl-2" />') === null)
    ok(hit('  <div className="border-l border-border pl-2" />')?.level === 'blocking')
    ok(hit('  <div className="mt-2 border-l border-border" />')?.level === 'blocking')
  })
  t('S79 装饰字形:inline + h-px + 固定短宽 ⇒ 放过;通宽发丝线仍判', () => {
    ok(hit2('  <span className="inline-block h-px w-2 bg-slate-400" />') === null)
    ok(hit2('  <div className="h-px w-full bg-border" />')?.level === 'blocking')
  })
  t('S80 RN 抽屉边与步骤连接线 ⇒ 放过;普通 divider 仍判', () => {
    ok(
      rn(
        'const s = { sheet: { position: "absolute", borderLeftWidth: 1, borderLeftColor: tk.border.light } }',
      ).length === 0,
    )
    ok(
      rn(
        'const s = { step: { width: StyleSheet.hairlineWidth, backgroundColor: tk.border.light, flex: 1, alignSelf: "center" } }',
      ).length === 0,
    )
    ok(rn('const s = { divider: { height: 1, backgroundColor: tk.border.light } }').length === 1)
  })
  t('S81 离线资源快照路径在排除表里', () => {
    ok(EXCLUDED_SOURCE_PREFIXES.includes('apps/desktop/src-tauri/offline/source/'))
  })
  t('S82 单边 border 简写对象 ⇒ 判红;none/dashed/粗条/transparent 放过', () => {
    ok(rn("const s = { borderBottom: '1px solid var(--color-border)' }").length === 1)
    ok(rn('const s = { borderTop: `${rpx(1)} solid var(--color-border)` }').length === 1)
    ok(rn("const s = { borderTop: 'none' }").length === 0)
    ok(rn('const s = { borderLeft: `${rpx(2)} dashed var(--color-border)` }').length === 0)
    ok(rn("const s = { borderLeft: '2px solid var(--color-border)' }").length === 0)
    ok(rn("const s = { borderTop: '1px solid transparent' }").length === 0)
  })
  t('S83 纯 CSS 串独立判单边;含整圈 border / HTML 串放过', () => {
    const line = (s) => `const x = makeEl(doc,'div','${s}')`
    ok(
      scanInlineCssStrings(
        line('display:flex;border-bottom:1px solid rgba(255,255,255,0.08);flex:none'),
      ).length === 1,
    )
    ok(
      scanInlineCssStrings(
        line('display:flex;border:1px solid rgba(255,255,255,0.16);border-bottom:none'),
      ).length === 0,
    )
    ok(scanInlineCssStrings(line('<div style="border-bottom:1px solid #fff"></div>')).length === 0)
  })
  t('S84 行首 JSX 花括号不豁免:条件渲染里的 border-t 照判', () => {
    ok(
      hit('  {footer ? <div className="border-t px-1 pb-1 pt-1.5">{footer}</div> : null}')
        ?.level === 'blocking',
    )
  })
  t('S85 border-style 词不冒充颜色:虚线单边照判;border-none 不画线', () => {
    ok(
      hit('  <span className="border-b border-dotted border-line-divider" />')?.level ===
        'blocking',
    )
    ok(hit('  <div className="border-b border-none" />') === null)
    ok(hit('  <div className="border border-dashed border-border" />') === null)
  })
  t('S86 CSS 盒子线:1px 高/宽 + 背景照判;透明背景不判', () => {
    ok(scanCssBoxLines('.divider{height:1px;background:var(--color-border)}').hits.length === 1)
    ok(scanCssBoxLines('.divider{width:1rpx;background:var(--color-border)}').hits.length === 1)
    ok(scanCssBoxLines('.glow{height:1px;background:transparent}').hits.length === 0)
  })
  t('S87 静态 HTML:public 验证页的 CSS 单边/盒子线照判', () => {
    const html = '<style>.notes{border-top:1px dashed var(--hairline)}</style>'
    ok(scanSource('apps/web/public/x.htm', html).single.length === 1)
    const box = '<style>.line{height:1px;background:var(--hairline)}</style>'
    ok(scanSource('apps/web/public/x.htm', box).single.length === 1)
  })
  t('S88 CSS 2-4px 盒子线:短规则条/皮肤顶线照判;时间线/选中态放过', () => {
    ok(scanCssBoxLines('.rule{height:4px;background:var(--accent)}').hits.length === 1)
    ok(
      scanCssBoxLines(
        '.skin-ink .ink-card-cap::before{height:2rpx;background:linear-gradient(90deg,transparent,var(--ink-tile),transparent)}',
      ).hits.length === 1,
    )
    ok(
      scanCssBoxLines('.refund-step-line{width:2rpx;flex:1;background:var(--color-line-container)}')
        .hits.length === 0,
    )
    ok(
      scanCssBoxLines(
        "html[data-skin='ink'] nav a.bg-cta::before{width:2px;background:var(--ink-vermilion)}",
      ).hits.length === 0,
    )
  })
  t('S89 彩色顶部高光条:absolute+top-0 的 h-px/h-0.5 照判;底部选中态不误伤', () => {
    ok(
      hit2(
        '  <span className="absolute left-3 right-3 top-0 h-px bg-primary/60 opacity-0 group-hover:opacity-100" />',
      )?.level === 'blocking',
    )
    ok(
      hit2('  <span className="absolute left-3 right-3 top-0 h-0.5 bg-primary opacity-80" />')
        ?.level === 'blocking',
    )
    ok(
      hit2('  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />') === null,
      '底部 tab 选中态不是顶部分隔线',
    )
    ok(PREFILTER_RE.includes('[hw]-0\\.5'), PREFILTER_RE)
    ok(PREFILTER_RE.includes('height:[[:space:]]*(0?\\.5|[1-4])(px|rpx)'), PREFILTER_RE)
  })
  t('S90 4px 渐变通宽色带:照判;纯进度/时间线语义放过', () => {
    ok(
      scanDecorativeBands(
        '  <div className="h-1 w-full bg-gradient-to-r from-sky-500 via-blue-500 to-cyan-400" />',
      ).length === 1,
    )
    ok(scanDecorativeBands('  <div className="h-1 w-full bg-black/15" />').length === 0)
    ok(
      scanDecorativeBands(
        '  <div className="h-1 w-full bg-gradient-to-r" />',
        'apps/web/src/components/progress/X.tsx',
      ).length === 0,
    )
  })
  t('S91 字符串生成的 <hr>:PlatformPreview/RichTextEditor 的 --- 转换照判', () => {
    const hit = scanSource(
      'apps/web/src/components/publish/X.tsx',
      "const s = md.replace(/^---$/gm, '<hr/>')\n",
    )
    ok(hit.hard.length === 1, JSON.stringify(hit.hard))
    ok(scanSource('apps/web/src/components/publish/X.tsx', '// 禁止 <hr>\n').hard.length === 0)
  })
  t('S92 全局 hr 兜底:globals.css 必须 display:none,防 Markdown 解析器回潮', () => {
    ok(hasGlobalHrKillSwitch('@layer base {\n  hr { display: none !important; }\n}'))
    ok(!hasGlobalHrKillSwitch('hr { display: block; }'))
    ok(!hasGlobalHrKillSwitch('.x { display: none !important; }'))
  })
  t('S93 Tiptap StarterKit 默认水平线:未关 horizontalRule 照判', () => {
    const hit = scanSource(
      'apps/web/src/components/form/X.tsx',
      "import StarterKit from '@tiptap/starter-kit'\nconst e = useEditor({ extensions: [StarterKit] })\n",
    )
    ok(
      hit.hard.some((h) => h.label === 'StarterKit horizontalRule enabled'),
      JSON.stringify(hit.hard),
    )
    ok(
      scanSource(
        'apps/web/src/components/form/X.tsx',
        "import StarterKit from '@tiptap/starter-kit'\nconst e = useEditor({ extensions: [StarterKit.configure({ horizontalRule: false })] })\n",
      ).hard.length === 0,
    )
  })
  t('S94 工具栏 horizontalRule 动作:insert/set 照判;blockquote 放过', () => {
    const hit = scanSource(
      'apps/web/src/components/publish/X.tsx',
      "const a = { rich: 'insertHorizontalRule' }\n",
    )
    ok(
      hit.hard.some((h) => h.label === 'horizontalRule action'),
      JSON.stringify(hit.hard),
    )
    ok(
      scanSource('apps/web/src/components/publish/X.tsx', "const a = { rich: 'blockquote' }\n").hard
        .length === 0,
    )
  })
  t('S95 React 内联单边描边:borderBottom 1px 照判;完整 border 放过;RN 单边另判', () => {
    const hit = scanSource(
      'apps/web/src/components/design/X.tsx',
      "const s = { borderBottom: '1px solid var(--border)' }\n",
    )
    ok(
      hit.hard.some((h) => h.label === 'inline single border'),
      JSON.stringify(hit.hard),
    )
    ok(
      scanSource(
        'apps/web/src/components/design/X.tsx',
        "const s = { border: '1px solid var(--border)' }\n",
      ).hard.length === 0,
    )
    ok(
      scanSource('apps/web/src/components/design/X.tsx', "const s = { borderTop: 'none' }\n").hard
        .length === 0,
    )
  })
  t('S96 horizontalRule 动作大小写不敏感:小写 inserthorizontalrule 照判', () => {
    const hit = scanSource(
      'apps/web/src/components/publish/X.tsx',
      "document.execCommand('inserthorizontalrule')\n",
    )
    ok(
      hit.hard.some((h) => h.label === 'horizontalRule action'),
      JSON.stringify(hit.hard),
    )
  })
  t('S97 自闭合通栏薄背景条:纯色 h-1+w-full 照判;进度轨/overflow-hidden 放过', () => {
    const hit = scanSource(
      'apps/web/src/components/marketing/X.tsx',
      '  <div className="h-1 w-full bg-black/15" />\n',
    )
    ok(
      hit.hard.some((h) => h.label === 'thin full-width bar'),
      JSON.stringify(hit.hard),
    )
    ok(
      scanSource(
        'apps/web/src/components/marketing/X.tsx',
        '  <div className="h-1 w-full overflow-hidden rounded-xs bg-muted" />\n',
      ).hard.length === 0,
    )
  })
  t('S98 Tailwind 伪元素水平线:before/after h-px 照判;竖向时间线放过', () => {
    const hit = scanSource(
      'apps/web/src/components/marketing/X.tsx',
      '  <div className="relative before:absolute before:left-0 before:right-0 before:top-0 before:h-px before:bg-border" />\n',
    )
    ok(
      hit.hard.some((h) => h.label === 'pseudo thin line'),
      JSON.stringify(hit.hard),
    )
    ok(
      scanSource(
        'apps/web/src/components/marketing/X.tsx',
        '  <div className="relative before:w-px before:bg-border" />\n',
      ).hard.length === 0,
    )
    ok(
      scanSource(
        'apps/web/src/components/marketing/X.tsx',
        '  <div className="tab after:h-0.5 after:bg-primary" />\n',
      ).hard.length === 0,
    )
  })

  t('S99 门链接线: pre-commit / guardian / required CI 都必须调用本门', () => {
    const pre = readFileSync(join(ROOT, 'scripts/lib/pre-commit-hook.js'), 'utf8')
    ok(pre.includes('check-no-divider.mjs --staged'), 'pre-commit 未调用 --staged')
    const guardian = readFileSync(join(ROOT, 'scripts/guardian-runner.mjs'), 'utf8')
    // 2026-12-12 修正:S99 的本意是「门必须被 guardian 接线」,而 guardian 11d 的既有设计恰好是
    // **全量档故意不给 --ci**(见 guardian-runner.mjs 该条 args 的同行注释):不带 --ci 时存量族 5
    // 只降 WARN、新增由 pre-commit --staged 拦 —— 这正是 §12e 恒红门禁令要求的形态,升 blocking
    // 的前置是存量归零。旧判据硬要求 `args: ['--ci']`,与那条已入库的设计互相打架,实测导致本门
    // 自检恒红(91/92)、每笔提交都被迫跳钩,红因还落在「批外步骤」而无法定位到陈旧的这一行。
    // 现口径:带 --ci(存量已归零) 或 空 args + 同行写明「不给 --ci」的理由,两者都算接线完成。
    const guardianUsesCi = /args:\s*\[\s*'--ci'\s*\]/.test(guardian)
    const guardianWaivesCiWithReason = /args:\s*\[\s*\]\s*,\s*\/\/[^\n]*(?:不给|不用)\s*--ci/.test(
      guardian,
    )
    ok(
      guardianUsesCi || guardianWaivesCiWithReason,
      'guardian 11d 既未使用 --ci、也未写明全量档为何不给(§12e)',
    )
    const ci = readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8')
    ok(
      /node scripts\/check-no-divider\.mjs --ci/.test(ci),
      'required CI 未调用 check-no-divider --ci',
    )
  })

  let pass = 0
  const lines = []
  for (const c of cases) {
    try {
      c.fn()
      pass++
      lines.push(`  ✅ ${c.name}`)
    } catch (e) {
      lines.push(`  ❌ ${c.name} — ${e?.message ?? e}`)
    }
  }
  console.log(lines.join('\n'))
  const total = cases.length
  console.log(`\n分割线守门自检: ${pass}/${total} 通过`)
  if (pass !== total) {
    console.log(`${C.red}❌ 自检未过 — 判据本身坏了${C.reset}`)
    return 1
  }
  console.log(`${C.green}✅ 分割线守门自检通过${C.reset}`)
  return 0
}

if (isDirectRun) {
  try {
    const code = isSelfTest
      ? selfTest()
      : await run({ staged: isStaged, worktree: isWorktree, ci: isCi })
    process.exit(code)
  } catch (e) {
    // 取不到输入 ⇒ exit 2 显式「未判定」,不记绿也不冒红(§0.3)
    const undetermined = e instanceof Undetermined
    console.log(
      `${undetermined ? C.yellow : C.red}${undetermined ? '⚠️  无法判定(取材失败,既不记绿也不冒红)' : '❌ 分割线守门异常'}: ${e?.message ?? e}${C.reset}`,
    )
    process.exit(2)
  }
}

export const __test__ = {
  classifyBgToken,
  classifyBorderToken,
  classifyDividerLine,
  classifyHairlineLine,
  cssHairlineGrade,
  enclosingBraceBlock,
  hasIndentRailPair,
  isArbitraryColor,
  isNeutralBorderColor,
  isNeutralColorRef,
  maskBlockComments,
  maskCssAttributeSelectors,
  interpolationBraceIndices,
  rnHairlineGrade,
  scanCssDeclarations,
  scanDecorativeBands,
  scanRnStyleObjects,
  scanSource,
  countOpaqueSingles,
  selfTest,
  PREFILTER_RE,
  SCAN_GLOBS,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
