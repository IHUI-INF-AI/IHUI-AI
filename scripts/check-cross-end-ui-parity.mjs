// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 跨端 UI 差异账 —— 回答一个问题:"小程序端和 RN 端这同一枚组件,长得一样吗?"
//
//   V1 可见几何档不同:两端各自的数字/类名档全部归一到 px 再比集合 —— 这就是用户看到的那一处不一样。
//   S1 同名组件两端各有一份实现:这才是"改一端、另一端不自动同步"的结构性根因,所以它单独计数报出。
//
// 样式语言(className vs StyleSheet)与 props 命名只随读数打印 —— 它们是 S1 的证据,不是观感本身。
//
// 配对的前置条件(2026-09-26 换判据):一条腿必须**从该端入口可达**(见 SEED_FILES 注)。
// 旧的"被自己以外引用一次"太弱 —— 桶文件顺手再导出就算引用,于是门会对一份根本不在 RN 屏幕上
// 渲染的 DOM 副本判"一致性"。人工核对想退回"同名即配对"用 `--pair-all`(默认档必做可达性剔除)。
//
// 同侧多候选的选腿(2026-09-27 O81 票⑭,配对源纳入 packages/app/src/features/** 后立):
// 一个族名可能同时躺在 components/ 与 features/** —— 三份活实现里 `packages/app/src/index.ts`
// 的 re-export 指向的那一份才是包公开出口的那张脸(UserInfoCard 即此型:components 那份零深导入,
// 出口在 features/cards)。选腿序 = **平台后缀 > 出口指向(re-export 链按名解到的那份,判据不是
// 猜测)> 目录序**;任何一支多候选都在人读面与 --json 逐条点名 chosen/others/by —— "静默选一份"
// 等于绿灯可能建立在死副本上(与票⑩ 配对键、票⑪ 换腿桶同一条洞的第三处)。
// 落地补记:本票第一次落地曾被并发会话整块回写(工作树副本被 `heal-worktree-tracked` 对齐成
// 旧版、旁路提交不在 HEAD 链上),同一内容第二次落地 —— 写面一律取 HEAD blob ⊕ 本票改动,
// 不复用任何工作树副本。runner 128 的 `stagedTriggers` **原写"只含 components/ 不含 features/"**,
// 该前提已于 2026-09-29 由 O92 票① 作废(现值含 `packages/app/src/features/`)⇒ 只改 features 组件的提交
// 现在同样唤起本门。两句都只是历史:编号与 triggers 一律现读 `git show HEAD:scripts/guardian-runner.mjs`,
// 不得按本行任何字面推断"某类提交不会被审"。
//
// 判定面与守门 77/83/93/98/103 同形:全量判 HEAD blob、--staged 判索引 blob、两面旗同给判死、
// 清单与正文**同面同轮**取;任一面取不到 ⇒ exit 2「无法判定」,不回落另一个面(回落就是把"没判"
// 写成"判过了")。刻意不开 --worktree 档:共享工作树常年滞后 HEAD,按磁盘判会在恒红与假绿之间来回跳,
// 并把错数写回棘轮台账(守门 83 的 R3 登记一天内被整文件回退三次即此型)。
//
// 定级:棘轮 blocking(锚点 = 台账里钉住的 HEAD 读数,只拦"把两端差异加大")。
// 为什么不是"当场全红 blocking":立项实测同名配对 19 对、其中 17 对有可见几何差异。与本次改动无关的
// 恒红门,唯一结局是逼人 --no-verify,一次绕过等于当天全部守门作废(§12e 实测型)。
import { faceFromArgvOf } from './lib/scan-utils.mjs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { catBatch, gitRaw, Undetermined } from './lib/face-reader.mjs'
import { radiusEntriesOf, radiusLookup, radiusPxInLine, radiusSetOf } from './lib/radius-tokens.mjs'
// 裸档形状单独一行导:把上面那条 import 折成多行会让"行级复活"判据把成员行读成搬回祖先形态(2026-10-11 实测)
import { bareRoundedOccurrences } from './lib/radius-tokens.mjs'

// 换算器包档(toRpx/toUnit 支)的形态识别与取源表**只此一份**,住在 lib/radius-tokens.mjs;
// 圆角维已从那一份取数,几何维若另写一条正则,两处就会漂成"圆角认得、盒形不认"(§0.6)。
import { geometryItemsInSrc, lengthConstsOf, cssVarItemsInSrc } from './lib/radius-tokens.mjs'
// CSS 变量解值的取源:tokens.css 的块解析**只此一份实现**(lib/design-token-blocks.mjs 是它的全仓唯一出口,
// 生成器与守门 36/93 都从那里取);本门不得再抄第二份 `--x: y` 正则(§0.6)。

// web 腿工具类 → 声明体/px 的**唯一取源**(票 O67):类名到声明的映射由 Tailwind 编译器算,
// 主题值取自编译产物,本门不手敲第二份类名字典(否则两张表必然漂开成"这张认得、那张不认")。
import { WEB_UTILITY_CLOSURE_EXTRA, webUtilityDeclarations } from './lib/web-utility-classes.mjs'
import {
  pascalToKebabCase as pascalToKebab,
  todayIsoDate as allowedDiffTodayISO,
} from './lib/script-utils.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

import {
  SIDES,
  OWN_END_PREFIX,
  WEB_DIRS,
  WEB_LEDGER,
  BASELINE_REL,
  ALLOWED_DIFFS_REL,
  WEB_RN_LEDGER_REL,
  WEB_RN_GEOMETRY_DIMS,
  GEO_KEY,
  NON_GEO_KEY,
  TW_SPACING_PX,
  TW_FONT_PX,
  MAX_GEO_PX,
  stripComments,
  round,
  toPx,
  RADIUS_FORM_RE,
  TOKENS_CSS_PATH,
  MINIAPP_TOKEN_COPY_PATH,
  cssVarTiers,
  isUnitScaleProduct,
  enclosingObjectKeyOf,
  dimOfKey,
} from './lib/cross-end-ui-parity-geometry.mjs'
export {
  WEB_LEDGER,
  ALLOWED_DIFFS_REL,
  stripComments,
  cssVarTiers,
} from './lib/cross-end-ui-parity-geometry.mjs'

export function readGeometry(src, side, tiers = {}, cssVars = null) {
  const code = stripComments(src)
  const named = {}
  const values = new Set()
  // 分类集与 values 同批生长:同一次提取,不在第二处再扫一遍(两处算同一件事必漂)。
  const dims = {
    widthHeight: new Set(),
    padding: new Set(),
    spacing: new Set(),
    fontSize: new Set(),
  }
  /**
   * 每个进集合的值顺手记**首个来源位置**(字符偏移)。立论(2026-11-24):
   * 台账里"仅小程序 106.5"这类读数此前无出处可回溯,复核者只能把同一套提取再猜一遍 ——
   * 判据与证据链断在最后一格。本格只记**定位线索**,不参与取舍:值进不进集合仍完全由下面
   * 各提取支决定;dim 归维与集合口径一个字节都不动。
   * 只留首枚:同一数值常有十来处落点,全记等于把台账变成日志。
   */
  const sourceOf = new Map()
  const push = (px, dim, at) => {
    if (px === null || px === undefined) return
    values.add(px)
    if (dim && dims[dim]) dims[dim].add(px)
    if (at !== undefined && at !== null && !sourceOf.has(px)) sourceOf.set(px, at)
  }
  const keyed = (name) =>
    GEO_KEY.test(name) && !NON_GEO_KEY.test(name) && !RADIUS_FORM_RE.test(name)
  /**
   * 取值**紧邻在前的那个键名**(两条采集支共用一份实现:换算器支与 CSS 变量支都必须按同一语境筛,
   * 各写一遍必漂成"换算器认得圆角语境、变量认不得")。
   */
  const keyBefore = (at) => {
    const head = code.slice(code.lastIndexOf('\n', at - 1) + 1, at)
    const m = /([A-Za-z][A-Za-z0-9_-]*)\s*[:=]\s*[^:;{}]*$/.exec(head)
    return m ? m[1] : null
  }

  for (const m of code.matchAll(
    /\b(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*(\d+(?:\.\d+)?)(?![\w.])/g,
  )) {
    if (!keyed(m[1])) continue
    // 量纲换算乘积(`N * 1024` / `N * 1000`)= 字节数·毫秒数,不是长度:整条不采,
    // 连 `named` 表一起不记 —— 记进去就是拿 10MB 上传上限当盒档做跨端对账(同一条洞的第二格:
    // 具名常量冲突维 N 会把"两端各自的上限不同"读成"两端同名几何常量不同值")。
    if (isUnitScaleProduct(code, m.index + m[0].length)) continue
    const px = toPx(m[2], undefined, side)
    named[m[1]] = px
    push(px, dimOfKey(m[1]), m.index)
  }
  /**
   * 属性名必须**整体**取,不能靠 `\b` 从连字符串里捞后半截:CSS 的 `line-height: 1` 曾被读成键
   * `height`、`letter-spacing: 0.2` 被读成 `spacing`,前者把无单位行高折半成 **0.5 幽灵档**
   * (实测 IntelligentAssistant 即此例)。第一版修法是把"前面是连字符"的一律跳过 —— 那是**过头**:
   * `max-width: 320rpx` 也是连字符属性,而且是合法长度档,跳掉它就凭空造出"仅 RN 档 160"
   * (实测 CategoryBar 从 1 档涨到 4 档,复量新旧两口径才定位到这一支)。
   * 现口径:键名允许带连字符,整体取出后驼峰归一(`max-width`→`maxWidth`),非长度属性由 NON_GEO_KEY 拦。
   */
  for (const m of code.matchAll(
    /([a-z][\w]*(?:-[a-z0-9]+)*)\s*[:=]\s*(\d+(?:\.\d+)?)(rpx|px)?(?![\w.%])/gi,
  )) {
    const key = m[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase())
    if (!keyed(key)) continue
    if (isUnitScaleProduct(code, m.index + m[0].length)) continue
    push(toPx(m[2], m[3], side), dimOfKey(key, enclosingObjectKeyOf(code, m.index)), m.index)
  }
  for (const m of code.matchAll(/\brpx\(\s*(\d+(?:\.\d+)?)\s*\)/g))
    push(
      toPx(m[1], 'rpx', side),
      dimOfKey(keyBefore(m.index), enclosingObjectKeyOf(code, m.index)),
      m.index,
    )
  /**
   * **内联引号串里的长度**(2026-09-27 三路并行取证各自独立指到同一格):
   * 小程序端把档写成 `style={{ padding: '0 20rpx 10rpx' }}` 或 `'20rpx'`,而下面的简写循环
   * 按"分号/花括号收尾"取声明体、再按空白切 token —— 引号会粘在**首尾两个 token** 上
   * (`'0` 与 `10rpx'`),于是它们既不匹配纯数字也不匹配 `…rpx`,整条静默漏读;
   * 单值引号串(`'20rpx'`)更是连简写循环都进不去(它只认 ≥2 个 token)。
   * 后果不是"少读一个数"而是**造出假分叉**:对面写了同一个值,这边读不到 ⇒ 报成"仅 RN 档"。
   * 口径:引号内按空白切 token,逐 token 去掉引号后只认纯 `<数字><rpx|px>`;
   * `calc(50% - 26rpx)` 这类混算式**不计**(它不是档,是机制)。
   * 引号里的那个数**不过 postcss**(运行时才落到 style 上),所以这一支交 `toPx` 时显式说明
   * 落地面是 `runtime` —— 否则小程序 `minHeight:'120px'` 会被当成样式表的 120px 折成 60,
   * 而对面写的 120 是真 120,一次折半就把同档读成分叉(实测 AgentRuntimePanel)。
   */
  for (const m of code.matchAll(/([a-z][\w]*(?:-[a-z0-9]+)*)\s*[:=]\s*(['"`])([^'"`\n]*)\2/gi)) {
    const key = m[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase())
    if (!keyed(key)) continue
    for (const raw of m[3].trim().split(/\s+/)) {
      const one = /^(\d+(?:\.\d+)?)(rpx|px)$/.exec(raw)
      if (one) push(toPx(one[1], one[2], side, 'runtime'), dimOfKey(key), m.index)
    }
  }
  /**
   * **简写多值声明**:`padding: 0 24rpx` / `margin: 8rpx 0 16rpx` 这类一行里挂多个长度。
   * 上一条提取式按"数字紧跟键名"匹配,只会取到第一个值(0),于是横向内边距 24rpx=12px
   * **整族隐身** —— 实测 `CategoryBar` 的"仅 RN 档 12"就是这么造出来的假分叉:
   * RN 写 `paddingHorizontal: 12`,小程序在 CSS 里写 `padding: 0 24rpx`,两侧其实是同一档。
   * 与刚修的"只看 .tsx 不看 .css"是同一型失效(判据覆盖面比判据逻辑更早决定结论)。
   * 口径:同一条声明内、以空白分隔的长度字面量逐取;`auto` / `calc(...)` / 百分比不计;
   * 单值形态仍由上一条判据负责(避免双计)。
   */
  /**
   * 简写多值声明**只认布局长度属性**,不能沿用 `keyed()` 的子串筛:
   * `box-shadow: 0 2rpx 8rpx …` 的键名含 `box`,按子串会命中 GEO_KEY,于是把阴影模糊半径
   * 当成盒档收了进来(实测 `ModelConfigDialog.css:28` 凭空多出"仅小程序档 1"并把该族顶过锚点)。
   * 描边宽度(`border: 2px dashed`)、圆角简写(`border-radius: 8px 8px 0 0` = RD 维的地盘)、
   * `transform` / `filter` / `background` 一律不在几何档语义里。
   */
  const SHORTHAND_GEO_PROP =
    /^(?:padding|margin|gap|grid-gap|row-gap|column-gap|inset|width|height|max-width|min-width|max-height|min-height)(?:-(?:top|right|bottom|left|inline|block|start|end))?$/
  for (const m of code.matchAll(/(?:^|\n)[\t ]*([a-z][a-z-]*)\s*:\s*([^;{}]+)[;}]/g)) {
    if (!SHORTHAND_GEO_PROP.test(m[1])) continue
    const vals = m[2].trim().split(/\s+/)
    if (vals.length < 2) continue
    for (const v of vals) {
      const one = /^(\d+(?:\.\d+)?)(rpx|px)$/.exec(v)
      if (!one) continue // `auto` / `0` / `100%` / `calc(…)` 一律不计
      push(toPx(one[1], one[2], side), dimOfKey(m[1]), m.index)
    }
  }
  for (const m of code.matchAll(
    /(?:^|[\s"'`])(size|gap|p|m|px|py|mx|my|mt|mb|ml|mr|min-w|max-w|min-h|max-h|w|h|top|bottom|left|right|inset)-\[(\d+(?:\.\d+)?)(rpx|px)?\]/g,
  ))
    push(toPx(m[2], m[3], side), dimOfKey(m[1].replace(/^(?:min|max)-/, '')), m.index)
  for (const m of code.matchAll(/(?:^|[\s"'`:](?:[a-z-]+:)?)size-(\d+(?:\.\d+)?)(?=$|[\s"'`])/g))
    push(round(TW_SPACING_PX(Number(m[1]))), 'widthHeight', m.index)
  // 内联盒/留白的**刻度档**(非任意值形态):`px-3`/`py-2`/`gap-4`/`mt-2` … 一律 ×4 折 px。
  // 不收这一档,同一族的两侧就不在同一口径上读数 —— RN 写 `paddingHorizontal: 12` 记进集合,
  // 小程序写 `px-3` 却不进集合,于是"仅 RN 档 12"是一条纯粹的比对噪声(实测 BottomActionBar 就这么错判过)。
  for (const m of code.matchAll(
    /(?:^|[\s"'`:](?:[a-z-]+:)?)(p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|space-x|space-y)-(\d+(?:\.\d+)?)(?=$|[\s"'`])/g,
  ))
    push(round(TW_SPACING_PX(Number(m[2]))), dimOfKey(m[1]), m.index)
  /**
   * 尾视里**不含 `/`**:`w-1/3` 这类分数宽度不是 px 档(旧写法把 `w-1` 折成 4px 喂进集合,
   * 实测 ModelList 的骨架条 `w-1/3` 因此凭空多出一档"仅小程序 4")。
   *
   * `min-*`/`max-*` 四型(2026-11-24 立):此前只认 `w-`/`h-`,于是 `min-h-12`/`min-w-[88rpx]`
   * **整族在读数面之外** —— 账面表现不是少一个数,而是**凭空造出"仅另一端"的假分叉**
   * (实测 InputArea「仅 RN 40」:小程序把同值写在 `min-h-*` 类名里,判据看不见)。
   * 0 值只跳 `min-*`/`max-*` 那一半:它们是「取消限制」语义(`flex-1 min-w-0` 遍地);
   * `w-0`/`h-0` **必须保留** —— 它们一直是旧口径里的真实档值,跳掉会让只写过 `w-0` 的文件
   * 该维集合变空 ⇒ 整对从 judged 掉进 one-sided,判定面塌陷(实测 web↔RN widthHeight 94→10)。
   */
  for (const m of code.matchAll(
    /(?:^|[\s"'`:](?:[a-z-]+:)?)(min-h|max-h|min-w|max-w|[hw])-(\d+(?:\.\d+)?)(?=$|[\s"'`])/g,
  )) {
    if (/^(?:min|max)-/.test(m[1]) && Number(m[2]) === 0) continue
    push(round(TW_SPACING_PX(Number(m[2]))), 'widthHeight', m.index)
  }
  for (const m of code.matchAll(/(?:^|[\s"'`])text-\[(\d+(?:\.\d+)?)(rpx|px)?\]/g))
    push(toPx(m[1], m[2], side), 'fontSize', m.index)
  for (const m of code.matchAll(/(?:^|[\s"'`])text-(xs|sm|base|lg|xl|2xl|3xl)(?=$|[\s"'`/:])/g))
    push(TW_FONT_PX[m[1]] ?? null, 'fontSize', m.index)
  for (const m of code.matchAll(/\bsize=\{(\d+(?:\.\d+)?)\}/g))
    push(toPx(m[1], undefined, side), 'widthHeight', m.index)
  /**
   * **换算器包档**(2026-10-24,toRpx / toUnit 支):`width: toRpx(44)` / `gap: toRpx(SP.md)`。
   * 小程序镜像件的主流写法是 `const toRpx = (px) => `${px * 2}rpx``,而上面所有提取式只认
   * 「键名紧跟数字字面量」与 `rpx(数字)` 两型 —— 换算器包住的那一族在几何维**整族隐身**,
   * 账面表现不是"少一个数",而是**凭空造出跨端分叉**(实测 ScreenStates 虚报仅 RN 档 8/12/16/44/92)。
   * 形态识别、折算与未判定报名**一律复用** `lib/radius-tokens.geometryItemsInSrc`(与 RD 维同一份,
   * §0.6);本门只做一件事:按调用式**紧邻的键名**过 `keyed()` 语境筛 ——
   * `borderRadius: toRpx(RD.sm)` 属圆角维,漏进几何集就是同一处双计。
   * 解不到的逐枚进 `unreadable`(不记 0、不记同值、不静默)。
   */
  const unreadable = []
  {
    const consts = lengthConstsOf(src, tiers)
    for (const it of geometryItemsInSrc(code, consts, tiers)) {
      const key = keyBefore(it.at)
      if (!key || !keyed(key.replace(/-([a-z])/g, (_, c) => c.toUpperCase()))) continue
      if (it.px === null) unreadable.push({ raw: it.raw, text: it.text, px: null, why: it.why })
      else if (it.px <= MAX_GEO_PX) push(it.px, dimOfKey(key), it.at)
    }
  }
  /**
   * **CSS 变量解值支**(2026-11-01 票 O67,治本门最危险的那一型静默):§4 令牌纪律要求端内把同值
   * 写成 `var(--spacing-*)` / `var(--text-*)`,而几何维的词汇表此前只认「数字字面量 / rpx() /
   * 换算器包档 / 具名档 / 间距档成员」——变量形态整族读不到,账面表现不是"少一个数",
   * 而是**把"没读到"写成"该侧无档"**,于是凭空造出"仅 RN 档 8/10"那种假分叉(web 腿两条 waiver
   * 与主腿 CategoryBar 是同一条洞)。
   * 口径三条:
   *  ① 语境筛与换算器支**共用 `keyed()` + `keyBefore()`**(两处各写一遍必漂成"换算器认得圆角语境、
   *     变量认不得");圆角维的地盘(`border-radius: var(--radius-lg)`)由 RADIUS_FORM_RE 挡在外面,
   *     不重复计。
   *  ② Tailwind 任意值形态 `gap-[var(--spacing-sm)]` 的键名住在方括号前缀里,`keyBefore()` 只能
   *     认到 `className`(它不是长度键)⇒ 单独一条前缀白名单,与本文件数字任意值支**同一串前缀**,
   *     不另起一套语义;颜色/底色那一型(`bg-[var(--color-x)]`、`text-[var(--color-x)]`)刻意不在
   *     前缀表里 —— 它是色档不是盒档,报出来是把噪音当债务。
   *  ③ 档名**不在解值表**(名写错 / 已改名 / 源不可读)⇒ 逐枚 `unreadable` 点名(§0.3),
   *     **绝不折成"该侧无档"**;档在表里但不是长度 ⇒ 计入 `cssVar.notLength` 覆盖面读数,
   *     静默与"没这一档"在账面上同形,所以必须留数给人看。
   * `0`(`--spacing-none: 0px`)按本门 C4 纪律不入集:0 值引用会造出"两侧都读成同值"的假账。
   */
  const cssVar = { resolved: 0, notLength: 0, unresolvable: 0 }
  if (cssVars instanceof Map && cssVars.size) {
    const TW_ANY_VAR_PREFIX =
      /(?:^|[\s"'`])(?:size|gap|p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|w|h|top|bottom|left|right|inset)-\[var\(\s*--[\w-]+/g
    const arbitraryAt = new Set()
    const arbitraryDim = new Map()
    for (const m of code.matchAll(TW_ANY_VAR_PREFIX)) {
      const at = m.index + m[0].lastIndexOf('var(')
      arbitraryAt.add(at)
      const pre =
        /(?:^|[\s"'`])(size|gap|p|m|px|py|pt|pb|pl|pr|mx|my|mt|mb|ml|mr|w|h|top|bottom|left|right|inset)-\[var/.exec(
          m[0],
        )
      arbitraryDim.set(at, pre ? dimOfKey(pre[1]) : null)
    }
    for (const it of cssVarItemsInSrc(code, cssVars)) {
      // 非长度档**必须在任何键过滤之前**记账（2026-11-24 修，C15 真因）：
      // `--color-brand` 落在 `color:` 键上、`--color-black-6` 落在 `box-shadow:` 里，而这两个键
      // 都不是几何键 ⇒ 原序被下面那句 `if (!key) continue` 提前吃掉，`notLength` 恒 0，
      // 与"这一档根本不在源里"同形（覆盖面读数失去意义）。
      // 口径：颜色/字重/时长"本来就不该进几何维" ⇒ 记 notLength，不喊；
      // 长度档但因源缺 / 折算不等解不出 px ⇒ 记 unresolvable，要喊。二者不可混算。
      // 这一挪会改 `cssVarCover` 的分布（resolved 不变、unresolvable 减少、notLength 增加），
      // 该覆盖面**只进人读面与 --json，不进任何锚点**（已核：counts 表不含它）。
      if (it.notLength) {
        cssVar.notLength++
        continue
      }
      const isArbitrary = arbitraryAt.has(it.at)
      let dim = arbitraryDim.get(it.at) ?? null
      if (!isArbitrary) {
        const key = keyBefore(it.at)
        if (!key || !keyed(key.replace(/-([a-z])/g, (_, c) => c.toUpperCase()))) continue
        dim = dimOfKey(key)
      }
      if (it.px === null) {
        cssVar.unresolvable++
        unreadable.push({ raw: it.raw, text: it.text, px: null, why: it.why })
        continue
      }
      if (it.px === 0) continue // C4:0 值不入集
      if (it.px <= MAX_GEO_PX) {
        push(it.px, dim, it.at)
        cssVar.resolved++
      }
    }
  }

  /**
   * **具名档必须也进集合**,否则尺子奖励隐藏:把数字收编进 `packages/shared/src/ui/*-spec.ts`
   * 或 `design-tokens/geometry.js` 之后,组件里只剩标识符,前面所有"数字形态"的提取式全部落空
   * —— 于是"两端各取 spec 里不同的一档"读起来比"两端各抄一个裸数字"更加隐身。
   * 这一格是 2026-09-26 用户实拍"两端还是不一样"时定位出来的判据缺陷:几何同值的族能看见,
   * 已经收进单一源的族反而看不见。
   * 口径:`_PX` 结尾的导出档名按逻辑 px 直接计入(**不做 rpx 换算** —— spec 存的就是逻辑 px),
   * `geometry.<键>` 同;本文件的局部别名(`const X = SPEC_Y` / `const X = rnGeometry.tapBox`)
   * 追一跳,别名本身也按名字记进 named 表。
   */
  if (tiers && Object.keys(tiers).length) {
    /**
     * **换算器包裹区间**(间距腿与字号腿共用一份):包裹区间用**括号配对**扫(开括号起 400 字符
     * 封顶,配不拢弃区间);落在区间内的成员入账交 `geometryItemsInSrc` 采集支按"成员解不到"报名,
     * 这里不重复计。
     * 前一版想用一条 `(?:X|\s)*` 嵌套量词的置换正则直接匹配"被换算器包住的成员",实测
     * 对抗样本(`rpx(` 后接近而失败的长串)触发灾难性回溯,单样本冻结 >2 分钟、
     * 全量门空转 28 分钟零输出(2026-10-27 取证)—— 位置判定对任意输入 O(n),回溯从根上禁用。
     */
    const wrapRanges = []
    const CALL_RE = /\b(?:toUnit|toRpx|px2rpx|rp|rpx)\s*\(/g
    for (let mm; (mm = CALL_RE.exec(code));) {
      const open = mm.index + mm[0].length - 1
      let depth = 0
      const cap = Math.min(code.length, open + 400)
      for (let i = open; i < cap; i++) {
        const ch = code[i]
        if (ch === '(') depth++
        else if (ch === ')') {
          depth--
          if (depth === 0) {
            wrapRanges.push([mm.index, i + 1])
            CALL_RE.lastIndex = i + 1
            break
          }
        }
      }
    }
    const insideWrap = (at) => wrapRanges.some(([a, b]) => at > a && at < b)
    /**
     * **间距档消费腿**(2026-10-27,治 C3/C8 那批"仅小程序"假分叉):
     * 裸 `rnSpacing.md` / `rnSpacing['3xl']` / `rnSpacingFor.gap` 按档表 dp 计入 values,
     * 并按命名空间名进 named(与具名档同一张冲突对账表)。
     * 档表读不到的成员(改名/新增没进源)⇒ 报名未判定,不静默跳过(§0.3)。
     * 归维按**紧邻键名**走(2026-11-02 修):旧版无条件 `push(px,'spacing')`,而间距档最常坐的键
     * 恰是 `padding` / `paddingHorizontal` / `paddingVertical` —— 内边距整族被读成 0,
     * web↔RN 的 padding 维看到的是"RN 侧没读数"(假 one-sided),不是"两端不一样"。
     * 无几何键语境(取不到键 / 键不是几何键)时保持旧口径 `spacing`:不把"没语境"猜成某一维;
     * 档值本身照旧进 values,所以集合口径(主腿 / 圆角维)不随这一刀移动。
     */
    for (const m of code.matchAll(
      /\b(rnSpacing(?:For)?)\s*(?:\.\s*([A-Za-z_$][\w$]*)|\[\s*'([^']+)'\s*\])/g,
    )) {
      if (insideWrap(m.index)) continue
      const key = m[2] || m[3]
      const memberName = `${m[1]}.${key}`
      const px = tiers[memberName]
      if (px === undefined) {
        unreadable.push({
          raw: memberName,
          text: key,
          px: null,
          why: '间距档位表读不到该成员(源表没有此档或已改名)',
        })
        continue
      }
      // 已知 0 档(none):合法但 0 不进比对数集,否则会造"两侧同值"假账(C4)
      if (!(px > 0) || px > MAX_GEO_PX) continue
      const rawKey = keyBefore(m.index)
      const k = rawKey ? rawKey.replace(/-([a-z])/g, (_, c) => c.toUpperCase()) : null
      // 有几何键语境 ⇒ 按该键归维;没有(或该键分不进五维)⇒ 保持旧口径 spacing(不静默丢读数)
      push(px, (k && keyed(k) ? dimOfKey(k) : null) ?? 'spacing', m.index)
      if (named[memberName] === undefined) named[memberName] = px
    }
    /**
     * **字号档消费腿**(2026-11-02 Phase 3,治"落档后覆盖数反而下降"):
     * 落档后 RN 屏只剩 `fontSize: rnType.bodySm.size` 与 `...rnType.bodySm` 两种写法,
     * 旧词汇表只认字面量 ⇒ 该侧 fontSize 读成空集,已对齐的屏被报成 one-sided。
     * 口径三条,与字面量支逐字同形:
     *  ① `.size` 按档值计入 fontSize(有几何键语境时按键归档,与 `fontSize: 13` 的
     *     `dimOfKey('fontSize')` 同一判据);
     *  ② **整对象展开** `...rnType.bodySm` 等价于 `fontSize: <size>`:几何维只取字号这一格,
     *     行高/字重不是几何档(NON_GEO_KEY 同一条排除);
     *  ③ `.lineHeight` 是排版量,只在几何键语境下按键归档(键名会被 NON_GEO_KEY 挡住),
     *     裸引用与展开一律不入集 —— 与字面量 `lineHeight: 20` 的口径一致。
     * 档表读不到的成员 ⇒ 逐枚未判定(§0.3),绝不折成"该侧无字号档"。
     */
    for (const m of code.matchAll(
      /\b(rnType|taroType)\s*(?:\.\s*([A-Za-z_$][\w$]*)|\[\s*'([^']+)'\s*\])(?:\s*\.\s*(size|lineHeight|fontSize))?(?![\w.])/g,
    )) {
      if (insideWrap(m.index)) continue
      const ns = m[1]
      const step = m[2] || m[3]
      const sizeField = ns === 'taroType' ? 'fontSize' : 'size'
      const field = m[4] ?? sizeField // 展开形态 `...rnType.body` 按整个对象里的字号计
      const memberName = `${ns}.${step}.${field}`
      const px = tiers[memberName]
      if (px === undefined) {
        unreadable.push({
          raw: memberName,
          text: step,
          px: null,
          why: '字号档位表读不到该成员(源表没有此档/此字段或已改名)',
        })
        continue
      }
      if (!(px > 0) || px > MAX_GEO_PX) continue
      const rawKey = keyBefore(m.index)
      const key = rawKey ? rawKey.replace(/-([a-z])/g, (_, c) => c.toUpperCase()) : null
      const dim =
        key && keyed(key)
          ? dimOfKey(key)
          : m[4] === undefined || field === sizeField
            ? 'fontSize'
            : null
      if (dim) push(px, dim)
      if (named[memberName] === undefined) named[memberName] = px
    }
    /**
     * **字形盒字号档消费腿**(`GLYPH_BOX_SIZES`,2026-12-31 第 9 批):空态字符字形在 RN
     * 写 `fontSize: GLYPH_BOX_SIZES.sm`、小程序 CSS 写 `var(--glyph-sm)`(同表生成)。
     * 不接的后果:小程序变量腿解出 26,RN 成员腿读不到 ⇒ 判成"仅小程序 26"。
     * 档值来自 `specTiers` 从 `typography.ts` 收进的 `glyph.<档>`;读不到逐枚报名。
     */
    for (const m of code.matchAll(
      /\bGLYPH_BOX_SIZES\s*(?:\.\s*([A-Za-z_$][\w$]*)|\[\s*['"]([^'"]+)['"]\s*\])/g,
    )) {
      if (insideWrap(m.index)) continue
      const step = m[1] || m[2]
      const memberName = `glyph.${step}`
      const px = tiers[memberName]
      if (px === undefined) {
        unreadable.push({
          raw: memberName,
          text: step,
          px: null,
          why: '字形盒字号档位表读不到该成员(源表没有此档或已改名)',
        })
        continue
      }
      if (!(px > 0) || px > MAX_GEO_PX) continue
      const rawKey = keyBefore(m.index)
      if (!rawKey) continue
      const key = rawKey.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
      if (!keyed(key)) continue
      push(px, dimOfKey(key), m.index)
      if (named[memberName] === undefined) named[memberName] = px
    }
    /**
     * **圆角档在几何键语境下的取用**:`size: rnRadius.xl` 这类写法与其字面量同值计入几何维。
     * `borderRadius:` 由 RADIUS_FORM_RE 挡在 `keyed()` 之外(圆角档是圆角维的地盘,不双计);
     * 档值来自 `collect` 搬进 tiers 的 `radiusLookup` 那一份(§0.6 不另抄档表)。
     */
    for (const m of code.matchAll(
      /\b(rnRadius(?:For)?)\s*(?:\.\s*([A-Za-z_$][\w$]*)|\[\s*'([^']+)'\s*\])/g,
    )) {
      if (insideWrap(m.index)) continue
      const rawKey = keyBefore(m.index)
      if (!rawKey) continue
      const key = rawKey.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
      if (!keyed(key)) continue
      const memberName = `${m[1]}.${m[2] || m[3]}`
      const px = tiers[memberName]
      if (px === undefined) {
        unreadable.push({
          raw: memberName,
          text: m[2] || m[3],
          px: null,
          why: '圆角档位表读不到该成员(源表没有此档或已改名)',
        })
        continue
      }
      if (px > 0 && px <= MAX_GEO_PX) push(px, dimOfKey(key), m.index)
    }
    const alias = {}
    for (const m of code.matchAll(
      /\b(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:(?:rnGeometry|taroGeometry|GEOMETRY_PX)\.([A-Za-z_$][\w$]*)|([A-Z][A-Z0-9_]*))(?![\w.])/g,
    )) {
      const target = m[2] ? `geometry.${m[2]}` : m[3]
      if (tiers[target] !== undefined) alias[m[1]] = tiers[target]
    }
    /**
     * 取标识符全集用**一遍**扫描再与档表求交,而不是"每个档名建一条正则扫全文":
     * 档表现有 600+ 条,×24 个配对文件 = 一万多次全文回溯,一次判据跑成分钟级;
     * 求交是 O(文件长度)。两种写法判的是同一件事,成本差三个数量级。
     */
    const ids = new Set(code.match(/[A-Za-z_$][\w$]*/g) || [])
    const geoMember = new Set(
      [...code.matchAll(/\b(?:rnGeometry|taroGeometry|GEOMETRY_PX)\.([A-Za-z_$][\w$]*)/g)].map(
        (m) => m[1],
      ),
    )
    /** 被"再乘一次 2"的换算器包住的那些几何档名(见下方 eff 的注释)。 */
    const doubleWrapped = new Set(
      [
        ...code.matchAll(
          /\b(?:toUnit|toRpx|px2rpx|rp)\(\s*(?:taroGeometry|GEOMETRY_PX)\.([A-Za-z_$][\w$]*)/g,
        ),
      ].map((m) => m[1]),
    )
    for (const [name, px] of Object.entries(tiers)) {
      const key = name.startsWith('geometry.') ? name.slice(9) : null
      const hit = key ? geoMember.has(key) : ids.has(name)
      if (!hit || !(px > 0)) continue
      /**
       * **投影入口选错 = 尺寸差一倍,而只认档名会把它读成同值。**
       * `taroGeometry.X` 已经是折好 2 倍的 rpx 数值(geometry.js 注释:"直接喂 rpx()"),
       * 再喂进 `toUnit()`(= rpx(px*2))就是双重换算 ⇒ 落在屏上差一倍。
       * 这一型是渲染层量出来的(微信工具实测容器 128rpx,应为 64rpx),而本门当时报"两端同档"绿灯:
       * 具名档解析认了档名、没认外层换算器 —— 等于给最坏的一种单位错发合格证。
       */
      const eff = key && doubleWrapped.has(key) ? px * 2 : px
      if (eff > MAX_GEO_PX) continue
      push(eff, dimOfKey(key ?? name), code.indexOf(name))
      if (named[name] === undefined) named[name] = eff
    }
    for (const [name, px] of Object.entries(alias)) {
      push(px, dimOfKey(name), code.indexOf(name))
      if (named[name] === undefined) named[name] = px
    }
  }
  /**
   * `hints` = 每个值的**首个来源行**:复核 "仅小程序 106.5" 这类读数时不必再把八支提取重猜一遍。
   * 行号相对`stripComments`之后的文本(被审面常是"组件 + 本地样式表"拼接体),所以正文片段才是
   * 主线索、行号只是辅证 —— 片段连类名/写法一起露出,一眼能判定它是档、是内衬、还是别的语境。
   */
  const snippetOf = (at) => {
    const line = code.slice(0, at).split('\n').length
    const start = code.lastIndexOf('\n', at - 1) + 1
    const endRaw = code.indexOf('\n', at)
    const end = endRaw < 0 ? Math.min(code.length, start + 160) : endRaw
    return { line, text: code.slice(start, end).trim().slice(0, 160) }
  }
  const hints = {}
  for (const [px, at] of sourceOf) hints[String(px)] = snippetOf(at)
  return { values, named, unreadable, cssVar, dims, hints }
}

/**
 * 同名常量两侧折成 px 后仍不等 ⇒ 手抄档漂移的确证。
 * 立论实例:两份自称"唯一实现"的 BackChevron,图标墨迹小程序 40rpx=20px、RN 写 22 —— 差 2px,
 * 而两端注释里都写着"与 web 同档"。散文承诺挡不住手抄。
 */
export function namedConflicts(a, b) {
  const out = []
  for (const [k, v] of Object.entries(a)) {
    const w = b[k]
    if (w !== undefined && v !== undefined && round(v) !== round(w))
      out.push(`${k}: miniapp=${v} rn=${w}`)
  }
  return out.sort()
}

export function diffValues(mini, rn) {
  const only = (x, y) => [...x].filter((v) => !y.has(v)).sort((p, q) => p - q)
  return { onlyMiniapp: only(mini, rn), onlyRn: only(rn, mini) }
}

import {
  fileName,
  nameOf,
  pairKey,
  baseName,
  candRank,
  specTiers,
  specProjectionAliases,
  specTierEquivalence,
} from './lib/cross-end-ui-spec-tiers.mjs'
export { specTiers } from './lib/cross-end-ui-spec-tiers.mjs'

export function pickCandidate(cands, preferFile = null, ownEndPrefix = null) {
  const score = (f, i) => [
    candRank(f),
    ownEndPrefix && f.startsWith(ownEndPrefix) ? 0 : 1,
    f === preferFile ? 0 : 1,
    i,
  ]
  const cmp = (a, b) => {
    for (let j = 0; j < 4; j++) if (a[j] !== b[j]) return a[j] - b[j]
    return 0
  }
  const order = cands.map((_, i) => i).sort((x, y) => cmp(score(cands[x], x), score(cands[y], y)))
  const w = order[0]
  let by = 'order'
  if (order.length > 1) {
    const a = score(cands[w], w)
    const b = score(cands[order[1]], order[1])
    for (let j = 0; j < 4; j++)
      if (a[j] !== b[j]) {
        by = ['suffix', 'own-end', 'exit', 'order'][j]
        break
      }
  }
  return { chosen: cands[w], others: cands.filter((_, i) => i !== w), by }
}

/** 两端清单 → 同名配对 + 计数。纯函数,构造面即可证明后缀、出口指向、目录优先级三条选腿判据。
 *  `preferMaps` = { miniapp?: Map<pairKey, 出口指向文件>, rn?: ... } —— 只作 pickCandidate 的第二序;
 *  不传时行为与票⑭ 之前逐字一致(后缀 > 目录序),既有两侧的直接调用与镜像用例不受影响。 */
export function scan(listMini, listRn, aliases = {}, preferMaps = {}) {
  const bucketize = (list) => {
    const m = new Map()
    for (const f of list) {
      if (!/\.(tsx|jsx)$/i.test(fileName(f))) continue
      const k = pairKey(f)
      if (!m.has(k)) m.set(k, [])
      if (!m.get(k).includes(f)) m.get(k).push(f)
    }
    return m
  }
  const resolveSide = (list, prefer, ownEnd) => {
    const winner = new Map()
    const multi = new Map()
    for (const [k, cands] of bucketize(list)) {
      const pick = pickCandidate(cands, prefer?.get(k) ?? null, ownEnd)
      winner.set(k, pick.chosen)
      if (cands.length > 1) multi.set(k, pick)
    }
    return { winner, multi }
  }
  const rnSide = resolveSide(listRn, preferMaps.rn, OWN_END_PREFIX.rn)
  const miniSide = resolveSide(listMini, preferMaps.miniapp, OWN_END_PREFIX.miniapp)
  const rnMap = rnSide.winner
  const miniMap = miniSide.winner
  const pairs = []
  for (const [k, f] of miniMap)
    if (rnMap.has(k))
      pairs.push({
        // 被审的**文件**是选腿判据挑出的那一份(平台后缀 > 出口指向 > 目录序),但**族名**必须剥掉后缀:
        // 名字若随当选候选变化,同一族在台账里就会有 `Foo` / `Foo.taro` 两个键,存量锚点互相顶掉
        // —— 与守门 134「锚点粒度不够细 ⇒ 换个写法就净零逃逸」是同一型。
        name: baseName(f),
        miniapp: f,
        rn: rnMap.get(k),
      })
  /**
   * 同侧多候选**逐条点名**(进 --json 与人读面)。这是"不得把两份实现读成两份真相"的最后一格:
   * 族在 components/ 与 features/** 同时存在时,静默选一份 = 改另一份任何读数都不动,而读者
   * 以为那一族在被审。只点名不判红 —— 多候选本身是结构事实,不是违规;违规的是**无声**。
   */
  const multiCandidates = []
  for (const p of pairs) {
    for (const [side, multi] of [
      ['miniapp', miniSide.multi],
      ['rn', rnSide.multi],
    ]) {
      const hit = multi.get(pairKey(p[side]))
      if (hit)
        multiCandidates.push({
          name: p.name,
          key: pairKey(p[side]),
          side,
          chosen: hit.chosen,
          others: hit.others,
          by: hit.by,
        })
    }
  }
  /**
   * **别名对**:两端把同一个界面元素起了不同名字(`CategoryBar` vs `CategoryInlineBar`、
   * `DrawerComponent` vs `Drawer`)时,任何按文件名的判据都看不见它们 —— 这一格过去只以
   * "射程外 N 个"的计数存在,而计数无法被清偿,因为没人知道名单里哪两个是同一个东西。
   * 台账逐条点名两侧文件,所以配对的**证据**是登记出来的、不是猜出来的。三条硬判据:
   * ① 声明本身要带 reason + 未到期 until(与拆对声明共用 `rejectProblem` —— 两处实现必漂移);
   * ② 两侧文件必须在**被审面**上真的找得到(路径写歪 / 文件搬家 ⇒ 判红,不得静默少配一族);
   * ③ 若这一对已按同名配上了,别名就是多余行 ⇒ 判红"应了结"(台账腐烂的另一半)。
   */
  const aliasProblems = []
  const consumed = new Set()
  for (const [name, a] of Object.entries(aliases)) {
    const prob = rejectProblem(a)
    if (prob) {
      aliasProblems.push({ name, problem: `别名声明坏了:${prob}` })
      continue
    }
    const m = listMini.find((f) => f === a.miniapp && /\.(tsx|jsx)$/i.test(fileName(f)))
    const r = listRn.find((f) => f === a.rn && /\.(tsx|jsx)$/i.test(fileName(f)))
    if (!m || !r) {
      aliasProblems.push({
        name,
        problem: `被审面的两端清单里找不到:${a.miniapp} / ${a.rn}(文件搬家或路径写歪)`,
      })
      continue
    }
    const mk = pairKey(m)
    const rk = pairKey(r)
    if (rnMap.has(mk) && miniMap.has(mk)) {
      aliasProblems.push({ name, problem: '该对已按同名配对 ⇒ 别名是多余行,应删(台账腐烂)' })
      continue
    }
    if (consumed.has(mk) || consumed.has(rk)) {
      aliasProblems.push({ name, problem: '同一侧文件被两条别名重复引用 ⇒ 至少一条是错的' })
      continue
    }
    consumed.add(mk)
    consumed.add(rk)
    pairs.push({ name, miniapp: m, rn: r, aliased: true })
  }
  const onlyMiniKeys = [...miniMap.keys()].filter((k) => !rnMap.has(k) && !consumed.has(k))
  const onlyRnKeys = [...rnMap.keys()].filter((k) => !miniMap.has(k) && !consumed.has(k))
  const out = {
    pairs: pairs.sort((a, b) => a.name.localeCompare(b.name)),
    aliasProblems,
    multiCandidates,
    onlyMiniapp: onlyMiniKeys.length,
    onlyRn: onlyRnKeys.length,
    // 名单本身必须报出来:只有计数的话,下一个人无从判断这 75 个名字里哪些是真不同名、
    // 哪些是配对判据还没覆盖到的同一元素 —— 而"报数不报名"正是本仓反复记过的失明确形态。
    onlyMiniappNames: onlyMiniKeys.map((k) => miniMap.get(k)).sort(),
    onlyRnNames: onlyRnKeys.map((k) => rnMap.get(k)).sort(),
    miniappCount: miniMap.size,
    rnCount: rnMap.size,
  }
  // 空扫就是本门要防的那一型故障(判据看不见 ⇒ 一路绿灯)。宁判死,不记通过。
  if (out.miniappCount === 0 || out.rnCount === 0)
    return {
      ...out,
      undetermined: true,
      reason: `组件面枚举为空(小程序 ${out.miniappCount} / RN ${out.rnCount})`,
    }
  return { ...out, undetermined: false, reason: null }
}

function styleLanguage(src) {
  const code = stripComments(src)
  const sheet = /StyleSheet\.create\(/.test(code)
  const cls = /\bclassName\s*=/.test(code)
  if (sheet && cls) return 'mixed'
  if (sheet) return 'stylesheet'
  if (cls) return 'className'
  return 'none'
}

/**
 * ── CS 取用形态维(`*.module.css` / CSS-in-JS)─────────────────────────
 *
 * **立项凭据(台账 L28828 空白②,2026-10-20 现读)**:本门把"组件自己 import 的本地样式表"
 * 并进读数面(见 `collect` 的伴生样式表段),而识别式只认**副作用式** import
 * (`import './x.css'`)。CSS Module 的写法恰恰不是那一种 —— 它必须把类名对象绑到标识符上
 * (`import styles from './Card.module.css'`),于是这一形态在识别式里**结构性地不存在**:
 * 门照样打印 "读数口径 = 组件源文本 + 本地样式表",而那张表里永远不会有 module.css。
 * 后果与票⑫ 修掉的那一条同型,只是方向相反:票⑫ 是"漏跟 `.css` ⇒ 凭空造出'仅 RN 档'假分叉",
 * 这一格是"漏跟 `.module.css` ⇒ 那一侧的盒档整面隐身,而账面读起来像'该侧没写档'"。
 * CSS-in-JS(`styled.div\`…\`` / `css\`…\``)另有一处:盒档住在**模板字符串**里,而模板串
 * 既不是 import 也不是 StyleSheet 键,`styleLanguage()` 会把这种组件判成 `none`。
 *
 * 现读(2026-10-21,`git ls-files` 面):`*.module.{css,scss,less}` **0 枚**、
 * `styled-components`/`@emotion/styled` 取用 **0 枚** —— 所以本维今天展开的是**覆盖面**,
 * 不是存量;`styleFormCensus` 枚举到 0 时打印"候选 0(覆盖面已展开)",
 * **绝不打印成"已确认两端同形态"**(§0.3:取不到输入不得记绿;枚举为 0 得分清是"没有"还是"没看")。
 */
const STYLE_SPEC_TAIL = String.raw`\.(?:module\.)?(?:css|scss|less)`

/**
 * 一个组件源文本 → 它**自己** import 的本地样式表说明符(相对路径,未 join)。
 * 判据只此一份:`collect` 与 `styleForms` 都调它,不再各写一条正则(§0.6)。
 *
 * 认三种书写形态,一律要求**相对路径**(以 `.` 开头)且后缀是样式表扩展名:
 *  - 副作用式 `import './x.css'`(本门原有覆盖面,逐字保留其匹配集 ⇒ **只增不减**);
 *  - 绑定式 `import s from './x.module.css'` / `import * as s from …` / `import { a } from …`
 *    —— CSS Module 与 CSS-in-JS 样式表的唯一常见写法,原识别式漏的就是这一支;
 *  - `require('./x.css')` / 动态 `import('./x.css')`(构建期真会解析的两条出口)。
 * 刻意**不**做全局 CSS 扫描、不解析包名说明符:把别处的档算到这个组件头上比漏读更贵
 * (见 `unresolvedClassNames` 头注里记过的"归因过宽"事故)。
 */
function companionStyleSpecs(src) {
  const code = stripComments(src)
  const out = new Set()
  const RE = new RegExp(
    String.raw`(?:^|\n)[\t ]*import\s+(?:[^'"\n]*?\bfrom\s+)?['"](\.[^'"\n]*?${STYLE_SPEC_TAIL})['"]` +
      String.raw`|(?:^|\n)[\t ]*import\s+['"](\.[^'"\n]*?${STYLE_SPEC_TAIL})['"]` +
      String.raw`|\brequire\(\s*['"](\.[^'"\n]*?${STYLE_SPEC_TAIL})['"]\s*\)` +
      String.raw`|\bimport\(\s*['"](\.[^'"\n]*?${STYLE_SPEC_TAIL})['"]\s*\)`,
    'g',
  )
  for (const m of code.matchAll(RE)) {
    const spec = m[1] ?? m[2] ?? m[3] ?? m[4]
    if (spec) out.add(spec)
  }
  return [...out].sort()
}

/**
 * CSS-in-JS 的**模板串本体**。识别的四支都是"标记模板 + 样式表达式"的形状:
 * `styled.div\`…\`` / `styled(Button)\`…\`` / `css\`…\`` / `.attrs(…)\`…\``。
 * 只取模板体,不取插值:插值里的数到运行时才知道,把它当档读就是拿猜测冒充测量。
 * 返回拼接后的 CSS 文本(交 `readGeometry` / `radiusItemsInLine` 走**既有那把尺子**,
 * 本门不另写第二份长度解析,§0.6);无命中 ⇒ 空串。
 */
function cssInJsText(src) {
  const code = stripComments(src)
  const RE =
    /(?:\bstyled(?:\.[A-Za-z_$][\w$]*|\s*\([^)]*\))|\bcss(?:\.global)?|\bkeyframes)\s*(?:<[^>]*>\s*)?(?:\([^)]*\)\s*)?`([\s\S]*?)`/g
  const parts = []
  for (const m of code.matchAll(RE)) if (m[1] && m[1].trim()) parts.push(m[1])
  return parts.join('\n')
}

/** CSS Module 说明符的判别式:带 `.module.` 中缀才算(普通 `.css` 是全局表,归 `blindClasses` 那一维点名)。 */
const isModuleStyleSpec = (spec) => /\.module\.(?:css|scss|less)$/i.test(String(spec ?? ''))

/**
 * 一条腿的**取用形态集合**(不是 `styleLanguage()` 的替代品 —— 那个仍只回一个标签,
 * 它是 S1 的证据标签、被 `audit` 与台账打印钉着;本函数是覆盖面 census 的输入,两者判的不是
 * 同一件事,谁也不替代谁)。`none` 不进集合:它表达的是"这条腿没有可归类的取用",
 * 与"这条腿用了本维不认识的新形态"在账面上必须分开 —— 后者由 `unknownForm` 那一支兜。
 */
function styleForms(src) {
  const set = new Set()
  const lang = styleLanguage(src)
  if (lang !== 'none') set.add(lang)
  const specs = companionStyleSpecs(src)
  if (specs.some(isModuleStyleSpec)) set.add('module-css')
  if (specs.some((s) => !isModuleStyleSpec(s))) set.add('plain-css')
  if (cssInJsText(src)) set.add('css-in-js')
  return [...set].sort()
}

/**
 * CS census:把**每一条配对腿**(主腿两条 + web 腿两条)按形态归堆,并做两条对账:
 *
 *  - **CS1 拆台对账(判红)**:本函数在审计时刻按 `companionStyleSpecs` 现算"这条腿该并进来的
 *    样式表",与 `collect` 实际解析并记录的那一份逐个比。两边不等 ⇒ 覆盖面被拆(有人把识别式
 *    或解析式改窄、或另起一条只认副作用式的解析)—— 这正是"面扩了判据没扩 = 白扩"那一型,
 *    运行时能自己发现,不靠 grep 源码。反向(记录里有而现算没有)同样判红:两把尺子。
 *  - **CS2 取不到 ⇒ 未判定(不判红也不记绿)**:腿引用了 `.module.css` 而该文件在被审面取不到
 *    ⇒ 这一侧的盒档**没量**,由 `collect` 并入 `undeterminedEdges` 点名,这里只汇总计数。
 *    缺的文件也可能是真的没了,所以这一支不冒红;但它绝不进"已测量"那一堆。
 *
 * 只报数的:各形态的腿数与逐条名单。"两端各用什么形态写盒档"今天不是违规(className 对
 * stylesheet 本来就允许),但它是**下一票的输入名单**,所以必须点名而不是只给一个数。
 */
function styleFormCensus(legs, text, resolved = {}) {
  const byForm = {}
  const sites = {}
  const cs1 = []
  let moduleLegs = 0
  let cssInJsLegs = 0
  let unresolvedModule = 0
  for (const leg of legs) {
    const src = text[leg.file]
    if (typeof src !== 'string') continue
    const forms = styleForms(src)
    for (const f of forms) {
      byForm[f] = (byForm[f] ?? 0) + 1
      ;(sites[f] ??= []).push(`${leg.name}[${leg.side}]`)
    }
    if (forms.includes('module-css')) moduleLegs++
    if (forms.includes('css-in-js')) cssInJsLegs++
    /**
     * 现算清单与 collect 记录的清单对账。
     * `recAll` 含"记了但取不到"的那些行 ⇒ 一条说明符只要 collect 有登记(并进读数面、或点名
     * 未判定)就不算被拆;两处都不在 = 这一格的盒档**没人负责**,那才是 CS1 要拦的。
     */
    const rows = resolved[leg.file]?.specs ?? []
    const recAll = [...new Set(rows.map((r) => r.rel))]
    const nowAll = [...new Set(companionStyleSpecs(src).map((s) => resolveRel(leg.file, s)))]
    const notMerged = nowAll.filter((r) => !recAll.includes(r)).sort()
    const ghost = recAll.filter((r) => !nowAll.includes(r)).sort()
    /**
     * CSS-in-JS 的取材面**没有第二份文件可跟**(盒档就在源文本里),所以它不会被"漏 fetch"拆台,
     * 但会被"整支提取式被摘掉"拆台:登记说这条腿有 CSS-in-JS 而现算解不出模板体(或反过来),
     * 两处读的就不是同一件事 ⇒ 同罪并进 CS1,不另立一档(另立一档 = 第二把尺子)。
     */
    const nowInJs = cssInJsText(src) ? true : false
    const recInJs = resolved[leg.file]?.cssInJs === true
    const modMiss = rows.filter((r) => r.module && r.missing)
    unresolvedModule += modMiss.length
    if (notMerged.length || ghost.length || nowInJs !== recInJs)
      cs1.push({
        name: leg.name,
        side: leg.side,
        file: leg.file,
        notMerged,
        ghostRecord: ghost,
        cssInJsRecord: nowInJs === recInJs ? null : `现算 ${nowInJs} / 登记 ${recInJs}`,
      })
  }
  return {
    legs: legs.length,
    scanned: legs.filter((l) => typeof text[l.file] === 'string').length,
    byForm,
    sites,
    moduleLegs,
    cssInJsLegs,
    unresolvedModule,
    cs1,
  }
}

/** 图标载体:素材源不同则同一枚箭头的墨迹不可能逐位相同(端内 SVG 由 gen-taro-lucide-icons 从 lucide 提取)。 */
function iconCarriers(src) {
  const out = new Set()
  for (const m of stripComments(src).matchAll(
    /from\s+['"]([^'"]*(?:lucide|LineIcon|icons\/|\.svg)[^'"]*)['"]/gi,
  ))
    out.add(m[1])
  return [...out].sort()
}

/**
 * 字形身份(不是载体模块):RN 取 lucide 导入名(PascalCase → kebab),小程序取 `<LineIcon name="…">`。
 * 两端同名 = 同一份 lucide 路径数据 ⇒ 墨迹才可能逐位相同;模块说明符相同而字形名不同,依旧不是一张脸。
 * 另收 `aizhsUrl('*.png')` 这类 CDN 位图槽 —— 位图不随主题反色、不跟字号缩放,当 UI 图标即分叉源。
 */
export function iconGlyphs(src) {
  const code = stripComments(src)
  const vector = new Set()
  for (const m of code.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"][^'"]*lucide[^'"]*['"]/gi))
    for (const raw of m[1].split(',')) {
      const n = raw
        .trim()
        .split(/\s+as\s+/)[0]
        ?.trim()
      if (n && /^[A-Z]/.test(n)) vector.add(pascalToKebab(n))
    }
  for (const m of code.matchAll(/<LineIcon\b[^>]*?\bname\s*=\s*["']([a-z0-9-]+)["']/g))
    vector.add(m[1])
  /**
   * 字形名也常**当数据传**(配置数组 `{ key, label, icon: 'camera' }` + `<LineIcon name={item.icon}/>`)。
   * 只看 `<LineIcon name="…">` 字面量会把这些槽位判成"小程序未矢量化" —— 判据看不见自己产出的形态,
   * 就是给人发一张假的分叉账单。刻意要求本文件 import 了 LineIcon,免得把别的 `icon:` 业务字段算进来。
   */
  if (/from\s+['"][^'"]*LineIcon['"]/.test(code))
    for (const m of code.matchAll(/\bicon:\s*['"]([a-z0-9-]+)['"]/g)) vector.add(m[1])
  /**
   * 三元/条件传名(`name={mode === 'voice' ? 'keyboard' : 'mic'}`)里的字形名同样要认 ——
   * 判据只吃属性位字面量的话,语音切换这一格会被算成"小程序未矢量化",给用户的是一张假分叉账单。
   * 取 `name={…}` 花括号内的全部字符串字面量;模板拼接/变量传名取不到 ⇒ 不计(宁漏不误报,
   * 且 IC 的这部分只报数不判红)。
   */
  for (const tag of code.matchAll(/<LineIcon\b[\s\S]*?\/>/g)) {
    const expr = /\bname\s*=\s*\{([^}]*)\}/.exec(tag[0])
    if (!expr) continue
    // 只取第一个 `?` 之后的分支字面量 —— 条件操作数(`mode === 'voice'` 里的 'voice')不是字形名,
    // 全量收集会把比较值混进图标集合(自检 ㉛ 第一次跑就抓到这个)。
    const q = expr[1].indexOf('?')
    if (q < 0) continue
    for (const s of expr[1].slice(q).matchAll(/['"]([a-z0-9-]+)['"]/g)) vector.add(s[1])
  }
  // 品牌字标、默认头像等是内容插画，不是 UI 图标载体；按文件名语义识别，不设行内豁免。
  const contentImage = /(?:logo|avatar|daixiao|mascot|illustration)/i
  const bitmap = []
  for (const m of code.matchAll(/aizhsUrl\(\s*['"]([^'"]*\.(?:png|jpe?g|gif))['"]/gi))
    if (!contentImage.test(m[1])) bitmap.push(m[1])
  /**
   * RN 侧的位图载体此前**结构上看不见**:判据只认小程序的 `aizhsUrl('x.png')` 形态,
   * 于是"两端都用位图"(谁也没矢量化)与"RN 仍用位图"(账面把它读成小程序单侧问题)两型全隐。
   * 实测共享层输入区就是靠 `cdnHost` 拼栅格文件名取图(两端一致地错),账面却只喊小程序那一侧。
   * 口径:一行里同时出现栅格扩展名与图标/图片语境词(icon|image|uri|src|cdn|assets)才算一处载体;
   * 判据面已剥注释,说明文字里的文件名不会混进来。
   */
  const rnBitmap = []
  for (const line of code.split('\n')) {
    if (!/\.(png|jpe?g|gif|webp)\b/i.test(line)) continue
    if (!/(icon|image|uri|src|cdn|assets)/i.test(line)) continue
    const stem = /([a-z0-9][a-z0-9._-]*)\.(?:png|jpe?g|gif|webp)\b/i.exec(line)?.[1]
    if (contentImage.test(stem ?? line)) continue
    rnBitmap.push(stem ?? line.trim().slice(0, 40))
  }
  return { vector: [...vector].sort(), bitmap, raster: rnBitmap }
}

/**
 * 图标载体对账(IC)。判据与几何判据刻意分开:几何已同值的族,图标仍可能一端矢量一端位图 ——
 * 挂在"有几何差异才看"的分支上,就等于对最干净的那批组件失明。
 * 返回按组件名的 { bitmap, onlyRn, onlyMiniapp };`bitmap` 是待问责计数,`only*` 只报数不判红
 * (平台确有单侧控件,判红必成假阳)。
 */
export function iconAudit(pairs, text) {
  const out = []
  for (const p of pairs.pairs) {
    const a = text[p.miniapp]
    const b = text[p.rn]
    if (a === undefined || b === undefined) continue
    const ga = iconGlyphs(a)
    const gb = iconGlyphs(b)
    const av = new Set(ga.vector)
    const bv = new Set(gb.vector)
    const onlyRn = gb.vector.filter((n) => !av.has(n))
    const onlyMiniapp = ga.vector.filter((n) => !bv.has(n))
    // 图标载体按源码结构判定：品牌字标/头像等内容插画在解析阶段已剔除，不设行内豁免。
    const bitmap = ga.bitmap.length
    const rnBitmap = gb.raster.length
    // 两端拿**同一个字形名**都走位图 = 谁都没矢量化,这一型过去完全隐身。
    const bothBitmap = gb.raster.filter((n) => ga.bitmap.some((x) => x.includes(n)))
    if (!bitmap && !rnBitmap && !onlyRn.length && !onlyMiniapp.length) continue
    out.push({ name: p.name, bitmap, rnBitmap, bothBitmap, onlyRn, onlyMiniapp })
  }
  return out
}

/**
 * SL —— 一张 spec 档**只被一条腿消费**的清单。
 *
 * 为什么单列一维:具名档解析把"这条腿到底走没走单一源"变成了可读事实,于是出现一类
 * 既不是"同名不同值"、也不是"几何集合差档"的形态 —— `NAVBAR_BACK_BOX_PX` 只有小程序端引用,
 * RN 端仍写自己的数。把它折进 `values` 集合会造出一批"仅 RN 档 / 仅小程序档"的**假分叉读数**
 * (两端各有 3-26 枚单侧档,一次就是 9 族判红),而它真正的含义是"另一条腿还没接线"。
 * 所以这一维**只列名字、不折进几何集合**,并按 IC 同一形状做 HEAD 棘轮:存量只报数,
 * 新增单侧档(或新增一族)才判红 —— 当场判红就是一台与任何提交都无关的恒红门(§12e 同型)。
 * 域取 `tiers` 里 spec 导出的档名(**不含 `geometry.*`**)：通用档天然被很多端很多文件引用,
 * 按配对文件两两求差只会产出噪声。
 * **但认投影别名**(2026-10-19,G-16 那格):`export const X = GEOMETRY_PX.g` 里 X 与 g 是同一个数,
 * 一条腿写 `taroGeometry.g` 就是已经走单一源 —— 不认这层会把已收口的档算成"仅一侧引用"的假账。
 * **并认具名档别名**(2026-10-25,G-16 第(i)格残留):`export const A_PX = B_PX` 是声明式的同值,
 * 一端写 A 另一端写 B(或写同一枚数值)属同一档;键由 `specTierEquivalence` 单源算,本函数零复算。
 * 方向是单向的:**别名只许划掉假账,不许新报单侧**(理由与真仓实测见 specLegAudit 内注)。
 */
export function specLegAudit(pairs, text, tiers, opts = {}) {
  const coreExports = opts.coreExports ?? {}
  const specFnTiers = opts.specFnTiers ?? {}
  const specNames = Object.keys(tiers ?? {}).filter((n) => !n.startsWith('geometry.'))
  if (!specNames.length) return []
  /**
   * 别名归一(2026-10-19,票 G-16 那格),但**只许消账、不许造账**:
   * 一条腿没引常数名、却引了它投影的那个几何档 ⇒ 这条腿已经走单一源,把"仅另一侧引用"这条
   * 假账划掉。反过来不成立 —— 一侧引了几何档而另一侧两者皆无,**不得**因此新报一条单侧:
   * 同一个 step 可以被多枚组件各自的常数引用(实测 `controlBox` 同挂 INPUT_AREA_IN_SHELL_BTN_PX
   * 与 BOTTOM_ACTION_BAR_CONTROL_BOX_PX),按 step 反向定罪就是把别处组件的档算到这个头上,
   * 与本文件 unresolvedClassNames 头注记过的"归因过宽比漏读更贵"是同一条教训。
   */
  const eq = specTierEquivalence(tiers)
  /**
   * 这条腿虽没引这个常数名,却引了**同一等价类里的另一个名字**(它投影的几何档、
   * 它的显式别名、或它别名的终端具名档)⇒ 它已经走单一源(只用来划掉假账)。
   */
  const viaEquivalent = (ids, name) => {
    const ms = eq.membersOf.get(eq.keyOf.get(name) ?? `named:${name}`)
    if (!ms) return false
    for (const m of ms) if (m !== name && ids.has(m)) return true
    return false
  }
  /**
   * **同档异名**:两端各引一枚不同的常数名,而两枚落在**同一个等价类**里 —— 它是一档,
   * 不得按档名各算一条单侧。两条来源都只认声明式事实,不做名字相似度:
   *  ① `export const A_PX = GEOMETRY_PX.g` 且同 spec(真仓 `controlBox` 同挂多枚常数,
   *     跨 spec 并档会把别处组件的档算到这个组件头上 —— 2026-10-24 实测多报 3 条,已由 T41 拦住);
   *  ② `export const A_PX = B_PX` 的显式同值声明(G-16 第(i)格残留那一半,2026-10-25):
   *     `A` 就是 `B`,跨 spec 也成立,键由 `specTierEquivalence` 统一算,本层零复算。
   */
  const sameTier = (x, y) =>
    x !== y && eq.keyOf.get(x) !== undefined && eq.keyOf.get(x) === eq.keyOf.get(y)
  const out = []
  for (const p of pairs.pairs) {
    const a = text[p.miniapp]
    const b = text[p.rn]
    if (a === undefined || b === undefined) continue
    const idsOf = (src) => new Set(src.match(/[A-Za-z_$][\w$]*/g) || [])
    const ia = idsOf(stripComments(a))
    const ib = idsOf(stripComments(b))
    /**
     * **同源消费的两跳投影**(2026-10-28,O02 ④ 记的那条假账):
     *   ① 腿里出现了某个 core 的**导出名** ⇒ 该 core 的标识符并入这条腿
     *      (按导出名认、不按 import 说明符 —— 两端常从 barrel `@ihui/shared/ui` 引 core 组件);
     *   ② 并入后若出现 spec 里 `export function` 的名字 ⇒ 该函数体引用的档也算这条腿消费。
     * 立因:两端改走共享核心后档名只出现在 spec 函数体里,腿侧只剩组件/函数名 ⇒
     * "两端同源"被读成"仅一侧引用"(BottomActionBar / NavBar 两族实测)。
     * **方向铁律:投影只抵消对侧、绝不作为检出依据** —— 检出仍用原始 id,
     * 否则"某腿经 core 取到某档"本身会多出一条新读数(实测会多出 SL ColorfulLoader(1) 假账)。
     */
    const expand = (raw, selfFile) => {
      const ids = new Set(raw)
      for (const name of Object.keys(coreExports)) {
        if (!ids.has(name)) continue
        for (const id of idsOf(stripComments(coreExports[name]))) ids.add(id)
      }
      for (const fn of Object.keys(specFnTiers))
        if (ids.has(fn)) for (const t of specFnTiers[fn]) ids.add(t)
      /**
       * 同目录本地业务组件一跳(2026-11-01,SectionHeader):RN 把"更多+箭头"抽成同目录的
       * MoreLink.tsx 并在那里消费 SECTION_HEADER_* 两枚,而 SL 的 id 集只取配对文件自身源文本,
       * 看不见跨文件消费 ⇒ "两端同源"被读成"仅小程序引用"。这里对 ids 里出现的每个标识符,
       * 若同目录存在同名本地组件文件,把它的标识符并入(与根槽位维 :3222 的追一跳同型)。
       * **方向铁律不变:pa/pb 只进否定侧(!has / viaEquivalent),扩集只许抵消单侧,绝不新增读数。**
       * 单跳、带 seen 防环,不递归展开新并入文件的再引用。
       */
      if (selfFile) {
        const dir = selfFile.replace(/[^/]*$/, '')
        const seen = new Set()
        for (const id of [...ids]) {
          if (seen.has(id)) continue
          seen.add(id)
          const f = Object.keys(text).find(
            (k) =>
              k !== selfFile &&
              k.startsWith(dir) &&
              !k.slice(dir.length + 1).includes('/') &&
              k.slice(dir.length).startsWith(`${id}.`),
          )
          if (f && text[f] !== undefined)
            for (const id2 of idsOf(stripComments(text[f]))) ids.add(id2)
        }
      }
      return ids
    }
    const pa = expand(ia, p.miniapp)
    const pb = expand(ib, p.rn)
    const onlyMiniapp = specNames.filter((n) => ia.has(n) && !pb.has(n) && !viaEquivalent(pb, n))
    const onlyRn = specNames.filter((n) => ib.has(n) && !pa.has(n) && !viaEquivalent(pa, n))
    // 同档异名配对:只划掉"其实是同一个几何档"的那两条假账,不新增任何单侧。
    const paired = new Set()
    for (const x of onlyMiniapp) for (const y of onlyRn) if (sameTier(x, y)) paired.add(x).add(y)
    const mOnly = paired.size ? onlyMiniapp.filter((n) => !paired.has(n)) : onlyMiniapp
    const rOnly = paired.size ? onlyRn.filter((n) => !paired.has(n)) : onlyRn
    if (!mOnly.length && !rOnly.length) continue
    out.push({ name: p.name, onlyMiniapp: mOnly, onlyRn: rOnly })
  }
  return out
}

/**
 * G —— 几何表与**它自己的类型声明**对账。
 *
 * 为什么归本门:上一维(SL/具名档)的全部判据都建立在"`GEOMETRY_PX` 里的数就是两端该取的数"
 * 之上,而这张表有**两份真相**:运行时的 `geometry.js` 与手写的 `geometry.d.ts`
 * (`export type GeometryStep = …`,三个出口都标成 `Record<GeometryStep, number>`)。
 * 两者一旦不同名,失效方式取决于有没有人引用新档:
 *  - 有引用 ⇒ `tsc` 报 TS2339(吵,当场就能看见);
 *  - **没引用 ⇒ 两边都不红**:类型说这张表只有 2 档,运行时 `Object.keys()` 给出 4 档,
 *    而本门正是按运行时键集读档表的 —— 于是判据信任了一个类型层根本不承认的档位。
 * 2026-09-27 实测到前者正在工作树上发生(`geometry.js` 加 `controlBox`/`controlGlyph`,
 * `.d.ts` 没跟,消费方 8 条 TS2339)。这条判据把它从"要靠有人去跑 typecheck"变成提交链上拦。
 *
 * 判据两侧都判(JS 有而 d.ts 无 / d.ts 有而 JS 无),因为反向漂移同样致命:类型承认一档、
 * 表里没有 ⇒ 消费方写 `rnGeometry.<那档>` 编译过而运行时取到 `undefined`。
 */
export function geometryDeclCheck(jsSrc, dtsSrc) {
  if (typeof jsSrc !== 'string' || typeof dtsSrc !== 'string')
    return { problem: '取不到几何表或其类型声明 ⇒ 未判定', undetermined: true }
  const body = jsSrc.match(/GEOMETRY_PX\s*=\s*\{([\s\S]*?)\n\}/)
  const unionHead = dtsSrc.match(/export\s+type\s+GeometryStep\s*=/)
  if (!body || !unionHead)
    return {
      problem: `解析不出几何表${body ? '' : '(GEOMETRY_PX 体)'}或 GeometryStep 联合${unionHead ? '' : '(声明式)'} ⇒ 未判定`,
      undetermined: true,
    }
  const steps = [...body[1].matchAll(/^\s*([A-Za-z_$][\w$]*)\s*:\s*\d+(?:\.\d+)?\s*,?\s*$/gm)].map(
    (m) => m[1],
  )
  // 联合体**逐行**读:空行(已收档后)即止;只要该行只由引号档名 + `|` + 空白组成就继续收;
  // 遇到别的字符(注释、隔壁声明)即止。
  // 为什么不用一条正则截取:`[^;]*?(?:;|$)` 在 `m` 标志下 `$` 是**行尾**而不是文件尾,
  // prettier 把联合折成多行时只读到第一段 ⇒ 干净 HEAD 恒红(§12e);去掉 `m` 又会把
  // 下文注释与隔壁同名声明一起吞进来当证据。逐行扫两种形态同判,且只认本声明。
  const declared = []
  for (const raw of dtsSrc.slice(unionHead.index + unionHead[0].length).split('\n')) {
    const t = raw.trim()
    if (!t) {
      if (declared.length) break
      continue
    }
    if (
      t.includes("'") &&
      t
        .replace(/'[A-Za-z0-9_$]+'/g, '')
        .replace(/[|,]/g, '')
        .trim() === ''
    ) {
      for (const m of t.matchAll(/'([^']+)'/g)) declared.push(m[1])
      continue
    }
    break
  }
  if (!declared.length)
    return { problem: 'GeometryStep 联合读不出任何档名 ⇒ 未判定', undetermined: true }
  const missingInDts = steps.filter((s) => !declared.includes(s))
  const missingInJs = declared.filter((s) => !steps.includes(s))
  if (missingInDts.length + missingInJs.length === 0) return { steps, declared }
  const bits = []
  if (missingInDts.length)
    bits.push(
      `表里有档而类型不认:${missingInDts.join('/')}` +
        `(改 ` +
        'geometry.d.ts' +
        ' 的 GeometryStep;只加表不改类型 ⇒ 消费方 TS2339 或运行时 undefined)',
    )
  if (missingInJs.length)
    bits.push(`类型承认而表里没有:${missingInJs.join('/')} ⇒ 删该档名或把档位补回表`)
  return { steps, declared, missingInDts, missingInJs, problem: bits.join(' | ') }
}

/**
 * 拆对声明 —— "这两个同名文件根本是两个东西",与"两端确实不同形"是两种结论。
 *
 * 立论实例(2026-09-27 现读两端头注):`FloatBox` 小程序端是**右下角悬浮功能盒**(赚米/客服/反馈
 * 三按钮),RN 端是**顶部悬浮消息提示**(toast,4 种 type、3s 自动消失、由 Toast Portal 堆叠)。
 * 同名不同物 ⇒ 它的 4 处"几何差异"与 5 枚单侧档**不是一致性问题**,是配对本身错了。
 * 把这种族继续算进差异账,会让台账读起来比仓库更糟,也会诱导下一个人去"收敛"两个不同的小工具
 * —— 那正是"为消红改数字"的反面:该修的是尺子的输入,不是输出。
 *
 * 但拆对天然是一条**豁免通道**,所以判据收紧成三条,任一不成立即判红:
 *  ① `reason` 必须非空且够长(空串/占位不算,与 `waiverProblem` 同一取向);
 *  ② `until` 必须是合法日期且**未到期** —— 过期即红,"到期只判红不自动恢复配对",
 *     因为到期含义是"该重新判一次它到底是不是同一个东西",不是"免检期满";
 *  ③ 拆掉的族**不得再挂在 `counts` 或 `waivers` 上** —— 那是一笔双记账,账面会同时
 *     声称"这不是同一个元素"和"这个元素两端差 N 档"(清单腐烂的一种)。
 */
export function rejectProblem(r) {
  if (!r || typeof r !== 'object') return '拆对声明必须是对象(带 reason + until)'
  const reason = typeof r.reason === 'string' ? r.reason.trim() : ''
  if (reason.length < 12) return 'reason 缺失或过短(拆对是判据输入的改变,不是一句"不用管")'
  if (typeof r.until !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.until))
    return 'until 必须是 YYYY-MM-DD(拆对必须有复审日期,永不过期的拆对等于静默删族)'
  const until = Date.parse(`${r.until}T23:59:59Z`)
  if (Number.isNaN(until)) return `until 不是可解析的日期:${r.until}`
  if (until < Date.now()) return `拆对声明已到期(${r.until})⇒ 必须重新判这对到底是不是同一个元素`
  /**
   * `legs` 是**分腿维度**(2026-09-30 立,web 腿装上之后才出现的需要):
   * 一条拆对声明若不分腿,就会连带把**另一条腿的在册配对**一起摘线 —— 实测 LoginPopUp / UserInfoCard
   * 在主腿(miniapp↔RN)是有账的配对,而它们要拆的只是 web 腿那份同名件(不同物或零消费者)。
   * 旧写法只有一张全局名单,拆 web 就等于替主腿卸闸(= 别人那一维静默归零而账面什么都看不见)。
   * 缺省 = 两腿都拆,是为了让既有的 `FloatBox` 声明逐字不改行为。
   */
  if (r.legs !== undefined) {
    if (!Array.isArray(r.legs) || r.legs.length === 0) return 'legs 必须是非空数组(main / web)'
    const bad = r.legs.filter((l) => l !== 'main' && l !== 'web')
    if (bad.length) return `legs 含未知腿名:${bad.join(',')} ⇒ 一条不认识的腿名会让该腿静默不拆`
  }
  return null
}

/** 一条拆对声明作用在哪些腿上(缺省 = 两腿都拆;与 rejectProblem 的 `legs` 校验同处判定)。 */
export function rejectLegs(r) {
  const legs = Array.isArray(r?.legs) && r.legs.length ? r.legs : ['main', 'web']
  return { main: legs.includes('main'), web: legs.includes('web') }
}

/* ───────────────── 端入口可达性:什么才算"一条腿" ───────────────── */

/**
 * 种子 = 每端的入口。一条腿必须从这些点沿 import 走到,否则它只是"被执行过、没人用"。
 *
 * 立因(2026-09-26 实测):`packages/app/src/components/NavBar.tsx` 与 `UserInfoCard.tsx` 渲染的是
 * `div`/`span`(web DOM),在 RN 端根本不在屏幕上;旧判据"被自己以外引用一次就算一条腿"却因为
 * `packages/app/src/components/index.ts` 顺手再导出它们而放行。**桶文件在运行时确实会把未被人用的
 * 再导出一起求值,但求值 ≠ 有人在渲染** —— 本门要的是后者,所以再导出按**名字**路由:只有真被上游
 * import 点到的那个名字,才把它指向的源文件带进可达集。这不是完整 resolver,只回答"可达否"。
 */
const SEED_FILES = {
  miniapp: ['apps/miniapp-taro/src/app.tsx'],
  rn: ['apps/mobile-rn/App.tsx'],
  web: [],
}
const SEED_DIRS = { miniapp: [], rn: ['apps/mobile-rn/src/navigation'], web: ['apps/web/app'] }
/** 小程序的路由表在 `app.config.ts` 的**数据**里(不是 import),必须单独喂进种子。 */
const PAGE_MANIFEST = { miniapp: 'apps/miniapp-taro/src/app.config.ts', rn: null, web: null }
/**
 * 遍历面:两端源码 + `packages/` + web 腿源码(台账 G-978049③ 起 web 腿也做端入口剔除)。
 * apps/api·cli 不会被这三端 import,仍不取。
 */
const REACH_ROOTS = ['apps/miniapp-taro', 'apps/mobile-rn', 'packages', 'apps/web']
/**
 * web 腿的入口 = `apps/web/app` 的页面/布局层(Next app router:每个 page/layout 都是框架真渲染
 * 的入口,等价于另一端的路由表)。它是**次腿加判**:种子缺席(自检夹具仓/只含主腿的早期面)时
 * web 这一维整维挂起并留痕,绝不打死主腿判定 —— 主腿(miniapp↔rn)才是本门的存在理由。
 */
const REACH_SIDES_OPTIONAL = new Set(['web'])
const REACH_SRC_RE = /\.(?:tsx|jsx|ts|js|mjs|cjs)$/
const TEST_PATH_RE = /(^|\/)(?:tests?|__tests__|__mocks__|e2e)\//
const TEST_FILE_RE = /\.(?:test|spec)\.[cm]?[jt]sx?$/
/** `@/` 别名按宿主前缀映射(与各端 tsconfig paths 同源):miniapp/mobile-rn/web 三处。 */
const SLASH_ALIAS = {
  'apps/miniapp-taro/': 'apps/miniapp-taro/src/',
  'apps/mobile-rn/': 'apps/mobile-rn/src/',
  'apps/web/': 'apps/web/src/',
}
const EXT_CANDIDATES = [
  '',
  '.tsx',
  '.ts',
  '.jsx',
  '.js',
  '.mjs',
  '.cjs',
  '/index.tsx',
  '/index.ts',
  '/index.jsx',
  '/index.js',
]
/** 非模块导入(样式 / 资产):跟着走没有意义,单独一态,不混进"未判定"。 */
const NON_MODULE_RE =
  /\.(?:css|scss|sass|less|json|svg|png|jpe?g|gif|webp|avif|ttf|woff2?|ico|md|html)$/i

const EDGE_IMPORT = /(?:^|[\s;{}])import\s+(type\s+)?([^'"();]*?)\s*from\s*['"]([^'"]+)['"]/g
const EDGE_SIDE = /(?:^|[\s;{}])import\s*['"]([^'"]+)['"]/g
const EDGE_REEXPORT =
  /(?:^|[\s;{}])export\s+(type\s+)?(\*(?:\s+as\s+[A-Za-z_$][\w$]*)?|\{[^}]*\})\s*from\s*['"]([^'"]+)['"]/g
const EDGE_LOCAL_LIST = /(?:^|[\s;{}])export\s*\{([^}]*)\}(?!\s*from)/g
const EDGE_DYNAMIC = /(?:^|[^\w$.])import\s*\(([^)]*)\)/g
const EDGE_REQUIRE = /(?:^|[^\w$.])require\s*\(([^)]*)\)/g
const LOCAL_DEF =
  /(?:^|[\s;{}])export\s+(?:default\s+)?(?:async\s+)?(?:function|class|const|let|var)\s+([A-Za-z_$][\w$]*)/g
const HAS_DEFAULT = /(?:^|[\s;{}])export\s+default\b/

/** `{ A, B as C }` → `[{original:A,exported:A},{original:B,exported:C}]`;解不出的形态返回 null(交调用方按整模块处理)。 */
function specList(text) {
  const out = []
  for (const raw of String(text).split(',')) {
    const s = raw.trim()
    if (!s || /^type\b/.test(s)) continue
    const m = /^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/.exec(s)
    if (!m) return null
    out.push({ original: m[1], exported: m[2] || m[1] })
  }
  return out
}

/** import 子句 → 需要的原始名集合;`null` = 整模块被用(默认导入 / `* as` / 副作用 / 混用)。 */
export function clauseDemand(clause) {
  const t = String(clause || '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!t) return null
  if (/\*\s*as\b/.test(t)) return null
  const b = t.indexOf('{')
  if (b < 0) return null
  if (t.slice(0, b).replace(/,/g, ' ').trim()) return null
  const end = t.lastIndexOf('}')
  if (end < b) return null
  const list = specList(t.slice(b + 1, end))
  if (!list || !list.length) return null
  return list.map((s) => s.original)
}

/**
 * 一个模块 → 它依赖的边。四类:
 *   `use`   真实 import(整模块或按名)—— 无论本文件怎么被用,这些边都会被执行,**总是跟**
 *   `re`    `export { A as B } from 'x'` —— 只在被点名时按名字往下传
 *   `star`  `export * from 'x'` —— 通配,任何被点的名字都可能从这里过
 *   `ns`    `export * as n from 'x'` —— 等价于整模块被用
 * `type` / `export type` 一律不算(类型不进产物),与守门 126 同取向。
 */
export function parseModuleEdges(src) {
  const code = stripComments(src)
  const edges = []
  const undetermined = []
  const localExports = new Set()
  for (const m of code.matchAll(EDGE_IMPORT)) {
    if (m[1]) continue
    edges.push({ kind: 'use', spec: m[3], names: clauseDemand(m[2]) })
  }
  for (const m of code.matchAll(EDGE_SIDE)) edges.push({ kind: 'use', spec: m[1], names: null })
  for (const m of code.matchAll(EDGE_REEXPORT)) {
    if (m[1]) continue
    const body = m[2]
    if (body.startsWith('*')) {
      edges.push({ kind: /\bas\b/.test(body) ? 'ns' : 'star', spec: m[3], names: null })
      continue
    }
    const list = specList(body.slice(1, -1))
    if (!list) {
      edges.push({ kind: 'use', spec: m[3], names: null })
      continue
    }
    edges.push({
      kind: 're',
      spec: m[3],
      names: null,
      map: new Map(list.map((s) => [s.exported, s.original])),
    })
  }
  for (const m of code.matchAll(EDGE_DYNAMIC)) {
    const lit = /^\s*['"]([^'"]+)['"]\s*$/.exec(m[1] || '')
    if (lit) edges.push({ kind: 'use', spec: lit[1], names: null })
    else
      undetermined.push({ spec: (m[1] || '').trim().slice(0, 60), reason: '动态拼接的 import()' })
  }
  for (const m of code.matchAll(EDGE_REQUIRE)) {
    const lit = /^\s*['"]([^'"]+)['"]\s*$/.exec(m[1] || '')
    if (lit) edges.push({ kind: 'use', spec: lit[1], names: null })
    else
      undetermined.push({ spec: (m[1] || '').trim().slice(0, 60), reason: '动态拼接的 require()' })
  }
  for (const m of code.matchAll(LOCAL_DEF)) localExports.add(m[1])
  if (HAS_DEFAULT.test(code)) localExports.add('default')
  // `export { A, B }`(无 from)= 本文件把局部定义对外命名,同样算定义处。
  for (const m of code.matchAll(EDGE_LOCAL_LIST)) {
    const list = specList(m[1])
    if (list) for (const s of list) localExports.add(s.exported)
  }
  return { edges, localExports, undetermined }
}

/** 相对路径拼接:git 面恒为正斜杠,不用 node:path(它在 win32 上会写成反斜杠)。 */
function relJoin(baseDir, spec) {
  const out = []
  for (const s of `${baseDir}/${spec}`.split('/')) {
    if (!s || s === '.') continue
    if (s === '..') out.pop()
    else out.push(s)
  }
  return out.join('/')
}

/**
 * 解析到一个仓内文件。四态必分,尤其:**解析不到 ≠ 不存在**。
 * `{file}` 命中源码 / `{asset}` 样式或资产(不 traverse,也不计未判定)/
 * `{external}` 第三方包 / `{unresolved:原因}` 判不出 —— 交调用方计数并打印。
 */
function resolveSpecifier(spec, fromFile, ctx) {
  if (!spec) return { unresolved: '空说明符' }
  if (NON_MODULE_RE.test(spec)) return { asset: true }
  const tryCandidates = (base) => {
    for (const ext of EXT_CANDIDATES) if (ctx.files.has(base + ext)) return base + ext
    const stripped = base.replace(/\.[cm]?[jt]sx?$/, '')
    if (stripped !== base)
      for (const ext of EXT_CANDIDATES) if (ctx.files.has(stripped + ext)) return stripped + ext
    return null
  }
  let base = null
  if (spec.startsWith('./') || spec.startsWith('../') || spec === '.' || spec === '..') {
    base = relJoin(fromFile.split('/').slice(0, -1).join('/'), spec)
  } else if (spec.startsWith('@/')) {
    const owner = Object.keys(SLASH_ALIAS).find((root) => fromFile.startsWith(root))
    if (!owner) return { unresolved: '@/ 别名在该包未声明(不猜目标)' }
    base = SLASH_ALIAS[owner] + spec.slice(2)
  } else if (spec.startsWith('@ihui/')) {
    const m = /^@ihui\/([\w-]+)(?:\/(.*))?$/.exec(spec)
    const name = m ? `@ihui/${m[1]}` : null
    const dir = name && ctx.pkgDir.get(name)
    if (!dir) return { external: true }
    const sub = m[2] || ''
    /**
     * 三个候选基准,不做完整 resolver:清单给的入口(`main` / `exports['.']`,常指向**未构建的
     * dist**)→ 包根直拼 → 包根 `src/` 直拼(本仓多数包源码在 src/,而清单只记产物)。
     * 三个都拼不通才算"未判定",绝不当"这个模块不存在"。
     */
    const entry = sub ? null : ctx.pkgEntry.get(name)
    const bases = [entry, relJoin(dir, sub), relJoin(dir, `src/${sub}`)].filter(Boolean)
    for (const b of bases) {
      const hit = tryCandidates(b)
      if (hit) return { file: hit }
    }
    return { unresolved: `workspace 包入口解析不到:${spec}` }
  } else if (!spec.startsWith('/') && !/^[A-Za-z]:/.test(spec)) {
    return { external: true }
  } else {
    return { unresolved: `无法归类的说明符 ${spec}` }
  }
  const hit = tryCandidates(base)
  if (!hit) return { unresolved: `解析不到文件:${spec}` }
  if (!REACH_SRC_RE.test(hit)) return { asset: true }
  return { file: hit }
}

/** 各端"组件出口":rn 侧走包清单入口(@ihui/rn-app 的 main/exports),miniapp 侧只有这一份显式 barrel。 */
const EXIT_BARRELS = { miniapp: 'apps/miniapp-taro/src/components/index.ts', rn: '@ihui/rn-app' }

/**
 * 从一枚 package.json 文本取 @ihui 包的目录与入口。可达性层(pruneUnreachableLegs)
 * 与出口指向层(exitPreferMaps)**共用这一份读法** —— 两处各解析一遍 exports/main 必漂移,
 * 而漂移的产物是一条腿被判"可达"、另一处判"出口不指它"的自洽假账。
 * 坏 JSON 静默跳过:该包的 import 随后会落进"未判定",不在这一步猜。
 */
function readManifestInto(rel, raw, pkgDir, pkgEntry) {
  let j
  try {
    j = JSON.parse(raw)
  } catch {
    return
  }
  if (typeof j.name !== 'string' || !j.name.startsWith('@ihui/')) return
  const dir = rel.split('/').slice(0, -1).join('/')
  pkgDir.set(j.name, dir)
  const x = j.exports
  const dot = typeof x === 'string' ? x : x && typeof x === 'object' ? x['.'] : null
  let e = null
  if (typeof dot === 'string') e = dot
  else if (dot && typeof dot === 'object')
    e = dot.import || dot.default || Object.values(dot).find((v) => typeof v === 'string') || null
  if (!e && typeof j.main === 'string') e = j.main
  if (e) pkgEntry.set(j.name, relJoin(dir, e))
}

/**
 * 沿 **re-export 边**(带名)求 `name` 的定义文件集合:'re' 按 exported→original 往下传,
 * 'star' 原样传名,'use' 边**不跟** —— 有人 import 过不等于包对外出口指向它。
 * 本地定义(`export const` / 无 from 的 `export {}`)算定义处。断环靠 seen;
 * 取不到某跳文件 ⇒ notes 点名且该链不产出 —— "判不出"与"没有出口"是两件事,不得互写。
 */
function exitDefsOf(name, file, ctx, readText, notes, seen) {
  const out = new Set()
  const key = `${file}#${name}`
  if (seen.has(key)) return out
  seen.add(key)
  const src = readText(file)
  if (src === null) {
    notes.push(`出口链取不到 ${file} ⇒ 沿途名字不判优先(不当"没有出口")`)
    return out
  }
  const { edges, localExports } = parseModuleEdges(src)
  if (localExports.has(name)) out.add(file)
  for (const e of edges) {
    if (e.kind === 're' && e.map && e.map.has(name)) {
      const r = resolveSpecifier(e.spec, file, ctx)
      if (r.file)
        for (const f of exitDefsOf(e.map.get(name), r.file, ctx, readText, notes, seen)) out.add(f)
      else if (r.unresolved) notes.push(`出口链解析不到:${file} → ${e.spec}(不猜目标)`)
    } else if (e.kind === 'star') {
      const r = resolveSpecifier(e.spec, file, ctx)
      if (r.file) for (const f of exitDefsOf(name, r.file, ctx, readText, notes, seen)) out.add(f)
    }
  }
  return out
}

/**
 * 同侧多候选族的"出口指向"prefer 表:Map<pairKey, 文件>,只在链条**唯一**解到一份时收录;
 * 多解 / 零解 / 断链 ⇒ 不判优先并逐条 notes 点名(判不出不冒充成"没有出口",也不冒充成证据)。
 * 输入来自 scan() 的 multiCandidates —— 没有多候选就一次 git 派生都不做(真实仓今天只有
 * UserInfoCard 一族,读链 hop 个位数,不是全 corpus 扫描)。
 */
function exitPreferMaps(repoRoot, face, multiCandidates) {
  const maps = { miniapp: new Map(), rn: new Map() }
  const notes = []
  if (!multiCandidates.length) return { maps, notes }
  const all = listAllFace(repoRoot, face)
  if (!all || !all.length) {
    notes.push('整面清单取不到 ⇒ 出口指向判据本轮不生效(选腿退回 后缀>目录序,候选仍逐条点名)')
    return { maps, notes }
  }
  const files = new Set(all)
  const pre = face === 'staged' ? ':' : 'HEAD:'
  const manifests = all.filter((p) => /^(?:apps|packages)\/[^/]+\/package\.json$/.test(p))
  const gotM = catBatch(
    repoRoot,
    manifests.map((r) => pre + r),
    { maxBuffer: 1 << 26 },
  )
  const pkgDir = new Map()
  const pkgEntry = new Map()
  for (const rel of manifests) {
    const raw = gotM.get(pre + rel)
    if (raw !== undefined && raw !== null) readManifestInto(rel, raw, pkgDir, pkgEntry)
  }
  const ctx = { face, files, pkgDir, pkgEntry }
  const entries = {
    rn: pkgEntry.get(EXIT_BARRELS.rn) ?? null,
    miniapp: files.has(EXIT_BARRELS.miniapp) ? EXIT_BARRELS.miniapp : null,
  }
  const textCache = new Map()
  const readText = (f) => {
    if (!textCache.has(f)) {
      const g = catBatch(repoRoot, [pre + f], { maxBuffer: 1 << 24 })
      const t = g.get(pre + f)
      textCache.set(f, t === undefined || t === null ? null : t)
    }
    return textCache.get(f)
  }
  const namesBySide = { miniapp: new Map(), rn: new Map() } // pairKey → 族名
  for (const c of multiCandidates) namesBySide[c.side].set(c.key, c.name)
  for (const side of ['miniapp', 'rn']) {
    if (!namesBySide[side].size) continue
    const entry = entries[side]
    if (!entry) {
      notes.push(`${side} 侧出口入口取不到 ⇒ 该侧无出口优先(不猜)`)
      continue
    }
    for (const [k, name] of namesBySide[side]) {
      const defs = [...exitDefsOf(name, entry, ctx, readText, notes, new Set())]
      if (defs.length === 1) maps[side].set(k, defs[0])
      else if (defs.length > 1)
        notes.push(`出口链对「${name}」解到 ${defs.length} 份定义 ⇒ 不判优先(${defs.join(' / ')})`)
      else notes.push(`出口链没解到「${name}」的定义文件 ⇒ 不判优先(不当"没有出口")`)
    }
  }
  return { maps, notes }
}

/**
 * Taro 路由表:`app.config.ts` 的 `pages` / `subPackages[].pages`(数据,不是 import)。
 * `root` 与紧随其后的 `pages` 配对;顶层 `pages` 出现在任何 root 之前,故初值为 ''。
 * 拼出来的 / 引号里带反引号的路径一律回 `unresolved`,交调用方计数 —— 不当"这个页不存在"。
 */
export function readTaroPages(src, pageDir) {
  const code = stripComments(src)
  const pages = []
  const unresolved = []
  let root = ''
  for (const m of code.matchAll(/(?:root|pages)\s*:\s*(\[[\s\S]*?\]|['"][^'"]*['"])/g)) {
    const chunk = m[1]
    if (!chunk.startsWith('[')) {
      const lit = /['"]([^'"]*)['"]/.exec(chunk)
      if (lit) root = lit[1]
      continue
    }
    for (const s of chunk.matchAll(/(['"])([^'"]*)\1|`([^`]*)`/g)) {
      // 反引号那一路(或引号里带 `${`)一律算拼出来的 —— 不得当"这个页不存在"
      const p = s[2] !== undefined ? s[2] : s[3]
      if (s[3] !== undefined || /\$\{/.test(p)) {
        unresolved.push(p)
        continue
      }
      pages.push(root ? `${pageDir}/${root}/${p}` : `${pageDir}/${p}`)
    }
  }
  return { pages, unresolved }
}

/**
 * 从端入口出发的可达集(名字路由见 SEED_FILES 上方注释)。
 * `ctx` = { face, files, pkgDir, pkgEntry, reached, read } —— 取材与解析都从 ctx 走,
 * 所以这一遍是纯图遍历:同一份 ctx 给两次,结论必相同(自检的构造面由此而来)。
 */
function buildReach(seeds, ctx) {
  const state = new Map()
  const queue = []
  const undetermined = []
  const parsed = new Map()
  const st = (f) => {
    let s = state.get(f)
    if (!s) state.set(f, (s = { full: false, routed: new Set() }))
    return s
  }
  const askFull = (f) => {
    const s = st(f)
    if (s.full) return
    s.full = true
    queue.push({ f, names: null })
  }
  const askNames = (f, names) => {
    const s = st(f)
    if (s.full) return
    const fresh = names.filter((n) => !s.routed.has(n))
    if (!fresh.length) return
    for (const n of fresh) s.routed.add(n)
    queue.push({ f, names: fresh })
  }
  const edgesOf = (f, text) => {
    let p = parsed.get(f)
    if (!p) {
      p = parseModuleEdges(text)
      for (const u of p.undetermined) undetermined.push({ from: f, spec: u.spec, reason: u.reason })
      parsed.set(f, p)
    }
    return p
  }
  const route = (from, e, given) => {
    const r = resolveSpecifier(e.spec, from, ctx)
    if (r.external || r.asset) return
    if (r.unresolved) {
      undetermined.push({ from, spec: e.spec, reason: r.unresolved })
      return
    }
    if (given === null) askFull(r.file)
    else askNames(r.file, given)
  }
  for (const s of seeds) askFull(s)
  let steps = 0
  while (queue.length) {
    if (++steps > 200000) throw new Undetermined('可达性遍历步数超上限 ⇒ 判据失效,不得记为通过')
    const { f, names } = queue.shift()
    ctx.reached.add(f)
    const text = ctx.read(f)
    if (text === null || text === undefined) {
      undetermined.push({ from: null, spec: f, reason: `${FACE_TXT[ctx.face]}取不到内容` })
      continue
    }
    const { edges, localExports } = edgesOf(f, text)
    const served = new Set()
    for (const e of edges) {
      if (e.kind === 'use' || e.kind === 'ns') {
        route(f, e, e.kind === 'use' ? e.names : null)
        continue
      }
      if (names === null) {
        route(f, e, e.kind === 'star' ? null : [...e.map.values()])
        continue
      }
      if (e.kind === 'star') {
        // 通配再导出把需求整个传下去了 —— 名字若真没人接,由更深层自己报未判定,
        // 不在这一层重复喊(否则每个 `export *` 桶都会替它转发的每个名字编一条假"未判定")。
        for (const n of names) served.add(n)
        route(f, e, names)
        continue
      }
      const hit = names.filter((n) => e.map.has(n))
      if (!hit.length) continue
      for (const n of hit) served.add(n)
      route(
        f,
        e,
        hit.map((n) => e.map.get(n)),
      )
    }
    for (const n of names || []) {
      if (served.has(n)) continue
      if (localExports.has(n)) askFull(f)
      // 只有"这文件根本不是桶"(没有任何对外再导出)时,才把它当名字的 definitions 处整模块展开;
      // 是桶却没这个名 ⇒ 判不出,只计数。反过来(桶一律整展开)会把整个桶目录灌进可达集,
      // 那正是本判据要防的那一型 —— 两条分支各由一条自检钉住。
      else if (!edges.some((e) => e.kind === 're' || e.kind === 'star')) askFull(f)
      else undetermined.push({ from: f, spec: n, reason: '被点名的名字既无定义也无可路由的再导出' })
    }
  }
  return { used: ctx.reached, undetermined }
}

/** 整面清单(可达性要能走到任何路径,不随组件目录收窄)。取不到返回 null。 */
function listAllFace(repoRoot, face) {
  const args = face === 'staged' ? ['ls-files'] : ['ls-tree', '-r', '--name-only', 'HEAD']
  let out
  try {
    out = gitRaw(args, repoRoot, { timeout: 120000, maxBuffer: 1 << 26 })
  } catch {
    return null
  }
  if (out === null || out === undefined) return null
  return out
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
}

/**
 * 剔掉不构成一条腿的配对:腿文件必须从**该端入口**可达(旧判据"被引用一次"太弱,见 SEED_FILES 注)。
 * 三态都不静默:剔除逐条点名并带"从端入口不可达";解析不到的边计"未判定"并给总数;
 * 种子 / 路由表 / 清单取不到 ⇒ 整判据"无法判定";全部配对都被剔除 ⇒ 判据失明,同样不记通过。
 */
function pruneUnreachableLegs(repoRoot, face, scanned, opts = {}) {
  const all = listAllFace(repoRoot, face)
  if (!all || !all.length)
    return {
      pairs: scanned,
      unreachable: [],
      undetermined: [],
      reason: `${FACE_TXT[face]}:取不到整面清单`,
    }
  const files = new Set(all)
  const inScope = (p) => REACH_ROOTS.some((r) => p === r || p.startsWith(`${r}/`))
  const corpus = all.filter(
    (p) => inScope(p) && REACH_SRC_RE.test(p) && !TEST_PATH_RE.test(p) && !TEST_FILE_RE.test(p),
  )
  const manifests = all.filter((p) => /^(?:apps|packages)\/[^/]+\/package\.json$/.test(p))
  const needed = [...new Set([...corpus, ...manifests])]
  const specs = needed.map((rel) => (face === 'staged' ? ':' : 'HEAD:') + rel)
  const got = catBatch(repoRoot, specs, { maxBuffer: 1 << 29, timeout: 180000 })
  const texts = new Map()
  const missing = new Set()
  for (let i = 0; i < needed.length; i++) {
    const t = got.get(specs[i])
    if (t === null || t === undefined) missing.add(needed[i])
    else texts.set(needed[i], t)
  }
  const pkgDir = new Map()
  const pkgEntry = new Map()
  // 包清单读法与出口指向层共用 readManifestInto —— 见该函数头注"两处各解析一遍必漂移"。
  for (const rel of manifests) {
    const raw = texts.get(rel)
    if (raw !== undefined) readManifestInto(rel, raw, pkgDir, pkgEntry)
  }
  const extraUndet = []
  /**
   * 可达集**按端各跑一遍**。混成一张图会串味:小程序页面只要 import 一次 `@ihui/rn-app`,
   * RN 侧那一份副本就被"另一端"走亮了 —— 而本门问的从来是"在**它自己那一端**的屏幕上有没有人用"。
   */
  const seedsBySide = {}
  const suspendedSides = []
  /** 单端种子收集:失败返回 `{suspend:原因}`,由调用方按"该端可选与否"决定判死还是挂起。 */
  const collectSeeds = (side) => {
    const seeds = []
    for (const f of SEED_FILES[side]) {
      if (!files.has(f)) return { suspend: `种子入口不在被审面上(${f})` }
      seeds.push(f)
    }
    for (const dir of SEED_DIRS[side]) {
      const hits = all.filter(
        (p) =>
          p.startsWith(`${dir}/`) &&
          REACH_SRC_RE.test(p) &&
          !TEST_PATH_RE.test(p) &&
          !TEST_FILE_RE.test(p),
      )
      if (!hits.length) return { suspend: `种子目录里没有源码(${dir})` }
      seeds.push(...hits)
    }
    const manifest = PAGE_MANIFEST[side]
    if (manifest) {
      if (!files.has(manifest)) return { suspend: `路由表不在被审面上(${manifest})` }
      const src = texts.get(manifest)
      if (src === undefined) return { suspend: `${FACE_TXT[face]}取不到路由表 ${manifest}` }
      const pageDir = manifest.split('/').slice(0, -1).join('/')
      const { pages, unresolved } = readTaroPages(src, pageDir)
      if (!pages.length) return { suspend: `${manifest} 里读不到任何页面 ⇒ 判据失明` }
      for (const p of unresolved)
        extraUndet.push({ from: manifest, spec: p, reason: '路由表里拼出来的页路径' })
      for (const p of pages) {
        const hit = EXT_CANDIDATES.map((x) => p + x).find((x) => files.has(x))
        if (hit) seeds.push(hit)
        else
          extraUndet.push({
            from: manifest,
            spec: p,
            reason: '路由表页路径解析不到文件(不当"不存在")',
          })
      }
      seeds.push(manifest)
    }
    return { seeds }
  }
  for (const side of Object.keys(SEED_FILES)) {
    const got = collectSeeds(side)
    if (got.suspend) {
      // 可选端(web 次腿)种子缺席 ⇒ 该端可达性整维挂起并留痕,不打死主腿;必选端维持原判死。
      if (!REACH_SIDES_OPTIONAL.has(side))
        return {
          pairs: scanned,
          unreachable: [],
          undetermined: [],
          reason: got.suspend,
        }
      suspendedSides.push(`${side}: ${got.suspend}`)
      seedsBySide[side] = null
      continue
    }
    seedsBySide[side] = got.seeds
  }
  const usedBySide = {}
  const undet = [...extraUndet]
  for (const side of Object.keys(seedsBySide)) {
    const seeds = seedsBySide[side]
    if (!seeds) continue // 挂起的可选端:usedBySide 不留该端 ⇒ 下面的剔除对该端不判(并留痕)
    const ctx = {
      face,
      files,
      pkgDir,
      pkgEntry,
      reached: new Set(),
      read: (f) => (texts.has(f) ? texts.get(f) : null),
    }
    const { undetermined } = buildReach(seeds, ctx)
    undet.push(...undetermined)
    // 一端一个文件都没走到 = 种子/清单本身错了(不是"这份没被用"),必须判死而非把整端剔光。
    if (!ctx.reached.size) {
      if (REACH_SIDES_OPTIONAL.has(side)) {
        suspendedSides.push(`${side}: 端入口一个文件都没走到`)
        continue
      }
      return {
        pairs: scanned,
        unreachable: [],
        undetermined: undet,
        reason: `${side} 端入口一个文件都没走到 ⇒ 判据失明`,
      }
    }
    usedBySide[side] = ctx.reached
  }
  const unreachable = []
  const kept = []
  const fallbacks = []
  /**
   * 换腿规则(2026-09-27 票⑭ 起统一):可达候选里用**同一个** pickCandidate 重选,与 scan() 同判据
   * (后缀 > 同端自绘层 > 出口指向 > 目录序)。两种触发各有实测出处:
   *   ① 首选层是死副本(2026-09-26:UserInfoCard / NavBar / Carousel 的 `packages/app` 那份零可达
   *      消费者,而 `apps/mobile-rn` 的同名件真在屏幕上)—— 旧行为"锁定首选层 → 不可达 → 剔对"
   *      会让这三对覆盖率为 0 而账面不喊;
   *   ② 首选层可达,但出口指向是另一份(票⑭:配对源纳入 features/** 后,components 与 features
   *      两份可能都活着,静默按目录序 = 绿灯建立在"未必是包出口那张脸"的份上)。
   * 换到的是哪条腿必须留痕(静默换腿等于把判据的输入挪走而没人知道)。
   */
  const altsBySide = {}
  for (const side of Object.keys(SIDES)) {
    const m = new Map()
    for (const dir of SIDES[side]) {
      for (const p of all) {
        if (!p.startsWith(`${dir}/`) || !/\.(tsx|jsx)$/i.test(fileName(p))) continue
        const k = pairKey(p)
        if (!m.has(k)) m.set(k, [])
        if (!m.get(k).includes(p)) m.get(k).push(p)
      }
    }
    altsBySide[side] = m
  }
  const preferMaps = opts.preferMaps ?? {}
  for (const p of scanned.pairs) {
    const cur = { miniapp: p.miniapp, rn: p.rn }
    const moved = []
    for (const side of ['miniapp', 'rn']) {
      const reach = usedBySide[side]
      // 取不到内容的当前腿不换(旧护栏:可能只是二进制/坏 blob,不当"不可达"也不动它)。
      if (missing.has(cur[side])) continue
      const bucket = altsBySide[side].get(pairKey(cur[side])) ?? []
      const usable = bucket.filter((f) => !missing.has(f) && reach.has(f))
      if (!usable.length) continue // 整桶都不可达 ⇒ 维持原位,交给下面的 bad 判定剔对(旧行为)
      // pairKey 剥掉平台后缀之后,同一个桶里会同时躺着 `Foo.taro.tsx` 与 `Foo.tsx` —— 选腿与 scan()
      // 共用 pickCandidate,四序同判据;并列时保留先入桶者,即 SIDES 目录优先级不变。
      const pick = pickCandidate(
        usable,
        preferMaps[side]?.get(pairKey(cur[side])) ?? null,
        OWN_END_PREFIX[side] ?? null,
      )
      if (pick.chosen !== cur[side]) {
        moved.push(`${cur[side]} → ${pick.chosen}`)
        cur[side] = pick.chosen
      }
    }
    // 取不到内容的文件不参与判定(可能是二进制)—— 宁可不剔,也不把"没判"当"不可达"。
    const bad = ['miniapp', 'rn'].filter((s) => !usedBySide[s].has(cur[s]) && !missing.has(cur[s]))
    if (!bad.length) {
      if (moved.length) fallbacks.push({ name: p.name, moved })
      kept.push({ ...p, miniapp: cur.miniapp, rn: cur.rn })
      continue
    }
    unreachable.push({
      name: p.name,
      side: bad[0],
      legs: bad.map((s) => cur[s]),
      reason: bad.map((s) => `${cur[s]} 从端入口不可达`).join(';'),
    })
  }
  /**
   * web 腿剔除(台账 G-978049③):与主腿同一句判据 —— 配对的两条腿都得**各自从自己那一端**
   * 的入口可达。web 侧文件必须从 web 入口(apps/web/app 页面/布局层)走到;miniapp 侧复用上面
   * 同一份可达集(主腿判过的事不对 web 腿再判一遍,但配对前提相同:小程序那份死了,配对同样不成立)。
   * web 可达性挂起(种子缺席)时只按 miniapp 侧判,web 侧不猜 —— 挂起本身留痕返回。
   * 剔除逐条点名,与主腿同一要求:静默删族 = 判据输入被改而没人知道。
   */
  const webScanned = opts.webPairs ?? []
  const webKept = []
  const webUnreachable = []
  const legFile = (p, side) => (side === 'web' ? p.rn : p.miniapp)
  const sideLabel = (side) => (side === 'web' ? 'web' : '小程序')
  for (const p of webScanned) {
    const bad = []
    for (const side of ['miniapp', 'web']) {
      const reach = usedBySide[side]
      const f = legFile(p, side)
      // 该端可达性在判(未挂起)且文件内容取得到,才作"不可达"判定;否则不猜。
      if (reach && !missing.has(f) && !reach.has(f)) bad.push(side)
    }
    if (!bad.length) {
      webKept.push(p)
      continue
    }
    webUnreachable.push({
      name: p.name,
      side: bad[0],
      legs: bad.map((s) => legFile(p, s)),
      reason: bad.map((s) => `${legFile(p, s)} 从${sideLabel(s)}端入口不可达`).join(';'),
    })
  }
  // 全被剔除不再是"判据失明"(小夹具本就可能只剩一份死副本),但必须喊出来 —— 覆盖面掉了要看得见。
  const note =
    scanned.pairs.length && !kept.length
      ? `全部 ${scanned.pairs.length} 对的两端都不可达:本门这一轮对空气判定,请核种子`
      : fallbacks.length
        ? `${kept.length} 对中有 ${fallbacks.length} 对换了腿(首选层从端入口不可达,或可达候选里出口指向另一份):${fallbacks
            .map((f) => f.name)
            .join(', ')} —— 覆盖面因此比账面大,不是"存量已同值"`
        : null
  return {
    pairs: { ...scanned, pairs: kept },
    unreachable,
    undetermined: undet,
    reason: null,
    note,
    fallbacks,
    webPairs: webKept,
    webUnreachable,
    webReachSuspended: suspendedSides.length ? suspendedSides.join('; ') : null,
  }
}

const FACE_TXT = { head: 'HEAD', staged: '索引' }

/**
 * 清单按面取:`ls-tree` 不认 `--cached`(传进去是 unknown option ⇒ 整面取不到)。索引面只能走
 * `ls-files`;内容仍由 `catBatch(':path')` 取,清单与内容同面同轮。
 */
function listFace(repoRoot, face, dir) {
  const args =
    face === 'staged'
      ? ['ls-files', '--', dir]
      : ['ls-tree', '-r', '--name-only', 'HEAD', '--', dir]
  const out = gitRaw(args, repoRoot, {})
  if (out === null || out === undefined) return null
  return out
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
}

/**
 * 面 → 两端清单 + 同名配对正文。一次 cat-file --batch 同面同轮读完;任一份取不到即 Undetermined。
 * `pairAll` 是人工核对的逃生舱:退回"只要同名就配对",不做可达性剔除(默认档必做)。
 */
export function collect(
  repoRoot,
  face,
  { pairAll = false, rejected = [], rejectMap = {}, aliases = {} } = {},
) {
  /**
   * 拆对名单**按腿求**(`rejectLegs` 是那一份判据的唯一出口,这里不再判断形状)。
   * 两腿共用一张全局名单会在"只想拆 web 那份同名件"时把主腿的在册配对一起摘掉 —— 表现不是报错,
   * 而是主腿那一维静默归零(实测 LoginPopUp / UserInfoCard 在主腿有账)。
   */
  const rejFor = (leg) =>
    new Set(
      rejected.filter(
        (n) => (n in rejectMap ? rejectLegs(rejectMap[n]) : { main: true, web: true })[leg],
      ),
    )
  const rejSet = rejFor('main')
  const rejWebSet = rejFor('web')
  const lists = {}
  for (const [side, dirs] of Object.entries(SIDES)) {
    const acc = []
    for (const dir of dirs) {
      const out = listFace(repoRoot, face, dir)
      if (out === null) throw new Undetermined(`${FACE_TXT[face]}取不到目录清单 ${dir}`)
      acc.push(...out)
    }
    lists[side] = acc
  }
  /**
   * web 腿的同名配对。**复用同一个 `scan`**(pairKey、平台后缀剥离、同侧多候选的选腿四序都在
   * 它里面)—— 另写一份配对键就会与主腿漂开,而漂开的表现是"两腿各自报 0 分叉而配的不是
   * 同一件事"。`scan` 的第二参数字段名叫 `rn`,这一腿里装的是 web 文件;不改字段名是为了
   * 不牵动主腿的十几处硬编码,代价是下面读数时必须逐条点名"这是 web 腿"。
   */
  let webPairs = []
  let webRejected = []
  let webBlocked = null
  {
    const webList = []
    for (const dir of WEB_DIRS) {
      const out = listFace(repoRoot, face, dir)
      if (out === null) {
        webBlocked = `${FACE_TXT[face]}取不到 web 腿目录清单 ${dir}`
        break
      }
      webList.push(...out)
    }
    if (!webBlocked) {
      const webScan = scan(lists.miniapp, webList, {}, {})
      // 空面 ⇒ scan 判"枚举为空"。这一腿**不**因此把整道门打死:主腿(miniapp↔rn)是这门的存在理由,
      // 一个次腿量不到就 exit 2,等于让夹具仓与任何只动主腿的提交被无关的一腿挡住(恒红那一型)。
      // 代价必须用另一条补:台账里挂着 web 键而本轮整腿没产出 ⇒ 下面按"整族消失"判红,
      // 所以"删掉 web 目录让这一维安静"走不通。
      if (webScan.undetermined) webBlocked = `web 腿配对判据失明:${webScan.reason}`
      else {
        const webAll = webScan.pairs ?? []
        webPairs = webAll.filter((p) => !rejWebSet.has(p.name))
        // 被 web 腿拆掉的族必须**留名**:静默删族与"这一腿本来就配不到"在账面上长得一样,
        // 而前者是判据输入被改动 —— 与主腿的 rejected 同一条要求。
        webRejected = webAll.filter((p) => rejWebSet.has(p.name))
      }
    }
  }
  /**
   * 两遍 scan:第一遍无出口信息,只为拿到"同侧多候选"名单 —— 出口链只需为这些族按名走
   * re-export(无多候选 ⇒ 零额外 git 派生);第二遍带 prefer 重配对,选腿判据 =
   * 平台后缀 > 出口指向 > 目录序。两遍都是纯函数,构造面可证(镜像 T16 钉两处必须共用)。
   */
  const probe = scan(lists.miniapp, lists.rn, aliases)
  const exit = exitPreferMaps(repoRoot, face, probe.multiCandidates ?? [])
  let pairs = scan(lists.miniapp, lists.rn, aliases, exit.maps)
  if (pairs.undetermined) throw new Undetermined(`${pairs.reason} ⇒ 判据失明,不得记为通过`)
  /**
   * 拆对声明在**可达性剔除之前**生效:同名不同物的两个组件不该再产生任何一维读数
   * (几何、SL、IC 三维修的是同一句话"这是同一个界面元素")。但它必须留在账面上被点名,
   * 不得变成静默删族 —— 所以被拆掉的族由 main 逐条打印,且判据要求台账里不再挂它的锚点。
   */
  const rejectedHits = pairs.pairs.filter((p) => rejSet.has(p.name))
  if (rejSet.size) pairs = { ...pairs, pairs: pairs.pairs.filter((p) => !rejSet.has(p.name)) }
  let unreachable = []
  let undeterminedEdges = []
  let coverageNote = null
  let fallbacks = []
  let webUnreachableLegs = []
  let webReachNote = null
  if (pairAll) pairs = { ...pairs, pairAll: true }
  else {
    const pruned = pruneUnreachableLegs(repoRoot, face, pairs, { preferMaps: exit.maps, webPairs })
    if (pruned.reason) throw new Undetermined(`端入口可达性判据无法成立:${pruned.reason}`)
    pairs = pruned.pairs
    unreachable = pruned.unreachable
    undeterminedEdges = pruned.undetermined
    coverageNote = pruned.note ?? null
    fallbacks = pruned.fallbacks ?? []
    // web 腿剔除与主腿同一轮完成(G-978049③):剔除后的配对才是进各维读数的那一份。
    webPairs = pruned.webPairs ?? webPairs
    webUnreachableLegs = pruned.webUnreachable ?? []
    webReachNote = pruned.webReachSuspended ?? null
  }
  /**
   * web↔RN 配对(2026-11-02 立):账本 `data.evidence` 是锚点,web 路由由 page.tsx 清单反解。
   * 这一腿**advisory**:清单取不到只记 `webRnProblem`,不 throw —— 次腿失明不得把主腿一起判死
   * (与 web 腿同一条边界);推导不出的行逐条进 `webRnPending`,不按名字硬配。
   */
  let webRnPairs = []
  let webRnPending = []
  let webRnProblem = null
  {
    const webPageList = listFace(repoRoot, face, 'apps/web/app')
    const rnAll = [
      ...(listFace(repoRoot, face, 'packages/app/src') ?? []),
      ...(listFace(repoRoot, face, 'apps/mobile-rn/src') ?? []),
    ]
    // webEvidence 的取证件面:apps/web 全量 ⊕ packages/ui-react(web 设计系统的家)。
    // 清单取不到时给空集 ⇒ 带锚的行逐条进 pending(核验不了就不进读数,不猜)。
    const webEvidenceFiles = [
      ...(listFace(repoRoot, face, 'apps/web') ?? []),
      ...(listFace(repoRoot, face, 'packages/ui-react') ?? []),
    ]
    const spec = (face === 'staged' ? ':' : 'HEAD:') + WEB_RN_LEDGER_REL
    const got = catBatch(repoRoot, [spec], { maxBuffer: 1 << 24 })
    const ledgerText = got.get(spec)
    if (webPageList === null) webRnProblem = `${FACE_TXT[face]}取不到 apps/web/app 清单`
    else if (typeof ledgerText !== 'string')
      webRnProblem = `${FACE_TXT[face]}取不到 ${WEB_RN_LEDGER_REL}`
    else {
      const built = buildWebRnPairs(ledgerText, webPageList, rnAll, webEvidenceFiles)
      webRnPairs = built.pairs
      webRnPending = built.pending
      if (built.problems.length)
        webRnProblem = `${built.problems.length} 行配对账本不可解析(${built.problems
          .slice(0, 3)
          .map((x) => `${x.line}:${x.why}`)
          .join(' / ')})`
    }
  }
  const need = [
    ...new Set([
      ...pairs.pairs.flatMap((p) => [p.miniapp, p.rn]),
      ...webPairs.flatMap((p) => [p.miniapp, p.rn]),
      ...webRnPairs.flatMap((p) => [p.web, p.rn, ...(p.webEvidence ? [p.webEvidence] : [])]),
    ]),
  ]
  const text = {}
  const specs = need.map((rel) => (face === 'staged' ? ':' : 'HEAD:') + rel)
  const got = catBatch(repoRoot, specs, { maxBuffer: 1 << 28 })
  for (let i = 0; i < need.length; i++) {
    const t = got.get(specs[i])
    if (t === null || t === undefined) throw new Undetermined(`${FACE_TXT[face]}取不到 ${need[i]}`)
    text[need[i]] = t
  }
  /**
   * 同目录本地业务组件一跳取材(2026-11-01;判据消费在 specLegAudit.expand,SL 维 SectionHeader):
   * RN 把"更多+箭头"抽成同目录 MoreLink.tsx 去消费 SECTION_HEADER_* 两枚,而配对腿取材面只有
   * 腿自身源文本 ⇒ "两端同源"被读成"仅一侧引用"。这里把**配对腿显式 `./` import 的同目录
   * .tsx/.jsx/.ts 兄弟件**并进 text(单跳:不追兄弟件自己的再 import;取不到就如实缺席 ——
   * expand 找不到材料时维持原读数,方向是漏判不是误判)。其余各维全部按**配对腿**取键,
   * text 多出的兄弟键不进任何维的读数面。
   */
  {
    const allFiles = new Set([...lists.miniapp, ...lists.rn])
    const sibSpecs = new Set()
    for (const p of pairs.pairs) {
      for (const leg of [p.miniapp, p.rn]) {
        if (text[leg] === undefined) continue
        const dir = leg.replace(/[^/]*$/, '')
        for (const m of text[leg].matchAll(/from\s+['"](\.[\w./@-]*)['"]/g)) {
          const rel = m[1]
          if (/\.(css|scss|less|json|svg|png|jpg)$/i.test(rel)) continue
          const segs = []
          for (const s of `${dir}${rel.replace(/^\.\//, '')}`.split('/')) {
            if (s === '..') segs.pop()
            else if (s !== '.') segs.push(s)
          }
          const base = segs.join('/')
          for (const c of /\.[jt]sx?$/.test(base)
            ? [base]
            : [`${base}.tsx`, `${base}.jsx`, `${base}.ts`])
            if (c !== leg && allFiles.has(c) && text[c] === undefined) sibSpecs.add(c)
        }
      }
    }
    // 2026-12-31:根槽位维要沿被导入根组件追到宿主根（Drawer→AppModal、LoginPopUp→BottomPops→Sheet→AppModal、ModelConfigDialog→Sheet）。
    // 只读配对腿的兄弟件不够：@ihui/ui-native 在 packages/ 下，不在组件清单里；固定补读该包唯一入口及其根链文件，
    // 文件不存在（夹具/旧基线）时 catBatch 取不到会跳过，不改变任何旧维度读数（额外键不进其它维）。
    if (
      pairs.pairs.some((p) =>
        [p.miniapp, p.rn].some((leg) => /from\s+['"]@ihui\/ui-native['"]/.test(text[leg] ?? '')),
      )
    ) {
      for (const dep of [
        'packages/ui-native/src/index.ts',
        'packages/ui-native/src/sheet.tsx',
        'packages/ui-native/src/app-modal.tsx',
        'packages/ui-native/src/press-scale.tsx',
        'packages/ui-native/src/rn.ts',
      ])
        sibSpecs.add(dep)
    }
    if (sibSpecs.size) {
      const pre = face === 'staged' ? ':' : 'HEAD:'
      const gotS = catBatch(
        repoRoot,
        [...sibSpecs].map((rel) => pre + rel),
        { maxBuffer: 1 << 28 },
      )
      for (const rel of sibSpecs) {
        const t = gotS.get(pre + rel)
        if (t !== null && t !== undefined) text[rel] = t
      }
    }
  }
  /**
   * 组件**自己 import 的本地样式表**并入同一轮读数。不并的后果是实测到的:
   * 6 个小程序配对组件把盒档写在同名 `.css` 里,配对源只有 `.tsx` ⇒ 读成
   * "RN 有 11 档、小程序 0 档"的**测量假象**(与 §4 记过的"CSS 声明形态整面隐身"同一条洞)。
   * 只跟相对路径 import 的 `.css/.scss/.less`,不做全局 CSS 扫描 —— 把别处的档算到这个组件
   * 头上比漏读更糟。取不到的 ⇒ 并进未判定点名,不得静默当"这一侧没有档"。
   *
   * **L28828 空白②(2026-10-21 收)**:说明符的识别式从"只认副作用式 import"换成
   * `companionStyleSpecs()` 那**一份**(同时认 `import s from './x.module.css'` 的绑定式与
   * `require()/import()` 两条出口)。原写法认不到 CSS Module 那一型(它必须把类名对象绑到
   * 标识符上),于是那一侧的盒档整面隐身,而"读数口径"那一行照样打印"已并入本地样式表"——
   * 与票⑫ 修掉的是同一型失效,方向相反。
   *
   * CSS-in-JS(`styled.div\`…\``)走的是另一条:它的盒档**本来就住在组件源文本里**,
   * `readGeometry` / `radiusItemsInLine` 的 CSS 声明式提取式读得到它,所以**绝不把它再并进
   * `styles[f]`** —— 同一段文本喂两遍会把同一处档计两次,RD/RE 的计数会凭空翻倍(那是"为消红
   * 补数字"的反面:为扩面补数字)。本维对它只做两件事:① 在 `styleSources` 里如实登记"这一腿
   * 用 CSS-in-JS 写盒档,材料来自源文本本身",② 由 CS1 现算复核(见 `styleFormCensus`)。
   */
  const styles = {}
  const styleSources = {}
  const cssRefs = new Map()
  for (const f of need) {
    const specs = [...new Set(companionStyleSpecs(text[f]).map((s) => resolveRel(f, s)))].sort()
    const cssInJs = cssInJsText(text[f])
    if (specs.length || cssInJs)
      styleSources[f] = {
        specs: specs.map((rel) => ({ rel, module: isModuleStyleSpec(rel), missing: false })),
        cssInJs: cssInJs ? true : false,
      }
    if (specs.length) cssRefs.set(f, specs)
  }
  if (cssRefs.size) {
    const all = [...new Set([...cssRefs.values()].flat())]
    const pre = face === 'staged' ? ':' : 'HEAD:'
    const got2 = catBatch(
      repoRoot,
      all.map((rel) => pre + rel),
      { maxBuffer: 1 << 28 },
    )
    for (const [f, rels] of cssRefs) {
      const parts = []
      for (const rel of rels) {
        const t = got2.get(pre + rel)
        if (t === null || t === undefined) {
          undeterminedEdges.push({
            from: f,
            spec: rel,
            reason: `${FACE_TXT[face]}取不到伴生样式表`,
          })
          const row = (styleSources[f]?.specs ?? []).find((r) => r.rel === rel)
          if (row) row.missing = true
          continue
        }
        parts.push(t)
      }
      if (parts.length) styles[f] = parts.join('\n')
    }
  }
  /**
   * **盲区点名**:配对腿用到了某个类名,而它的定义不在本组件自己的样式表里 ⇒ 该元素的盒档
   * 落在全局表(`app.css` / 某页 `*.css`),本门读不到。只点名不归因(理由见 unresolvedClassNames 头注)。
   */
  /**
   * 全局样式表里**真定义过**的类名 = 这条披露的交集域。不做交集的话,属性窗口里捞到的
   * 枚举值会被当成"盲区"报出来(实测第一版报 140 个,`completed` / `read` / `check` 根本不是类名)——
   * **会喊错的披露和没有披露一样没人信。**
   * 只扫小程序端:RN 侧盒档走 StyleSheet,不存在"落在全局表"这一型。
   */
  const globalDefined = new Set()
  /** 同面取到的全局样式表正文(miniapp 一份给盲区交集域,也给下面类臂解析维用同一次取数)。 */
  const globalCssText = new Map()
  const listM = listFace(repoRoot, face, 'apps/miniapp-taro/src')
  if (listM === null)
    undeterminedEdges.push({
      from: '(清单)',
      spec: 'apps/miniapp-taro/src',
      reason: `${FACE_TXT[face]}取不到目录清单 ⇒ 盲区交集域为空,本维判不出`,
    })
  else {
    const cssG = listM.filter((x) => /\.(css|scss|less)$/i.test(x))
    const preG = face === 'staged' ? ':' : 'HEAD:'
    const gotG = catBatch(
      repoRoot,
      cssG.map((rel) => preG + rel),
      { maxBuffer: 1 << 28 },
    )
    for (const rel of cssG) {
      const t = gotG.get(preG + rel)
      if (t === null || t === undefined) continue
      globalCssText.set(rel, t)
      for (const m of t.matchAll(/\.([a-z][a-z0-9]*(?:-[a-z0-9]+)*)\s*[{,:]/gi))
        globalDefined.add(m[1])
    }
  }
  const blindClasses = []
  for (const p of pairs.pairs) {
    const f = p.miniapp
    if (text[f] === undefined) continue
    const miss = unresolvedClassNames(text[f], styles[f] ?? '', globalDefined)
    if (miss.length) blindClasses.push({ name: p.name, side: 'miniapp', file: f, classes: miss })
  }
  /**
   * ── 类臂解析维(票面 G-16(ii);本轮**只报数、不进退出码**)──────────────────
   * 上一条 `blindClasses` 只回答"定义不在本组件样式表里",于是"定义在 app.css"与
   * "这个类名谁也没定义(写错了)"在账面上长得一模一样 —— 后者是本维要报的新信号。
   *
   * 口径按票面定档(不是本轮新裁):**只有"唯一无覆盖定义 + 无条件使用"才算解析成功**;
   * 多处定义 / 带 `!important` / 选择器不是单类 / 条件取用 一律未判定、不选边
   * (状态类让同一元素有两套盒值,"哪一态才是可比对象"是缺的语义裁决,猜一个就是假同值)。
   * web / rn 侧查不到不得记成"查无定义":那两侧可能是构建期生成的工具类,本门没有可解析的
   * Tailwind 配置 ⇒ 判不出就报名,绝不折成通过。
   *
   * 取数**惰性**:只扫配对腿实际用到的类名(`classDefScan` 的第二参),不给全部 CSS 建全索引 ——
   * 上一版 10 枚出口的实现建全索引后本门从 28s 劣化到 >300s,在 pre-commit blocking 下不可用。
   */
  const classLegs = []
  {
    const seen = new Set()
    const add = (name, side, file) => {
      if (text[file] === undefined) return
      const k = `${name}|${side}|${file}`
      if (seen.has(k)) return
      seen.add(k)
      classLegs.push({ name, side, file })
    }
    for (const p of pairs.pairs ?? []) {
      add(p.name, 'miniapp', p.miniapp)
      add(p.name, 'rn', p.rn)
    }
    for (const p of webPairs ?? []) {
      add(p.name, 'miniapp', p.miniapp)
      add(p.name, 'web', p.rn)
    }
  }
  const classRefs = classLegs.map((l) => ({ ...l, refs: usedClassRefs(text[l.file]) }))
  const classWanted = new Set()
  for (const l of classRefs) for (const k of l.refs.keys()) classWanted.add(k)
  // web 样式源:只取被审面里**入库**的 css/scss/less(`ls-tree` 天然不含 .next / node_modules)。
  const cssBySide = { miniapp: globalCssText, web: new Map() }
  const listW = listFace(repoRoot, face, 'apps/web')
  if (listW === null)
    undeterminedEdges.push({
      from: '(清单)',
      spec: 'apps/web',
      reason: `${FACE_TXT[face]}取不到目录清单 ⇒ web 侧类臂解析判不出`,
    })
  else {
    const cssW = listW.filter((x) => /\.(css|scss|less)$/i.test(x))
    if (cssW.length) {
      const preW = face === 'staged' ? ':' : 'HEAD:'
      const gotW = catBatch(
        repoRoot,
        cssW.map((rel) => preW + rel),
        { maxBuffer: 1 << 28 },
      )
      for (const rel of cssW) {
        const t = gotW.get(preW + rel)
        if (t === null || t === undefined) {
          undeterminedEdges.push({
            from: '(样式表)',
            spec: rel,
            reason: `${FACE_TXT[face]}取不到 web 样式表 ⇒ 该侧类臂判不出`,
          })
          continue
        }
        cssBySide.web.set(rel, t)
      }
    }
  }
  const defsByFile = { miniapp: new Map(), web: new Map() }
  const defsByName = { miniapp: new Map(), web: new Map() }
  if (classWanted.size) {
    for (const side of ['miniapp', 'web'])
      for (const [rel, css] of cssBySide[side]) {
        const m = classDefScan(css, classWanted)
        defsByFile[side].set(rel, m)
        for (const [n, d] of m) {
          const arr = defsByName[side].get(n) ?? []
          arr.push({ rel, ...d })
          defsByName[side].set(n, arr)
        }
      }
  }
  const addDef = (map, n, d) => {
    const cur = map.get(n) ?? {
      count: 0,
      base: 0,
      parts: 0,
      important: false,
      complex: 0,
      bodies: [],
      baseBodies: [],
    }
    cur.count += d.count
    // `base` / `parts` 必须跟着合并:判定层要拿它们区分"元素自身那一档"与"伪元素部件"
    // (票 O67 的 thin-scroll)。漏合并 = 跨文件合计时 base 恒 0 ⇒ 该型永远回落到"多处定义"。
    cur.base += d.base ?? 0
    cur.parts += d.parts ?? 0
    cur.important = cur.important || d.important
    cur.complex += d.complex
    cur.bodies.push(...(d.bodies ?? []))
    cur.baseBodies.push(...(d.baseBodies ?? []))
    map.set(n, cur)
  }
  const mergeDefs = (list) => {
    const acc = {
      count: 0,
      base: 0,
      parts: 0,
      important: false,
      complex: 0,
      bodies: [],
      baseBodies: [],
    }
    for (const d of list) {
      acc.count += d.count
      acc.base += d.base ?? 0
      acc.parts += d.parts ?? 0
      acc.important = acc.important || d.important
      acc.complex += d.complex
      acc.bodies.push(...(d.bodies ?? []))
      acc.baseBodies.push(...(d.baseBodies ?? []))
    }
    return acc
  }
  /**
   * ── web 腿工具类模型(票 O67)──────────────────────────────────────────
   * web 侧写在 `className` 里的 `min-h-0` / `resize-none` 这类**由构建期按主题生成**的名字,
   * 在 `apps/web` 的 `.css` 里当然查不到定义 ⇒ 旧口径只能逐枚记"未判定"。本格把"这类名到底
   * 生成什么声明"变成可解析输入:唯一取源 = `lib/web-utility-classes.mjs`(Tailwind 编译器 +
   * 被审面的 `globals.css` 与其 `@import` 闭包),门体**不持第二份类名字典**。
   *
   * 取数口径与被审面一致:样式源一并从 `cssBySide.web`(同面同轮已读满的那批)取,
   * 闭包里在 `apps/web` 之外的令牌表另按同一面取;取不到就 `available:false` ⇒ 逐枚未判定
   * (不回落"该侧无档",也不猜一个 px)。
   */
  let webUtility = {
    available: false,
    why: '本轮没有 web 腿用到类名',
    decls: new Map(),
    missing: [],
    candidates: [],
  }
  {
    const webWantedSet = new Set()
    for (const l of classRefs)
      if (l.side === 'web') for (const k of l.refs.keys()) webWantedSet.add(k)
    if (webWantedSet.size) {
      const utilFiles = Object.fromEntries(cssBySide.web)
      const missingExtra = WEB_UTILITY_CLOSURE_EXTRA.filter(
        (rel) => typeof utilFiles[rel] !== 'string',
      )
      if (missingExtra.length) {
        const preU = face === 'staged' ? ':' : 'HEAD:'
        const gotU = catBatch(
          repoRoot,
          missingExtra.map((rel) => preU + rel),
          { maxBuffer: 1 << 26 },
        )
        for (const rel of missingExtra) {
          const t = gotU.get(preU + rel)
          if (typeof t === 'string') utilFiles[rel] = t
        }
      }
      const candidates = [...webWantedSet].sort()
      webUtility = {
        ...webUtilityDeclarations({ repoRoot, files: utilFiles, candidates }),
        candidates,
      }
    }
  }
  const classArmLegs = []
  const classArmTotals = {
    legs: 0,
    legsWithClasses: 0,
    resolved: 0,
    modeled: 0,
    undefined: 0,
    undetermined: 0,
  }
  /** 配对腿文件 → 解析成功的类臂声明体(只给几何维加读数,不改圆角维取面)。 */
  const classArmCss = {}
  for (const l of classRefs) {
    classArmTotals.legs++
    if (!l.refs.size) continue
    classArmTotals.legsWithClasses++
    const own = new Map()
    const glob = new Map()
    if (l.side === 'miniapp' || l.side === 'web') {
      const ownRels = new Set((styleSources[l.file]?.specs ?? []).map((s) => s.rel))
      for (const rel of ownRels) {
        const m = defsByFile[l.side].get(rel)
        if (!m) continue
        for (const n of l.refs.keys()) if (m.has(n)) addDef(own, n, m.get(n))
      }
      for (const n of l.refs.keys()) {
        const rest = (defsByName[l.side].get(n) ?? []).filter((e) => !ownRels.has(e.rel))
        if (rest.length) addDef(glob, n, mergeDefs(rest))
      }
    }
    const rows = classArmVerdicts(l.refs, own, glob, l.side, l.side === 'web' ? webUtility : null)
    const miss = rows.filter((r) => r.verdict === 'undefined').map((r) => r.class)
    const unk = rows.filter((r) => r.verdict === 'undetermined')
    const ok = rows.filter((r) => r.verdict === 'resolved')
    const modeled = rows.filter((r) => r.verdict === 'modeled')
    /**
     * **类臂盒档入几何**(G-16 第(ii)格):解析成功的类名,它的定义体就是该元素的盒档出处。
     * 只收小程序/web 腿 —— RN 侧盒档走 StyleSheet,className 由构建期生成(见 classArmVerdicts)。
     * `resolved` 的三条前置(唯一无覆盖定义 + 无条件使用 + 选择器恰为单类)已由判定层把过,
     * 这里不再自行判断形状;否则"哪一态才算可比对象"就会在两处各裁一次。
     */
    if (l.side === 'miniapp') {
      const bodies = []
      for (const r of ok) {
        const d = own.get(r.class) ?? glob.get(r.class)
        const body = r.body ?? d?.bodies ?? []
        if (body.length) bodies.push(...body)
      }
      if (bodies.length) classArmCss[l.file] = bodies.join('\n')
    }
    /**
     * web 腿的**新增**入几何面只收工具类模型的声明体(`source:'tailwind'`)。既有口径 ——
     * web 自己 `.css` 里解析成功的类臂体 —— 本轮不动(它一并在动就会移动 `webCounts`,
     * 那是另一票的账)。工具类模型的 px 已由 lib 归一成 `Npx`,与本腿读档口径同形。
     */
    if (l.side === 'web') {
      const bodies = ok.filter((r) => r.source === 'tailwind' && r.body).map((r) => r.body)
      if (bodies.length)
        classArmCss[l.file] = [classArmCss[l.file], ...bodies].filter(Boolean).join('\n')
    }
    classArmTotals.resolved += ok.length
    classArmTotals.modeled += modeled.length
    classArmTotals.undefined += miss.length
    classArmTotals.undetermined += unk.length
    classArmLegs.push({
      name: l.name,
      side: l.side,
      file: l.file,
      resolved: ok.length,
      modeled: modeled.map((m) => ({ class: m.class, reason: m.reason })),
      undefined: miss,
      undetermined: unk.map((u) => ({ class: u.class, reason: u.reason })),
    })
  }
  const classArm = {
    legs: classArmLegs,
    totals: classArmTotals,
    zeroReach: classWanted.size === 0,
    /**
     * web 工具类模型的**覆盖面**(票 O67):可用性、候选枚数、编译器没产出的名字。
     * 没有这三个数,"这一维对 web 腿判过了"与"模型没建起来、全被记成未判定"在账面上同形。
     */
    webUtility: {
      available: Boolean(webUtility?.available),
      why: webUtility?.why ?? null,
      candidates: webUtility?.candidates?.length ?? 0,
      resolved: webUtility?.decls?.size ?? 0,
      missing: webUtility?.missing ?? [],
    },
  }
  /**
   * 具名档表与组件正文**同面同轮**取:清单来自被审面,内容也来自被审面。
   * 取不到任何一份 ⇒ Undetermined。空表不等于"没有单源档",那是一台瞎了的尺子 ——
   * 正因如此,枚举到 0 个 spec 文件也判死(不得把"表空"读成"两端都没用单源,所以差异为 0")。
   */
  const specDir = 'packages/shared/src/ui'
  const specList = listFace(repoRoot, face, specDir)
  if (specList === null) throw new Undetermined(`${FACE_TXT[face]}取不到目录清单 ${specDir}`)
  const specFiles = specList.filter((p) => /-spec\.ts$/.test(p))
  if (!specFiles.length)
    throw new Undetermined(`${FACE_TXT[face]}在 ${specDir} 枚举到 0 个 *-spec.ts ⇒ 具名档判据失明`)
  /**
   * 几何表(`GEOMETRY_PX`)按**是否真被引用**决定缺件算不算失明:夹具可以没有它,
   * 但只要有一个配对文件写着 `rnGeometry.` / `taroGeometry.` 而表取不到,那就是判据看不见
   * 这一档 —— 与"目录清单为空却记绿"同型,必须喊死。
   */
  const geoPath = 'packages/design-tokens/src/geometry.js'
  const geoDtsPath = 'packages/design-tokens/src/geometry.d.ts'
  const geoList = listFace(repoRoot, face, 'packages/design-tokens/src')
  const hasGeo = geoList === null ? false : geoList.includes(geoPath)
  // 表在而它的类型声明不在 ⇒ 不是"没有第二份真相",而是这份真相取不到 —— 按未判定喊死,
  // 不得因为"表本身读到了"就当对账通过(那正是本维要防的那一型)。
  const hasGeoDts = geoList === null ? false : geoList.includes(geoDtsPath)
  if (hasGeo && !hasGeoDts)
    throw new Undetermined(`${FACE_TXT[face]}有 ${geoPath} 而无 ${geoDtsPath} ⇒ 几何表无从对账`)
  const radiusPath = 'packages/design-tokens/src/radius.js'
  const hasRadius = geoList === null ? false : geoList.includes(radiusPath)
  /**
   * 间距唯一源表(RN/共享屏 `rnSpacing.X` 裸成员的档值出处)。
   * 接进来的理由:不接,几何维就读不到这一族 —— 实测把 ScreenStates 族读成
   * "仅小程序 8/16/32" 的假分叉(C3/C8,2026-10-27)。
   */
  const spacingPath = 'packages/design-tokens/src/spacing.ts'
  const hasSpacing = geoList === null ? false : geoList.includes(spacingPath)
  /**
   * 字号档唯一源表(RN/共享屏 `rnType.X.size` 的档值出处,2026-11-02 Phase 3)。
   * 不接的后果与间距那条同型:几何维只认字面量 ⇒ 落档后 RN 侧整族只剩引用,读数从 80 掉到 68,
   * 于是"已经对齐"反被读成"该侧无字号档"(one-sided)。
   */
  const typographyPath = 'packages/design-tokens/src/typography.ts'
  const hasTypography = geoList === null ? false : geoList.includes(typographyPath)
  // 几何表、圆角表、间距表、字号表共用 tierPaths ⇒ 同面同轮一次读满,不另起一次 git 派生。
  const tierPaths = [
    ...specFiles,
    ...(hasGeo ? [geoPath, geoDtsPath] : []),
    ...(hasRadius ? [radiusPath] : []),
    ...(hasSpacing ? [spacingPath] : []),
    ...(hasTypography ? [typographyPath] : []),
  ]
  const tierSpecs = tierPaths.map((rel) => (face === 'staged' ? ':' : 'HEAD:') + rel)
  const tierGot = catBatch(repoRoot, tierSpecs, { maxBuffer: 1 << 26 })
  const specSources = {}
  for (let i = 0; i < tierPaths.length; i++) {
    const t = tierGot.get(tierSpecs[i])
    if (t === null || t === undefined)
      throw new Undetermined(`${FACE_TXT[face]}取不到具名档来源 ${tierPaths[i]}`)
    specSources[tierPaths[i]] = t
  }
  if (!hasGeo && need.some((rel) => /\b(?:rnGeometry|taroGeometry|GEOMETRY_PX)\./.test(text[rel])))
    throw new Undetermined(`${FACE_TXT[face]}取不到 ${geoPath},而配对组件在引用几何表 ⇒ 判据失明`)
  /** 间距表同一条失明判据(2026-10-27 与 hasSpacing 接线同批):表取不到而配对腿在引用 ⇒ 该维看不见,不得记成"两端一致"。 */
  if (
    !hasSpacing &&
    need.some((rel) =>
      /\b(?:rnSpacing|rnSpacingFor|taroSpacing|taroSpacingFor)\s*[.[]/.test(text[rel]),
    )
  )
    throw new Undetermined(
      `${FACE_TXT[face]}取不到 ${spacingPath},而配对组件在引用间距档位 ⇒ 间距维判据失明`,
    )
  /**
   * 字号表同一条失明判据(2026-11-02 Phase 3):表取不到而配对腿在引用 `rnType.X.size` ⇒
   * 字号维看不见。不得把"读不到"记成"该侧无字号档" —— 那一型在落档后会把已对齐的屏报成
   * one-sided(见 collect 里 typographyPath 的头注)。
   */
  if (!hasTypography && need.some((rel) => /\b(?:rn|taro)Type\s*[.[]/.test(text[rel])))
    throw new Undetermined(
      `${FACE_TXT[face]}取不到 ${typographyPath},而配对组件在引用字号档位 ⇒ 字号维判据失明`,
    )
  /**
   * 圆角档表同一条失明判据:表取不到而配对组件在用圆角形态 ⇒ 那一维看不见,不得把"看不见"
   * 记成"两端一致"。空表(解析失败)与缺文件同罪。
   */
  const radiusTable = hasRadius ? radiusLookup(specSources[radiusPath]) : null
  const usesRadius = (rel) => /\brounded-|rnRadius|var\(--radius|borderRadius/i.test(text[rel])
  if (!radiusTable && need.some(usesRadius))
    throw new Undetermined(
      `${FACE_TXT[face]}取不到 ${radiusPath} 或档位表解析为空,而配对组件在用圆角 ⇒ 圆角维判据失明`,
    )
  const tiers = specTiers(specSources)
  /**
   * 圆角档也挂进同一张档表(键形态与消费方 `rnRadius.<step>` / `rnRadiusFor.<role>` 同构)。
   * 取源仍是 `radiusLookup` 那一份(§0.6:不在读几何维的地方另抄一条 `RADIUS_STEPS` 正则),
   * 这里只做键名搬家。取用面在 `readGeometry`:几何键语境(非 borderRadius)下出现圆角档时,
   * 与其字面量同值计入;`borderRadius:` 仍由 RADIUS_FORM_RE 挡在外面,不与圆角维双计。
   */
  if (radiusTable)
    for (const [k, v] of Object.entries(radiusTable))
      tiers[k.startsWith('role:') ? `rnRadiusFor.${k.slice(5)}` : `rnRadius.${k}`] = v
  /**
   * **CSS 变量解值表**(2026-11-01 票 O67,与具名档**同面同轮**取,一次 catBatch 读满)。
   *
   * 判序与上面几张表逐字同形,但**两件事不同罪,不得并桶**:
   *  · `tokens.css` 取不到(或被审面把它挪走 / 解出空表)⇒ **判据失明** —— 只要配对腿正在引用
   *    长度档变量就整轮 exit 2 点名(§0.3)。这一格不喊死的后果实测过:几何维把"读不到"写成
   *    "该侧无档",凭空造出"仅 RN 档 8/10"(主腿 CategoryBar + web 腿两条 waiver 同一条洞)。
   *  · 小程序**派生态副本**取不到 ⇒ 只是"互证没做",不判失明(源才是唯一真相,副本的存续归
   *    守门 36/93),但必须在覆盖面面点名,不得读成"已互证"。
   * 为什么变量名里排除 `--radius*` / `--color*` 那一族:圆角有自己的档表(`radius.js`)与自己的
   * 失明判据(上面 `usesRadius` 那条),再算进这一条会造出"一处取值两张表都喊失明"的双口径;
   * 颜色/字重/时长本来就不是长度,不该为它们把整门判死。
   */
  const cssVarSources = {}
  {
    const cssPaths = [TOKENS_CSS_PATH, MINIAPP_TOKEN_COPY_PATH]
    const specs = cssPaths.map((rel) => (face === 'staged' ? ':' : 'HEAD:') + rel)
    const got = catBatch(repoRoot, specs, { maxBuffer: 1 << 26 })
    for (let i = 0; i < specs.length; i++) {
      const t = got.get(specs[i])
      if (t !== null && t !== undefined) cssVarSources[cssPaths[i]] = t
    }
  }
  const cssVars = cssVarTiers(cssVarSources)
  const cssVarCopyRead = Object.prototype.hasOwnProperty.call(
    cssVarSources,
    MINIAPP_TOKEN_COPY_PATH,
  )
  /** 长度档变量的取用形(`var(--spacing-*)` / `var(--text-*)` 等),排除由别的表负责的那些族。 */
  const usesCssLengthVar = (body) =>
    /var\(\s*--(?!(?:radius|color|chart|font|animate|z|shadow|ease)[\w-]*\s*[,)])/i.test(body)
  /**
   * 失明判据的**扫描面 = 几何维真在读的那一面**(配对正文 + 伴生样式表 + 类臂声明体),
   * 不是只有 .tsx:端内把档写进同名 `.css`(CategoryBar 即此例)时,只扫正文等于
   * "源不可读却一路安静" —— 与本票要治的静默型同一条洞。
   */
  const geoFaceParts = [
    ...need.map((rel) => text[rel] ?? ''),
    ...Object.values(styles ?? {}),
    ...Object.values(classArmCss ?? {}),
  ]
  const geoFaceText = geoFaceParts.join('\n')
  if (!cssVars.size && usesCssLengthVar(geoFaceText))
    throw new Undetermined(
      `${FACE_TXT[face]}取不到长度档源 ${TOKENS_CSS_PATH}(或解出的档表为空),而配对组件在引用 var(--*) ⇒ 几何维判据失明,不得把"读不到"记成"该侧无档"`,
    )
  /**
   * SL 维的两张投影表(判据语义见 specLegAudit 同一段注):
   *  · `specFnTiers` —— spec 里 `export function` 的函数体引用了哪些档。函数体按**括号配平**取整段,
   *    不用正则截到第一个 `}`(模板串/对象字面量里的 `}` 会提前截断,那正是本仓记过的自证工具失效型);
   *  · `coreExports` —— core 文件里每个导出名 → 该 core 源文本。第一跳按**导出名**认,
   *    因为两端常从 barrel `@ihui/shared/ui` 引 core 组件(小程序 BottomActionBar 即如此),
   *    按 import 说明符认会整条漏掉。列清单走本文件已 import 的 `gitRaw`
   *    (**本文件没有 `execFileSync`** —— 写成它会抛 ReferenceError,被 catch 吞成"没有 core",gate 静默零变化)。
   */
  const specFnTiers = {}
  for (const src of Object.values(specSources ?? {})) {
    const code = String(src)
    for (const m of code.matchAll(/export\s+function\s+([A-Za-z_$][\w$]*)\s*(?:<[^>]*>)?\s*\(/g)) {
      const bodyStart = code.indexOf('{', m.index + m[0].length)
      if (bodyStart < 0) continue
      let depth = 0
      let end = -1
      for (let i = bodyStart; i < code.length; i++) {
        const c = code[i]
        if (c === '{') depth += 1
        else if (c === '}') {
          depth -= 1
          if (depth === 0) {
            end = i
            break
          }
        }
      }
      if (end < 0) continue
      const body = code.slice(bodyStart, end + 1)
      const used = Object.keys(tiers).filter((n) => new RegExp(`\\b${n}\\b`).test(body))
      if (used.length) specFnTiers[m[1]] = used
    }
  }
  const coreExports = {}
  const coreMissing = []
  let coreFiles = []
  try {
    coreFiles = gitRaw(
      ['ls-tree', '-r', '--name-only', 'HEAD', '--', 'packages/shared/src/ui'],
      repoRoot,
      {
        maxBuffer: 1 << 28,
      },
    )
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => /-core\.tsx$/.test(s))
  } catch (e) {
    coreMissing.push(`packages/shared/src/ui 列不出:${e?.message ?? e}`)
    coreFiles = []
  }
  if (coreFiles.length) {
    const coreSpecs = coreFiles.map((rel) => (face === 'staged' ? ':' : 'HEAD:') + rel)
    const gotCore = catBatch(repoRoot, coreSpecs, { maxBuffer: 1 << 28 })
    coreFiles.forEach((rel, i) => {
      const got = gotCore.get(coreSpecs[i])
      if (got === null || got === undefined) {
        coreMissing.push(rel)
        return
      }
      for (const m of got.matchAll(/export\s+(?:function|const)\s+([A-Za-z_$][\w$]*)/g))
        coreExports[m[1]] = got
    })
  }
  const geoDecl = hasGeo
    ? geometryDeclCheck(specSources[geoPath], specSources[geoDtsPath])
    : { skipped: true }
  /**
   * 裸档报名(G-978049② 立案 / G-277② 落地):**两腿各算各的名单**,仍是报名、不单独构成判据,
   * 但它报的不再是"这一维看不见多少"—— 裸档自本票起已并进 `radiusItemsInLine` 的取用集合,
   * RD/RE 两维都看得见它。这里留着名单是为了让"某族的 8 是从裸档形态认来的"可追(逐条到行),
   * 而不是只能从集合差里倒推。档表取不到 DEFAULT 时 `defaultResolved:false`,
   * 由打印面如实写成"值未判定",绝不拿一个猜出来的 8 去冒充读数。
   */
  const bareRounded = {
    web: bareRoundedAudit(webPairs, text, radiusTable, 'web'),
    main: bareRoundedAudit(pairs?.pairs ?? [], text, radiusTable, 'main'),
  }
  return {
    pairs,
    webPairs,
    webRejected,
    webBlocked,
    webUnreachableLegs,
    webReachNote,
    // web↔RN 五维腿(advisory):配对、待确认清单、失明原因同批返回,打印与 --json 不另算一遍。
    webRnPairs,
    webRnPending,
    webRnProblem,
    text,
    specFnTiers,
    coreExports,
    coreMissing,
    styles,
    blindClasses,
    // 类臂解析维(G-16(ii)):与 blindClasses 分开登记 —— 前者是"读不到",后者是"解不出/查无"。
    classArm,
    // 解析成功的类臂声明体(几何维读入面):与 classArm 同一次取数,不另扫一遍样式表。
    classArmCss,
    // CS 维的登记面(自检 ㉗ 钉 `styles,` 与 `blindClasses,` 必须相邻 —— 新增键放它们后面,
    // 不是为了让锁让步,而是这两键同属"取材面",顺序本身在表达这件事)。
    styleSources,
    tiers,
    // CSS 变量解值表(长度档 → px)与"派生态互证做没做"这一格 —— 后者必须跟着走,
    // 否则"副本读不到"会在账面上长得和"已互证"一模一样。
    cssVars,
    cssVarCopyRead,
    radius: radiusTable,
    bareRounded,
    geoDecl,
    rejected: rejectedHits,
    unreachableLegs: unreachable,
    undeterminedEdges,
    coverageNote,
    fallbacks,
    exitNotes: exit.notes,
  }
}

/** 一处"看得见的差异" = 一个档值(具名常量不同值另计,同一处不双计)。 */
function diffCount(f) {
  return f.named.length + f.geometry.onlyMiniapp.length + f.geometry.onlyRn.length
}

/**
 * 圆角单独立账,**不并入 `diffCount`**:锚点若把两维合成一个数,"修掉一处几何档 + 加回一处圆角档"
 * 会净零逃逸(守门 134 扩布尔档键时新造的那条通道,同一型)。分家后各维各自只减不增。
 */
export function radiusCount(f) {
  return (f.radius?.onlyMiniapp.length ?? 0) + (f.radius?.onlyRn.length ?? 0)
}

/**
 * ── RS 根槽位维(台账 G-629)────────────────────────────────────────
 *
 * **为什么 RD 恒 0 而门对真实投诉一条都不判**:RD(与 RE)比的都是"**文件里**出现过的档集合/ 同名元素
 * 各取了哪一档",而集合相等只说明**候选档位相同**,不说明**同一个渲染元素取了同一档**。真实形态是:
 * 小程序在**组件根**声明圆角、RN 在各屏**外层 wrapper** 声明、RN 组件自身不带圆角 —— 于是屏幕上
 * 分别是 8 / 16 / 无,而门里 `[4,6,8]` 对 `[4,6,8]` ⇒ **圆角跨端维读 0**。把"文件级集合相等"当成
 * "两端同值"是**推断错误**,不是精度不够。
 *
 * 修法不是把集合判据改得更细(那只是同一型错误的另一半),而是让**层**进入判据:
 * 同名元素必须在**渲染路径上的同一个槽位**比 —— 这里取"组件体顶层 `return` 直接吐出的那个元素"。
 *
 * 三态必须分开,**不得折成一个数**(与 RE 维同一条纪律):
 *  - `anchored:false` —— `export default` 锚不到 ⇒ 槽位这一维**没看**,不当"一致"记;
 *  - `indirect:true` / `tiers:null` —— 根由子组件代渲染 / 间接 `return` / HOC 包裹 ⇒ 读不出,
 *    报"未判定",**不得记成"两端根上都无档"**(那正是本次投诉的原始读数);
 *  - `tiers` —— 锚到且直出时,根元素上的圆角 px 集合。
 */

/**
 * 字符串安全的遮罩:**引号与模板串里的括号花括号一律替换成空格**,长度不变。
 *
 * 为什么必须遮:深度走查(`{`/`}` 计数)一旦被字符串里的括号带偏,后面整个组件体的边界就找错,
 * 于是判据**跟着字符串内容漂** —— `className="don't { break"` 这种写法在真仓里不罕见,
 * 而漂一次的读数是"看起来自洽"的假分叉(与 §4"CSS 声明形态整面隐身"同族:错得安静)。
 * 模板串**连 `${…}` 内的代码一起遮**:那一段是插值表达式,不是本判据要读的静态类名串,
 * 放它进来只会让深度计数多一处可能失衡的来源。
 *
 * ⚠️ 与 `stripComments` 的分工:那个剥注释但**保留字符串内容**(方向相反会各错一次,见其头注);
 * 这个遮字符串但**同样保留换行**。两处各需要一种,不得互相替换。
 */
function maskStringsForDepth(src) {
  const s = String(src ?? '')
  let out = ''
  let i = 0
  while (i < s.length) {
    const c = s[i]
    if (c === '"' || c === "'" || c === '`') {
      const quote = c
      out += c
      i++
      while (i < s.length) {
        if (s[i] === '\\') {
          out += '  '
          i += 2
          continue
        }
        if (s[i] === quote) {
          out += quote
          i++
          break
        }
        // 换行必须留着:后面按行取材料时行号会对不上
        out += s[i] === '\n' ? '\n' : ' '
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
 * `export default` 去掉前缀后的文本里,**函数体**左花括号的偏移;读不到返回 -1。
 *
 * 为什么不能 `code.indexOf('{')`:参数是**解构形态**时(`export default function Carousel({
 * items = [] }: CarouselProps)` —— React 组件最常见的写法),第一个 `{` 是参数解构而不是函数体,
 * 深度走查在参数表收尾那一处 `}` 上立刻 `depth` 归 0 ⇒ 整族被判成"间接 return"。
 * 真仓实测代价:15 对配对**全部**落进"根槽位未判定",这一维对真仓零读数 —— 立票那一族
 * `Carousel` 正是如此(G-629:层要进判据,而判据读不到层 = "没看"与"已同层"在账面上分不开)。
 *
 * 括号配平必须在**遮罩后的文本**上做:字符串与模板串里的括号已由 `maskStringsForDepth` 抹成
 * 空格(长度不变),于是 `className="don't ( break"` 这类写法不会把配平带偏 —— 与本函数其余
 * 走查同一条前提。
 *
 * 参数表之后可能还有一段类型注解(`}: CarouselProps)` / `): JSX.Element =>`),所以取的是
 * 配平收尾之后的**第一个** `{`。类型注解里若真的内嵌对象类型(`): { a: 1 } {`),取到的是注解的
 * 花括号 —— 那一格退化成"读不到 return ⇒ 间接",方向是漏判不是误判(宁可"没看"不冒充"同层")。
 */
function bodyOffsetOf(after) {
  let from = 0
  if (/^(?:async\s+)?function\b/.test(after) || after.startsWith('(')) {
    const open = after.indexOf('(')
    if (open < 0) return -1
    const close = matchParenAt(after, open)
    if (close < 0) return -1
    from = close + 1
  } else if (/^[A-Za-z_$][\w$]*\s*=>/.test(after)) {
    const gt = after.indexOf('=>')
    if (gt < 0) return -1
    from = gt + 2
  } else if (!/^(?:async\s+)?class\b/.test(after)) return -1
  return after.indexOf('{', from)
}

/** 从 `open`(必须是 `(`)起配平到对应的 `)`;读不到返回 -1。 */
function matchParenAt(text, open) {
  let depth = 0
  for (let i = open; i < text.length; i++) {
    const c = text[i]
    if (c === '(') depth++
    else if (c === ')') {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

/**
 * 根开标签上的圆角档 —— 直读标签之外，补上“档藏在类臂 / style 键后”的两种写法：
 *  - `className={`ihui-press-card ...`}` 的静态 token → 本侧 CSS 类臂；
 *  - `style={[styles.pressCard]}` 的样式键 → 同文件 `pressCard: { … }` 声明块。
 * 只在 `opts.resolveHidden` 打开时走（目前仅 ScreenStates 多成员分支），避免无差别改动 50 对既有读数。
 */
function rootTagRadii(tagText, fullSrc, table, opts = {}) {
  const px = radiusPxInLine(tagText, table)
  if (!opts.resolveHidden) return px
  const out = [...px]
  // ① className 静态 token（模板串只取反引号内的字面段，跳过 ${…} 插值）
  for (const cm of tagText.matchAll(/className\s*=\s*(?:\{([^}]*)\}|"([^"]*)"|'([^']*)')/g)) {
    const body = cm[1] ?? cm[2] ?? cm[3] ?? ''
    for (const chunk of [...body.matchAll(/['"`]([^'"`]*)['"`]/g)].map((m) => m[1])) {
      for (const token of chunk.match(/[A-Za-z][\w-]*/g) ?? []) {
        const rule = new RegExp(`\\.${token}(?![\\w-])[^{}]*?\\{`).exec(fullSrc)
        if (!rule) continue
        const block = braceBlockAt(fullSrc, rule.index + rule[0].length - 1)
        if (!block) continue
        for (const m of block.matchAll(/border(?:-\w+)?-radius\s*:\s*([^;}\n]+)/g))
          out.push(...radiusPxInLine(`borderRadius: ${m[1]}`, table))
      }
    }
  }
  // ② style 键引用：`style={[styles.pressCard, style]}` / `style={styles.pressCard}`
  for (const sm of tagText.matchAll(/style\s*=\s*\{([^{}]*)\}/g)) {
    for (const kr of (sm[1] ?? '').matchAll(/([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)/g)) {
      const bm = new RegExp(`\\b${kr[2]}\\s*:\\s*\\{`).exec(fullSrc)
      if (!bm) continue
      const block = braceBlockAt(fullSrc, bm.index + bm[0].length - 1)
      if (!block) continue
      for (const line of block.split('\n')) out.push(...radiusPxInLine(line, table))
    }
  }
  return [...new Set(out.filter((p) => Number.isFinite(p) && p > 0))]
}

/**
 * 从 `export default` 起,取组件体顶层 `return` 直接吐出的那个元素上的圆角档(px 数组)。
 *
 * @param {string} src 组件源文本
 * @param {Record<string, number>|null} table `radiusLookup` 的档位表
 * @returns {{anchored:boolean, indirect:boolean, tiers:number[]|null}}
 */
export function rootSlotRadiiOf(src, table, name = null, hop = 0, ancestors = null, opts = {}) {
  // 注释遮罩必须**等长**(pad):下面的取材按同一套下标 slice 原文,删注释会让下标左移。
  const mat = stripComments(String(src ?? ''), true)
  const code = maskStringsForDepth(mat)
  let defAt = code.search(/\bexport\s+default\b/)
  /**
   * 只锚 `export default` 会漏掉整类文件:小程序 `components/adapters/*.taro.tsx` 下大量组件写的是
   * **具名导出**(`export function ColorfulLoader({…})`)⇒ 那一族的根槽位维"没看"。
   * 这里按**族名精确匹配**具名导出(不取"第一个 export"，那会锚到同文件里的别的组件)，
   * 归一化成下面 isFnBody 认得的三种形态；两条都找不到才如实报 anchored:false。
   */
  if (defAt < 0 && name) {
    const named = new RegExp(
      `\\bexport\\s+(?:(?:async\\s+)?function\\s+${name}\\b|const\\s+${name}\\s*=)`,
    )
    const m = named.exec(code)
    if (m) defAt = m.index
  }
  if (defAt < 0)
    return { anchored: false, indirect: false, tiers: null, rootTag: null, rootImportSrc: null }
  /**
   * `export default` 后面是什么,决定这一维**有没有得看**:
   *  - 具名/匿名函数、类、箭头函数 ⇒ 组件体在本文内,根槽位可判;
   *  - 任何**不是**上述形态的东西(`withMemo(Foo)` / `connect(…)(Foo)` / 一个裸标识符)
   *    ⇒ 组件体在别处,本文里没有"顶层 return 直接吐出的那个元素"可读。
   * 这两种都必须**如实报**,不得当成"这个组件根上没有圆角"。
   */
  let whole = code.slice(defAt)
  let after = whole
    .replace(/^\s*export\s+default\s+/, '')
    .replace(/^\s*export\s+const\s+[A-Za-z_$][\w$]*\s*=\s*/, '')
    .replace(/^\s*export\s+/, '')
  /**
   * `export default Foo;`(裸标识符)是本仓 RN 侧最常见的写法之一，而 **Foo 的定义往往就在同一文件里**
   * (`export function Foo({…})` 在上方)。旧判据在这里直接报"间接"，于是整族的根槽位永远没看 ——
   * ColorfulLoader 就是这么从"锚不到"变成"读不出"的。这里把锚点**改到同文件里那个定义上**；
   * 跟不到(定义真在别处 / HOC 包裹)才如实报 indirect，绝不退化成"根上没有档"。
   *
   * 语句级裸标识符(2026-11-01):旧式要求 `export default` 之后的**全部剩余文本** trim 后恰好是
   * 这一个标识符(`\s*$` 收尾),而本仓同样常见的是"export default 在文件中部、后面还有数百行
   * 子组件定义"(ModelConfigDialog.tsx RN 侧 :478 实测)—— 那种写法旧式必落 indirect,整族再一次
   * "没看"。收窄成**语句级**:`export default` 后紧跟的一个标识符、可选分号,到行尾为止即命中;
   * HOC(`withMemo(Foo)`)、成员访问(`Foo.bar`)、跨行续写仍落 indirect(方向是漏判不是误判)。
   */
  const bareId = /^([A-Za-z_$][\w$]*)\s*;?(?=\s*(?:\n|$))/.exec(after)
  if (
    bareId &&
    !/^(?:async\s+)?(?:function\b|class\b|\(\s*[^)]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)/.test(
      after.trim(),
    )
  ) {
    const nm = bareId[1]
    const dm = new RegExp(
      `\\b(?:export\\s+)?(?:async\\s+)?function\\s+${nm}\\b|\\b(?:export\\s+)?const\\s+${nm}\\s*=`,
    ).exec(code)
    if (dm && dm.index !== defAt) {
      // whole 必须是**未剥离**的切片：下面的 bodyOpen 靠 `whole.length - after.length`
      // 还原"剥掉了多少个字符"，两边不同源就会整体偏移(每字符 1 位的错位，读出来是隔壁一行的档)。
      defAt = dm.index
      whole = code.slice(dm.index)
      after = whole
        .replace(/^\s*export\s+const\s+[A-Za-z_$][\w$]*\s*=\s*/, '')
        .replace(/^\s*(?:export\s+)?(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=\s*/, '')
        .replace(/^\s*export\s+/, '')
    }
  }
  const isFnBody =
    /^(?:async\s+)?(?:function\b|class\b|\(\s*[^)]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)/.test(after)
  const bodyOpen = isFnBody ? defAt + (whole.length - after.length) + bodyOffsetOf(after) : -1
  if (bodyOpen < 0) return { anchored: true, indirect: true, tiers: null }
  // 组件体顶层 return:只在**函数体第一层**找,嵌套函数/回调里的 return 不是根槽位。
  const body = code.slice(bodyOpen)
  /**
   * 表达式起点(绝对下标):跳过空白与**可选的一层**圆括号。
   * `return (\n <View …> )` 与 `return <View …>` 都算"直接吐出根元素"。
   */
  const exprStartOf = (from) => {
    let j = from
    while (j < code.length && /\s/.test(code[j])) j++
    if (code[j] === '(') {
      j++
      while (j < code.length && /\s/.test(code[j])) j++
    }
    return j
  }
  let depth = 0
  /**
   * ⚠️ 取的是**第一个直接吐 JSX 的**顶层 return，不是"第一个 return"：
   * `if (!visible) return null` 这类卫语句在组件体里排在校显 return 之前(真仓
   * `ColorfulLoader` 两端都是这个写法)，旧写法在这里就把整族读成"根槽位读不出" ——
   * 报的是"没看出根在哪"，真相是"看错了地方"。`return cond ? <A/> : <B/>` 仍算读不出
   * (根不唯一)，与旧判据一致。
   */
  let exprAt = -1
  for (let i = 0; i < body.length; i++) {
    const c = body[i]
    if (c === '{') depth++
    else if (c === '}') {
      depth--
      if (depth === 0) break
    } else if (
      depth === 1 &&
      c === 'r' &&
      body.startsWith('return', i) &&
      !/[\w$]/.test(body[i - 1] ?? '') &&
      // 语句起始(2026-11-01):同一行 `return` 之前的非空白字符只许是 `{`(函数体开括号与
      // return 同行,或上一语句以 `;` 收尾)或没有 —— 无花括号分支
      // `if (variant==='selecter') return <ModelSelecterDialog/>` 的**分支根**不是本组件的
      // 默认根,旧判据把它读成根槽位,变体分发器(ModelConfigDialog RN :473)整族读错根。
      // `if (x) return null` 这类卫语句原本就因 `null` 非 `<` 而跳过,现在连"分支里恰好
      // 吐 JSX"的形态也一并排除;行前缀以 `)` 结尾的 ASI 形态宁落 indirect 不猜(漏判非误判)。
      /(?:^|[{;])[ \t]*$/.test(body.slice(body.lastIndexOf('\n', i) + 1, i))
    )
      if (!/[\w$]/.test(body[i + 6] ?? '')) {
        const cand = exprStartOf(bodyOpen + i + 6)
        if (code[cand] === '<') {
          exprAt = cand
          break
        }
      }
  }
  if (exprAt < 0) return { anchored: true, indirect: true, tiers: null }
  /**
   * `return` 的表达式:只认**直接吐一个元素**的形态 —— 可选的一层圆括号,紧跟 `<`。
   * 其余(`return null` / `return cond ? <A/> : <B/>` / `return renderList()` / `return <Foo />` 里
   * `Foo` 是**别的组件**)都是"根槽位读不出":根由子组件代渲染或间接产出。
   *
   * ⚠️ `return <Foo />` 这一格是本维最要紧的分辨点:小程序侧把圆角声明在**组件根**、RN 侧声明在
   * **外层 wrapper**,若把"根是自组件"读成"根上无档",本维就会把那次投诉原样再判一次绿。
   */
  /**
   * 表达式起点(相对 `code` 的绝对下标)。`body` 是 `code.slice(bodyOpen)`,所以
   * `body` 里的下标要加回 `bodyOpen` 才回到 `code` 坐标 —— 这一处换算只做一次,
   * 下面取材与定位共用同一个 `exprAt`(两处各算一遍必漂,而漂开的表现是"取材取到隔壁一行的档")。
   *
   * ⚠️ `maskStringsForDepth` **长度不变**,所以 `code` 的下标可以直接用来切原文 —— 这是
   * "深度定位在遮罩上做、取材在原文上做"能成立的前提;哪天遮罩改成变长输出,这一格立刻失效。
   */
  // `exprAt` 已由上面的扫描定在"直接吐出的那个 `<`"上：这里不再二次换算下标
  // (两处各算一遍必漂，漂开的表现是"取材取到隔壁一行的档")。
  /**
   * 根元素的**开标签**到 `>` / `/>` 为止 —— 子树上的档**不属于根槽位**(那正是 RD 的读数面;
   * 把子树也算进来,本维就会退化成 RD 加一个"根"字样,恰好复现它要修的那个推断错误)。
   */
  const tagEnd = findJsxOpenTagEnd(code, exprAt)
  if (tagEnd < 0) return { anchored: true, indirect: true, tiers: null }
  /**
   * 2026-12-31:根是 JSX 片段 `<>…</>` 时没有自己的盒，更没有根槽位圆角可读（BottomFadeMask RN、
   * GlobalFloatBox 小程序都是这型）。片段是确定性的"根上无档"，不是"没看"；按 [] 记，
   * 与另一侧直接根元素读出的 [] 对账，避免整族卡在未判定。
   */
  const openTagHead = code.slice(exprAt, tagEnd + 1)
  if (openTagHead === '<>' || /^<\s*(?:React\.)?Fragment(?:\s|>|\/)/.test(openTagHead)) {
    return {
      anchored: true,
      indirect: false,
      tiers: [],
      rootTag: 'Fragment',
      rootTagText: openTagHead,
      rootImportSrc: null,
    }
  }
  const tagName = /^<\s*([A-Za-z_$][\w$.]*)/.exec(code.slice(exprAt, tagEnd))?.[1] ?? ''
  if (!tagName) return { anchored: true, indirect: true, tiers: null }
  /**
   * 根元素是**本地定义的组件**(`function Foo(){…}` 且顶层 return 吐 `<Foo />`,或 `const Foo=…`)
   * ⇒ 真正渲染出来的那个盒在它的定义里。本地定义**追一跳**(2026-10-31,G-629 后续):同文件
   * 的委托/复用层(`export default function X(){ return <XNew/> }` + `function XNew(){…}`)与
   * 多模式分派(`return <SimpleButtonBar/>`)是本仓正当架构形态,旧判据在这里一概报"间接",
   * 于是 BottomActionBar/UserInfoCard 等 RN 腿整族"没看"。合成文本 = 原 import 区 + `export default `
   * + 从定义起的切片,递归自调(hop 限深防环);追到的根若仍是业务 import 组件 ⇒ 合成文本里
   * 的 import 区照旧生效,不会把代渲染误判成宿主根。追不动(无定义/HOC 包裹/超深)才如实报
   * indirect,绝不退化成"根上没有档"。
   */
  // ancestors = 追跳链上已见过的本地组件名(含锚名)。切片合成文本丢掉了祖先定义,
  // 链上名字若不补判,循环委托(C↔D)会把对侧误判成宿主根(2026-10-31 T32b 反例)。
  const known = new Set([...(ancestors ?? []), ...(name ? [name] : [])])
  if (isLocallyDeclaredComponent(code, tagName, src) || known.has(tagName)) {
    if (hop >= 2)
      return {
        anchored: true,
        indirect: true,
        tiers: null,
        rootTag: tagName,
        rootImportSrc: importSourceOf(src, tagName),
      }
    const dm = new RegExp(
      `\\b(?:export\\s+)?(?:async\\s+)?function\\s+${tagName}\\b|\\b(?:export\\s+)?const\\s+${tagName}\\s*=`,
    ).exec(code)
    if (!dm) {
      const rootImportSrc = importSourceOf(src, tagName)
      const callTagText = mat.slice(exprAt, tagEnd + 1)
      /**
       * 2026-12-31:调用点给被导入组件根传了圆角样式键时（ScreenStates#PressableCard 的
       * `<PressScale style={[styles.pressCard, style]}>`），根盒圆角定义在**调用点**而不是
       * 被导入组件内部。只在 opts.resolveImportedRoot 打开时读取调用点自身样式，保留旧自检
       * 「业务 import 根一律间接」的无 opts 语义（KX 反例仍绿）。
       */
      if (opts.resolveImportedRoot && table) {
        const ownPx = rootTagRadii(callTagText, mat, table, opts).filter(
          (p) => Number.isFinite(p) && p > 0,
        )
        if (ownPx.length)
          return {
            anchored: true,
            indirect: false,
            tiers: [...new Set(ownPx)].sort((x, y) => x - y),
            rootTag: tagName,
            rootTagText: callTagText,
            rootImportSrc,
          }
      }
      return {
        anchored: true,
        indirect: true,
        tiers: null,
        rootTag: tagName,
        rootImportSrc,
        rootTagText: callTagText,
      }
    }
    // **matchAll** 不是 match:`.match(/g/)` 返回字符串数组,m[0]/m[2] 会退化成**字符索引**
    // (实测 import 区被拼成 "i\ni"),必须用 matchAll 拿捕获组。
    const importBlock = [...stripComments(String(src ?? '')).matchAll(IMPORT_STMT_RE)]
      .filter((m) => !/^[.]/.test(m[2]) || m[2].includes('/'))
      .map((m) => m[0])
      .join('\n')
    // 切片必须取 **mat**(字符串完整、注释遮空格且与 code 等长下标):dm.index 是遮罩面下标,
    // 而取材走原文 —— 用遮罩后的 code 切片会把定义里的 className="rounded-*" 抹成空格,取材失明。
    const synthetic = `${importBlock}\nexport default ${mat.slice(dm.index).replace(/^\s*export\s+/, '')}`
    return rootSlotRadiiOf(synthetic, table, tagName, hop + 1, [...known], opts)
  }
  const rootImportSrc = importSourceOf(src, tagName)
  if (!table)
    return { anchored: true, indirect: false, tiers: null, rootTag: tagName, rootImportSrc }
  /**
   * 取材走**未遮字符串的原文**(`mat`:字符串完整、注释遮成空格且与 `code` 等长下标):圆角档就写在
   * `className="rounded-lg"` 的**引号内**,用遮罩后的文本读会把它抹成空格(判据失明);而用删除式
   * 剥注释的原文按下标取,又会被注释块挪位(取到隔壁材料)。深度定位在遮罩上做、取材在等长
   * 原文上做,两步的分工是这一格能同时满足"字符串安全"与"读到真档"的原因。
   */
  const tagText = mat.slice(exprAt, tagEnd + 1)
  let pxs = rootTagRadii(tagText, mat, table, opts)
  /**
   * `Animated.View` 只承载 transform、真正圆角盒在唯一子元素 `Pressable` 上时，根槽位应落到
   * 那个可视子元素，而不是动画壳。只跟一层、只在 opts.followAnimatedWrapper 打开时走。
   */
  if (
    opts.followAnimatedWrapper &&
    !pxs.length &&
    /^Animated\./.test(tagName) &&
    /transform/.test(tagText)
  ) {
    const rest = code.slice(tagEnd + 1)
    const childAt = rest.search(/<\s*(?!\/)/)
    if (childAt >= 0 && rest.slice(0, childAt).trim() === '') {
      const abs = tagEnd + 1 + childAt
      const childEnd = findJsxOpenTagEnd(code, abs)
      if (childEnd > abs) pxs = rootTagRadii(mat.slice(abs, childEnd + 1), mat, table, opts)
    }
  }
  return {
    anchored: true,
    indirect: false,
    tiers: [...new Set(pxs.filter((p) => Number.isFinite(p) && p > 0))].sort((a, b) => a - b),
    rootTag: tagName,
    // 根元素**开标签原文**:多成员分支要用它探测"圆角是否藏在类名/样式键后"(rootRefMayHideRadius)。
    rootTagText: tagText,
    rootImportSrc: importSourceOf(src, tagName),
  }
}

/**
 * 从 `from` 起的 JSX **开标签**末尾下标(`>` 或 `/>`),读不到返回 -1。
 * 花括号属性(`style={{ … }}`)内部的花括号必须配平,否则属性里的 `>` 会把标签提前截断。
 */
function findJsxOpenTagEnd(code, from) {
  let depth = 0
  for (let i = from; i < code.length; i++) {
    const c = code[i]
    if (c === '{') depth++
    else if (c === '}') depth--
    else if (c === '>' && depth <= 0) return i
  }
  return -1
}

/**
 * 这个标签名是不是**本文件里定义/声明**或"从业务文件 import 进来的代渲染组件"
 * (而不是宿主元素)。
 *
 * 只认两种声明形态(`function Foo` / `class Foo` / `const Foo =`)—— 只有它们能构成
 * "根由子组件代渲染"。
 *
 * ⚠️ **平台库 import 的是宿主元素,不是代渲染组件**(2026-10-11 修,G-629 阳性对照逼出来的):
 * `import { View } from '@tarojs/components'` / `import { View } from 'react-native'` 落在旧写法的
 * import 分支里,于是真仓每一支组件(它们全都 import 宿主元素)都被判成"根由子组件代渲染",
 * RS 整维对真仓**零读数**(15 对全部"未判定")。这与本维自己的说明相抵:"宿主元素不在本地声明
 * 表里 ⇒ 就是根槽位本身" —— 平台包名就是那条边界:react-native* / @tarojs/components 出来的
 * 名字是**屏幕上的那个盒子本身**,读它的根槽位才是读层;业务文件 import 进来的名字才由别处渲染。
 * 分界住在包名上而不是名字表上:名字表要跟着平台维护,而"哪个包是平台"一句话说得清。
 *
 * ⚠️ import 分支必须在**未遮字符串的原文**上做:`maskStringsForDepth` 保留引号、把内容抹成
 * 空格,于是 `'@tarojs/components'` 在遮罩里成了 `'   …   '` —— 捕获回来的是空白,包名永远
 * 匹配不上宿主表,上面那条边界等于白画(实测:平台 import 仍被判成代渲染)。声明形态判断
 * 用遮罩文本(要吃花括号配平),包名判断吃原文(包名就住在字符串里),两边各取所需。
 *
 * ⚠️ import 必须**逐条语句**匹配:`import\s[^;]*\bTag\b[^;]*from` 在本仓(no-semicolon 风格)
 * 会跨语句 —— 真仓实测它把首条 `import { useTt } from '@/i18n'` 与第 6 行的 `View` 缠在一起,
 * 再贪婪吃到最后一个 `from '@/utils/rpx'`,捕获到的包名张冠李戴 ⇒ 宿主判定恒 false。
 * 这里改用「从 `import` 起、条款里不许出现引号/分号、到最近一个 `from '…'` 为止」的逐条式:
 * 条款含引号即越界(有引号说明撞上了副作用 import `import './x.css'`),天然不跨语句。
 */
const HOST_PKG_RE = /^(?:react-native(?:$|-)|@tarojs\/components(?:$|\/))/
const IMPORT_STMT_RE = /\bimport\s+(?!type\b)([^'";]*?)\s+from\s*['"]([^'"]+)['"]/g
function isLocallyDeclaredComponent(code, tagName, raw) {
  const decl = new RegExp(
    `(?:^|[\\s;{(])(?:export\\s+default\\s+|export\\s+)?(?:async\\s+)?(?:function\\s+${tagName}\\b|class\\s+${tagName}\\b|(?:const|let|var)\\s+${tagName}\\s*=)`,
    'm',
  )
  if (decl.test(code)) return true
  // 条款里的名字必须是**整词**命中:`View` 不得被 `ViewGroup` 这类子串骗过。
  const bound = new RegExp(`(?:^|[\\s,{])${tagName}(?![\\w$])`)
  for (const m of stripComments(String(raw ?? code)).matchAll(IMPORT_STMT_RE))
    if (bound.test(m[1])) return !HOST_PKG_RE.test(m[2])
  return false
}

/**
 * 根 tagName 的 import 来源说明符(找不到 ⇒ null)。与 isLocallyDeclaredComponent 的
 * import 分支同一套"整词命中"纪律:`View` 不得被 `ViewGroup` 骗过。用途有二:
 * ① 追跳后把"根由谁代渲染"带回读数(rootTag/rootImportSrc);② 消费层判"两端根是同一个
 * 跨端共享核心"(import 说明符逐字相同且非相对路径 ⇒ 同一物理文件 ⇒ 根档按构造一致)。
 */
function importSourceOf(raw, tagName) {
  const bound = new RegExp(`(?:^|[\\s,{])${tagName}(?![\\w$])`)
  for (const m of stripComments(String(raw ?? '')).matchAll(IMPORT_STMT_RE))
    if (bound.test(m[1])) return m[2]
  return null
}

/** 源文本里 `export function`(含 async)的导出名 —— 多成员镜像模块的成员名单。 */
function exportedFnNames(src) {
  return [
    ...stripComments(String(src ?? ''), true).matchAll(
      /\bexport\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/g,
    ),
  ].map((m) => m[1])
}

/** 从 `open`(必须是 `{`)起配平取整块;读不到返回 null。 */
function braceBlockAt(src, open) {
  let depth = 0
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++
    else if (src[i] === '}') {
      depth--
      if (depth === 0) return src.slice(open, i + 1)
    }
  }
  return null
}

/**
 * 根开标签上的 className/style 引用,是否可能把圆角档藏在本维**读不到**的地方 ——
 * RS 只读根元素**开标签**(:3213),类臂里的 `border-radius: var(--radius-lg)`、StyleSheet 键里的
 * `borderRadius: rnRadius.lg` 都在标签文本之外;把"两侧都读到 []"直接当"两端根上都无档",
 * 正是 :3200 警告的那型假绿。这里只回答**有没有得看**,不做取值:
 *  - 解得到且确无 radius ⇒ false(`[]` 是真值);
 *  - 解不到(样式键查无声明块 / 裸透传 `style={style}` / className 无字面量 token)⇒ 如实 true。
 * 类名字面量里的 Tailwind `rounded-*` 已由 radiusPxInLine 在开标签上读过,这里只探自定义类臂与样式键。
 */
function rootRefMayHideRadius(res, fullSrc) {
  const tag = res.rootTagText ?? ''
  if (!/(?:className|style)\s*=/.test(tag)) return false
  // ① className 字面量 token → 本侧样式表(含伴生 css,withLocalStyles 已并入)里的类臂
  for (const cm of tag.matchAll(/className\s*=\s*(\{[^}]*\}|"[^"]*"|'[^']*')/g)) {
    const toks = [...cm[1].matchAll(/['"]([A-Za-z][\w-]*)['"]/g)].map((m) => m[1])
    if (!toks.length) return true // className={expr} 无字面量可解 ⇒ 没看
    for (const t of toks) {
      const rm = new RegExp(`\\.${t}(?![\\w-])[^{}]*?\\{`).exec(fullSrc)
      if (!rm) continue // 不是本侧样式表里的类 ⇒ 无藏档处
      if (/border-radius/.test(braceBlockAt(fullSrc, rm.index + rm[0].length - 1) ?? ''))
        return true
    }
  }
  // ② 非内联 style 引用:样式键 `X.key` 解本文声明块;裸标识符透传解不到 ⇒ 没看。
  // 内联 `style={{…}}` 的档就写在开标签文本里,radiusPxInLine 已读过,不再探。
  if (/style=\{[^{]/.test(tag)) {
    const sm = /style=\{([^{}]*)\}/.exec(tag)
    if (!sm) return true // 形态解不开(嵌套对象/数组套对象等) ⇒ 没看
    const keyRefs = [...sm[1].matchAll(/([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)/g)]
    if (!keyRefs.length) return true // 裸透传,来源不在本文 ⇒ 没看
    for (const kr of keyRefs) {
      const bm = new RegExp(`\\b${kr[2]}\\s*:\\s*\\{`).exec(fullSrc)
      const block = bm ? braceBlockAt(fullSrc, bm.index + bm[0].length - 1) : null
      if (!block || /(?:borderRadius|rounded[-\w]*)/.test(block)) return true
    }
  }
  return false
}

/**
 * 2026-12-31:根槽位跨文件追根的最小解析器（只在 rootSlotAudit 打开 resolveImportedRoot 时用）。
 * 目前只需覆盖两类真实形态：
 *  ① 端内相对导入的根组件（Drawer→./common/AppModal→@ihui/ui-native、LoginPopUp→./BottomPops→Sheet）；
 *  ② 包入口 @ihui/ui-native 的桶文件（index → sheet / app-modal），以及它唯一的宿主入口 rn.ts。
 * 找不到就不下结论（返回 null，维持"未判定"），绝不把解析失败当成"根上无档"。
 */
const ROOT_SLOT_PKG_ENTRIES = { '@ihui/ui-native': 'packages/ui-native/src/index.ts' }
const ROOT_SLOT_HOST_ADAPTERS = new Set(['packages/ui-native/src/rn.ts'])
function rootSlotModuleFile(fromFile, spec, text) {
  if (HOST_PKG_RE.test(spec)) return { kind: 'host', path: null }
  if (Object.prototype.hasOwnProperty.call(ROOT_SLOT_PKG_ENTRIES, spec)) {
    const p = ROOT_SLOT_PKG_ENTRIES[spec]
    return typeof text[p] === 'string' ? { kind: 'file', path: p } : null
  }
  if (!spec.startsWith('.')) return null
  const dir = String(fromFile).replace(/[^/]*$/, '')
  const segs = []
  for (const s of `${dir}${spec}`.split('/')) {
    if (s === '..') segs.pop()
    else if (s !== '.') segs.push(s)
  }
  const base = segs.join('/')
  const cands = /\.[jt]sx?$/.test(base)
    ? [base]
    : [
        `${base}.tsx`,
        `${base}.ts`,
        `${base}.jsx`,
        `${base}.js`,
        `${base}/index.tsx`,
        `${base}/index.ts`,
      ]
  for (const c of cands) if (typeof text[c] === 'string') return { kind: 'file', path: c }
  return null
}
function rootSlotImportedBindingName(src, localTag, spec) {
  const raw = stripComments(String(src ?? ''), true)
  for (const m of raw.matchAll(IMPORT_STMT_RE)) {
    if (m[2] !== spec) continue
    const clause = m[1]
    const d = /^\s*([A-Za-z_$][\w$]*)\s*(?:,|$)/.exec(clause)
    if (d && d[1] === localTag) return 'default'
    const brace = /\{([^}]*)\}/.exec(clause)
    if (!brace) continue
    for (const part of brace[1].split(',')) {
      const bits = part.trim().split(/\s+as\s+/)
      const orig = bits[0].trim()
      const alias = (bits[1] ?? bits[0]).trim()
      if (orig && alias === localTag) return orig
    }
  }
  return null
}
function resolveRootSlotExport(text, path, exportName, depth = 0, seen = new Set()) {
  if (depth > 10) return null
  const key = `${path}#${exportName}`
  if (seen.has(key)) return null
  seen.add(key)
  if (ROOT_SLOT_HOST_ADAPTERS.has(path)) return { kind: 'host', path }
  const src = text[path]
  if (typeof src !== 'string') return null
  const code = stripComments(src, true)
  if (exportName === 'default') {
    if (/\bexport\s+default\s+/.test(code)) return { kind: 'definition', path, name: null }
  } else {
    const decl = new RegExp(
      `\\bexport\\s+(?:async\\s+)?(?:function\\s+${exportName}\\b|class\\s+${exportName}\\b|(?:const|let|var)\\s+${exportName}\\s*=)`,
    )
    if (decl.test(code)) return { kind: 'definition', path, name: exportName }
  }
  for (const m of code.matchAll(/export\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g)) {
    for (const part of m[1].split(',')) {
      const bits = part.trim().split(/\s+as\s+/)
      const orig = bits[0].trim()
      const alias = (bits[1] ?? bits[0]).trim()
      if (!orig || alias !== exportName) continue
      const mod = rootSlotModuleFile(path, m[2], text)
      if (!mod) return null
      if (mod.kind === 'host') return { kind: 'host', path: null }
      return resolveRootSlotExport(text, mod.path, orig, depth + 1, seen)
    }
  }
  for (const m of code.matchAll(/export\s*\*\s*from\s*['"]([^'"]+)['"]/g)) {
    const mod = rootSlotModuleFile(path, m[1], text)
    if (!mod) continue
    if (mod.kind === 'host') return { kind: 'host', path: null }
    const found = resolveRootSlotExport(text, mod.path, exportName, depth + 1, seen)
    if (found) return found
  }
  return null
}

/**
 * RS 逐对比对:两端**根槽位**上的圆角档是否逐字相同。
 *
 * 三态与 `rootSlotRadiiOf` 一一对应,**在配对层就要分开** ——
 * "没看"(锚不到)与"读不出"(间接 return)若在这里被折成 `tiers:[]`,退化的正是本维要修的那个推断:
 * `[] 对 []` 会被读成"两端根上都无档,一致",而真相是"这一维没看"。
 *
 * @returns {{findings:{name:string,miniapp:number[],rn:number[]}[], undetermined:{name:string,why:string}[]}}
 */
export function rootSlotAudit(pairs, text, table, styles = {}) {
  const findings = []
  const undetermined = []
  const aliasCore = []
  /**
   * 锚名两次尝试:先按**族名**，再按**该文件自己的组件名**(文件 stem)。
   * 为什么必须有第二次:ALIAS 跨名配对的成立前提就是"两端文件名不同"(CategoryBar.tsx ↔ CategoryInlineBar.tsx)，
   * 而上一枚修好的具名导出锚定只认族名 ⇒ 配对层认得出的这一族，RS 这一维又"没看"了 ——
   * 判据必须覆盖它自己产出的那种配对形态，否则别名腿永远在报告里显示为未判定。
   * 刻意只在**第一次锚不到**才试第二次，且第二次用的是 stem 而不是"文件里第一个 export"。
   */
  const radiiResolved = (src, file, name, opts = { resolveImportedRoot: true }) => {
    const seen = new Set()
    let curSrc = src
    let curFile = file
    let curName = name
    for (let depth = 0; depth < 10; depth++) {
      const res = rootSlotRadiiOf(curSrc, table, curName, 0, null, opts)
      if (
        !(
          opts.resolveImportedRoot &&
          res.anchored &&
          res.indirect &&
          res.tiers === null &&
          res.rootTag &&
          res.rootImportSrc
        )
      )
        return res
      const importedName = rootSlotImportedBindingName(curSrc, res.rootTag, res.rootImportSrc)
      if (!importedName) return res
      const mod = rootSlotModuleFile(curFile, res.rootImportSrc, text)
      if (!mod) return res
      if (mod.kind === 'host')
        return {
          anchored: true,
          indirect: false,
          tiers: [],
          rootTag: res.rootTag,
          rootTagText: res.rootTagText ?? '',
          rootImportSrc: res.rootImportSrc,
        }
      const key = `${mod.path}#${importedName}`
      if (seen.has(key)) return res
      seen.add(key)
      const target = resolveRootSlotExport(text, mod.path, importedName)
      if (!target) return res
      if (target.kind === 'host')
        return {
          anchored: true,
          indirect: false,
          tiers: [],
          rootTag: res.rootTag,
          rootTagText: res.rootTagText ?? '',
          rootImportSrc: res.rootImportSrc,
        }
      curFile = target.path
      curSrc = text[target.path]
      curName = target.name === 'default' ? null : target.name
    }
    return { anchored: true, indirect: true, tiers: null }
  }
  const anchor = (src, file, familyName) => {
    const first = radiiResolved(src, file, familyName)
    if (first.anchored) return first
    // stem 用 baseName():平台后缀必须随扩展名一起去("ScreenStates.taro.tsx" 的 stem 是
    // "ScreenStates",不是手工剥 .tsx 得到的 "ScreenStates.taro" —— 那个名字永远锚不中)。
    const stem = baseName(String(file))
    return stem === familyName ? first : radiiResolved(src, file, stem)
  }
  for (const p of pairs?.pairs ?? []) {
    const a = withLocalStyles(text, styles, p.miniapp)
    const b = withLocalStyles(text, styles, p.rn)
    if (a === undefined || b === undefined) continue
    const ra = anchor(a, p.miniapp, p.name)
    const rb = anchor(b, p.rn, p.name)
    if (!ra.anchored || !rb.anchored) {
      /**
       * 多成员镜像模块分支(2026-11-01,ScreenStates):文件里没有名为族名/stem 的组件,而是
       * 两端各导出 ScreenSkeleton/EmptyState/ErrorState/PressableCard 一组镜像成员 —— 族级
       * 锚定粒度(文件级)与结构(模块级多根)不匹配 ⇒ 整族"没看"。取两端 `export function`
       * 名的**交集**逐成员跑 rootSlotRadiiOf,按 `族#成员` 记账(读数与未判定都逐成员点名);
       * 交集为空才维持整族未判定。
       */
      const members = exportedFnNames(a).filter((n) => exportedFnNames(b).includes(n))
      if (members.length) {
        for (const m of members) {
          const key = `${p.name}#${m}`
          const ma = radiiResolved(a, p.miniapp, m, {
            resolveHidden: true,
            followAnimatedWrapper: true,
            resolveImportedRoot: true,
          })
          const mb = radiiResolved(b, p.rn, m, {
            resolveHidden: true,
            followAnimatedWrapper: true,
            resolveImportedRoot: true,
          })
          if (!ma.anchored || !mb.anchored) {
            undetermined.push({
              name: key,
              why: `成员导出锚不到(${!ma.anchored ? 'miniapp' : 'rn'}侧)⇒ 成员根槽位这一维没看,不当"一致"记`,
            })
            continue
          }
          if (ma.tiers === null || mb.tiers === null) {
            undetermined.push({
              name: key,
              why: '成员根槽位读不出(间接 return / HOC 包裹 / 根由子组件代渲染)⇒ 未判定,不得记成"两端根上都无档"',
            })
            continue
          }
          if (!ma.tiers.length && !mb.tiers.length) {
            // 两侧都读到 [] ≠ "两端根上都无档":圆角可能藏在类名/样式键后(RS 只读根元素开标签)。
            // 有这种引用时如实记"没看";确无引用才按 :3419 零判据跳过。
            if (rootRefMayHideRadius(ma, a) || rootRefMayHideRadius(mb, b)) {
              undetermined.push({
                name: key,
                why: '根档在类名/样式键后 ⇒ 这一格没看,不当"一致"记(:3200 警告的那型假绿)',
              })
            }
            continue
          }
          if (String(ma.tiers) === String(mb.tiers)) continue
          findings.push({ name: key, miniapp: ma.tiers, rn: mb.tiers })
        }
        continue
      }
      undetermined.push({
        name: p.name,
        why: `导出锚不到(${!ra.anchored ? 'miniapp' : 'rn'}侧既无 export default，也没有与族名或本文件名同名的具名导出)⇒ 根槽位这一维没看,不当"一致"记`,
      })
      continue
    }
    // 两腿都间接、但根是**同一个跨端共享核心**(import 说明符逐字相同且非相对路径 ⇒ 同一物理
    // 文件)⇒ 根档按构造一致(同 mirror-fidelity 的 hosted 分桶先例:构造一致性不靠逐腿重读)。
    // BackChevron 两端壳都吐 packages/shared/src/ui/back-chevron-core 就是这一型。
    if (
      ra.indirect &&
      rb.indirect &&
      ra.rootTag &&
      ra.rootTag === rb.rootTag &&
      ra.rootImportSrc &&
      ra.rootImportSrc === rb.rootImportSrc &&
      !ra.rootImportSrc.startsWith('.')
    ) {
      aliasCore.push({ name: p.name, tag: ra.rootTag, via: ra.rootImportSrc })
      continue
    }
    if (ra.tiers === null || rb.tiers === null) {
      undetermined.push({
        name: p.name,
        why: '根槽位读不出(间接 return / HOC 包裹 / 根由子组件代渲染)⇒ 未判定,不得记成"两端根上都无档"',
      })
      continue
    }
    // 两侧都空 = 这一族根本没在根上声明过圆角 ⇒ 本维零判据,不报(报它等于把"没声明"叫成"分叉")。
    if (!ra.tiers.length && !rb.tiers.length) continue
    if (String(ra.tiers) === String(rb.tiers)) continue
    findings.push({ name: p.name, miniapp: ra.tiers, rn: rb.tiers })
  }
  return { findings, undetermined, rootAliasSame: aliasCore }
}

/**
 * 差值棘轮:本轮判红 = 出现在 `findings` 而**HEAD 面没有这一族**。
 *
 * 与 IC / SL 两维同一条纪律(§12e):存量当场判红就是一台恒红门,唯一结局是逼人跳门;
 * 而"新增"必须是相对 HEAD 判的 —— 相对台账判会把"这一族早就红着"永远记成新增。
 * 本维 `undetermined` **只报数不判红**:它是射程边界不是违规(与 `radiusUnpaired` 同处置)。
 */
function rootSlotDelta(findings, headFindings) {
  const prior = new Set((headFindings ?? []).map((f) => f.name))
  return (findings ?? []).filter((f) => !prior.has(f.name))
}

/**
 * RE 维 —— **同一命名元素**在两端取了不同圆角档。
 *
 * 为什么要有第三条维而不是把 RD 修一修:RD 比的是"两端各自文件里出现过的圆角值**集合**之差",
 * 于是 `NavBar` 报「仅小程序 4」、`VideoPlayer` 报「仅 RN 8」—— 这两个"一侧空集"只说明那一侧
 * 的文件里没有圆角声明,**根本不证明同一个元素两端长得不一样**。按那种读数去给单端补数字,
 * 产出的不是收敛而是视觉回归(票⑫在几何维演示过同型事故:10 档"差异"被证明从来不存在)。
 * RE 因此**只在两侧同名时才判**;不同名不猜、不并档(kebab 的 `.mcd-upload-btn` 与 camel 的
 * `uploadBtn` 不并 —— 一旦开始并档,配对就从证据变成猜测)。
 *
 * 三态分开,不得折成一个数:
 *  - `mismatched` —— 两侧同名而档不同 ⇒ 真分叉,进锚点、可判红;
 *  - `onlyMiniapp` / `onlyRn` —— 只有一侧给这个元素起了名字 ⇒ **不是分叉**,是配对射程边界,
 *    只逐条报名("报数不报名"在本仓记过多次:只给计数,拿到数字的人无法判断该不该扩判据)。
 */
/**
 * 元素名的**归一身份**(只在 RE 维用):
 *  - 只切 **BEM 结构分隔符 `__`** —— `category-bar__item` 的元素名就是 `item`,这是命名法本身
 *    规定的,不是相似度猜测(票面当年拒绝并档的理由是"一旦并档,配对就从证据变成猜测";
 *    缩写前缀 `mcd-upload-btn` 与 camel `uploadBtn` 至今**不并**,那种才是猜测)。
 *  - 大小写与 `-`/`_` 折叠:同一份语义在两端常写成 `free-badge` / `freeBadge`,
 *    去分隔符后同为 `freebadge`,这一步也是机械的,不引入判断。
 *  - 修饰符 `--mod` 不参与身份(它是同一元素的变体档,若因此配不上对,读数会假报"单侧元素")。
 */
function canonicalElementName(name) {
  const afterBlock = String(name).split('__').pop()
  const withoutModifier = afterBlock.split('--')[0]
  return withoutModifier.toLowerCase().replace(/[-_]/g, '')
}

/**
 * 两侧元素名 → 归一身份的映射。**一对多就放弃配对**:
 * 同一侧若有两个不同原始名折叠到同一身份(例:`card` 与 `card__` 与 `Card_` 同时存在),
 * 并档会把两个不同元素并成一个"同值"的假绿灯 —— 那比漏配更贵(§"配对键本身也是判据")。
 * @returns {{map:Map<string,string>, ambiguous:string[]}} map:身份 → 唯一原始名;ambiguous:被剔除的身份
 */
function identityIndex(entries) {
  const byId = new Map()
  const ambiguous = new Set()
  for (const raw of Object.keys(entries || {})) {
    const id = canonicalElementName(raw)
    if (!id) continue
    const prev = byId.get(id)
    if (prev !== undefined && prev !== raw) {
      ambiguous.add(id)
      byId.delete(id)
      continue
    }
    if (!byId.has(id)) byId.set(id, raw)
  }
  return { map: byId, ambiguous: [...ambiguous].sort() }
}

export function elementRadiusDiff(a, b) {
  const norm = (x) => [...new Set(x || [])].sort((p, q) => p - q)
  const A = a || {}
  const B = b || {}
  const ia = identityIndex(A)
  const ib = identityIndex(B)
  const mismatched = []
  const onlyMiniapp = []
  const onlyRn = []
  /** 折叠后撞在一起的名字:不判、不并,只点名(它意味着两端命名法在这一族不自洽)。 */
  const ambiguous = [...new Set([...ia.ambiguous, ...ib.ambiguous])].sort()
  const ids = [...new Set([...ia.map.keys(), ...ib.map.keys()])].sort()
  for (const id of ids) {
    const ra = ia.map.get(id)
    const rb = ib.map.get(id)
    if (ra !== undefined && rb !== undefined) {
      if (String(norm(A[ra])) !== String(norm(B[rb])))
        mismatched.push({
          name: ra === rb ? ra : `${ra}|${rb}`,
          miniapp: norm(A[ra]),
          rn: norm(B[rb]),
        })
    } else if (ra !== undefined) onlyMiniapp.push(ra)
    else onlyRn.push(rb)
  }
  return { mismatched, onlyMiniapp, onlyRn, ambiguous }
}

/** RE 锚点计数 = 该组件里"同名而不同档"的元素数(一个元素算一处,不按档值双计)。 */
export function elementRadiusCount(f) {
  return f.elementRadius?.mismatched?.length ?? 0
}

/** 豁免必须是带理由的声明,不是消红通道;到期由守门 108 单独问责。 */
export function waiverProblem(w) {
  if (!w) return null
  if (typeof w.reason !== 'string' || w.reason.trim().length < 6)
    return '豁免无理由或理由不足以复核'
  return null
}

/* ================= 允许差异登记表(2026-11-02 立;纯函数,镜像测试直接喂构造面) ================= */

const ALLOWED_DIFF_KEYS = ['geometry', 'radius', 'elementRadius', 'webRnGeometry']
const ALLOWED_DIFF_PLATFORMS = new Set(['miniapp', 'rn', 'web', 'both'])
const ALLOWED_PLATFORM_KEY_RE = /^platform:[a-z0-9]+(?:-[a-z0-9]+)*$/
/**
 * 跨端 props 提案的登记键(`platform:props:<side>:<prop>`,2026-11-03 由 props 对账腿登记)。
 * 本门不吃 props 维,但这些条目与平台能力差异同住在 `cross-end-allowed-diffs.json`,
 * 只管记账(不带 count;核销在门 288)。2026-11-04 复核补:原正则只认 `platform:<capability>`,
 * 141 条 `platform:props:*` 被当"key 非法"整表判红 ⇒ 同一本账两把尺子对不上。
 */
const ALLOWED_PROPS_PLATFORM_KEY_RE = /^platform:props:(?:mini|rn):[A-Za-z][A-Za-z0-9]*$/
/**
 * 非色档允许差异(`styleTier:<kind>:<prop>:<value>`,2026-11-02 Phase 4 立)。
 * 本门只核**到期**(消费方是 `check-web-rn-style-tiers.mjs` 的分叉桶);样式档分叉不是本门
 * 的 findings,所以不参与 component×key 计数核销,但**到期必须回红**(白名单不得腐化)。
 */
const STYLE_TIER_KEY_RE =
  /^styleTier:(?:spacing|fontSize|radius):[A-Za-z][A-Za-z0-9]*:\d+(?:\.\d+)?$/
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** 日期必须是真实存在的 YYYY-MM-DD:2026-02-30 会被 Date 滚到 3 月,不能当有效到期日。 */
function allowedDiffBadExpiry(v) {
  if (typeof v !== 'string' || !ISO_DATE_RE.test(v)) return true
  const d = new Date(`${v}T00:00:00Z`)
  return Number.isNaN(d.valueOf()) || d.toISOString().slice(0, 10) !== v
}

/** 条目形状判据**只住这一处**:结构坏了就是台账坏了,不得当成"没登记"悄悄跳过。 */
function allowedDiffProblem(e) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return '条目不是对象'
  if (typeof e.component !== 'string' || !e.component.trim()) return 'component 缺失'
  if (
    typeof e.key !== 'string' ||
    !(
      ALLOWED_DIFF_KEYS.includes(e.key) ||
      ALLOWED_PLATFORM_KEY_RE.test(e.key) ||
      ALLOWED_PROPS_PLATFORM_KEY_RE.test(e.key) ||
      STYLE_TIER_KEY_RE.test(e.key)
    )
  )
    return `key 非法:${e.key ?? '(空)'}`
  if (!ALLOWED_DIFF_PLATFORMS.has(e.platform)) return `platform 非法:${e.platform ?? '(空)'}`
  if (typeof e.owner !== 'string' || !e.owner.trim()) return 'owner 缺失'
  if (allowedDiffBadExpiry(e.expires)) return 'expires 缺失或不是合法 YYYY-MM-DD'
  if (typeof e.reason !== 'string' || e.reason.trim().length < 20)
    return 'reason 少于 20 字,不足以复核'
  if (typeof e.evidence !== 'string' || e.evidence.trim().length < 8)
    return 'evidence 缺失或不足以定位'
  if (ALLOWED_DIFF_KEYS.includes(e.key) || STYLE_TIER_KEY_RE.test(e.key)) {
    if (!Number.isInteger(e.count) || e.count < 1)
      return 'count 必须是正整数(登记的是实测差异处数,不是无限额度)'
  } else if (e.count !== undefined) {
    return 'platform 条目不得带 count(平台差异不是逐档读数)'
  }
  return null
}

/**
 * **登记额度**(`component|key` → count):台账锚点的**并列下限**,两者取较大者。
 *
 * 一族×一维有两份读数,语义不同,一份都不能丢:
 *  - 台账 `counts/radiusCounts/elementRadiusCounts` = **棘轮**,只拦上升、从不放松;
 *  - 允许差异表的 `count` = **人审过的边界**,带 owner / 理由 / 到期日,到期自动回红。
 * 有效锚点 = `max(台账, 登记额度)`:
 *  - 只取台账 ⇒ 登记过的边界压不住台账。2026-12-15 实测:登记表读「超量 0」全绿,
 *    台账仍读「超锚点判红 3」(ModelList / ScreenStates / UserInfoCard)—— 同一件事
 *    两处算、必然漂开,而漂开的那一面把已审边界当成新违规;
 *  - 只取登记表 ⇒ 条目一旦被删,该族回到零额度,而它其实还有台账那份历史值可兜底;
 *    更严重的是登记 count 按表内 note 是「该族实测差异处数」的快照,单靠它当棘轮 ⇒
 *    实测涨了只要顺手把 count 校准上去就等于永不报红,白名单腐化。
 * 取 max 同时保住两件事:已审边界不算新违规;边界被撤时立刻回落到台账历史值判红。
 *
 * 只收三键与未到期:① `webRnGeometry` 在 web↔RN 五维腿上核销,不是主腿的维;
 * ② 已到期条目由 `allowedDiffVerdict` 判红 —— 到期不是"自动放行",把它折进锚点
 * 等于用到期换一张免罪金牌(§12e:不得为消红削判据);③ 条目坏不收:坏账不得当额度用。
 *
 * @param {Array} entries `cross-end-allowed-diffs.json` 的 entries
 * @param {{today?: string}} opts 测试注入当日日期
 * @returns {Map<string, number>} 形如 `ModelList|geometry` → 7
 */
export function delegatedDiffAnchors(entries = [], { today = allowedDiffTodayISO() } = {}) {
  const out = new Map()
  for (const e of Array.isArray(entries) ? entries : []) {
    if (allowedDiffProblem(e)) continue
    if (e.expires < today) continue
    if (e.key !== 'geometry' && e.key !== 'radius' && e.key !== 'elementRadius') continue
    const k = `${e.component}|${e.key}`
    // 同键重复登记由 `allowedDiffVerdict` 判红;这里取首次出现,不静默挑大值。
    if (!out.has(k)) out.set(k, e.count)
  }
  return out
}

/**
 * 允许差异判据。四条红:未登记(`unregistered`)、已到期(`expired`)、超量(`over`)、条目坏
 * (`invalid`);收缩(`shrunk`)只报名不判红 —— 收紧是好事,额度可以随之下调。
 * 判序刻意**不复用** `verdictOf`:后者的豁免短路的是"临时欠债",而本表登记的是"设计边界";
 * 把两者折成一个短路,会让一条豁免到期时把允许差异也一起放行(或反过来)。
 *
 * @param {Array} findings audit 产出的差异族(含 diffCount/radiusCount/elementRadiusCount)
 * @param {Array} entries  `cross-end-allowed-diffs.json` 的 entries
 * @param {{today?: string}} opts 测试注入当日日期,生产默认 UTC 当日
 */
function allowedDiffVerdict(findings, entries = [], { today = allowedDiffTodayISO() } = {}) {
  const invalid = []
  const unregistered = []
  const expired = []
  const over = []
  const shrunk = []
  const matched = []
  const platform = []
  const delegated = []
  const map = new Map()
  for (const e of Array.isArray(entries) ? entries : []) {
    const why = allowedDiffProblem(e)
    if (why) {
      invalid.push({ component: e?.component ?? '(未知)', key: e?.key ?? '(未知)', why })
      continue
    }
    const k = `${e.component}|${e.key}`
    if (map.has(k)) {
      invalid.push({ component: e.component, key: e.key, why: '同一 component×key 重复登记' })
      continue
    }
    map.set(k, e)
  }
  for (const f of findings ?? []) {
    const counts = {
      geometry: diffCount(f),
      radius: radiusCount(f),
      elementRadius: elementRadiusCount(f),
      // web↔RN 五维读数在独立腿上,主腿 findings 不带这一键 ⇒ 恒 0(登记表里同键条目由那一腿核销)。
      webRnGeometry: 0,
    }
    for (const key of ALLOWED_DIFF_KEYS) {
      const count = counts[key]
      if (!count) continue
      const e = map.get(`${f.name}|${key}`)
      if (!e) {
        unregistered.push({ component: f.name, key, count, why: `未登记差异 ${count} 处` })
        continue
      }
      if (e.expires < today) {
        expired.push({
          component: f.name,
          key,
          count,
          expires: e.expires,
          why: `登记已到期(${e.expires}),差异仍在(${count} 处),必须重新复核或续期`,
        })
        continue
      }
      if (count > e.count) {
        over.push({
          component: f.name,
          key,
          count,
          allowed: e.count,
          why: `差异 ${count} > 登记额度 ${e.count}`,
        })
        continue
      }
      if (count < e.count) shrunk.push({ component: f.name, key, count, allowed: e.count })
      else matched.push({ component: f.name, key, count })
    }
  }
  for (const e of map.values()) {
    /**
     * 非本门 findings 的两族条目:平台能力(`platform:`)、非色档允许差异(`styleTier:`)。
     * 两族都**只核到期**并把到期项折进 `red` —— 消费方各有其表,但"到期必须重新复核"
     * 不能因为换了一本账就失效(§12e:不得为消红削判据)。
     */
    const external = e.key.startsWith('platform:') || STYLE_TIER_KEY_RE.test(e.key)
    if (!external) continue
    if (e.expires < today) {
      expired.push({
        component: e.component,
        key: e.key,
        expires: e.expires,
        ...(e.key.startsWith('platform:') ? { platform: e.platform } : {}),
        why: e.key.startsWith('platform:')
          ? `平台差异登记已到期(${e.expires}),必须重新复核`
          : `非色档允许差异登记已到期(${e.expires}),必须重新复核或续期`,
      })
    } else if (e.key.startsWith('platform:')) {
      platform.push({
        component: e.component,
        key: e.key,
        platform: e.platform,
        owner: e.owner,
        expires: e.expires,
      })
    } else {
      delegated.push({
        component: e.component,
        key: e.key,
        platform: e.platform,
        owner: e.owner,
        expires: e.expires,
        count: e.count,
      })
    }
  }
  const red = [...invalid, ...unregistered, ...expired, ...over]
  return { red, invalid, unregistered, expired, over, shrunk, matched, platform, delegated }
}

/** 相对说明符 → 仓库相对路径(只处理 `./` 与 `../`,不碰别名 —— 样式文件不该走别名)。 */
export function resolveRel(fromFile, spec) {
  const segs = fromFile.split('/').slice(0, -1)
  for (const part of spec.split('/')) {
    if (part === '.' || part === '') continue
    if (part === '..') segs.pop()
    else segs.push(part)
  }
  return segs.join('/')
}

/**
 * 组件"声明会用到哪些类名"—— **带取用上下文**的唯一提取式。返回值 `Map<类名,{conditional}>`:
 * `conditional` 记的是这枚类名出现在三元 / `&&` / `cn()` 里(取用与否取决于运行态)。
 * 类臂解析维(`classArmVerdicts`)要判"无条件使用",而另写一份提取式必然与 `usedClassNames` 漂移
 * —— 两份对"哪里是 className 语境"的分歧会变成安静错读,所以这里只留一份。
 */
function usedClassRefs(src) {
  // 前缀表**必须要求后接连字符或结尾**:少了这道边界,`textarea-int` 会被 `text` 前缀误杀,
  // 而它正是本门最需要看见的那一类自定义类名(实测 InputArea 的 `.textarea-int{height:80rpx}`)。
  const TW =
    /^(?:group|flex|grid|block|inline|hidden|absolute|relative|static|fixed|sticky|overflow|shrink|grow|wrap|nowrap|truncate|italic|font|leading|tracking|whitespace|align|justify|items|content|self|order|basis|col|row|w|h|p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|space|top|right|bottom|left|inset|z|opacity|shadow|rounded|border|bg|from|via|to|ring|outline|cursor|select|pointer|transition|duration|delay|animate|scale|rotate|translate|skew|origin|transform|filter|backdrop|touch|text)(?:-|$)/
  // 只认 className 语境里的字面量,且**按花括号配平取属性值**(不是定长窗口):
  // 定长窗口会越过本属性边界、把隔壁属性的枚举值(`completed` / `read` / `check`)当成类名收进来。
  // 配平扫描同时保住跨行三元(`className={cn('a', x && 'textarea-int')}`);
  // 而早先"整属性到 }\n"的正则因 400 字上限 + 换行要求**全部落空**(实测这条披露一次都没触发,
  // 而"没触发"在报告里读起来和"没有盲区"一模一样)。
  const code2 = stripComments(src)
  const out = new Map()
  for (const at of code2.matchAll(/className\s*=\s*/g)) {
    const i = at.index + at[0].length
    const quote = code2[i]
    let end = code2.length
    if (quote === '"' || quote === "'" || quote === '`') {
      const close = code2.indexOf(quote, i + 1)
      end = close < 0 ? code2.length : close + 1
    } else if (quote === '{') {
      let depth = 0
      for (let j = i; j < code2.length; j++) {
        if (code2[j] === '{') depth++
        else if (code2[j] === '}') {
          depth--
          if (depth === 0) {
            end = j + 1
            break
          }
        }
      }
    }
    const attr = code2.slice(i, end)
    // 条件取用:同一 className 里出现三元 / 逻辑与或或 / cn(clsx/classNames) 调用。
    // 记在属性粒度而不是逐个 token 上 —— 一个三元里的两个分支都是"有条件才落到元素上"。
    const conditional = /\?|&&|\|\||\b(?:cn|clsx|classNames)\s*\(/.test(attr)
    for (const q of attr.matchAll(/['"`]([^'"`\n]{2,200})['"`]/g)) {
      // 比较运算符后的字面量是**枚举值**(`mode === 'voice'`),不是类名。
      // 既有 blindClasses 靠"全局表里有没有同名定义"把这类值筛掉,而类臂解析维会把它读成
      // "查无定义" —— 会喊错的披露和没有披露一样没人信,所以在取材这一层直接排除。
      if (/(?:===|!==|==|!=)\s*$/.test(attr.slice(0, q.index))) continue
      for (const t of q[1].split(/[\s,]+/)) {
        if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(t)) continue
        if (t.length <= 3 || TW.test(t)) continue
        const seen = out.get(t)
        // 同一类名出现多次时,只要有一次是无条件取用,就仍按无条件算(不因另一处的三元而变未判定)
        out.set(t, { conditional: seen ? seen.conditional && conditional : conditional })
      }
    }
  }
  return out
}

/** 组件声明用到的类名集合(既有调用面;取用上下文由 `usedClassRefs` 保留)。 */
export function usedClassNames(src) {
  return new Set(usedClassRefs(src).keys())
}

/**
 * 一份样式表内 `wanted` 里那些类名的定义情况 —— **只扫想要的类名**(而不是给全部 CSS 建索引)。
 * 上一版实现给 69 份表逐条建 `class -> 属性/值` 全索引,实测把本门从 28s 拖到 >300s
 * (G-16(ii) 只读探针记录),在 pre-commit blocking 下等于逼人 `--no-verify`。
 *
 * 记四件事,对应"唯一无覆盖定义 + 无条件使用"里会改变结论的事实:
 *  - `count`:该名字出现在几个选择器里(>1 = 多处定义,不选边);
 *  - `base`:其中**选择器恰好是 `.name`**(元素自身那一档)的出现数 —— 与 `parts` 分开记,
 *    是为了让"多处定义"里"元素自身的档"与"伪元素部件的档"不再糊成一个数(票 O67);
 *  - `parts`:选择器是 `.name::…`(伪元素部件:滚动条滑块之类)**且只比 `.name` 多这一截**的出现数;
 *    它们描述的不是这个元素自己的盒档,所以不能与 `base` 一起算"多处定义";
 *  - `important`:规则体里出现过 `!important`(状态覆盖,不选边);
 *  - `complex`:选择器不是**恰好** `.name` 的次数(`.a .b` / `.a:hover` / `.a.b` 都算条件覆盖)。
 */
export function classDefScan(cssText, wanted) {
  const out = new Map()
  if (!cssText || !wanted?.size) return out
  // 去掉 `@media/@supports/@layer` 的**外层壳**(保留里面的规则块):不剥壳时,配平式
  // `([^{}]+)\{([^{}]*)\}` 会把外壳行与内层选择器拼成一个选择器,于是"恰好 .name"永远不成立
  // —— 定义明明只有一处也被判成"条件覆盖"。外壳留下的一枚多余 `}` 不参与匹配,无害。
  const body = stripComments(String(cssText)).replace(
    /@(?:media|supports|layer|container|keyframes|-webkit-keyframes)[^{]*\{/g,
    '',
  )
  for (const m of body.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = m[1]
    if (!selector.includes('.')) continue
    const important = /!\s*important/i.test(m[2])
    for (const part of selector.split(',')) {
      const p = part.trim()
      if (!p.includes('.')) continue
      for (const c of p.matchAll(/\.([a-z][a-z0-9]*(?:-[a-z0-9]+)*)/gi)) {
        const name = c[1]
        if (!wanted.has(name)) continue
        const cur = out.get(name) ?? {
          count: 0,
          base: 0,
          parts: 0,
          important: false,
          complex: 0,
          bodies: [],
          baseBodies: [],
        }
        cur.count++
        // 元素自身那一档:选择器**逐字**是 `.name`(不多一个类、不带状态、不带后代)。
        const isBase = p === `.${name}`
        // 伪元素部件:`.name::xxx`(可再带 `:hover` 等)—— 比 `.name` 多出来的那截全部落在
        // `::` 之后。只比"多了一截"是不够的(`.name:hover` 也是多一截),所以判据必须是 `::`。
        const isPart = !isBase && p.startsWith(`.${name}::`)
        if (isBase) {
          cur.base++
          cur.baseBodies.push(m[2])
        } else if (isPart) cur.parts++
        if (important) cur.important = true
        if (!isBase) cur.complex++
        // 声明体留着给"类臂盒档入几何"用:解析成功(唯一无覆盖定义)时,这一段就是那个元素的盒档来源。
        cur.bodies.push(m[2])
        out.set(name, cur)
      }
    }
  }
  return out
}

/**
 * 类臂解析维的判定(纯函数,与取材分家 —— 夹具可单测)。
 *
 * 口径按票面机主定档:**只有"唯一无覆盖定义 + 无条件使用"才算解析成功**;
 * 多处定义 / 带 `!important` / 选择器不是单类 / 条件取用 一律**未判定**、不选边。
 * 查无定义 = `undefined`(这才是本维要报的新信号:className 写了个谁也没定义的名字,
 * 过去会被 `blindClasses` 一并归成"落在全局表"),绝不折成通过。
 * web / rn 侧查不到时**不得**记成 `undefined`(那两侧的字符串可能是构建期生成的工具类),
 * 只在**没有工具类模型**时才记 `undetermined`;有模型时由 `utilityRow` 按编译器真产出的
 * 声明体判(见第五参 `webUtility`,票 O67)。
 */
export function classArmVerdicts(
  refs,
  ownDefs = new Map(),
  globalDefs = new Map(),
  side = 'miniapp',
  webUtility = null,
) {
  // 工具类 / 标记名的形态判据(只用于"查不到定义时"的归类,不做提取):
  // `max-w-sm` / `min-w-0` / `line-clamp-1` 与 `ui-card` / `ui-panel` 这类标记名在样式源里
  // 本就查不到单一定义(由构建期生成或是纯标记),把它们报成"写错类名"就是会喊错的披露。
  const UTILITY_SHAPE =
    /^(?:min|max|line|aspect|columns|divide|space|object|isolate|mix|blend|sr|not|placeholder|accent|caret|decoration|prose|ui|flex|grid|items|justify|self|order|col|row|gap|w|h|p|m|px|py|pt|pb|pl|pr|mx|my|mt|mb|ml|mr|bg|text|border|rounded|shadow|ring|font|leading|tracking|whitespace|overflow|inset|top|right|bottom|left|z|opacity|transition|duration|delay|animate|scale|rotate|translate|skew|origin|transform|filter|backdrop|touch|cursor|select|pointer|align|content|basis|grow|shrink|wrap|nowrap|truncate|italic|hidden|block|inline|absolute|relative|static|fixed|sticky|group|from|via|to|outline)(?:-|$)/
  const rows = []
  for (const [name, meta] of refs ?? []) {
    const own = ownDefs.get(name)
    const glob = globalDefs.get(name)
    const count = (own?.count ?? 0) + (glob?.count ?? 0)
    const important = Boolean(own?.important || glob?.important)
    const complex = (own?.complex ?? 0) + (glob?.complex ?? 0)
    if (count === 0) {
      if (side === 'web') {
        rows.push(webUtilityRow(name, webUtility, meta))
        continue
      }
      rows.push(
        side === 'miniapp'
          ? UTILITY_SHAPE.test(name)
            ? {
                class: name,
                verdict: 'undetermined',
                reason: '工具类 / 标记名未建模(样式源里没有单一定义)',
              }
            : { class: name, verdict: 'undefined', reason: '样式源里查无此类名的定义' }
          : {
              class: name,
              verdict: 'undetermined',
              reason: 'RN 侧 className 由构建期生成,静态查不到',
            },
      )
      continue
    }
    if (count > 1) {
      /**
       * 「多处定义」里有一型不是真歧义(票 O67,`thin-scroll` 为实证):同一条类名有一条
       * **元素自身**的规则(`.name`),其余全是**伪元素部件**(`.name::…`)—— 后者描述滚动条
       * 滑块之类的部件盒,不是这个元素自己的档。旧口径把两者一起数成 count>1 ⇒ 判"多处定义"⇒
       * 该元素的盒档永远读不到。收口条件(四条同时成立,缺一即仍判多处定义):
       * ① 元素自身的规则**恰好一条**;② 其余出现数**全部**是伪元素部件(`count - base === parts`);
       * ③ 无 `!important`;④ 取用是无条件的。声明体只取元素自身那条,部件体**不入几何**
       * (否则 `.name::-webkit-scrollbar{width:6px}` 会给元素凭空加一档 6)。
       */
      const base = (own?.base ?? 0) + (glob?.base ?? 0)
      const parts = (own?.parts ?? 0) + (glob?.parts ?? 0)
      const baseBody = own?.baseBodies?.[0] ?? glob?.baseBodies?.[0] ?? null
      if (base === 1 && count - base === parts && !important && !meta?.conditional)
        rows.push({
          class: name,
          verdict: 'resolved',
          reason: null,
          source: 'cssPartSplit',
          body: baseBody,
        })
      else rows.push({ class: name, verdict: 'undetermined', reason: '多处定义' })
    } else if (important)
      rows.push({ class: name, verdict: 'undetermined', reason: '带 !important 的状态覆盖' })
    else if (complex > 0)
      rows.push({ class: name, verdict: 'undetermined', reason: '选择器不是单类(条件覆盖)' })
    else if (meta?.conditional)
      rows.push({ class: name, verdict: 'undetermined', reason: '条件取用' })
    else rows.push({ class: name, verdict: 'resolved', reason: null })
  }
  return rows.sort((a, b) => a.class.localeCompare(b.class))
}

/**
 * web 腿一条"样式源里没有定义"的类名 → 判定行(票 O67 的落点)。
 *
 * 三种结局,一个都不许折成另一个:
 *  - 模型不可用(入口样式表不在被审面 / 编译器没跑起来)⇒ `undetermined` + 点名原因;
 *  - 编译器**没产出**这个类(主题没生成它 / 写错了 / 来自未装载的插件)⇒ `undetermined` + 点名;
 *  - 产出了 ⇒ 声明体交几何维自己的 `readGeometry` 读档(属性归类单源,不在这里判):
 *    · 读出正档 ⇒ `resolved`,声明体并入几何(`source: 'tailwind'`);
 *    · 读出 0 档 ⇒ `modeled`(C4 纪律:0 值不进比对集,否则造"同值假账");
 *    · 读不出任何长度 ⇒ `modeled`(该工具类不产生盒档,如 `resize-none` / `underline`)。
 * `modeled` 是**判过**的一档,与 `undetermined`(没判)必须分开印 —— 混成一个数就是把
 * "判过、不产生盒档"说成"没判"。
 */
export function webUtilityRow(name, webUtility, meta) {
  const unavailable = (why) => ({
    class: name,
    verdict: 'undetermined',
    reason: `web 工具类模型未生效(${why})`,
  })
  if (!webUtility?.available) return unavailable(webUtility?.why ?? '本轮未建模型')
  const body = webUtility.decls?.get(name)
  // 模型可用但编译器没产出这个类:它不是"该侧无档",也不是"写错了"(插件/任意值都可能),
  // 一律未判定并点名 —— 与"模型没建起来"分开写,否则下一个人分不清该补哪一头。
  if (typeof body !== 'string')
    return { class: name, verdict: 'undetermined', reason: '该主题未生成此类名(编译器没有产出)' }
  if (meta?.conditional)
    return { class: name, verdict: 'undetermined', reason: '条件取用(工具类本身已建模)' }
  const vals = [...readGeometry(body, 'rn').values]
  if (!vals.length) {
    /**
     * 读不出档有两种成因,必须分开说:声明里**写了 0**(`min-height: 0px`)与**根本没有长度**
     * (`resize: none`)。`readGeometry` 对 0 一律不收(整门 C4 纪律:0 值进集合会与对面的 0
     * 凑成一条"同值"假账),所以这里靠声明文本自己分辨 —— 只影响措辞,不参与任何判定。
     */
    const zero = /:\s*-?0(?:px|rpx|rem)?\s*(?:;|$)/.test(String(body).trim())
    return {
      class: name,
      verdict: 'modeled',
      reason: zero ? '工具类已建模:盒档为 0(按 C4 纪律不入比对集)' : '工具类已建模:不产生盒档',
      source: 'tailwind',
    }
  }
  return { class: name, verdict: 'resolved', reason: null, source: 'tailwind', body }
}

/**
 * "用了某个类名,但在本组件自己的样式表里找不到它的定义" —— 这些类的盒档落在**全局样式表**
 * (`app.css` / 某页的 `*.css`),本门**读不到**。
 *
 * 为什么是"点名"而不是"接着去读全局表":实测把 69 份表按类名锚定收进读数时,
 * 类名提取会捞进 `react` / `image` / `active` 这类**非类名字符串**,而它们在全端确实有同名规则
 * ⇒ 把别处的档算到这个组件头上。**归因过宽比漏读更贵** —— 它产出的是一条条自洽的假"同值"
 * (与本次"阴影半径被当盒档"同一型,那枚是靠既有锚点才拦住的)。
 * 所以这里只把"用了全局类名"这件事如实报出来;要真去接全局表,前置是先解决**归属**问题。
 *
 * 第三参 `_globalDefined` **传了但函数体从不消费** —— 这不是漏传,也不是待办:调用点(`collect`)
 * 确实把真集合递了进来,而"消费它"这一步就是上面记录的**归因过宽**。参数留着是为了让
 * "这一格已经想清楚了、且想清楚的结果是不接"在签名上可见(删掉它,下一个人会以为是忘了写);
 * 下划线前缀声明"故意不读",好让 eslint 的 `no-unused-vars` 不再为一个**已经做出的决定**报错。
 */
export function unresolvedClassNames(src, ownCssText, _globalDefined = null) {
  const used = usedClassNames(src)
  if (!used.size) return []
  const defined = new Set()
  for (const m of String(ownCssText ?? '').matchAll(/\.([a-z][a-z0-9]*(?:-[a-z0-9]+)*)\s*\{/gi))
    defined.add(m[1])
  return [...used].filter((c) => !defined.has(c)).sort()
}

/**
 * **组件正文 + 它自己 import 的本地样式表** —— RD / RE 两维的取材表达式,**只此一份**。
 *
 * 为什么必须抽出来:票⑫ 实测过"几何漏跟本地样式表"造出的**假分叉**("RN 11 档 / 小程序 0 档",
 * 而端上一行代码未改),修法是把样式表并进来;但并进来的那一行若在 `audit` 与别处各写一遍,
 * 两处必然漂移 —— 漂开的表现不是报错,而是**两维读到的不是同一份材料**(RD 读到并入后的、
 * RE 读到没并的),账面看起来仍自洽。本门后来又添了根槽位维(RS),取材面若再各拼一遍就是第三份。
 */
function withLocalStyles(text, styles, f) {
  return text[f] + (styles[f] ?? '')
}

/**
 * **几何维的取材面** = 组件正文 + 本地样式表 + 类臂解析成功的声明体。
 *
 * 第三项是票面 G-16 第(ii)格:盒档写在 `app.css` 的类臂上时,前两项都读不到,门只能印
 * "本门读不到" —— 那是**没读到**,不是"该侧无档"。但并进来的只能是判定层已经放行的
 * `resolved`(唯一无覆盖定义 + 无条件使用);多处定义 / `!important` / 条件取用仍是
 * "哪一态才是可比对象"未裁定的档,不得在这里选边。
 *
 * 与 `withLocalStyles` 分开而不是直接并进 `styles`:RD / RE 两维的取面是既有口径,
 * 这一格票面明写"只给几何维加读数",并进 `styles` 会让圆角维跟着移动(同一处双计)。
 */
function withGeometryStyles(text, styles, armStyles, f) {
  return withLocalStyles(text, styles, f) + (armStyles?.[f] ?? '')
}

/**
 * 换算器包档 / CSS 变量解值里**解不到**的逐枚原文 + 原因(机器面):"没读到"必须能被下一票看见 ——
 * 只算出来而不交给 finding,账面读起来与"没有未判定"完全同形。
 * `label` 是腿名(小程序 / RN / web):**两腿的未判定都必须交出去**。旧写法只交 `ga` 那一腿,
 * 于是 RN 腿读不到的成员(实测 `rnSpacing['xs-loose']` 曾被 `{1,6}` 整枚吞掉)在机器面**根本不存在**,
 * 而那一侧的表现是"对面独有一档" —— 少报名的那一腿正是造假的那一腿。
 */
const geoUnreadLines = (g, label) =>
  (g.unreadable ?? []).map((u) => `${label ? `${label}:` : ''}${u.raw} —— ${u.why}`)

/**
 * 解值**覆盖面全量累加**(2026-11-01 票 O67 收尾自证时补的一格):
 * 打印面若只对 `findings` 求和,就会把"零分叉的族"整族漏掉 —— 而本票解掉的 CategoryBar /
 * BusinessFormCard 恰恰是解值后**归零**的那两族,账面于是读成"入账 2 处",把解掉的枚数
 * 说成没解掉(数字没撒谎,但口径撒谎)。所以这里按**读过的每一条配对腿**累加,不挑 findings。
 */
const newCssVarCover = () => ({ resolved: 0, notLength: 0, unresolvable: 0, legs: 0 })

export function audit(
  pairs,
  text,
  baseline = {},
  tiers = {},
  radiusTable = null,
  styles = {},
  armStyles = {},
  cssVars = null,
  allowed = [],
) {
  const findings = []
  /**
   * 配对射程逐组件登记:`radiusEntriesOf` 在一侧读得出元素名、另一侧读不出时,那一族**本维零判据**。
   * 它不是差异,所以不进 findings、不进锚点;但它必须能被点名 —— 没有这份名单,"RE 报 0"
   * 与"RE 什么都没看见"在账面上就长得一模一样。
   */
  const radiusUnpaired = []
  const cssVarCover = newCssVarCover()
  const geoUnjudged = []
  for (const p of pairs.pairs) {
    const a = text[p.miniapp]
    const b = text[p.rn]
    if (a === undefined || b === undefined) continue
    /**
     * 几何与圆角读的是**组件自己 + 它 import 的本地样式表**;IC / SL 仍只读组件源文本。
     * 不并样式表的后果实测过:小程序端把盒档写在同名 `.css` 里(6 个组件如此),
     * 配对源只有 `.tsx` ⇒ 读成"RN 有 11 档、小程序 0 档"的**测量假象**,
     * 与 §4 记过的"CSS 声明形态整面隐身"是同一条洞。分开喂是因为 IC 判的是图标载体,
     * 把样式表里的 `url(...)` 混进来会改动那条维的既有口径(要扩也得单独一笔)。
     */
    const aAll = withLocalStyles(text, styles, p.miniapp)
    const bAll = withLocalStyles(text, styles, p.rn)
    const ga = readGeometry(
      withGeometryStyles(text, styles, armStyles, p.miniapp),
      'miniapp',
      tiers,
      cssVars,
    )
    const gb = readGeometry(bAll, 'rn', tiers, cssVars)
    // 覆盖面按**每一条读过的腿**累加(含随后因零分叉不进 findings 的那一族),见 newCssVarCover 头注。
    for (const g of [ga, gb]) {
      cssVarCover.resolved += g.cssVar.resolved
      cssVarCover.notLength += g.cssVar.notLength
      cssVarCover.unresolvable += g.cssVar.unresolvable
      cssVarCover.legs += 1
    }
    for (const line of [...geoUnreadLines(ga, '小程序'), ...geoUnreadLines(gb, 'RN')])
      geoUnjudged.push(`${p.name} ${line}`)
    const named = namedConflicts(ga.named, gb.named)
    const geometry = diffValues(ga.values, gb.values)
    /**
     * 差别值**逐枚附来源线索**(2026-11-24):本门判的是"值集合差",而台账里每条只有一个数字 ——
     * 复核者无法判断它究竟是"对面没有这个元素"(平台独占,合法)还是"同元素两端取值不同"(真分叉,
     * 必须改代码)。把出处一起交出来,是让这条判据第一次具备可复核性;它**不改任何判数**。
     * 键名沿用 findings 既有的 onlyMiniapp/onlyRn 两桶,值为 `{ line, text }` 或 null(该值无位置)。
     */
    const geoHints = { miniapp: {}, rn: {} }
    for (const v of geometry.onlyMiniapp)
      geoHints.miniapp[String(v)] = ga.hints?.[String(v)] ?? null
    for (const v of geometry.onlyRn) geoHints.rn[String(v)] = gb.hints?.[String(v)] ?? null
    /**
     * RD 维:同名元素在两端**取了不同的圆角档**。表取不到时 collect() 已经把整门判死,
     * 这里只会拿到非空表;仍留一层空表短路,是为了让 `audit` 作为纯函数可在构造面上单测
     * (只喂几何夹具的既有用例不该被新维连带打红)。
     *
     * 取 `aAll` / `bAll` 而不是 `a` / `b`:票⑫ 实测几何漏跟本地样式表会造出**假分叉**
     * ("RN 11 档 / 小程序 0 档",而端上一行代码未改)。RD 原先只读组件源文本,中同一型盲区
     * —— 实测 `CategoryBar` 有 2 处圆角写在同名 `.css` 里而本维一处都读不到。同一条样式表来源
     * 必须**共用**(两处各算一遍必漂移),所以这里不再另派生一份文本。
     */
    const radius = radiusTable
      ? diffValues(
          new Set(radiusSetOf(aAll, radiusTable, { side: 'miniapp' })),
          new Set(radiusSetOf(bAll, radiusTable, { side: 'rn' })),
        )
      : { onlyMiniapp: [], onlyRn: [] }
    const radiusSeen = radiusTable
      ? {
          miniapp: radiusSetOf(aAll, radiusTable, { side: 'miniapp' }),
          rn: radiusSetOf(bAll, radiusTable, { side: 'rn' }),
        }
      : null
    /**
     * RE 维:按**元素名**配对的圆角。与 RD 并列而非替换 —— RD 保留(它是"这一族的圆角值域"
     * 的粗读数,锚点已按该口径钉着),RE 负责唯一能称为"同一元素两端不同形"的那一判。
     * 共用同一份 `aAll` / `bAll`:样式表来源必须只有一处(票⑫ 的教训就是两端各自的取径
     * 不同形,读数就不在同一口径上)。
     */
    const erA = radiusTable ? radiusEntriesOf(aAll, radiusTable) : { entries: {}, unnamed: 0 }
    const erB = radiusTable ? radiusEntriesOf(bAll, radiusTable) : { entries: {}, unnamed: 0 }
    const elementRadius = radiusTable
      ? elementRadiusDiff(erA.entries, erB.entries)
      : { mismatched: [], onlyMiniapp: [], onlyRn: [] }
    if (radiusTable && (elementRadius.onlyMiniapp.length || elementRadius.onlyRn.length))
      radiusUnpaired.push({
        name: p.name,
        onlyMiniapp: elementRadius.onlyMiniapp,
        onlyRn: elementRadius.onlyRn,
        // 一侧一个名字都读不出 = 那一腿根本没给元素起名(全走 utility 串或内联 style),
        // 与"两侧各有名字但对不上"是两种处置,所以 unnamed 计数也要一并交回。
        unnamed: { miniapp: erA.unnamed, rn: erB.unnamed },
      })
    if (
      !named.length &&
      !geometry.onlyMiniapp.length &&
      !geometry.onlyRn.length &&
      !radius.onlyMiniapp.length &&
      !radius.onlyRn.length &&
      !elementRadius.mismatched.length
    )
      continue
    const w = (baseline.waivers ?? {})[p.name]
    findings.push({
      name: p.name,
      named,
      geometry: { ...geometry, hints: geoHints },
      radius,
      radiusSeen,
      elementRadius,
      // 几何维的"读不到"逐枚点名(换算器实参解不到 / 倍率取不到 / CSS 变量档解不到):机器面必须有这一格,
      // 否则下一票只看得见"差异为 0",看不见"还有几枚没判"。**两腿都报**,少报的那一腿正是会造假的那一腿。
      geoUnreadable: [...geoUnreadLines(ga, '小程序'), ...geoUnreadLines(gb, 'RN')],
      // CSS 变量解值覆盖面:两腿各记一笔(合并成一个数就看不出"只有一侧写了变量")。
      cssVar: { miniapp: ga.cssVar, rn: gb.cssVar },
      lang: { miniapp: styleLanguage(a), rn: styleLanguage(b) },
      icons: { miniapp: iconCarriers(a), rn: iconCarriers(b) },
      invalidWaiver: waiverProblem(w) ?? undefined,
      waived: !!w && !waiverProblem(w),
    })
  }
  return {
    findings,
    radiusUnpaired,
    // 覆盖面全量读数与逐枚未判定名单(口径见 newCssVarCover 头注:不挑 findings,按读过的每条腿累加)
    cssVarCover,
    geoUnjudged,
    ...verdictOf(findings, baseline, undefined, allowed),
    pairCount: pairs.pairs.length,
  }
}

/**
 * 棘轮:锚点 = 台账钉住的读数(立项按 HEAD 生成)。只拦"把差异加大";台账没有这个名字 ⇒ 锚点 0,
 * 新增配对直接问责(它没有存量可躲)。变好只提示"可下调",**不自动改账**。
 */
/**
 * **web 腿读数**(纯函数,构造面可证)。形状刻意与主腿的 finding 同构(`named` / `geometry` /
 * `radius` / `elementRadius` 四件齐),这样 `diffCount` / `radiusCount` / `elementRadiusCount`
 * 与 `verdictOf` 的判序**不必为 web 腿重写第二份**。
 *
 * 三条边界必须如实:
 *  - 几何(G)与元素圆角(RE)自 2026-10-15 起**这一腿真判** —— 此前 `geometry`/`named` 恒空,
 *    于是"web 与小程序同名组件的盒档不同"这一型只在盘点脚本里量得到、提交链上看不到,
 *    而 AGENTS §4 跨端铁律第一句写的正是"web 与 miniapp-taro 视觉必须完全一致"。
 *    web 侧走 `'rn'` 那一支读档(px/dp 直通,不做 rpx 折半),与主腿对 RN 腿的口径同源。
 *  - **图标载体(IC)这一维仍未判** ⇒ 不得把 `判红 0` 读成"web 与小程序已一致"。
 *  - 两侧都读不出任何档 ⇒ 记**未判定**而不是"同档"(没量到与量到零是两件事)。
 *  - 档位表解析不出来(`radiusTable` 为空)⇒ 整腿未判定,不得当成"web 腿零分叉"。
 */
export function webRadiusAudit(
  webPairs,
  text,
  radiusTable,
  styles = {},
  tiers = {},
  armStyles = {},
  cssVars = null,
) {
  const findings = []
  const undetermined = []
  for (const p of webPairs ?? []) {
    const a = text[p.miniapp]
    const b = text[p.rn]
    if (a === undefined || b === undefined) {
      undetermined.push({ name: p.name, why: '正文取不到 ⇒ 这一对没判' })
      continue
    }
    if (!radiusTable) {
      undetermined.push({ name: p.name, why: '圆角档位表解析不出 ⇒ web 腿失明,不得记为同档' })
      continue
    }
    const aAll = withLocalStyles(text, styles, p.miniapp)
    const bAll = withLocalStyles(text, styles, p.rn)
    /**
     * G / named 与主腿**同一批 helper**(readGeometry / namedConflicts / diffValues),
     * 不在这里另写一份提取式 —— 两处算同一件事必漂移(§22c)。第 3 参 `'rn'` 是单位口径选择器:
     * web 与 RN 同为 px/dp 直通,只有 miniapp 那一侧要折 rpx→px。
     * 类臂声明体同样只并进几何:RD / RE 的取面仍是 `aAll` / `bAll`。
     */
    const ga = readGeometry(
      withGeometryStyles(text, styles, armStyles, p.miniapp),
      'miniapp',
      tiers,
      cssVars,
    )
    const gb = readGeometry(bAll, 'rn', tiers, cssVars)
    const mini = new Set(radiusSetOf(aAll, radiusTable, { side: 'miniapp' }))
    const web = new Set(radiusSetOf(bAll, radiusTable))
    const erA = radiusEntriesOf(aAll, radiusTable)
    const erB = radiusEntriesOf(bAll, radiusTable)
    const elementRadius = elementRadiusDiff(erA.entries, erB.entries)
    if (!ga.values.size && !gb.values.size && !mini.size && !web.size) {
      undetermined.push({
        name: p.name,
        why: '两侧都读不出几何档与圆角档 ⇒ 零判据(不是"两端同值")',
      })
      continue
    }
    findings.push({
      name: p.name,
      web: p.rn,
      miniapp: p.miniapp,
      named: namedConflicts(ga.named, gb.named),
      geometry: diffValues(ga.values, gb.values),
      radius: {
        onlyMiniapp: [...mini].filter((v) => !web.has(v)),
        onlyRn: [...web].filter((v) => !mini.has(v)),
      },
      elementRadius,
      webSeen: { miniapp: [...mini], web: [...web] },
      geoUnreadable: [...geoUnreadLines(ga, '小程序'), ...geoUnreadLines(gb, 'web')],
      cssVar: { miniapp: ga.cssVar, rn: gb.cssVar },
    })
  }
  return { findings, undetermined }
}

/**
 * **裸档取用的报名(G-978049② 立案 / G-277② 已进档集合)—— 报的是"靠裸档形态认进来几处"。**
 *
 * 为什么必须在尺子里而不是在注释里:提取式曾读不到裸 `rounded`,其全部表现是
 * "那一端没写档" —— 与"那一端真的没写档"在账面上**完全同形**。本门吃过一次这个形状
 * (Tooltip 一族被读窄,现读小程序那行改前裸 `rounded` 隐身、只显 web 的 6),而它不是判据错,
 * 是判据不知道自己没看见。所以立案时先把"看不见多少"跟着读数印出来,而不是顺手放宽提取式。
 *
 * 本票(第②格)把提取式补全了:裸档已并进 `lib/radius-tokens.mjs` 的 `radiusItemsInLine` 返回集合
 * (末尾一支,保住 `radiusAliasMapOf` 取 `[0]` 的既有优先级),于是 RD/RE 两维都能看见它。
 * 立项注里"会同时移动守门 77 的 HEAD 棘轮、守门 150 的角色档台账与本门三维锚点,三处必须同枚
 * 提交各自重锚"这句,按 import 面复裁是**错的**:77 不 import radius-tokens(自己的 B 族判据只扫
 * 字面量与 `rounded-[…]`),150 走 `lib/radius-roles.mjs` 自带提取式且其 1b) 支早已认裸 `rounded`
 * (同样从档位表取 DEFAULT),两本账的读数都不可能随本刀移动;真会移动的是本门的 RD/RE 与
 * 守门 11 的 `radiusPxInLine` 消费面(11 无锚点台账,全量档 warn-only、暂存档只看新增行)。
 * 真仓 HEAD 现读:配对射程内只有 ModelList 小程序侧 2 处裸档,折进档集合后 8 早已在集合内
 * ⇒ **锚点零位移**,故本轮不改任何 counts/radiusCounts/elementRadiusCounts 数字
 * (读数没动却去改锚点 = 本仓禁的"为过门补数字"),只在 `ledgerVersion` 记这一笔复裁。
 *
 * 什么算裸档由 `lib/radius-tokens.mjs` 的 `bareRoundedOccurrences` 那一份实现给 ——
 * 本门不得再抄一份正则(两处算同一件事必漂移,本仓记过最多次)。
 *
 * @param {Array<{name:string,miniapp:string,rn:string}>} pairs 该腿的配对(主腿或 web 腿)
 * @param {Record<string,string>} text 已按被审面取满的源码
 * @param {{DEFAULT?: number}|null} table 档位表(取不到 DEFAULT 时 px 落 null 并如实报名)
 * @param {string} legName 报告里点名是哪条腿(web / main);两腿的名单不得并成一个数,
 *   因为处置动作不同(web 侧裸档 = web 少一档,主腿裸档 = 某端少一档)
 */
export function bareRoundedAudit(pairs, text, table, legName) {
  const out = []
  let total = 0
  for (const p of pairs ?? []) {
    for (const side of ['miniapp', 'rn']) {
      const rel = p[side]
      if (!rel || typeof text[rel] !== 'string') continue
      const hit = bareRoundedOccurrences(text[rel], table)
      if (!hit.count) continue
      total += hit.count
      out.push({
        leg: legName,
        name: p.name,
        side: side === 'rn' && legName === 'web' ? 'web' : side,
        file: rel,
        count: hit.count,
        px: Number.isFinite(table && table.DEFAULT) ? table.DEFAULT : null,
        lines: hit.samples.map(
          (s) => `${s.line}:${s.raw}${s.px === null ? '(值未判定)' : `=${s.px}`}`,
        ),
      })
    }
  }
  return {
    total,
    defaultPx: Number.isFinite(table && table.DEFAULT) ? table.DEFAULT : null,
    sites: out,
    defaultResolved: Number.isFinite(table && table.DEFAULT),
  }
}

export function verdictOf(
  findings,
  baseline,
  keys = {
    counts: 'counts',
    radius: 'radiusCounts',
    element: 'elementRadiusCounts',
    waivers: 'waivers',
  },
  allowed = [],
) {
  // 台账子账按 `keys` 选,而不是给 web 腿再写一份比较逻辑:锚点只拦上升、下降要报名、
  // 台账腐烂要当场红 —— 这三条判序两腿必须逐字同形。两处各写一遍必然漂开,而漂开的表现
  // 是"主腿收紧了、web 腿还在放过"(或反过来把不该红的 web 腿按主腿额度判红)。
  const counts = baseline[keys.counts] ?? {}
  const radiusCounts = baseline[keys.radius] ?? {}
  const elementRadiusCounts = baseline[keys.element] ?? {}
  const waivers = baseline[keys.waivers] ?? {}
  /**
   * **登记额度与台账取较大者**(2026-12-15 立,第四个可选参数,默认空 = 既有调用逐字不变):
   * 台账是**棘轮**(只拦上升、从不放松),允许差异表登记的是**人审过的边界**
   * (带 owner / 理由 / 到期日,到期自动回红)。有效锚点 = 两者较大者:
   *  - 只取台账 ⇒ 已审边界被当成新违规 —— 2026-12-15 实测正是这一型:登记表读
   *    「超量 0」全绿,台账仍读「超锚点判红 3」(ModelList / ScreenStates / UserInfoCard);
   *  - 只取登记表 ⇒ 条目一旦被删该族回到零额度,且 count 按表内 note 是「实测差异处数」
   *    的快照,单靠它当棘轮 ⇒ 实测涨了顺手校准 count 就等于永不报红(白名单腐化)。
   * 取 max 同时保住两件事。完整理由与取舍见 `delegatedDiffAnchors` 头注。
   */
  const delegated = allowed instanceof Map ? allowed : delegatedDiffAnchors(allowed)
  const red = []
  const shrunk = []
  const waived = []
  for (const f of findings) {
    const n = diffCount(f)
    const rn = radiusCount(f)
    const en = elementRadiusCount(f)
    // 豁免判定只在这一处生效(规则本身在 waiverProblem,audit 里的字段只是同一规则的展示视图)。
    // 若两处各判一次,台账改一条就会一边认豁免、一边仍判红 —— 两处算同一件事必漂移,本仓记过多次。
    const w = waivers[f.name]
    if (w && !waiverProblem(w)) {
      waived.push({ name: f.name, diffCount: n, radiusCount: rn, elementRadiusCount: en })
      continue
    }
    /**
     * 有效锚点 = `max(台账, 登记额度)`。**不是把台账抬上去**:台账文件一个字不动,
     * 登记条目被删/到期时这里立刻回落到台账历史值 —— 那才是"额度被撤即回红"的那一半。
     */
    const anchor = Math.max(counts[f.name] ?? 0, delegated.get(`${f.name}|geometry`) ?? 0)
    const rAnchor = Math.max(radiusCounts[f.name] ?? 0, delegated.get(`${f.name}|radius`) ?? 0)
    const eAnchor = Math.max(
      elementRadiusCounts[f.name] ?? 0,
      delegated.get(`${f.name}|elementRadius`) ?? 0,
    )
    const over = []
    if (n > anchor) over.push(`几何/具名 ${n} > 锚点 ${anchor}`)
    if (rn > rAnchor) over.push(`圆角 ${rn} > 锚点 ${rAnchor}`)
    // RE 单独一维一锚点:它与 RD 的差别不是松紧,而是**判的是不是同一件事** ——
    // 合进 radiusCounts 会让"文件级值域变窄"替"同名元素新增分叉"顶掉名额(净零逃逸)。
    if (en > eAnchor) over.push(`同名元素圆角 ${en} > 锚点 ${eAnchor}`)
    if (over.length)
      red.push({
        name: f.name,
        diffCount: n,
        anchor,
        radiusCount: rn,
        radiusAnchor: rAnchor,
        elementRadiusCount: en,
        elementRadiusAnchor: eAnchor,
        over,
        named: f.named,
        geometry: f.geometry,
        radius: f.radius,
        elementRadius: f.elementRadius,
      })
    else if (n < anchor || rn < rAnchor || en < eAnchor)
      shrunk.push({
        name: f.name,
        diffCount: n,
        anchor,
        radiusCount: rn,
        radiusAnchor: rAnchor,
        elementRadiusCount: en,
        elementRadiusAnchor: eAnchor,
      })
  }
  /**
   * **台账腐烂判据**:台账里有某个组件名,而本轮实测**根本没产出这一族的差异记录** ⇒ 这个键
   * 是一个永远不可能被问责的存量额度。它的危害不是"多几行 JSON":下一次这一族重新被配对
   * (可达性回落、拆对声明被撤、组件复活)时,它自带一份免费额度,于是新分叉被静默吞掉。
   * `emitBaseline` 只按 findings 建键 ⇒ 谁哪次重生成台账都会顺手把它删掉,但**没人会知道曾经有过**;
   * 本判据把"删掉了"变成"当场红"。豁免过的族仍算有记录(它被 waived 记账,不是没扫到)。
   */
  const seen = new Set([
    ...findings.map((f) => f.name),
    ...findings
      .filter((f) => waivers[f.name] && !waiverProblem(waivers[f.name]))
      .map((f) => f.name),
    // 带"单侧档机读裁定账"(singleEndTiers 非空且豁免有效)的族即便本轮没产出几何分叉记录,
    // 也算"扫过了" —— 与上方注释"豁免过的族仍算有记录"同义:数值差收敛为零、只剩单侧档
    // 裁定账(由 single-end-tier-rulings 机读锁逐枚核档名/单侧性)的族,不该在收敛当天被
    // counts 旧键判成腐烂;否则与机读锁"counts 必须 >0"互锁成死局(2027-01-03 两次互咬)。
    // 只认带 singleEndTiers 的豁免 → 普通几何豁免收敛后仍按腐烂点名,不放松问责。
    ...Object.keys(waivers).filter(
      (n) =>
        waivers[n] &&
        !waiverProblem(waivers[n]) &&
        Array.isArray(waivers[n].singleEndTiers) &&
        waivers[n].singleEndTiers.length > 0,
    ),
  ])
  const rot = [
    ...new Set([
      ...Object.keys(counts).filter((k) => !seen.has(k)),
      ...Object.keys(radiusCounts).filter((k) => !seen.has(k)),
      ...Object.keys(elementRadiusCounts).filter((k) => !seen.has(k)),
    ]),
  ].sort()
  return { red, shrunk, waived, rot }
}

/**
 * 重出台账前的**单调性核对**:既有锚点只允许下降或持平,一律不得上升、不得整键消失。
 *
 * 为什么这条必须由工具判而不是写进散文让人记得看:`--emit-baseline` 的输出就是直接盖掉台账
 * 的那份文件。一旦某一轮在"判据覆盖面刚被扩过"的时刻重生成(票⑫就撞上过:提取式一放宽,
 * 端上一行未改而读数凭空多 10 档),旧台账里那些**本来就比实态低**的锚点会被"合法地"抬上去 ——
 * 从此那笔债没人再问责,而账面读起来像"已按实测重锚"。上升与消失都指向同一件事:
 * 这轮产出的不是更紧的锚点,是一次无人察觉的放松。
 *
 * **带有效豁免的族不参与本核对(与 `verdictOf` 同一条豁免短路)**:
 * `verdictOf` 对豁免过的族 `continue` ⇒ 它的三维锚点在提交链上从不被比较,是一笔**惰性记账**。
 * 对惰性记账判"上升=放松存量"是一台空转的尺子:它拦不住任何真实债务(债务只在未豁免族上生效),
 * 却会把一次合法的重锚整体拒之门外 —— 连带让同族**下降**的几何锚(实测 DrawerComponent 19→17)
 * 也写不进去,T8 因此长期红。所以这里的豁免短路**缩小的是假阳,不是保护**:
 * 未豁免族的上升/消失**照旧逐条拒绝**(由自检㊗钉死),豁免坏(空理由)时短路不生效(㊜)。
 * 关键:是否豁免取的是**待覆盖台账(prior)自己**登记的豁免,与 `verdictOf` 用的是同一份判定
 * (`waiverProblem`),绝不另写一套豁免规则 —— 两处算同一件事必漂移,本仓记过最多次。
 *
 * @returns {string[]} 空数组 = 可以落盘;否则每条是一个必须人工解释的破口。
 */
export function anchorRegression(prior, next, allowed = []) {
  const out = []
  const waivedSet = (map) =>
    new Set(Object.keys(map ?? {}).filter((n) => map[n] && !waiverProblem(map[n])))
  // 只豁免"prior 里带了有效理由"的族 —— 与 verdictOf 的 `w && !waiverProblem(w)` 逐字同形。
  // **两腿各用自己的豁免表**:拿主腿的名单去免 web 键的消失,等于"给这条腿写了理由就能让
  // 那条腿的锚点凭空蒸发" —— 而锚点消失正是本函数要拦的那件事(下一次分叉自带免费额度)。
  const waivedMain = waivedSet(prior?.waivers)
  const waivedWeb = waivedSet(prior?.[WEB_LEDGER.waivers])
  /**
   * **抬锚的唯一合法通道 = 额度搬家**(2026-12-15)。
   *
   * 本函数原本只允许下降或持平,理由是"覆盖面被扩宽时读数会凭空涨,那种涨不是真分叉"。
   * 但它对**另一端已弃用、这一端在正常演进**的场景没有出口:实测真涨了,既不能抬锚
   * (被这里拒)、又不能压回去(小程序不跟随),于是台账与实测永久脱节 —— 而 T8 钉着
   * 「逐组件实测数与台账锚点逐条相等」,脱节就意味着那一条永远红。
   *
   * 出口不能是"随手放行",必须是**额度搬家**:该族该维已在 `cross-end-allowed-diffs.json`
   * 登记为设计边界(带 owner / 理由 / 到期日),且**登记额度覆盖新值**(`cap >= after`)。
   * 这时抬锚不增加总敞口 —— 额度从"无理由的临时锚点"搬到"人审过、会到期的边界",
   * 而登记表那边有超量判红与到期判红两道闸接着管。
   * 没有登记、或登记额度不够覆盖 ⇒ 照旧拒(那才是真放松)。
   * web 腿的键没有维名 ⇒ `dim` 为 undefined ⇒ 走不到这条通道,与既有行为逐字一致。
   */
  const delegated = allowed instanceof Map ? allowed : delegatedDiffAnchors(allowed)
  const dimOf = {
    counts: 'geometry',
    radiusCounts: 'radius',
    elementRadiusCounts: 'elementRadius',
  }
  // web 腿的子账**必须一起核**:漏掉就是"主腿只允许下降、web 腿随便涨",而涨的那一份
  // 没人会去查(台账里明明写着"锚点只拦新增"—— 那是一句只对一半的账)。
  for (const key of [
    'counts',
    'radiusCounts',
    'elementRadiusCounts',
    WEB_LEDGER.counts,
    WEB_LEDGER.radius,
    WEB_LEDGER.element,
  ]) {
    const waivedNames = key.startsWith('web') ? waivedWeb : waivedMain
    const dim = dimOf[key]
    const before = prior?.[key] ?? {}
    const after = next?.[key] ?? {}
    for (const [name, v] of Object.entries(before)) {
      if (waivedNames.has(name)) continue
      if (!(name in after)) {
        /**
         * 键消失但**原值就是 0** ⇒ 锚点没变(缺键与 0 在 `verdictOf` 里同为锚点 0),
         * 删键只是清掉一条空账。`emitBaseline` 只按本轮 findings 建键,所以"这一族本轮
         * 真的一致、没进 findings"就会走到这里 —— 那是收紧方向,不是锚点蒸发。
         * 原值非 0 时照旧拒:那才是"钉过的存量凭空消失"。
         */
        if (v === 0) continue
        out.push(`${key}.${name} 整键消失(锚点消失 = 该族下一次分叉自带免费额度)`)
        continue
      }
      if (after[name] > v) {
        const cap = dim === undefined ? undefined : delegated.get(`${name}|${dim}`)
        if (cap !== undefined && cap >= after[name]) continue
        out.push(`${key}.${name} ${v}→${after[name]} 上升(收紧脚本只允许下降;无登记额度覆盖)`)
      }
    }
  }
  return out
}

export function emitBaseline(findings, prior = {}, webFindings = []) {
  const counts = {}
  const radiusCounts = {}
  const elementRadiusCounts = {}
  for (const f of findings) {
    counts[f.name] = diffCount(f)
    /**
     * 圆角锚点**恒写入(含 0)**:缺键与 0 在 verdictOf 里同为锚点 0,但把 0 显式记下来
     * 才能让人看出"这一维扫过了、确实同档" —— 只记非零项会让新收口的组件读成"没配账"。
     */
    radiusCounts[f.name] = radiusCount(f)
    // RE 同一条理由恒写 0。而且它现在全仓都是 0(HEAD 实测两侧元素名无一相同),
    // 恒写键正好把"这一维扫过了、是配对面为空"与"这一维没跑"分开。
    elementRadiusCounts[f.name] = elementRadiusCount(f)
  }
  /**
   * `pairingRejects` 必须**原样带走**:它是判据输入(哪些同名族不是同一个元素),不是存量数字。
   * 旧写法整对象重写会把别人的拆对声明冲掉 —— 冲掉的后果不是"少一行 JSON",而是那一族
   * 立刻回到"被当配对算差异"的状态,台账凭空多出 N 处"差异"(守门 83 的 `--update-baseline`
   * 冲掉他人审计台账,是同一型事故)。
   */
  const out = { counts, radiusCounts, elementRadiusCounts }
  /**
   * web 腿子账:**恒写,且与主腿分键**。同一组件名在两腿各自有差异时,共用一个锚点会让
   * "修掉 web 那一侧"顶掉主腿名额(净零逃逸)。几何维这一腿不判 ⇒ `webCounts` 恒 0,
   * 但键必须留在台账里 —— 缺键与 0 在 verdictOf 里同为锚点 0,而"这一维扫过了、确实 0"
   * 与"这一维没跑"只有靠键在不在才分得开(与 radiusCounts / elementRadiusCounts 同一条理由)。
   */
  const webCounts = {}
  const webRadiusCounts = {}
  const webElementRadiusCounts = {}
  /**
   * web 腿**不让路**:`cross-end-allowed-diffs.json` 的 `component` 是主腿(小程序↔RN)的
   * 组件名,表里没有腿维度。拿同一份键集去放行 web 腿,会让"web 腿里恰好同名的组件"继承
   * 一份它从未被审过的额度 —— 那是把主腿的人审结论挪给另一条腿用。
   */
  for (const f of webFindings) {
    webCounts[f.name] = diffCount(f)
    webRadiusCounts[f.name] = radiusCount(f)
    webElementRadiusCounts[f.name] = elementRadiusCount(f)
  }
  out[WEB_LEDGER.counts] = webCounts
  out[WEB_LEDGER.radius] = webRadiusCounts
  out[WEB_LEDGER.element] = webElementRadiusCounts
  /**
   * `waivers` 也必须**按族带过去**,不得整图清零:它是"这一族为什么允许不同形"的判断记录
   * (AGENTS O81:台账 `waivers` 恒空本身就是违规 —— 101 档一处理由都没写过就是上一轮的状态)。
   * 旧写法在这里写死 `waivers: {}`,一次重锚就把 13 条带现读命令的理由全冲掉,而账面只看得到
   * "counts 变小了"—— 与上面 pairingRejects 那段是同一型事故,只是这次是自家门自己犯。
   * 只保留**本轮仍有差异**的族;差异归零的族把理由撤下并**在 stderr 点名**(理由不再需要,
   * 但"哪一族的账清了"必须看得见,不得静默)。
   */
  const priorWaivers = prior && prior.waivers ? prior.waivers : {}
  const waivers = {}
  const retired = []
  for (const [name, w] of Object.entries(priorWaivers)) {
    if ((counts[name] ?? 0) > 0) waivers[name] = w
    else retired.push(name)
  }
  out.waivers = waivers
  /**
   * web 腿的豁免表同理必须**按族带过去**,而且它的"仍有差异"判据**不能沿用主腿那一把尺**:
   * web 腿的豁免筛选必须**用本腿自己的三个计数键**(G/RD/RE)判"还有没有差异":只用主腿口径会让
   * 每条 web 豁免在第一次重锚时被静默撤下 —— 撤下的表现不是红,而是那一族回到"锚点还在、理由没了"的状态,
   * 下一个人无从知道它为什么允许不同形。所以本腿按**它自己真在量的那三维**(G / RD / RE)筛。
   */
  const priorWebWaivers = prior && prior[WEB_LEDGER.waivers] ? prior[WEB_LEDGER.waivers] : {}
  const webWaivers = {}
  const webRetired = []
  for (const [name, w] of Object.entries(priorWebWaivers)) {
    if (
      (webRadiusCounts[name] ?? 0) > 0 ||
      (webElementRadiusCounts[name] ?? 0) > 0 ||
      (webCounts[name] ?? 0) > 0
    )
      webWaivers[name] = w
    else webRetired.push(name)
  }
  out[WEB_LEDGER.waivers] = webWaivers
  if (webRetired.length)
    console.error(
      `  ⓘ web 腿本轮差异归零、理由随之撤下的族:${webRetired.join(', ')}(同样须回查是否只是覆盖面变窄)`,
    )
  if (retired.length)
    console.error(
      `  ⓘ 本轮差异归零、理由随之撤下的族:${retired.join(', ')}(若它们并非真被修好,而是判据覆盖面变窄,须回查)`,
    )
  // 台账里非判据、但必须留存的元数据(版本号一丢,读台账的人就不知道它是哪一版格式)
  if (prior && prior.ledgerVersion !== undefined) out.ledgerVersion = prior.ledgerVersion
  if (prior && prior.pairingRejects) out.pairingRejects = prior.pairingRejects
  // 别名表与拆对表同理:它是**配对判据的输入**,不是存量数字。重写台账把别人登记的别名冲掉,
  // 那一族立刻回到"射程外零判据"的状态 —— 而账面看什么都正常(这条族从没在 counts 里出现过)。
  if (prior && prior.aliases) out.aliases = prior.aliases
  return out
}

export function parseBaseline(text, where) {
  try {
    return JSON.parse(text)
  } catch {
    throw new Undetermined(`${BASELINE_REL}(${where})不是合法 JSON —— 台账坏了不得当豁免用`)
  }
}

/** 台账缺席 = 空锚点(全判红)。这是"新门先入库台账再接线"的强制顺序,不得靠缺文件蒙绿。 */
function chooseBaseline(t) {
  return t === null || t === undefined ? {} : parseBaseline(t, 'ledger')
}

function loadBaseline(repoRoot, face) {
  const spec = (face === 'staged' ? ':' : 'HEAD:') + BASELINE_REL
  const got = catBatch(repoRoot, [spec], { maxBuffer: 1 << 24 })
  return chooseBaseline(got.get(spec))
}

/**
 * 允许差异登记表与台账同面取材(§0.4):默认 HEAD blob,`--staged` 判索引。
 * 缺席 ≠ 空表:`present:false` 由调用侧另计一条红(删表不能变成"全部允许");
 * 解析失败 ≠ 没登记:返回 `problem`,同样由调用侧判红(坏台账不得当豁免用)。
 */
function loadAllowedDiffs(repoRoot, face) {
  const spec = (face === 'staged' ? ':' : 'HEAD:') + ALLOWED_DIFFS_REL
  const got = catBatch(repoRoot, [spec], { maxBuffer: 1 << 24 })
  const text = got.get(spec)
  if (text === null || text === undefined) return { entries: [], present: false, problem: null }
  try {
    const doc = JSON.parse(text)
    if (!doc || typeof doc !== 'object' || !Array.isArray(doc.entries))
      return { entries: [], present: true, problem: 'entries 不是数组(允许差异登记表坏了)' }
    return { entries: doc.entries, present: true, problem: null }
  } catch (e) {
    return { entries: [], present: true, problem: `不是合法 JSON:${e?.message ?? e}` }
  }
}

/**
 * web 路由 → `apps/web/app` 下 page.tsx 的清单索引。Next 的分组目录 `(main)/(auth)` 不是路由段,
 * 解析时剥掉;同一路由若有多份 page(极少),只记首份并留 `duplicates` 由调用方报名 ——
 * 静默选一份与主门 pickCandidate 纪律同型。
 */
function webRouteIndex(webFiles = []) {
  const map = new Map()
  const duplicates = []
  for (const f of webFiles) {
    const m = /^apps\/web\/app\/(?:\([^/]+\)\/)?([^/]+(?:\/[^/]+)*)\/page\.(?:tsx|jsx)$/.exec(f)
    if (!m) continue
    if (map.has(m[1])) {
      duplicates.push({ route: m[1], first: map.get(m[1]), duplicate: f })
      continue
    }
    map.set(m[1], f)
  }
  return { map, duplicates }
}

/**
 * 账本 → web↔RN 配对表(**纯函数**)。
 * 只认 `status=aligned` 且 `data.evidence` 以 `<rn>:` 开头的行(evidence 是这一条配对的唯一锚点);
 * 其余行(缺锚点 / web 路由解析不到 page / RN 文件不在被审面 / 重复路由)一律进 `pending`,
 * 由人确认后再补账 —— 推导不出的不猜、不按名字硬配。
 *
 * `data.webEvidence`(2026-11-02 增,五维几何读数的 web 取证件):`<web 路径>:<行>`,可选。
 * 为什么需要:不少 web 路由的 `page.tsx` 只是屏壳(渲染全在子组件里),页面自身五维零读数 ⇒
 * web↔RN 那一维只能报 one-sided(数据缺口),永远判不了。锚点把"这一屏的几何在哪份文件里"写成
 * 可复核的一行,读数面因此从"page.tsx 一份"扩到"page.tsx ∪ 取证件"。
 * 校验两条(不合格进 pending,不猜):①必须是 `<路径>:<行>` 形态;②路径必须落在 web 取证件面
 * (`apps/web/**` ∪ `packages/ui-react/**` —— web 的设计系统就住后一份)。
 */
function buildWebRnPairs(ledgerText, webFiles = [], rnFiles = [], webEvidenceFiles = null) {
  const pairs = []
  const pending = []
  const problems = []
  if (typeof ledgerText !== 'string' || !ledgerText.trim())
    return { pairs, pending, problems: [{ line: 0, why: '配对账本取不到或为空' }] }
  const { map: routeMap, duplicates } = webRouteIndex(webFiles)
  for (const d of duplicates)
    pending.push({ web: d.route, rn: '', why: `同一路由多份 page:${d.first} / ${d.duplicate}` })
  const rnSet = new Set(rnFiles)
  const evidenceSet =
    webEvidenceFiles instanceof Set ? webEvidenceFiles : new Set(webEvidenceFiles ?? [])
  const seen = new Set()
  const lines = ledgerText.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue
    let row
    try {
      row = JSON.parse(line)
    } catch {
      problems.push({ line: i + 1, why: '不是合法 JSON' })
      continue
    }
    if (!row || row.status !== 'aligned') continue
    const route = String(row.web ?? '')
    const rn = String(row.rn ?? '')
    const evidence = row.data?.evidence
    if (!route || !rn) {
      pending.push({ web: route, rn, why: '行缺 web/rn' })
      continue
    }
    if (seen.has(route)) {
      pending.push({ web: route, rn, why: '同一路由重复登记(保留首条,其余待确认)' })
      continue
    }
    if (typeof evidence !== 'string' || !evidence.startsWith(`${rn}:`)) {
      pending.push({ web: route, rn, why: 'data.evidence 未锚定 rn 文件(自动推导不了)' })
      continue
    }
    const web = routeMap.get(route)
    if (!web) {
      pending.push({ web: route, rn, why: 'web 路由解析不到 page.tsx' })
      continue
    }
    if (!rnSet.has(rn)) {
      pending.push({ web: route, rn, why: 'RN 屏文件不在被审面' })
      continue
    }
    const webEvidenceRaw = row.data?.webEvidence
    let webEvidence = null
    if (webEvidenceRaw !== undefined && webEvidenceRaw !== null) {
      // 只要求**开头**能锚定 `path:行号`,不要求整串就是路径(2026-11-26):
      // 登记表里有 `path:96 GET /api/x;:112 DELETE /api/y` 这种「行号 + 该行做了什么」的
      // 写法。它比裸路径信息更多,却因尾部说明被判「未判定」。锚定取首个 path:行 即可,
      // 尾部说明不影响「这条证据来自这个文件的这一行」的判据。
      // 仍要求以路径开头(: `.exec` 从 0 位起),纯文本描述照样锚不上 ⇒ 判别力没有放松。
      const anchored = /^(.+?):(\d+(?:,\d+)*)/.exec(String(webEvidenceRaw))
      if (!anchored) {
        pending.push({
          web: route,
          rn,
          why: `data.webEvidence 不是 <web 路径>:<行> 形态:${webEvidenceRaw}`,
        })
        continue
      }
      const webFile = anchored[1]
      if (!evidenceSet.has(webFile)) {
        pending.push({ web: route, rn, why: `data.webEvidence 文件不在 web 取证件面:${webFile}` })
        continue
      }
      webEvidence = webFile
    }
    seen.add(route)
    pairs.push({ name: route, web, rn, evidence, webEvidence })
  }
  return { pairs, pending, problems }
}

/** 对称差:webOnly = 只在 web 侧出现;rnOnly = 只在 RN 侧出现。 */
function setDiff(webSet, rnSet) {
  return {
    webOnly: [...webSet].filter((v) => !rnSet.has(v)),
    rnOnly: [...rnSet].filter((v) => !webSet.has(v)),
  }
}

/**
 * **web↔RN 五类几何维(advisory)**。与既有 web 腿(web↔小程序、文件级档集合)分开记账:
 * 这一腿问的是"同一屏在 web 与 RN 上,宽高/内边距/间距/圆角/字号五类各自是否同档"。
 * 口径:
 *  - 两侧同一维**都有读数**才判;一侧空 ⇒ 进 `oneSided` 名单(数据缺口,不冒充分叉);
 *  - 两侧都空 ⇒ 进 `noData` 名单(没量到 ≠ 同档);
 *  - 默认 advisory,返回值里的 `findings` 不折进退出码;误报由 allowed-diff 的
 *    `webRnGeometry` 键承接(见 webRnAllowedVerdict)。
 */
function webRnGeometryAudit(pairRows, text, radiusTable, tiers = {}, cssVars = null) {
  const findings = []
  const undetermined = []
  const oneSided = []
  const judged = []
  const dimCoverage = Object.fromEntries(WEB_RN_GEOMETRY_DIMS.map((d) => [d, 0]))
  for (const p of pairRows ?? []) {
    const a = text?.[p.web]
    const b = text?.[p.rn]
    /**
     * web 取证件(`data.webEvidence` 锚)与 page.tsx **并集**:屏壳的 `px-4 space-y-*` 与屏内组件
     * 的盒档/字号/圆角都是这一屏看得见的档,只取锚文件会把屏壳读数删掉(那是另一种失明),只取
     * page 则回到"子组件里的档全看不见"。两条腿都缺 ⇒ 才判 undetermined。
     */
    const ev = p.webEvidence ? text?.[p.webEvidence] : null
    if (
      typeof a !== 'string' ||
      typeof b !== 'string' ||
      (p.webEvidence && typeof ev !== 'string')
    ) {
      undetermined.push({ name: p.name, why: 'web 或 RN 正文取不到 ⇒ 这一对没判' })
      continue
    }
    const ga = readGeometry(a, 'rn', tiers, cssVars)
    const gb = readGeometry(b, 'rn', tiers, cssVars)
    const ge =
      p.webEvidence && p.webEvidence !== p.web ? readGeometry(ev, 'rn', tiers, cssVars) : null
    const webDims = {
      widthHeight: new Set(ga.dims.widthHeight),
      padding: new Set(ga.dims.padding),
      spacing: new Set(ga.dims.spacing),
      fontSize: new Set(ga.dims.fontSize),
    }
    if (ge) for (const d of Object.keys(webDims)) for (const v of ge.dims[d]) webDims[d].add(v)
    const ra = new Set(radiusTable ? radiusSetOf(a, radiusTable) : [])
    if (radiusTable && p.webEvidence && p.webEvidence !== p.web)
      for (const v of radiusSetOf(ev, radiusTable)) ra.add(v)
    const rb = new Set(radiusTable ? radiusSetOf(b, radiusTable) : [])
    const dimSets = {
      widthHeight: setDiff(webDims.widthHeight, gb.dims.widthHeight),
      padding: setDiff(webDims.padding, gb.dims.padding),
      spacing: setDiff(webDims.spacing, gb.dims.spacing),
      radius: setDiff(ra, rb),
      fontSize: setDiff(webDims.fontSize, gb.dims.fontSize),
    }
    const counts = {}
    let total = 0
    let judgedDims = 0
    for (const d of WEB_RN_GEOMETRY_DIMS) {
      const webN = d === 'radius' ? ra.size : webDims[d].size
      const rnN = d === 'radius' ? rb.size : gb.dims[d].size
      if (!webN && !rnN) {
        counts[d] = { webOnly: [], rnOnly: [], status: 'no-data' }
        continue
      }
      if (!webN || !rnN) {
        counts[d] = { ...dimSets[d], status: 'one-sided', webCount: webN, rnCount: rnN }
        oneSided.push({ name: p.name, dim: d, webCount: webN, rnCount: rnN })
        continue
      }
      judgedDims++
      dimCoverage[d]++
      const n = dimSets[d].webOnly.length + dimSets[d].rnOnly.length
      counts[d] = { ...dimSets[d], status: n ? 'diff' : 'same', webCount: webN, rnCount: rnN }
      total += n
    }
    if (judgedDims === 0) {
      undetermined.push({ name: p.name, why: '五维两侧都没有可判定读数 ⇒ 零判据(不是"两端同值")' })
      continue
    }
    judged.push(p.name)
    if (total > 0)
      findings.push({
        name: p.name,
        web: p.web,
        rn: p.rn,
        evidence: p.evidence,
        // 取证件只在有锚的行出现(逐条可复核;`web` 仍是路由的 page.tsx)
        webEvidence: p.webEvidence ?? null,
        dims: counts,
        diffCount: total,
        judgedDims,
      })
  }
  return {
    pairCount: (pairRows ?? []).length,
    judgedPairs: judged.length,
    findings,
    undetermined,
    oneSided,
    dimCoverage,
  }
}

/**
 * web↔RN 差异的登记核销(**advisory**):只认 `key=webRnGeometry` 的条目。
 * 未登记只报数**不进退出码** —— 新判据先以 advisory 上线,误报由登记表承接后才可能转判红。
 */
function webRnAllowedVerdict(findings, entries = [], { today = allowedDiffTodayISO() } = {}) {
  const invalid = []
  const expired = []
  const over = []
  const matched = []
  const shrunk = []
  const unregistered = []
  const map = new Map()
  for (const e of Array.isArray(entries) ? entries : []) {
    if (!e || e.key !== 'webRnGeometry') continue
    const why = allowedDiffProblem(e)
    if (why) {
      invalid.push({ component: e?.component ?? '(未知)', key: e.key, why })
      continue
    }
    if (map.has(e.component)) {
      invalid.push({ component: e.component, key: e.key, why: '同一 component 重复登记' })
      continue
    }
    map.set(e.component, e)
  }
  for (const f of findings ?? []) {
    const n = f.diffCount ?? 0
    if (!n) continue
    const e = map.get(f.name)
    if (!e) {
      unregistered.push({ component: f.name, count: n, why: `未登记 web↔RN 差异 ${n} 处` })
      continue
    }
    if (e.expires < today) {
      expired.push({ component: f.name, count: n, expires: e.expires })
      continue
    }
    if (n > e.count) {
      over.push({ component: f.name, count: n, allowed: e.count })
      continue
    }
    if (n < e.count) shrunk.push({ component: f.name, count: n, allowed: e.count })
    else matched.push({ component: f.name, count: n })
  }
  return { invalid, expired, over, matched, shrunk, unregistered, used: map.size }
}

export function faceFromArgv(argv) {
  const { face, error } = faceFromArgvOf(argv, { def: 'head' })
  // 把 error 当 face 往下传 = --staged 静默按 HEAD 判,账面却读成"审过本次提交的那一份"。
  if (error) throw new Undetermined(error)
  if (face === 'worktree')
    throw new Undetermined('本门不开工作树档:共享工作树滞后 HEAD,按磁盘判会把错数写回台账')
  return face
}

function main(argv, repoRoot = ROOT) {
  const pairAll = argv.includes('--pair-all')
  let face, collected, baseline, allowedDoc
  let rejProblems = []
  let rejNames = []
  let aliases = {}
  try {
    face = faceFromArgv(argv)
    baseline = loadBaseline(repoRoot, face)
    // 允许差异表与台账同面取材:两面必须来自同一枚提交,否则"索引里登记了、HEAD 面没登记"会互相打脸。
    allowedDoc = loadAllowedDiffs(repoRoot, face)
    /** 拆对声明先校验再喂给 collect:一条坏声明(无理由 / 过期 / 不是对象)必须判红,
     *  绝不能因为"解析不出"就退回默认档继续把这条族当配对算。 */
    const rej = baseline.pairingRejects ?? {}
    rejNames = Object.keys(rej)
    rejProblems = rejNames
      .map((n) => ({ name: n, why: rejectProblem(rej[n]) }))
      .filter((x) => x.why)
    aliases = baseline.aliases ?? {}
    // `rej` 一起喂进去:拆对从"一条全局名单"变成"按腿的声明",而**形状判定只住在 rejectProblem /
    // rejectLegs 那一处**。调用方不得再判断形状(两处各写一遍必漂,而漂开的表现是"该拆的腿没拆、
    // 不该拆的那条腿被静默摘线")。
    collected = collect(repoRoot, face, { pairAll, rejected: rejNames, rejectMap: rej, aliases })
  } catch (e) {
    if (e instanceof Undetermined) {
      console.log(`⚠️ 无法判定:${e.message}`)
      return 2
    }
    throw e
  }
  /**
   * **额度唯一归属的一次性规整**(2026-12-15):同一份键集喂给四道判据 ——
   * `audit` 内的 `verdictOf`、web 腿的 `verdictOf`、`emitBaseline`、`anchorRegression`。
   * 四处各算一次必然漂开,而漂开的表现是"主腿让路了、重出台账又把键写回去"。
   */
  /**
   * **登记额度**(不是"移交集合"):与台账**取较大者**,不替换台账。
   * 台账是棘轮、登记表是人审边界,两者各管一半;取 max 同时保住
   * "已审边界不算新违规"与"边界撤销即回落到历史值判红"。详见 `delegatedDiffAnchors` 头注。
   */
  const delegated = delegatedDiffAnchors(allowedDoc.entries)
  const res = audit(
    collected.pairs,
    collected.text,
    baseline,
    collected.tiers,
    collected.radius,
    collected.styles ?? {},
    collected.classArmCss ?? {},
    collected.cssVars ?? null,
    delegated,
  )
  /**
   * web 腿(与主腿**分开记账**):同一组件名在主腿与 web 腿各自有一份差异时,共用一个锚点会让
   * "修掉了 web 那一侧"顶掉主腿的名额(净零逃逸,守门 134 扩布尔档键同一课)。所以子账独立、
   * 判序复用 `verdictOf`(只换 keys),两腿的红各自进退出码。
   */
  const web = webRadiusAudit(
    collected.webPairs,
    collected.text,
    collected.radius,
    collected.styles ?? {},
    collected.tiers,
    collected.classArmCss ?? {},
    collected.cssVars ?? null,
  )
  const webVerdict = verdictOf(web.findings, baseline, WEB_LEDGER)
  /**
   * web↔RN 五维腿(2026-11-02 立,Phase 2):账本配对的屏级 web↔RN 勤务。
   * **advisory**:findings 不折进退出码;`unregistered` 只是"这条差异还没进允许差异表"的读数,
   * 误报由 `key=webRnGeometry` 的登记条目承接(见 webRnAllowedVerdict)。
   */
  const webRn = webRnGeometryAudit(
    collected.webRnPairs,
    collected.text,
    collected.radius,
    collected.tiers,
    collected.cssVars ?? null,
  )
  const webRnVerdict = webRnAllowedVerdict(webRn.findings, allowedDoc.entries)
  /**
   * 允许差异登记判据(2026-11-02 立):与 `verdictOf` 分开两本账。判的是"这条差异有没有登记、
   * 登记有没有到期、读数有没有超过登记额度",不是"存量锚点有没有上升"。三条都要进退出码:
   * 没有 `unregistered` 支,删掉登记表就能让全部分叉安静下来;没有 `expired` 支,白名单会腐化。
   * `present:false` 也计一条红:登记表缺席时"所有差异都未登记",不能读成"没有任何差异"。
   */
  const allowed = allowedDiffVerdict(res.findings, allowedDoc.entries)
  const allowedRed =
    allowed.red.length + (allowedDoc.problem ? 1 : 0) + (allowedDoc.present ? 0 : 1)
  /**
   * 台账里"被 web 腿钉过"的族名单。**在 JSON 分支之前算**:`--json` 那一支也在同一块作用域里,
   * 放到函数末尾会让它读到 TDZ 中的 const(症状是崩溃,不是"少一个字段")。
   */
  const webPriorKeys = Object.keys(baseline[WEB_LEDGER.radius] ?? {}).filter(
    (n) =>
      (baseline[WEB_LEDGER.radius]?.[n] ?? 0) > 0 || (baseline[WEB_LEDGER.counts]?.[n] ?? 0) > 0,
  )
  // 同样在 `--json` 分支之前算好(TDZ 纪律同 webPriorKeys):json 的 webUnreachable 字段要用。
  const wPrunedJson = (collected.webUnreachableLegs ?? []).map((u) => ({
    name: u.name,
    legs: u.legs,
  }))
  /**
   * ── RS 根槽位维(台账 G-629)读数 ─────────────────────────────────
   * 同样**必须在 `--json` 分支之前算好**:json 要暴露 `rootSlot`,退出码要折 `rsRed`。
   * 放在分支之后 = json 少一个字段而退出码少一条判红,两者都不报错 —— 那一维就成了
   * "有判据而没人调度"的状态,账面读起来仍全绿(自检 KU 就是钉这一点的)。
   */
  const rs = rootSlotAudit(
    collected.pairs,
    collected.text,
    collected.radius,
    collected.styles ?? {},
  )
  let rsRed = []
  if (rs.findings.length && face !== 'head') {
    const base = collect(repoRoot, 'head', { pairAll, aliases })
    const baseRs = rootSlotAudit(base.pairs, base.text, base.radius, base.styles ?? {})
    rsRed = rootSlotDelta(rs.findings, baseRs.findings)
  }
  /**
   * ── CS 取用形态覆盖面(`*.module.css` / CSS-in-JS;台账 L28828 空白②)──────
   * 这一维管的不是"两端长得不一样",而是**尺子看得见哪些形态**:盒档写在 `.module.css` 里、
   * 或写在 `styled.div\`…\`` 的模板串里时,它到底有没有被并进 G/RD/RE/RS 的取材面。
   * 立因是"读数口径 = 组件源文本 + 本地样式表"那句自述**曾经不成立**:识别式只认副作用式
   * import,而 CSS Module 必须写成绑定式(`import styles from './Card.module.css'`),于是那一侧
   * 盒档整面隐身,账面却读起来像"该侧没写档"(= 凭空多出一条对面独有的分叉)。
   *
   * 三条读数分开,**不得折成一个数**:
   *  - `byForm` 覆盖面 census:各形态在配对射程内的取用腿数。候选 0 只说明"该形态在配对腿里
   *    没取用",**不说明全仓没有、更不说明两端同形态**(§0.3:没判的不得写成判过)。
   *  - `unresolvedModule`(未判定):腿引用了 `.module.css` 而被审面取不到该文件 ⇒ 那一侧盒档
   *    没量,已随 `undeterminedEdges` 逐条点名;这里只汇总,不冒红(文件真不存在也是合法态)。
   *  - `cs1`(判红):**现算的样式表 / CSS-in-JS 清单 ↔ collect 实际登记并进的清单**两处不等。
   *    两处共用同一份识别式 ⇒ 健康树恒 0,不违反 §12e(它拦的是下一次有人把识别式改窄:
   *    覆盖面被拆台时不必 grep 源码就能当场红)。
   * 算在 json 分支之前:人读面与机器面必须读同一次 census,各算一遍就是两把尺子。
   */
  const cs = styleFormCensus(
    [
      ...(collected.pairs?.pairs ?? []).flatMap((p) => [
        { name: p.name, side: 'miniapp', file: p.miniapp },
        { name: p.name, side: 'rn', file: p.rn },
      ]),
      ...(collected.webPairs ?? []).flatMap((p) => [
        { name: p.name, side: 'miniapp', file: p.miniapp },
        // web 腿的第二条腿装在 `rn` 字段里(配对判据复用 `scan`,字段名不动的理由见 SIDES 头注)。
        { name: p.name, side: 'web', file: p.rn },
      ]),
    ],
    collected.text,
    collected.styleSources ?? {},
  )
  const csRed = cs.cs1
  if (argv.includes('--emit-baseline')) {
    const next = emitBaseline(res.findings, baseline, web.findings)
    /**
     * 重出台账前必须先过**单调性核对**:既有锚点上升或整键消失一律拒绝落盘。
     * 这条闸的存在理由不是"有人手滑",而是覆盖面被扩宽的那一枚提交必然抬高读数
     * (票⑫:提取式一放宽,端上一行未改而凭空多 10 档)—— 那一刻 `--emit-baseline` 的产物
     * 看上去就是"按实测重锚过了",而它实际做的是一次无人察觉的放松。
     * 说明走 console.error + 非零退出:T13 钉的就是这个分支的 stdout 只能是 JSON。
     */
    const regress = anchorRegression(baseline, next, delegated)
    if (regress.length) {
      console.error(
        `× 拒绝出台账:锚点只允许下降或持平,下列 ${regress.length} 条上升/消失 ⇒ ` +
          '要么判据刚被扩宽(那这些不是真分叉,须先甄别),要么是要放松存量(那不该由这一步做)',
      )
      for (const r of regress) console.error(`  - ${r}`)
      return 1
    }
    console.log(JSON.stringify(next, null, 2))
    /**
     * 说明行一律走 stderr:这条模板的既定用法就是 `--emit-baseline > <台账文件>`,
     * 把它打进 stdout 等于把一句散文追加进 JSON 文件 —— 实测砸出来的
     * `SyntaxError: Unexpected token 模` 会让 lint-staged 在提交当场崩掉(而 JSON 看起来"像"是门产的合法物)。
     */
    console.error(
      `模板按 ${FACE_TXT[face]} 面生成;逐条核过再放进 ${BASELINE_REL}(它是存量锚点,不是合格证)`,
    )
    return 0
  }
  if (argv.includes('--json')) {
    console.log(
      JSON.stringify({
        face,
        pairAll,
        pairCount: res.pairCount,
        findings: res.findings.map((f) => ({
          name: f.name,
          diffCount: diffCount(f),
          radiusCount: radiusCount(f),
          radius: f.radius,
          elementRadiusCount: elementRadiusCount(f),
          elementRadius: f.elementRadius,
          lang: f.lang,
          // 与 web 腿**同键同形**(此前主腿 json 没有 geometry/geoUnreadable,读 json 的脚本
          // 只能去 parse 人读面那一行 —— 而"未判定几枚"在机器面根本不存在,等于没报)。
          geometry: f.geometry,
          geoUnreadable: f.geoUnreadable,
          cssVar: f.cssVar,
        })),
        // RE 的射程边界也要能被机器读:下一票(给两腿立同一套元素名)的输入就是这两列名单。
        radiusUnpaired: res.radiusUnpaired ?? [],
        // 解值覆盖面与未判定名单同样进机器面:口径按读过的每条腿(见 audit 的 cssVarCover 头注),
        // 只对 findings 求和会把解掉后归零的族说成"没解掉"。
        cssVarCover: res.cssVarCover,
        geoUnjudged: res.geoUnjudged,
        unreachable: (collected.unreachableLegs ?? []).map((u) => ({ name: u.name, legs: u.legs })),
        undeterminedEdges: (collected.undeterminedEdges ?? []).length,
        // 配对射程也要能被机器读:下一票(按语义槽配对)的输入就是这两份名单,
        // 只在人读面打印的话,它又得靠复制粘贴终端输出当数据源 —— 那是会腐烂的取证。
        onlyMiniappNames: collected.pairs?.onlyMiniappNames ?? [],
        onlyRnNames: collected.pairs?.onlyRnNames ?? [],
        aliasPairs: (collected.pairs?.pairs ?? [])
          .filter((p) => p.aliased)
          .map((p) => ({ name: p.name, miniapp: p.miniapp, rn: p.rn })),
        aliasProblems: collected.pairs?.aliasProblems ?? [],
        // 同侧多候选与出口链的判定材料也要能被机器读 —— 只印人读面,下一票就得抄终端输出当数据源。
        multiCandidates: collected.pairs?.multiCandidates ?? [],
        exitNotes: collected.exitNotes ?? [],
        red: res.red,
        waived: res.waived.length,
        /**
         * 允许差异登记表(2026-11-02 立)。机器面与退出码读同一次 `allowed`:
         * `unregistered` 是"没登记的差异",`expired` 是"登记到期而差异仍在",二者都必须红。
         */
        allowedDiff: {
          registry: allowedDoc.present ? 'present' : 'absent',
          problem: allowedDoc.problem ?? null,
          registered: allowedDoc.entries.length,
          matched: allowed.matched.length,
          unregistered: allowed.unregistered.length,
          expired: allowed.expired.length,
          over: allowed.over.length,
          shrunk: allowed.shrunk.length,
          invalid: allowed.invalid.length,
          platform: allowed.platform,
          delegated: allowed.delegated.length,
          red: allowed.red,
        },
        /**
         * RS(根槽位维):**层**进入判据的读数。它与 RD 并列而非替换 ——
         * RD 的 `radiusSeen` 只说明两端文件里出现过的档集合,而集合相等**不证明同一元素同档**
         * (台账 G-629:小程序在组件根、RN 在外层 wrapper,`[4,6,8]` 对 `[4,6,8]` ⇒ 圆角维恒 0)。
         * `undetermined` 必须一起进 json:空 `findings` 有两个来源(真的一致 / 判据瞎了),
         * 只给 `findings` 这两者在机器面上分不开。
         */
        rootSlot: {
          findings: rs.findings,
          undetermined: rs.undetermined,
          rootAliasSame: rs.rootAliasSame ?? [],
          red: rsRed.map((x) => x.name),
        },
        /**
         * CS 取用形态覆盖面(台账 L28828 空白②)。机器面必须一起给出 `legs/scanned` 两列:
         * 只给 `byForm` 的话,"这一形态候选 0"与"这条腿的源文本根本没读到"在 JSON 里分不开,
         * 而后者是本门最不该被读成"没有取用"的那种。
         */
        styleForm: cs,
        // 裸档取用也要能被机器读(G-978049② 立项 / G-277② 落地):"同批重锚三本账"的前提已按
        // import 面复裁推翻(守门 77 不 import radius-tokens、150 走 radius-roles 自带提取式且
        // 早已认裸档、128 锚点零位移),这两份名单是复裁结论与后续审计的机器可读输入 ——
        // 只印人读面就等于把取证退回复制粘贴终端输出。
        bareRounded: collected.bareRounded ?? null,
        // 类臂解析维(G-16(ii),只报数):机器面要能读到"查无定义 / 未判定"两份名单 ——
        // 只印人读面的话,下一票(转判红)又得抄终端输出当数据源。
        classArm: collected.classArm ?? null,
        // 类臂声明体并入几何的面(机器面):只给计数的话,"并了 0 份"与"没接线"分不开。
        classArmGeometryFiles: Object.keys(collected.classArmCss ?? {}),
        // web 腿也要能被机器读:只有人读面的话,下一票(把 web 的几何也纳进来)就得抄终端输出当数据源。
        web: {
          pairCount: web.findings.length,
          /** 只量圆角档是**这一腿的设计边界**,不是"几何已确认相同" —— 把它写进读数旁边,
           *  否则 `webRed: 0` 会被读成"web 与小程序已一致"。 */
          dimension:
            'G+RD+RE(文件级几何档 / 文件级档值集合 / 同名元素档);IC 与 RS 未判;' +
            'web↔RN 五维几何见 webRn(advisory)',
          findings: web.findings.map((f) => ({
            name: f.name,
            miniapp: f.miniapp,
            web: f.web,
            /**
             * 机器面必须与主腿**同键同形**(diffCount / radiusCount / elementRadiusCount + 原始集合)。
             * 此前只递 `radius`,于是 `web.findings[i].geometry` 在 json 里根本不存在,而同一份
             * json 的 `web.red[i].geometry` 有值 —— 两个字段在同一台输出机上互不吻合,读 json 的
             * 人或脚本会得出"这腿没判几何"的结论,而报告行明明点出了分叉。
             */
            diffCount: diffCount(f),
            radiusCount: radiusCount(f),
            elementRadiusCount: elementRadiusCount(f),
            geometry: f.geometry,
            named: f.named,
            radius: f.radius,
            elementRadius: f.elementRadius,
          })),
          red: webVerdict.red,
          shrunk: webVerdict.shrunk,
          undetermined: web.undetermined,
          blocked: collected.webBlocked ?? null,
          // 被拆掉的 web 腿配对也要能被机器读:只印人读面的话,"这一族为什么不在账上"就只能靠
          // 抄终端输出当取证(与 aliasPairs / multiCandidates 那两处同一条理由)。
          rejected: (collected.webRejected ?? []).map((x) => ({
            name: x.name,
            miniapp: x.miniapp,
            web: x.rn,
          })),
          // 被端入口可达性剔掉的 web 腿配对也要能被机器读(与主腿 unreachable 同一条要求)。
          webUnreachable: wPrunedJson,
          webReachSuspended: collected.webReachNote ?? null,
          ghostRed: webPriorKeys.length && !web.findings.length ? webPriorKeys : [],
        },
        /**
         * web↔RN 五维几何腿(2026-11-02 立,Phase 2)。三数(pairCount / findings / unregistered)
         * 必须齐备:只给 `findings` 会让"没配上对"与"配上了没差"在机器面同形。
         * **advisory**:findings 不折进退出码;误报由 allowed-diff 的 `key=webRnGeometry` 承接。
         */
        webRn: {
          pairCount: webRn.pairCount,
          judgedPairs: webRn.judgedPairs,
          findings: webRn.findings.length,
          unregistered: webRnVerdict.unregistered.length,
          dimensions: WEB_RN_GEOMETRY_DIMS,
          dimCoverage: webRn.dimCoverage,
          oneSided: webRn.oneSided,
          undetermined: webRn.undetermined,
          detail: webRn.findings.map((f) => ({
            name: f.name,
            web: f.web,
            rn: f.rn,
            evidence: f.evidence,
            webEvidence: f.webEvidence ?? null,
            diffCount: f.diffCount,
            judgedDims: f.judgedDims,
            dims: f.dims,
          })),
          pending: collected.webRnPending ?? [],
          blocked: collected.webRnProblem ?? null,
          allowedDiff: {
            matched: webRnVerdict.matched.length,
            shrunk: webRnVerdict.shrunk.length,
            expired: webRnVerdict.expired.length,
            over: webRnVerdict.over.length,
            invalid: webRnVerdict.invalid.length,
            unregistered: webRnVerdict.unregistered.length,
          },
        },
      }),
    )
  } else {
    const off = collected.unreachableLegs ?? []
    const undet = collected.undeterminedEdges ?? []
    console.log(
      `判定面 ${FACE_TXT[face]}:同名配对组件 ${res.pairCount} 对(重复实现 = 改一端另一端不跟随)` +
        (pairAll
          ? '【--pair-all 人工档:只要同名就配对,未做端入口可达性剔除】'
          : off.length
            ? `;已剔除 ${off.length} 对(腿文件从端入口不可达:${off.map((o) => o.name).join('/')})—— ` +
              '配一份没在屏幕上渲染的副本,绿灯不算数'
            : '') +
        (undet.length
          ? `;未判定边 ${undet.length} 处(路径解析不到 / 动态拼接,不当"不存在"也不当"不可达")`
          : ''),
    )
    const blind = collected.blindClasses ?? []
    if (blind.length) {
      const total = blind.reduce((n, b) => n + b.classes.length, 0)
      console.log(
        `  ⓘ 读数不完整:${blind.length} 条配对腿用到 ${total} 个类名,其定义不在本组件样式表里` +
          `(盒档落在 app.css / 某页 css)⇒ 本门未从组件自身样式表读到。` +
          `其中类臂判定为"唯一无覆盖定义 + 无条件使用"的声明体已并入几何(见下),` +
          `其余(多处定义 / !important / 条件取用 / 工具类)仍未读到。` +
          `没读到不得当成该侧无档,也不得拿去当已核对过的凭据`,
      )
      for (const b of blind.slice(0, 6))
        console.log(
          `     · ${b.name}[${b.side}] ${b.classes.slice(0, 8).join(' ')}` +
            (b.classes.length > 8 ? ` …另 ${b.classes.length - 8} 个` : ''),
        )
      if (blind.length > 6) console.log(`     · 其余 ${blind.length - 6} 条同上(不静默省略计数)`)
    }
    /**
     * 类臂解析维(G-16(ii)):**只报数、不进退出码**(本批是接线档,判红口径未动)。
     * 三条读数必须分开:可解析(唯一无覆盖定义 + 无条件使用)/ 查无定义(本维新信号)/ 未判定
     * (判不出就报名)。逐腿逐名打印 —— 只报总数的话,"0"与"这一维没看见任何类名"分不开。
     */
    const ca = collected.classArm ?? { legs: [], totals: null, zeroReach: true }
    if (ca.zeroReach)
      console.log(
        '  ⓘ 类臂解析:0 条配对腿用到可解析类名 ⇒ 本维本轮零射程(不得读成"所有类名都解析得到")',
      )
    else {
      const tt = ca.totals
      console.log(
        `  ⓘ 类臂解析(只报数,不进退出码):${tt.legsWithClasses}/${tt.legs} 条腿用到类名;` +
          `唯一无覆盖定义 ${tt.resolved} / 已建模但无盒档 ${tt.modeled ?? 0} / 查无定义 ${tt.undefined} / 未判定 ${tt.undetermined};` +
          `其中 ${Object.keys(collected.classArmCss ?? {}).length} 份声明体已并入几何维`,
      )
      /**
       * web 工具类模型的覆盖面(票 O67):三列缺一不可 —— 缺 `available` 时"全被记成未判定"
       * 与"模型判过、只是没有这类名字"读起来一模一样;缺 `missing` 时"主题没生成它"与
       * "模型没建起来"也分不开。
       */
      const wu = ca.webUtility ?? null
      if (wu)
        console.log(
          `     ⓘ web 工具类模型:${wu.available ? '可用' : `不可用(${wu.why})`} —— 候选 ${wu.candidates} 枚 / ` +
            `编译器产出 ${wu.resolved} 枚 / 主题未生成 ${wu.missing.length} 枚` +
            (wu.missing.length ? `(${wu.missing.join(' ')})` : '') +
            `;取源 = lib/web-utility-classes.mjs(Tailwind 编译器 × 被审面 globals.css),门体零第二份类名字典`,
        )
      for (const l of ca.legs) {
        const parts = []
        if (l.undefined.length) parts.push(`查无定义:${l.undefined.join(' ')}`)
        if (l.modeled?.length)
          parts.push(`已建模无盒档:${l.modeled.map((u) => `${u.class}(${u.reason})`).join(' ')}`)
        if (l.undetermined.length)
          parts.push(`未判定:${l.undetermined.map((u) => `${u.class}(${u.reason})`).join(' ')}`)
        if (parts.length)
          console.log(`     · ${l.name}[${l.side}] ${l.file} —— ${parts.join(' | ')}`)
      }
      console.log(
        '     ⇒ 转判红的条件(尚未生效):① 小程序侧"查无定义"类名数超台账锚点;' +
          '② web 侧的"未判定"必须是**模型不可用 / 主题未生成 / 条件取用**三型之一(模型可用而仍判不出,' +
          '说明取源缺了这一族 —— 先补取源,不许把未判定直接折成通过);两项都须先钉锚点再判红',
      )
    }
    for (const o of off) console.log(`  ⊘ ${o.name} —— ${o.reason}`)
    if (collected.coverageNote) console.log(`  ⚠ ${collected.coverageNote}`)
    /**
     * 读数口径必须自己报出来:合并了伴生样式表的那一侧,与只读组件源文本的那一侧,
     * 拿到的档数不在同一口径上。不写这一行,"小程序 0 档 / RN 11 档"就会被读成"小程序没做",
     * 而它可能只是尺子没跟到 `.css`(2026-09-27 实测:6 个小程序组件把盒档写在同名 CSS 里)。
     */
    console.log(
      `  ⓘ 读数口径:几何与圆角(RD / RE)= 组件源文本 + 该文件自己 import 的本地样式表(本轮并入 ` +
        `${Object.keys(collected.styles ?? {}).length} 份);图标载体 / 单侧档仍只看组件源文本。` +
        `RE 与 RD 的分别不在取材面而在**配对单位**:RD 比文件内出现过的档值集合,` +
        `RE 比两侧**同名元素**各取了哪一档 —— 前者的一条"分叉"可以同时意味着"对面这个文件压根没写圆角"。` +
        `取不到的样式文件计未判定,不当"该侧无档"`,
    )
    /**
     * **同侧多候选逐条点名**(票⑭)。这是"不得把两份实现读成两份真相"的落点:一份族在
     * components/ 与 features/** 同时活着时,被审的究竟是哪一份、依据哪一序选出来,必须写出来 ——
     * 静默选一份时,改另一份任何读数都不动,而账面读起来像"这一族在被看守"。不判红:多候选是
     * 结构事实不是违规(可达性、出口、后缀三序都真在选),无声才是。
     */
    const mc = collected.pairs?.multiCandidates ?? []
    if (mc.length) {
      const why = {
        suffix: '平台后缀(该端构建期真解析的那份)',
        exit: '出口指向(@ihui/rn-app / 组件桶的 re-export 链)',
        order: '目录序(本族没有出口证据)',
      }
      console.log(
        `  ⓘ 同侧多候选 ${mc.length} 条腿 —— 选腿三序:平台后缀 > 出口指向 > 目录序;` +
          `候选逐条点名(不得静默选一份):`,
      )
      for (const c of mc)
        console.log(
          `     · ${c.name}[${c.side}] 选 ${c.chosen}(依据:${why[c.by] ?? c.by})` +
            ` | 未选 ${c.others.join(' / ')}`,
        )
    }
    for (const n of collected.exitNotes ?? [])
      console.log(`  ⓘ 出口链:${n} —— "判不出"不冒充"没有出口",也不冒充证据`)
    /**
     * **配对射程必须自己报数**。本门只比"同名成文件"的元素:一端把某个控件写成组件文件、
     * 另一端把它内联在别的组件里(RN 的发送钮就是 `BottomActionBar.tsx` 里的内联 `<Send/>`,
     * 而小程序侧同槽另有文件),两侧永不成对 —— 那部分界面**本门零判据**。
     * 不写出来,"N 对全绿"就会被读成"两端界面全一致",而这正是本仓反复记过的失效型:
     * 判据的射程边界不吭声,读者就替它把边界里面当成全部。只报数不判红(它是边界不是违规)。
     */
    {
      const om = collected.pairs?.onlyMiniapp ?? 0
      const or = collected.pairs?.onlyRn ?? 0
      if (om || or)
        console.log(
          `  ⓘ 配对射程:仅小程序成文件 ${om} 个 / 仅 RN 成文件 ${or} 个 —— ` +
            `两端不同名的元素不成对,本门对它们零判据(报数,不判红)`,
        )
      /**
       * 名单逐名打印。上一版只报"75 / 50"两个数,结果是这格**永远无法被清偿** ——
       * 拿到数字的人看不出这 125 个文件里哪些真是两端不同名的同一元素、哪些确实只存在一端,
       * 而这个判断恰是"要不要扩配对判据"的唯一依据。"报数不报名"在本仓反复被记成
       * 判据失明的表现形态(守门 70/76/81 同族),所以这里把名字全量列出,不做截断:
       * 截断会把"其余 N 个"变成新的暗面,而列出它们不花任何判据成本。
       */
      for (const [label, key] of [
        ['仅小程序', 'onlyMiniappNames'],
        ['仅 RN', 'onlyRnNames'],
      ]) {
        const names = (collected.pairs?.[key] ?? []).map((p) => nameOf(String(p)))
        if (names.length) console.log(`     ${label}(${names.length}):${names.join(' ')}`)
      }
    }
    for (const u of undet.slice(0, 12))
      console.log(`  ? 未判定:${u.from ?? '(清单)'} → ${u.spec}:${u.reason}`)
    if (undet.length > 12) console.log(`  ? 其余 ${undet.length - 12} 处未判定同上(不静默省略计数)`)
    for (const f of res.findings) {
      const bits = []
      if (f.named.length) bits.push(`同名常量不同值 ${f.named.join(', ')}`)
      /**
       * 几何段必须带**维度前缀**,与下面的 `RD` / `RE` / `WD` 一样各说各话(G-629 登记的读数矛盾):
       * 不带前缀时,`○ Carousel … 仅小程序档 2/4/8/14/16/20` 紧挨着 `RD 仅小程序 8` 排在一行,
       * 读者把 14(text-sm)/20(text-xl)折出的**字号**当成圆角档去对档位表(xs2/sm4/md6/lg8/xl12/2xl16),
       * 自然对不上 —— 现读实测 14/20 只出现在几何段,圆角集合两侧都是 [4,6,16]。前缀是让
       * "这是盒档/字档的差,不是圆角差"写在读数上;不改任何集合与命中(子串 `仅小程序档` 保留)。
       */
      if (f.geometry.onlyMiniapp.length)
        bits.push(`几何仅小程序档 ${f.geometry.onlyMiniapp.join('/')}`)
      if (f.geometry.onlyRn.length) bits.push(`几何仅 RN 档 ${f.geometry.onlyRn.join('/')}`)
      /**
       * 圆角**单独前缀成 `RD`**,不得与几何档混在一行读数里:混了之后"UserInfoCard 差 1 档"
       * 到底是圆角差还是盒档差,看报告的人分不出来,而这两型的处置动作不同(圆角按 RADIUS_ROLES
       * 的角色定档,几何按 spec 收口)。两维各自也有各自的台账锚点(见 radiusCount)。
       */
      if (f.radius?.onlyMiniapp.length)
        bits.push(
          `RD 仅小程序 ${f.radius.onlyMiniapp.join('/')}(端上实取 ${f.radiusSeen?.miniapp.join('/')})`,
        )
      if (f.radius?.onlyRn.length)
        bits.push(`RD 仅 RN ${f.radius.onlyRn.join('/')}(端上实取 ${f.radiusSeen?.rn.join('/')})`)
      /**
       * RE 与 RD 必须各说各话:`RD 仅小程序 4` 说的是"这个文件里出现过 4 而对面没出现过",
       * `RE card 小程序8/RN12` 说的是"同一个叫 card 的元素两端取了不同档"。只有后者能当
       * 改端的依据 —— 按前者补数字就是照着一个未证明的命题动 UI。
       */
      for (const m of f.elementRadius?.mismatched ?? [])
        bits.push(`RE 同名元素 ${m.name} 小程序 ${m.miniapp.join('/')} vs RN ${m.rn.join('/')}`)
      const mark = f.waived ? '○' : res.red.some((r) => r.name === f.name) ? '×' : '·'
      console.log(`  ${mark} ${f.name} [${f.lang.miniapp}|${f.lang.rn}] ${bits.join(' | ')}`)
    }
    /**
     * **WD = web ↔ 小程序**的圆角档对账。前缀与 RD/RE 分开,是因为三者的处置动作不同:
     * RD/RE 说"小程序与 App 两端",WD 说"web 与小程序"(AGENTS §4 的跨端铁律那一半)。
     * 这一腿现在量 G+RD+RE,**IC 与 RS 两维仍未判**,必须自己说出来 —— 不说,`判红 0` 就会被
     * 读成"web 与小程序已一致"(读报告的人不知道哪一格是空的,正是本仓"把没判写成判过了"那一型)。
     */
    {
      const wlines = []
      for (const f of web.findings) {
        const bits = []
        if (f.geometry.onlyMiniapp.length)
          bits.push(`仅小程序几何 ${f.geometry.onlyMiniapp.join('/')}`)
        if (f.geometry.onlyRn.length) bits.push(`仅 web 几何 ${f.geometry.onlyRn.join('/')}`)
        if (f.radius.onlyMiniapp.length) bits.push(`仅小程序档 ${f.radius.onlyMiniapp.join('/')}`)
        if (f.radius.onlyRn.length) bits.push(`仅 web 档 ${f.radius.onlyRn.join('/')}`)
        for (const m of f.elementRadius?.mismatched ?? [])
          bits.push(`RE 同名元素 ${m.name} 小程序 ${m.miniapp.join('/')} vs web ${m.rn.join('/')}`)
        for (const nm of f.named ?? []) bits.push(`同名具名档 ${nm.name ?? JSON.stringify(nm)}`)
        const mark = webVerdict.red.some((r) => r.name === f.name) ? '×' : '·'
        wlines.push(`  ${mark} WD ${f.name} ${bits.join(' | ')}`)
      }
      const wPruned = collected.webUnreachableLegs ?? []
      console.log(
        `web 腿(G+RD+RE 量纲,配对 ${web.findings.length} 对` +
          (wPruned.length ? `,另剔 ${wPruned.length} 对死腿` : '') +
          `;图标载体 IC 与根槽位 RS 两维**未判**,不是"已确认相同")` +
          `→ 判红 ${webVerdict.red.length} / 台账外新增 0 时才算收口 / 带理由豁免 ${webVerdict.waived.length} / 未判定 ${web.undetermined.length}`,
      )
      // 挂起不得静默:web 可达性没在判(种子缺席)时,这一维"没剔"与"都活着"在账面上长得一样。
      if (collected.webReachNote)
        console.log(
          `  ? WD 可达性挂起:${collected.webReachNote} —— web 侧本轮**未做端入口剔除**,不得读成"已确认活着"`,
        )
      // 剔除逐条点名,与主腿 ⊘ 同一要求:静默删族 = 判据输入被改而没人知道(G-978049③)。
      for (const o of wPruned) console.log(`  ⊘ WD ${o.name} —— ${o.reason}`)
      // 豁免不得静默:每条都要把理由与它的两个读数打在报告上(与主腿 PAIR/ALIAS 同一取向) ——
      // 只写"已豁免 N"会替下一个人做出"这一族已被想过"的判断,而理由能不能复核全靠这一行。
      for (const wv of webVerdict.waived) {
        const rej = (baseline[WEB_LEDGER.waivers] ?? {})[wv.name]
        console.log(`  ⊘ WD ${wv.name} 带理由豁免 —— ${rej?.reason ?? ''}`)
      }
      if (collected.webBlocked)
        console.log(
          `  ? WD 整腿未判定:${collected.webBlocked} —— 这一维今天**没在看**,不得读成"web 与小程序已一致"`,
        )
      for (const l of wlines.slice(0, 20)) console.log(l)
      if (wlines.length > 20)
        console.log(`     · 其余 ${wlines.length - 20} 对同上(不静默省略计数)`)
      for (const u of web.undetermined.slice(0, 8)) console.log(`  ? WD ${u.name}:${u.why}`)
      if (web.undetermined.length > 8)
        console.log(`  ? 其余 ${web.undetermined.length - 8} 处 WD 未判定同上`)
      for (const r of webVerdict.red)
        // `over` 由 audit 那一处单源算出(见 3020 一带),打印层不得再算一遍维度:
        // 写死"圆角"会把几何分叉念成 `圆角 0 > 锚点 0` 这种数学上不成立的断言,
        // 下一个人就会去查错的那一维。
        console.log(
          `  × WD ${r.name}:${r.over.join(' / ')} —— ` +
            `收口姿势与 RD 同:两端各自引用档位表不是目的,同一元素取同一档才是`,
        )
      /**
       * **裸档名单跟着读数一起印(G-978049② 立案 / G-277② 落地)**。不印的代价是这句会被读成
       * "配对文件里没有裸档";而自本票起裸档**已计进档集合**(提取式 `radiusItemsInLine` 末尾一支),
       * 所以这一行现在的作用是点名"哪几族的 DEFAULT 档是靠裸 `rounded` 字形认来的",供人复核
       * RD/RE 读数而不是供人猜。档表取不到 DEFAULT 时值未判定,由 `valNote` 如实写成"值未判定",
       * 绝不拿猜出来的 8 冒充读数;本报名自身仍不另立判据、不改退出码(判据在提取式那一层已经生效)。
       */
      {
        const br = collected.bareRounded ?? { web: { total: 0 }, main: { total: 0 } }
        const nWeb = br?.web?.total ?? 0
        const nMain = br?.main?.total ?? 0
        const valNote =
          br?.web?.defaultResolved === false
            ? '(档位表没读到 DEFAULT ⇒ 这些裸档的**值未判定**,不得拿猜的 8 冒充)'
            : `值 = DEFAULT ${br?.web?.defaultPx}`
        console.log(
          `  ⊘ 裸档取用(已计进档集合,本行只报名不另立判据):配对文件里读到 ${nWeb} 处(web 腿)/ ` +
            `${nMain} 处(主腿)裸 rounded / var(--radius),${valNote};` +
            `"一端写裸档、另一端写具名档"自 G-277② 起不再被读成"那一端没写档";逐条见 --json 的 bareRounded`,
        )
      }
    }
    /**
     * **web↔RN 五维几何腿的人读面**(2026-11-02 立,Phase 2)。三数必须同屏:
     * 只印"有差 0"会把"一对都没配上"读成"两端一致"(与 web 腿同一条边界)。
     * advisory:不折退出码;误报走 allowed-diff 的 `key=webRnGeometry` 登记,未登记只报数。
     */
    {
      const dimTxt = WEB_RN_GEOMETRY_DIMS.map((d) => `${d} ${webRn.dimCoverage[d]}`).join(' / ')
      console.log(
        `[ADVISORY] WR web↔RN 几何(五维):配对 ${webRn.pairCount} 屏 / 可判 ${webRn.judgedPairs} / ` +
          `有差 ${webRn.findings.length} / 未登记 ${webRnVerdict.unregistered.length}` +
          `;分维可判对数 ${dimTxt}` +
          `;宽高/内边距/间距/圆角/字号 —— 一侧无读数进 one-sided ${webRn.oneSided.length} 处,不冒充分叉`,
      )
      if (webRn.undetermined.length)
        console.log(
          `  ? WR 零判据 ${webRn.undetermined.length} 对(五维两侧都无可判定读数,不是"两端同值")`,
        )
      if (collected.webRnProblem) console.log(`  ? WR 整腿未判定:${collected.webRnProblem}`)
      if (webRnVerdict.unregistered.length)
        console.log(
          `  ⓘ WR 未登记名单:` +
            webRnVerdict.unregistered
              .slice(0, 8)
              .map((u) => `${u.component}(${u.count})`)
              .join(' / ') +
            (webRnVerdict.unregistered.length > 8
              ? ` …其余 ${webRnVerdict.unregistered.length - 8} 族`
              : ''),
        )
      const pend = collected.webRnPending ?? []
      if (pend.length)
        console.log(
          `  ⊘ WR 推导不出、进配对待确认清单 ${pend.length} 行(不猜不硬配):` +
            pend
              .slice(0, 5)
              .map((p) => `${p.web || '(空路由)'}←${p.why}`)
              .join(' / '),
        )
    }
    /**
     * RE 的**射程边界逐条报名**,不只报数。这一格是这一维存在的全部理由:RD 那些
     * "一侧空集"的读数,真实含义全在这里 —— 那一侧根本没给元素起名字(走 utility 串或内联
     * style),于是两端从未在同名元素上相遇,既谈不上同档也谈不上分叉。
     * 只印两个计数的话,拿到数字的人无法判断该不该扩配对判据,而那个判断正是下一票的唯一输入
     * (本仓"报数不报名"记过多次:守门 70/76/81 同族)。**不判红** —— 它是覆盖面边界,
     * 不是违规;把它判红就是一台谁也修不动的恒红门(§12e 同型)。
     */
    for (const u of res.radiusUnpaired ?? []) {
      const bits = []
      if (u.onlyMiniapp.length) bits.push(`仅小程序具名 ${u.onlyMiniapp.join('/')}`)
      if (u.onlyRn.length) bits.push(`仅 RN 具名 ${u.onlyRn.join('/')}`)
      bits.push(`无元素名可归的取用 mp=${u.unnamed.miniapp}/rn=${u.unnamed.rn}`)
      console.log(`  ⊘ RE ${u.name} —— 两侧无一同名元素 ⇒ 本维零判据:${bits.join(' | ')}`)
    }
    const rdFindings = res.findings.filter(
      (f) => (f.radius?.onlyMiniapp.length ?? 0) + (f.radius?.onlyRn.length ?? 0) > 0,
    )
    const reFindings = res.findings.filter((f) => elementRadiusCount(f) > 0)
    console.log(
      `可见几何差异 ${res.findings.length} 处 → 超锚点判红 ${res.red.length} / 带理由豁免 ${res.waived.length}` +
        (res.shrunk.length ? ` / 已变好可下调台账 ${res.shrunk.length}` : '') +
        `;其中圆角跨端不同档 ${rdFindings.length} 对(RD 维,锚点单立见 radiusCounts)` +
        `;同名元素圆角分叉 ${reFindings.length} 族(RE 维,锚点单立见 elementRadiusCounts)` +
        `;RE 对 ${res.radiusUnpaired?.length ?? 0} 族零判据(两侧未同名,报名见上)`,
    )
    if (res.shrunk.length)
      /**
       * **逐维报下调**,不带维名就是把三个数混成一个:`shrunk` 由三维任一维变好触发,
       * 而旧写法只印 `anchor→diffCount`(几何那一维)。2026-12-15 实测 DrawerComponent
       * 圆角 3→2 被印成 `16→16`、ModelList 圆角 2→1 被印成 `7→7` —— 两个数字相等却报
       * "可下调",读报告的人只会当成打印错误,于是那条真正该收的额度永远没人收。
       * 有效锚点现在取 `max(台账, 登记额度)`,这里报的"可下调"同时覆盖两本账,收哪本由人定。
       */
      console.log(
        `  下调:${res.shrunk
          .map((s) => {
            const bits = []
            if (s.diffCount < s.anchor) bits.push(`几何 ${s.anchor}→${s.diffCount}`)
            if (s.radiusCount < s.radiusAnchor) bits.push(`圆角 ${s.radiusAnchor}→${s.radiusCount}`)
            if (s.elementRadiusCount < s.elementRadiusAnchor)
              bits.push(`同名元素圆角 ${s.elementRadiusAnchor}→${s.elementRadiusCount}`)
            return `${s.name} ${bits.join('/')}`
          })
          .join(', ')}`,
      )
    /**
     * **CSS 变量解值覆盖面**(2026-11-01 票 O67):这一格必须印出来,不能只住在代码里 ——
     * "解值表建好了但本轮一枚都没消费"与"词汇表还没接上"在别的账面上完全同形,
     * 而后者正是本票要治的静默型。三档分列,永不并桶:
     *  · 入账 = 从 tokens.css 解出长度并折进几何集的取用数;
     *  · 未判定 = 档名不在源里(名写错/改名/源不可读)的逐枚点名数(同时进 geoUnreadable);
     *  · 非长度 = 档存在但不是长度(颜色/字重/时长),不入集、不报未判定,只报数。
     * **口径 = 读过的每一条配对腿**(audit 里的 `cssVarCover`),不是 `findings` 求和:
     * 零分叉的族不进 findings,而本票解掉的 CategoryBar / BusinessFormCard 恰恰归零 ——
     * 只对 findings 求和会把"解掉的枚数"印成"没解掉"(数字没撒谎,口径撒谎)。
     */
    {
      const { resolved, unresolvable, notLength, legs } = res.cssVarCover
      console.log(
        `  · CSS 变量解值(源 ${TOKENS_CSS_PATH},覆盖面 = 读过的 ${legs} 条配对腿,含零分叉而不进 findings 的族):` +
          `入账 ${resolved} 处 / 未判定 ${unresolvable} 处` +
          ` / 非长度档不纳入 ${notLength} 处` +
          `;与小程序派生态副本(${MINIAPP_TOKEN_COPY_PATH})互证:${collected.cssVarCopyRead ? '已做' : '未做(副本不可读,不是已核对)'}`,
      )
      /**
       * 未判定必须**逐枚点名**(§0.3:只给个数不给名字,下一个人就无从知道要去看哪一枚)。
       * 这一格此前只在 `--json` 面有,人读面一个都没有 —— 数字有了而名字没有,与没有等于同形。
       */
      for (const s of res.geoUnjudged.slice(0, 8)) console.log(`     · 未判定 ${s}`)
      if (res.geoUnjudged.length > 8)
        console.log(`     · 其余 ${res.geoUnjudged.length - 8} 处未判定同上`)
    }
    if (res.rot.length)
      console.log(
        `  × 台账腐烂:${res.rot.join('/')} —— 台账钉着这些名字而本轮实测**无该族记录**:` +
          '它们是一个永远不可能被问责的免费额度,下一次这一族重新被配对(回落/拆对被撤/组件复活)时自带存量,' +
          '新分叉会被静默吞掉。处置 = 删掉这些键,或让它重新有读数;不得"先放着"。',
      )
    if (res.red.length)
      console.log(
        '  收口姿势 = 一份与平台无关的组件源 + 两端各自注入 primitive adapter;**不得给单端补数字凑平**' +
          '(那只是把第二份真相挪了个位置)。确属平台导致的差异写进台账 waivers 并带 reason。',
      )
  }
  /*
   * ── IC 图标载体对账 ──────────────────────────────────────────────
   * 与几何判据分开跑:几何已同值的族,图标照样可能一端 lucide 矢量、一端 CDN 位图 ——
   * 挂在"有几何差异才看"的分支上,等于对最干净的那批组件失明(用户实拍反馈正是这一型)。
   * 红条件 = 该组件位图槽数 **超过它自己在 HEAD 的存量**(棘轮,只拦新增;存量当场判红就是
   * 与任何提交都无关的恒红门,唯一结局是逼人跳门,§12e 同型)。单侧矢量化只报数 ——
   * 平台确有单侧控件(RN 的 <Switch>、小程序走 chooseMessageFile 无录音界面),判红必成假阳。
   */
  let icRed = []
  const ic = iconAudit(collected.pairs, collected.text)
  if (ic.length) {
    if (face !== 'head') {
      const base = collect(repoRoot, 'head', { pairAll, aliases })
      const baseIc = new Map(
        iconAudit(base.pairs, base.text).map((x) => [x.name, { mp: x.bitmap, rn: x.rnBitmap }]),
      )
      // 棘轮**逐侧各算一次**:只看小程序会把"把位图从一端搬到两端"判成没变差,
      // 而那只说明"另一端还没矢量化"这一半信息根本没被读进尺子。
      icRed = ic.filter((x) => {
        const b = baseIc.get(x.name) ?? { mp: 0, rn: 0 }
        return x.bitmap > b.mp || x.rnBitmap > b.rn
      })
    }
    if (!argv.includes('--json')) {
      for (const x of ic) {
        const bits = []
        if (x.bitmap) bits.push(`小程序仍用 CDN 位图 ${x.bitmap} 处`)
        if (x.rnBitmap) bits.push(`RN 仍用位图 ${x.rnBitmap} 处`)
        if (x.bothBitmap.length) bits.push(`两端同字形都走位图 ${x.bothBitmap.length} 枚`)
        if (x.onlyRn.length) bits.push(`仅 RN 矢量化 ${x.onlyRn.join('/')}`)
        if (x.onlyMiniapp.length) bits.push(`仅小程序矢量化 ${x.onlyMiniapp.join('/')}`)
        console.log(
          `  ${icRed.some((r) => r.name === x.name) ? '×' : '·'} IC ${x.name} ${bits.join(' | ')}`,
        )
      }
      console.log(
        `图标载体对账 ${ic.length} 族 → 新增位图当图标判红 ${icRed.length} / 只报数 ${ic.length - icRed.length}`,
      )
    }
  }
  if (icRed.length && !argv.includes('--json'))
    console.log(
      '  IC 收口姿势 = 该槽位换成与 RN 同一个 lucide 字形(小程序走 LineIcon,名字照抄 RN 侧),' +
        '没有行内豁免',
    )
  /*
   * ── SL 单侧具名档对账 ───────────────────────────────────────────
   * 具名档解析接通后新可读的一维:一张 spec 档只被一条腿引用 = 另一条腿还没走单一源。
   * 与几何集合分开跑(折进 values 会把"没接线"报成"分叉",两者处置动作不同)。
   * 红条件与 IC 同形 = 该族单侧档数**超过它自己在 HEAD 的存量**;存量只报数 ——
   * 首次接通时 9 族全有单侧档,当场判红就是一台恒红门(§12e 同型)。
   */
  const sl = specLegAudit(collected.pairs, collected.text, collected.tiers, {
    specFnTiers: collected.specFnTiers,
    coreExports: collected.coreExports,
  })
  let slRed = []
  if (sl.length) {
    if (face !== 'head') {
      const base = collect(repoRoot, 'head', { pairAll, aliases })
      const baseSl = new Map(
        specLegAudit(base.pairs, base.text, base.tiers, {
          specFnTiers: base.specFnTiers,
          coreExports: base.coreExports,
        }).map((x) => [x.name, x.onlyMiniapp.length + x.onlyRn.length]),
      )
      slRed = sl.filter((x) => x.onlyMiniapp.length + x.onlyRn.length > (baseSl.get(x.name) ?? 0))
    }
    if (!argv.includes('--json')) {
      for (const x of sl) {
        const n = x.onlyMiniapp.length + x.onlyRn.length
        const bits = []
        if (x.onlyMiniapp.length) bits.push(`仅小程序引用 ${x.onlyMiniapp.join('/')}`)
        if (x.onlyRn.length) bits.push(`仅 RN 引用 ${x.onlyRn.join('/')}`)
        console.log(
          `  ${slRed.some((r) => r.name === x.name) ? '×' : '·'} SL ${x.name}(${n}) ${bits.join(' | ')}`,
        )
      }
      console.log(
        `单侧具名档 ${sl.length} 族 → 新增判红 ${slRed.length} / 只报数 ${sl.length - slRed.length}` +
          '(一档只被一条腿引用 = 另一条腿还没走单一源;不得靠给单端补数字消账)',
      )
    }
  }
  /**
   * 等价归一的**读数**独立于"有没有单侧"打印:这一层是"两端写同一个数的不同名字"的判据,
   * 一条单侧都没有时也必须看得见它接过多少条 —— 否则它失效的表现会与"真仓本来就没有别名"同形
   * (§12f:判据失效永远悄无声息)。两条来源分开报数:几何投影(同 step)与具名档投影(显式同值声明)。
   */
  if (!argv.includes('--json')) {
    const tierMap = collected.tiers ?? {}
    const aliasMap = specProjectionAliases(tierMap)
    const namedEdges = Object.values(aliasMap).filter((t) => tierMap[`geometry.${t}`] === undefined)
    console.log(
      `  · 具名档等价归一:几何投影 ${Object.keys(aliasMap).length - namedEdges.length} 条 / ` +
        `具名档投影 ${namedEdges.length} 条(只用于划掉"同值异名"的假账,不新报单侧)`,
    )
  }
  /* CS 维的判据与 census 在 json 分支之前算好(见 `const cs = styleFormCensus(...)` 处);
   * 这里只负责打印。三条读数分开打印,零候选也照样打印 —— 不然"这一格没人看"与
   * "这一格干净"在账面上又长得一样了(§0.3)。 */
  if (!argv.includes('--json')) {
    const FORM_LABEL = {
      className: 'className(Tailwind/utility)',
      stylesheet: 'stylesheet(RN StyleSheet.create)',
      mixed: 'mixed',
      'module-css': 'module-css(CSS Module)',
      'css-in-js': 'css-in-js(styled/css 模板串)',
      'plain-css': 'plain-css(副作用式 import 的本地表)',
    }
    const seenForms = new Set([...Object.keys(cs.byForm), ...Object.keys(FORM_LABEL)])
    const bits = [...seenForms].sort().map((k) => `${FORM_LABEL[k] ?? k}=${cs.byForm[k] ?? 0}`)
    console.log(
      `  ${csRed.length ? '×' : '·'} CS 取用形态覆盖面(${cs.scanned}/${cs.legs} 条配对腿有源文本可读):` +
        bits.join(' / '),
    )
    console.log(
      `     · 候选 0 的形态读作"配对射程内无取用",**不得**读成"两端同形态"或"全仓无此形态";` +
        `并入读数面的伴生样式表 ${Object.keys(collected.styles ?? {}).length} 份` +
        `(其中 CSS Module ${cs.moduleLegs} 条腿)、CSS-in-JS 腿 ${cs.cssInJsLegs} 条 —— ` +
        `盒档取用与样式表取用是同一份材料,不另起第二把尺子`,
    )
    for (const k of ['module-css', 'css-in-js'])
      for (const s of cs.sites[k] ?? []) console.log(`     · CS ${k} 取用逐条点名:${s}`)
    if (cs.unresolvedModule)
      console.log(
        `  ? CS 未判定:${cs.unresolvedModule} 处 CSS Module 引用在被审面取不到 ⇒ 该侧盒档没量,` +
          `不当"该侧无档"(逐条见未判定边名单)`,
      )
    for (const x of csRed)
      console.log(
        `  × CS1 ${x.name}[${x.side}] 覆盖面被拆:${(x.notMerged ?? []).join(' ')}` +
          `${x.notMerged?.length && x.ghostRecord?.length ? ' | ' : ''}` +
          `${x.ghostRecord?.length ? `登记里有而现算认不到 ${x.ghostRecord.join(' ')}` : ''}` +
          `${x.cssInJsRecord ? ` | CSS-in-JS 取材面两处不等(现算 vs 登记:${x.cssInJsRecord})` : ''}`,
      )
    console.log(
      `形态覆盖面维 → 判红 ${csRed.length}(现算清单 ↔ collect 登记清单对账)` +
        ` / 未判定 ${cs.unresolvedModule} / 覆盖面候选 module-css ${cs.moduleLegs}、css-in-js ${cs.cssInJsLegs}`,
    )
  }
  /*
   * ── RS 根槽位对账(层进入判据)────────────────────────────────────
   * 红条件与 IC / SL 同形 = 该族的根槽位分叉是**新增**的(HEAD 面没有),存量只报数。
   * 处置姿势与 RD 相反:根槽位不同**不是**给某一端补一个数字,而是把声明挪到同一个槽位 ——
   * 两端各在不同的层上声明圆角,屏幕上就是两个不同的圆角,补数字只会让某一层多一档。
   */
  if (rs.findings.length && !argv.includes('--json')) {
    for (const x of rs.findings)
      console.log(
        `  ${rsRed.some((r) => r.name === x.name) ? '×' : '·'} RS ${x.name}` +
          `(根槽位 小程序[${x.miniapp.join(',')}] / RN[${x.rn.join(',')}])`,
      )
    console.log(
      `根槽位圆角 ${rs.findings.length} 族 → 新增判红 ${rsRed.length} / 只报数 ${rs.findings.length - rsRed.length}` +
        '(同一元素必须在渲染路径的同一个槽位上比;文件级档集合相等**不证明**同值 —— ' +
        '小程序在组件根、RN 在外层 wrapper 时,RD 读 0 而屏幕上圆角不同)',
    )
  }
  /**
   * 未判定必须自己报数(不判红):`anchored:false`(锚不到)与 `indirect`(根由子组件代渲染 /
   * HOC 包裹)都是"这一维没看"。不写出来,"根槽位 0 分叉"会被读成"两端根上圆角一致",
   * 而真相是"这一族根本没被判" —— 这正是本维要修的那个推断在读数面上的复发。
   */
  if (rs.undetermined.length && !argv.includes('--json')) {
    console.log(
      `  ⓘ 根槽位未判定 ${rs.undetermined.length} 族 —— 下列各族这一维**没看**,` +
        `其"无差异"不得读成"两端根上同档"`,
    )
    for (const u of rs.undetermined.slice(0, 6)) console.log(`     · ${u.name} —— ${u.why}`)
    if (rs.undetermined.length > 6)
      console.log(`     · 其余 ${rs.undetermined.length - 6} 条同上(不静默省略计数)`)
  }
  // 同源核心判定不得静默:判为"两端同一共享文件的同一根"的每一族都点名(构造一致,可复核)。
  if ((rs.rootAliasSame ?? []).length && !argv.includes('--json')) {
    console.log(
      `  ✓ RS 同源核心 ${(rs.rootAliasSame ?? []).length} 族 —— 两端根是同一共享文件的同一组件,根档按构造一致:`,
    )
    for (const a of (rs.rootAliasSame ?? []).slice(0, 6))
      console.log(`     · ${a.name} ← ${a.tag}(${a.via})`)
    if ((rs.rootAliasSame ?? []).length > 6)
      console.log(`     · 其余 ${(rs.rootAliasSame ?? []).length - 6} 条同上`)
  }
  /*
   * ── PAIR 拆对声明对账 ───────────────────────────────────────────
   * 三条红:① 声明本身坏(无理由 / 过期 / 形态不对 / legs 里有不认识的腿名);
   * ② 拆掉的族仍挂**它所作用的那条腿**的锚点或豁免(同一族既被声明"不是同一个元素"又被记账
   *    "两端差 N 档"= 双记账,必有一份是假的);
   * ③ 台账声明拆了某族,而**每一条它声称作用的腿**上都找不到这一对 —— 要么文件改名/删了(声明该
   *    跟着了结),要么它已回到"只有一端有"的状态,两种都不该继续挂着。
   * ②与③都必须按腿分别核(2026-09-30 加 `legs` 那一维时同批改):用主腿的名单去查 web 腿的账,
   * 会同时产出两种错 —— 一条只拆 web 的声明被误判成"仍挂主腿锚点"(假红,逼人删合法声明),
   * 以及一条只拆主腿的声明在 web 腿整族找不到而被放过(真烂不掉)。
   * 刻意不因"未判定"放过:拆对是本门输入的改变,比调台账数字更需要证据。
   */
  const rejAll = baseline.pairingRejects ?? {}
  const rejStillAnchored = Object.keys(rejAll).filter((n) => {
    const legs = rejectLegs(rejAll[n])
    return (
      (legs.main &&
        ((baseline.counts ?? {})[n] !== undefined || (baseline.waivers ?? {})[n] !== undefined)) ||
      (legs.web &&
        ((baseline[WEB_LEDGER.counts] ?? {})[n] !== undefined ||
          (baseline[WEB_LEDGER.radius] ?? {})[n] !== undefined ||
          (baseline[WEB_LEDGER.element] ?? {})[n] !== undefined ||
          (baseline[WEB_LEDGER.waivers] ?? {})[n] !== undefined))
    )
  })
  const pairedNames = new Set([
    ...(collected.rejected ?? []).map((x) => x.name),
    ...(collected.webRejected ?? []).map((x) => x.name),
  ])
  const rejGhosted = Object.keys(rejAll).filter((n) => !pairedNames.has(n))
  const rejInvalid = rejProblems.map((x) => `${x.name}:${x.why}`)
  if (!argv.includes('--json')) {
    for (const x of collected.rejected ?? [])
      console.log(`  ⊘ PAIR ${x.name} —— 同名不同物,已按声明拆对:${rejAll[x.name].reason}`)
    for (const x of collected.webRejected ?? [])
      console.log(
        `  ⊘ WD-PAIR ${x.name} —— 只拆 web 腿:${rejAll[x.name].reason}` +
          '(主腿那一维照旧在册,不得被这条声明连带摘线)',
      )
    for (const m of rejInvalid) console.log(`  × PAIR 拆对声明无效:${m}`)
    for (const n of rejStillAnchored)
      console.log(
        `  × PAIR ${n} 已声明拆对,台账仍挂它**所作用那条腿**的锚点/豁免 ⇒ 双记账,删那条键`,
      )
    for (const n of rejGhosted)
      console.log(
        `  × PAIR ${n} 声明拆对,而它声称作用的每条腿上都找不到这一对 ⇒ 文件已搬走或只剩一端,该了结这条声明`,
      )
  }
  const rejRed = rejInvalid.length + rejStillAnchored.length + rejGhosted.length
  /*
   * ── ALIAS 别名配对对账 ──────────────────────────────────────────
   * 两端给同一个界面元素起了不同名字时,任何按文件名的配对都看不见它 —— 这一格过去只剩
   * "射程外 N 个"的计数,而**计数无法被清偿**,因为没人知道名单里哪两个是同一个东西。
   * 别名把这件事变成台账里一条带理由、带到期的声明,于是配对有据,且烂了会被发现。
   * 三条红全在 `scan()` 里判(声明坏 / 被审面找不到文件 / 该对已按同名配上),
   * 这里只负责打印与折进退出码 —— 判据只住一处,别在 main 再抄一份。
   */
  const aliasProblems = collected.pairs?.aliasProblems ?? []
  const aliasPairs = (collected.pairs?.pairs ?? []).filter((p) => p.aliased)
  if (!argv.includes('--json')) {
    for (const p of aliasPairs)
      console.log(
        `  ✓ ALIAS ${p.name} —— 跨名配对:${(aliases[p.name] ?? {}).miniapp} ↔ ${(aliases[p.name] ?? {}).rn}` +
          `(同名判据看不见这一对,现按登记的别名进审)`,
      )
    for (const x of aliasProblems) console.log(`  × ALIAS ${x.name}:${x.problem}`)
    if (Object.keys(aliases).length)
      console.log(
        `别名配对 ${aliasPairs.length} 族 / 声明 ${Object.keys(aliases).length} 条 → 判红 ${aliasProblems.length}` +
          '(别名是配对输入,不是豁免:文件搬走、路径写歪、或已能同名配对,都要当场点名)',
      )
  }
  const aliasRed = aliasProblems.length
  /*
   * ── G 几何表与其类型声明对账 ────────────────────────────────────
   * 两侧都判:表有档而类型不认 / 类型承认而表里没有。零容忍是安全的:
   * HEAD 现测两份同名(2 档),所以本维不存在"存量当场判红 = 恒红门"的问题(§12e 那一型),
   * 而它拦下的正是工作树上刚刚发生过的一次漂移(geometry.js +2 档、.d.ts 未跟 ⇒ 8 条 TS2339)。
   */
  let geoRed = false
  if (!argv.includes('--json')) {
    const g = collected.geoDecl ?? {}
    if (g.skipped) console.log('  ⊘ G 几何表不在本面(夹具/该面无该文件)⇒ 本维未参与判定')
    else if (g.undetermined) console.log(`  ? G 未判定:${g.problem}`)
    else if (g.problem) {
      geoRed = true
      console.log(`  × G 几何表与 geometry.d.ts 不同名:${g.problem}`)
    } else
      console.log(
        `  · G 几何表 ${g.steps.length} 档与 GeometryStep ${g.declared.length} 档同名(表↔类型一致)`,
      )
  }
  // 本门按 §12e 只能做差值棘轮(只拦新增),所以"绿着但两端不同脸"是它的**设计后果**;
  // 存量要变成一族一笔可验收的账,出口在这把配套只读尺子上(它不进提交链)。
  if (!argv.includes('--json'))
    console.log(
      '  ⓘ 逐族欠债账(只读尺子,不进提交链):node scripts/cross-end-ui-parity-debt.mjs' +
        ' —— 按欠债降序点名每一族;与在册快照对比可看涨跌。',
    )
  if (!argv.includes('--json')) {
    console.log(
      `  允许差异登记 ${allowedDoc.entries.length} 条(命中 ${allowed.matched.length} · 未登记 ${allowed.unregistered.length} · 到期 ${allowed.expired.length} · 超量 ${allowed.over.length} · 收缩 ${allowed.shrunk.length} · 条目坏 ${allowed.invalid.length} · 平台 ${allowed.platform.length})` +
        ';到期后重新报红,防止白名单腐化(§12e)',
    )
    for (const x of allowed.red) console.log(`  × AD ${x.component} ${x.key}:${x.why}`)
    for (const x of allowed.shrunk)
      console.log(
        `  · AD ${x.component} ${x.key}:差异 ${x.count} < 登记额度 ${x.allowed}(收缩不判红,到期前可下调额度)`,
      )
  }
  const rotRed = res.rot.length ? 1 : 0
  /**
   * **web 腿的死亡机制**:台账里挂着 web 锚点、而本轮这一族一条记录都没产出 ⇒ 红。
   * 没有这一条,"把 `apps/web/src/components` 改名或清空"就能让 WD 维安静下来 —— 而它安静下来的
   * 账面表现是"少了几行读数",不是"报错"。与主账的 `rot`(台账钉着某族而本轮无记录)是同一条判序,
   * 也同样是"报数不报名不算看守"的那条底线:被点名过的位置不能靠消失来销账。
   */
  const webGhostRed = webPriorKeys.length && !web.findings.length ? 1 : 0
  if (webGhostRed && !argv.includes('--json'))
    console.log(
      `  × WD 台账钉着 ${webPriorKeys.length} 族而本轮 web 腿零记录${collected.webBlocked ? `(整腿未判定:${collected.webBlocked})` : ''} ⇒ 消失不是销账`,
    )
  // 别名红单独先判(见上方 ALIAS 块)。刻意**不并入**下面那条求和行:它的文本被自检 ㊹/㊽/㊩
  // 三条装车锁钉着(那三条防的正是"红了却没折进退出码"),挪一次写法 = 三门同时翻红。
  // web 腿走**同一条先判支**:求和行的前后都被那三条锁按相邻子串钉死
  // (`return rotRed + res.red.length …` 与 `+ (geoRed ? 1 : 0) ? 1 : 0`),插进去必然同时打红三条,
  // 而"只打印不拦提交"正是这些锁存在的理由。WD3 显式要求这一支在,挪掉即红。
  // CS 维(CS1 覆盖面拆台红)同理走独立先判支,并另立装车锁 CS-L1(见自检)把"折进退出码"钉住 ——
  // 沿用 aliasRed 的既定形态,不去动那三条锁钉住的文本(动一次 = 三门同时翻红,而红的是尺子不是端)。
  if (csRed.length) {
    if (!argv.includes('--json'))
      console.log(`  × CS 折进退出码:覆盖面拆台 ${csRed.length} 处(现算清单 ↔ collect 登记清单)`)
    return 1
  }
  if (webVerdict.red.length || webGhostRed) {
    if (!argv.includes('--json'))
      console.log(
        `  × WD 折进退出码:web 腿新增分叉 ${webVerdict.red.length} 族 / 台账钉过而本轮零记录 ${webGhostRed ? '是' : '否'}`,
      )
    return 1
  }
  if (aliasRed) return 1
  // AD(允许差异登记)独立先判支:与 CS/WD 同形,刻意不并入下面那条被自检锁钉住的求和行。
  if (allowedRed > 0) {
    if (!argv.includes('--json'))
      console.log(
        `  × AD 折进退出码:未放行差异 ${allowedRed} 条(未登记/到期/超量/条目坏/登记表缺席)`,
      )
    return 1
  }
  return rotRed +
    res.red.length +
    icRed.length +
    slRed.length +
    rejRed +
    (geoRed ? 1 : 0) +
    rsRed.length
    ? 1
    : 0
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) {
    // 自检/fixture 段已拆到 scripts/lib/cross-end-ui-parity-selftest.mjs;按需动态加载,
    // 主文件不反向 await import —— 自检件静态 import 本文件,顶层 await 会与之成环死锁;
    // 不 await,让本模块同步完成求值后再兑现 .then,--self-test 行为与拆分前一致。
    import('./lib/cross-end-ui-parity-selftest.mjs').then(
      ({ runSelfTest }) => {
        const rc = runSelfTest()
        if (rc) console.error('❌ 自检失败')
        process.exit(rc)
      },
      (e) => {
        console.error(`❌ 自检件加载失败:${e?.message ?? e}`)
        process.exit(2)
      },
    )
  } else {
    try {
      process.exit(main(argv))
    } catch (e) {
      console.error(`❌ ${e?.message ?? e}`)
      process.exit(2)
    }
  }
}

export const __test__ = {
  stripComments,
  toPx,
  readGeometry,
  geometryDeclCheck,
  specTiers,
  cssVarTiers,
  TOKENS_CSS_PATH,
  MINIAPP_TOKEN_COPY_PATH,
  specProjectionAliases,
  specTierEquivalence,
  specLegAudit,
  radiusCount,
  namedConflicts,
  diffValues,
  diffCount,
  scan,
  pickCandidate,
  exitPreferMaps,
  styleLanguage,
  companionStyleSpecs,
  cssInJsText,
  isModuleStyleSpec,
  styleForms,
  styleFormCensus,
  iconCarriers,
  clauseDemand,
  parseModuleEdges,
  readTaroPages,
  buildReach,
  pruneUnreachableLegs,
  collect,
  audit,
  webRadiusAudit,
  bareRoundedAudit,
  WEB_LEDGER,
  verdictOf,
  emitBaseline,
  anchorRegression,
  rootSlotRadiiOf,
  rootSlotAudit,
  rootSlotDelta,
  usedClassRefs,
  classDefScan,
  classArmVerdicts,
  // web 腿工具类判定(票 O67):行级判定单测要走同一份实现,不在测试里复制判据(§22c)。
  webUtilityRow,
  elementRadiusDiff,
  elementRadiusCount,
  waiverProblem,
  allowedDiffProblem,
  allowedDiffVerdict,
  loadAllowedDiffs,
  ALLOWED_DIFFS_REL,
  // web↔RN 五维几何腿(2026-11-02 立,Phase 2):纯函数全部从同一份实现导出,
  // 测试不复制判据(§22c)。
  dimOfKey,
  webRouteIndex,
  buildWebRnPairs,
  webRnGeometryAudit,
  webRnAllowedVerdict,
  WEB_RN_LEDGER_REL,
  WEB_RN_GEOMETRY_DIMS,
  faceFromArgv,
  chooseBaseline,
  parseBaseline,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
