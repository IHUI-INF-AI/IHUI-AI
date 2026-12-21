// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 旁路落地器共用的「落地后复跑受影响判据」出口(G-113,2026-10-23 立)。
 *
 * 为什么必须由落地器自带(票面成因,台账 L7289):union-converge / object-space-land 走
 * commit-tree + CAS ⇒ **结构上不跑任何钩子**。一次"干净合并"(行级归并无冲突)可以把
 * 两份同名函数族一起送进 HEAD —— 2026-09-29 实测枚 f57e0c9983:两侧从同一个 380 行基底
 * 各自重写 D159 那一族函数(本侧 646 行 / 对侧 716 行),归并不报冲突,合并后同一文件里
 * 躺着两份同名函数,mypy 10 条红是**部署环**先看见的。判据挂在钩子上,对这条通道等于没装;
 * 与守门 71 台账自愈补跑(头注③)同一条纪律:**判据必须在真跑它的那一刻才成立**。
 *
 * 形态(与 rerunLedgerHeal 同族,但退出码语义不同):
 *  - 选择面:按本次落地面路径选受影响门 ——
 *    ① 内置最低三件(票面点名):python 面 mypy、ts 面 tsc、同名函数族重复定义扫描;
 *       〔2026-11-01 MARKERS 票补第四件〕**冲突标记自证臂**:直接复跑守门 79 的 `--rev HEAD` 档,
 *       不走路径映射 —— 79 的注册条目刻意没有 stagedTriggers,按②选门它在本通道结构上永不复跑,
 *       而"旁路落地把合并脚手架带进正文"正是本通道唯一没人复查的那一型(臂 5,详见该臂注)。
 *    ② 注册表映射:现读 scripts/guardian-runner.mjs 的门注册条目,凡声明了 stagedTriggers
 *      且被落地面触及的门,都算"受影响门",复跑其**全量档**(判 HEAD 面 = 落地面;
 *      取材面纪律与守门 70/77/83/98/103/118 同口径)。无 stagedTriggers 的门**不参与**路径映射
 *      (判据设计上不随落地面变化)。〔2026-10-27 补正〕旧文在这句后面接的是「(它们对任何提交
 *      都跑,不是"本次落地面受影响")」—— 那是**钩子通道**的语义,在本通道里不成立:本器不走
 *      钩子,缺省即"不复跑"。故改为只承认"不参与路径映射",不再暗示"它们照样跑过";
 *      这一截由 countUntriggered 量出来逐次点名,绿行末尾缀道数(实证见该函数头注)。
 *  - 失败语义:**大声报数 + exit 非 0**。不回滚(落地是既成事实,替身无权撤销),但拒绝静默:
 *    blocking 门判红 ⇒ verdict=1;门"无法判定"(rc=2)⇒ verdict=2(未判定不等于通过);
 *    warn 门判红只点名、不改 verdict(与 runner 的分级语义逐字同形,§12e 不造恒红门)。
 *  - 应急出口:IHUI_LAND_SKIP_AFFECTED_GATES=1 ⇒ 整档跳过,打一行留痕(与
 *    IHUI_LAND_SKIP_DANGLING_GATE 同族惯例;跳过必须出声)。
 *
 * 测试通道(镜像测试用,生产恒走缺省):
 *  LAND_GATE_RERUN_MYPY / LAND_GATE_RERUN_TSC  指向桩脚本(仿退出码传输,不仿判据本身,
 *                                              与 LAND_DANGLING_GATE 的 G-929 契约同形)
 *  LAND_GATE_RERUN_REGISTRY                    指向替代注册表文本文件(选择面取材)
 *  LAND_GATE_RERUN_ROOT                        被审仓根(缺省 = 本 lib 所在仓根)
 */

import { existsSync, readFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFile, execFileSync, spawn } from 'node:child_process'
import { triggersTouch } from './guardian-triggers.mjs'
import { catBatch } from './face-reader.mjs'
import { maskComments, maskCommentsStringsAndRegex } from './code-mask.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = resolve(HERE, '..', '..')
const WORKER = join(HERE, 'land-gate-rerun-worker.mjs')
/**
 * 注册表臂单臂超时的**最后兜底**。正常运行只认登记表里的 `defaultTimeoutMs`(DG-06 单一来源):
 * 执行器看门狗与落地后置复跑都调 `resolveGateBudget`,不再各写一个数;只有表不在位/表里没登记
 * `defaultTimeoutMs` 时才退回本常量,并出声。
 *
 * 2026-11-06 加"按门登记"这一层,起因是实测而不是感觉:落地后置复跑连报
 * `registry [门 20/30a/30c](rc=killed)⇒ 未判定`。把三道门静默态单独跑一遍现读:
 *   门 20 check-tailwind-class-conflict = 84s
 *   门 30a check-commit-loss-guard      = **506s(2026-11-06 静默态旧读数;2026-11-08 复测 176–255s)**
 *   门 30c check-stale-copy             = 67s
 * 三道 rc 全为 0(判定本身是绿的),只有 30a 被自己的预算掐死 ⇒ 一条恒"未判定"的臂。
 * §0.3"取不到不记绿"是对的,但**永远取不到**就不是保守而是坏了:它把每一次旁路落地的
 * 自证都拖一格,而读数看上去像"这轮没验成"(恒红门同一类病,§12e)。
 * 出路不是把全局缺省一拍抬到 900s(那让 26 臂陪等),而是逐臂登记实测值 + 出处;
 * 未被登记的臂行为与改前逐字相同。预算表 = scripts/data/land-gate-budgets.json。
 */
const GATE_TIMEOUT_FALLBACK_MS = 300000
const GATE_BUDGETS_REL = 'scripts/data/land-gate-budgets.json'

/** 纯函数:预算表文本 → { ok, byScript: Map<文件名, ms>, defaultMs, problems[] }。坏条目只剔该条。 */
/** 从门禁条目里取 stagedTriggersOmitted 豁免说明(去首尾空白)。 */
export function omittedReasonOf(entry) {
  return String(entry.stagedTriggersOmitted ?? '').trim()
}

export function parseGateBudgets(text) {
  if (typeof text !== 'string')
    return { ok: false, byScript: new Map(), defaultMs: null, problems: ['表取不到'] }
  let j
  try {
    j = JSON.parse(text)
  } catch (e) {
    return {
      ok: false,
      byScript: new Map(),
      defaultMs: null,
      problems: ['JSON 坏:' + String(e?.message ?? e).slice(0, 80)],
    }
  }
  const byScript = new Map()
  const problems = []
  if (!Array.isArray(j?.gates))
    return { ok: false, byScript, defaultMs: null, problems: ['缺 gates 数组'] }
  // DG-06:缺省也登记在本表 —— 执行器看门狗与落地复跑共用这一格,代码里不再各写 300s。
  const rawDefault = Number(j?.defaultTimeoutMs)
  const defaultMs = Number.isFinite(rawDefault) && rawDefault > 0 ? Math.floor(rawDefault) : null
  if (defaultMs === null)
    problems.push('defaultTimeoutMs 缺失或非正数 ⇒ 缺省退回代码内最后兜底(应在表里登记)')
  for (const g of j.gates) {
    const script = typeof g?.script === 'string' ? g.script.trim() : ''
    const ms = Number(g?.timeoutMs)
    if (!script || !Number.isFinite(ms) || ms <= 0) {
      problems.push('条目缺 script 或 timeoutMs 非正数:' + JSON.stringify(g).slice(0, 70))
      continue
    }
    if (!/\.(mjs|py|ts)$/.test(script)) {
      problems.push('script 必须是带扩展名的文件名:' + script)
      continue
    }
    if (!g?.measuredMs || !g?.note)
      problems.push(script + ' 缺 measuredMs/note(登记预算必须带实测出处,否则下一人无从复核)')
    byScript.set(script, Math.floor(ms))
  }
  return { ok: true, byScript, defaultMs, problems }
}

let gateBudgetCache = null
/**
 * 按臂解析预算:**单一来源** = scripts/data/land-gate-budgets.json(DG-06)。
 * 优先级:env 全局抬 > env 缺省覆盖 > 表 `defaultTimeoutMs` > 代码最后兜底。
 * 表读不到 ⇒ 全按兜底并出声(不把"读不到"读成"无限")。
 */
export function resolveGateBudget(
  scriptPath,
  { root = REPO_ROOT, env = process.env, reload = false } = {},
) {
  const globalMs = Number(env?.IHUI_LAND_GATE_TIMEOUT_MS)
  if (Number.isFinite(globalMs) && globalMs > 0) return Math.floor(globalMs)
  if (gateBudgetCache === null || reload) {
    let text = null
    try {
      text = readFileSync(resolve(root, GATE_BUDGETS_REL), 'utf8')
    } catch {
      text = null
    }
    const parsed = parseGateBudgets(text)
    gateBudgetCache = { ...parsed, absent: text === null, warned: false }
  }
  const envDefaultMs = Number(env?.IHUI_LAND_GATE_TIMEOUT_MS_DEFAULT)
  const def =
    Number.isFinite(envDefaultMs) && envDefaultMs > 0
      ? Math.floor(envDefaultMs)
      : (gateBudgetCache.defaultMs ?? GATE_TIMEOUT_FALLBACK_MS)
  if (!gateBudgetCache.warned) {
    gateBudgetCache.warned = true
    if (!gateBudgetCache.absent && !gateBudgetCache.ok)
      console.error(
        `⚠️ 复跑预算表(${GATE_BUDGETS_REL})不作数:${gateBudgetCache.problems.join(' / ')} ⇒ 本批全按缺省 ${def}ms`,
      )
    else if (gateBudgetCache.problems.length)
      console.error(
        `⚠️ 复跑预算表有 ${gateBudgetCache.problems.length} 条坏行被剔(其余生效):${gateBudgetCache.problems.slice(0, 3).join(' / ')}`,
      )
  }
  const name = String(scriptPath ?? '')
    .split(/[\\/]/)
    .pop()
  if (!name) return def
  const hit = gateBudgetCache.byScript.get(name)
  return Number.isFinite(hit) && hit > 0 ? hit : def
}
/** worker 总超时:按最坏串行排队留足余量,只防"worker 挂死"把落地器拖到天荒地老。 */
const WORKER_TIMEOUT_MS = 30 * 60 * 1000

/** 同名函数族扫描的扩展面(票面:"简单判据"—— 只扫顶层(def/class/function/export const),不建 AST)。 */
const DUPDEF_EXTS = ['.py', '.pyi', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']
const PY_EXTS = ['.py', '.pyi']
const TS_EXTS = ['.ts', '.tsx']

// ===========================================================================
// 纯判据(§22c:导出给镜像测试,测试里不得再抄一份)
// ===========================================================================

/**
 * 从 guardian-runner 全文提取 `const checks = [ ... ]` 的条目(字符串/注释感知的花括号扫描)。
 * 只认**顶层数组元素为对象字面量**的条目;取 id/script/mode/skipEnv/args/stagedTriggers,
 * 单双引号两种形态都认(gate-registry-insert 头注②的教训:按单引号解析的判据对双引号形态隐身)。
 * 解析不出来的条目(非对象元素)跳过不猜。
 */
/**
 * 解析注册表门集。
 *
 * `arrayName` 默认 `checks`(提交通道)。2026-12-06 现读:runner 还有第二个门集
 * `pushGateChecks`(推送通道,280/325/326 等机器状态门已搬进其中)—— 只认第一个数组会
 * 把"三枚结构性豁免"读成"豁免集为空"(T16b 假红)。两集合语义不同(推送档射程由 pre-push
 * 自带,不靠 stagedTriggers 声明),调用方按需分别解析,不合并判定。
 */
export function parseGateRegistry(text, arrayName = 'checks') {
  const src = String(text ?? '')
  const start = src.indexOf(`const ${arrayName} = [`)
  if (start < 0) return { entries: [], error: `registry-array-missing:${arrayName}` }
  let i = src.indexOf('[', start)
  const entries = []
  let depth = 0
  let objStart = -1
  let inStr = null // 当前字符串引号
  let esc = false
  let inLineComment = false
  let inBlockComment = false
  for (; i < src.length; i++) {
    const ch = src[i]
    const next = src[i + 1]
    if (inLineComment) {
      if (ch === '\n') inLineComment = false
      continue
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false
        i++
      }
      continue
    }
    if (inStr) {
      if (esc) esc = false
      else if (ch === '\\') esc = true
      else if (ch === inStr) inStr = null
      continue
    }
    if (ch === '/' && next === '/') {
      inLineComment = true
      i++
      continue
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true
      i++
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      inStr = ch
      continue
    }
    if (ch === '[' || ch === '{' || ch === '(') {
      depth++
      if (ch === '{' && depth === 2) objStart = i
      continue
    }
    if (ch === ']' || ch === '}' || ch === ')') {
      if (ch === '}' && depth === 2 && objStart >= 0) {
        entries.push(extractEntryFields(src.slice(objStart, i + 1)))
        objStart = -1
      }
      depth--
      if (depth === 0 && ch === ']') break
      continue
    }
  }
  return { entries, error: null }
}

/**
 * 落地面档声明文件(HEAD 面)。内容形态:
 *   { "files": ["check-stale-copy.mjs"] }   ← script 文件名,与注册表条目同名
 * 读的是"门体是否支持 --files 落地面",不是"门判什么" —— 判据仍住在门体自己那份实现里。
 */
export const LAND_FACE_DECL_REF = 'HEAD:scripts/data/land-gate-rerun-faces.json'

/** 解析落地面档声明;结构漂 ⇒ 抛错(调用方落 note,不静默折成空)。 */
export function parseFilesFaceDecl(text) {
  const j = JSON.parse(String(text))
  const list = Array.isArray(j?.files) ? j.files : []
  const out = new Set()
  for (const x of list) {
    const s = String(x || '').trim()
    if (s && !s.includes('/') && !s.includes('\\')) out.add(s)
  }
  return out
}

/** 从单个条目文本抽字段(两种引号形态;抽不到就缺省,不猜)。
 *  取材面必须先遮注释(2026-10-24 实测):注册表注释里就有一句
 *  `… | grep -oE "id: '[0-9]+" | sort -u -V | tail -1` —— 不遮时 `\bid:` 会先命中这句散文,
 *  把 id='94' 的条目读成 id='[0-9]+" | sort -u …'(跨行,吞掉下一行 `id: `);同一型若发生在
 *  `script:`/`stagedTriggers:` 上,后果是选错门或"门体取不到 ⇒ 未判定"叫停落地器。
 *  `maskComments` 只遮注释、保留字符串字面量(字段值本身就是字符串),正好是这一格要的层。 */
export function extractEntryFields(entryText) {
  const text = maskComments(String(entryText ?? ''))
  const q = (field) => {
    const m = new RegExp(`\\b${field}:\\s*(['"])((?:\\\\.|(?!\\1)[^\\\\])*)\\1`, 's').exec(text)
    return m ? m[2] : null
  }
  const arr = (field) => {
    const m = new RegExp(`\\b${field}:\\s*\\[([\\s\\S]*?)\\]`).exec(text)
    if (!m) return []
    const out = []
    const re = /(['"])((?:\\.|(?!\1)[^\\])*)\1/g
    let x
    while ((x = re.exec(m[1])) !== null) out.push(x[2])
    return out
  }
  return {
    id: q('id'),
    script: q('script'),
    mode: q('mode'),
    skipEnv: q('skipEnv'),
    label: q('label'),
    // 门自己声明"我有锚点档"(支持 --rev/--anchor,按"相对上一枚判新增")。
    // 复跑档问的问题从来不是"仓库历史上有没有悬空导入",而是"本枚有没有新增"——
    // 落地**前**那一跑就是带树+锚点的(见 object-space-land runDanglingGate),
    // 落地**后**这一跑漏了锚点 ⇒ 把存量全算成本枚新增,每次旁路落地都喊一次狼,
    // 而恒红的复跑臂只会逼人设 IHUI_LAND_SKIP_AFFECTED_GATES=1(§12e 同型)。
    rerunAnchor: /\brerunAnchor:\s*true\b/.test(text),
    args: arr('args'),
    // 门自己声明"没有隐式面,整面检查要显式面旗"(如 47 的 --full-face)。
    // 漏读它 ⇒ 原地复跑时门体只能报 rc=2 未判定,每次旁路落地都喊一次"无法判定"(§0.3 方向反了:
    // 该给面的面没给)。复跑档就是把提交链上相同的面显式补齐,不猜默认。
    fullFaceArgs: arr('fullFaceArgs'),
    stagedTriggers: arr('stagedTriggers'),
    // 2026-11-21(第 68 项):判**机器状态**的门(dev 库轮换窗口 / 临时检出寿命 / 钩子台账健康)
    // 在提交内容里结构上无从触发,复跑也只会得到同一个时间相关的读数。这类"结构性豁免"必须
    // **写下来**,不许留空让两条通道各自猜 —— 留空会被 countUntriggered 读成"漏声明",每次落地
    // 都打一行像缺陷的警告(§0.2:判机器状态的一律不冒红)。
    stagedTriggersOmitted: q('stagedTriggersOmitted'),
  }
}

/**
 * 复跑预算的排序(第 69 项):blocking 先于 warn,同档保持注册表扫描序。
 *
 * 为什么必须显式排:**预算截断**是这条通道上唯一"合法不跑"的出口(REGISTRY_CAP=30,而常态
 * 受影响门 40+)。旧实现直接 `slice(0, 30)` 按扫描序截,于是被延后的那一段里可能躺着 blocking
 * 门 —— 落地打印"注册表受影响门 [NN] 超出复跑预算 ⇒ 本轮未跑"只是 warn 级噪音,而整体读数
 * 是绿的,**读起来像"受影响面都跑过"**。排序把"最后 10 个坑让给 warn"变成结构事实:
 * 只要 blocking 总数 ≤ 预算,任何 blocking 门都不会被延后。
 * 同档内不改序:注册表扫描序本身携带"门之间的轻重先验"(例如 29 push-sync 紧邻 30a),
 * 重排会改 argv 顺序以外的可见面,徒增不确定。
 */
export function orderForRerunBudget(entries) {
  const list = (entries ?? []).filter(Boolean)
  const blocking = list.filter((e) => (e.mode ?? 'blocking') === 'blocking')
  const rest = list.filter((e) => (e.mode ?? 'blocking') !== 'blocking')
  return blocking.concat(rest)
}

/**
 * 道数预算的**唯一分配出口**(第 72 项,2026-11-21):
 * blocking 一道都不许被截,warn 才吃剩余坑位。
 *
 * 立因(当次落地现读,不是假想):同一份日志里同时出现
 * `✅ 落地后受影响判据复跑:32 臂全绿` 与 `⚠️ 复跑预算不覆盖 51 道 blocking 门(blocking 总数已超 30 道)`
 * —— 也就是 `blocking` 从 30 名之后整段没跑,而整体结论仍是"全绿"。§0.3 的失效方向在这里被写反了:
 * 第 69 项的排序只能保证"blocking 先跑",挡不住"blocking 总数本来就超预算"。
 *
 * 语义(单一真相源,调用方不得自己再 slice):
 *  - `cap` 只买 **warn 名额**,不买 blocking:第 72 项写成 `limit = max(cap, blocking.length)`,
 *    在 blocking 84 道 > cap 30 的现场档里 warn 名额被算成 0 —— 打印却写"blocking 84 道不占这
 *    30 坑",读起来像"warn 还有 30 个坑",实际一道没跑(第 73 项立因,2026-11-21);
 *  - 现语义 `limit = blocking.length + cap` —— blocking 全进批次且**不动 warn 名额**,warn 恒有
 *    `min(cap, warn.length)` 个坑,`deferred` 恰是被压掉的 warn;
 *  - 因此 `deferred` 里结构上不可能出现 blocking;一旦出现就是排序不变量被破坏,调用方必须落
 *    "未判定"而不是打一条 warn 就报绿(见调用侧 assert)。
 *  - 同档保序:blocking 内部、warn 内部都保持注册表扫描序(理由同 orderForRerunBudget)。
 */
export function planRerunBudget(entries, cap = 30) {
  const ordered = orderForRerunBudget(entries)
  const blocking = ordered.filter((e) => (e.mode ?? 'blocking') === 'blocking')
  const warn = ordered.filter((e) => (e.mode ?? 'blocking') !== 'blocking')
  const base = Number.isFinite(cap) ? Math.max(0, cap) : 0
  const warnSlots = Math.min(base, warn.length)
  const limit = blocking.length + warnSlots
  const run = ordered.slice(0, limit)
  const deferred = ordered.slice(limit)
  return {
    ordered,
    run,
    deferred,
    blockingCount: blocking.length,
    warnCount: warn.length,
    warnSlots,
    cap: base,
    limit,
  }
}

/**
 * 路径→门映射:落地面触及某门声明的 stagedTriggers ⇒ 该门"受影响"。
 * 无 stagedTriggers 的恒跑门不入列(见头注);info 门不入列(它永不失败,复跑只是噪声)。
 * 触发面清单的归一化与"空清单当场抛错"都发生在共享模块 guardian-triggers 里
 * (立因见其头注),这里不自己归一、也只让错误上抛 —— 同一份规则抄两遍必然漂移(§0.6)。
 * 注册表里坏一条 stagedTriggers,旁路落地通道也必须看见,不得静默少跑一道门。
 */
export function selectAffectedGates(paths, entries) {
  const list = (paths ?? []).map((p) => String(p).replace(/\\/g, '/'))
  return entries.filter((e) => {
    if (!e || !e.script) return false
    if (e.mode === 'info') return false
    if (!e.stagedTriggers || e.stagedTriggers.length === 0) return false
    return triggersTouch(list, e.stagedTriggers)
  })
}

/**
 * 与 selectAffectedGates **互补**的那一半:本通道结构上永不复跑的登记门(2026-10-27 立)。
 *
 * 立因(实证,不是假想):同一份声明在两条通道上被读成**反义** ——
 *   · 提交通道(guardian-runner):`stagedTriggers` 缺省 = **任何提交都跑**(AGENTS §15d 明写
 *     「无 stagedTriggers=任何提交都跑」,并以此为 213 号门的合规凭据);
 *   · 落地通道(本文件 selectAffectedGates):同一份缺省 = `return false` ⇒ **永不复跑**。
 * 后果是"落地后 N 臂全绿"这句话可以**盲绿**:2026-10-27 实测,门 193
 * (check-git-stdio-discipline)因注册条目没有 stagedTriggers 而被本节排除,于是一笔落地报
 * 「19 臂全绿」,而那一笔恰好往 scripts/check-ps1-bom.mjs 里写了两处裸派生 git —— 唯一能咬住
 * 它的那一臂**压根没跑**,直到 `git push` 的 pre-push 才被拦下(AGENTS §12e 的反面:绿行是真的,
 * 但它覆盖的面比读它的人以为的小)。
 *
 * 本函数不改判定(不改红绿、不改选门),只把"没覆盖到的那一截"量出来交给报告面 ——
 * 让绿行自己说清它覆盖了多少、漏了多少。射程缺省的登记门由门 `check-gate-triggers.mjs`
 * 记在入口(新门无射程 ⇒ 红;要"任何提交都跑"必须显式写出全匹配射程,写法见函数体内的行注),
 * 两道合起来才闭环:这一半让**当下**的落地不盲绿,那一半让**以后**不再长出新的缺省。
 */
export function countUntriggered(entries) {
  // 要"任何提交都跑"就该把它写下来,而不是留空让两条通道各自猜:
  //   stagedTriggers: ['**', '/*'].join('')   ← 等价的全匹配通配(此处用 join 只是为了让本行
  //   不出现注释终止符;注册表里直接写通配字面量即可,guardian-triggers 认它,实测根文件与
  //   深层文件都命中)
  //
  // 2026-11-21(第 68 项)**两档分离**:判机器状态的门在提交内容里结构上无从触发(口有轮换窗口、
  // 临时检出寿命、钩子台账容量),复跑得到的永远是同一个时间相关读数。它们不声明 stagedTriggers
  // 是**对的**,但"对的"必须写进注册条目(`stagedTriggersOmitted: '<理由>'`),否则本函数只看得见
  // "空清单"这一个形状 ⇒ 每次落地都把这些读数打成"漏声明 N 道",读数把人读错(§0.2 同型)。
  // 理由长度门槛与通知书同一口径(≥10 字):写一句"略"不算交代。
  const judges = (entries ?? []).filter((e) => e && e.script && e.mode !== 'info')
  const noTrig = judges.filter((e) => !e.stagedTriggers || e.stagedTriggers.length === 0)
  const exempt = noTrig.filter((e) => omittedReasonOf(e).length >= 10)
  const missing = noTrig.filter((e) => omittedReasonOf(e).length < 10)
  return {
    judges: judges.length,
    missing: missing.length,
    blocking: missing.filter((e) => e.mode === 'blocking').length,
    ids: missing.map((e) => String(e.id)),
    exempt: exempt.length,
    exemptIds: exempt.map((e) => String(e.id)),
    exemptReasons: exempt.map((e) => `${String(e.id)}:${omittedReasonOf(e)}`),
    // 写了理由却同时写了 stagedTriggers(自相矛盾)⇒ 单列,免得"两套声明"静默共存
    conflicting: judges.filter(
      (e) => (e.stagedTriggers?.length ?? 0) > 0 && omittedReasonOf(e).length >= 10,
    ).length,
  }
}

/**
 * 同名函数族重复定义扫描(简单判据,票面允许):同一文件**顶层**同名 def/class/function/
 * export const 出现 ≥2 次 ⇒ 命中。这正是 f57e0c9983 那一型:行级归并把两侧各自重写的
 * 同名函数族一起留下,归并不报冲突、tsc/mypy 未必当轮跑,而重复定义扫描一条就咬住。
 * 只认第 0 列起的声明行(嵌套定义不算重复);注释行(// # /* * 起头)跳过 —— 判据刻意做窄
 * (误报一次就没人信简单判据),漏报的那部分由 mypy/tsc 两臂兜底。
 */
export function scanDuplicateDefinitions(text, ext) {
  const src = String(text ?? '')
  // 先把注释/字符串/模板串/正则体遮成等长空白:**字符串里出现的 `export function X` 不是定义**。
  // 2026-10-25 实测:check-z-index-guard.test.mjs 的 CN_DIALOG_TSX 夹具(模板串)被本臂判成
  // "同名第二份" ⇒ 落地复跑假红(判据做窄是对的,但"看不见引号"不是窄,是瞎)。
  // 等长遮罩 ⇒ 行号/缩进不变,"只认第 0 列"的规则逐字照旧。
  const lines = maskCommentsStringsAndRegex(src).split(/\r?\n/)
  const patterns = PY_EXTS.includes(ext)
    ? [
        /^def\s+([A-Za-z_]\w*)\s*\(/,
        /^async\s+def\s+([A-Za-z_]\w*)\s*\(/,
        /^class\s+([A-Za-z_]\w*)/,
      ]
    : [
        /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*[(<]/,
        /^(?:export\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/,
        /^(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/,
      ]
  const seen = new Map()
  lines.forEach((l, idx) => {
    const t = l.trimStart()
    if (
      t === '' ||
      t.startsWith('//') ||
      t.startsWith('#') ||
      t.startsWith('*') ||
      t.startsWith('/*')
    )
      return
    if (l !== t) return // 只认第 0 列(有缩进即非顶层)
    for (let pi = 0; pi < patterns.length; pi++) {
      const m = patterns[pi].exec(l)
      if (m) {
        if (!seen.has(m[1])) seen.set(m[1], [])
        seen.get(m[1]).push({
          line: idx + 1,
          body: /\)\s*(?::[^)]*)?\{/.test(t) || /\{\s*\}\s*$/.test(t),
          fn: pi === 0,
        })
        break
      }
    }
  })
  const dups = []
  for (const [name, entries] of seen) {
    if (entries.length < 2) continue
    // TS 重载族的合法形状:若干条**不带实现体**的签名 + 恰一条带体,且带体那枚排在最后。
    // 本臂要拦的是旁路合并把两侧各自重写的同名族一起送进 HEAD(两份都带体 = 真重复),
    // 2026-11-01 实测误伤面:apps/miniapp-taro/src/rn-compat/primitives.tsx 的 `View`
    // 重载族(2 条签名 + 1 条实现)被判成重复定义 ⇒ 防御臂对合法语法狼来了,真双份反而没人信它。
    // 只对 JS/TS 的 function 档开这一格:class 与 const/let 同名两枚一律照旧判重。
    const allFn = entries.every((e) => e.fn)
    const bodies = entries.filter((e) => e.body)
    if (allFn && bodies.length === 1 && entries[entries.length - 1].body) continue
    dups.push({ name, lines: entries.map((e) => e.line) })
  }
  dups.sort((a, b) => a.lines[0] - b.lines[0])
  return dups
}

// ===========================================================================
// 编排(落地器在 CAS 成功、提交面回读通过、主索引对齐之后调用)
// ===========================================================================

function spawnGate(script, args, root, timeoutMs, env) {
  const budget = timeoutMs ?? resolveGateBudget(script, { root, env })
  const t0 = Date.now()
  try {
    const out = execFileSync(process.execPath, [script, ...args], {
      cwd: root,
      encoding: 'utf8',
      windowsHide: true,
      timeout: budget,
      maxBuffer: 64 << 20,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: env ? { ...process.env, ...env } : process.env,
    })
    return { rc: 0, out: String(out ?? ''), elapsedMs: Date.now() - t0, budgetMs: budget }
  } catch (e) {
    const rc = typeof e.status === 'number' ? e.status : 9
    const out = String((e.stdout ?? '') + (e.stderr ?? ''))
    const elapsedMs = Date.now() - t0
    if (rc === 9 && (e.code === 'ETIMEDOUT' || e.signal))
      return { rc: 'killed', out, elapsedMs, budgetMs: budget }
    return { rc, out, elapsedMs, budgetMs: budget }
  }
}

/**
 * 并发度(2026-10-28 立):默认 min(8, 核数-2),下限 2。
 * 依据是实测而非拍的:26 臂串行耗时分钟级,而单臂 0.3s(check-api-key-leak)~34s
 * (check-rounded-full)差两个数量级 ⇒ 串行的墙钟时间几乎全花在等最慢那几臂。
 * `IHUI_LAND_GATE_CONCURRENCY` 可覆盖(测试与低配机应急);给 1 = 退回逐臂串行,语义与改前同形。
 */
export function gateConcurrency(env = process.env) {
  const raw = Number(env?.IHUI_LAND_GATE_CONCURRENCY)
  if (Number.isFinite(raw) && raw >= 1) return Math.min(32, Math.floor(raw))
  const n = (cpus?.() ?? []).length || 4
  return Math.max(2, Math.min(8, n - 2))
}

/**
 * 异步版 spawnGate:逐条对齐同步版语义(超时 / 被杀 / stdout+stderr 合并 / env 叠加),
 * 只服务本文件配套的并发 worker,不进生产判据路径。
 */
export function spawnGateAsync(script, args, root, timeoutMs, env) {
  return new Promise((settle) => {
    let settled = false
    const done = (payload) => {
      if (settled) return
      settled = true
      settle(payload)
    }
    const child = execFile(
      process.execPath,
      [script, ...args],
      {
        cwd: root,
        encoding: 'utf8',
        windowsHide: true,
        timeout: timeoutMs,
        maxBuffer: 64 << 20,
        env: env ? { ...process.env, ...env } : process.env,
      },
      (err, stdout, stderr) => {
        const out = String((stdout ?? '') + (stderr ?? ''))
        if (!err) return done({ rc: 0, out })
        const rc = typeof err.code === 'number' ? err.code : 9
        // 与 spawnGate 同一档:超时/被杀落 'killed' ⇒ 调用方归 undetermined,不读成判红
        if (rc === 9 && (err.killed || err.signal)) return done({ rc: 'killed', out })
        done({ rc, out })
      },
    )
    // 2026-12-09 硬墙钟兜底(现场取证 .ihui-agent/tmp/rn-polish/stall-35632.txt):
    // execFile 的 timeout 只 kill 直接子进程;门自己 spawn 的孙进程仍持有 stdout/stderr 管道,
    // 于是 execFile 的回调**永不触发**,整台机器的 object-space-land 锁被拖死三小时(三批各一次)。
    // 这里按预算 +5s 强制收尾,并树杀(Windows 用 taskkill /T /F,其余 SIGKILL);
    // 正常完成路径零变化:settled 后定时器只 no-op。
    const hardBudget = Math.max(1, Number(timeoutMs) || 300000) + 5000
    const hard = setTimeout(() => {
      if (settled) return
      try {
        if (child?.pid) {
          if (process.platform === 'win32') {
            spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
              windowsHide: true,
              stdio: 'ignore',
            })
          } else {
            try {
              process.kill(child.pid, 'SIGKILL')
            } catch {}
          }
        }
      } catch {}
      done({ rc: 'killed', out: '' })
    }, hardBudget)
    hard.unref?.()
  })
}

/**
 * 同步批量执行入口:单任务或并发度 1 ⇒ 就地串行(不付 worker 启动开销);
 * 多任务 ⇒ 交给 worker 并发跑,**结果按输入下标回填**,调用方据此按原顺序归类。
 *
 * 失败方向:worker 起不来 / 返回条目数不符 / 输出解析不了 ⇒ 每一臂都落 `rc=9 + 原因`,
 * 由调用方归入 undetermined(§0.3:取不到判定面既不记绿也不冒红)。**不回落串行重跑** ——
 * 那会把一次 worker 故障变成"再花一遍分钟级",并掩盖故障本身。
 */
export function runGateBatch(tasks, { root = REPO_ROOT, concurrency, env = process.env } = {}) {
  const list = Array.isArray(tasks) ? tasks : []
  if (list.length === 0) return []
  const limit =
    Number.isFinite(concurrency) && concurrency > 0 ? Math.floor(concurrency) : gateConcurrency(env)
  if (list.length === 1 || limit <= 1)
    return list.map((t) =>
      spawnGate(
        t.script,
        t.args ?? [],
        root,
        t.timeoutMs ?? resolveGateBudget(t.script, { root, env }),
        env,
      ),
    )
  const failAll = (why) => list.map(() => ({ rc: 9, out: why }))
  try {
    const out = execFileSync(process.execPath, [WORKER], {
      input: JSON.stringify({ tasks: list, root, concurrency: limit }),
      encoding: 'utf8',
      windowsHide: true,
      timeout: WORKER_TIMEOUT_MS,
      maxBuffer: 1 << 29,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, ...(env ?? {}) },
    })
    const parsed = JSON.parse(String(out ?? ''))
    if (!Array.isArray(parsed) || parsed.length !== list.length)
      return failAll(
        `并发 worker 返回条目数 ${Array.isArray(parsed) ? parsed.length : '非数组'} ≠ 任务数 ${list.length} ⇒ 未判定`,
      )
    return parsed
  } catch (e) {
    return failAll(`并发 worker 不可用(${String(e?.message ?? e).slice(0, 160)})⇒ 未判定`)
  }
}

/**
 * 落地后复跑受影响判据。返回
 * { verdict, ran, failed, undetermined, warnFailures, dupFindings, notes, untriggered }
 *  - verdict 0 = 全绿;1 = 有 blocking 臂判红(含重复定义命中);2 = 有臂"无法判定"(未判定≠通过)
 *  - untriggered = 注册表里**本通道结构上不复跑**的那一截的计数(见 countUntriggered);
 *    它的存在意味着"全绿"这句话的覆盖面小于字面,报告面必须把它一起说出来。
 *  - 本函数**只报数不改调用方退出码**;调用方(落地器)按 verdict 大声 exit 非 0 ——
 *    不回滚(落地是既成事实),但拒绝静默(票面纪律)。
 */
export function rerunAffectedGates({ root = REPO_ROOT, paths = [], env = process.env } = {}) {
  const res = {
    verdict: 0,
    ran: [],
    failed: [],
    undetermined: [],
    warnFailures: [],
    dupFindings: [],
    notes: [],
    untriggered: null,
  }
  const declared = [...new Set(paths.map((p) => String(p).replace(/\\/g, '/')))]
  if (declared.length === 0) return res
  if (env.IHUI_LAND_SKIP_AFFECTED_GATES === '1') {
    console.log(
      '⚠️ IHUI_LAND_SKIP_AFFECTED_GATES=1 ⇒ 本次跳过落地后受影响判据复跑(该行输出即留痕;仅应急)',
    )
    res.skipped = true
    return res
  }
  // 换仓通道(LAND_ROOT 指向别的仓,镜像测试的 mkScratch 现场)下,内置门体若按自身位置推导会
  // 跑到**本器所在仓**的面上去(G-929 同型教训:涉事判据必须把被审仓根透传给门体)。
  // 判据:根不是本仓 ⇒ 内置臂只有桩通道可跑;没给桩就逐臂点名"未跑",绝不静默当成"跑过且绿"。
  // 大小写不敏感比较:Windows 盘符大小写(G:/g:)漂不得把生产档误读成换仓通道(误读=整档静默旁路)。
  const inHomeRepo = resolve(root).toLowerCase() === REPO_ROOT.toLowerCase()

  // —— 臂 1:同名函数族重复定义扫描(判 HEAD 面 = 落地面;取不到的路径点名后跳过该文件) ——
  const codePaths = declared.filter((p) => DUPDEF_EXTS.some((e) => p.toLowerCase().endsWith(e)))
  if (codePaths.length > 0) {
    let face = null
    try {
      face = catBatch(
        root,
        codePaths.map((p) => `HEAD:${p}`),
        { timeout: 120000, maxBuffer: 1 << 29 },
      )
    } catch (e) {
      res.undetermined.push({
        kind: 'dupdef',
        why: `落地面取材失败,重复定义扫描未判定:${e?.message ?? e}`,
      })
    }
    if (face) {
      for (const p of codePaths) {
        const text = face.get(`HEAD:${p}`)
        if (typeof text !== 'string') {
          res.notes.push(`重复定义扫描:${p} 在 HEAD 面取不到(删除档或取材漂)⇒ 该文件跳过,已点名`)
          continue
        }
        const ext = '.' + p.split('.').pop().toLowerCase()
        for (const d of scanDuplicateDefinitions(text, ext)) {
          res.dupFindings.push({ path: p, name: d.name, lines: d.lines })
        }
      }
      if (res.dupFindings.length > 0) {
        res.failed.push({
          kind: 'dupdef',
          why: `同名函数族重复定义 ${res.dupFindings.length} 处(旁路"干净合并"把两侧各自重写的同名族一起送进了 HEAD)`,
        })
      } else {
        res.ran.push({ kind: 'dupdef', files: codePaths.length })
      }
    }
  }

  // —— 臂 2:python 面 mypy(复用门 35 门体,全量档 = HEAD 面,物化后判定) ——
  const pyFiles = declared.filter((p) => PY_EXTS.some((e) => p.toLowerCase().endsWith(e)))
  if (pyFiles.length > 0) {
    const stub = String(env.LAND_GATE_RERUN_MYPY ?? '').trim()
    const gate = stub || join(REPO_ROOT, 'scripts', 'check-mypy.mjs')
    if (!stub && !inHomeRepo) {
      res.notes.push(
        `mypy 臂:被审根不是本器所在仓且未给桩(LAND_GATE_RERUN_MYPY)⇒ 本轮未跑,已点名(不是"跑过且绿")`,
      )
    } else if (!existsSync(gate)) {
      res.undetermined.push({ kind: 'mypy', why: `门体取不到:${gate}(未判定不等于通过)` })
    } else {
      const r = spawnGate(gate, [], root, 960000, env)
      if (r.rc === 0) res.ran.push({ kind: 'mypy', files: pyFiles.length })
      else if (r.rc === 1) res.failed.push({ kind: 'mypy', out: r.out, files: pyFiles.length })
      else res.undetermined.push({ kind: 'mypy', rc: r.rc, out: r.out, files: pyFiles.length })
    }
  }

  // —— 臂 3:ts 面 tsc(复用门 16/16b 门体的 --files 档,不读共享索引) ——
  const tsFiles = declared.filter((p) => TS_EXTS.some((e) => p.toLowerCase().endsWith(e)))
  if (tsFiles.length > 0) {
    const stub = String(env.LAND_GATE_RERUN_TSC ?? '').trim()
    const gate = stub || join(REPO_ROOT, 'scripts', 'check-staged-typecheck.mjs')
    if (!stub && !inHomeRepo) {
      res.notes.push(
        `tsc 臂:被审根不是本器所在仓且未给桩(LAND_GATE_RERUN_TSC)⇒ 本轮未跑,已点名(不是"跑过且绿")`,
      )
    } else if (!existsSync(gate)) {
      res.undetermined.push({ kind: 'tsc', why: `门体取不到:${gate}(未判定不等于通过)` })
    } else {
      const present = tsFiles.filter((p) => existsSync(join(root, p)))
      for (const p of tsFiles)
        if (!present.includes(p))
          res.notes.push(`tsc:${p} 盘上没有(删除档)⇒ 不进 --files 清单,已点名`)
      if (present.length === 0) {
        res.ran.push({
          kind: 'tsc',
          files: 0,
          note: '落地 ts 面全是删除档,tsc 无对象可审;删除面的红由注册表臂/提交链兜',
        })
      } else {
        const r = spawnGate(gate, ['--files', ...present], root, 600000, env)
        if (r.rc === 0) res.ran.push({ kind: 'tsc', files: present.length })
        else if (r.rc === 1) res.failed.push({ kind: 'tsc', out: r.out, files: present.length })
        else res.undetermined.push({ kind: 'tsc', rc: r.rc, out: r.out, files: present.length })
      }
    }
  }

  // —— 臂 4:注册表映射(路径→门;复跑受影响门的全量档,分级语义与 runner 同形) ——
  const regStub = String(env.LAND_GATE_RERUN_REGISTRY ?? '').trim()
  let regText = null
  if (!regStub && !inHomeRepo) {
    res.notes.push(
      '注册表臂:被审根不是本器所在仓且未给替代注册表(LAND_GATE_RERUN_REGISTRY)⇒ 路径→门映射本轮未跑,已点名(不是"没有受影响门")',
    )
  } else if (regStub) {
    try {
      regText = readFileSync(regStub, 'utf8')
    } catch {
      regText = null
    }
    if (regText === null) {
      res.undetermined.push({ kind: 'registry', why: `替代注册表取不到:${regStub}(映射未判定)` })
    }
  } else {
    // 生产档判 **HEAD 面**(§0.4:工作树副本常年滞后,按盘上那份选门会把刚落地的新门看漏)
    try {
      const m = catBatch(root, ['HEAD:scripts/guardian-runner.mjs'], {
        timeout: 60000,
        maxBuffer: 1 << 28,
      })
      regText = m.get('HEAD:scripts/guardian-runner.mjs') ?? null
    } catch {
      regText = null
    }
    if (regText === null) {
      res.undetermined.push({
        kind: 'registry',
        why: 'HEAD 面取不到 scripts/guardian-runner.mjs(路径→门映射未判定,不得读成"没有受影响门")',
      })
    }
  }
  // 落地面档声明(2026-11-11 立,单一真相源=scripts/data/land-gate-rerun-faces.json):
  // 有的门体自持取材面(现读:门 30c 恒按共享索引判),落地时索引里挂着**别的会话**的在飞文件
  // ⇒ 每轮把别人的陈旧副本算成本次落地判红,且单臂 200-300s(实测 200-300s,预算常被撞满)。
  // 这类门在这份数据里点名后,由本通道把"本次落地声明面"以 --files 注入;门体判据一字不动。
  // 为什么不用注册表条目字段:guardian-runner.mjs 是并发会话高频在飞文件,改它=把别人的
  // 未提交改动一起带进提交(2026-11-11 实测踩过),而本声道只吃 HEAD 面,单独一份数据即可。
  let filesFaceScripts = new Set()
  try {
    const faceText = catBatch(root, [LAND_FACE_DECL_REF], {
      timeout: 60000,
      maxBuffer: 1 << 28,
    }).get(LAND_FACE_DECL_REF)
    if (faceText) filesFaceScripts = parseFilesFaceDecl(faceText)
    else res.notes.push(`${LAND_FACE_DECL_REF} 不存在 ⇒ 本轮按"无落地面档"跑(不是判过)`)
  } catch (e) {
    res.notes.push(
      `${LAND_FACE_DECL_REF} 读取失败(${String(e?.message ?? e).split('\n')[0]})⇒ 本轮按"无落地面档"跑(不是判过)`,
    )
  }
  if (regText !== null) {
    const parsed = parseGateRegistry(regText)
    if (parsed.error) {
      res.undetermined.push({ kind: 'registry', why: `注册表结构漂(${parsed.error})⇒ 映射未判定` })
    } else {
      let affected = []
      try {
        affected = selectAffectedGates(declared, parsed.entries)
      } catch (e) {
        res.undetermined.push({
          kind: 'registry',
          why: `stagedTriggers 归一抛错:${e?.message ?? e}`,
        })
      }
      // 内置臂已覆盖的门体不重跑(mypy/tsc 各只跑一次);注册表条目若声明了 --staged,
      // 这里剥掉 —— 落地后"本次改动"在 HEAD 面,全量档判 HEAD blob 才是落地面;
      // 共享索引里可能挂着他人暂存文件,--staged 档会把别人的面算进本轮结论。
      const BUILTIN_SCRIPTS = new Set(['check-mypy.mjs', 'check-staged-typecheck.mjs'])
      // 面旗全集(门体只认这几档;出现任意一档就不再补 fullFaceArgs,避免同一臂两套面)。
      const FACE_FLAGS = new Set(['--staged', '--full-face', '--push-scope', '--worktree', '--files'])
      const REGISTRY_CAP = 30
      // 落地面注入的上限:声明面通常 10-20 条,给足余量又避免 argv 爆长(Windows 命令行 32K)。
      const RUN_FILES_CAP = 200
      const toRun = affected.filter((g) => !BUILTIN_SCRIPTS.has(g.script))
      // 第 69 项:预算截断必须先截**warn**,不许把 blocking 排在一串 warn 门后面。
      // 第 72 项:排序还不够 —— blocking 总数超预算时旧实现照样把后 21 道 blocking 延后,
      // 而整体读数仍报"全绿"。道数分配改走 `planRerunBudget`(单一出口):blocking 全跑,
      // 预算只压 warn;`deferred` 里出现 blocking = 不变量被破坏 ⇒ 落未判定,不打一句 warn 就报绿。
      // 第 73 项:cap 只买 warn 名额(`limit = blocking + cap`),否则 blocking 84 道的现场档会把
      // warn 名额算成 0,而打印仍说"不占这 30 坑" —— warn 面实际一道没跑却读成还有余量。
      const plan = planRerunBudget(toRun, REGISTRY_CAP)
      const ordered = plan.ordered
      const deferred = plan.deferred
      for (const g of deferred) {
        console.log(
          `⚠️ 注册表受影响门 [${g.id}] ${g.script}(mode=${g.mode ?? 'blocking'}) 超出复跑 warn 名额(${plan.warnSlots} 道;blocking ${plan.blockingCount} 道全跑、不吃这名额)⇒ 本轮未跑,请人工复现:node scripts/${g.script}`,
        )
      }
      const deferredBlocking = deferred.filter((g) => (g.mode ?? 'blocking') === 'blocking')
      if (deferredBlocking.length > 0) {
        // planRerunBudget 的语义是"blocking 全跑",走到这里说明分配出口自身坏了(排序/上限被改)。
        // 这时既不能报绿、也不能只打一句 warn:整轮结论落**未判定**(§0.3 —— 没判绝不写成判过)。
        res.undetermined.push({
          kind: 'registry-budget',
          why:
            `预算分配不变量被破坏:${deferredBlocking.length} 道 blocking 门被延后(` +
            deferredBlocking.map((g) => g.id).join(', ') +
            `)⇒ planRerunBudget 的"blocking 不吃道数预算"未生效,本轮结论不可用`,
        })
      }
      // 执行:先按原顺序筛出**真要跑**的臂(缺门体/应急跳过都不进批次),再整体交给并发池。
      // 并发只改"等谁":argv、cwd、timeout、env 与逐臂串行时逐字相同;结果按输入下标回填,
      // 下面的归类循环保持原顺序 ⇒ ran/failed/warnFailures/undetermined 的内容与分级一字不变。
      // 依据(2026-10-28 实测):单臂 0.3s~34s 差两个数量级,串行的墙钟时间几乎全花在等最慢那几臂。
      const batchPlan = []
      for (const g of plan.run) {
        const scriptPath = join(root, 'scripts', g.script)
        if (!existsSync(scriptPath)) {
          res.undetermined.push({
            kind: 'registry',
            id: g.id,
            why: `门体取不到:scripts/${g.script}`,
          })
          continue
        }
        if (g.skipEnv && env[g.skipEnv] === '1') {
          res.notes.push(`注册表门 [${g.id}] 跳过(${g.skipEnv}=1,应急放行留痕)`)
          continue
        }
        // 锚点档:审"刚落地的这枚 vs 它的父",而不是拿全仓存量向本枚问责(理由见 extractEntryFields 注)。
        // 并发批量池只改"等谁",argv 仍逐字同串行档 ⇒ 锚点参数在 batchPlan 这一层拼,与筛臂同处。
        const gateArgs = g.args.filter((a) => a !== '--staged')
        if (g.rerunAnchor) gateArgs.push('--rev', 'HEAD', '--anchor', 'HEAD^')
        // 无隐式面的门(自持取材面,不给面旗就 rc=2 未判定):把注册条目声明的整面旗显式补上。
        // 只在复跑 argv 还没有任何面旗时补 —— 已有面旗的臂逐字不动,免得一臂两套面互相顶。
        if (g.fullFaceArgs?.length && !gateArgs.some((a) => FACE_FLAGS.has(a))) {
          gateArgs.push(...g.fullFaceArgs)
        }
        // 落地面档(2026-11-11 立):有的门体自持取材面(恒按共享索引判),声明在
        // scripts/data/land-gate-rerun-faces.json 里,由本通道把"本次落地声明面"以 --files 注入。
        if (filesFaceScripts.has(g.script) && declared.length) {
          gateArgs.push('--files', ...declared.slice(0, RUN_FILES_CAP))
        }
        batchPlan.push({ g, scriptPath, args: gateArgs })
      }
      const outcomes = runGateBatch(
        batchPlan.map((b) => ({
          script: b.scriptPath,
          args: b.args,
          timeoutMs: resolveGateBudget(b.scriptPath, { root, env }),
        })),
        { root, env },
      )
      for (let i = 0; i < batchPlan.length; i++) {
        const g = batchPlan[i].g
        const r = outcomes[i] ?? { rc: 9, out: '并发批量未回填该臂 ⇒ 未判定' }
        const rec = { kind: 'registry', id: g.id, script: g.script, mode: g.mode }
        if (r.rc === 0) res.ran.push({ ...rec })
        else if (r.rc === 1) {
          if (g.mode === 'warn') res.warnFailures.push({ ...rec, out: r.out })
          else res.failed.push({ ...rec, out: r.out })
        } else {
          // 被杀必须把"跑了多久 / 预算多少 / 预算从哪来"一起报出来:上一版只说 rc=killed,
          // 于是"偶发争用"与"恒定超预算"长得一模一样,而后者才是需要登记的(现读门 30a = 506s)。
          const secs = (ms) => Math.round(Number(ms ?? 0) / 1000)
          const whyExtra =
            r.rc === 'killed'
              ? ' · 实测 ' +
                secs(r.elapsedMs) +
                's 撞预算 ' +
                secs(r.budgetMs ?? GATE_TIMEOUT_FALLBACK_MS) +
                's(表=' +
                GATE_BUDGETS_REL +
                ';被杀 ≠ 判红,但**每轮都被杀**就是预算没量过)'
              : ''
          res.undetermined.push({
            ...rec,
            rc: r.rc,
            out: r.out,
            elapsedMs: r.elapsedMs ?? null,
            budgetMs: r.budgetMs ?? GATE_TIMEOUT_FALLBACK_MS,
            whyExtra,
          })
        }
      }
      res.registryAffected = affected.map((g) => `${g.id}:${g.script}`)
      // 覆盖面边界(2026-10-27 立):把"本通道结构上永不复跑"的那一截量出来并点名。
      // 只量不判 —— 不改红绿,但绝不允许绿行把这一截省掉(见 countUntriggered 头注)。
      const untrig = countUntriggered(parsed.entries)
      res.untriggered = untrig
      if (untrig.missing > 0) {
        res.notes.push(
          `注册表臂覆盖面:登记判据门 ${untrig.judges} 道,其中 ${untrig.missing} 道(blocking ${untrig.blocking})` +
            `未声明 stagedTriggers ⇒ 本通道**结构上不复跑**(提交通道把同一份缺省读成"任何提交都跑",两通道在此反义);` +
            `本次"全绿"不覆盖这 ${untrig.missing} 道,要覆盖请在注册条目里显式声明射程(要"任何提交都跑"就写 ['**/*']),` +
            `确属判机器状态 ⇒ 写 stagedTriggersOmitted 理由`,
        )
      }
      // 结构性豁免单列成一句**不是缺陷**的读数(第 68 项):理由写在注册条目里,读的人能一眼分开
      // "漏声明"与"判机器状态的门本来就不该在这里跑"。
      if (untrig.exempt > 0) {
        res.notes.push(
          `注册表臂覆盖面:另有 ${untrig.exempt} 道**结构性豁免**(判机器状态/台账,提交内容无从触发,复跑只会读到同一个时间相关值):` +
            untrig.exemptReasons.slice(0, 6).join(' | ') +
            (untrig.exemptReasons.length > 6 ? ' …' : ''),
        )
      }
      if (untrig.conflicting > 0) {
        res.notes.push(
          `⚠️ 注册表臂覆盖面:${untrig.conflicting} 道条目同时声明 stagedTriggers 与 stagedTriggersOmitted ⇒ 两套声明并存,判据面未判定(§0.3)`,
        )
      }
    }
  }

  // —— 臂 5:冲突标记自证(2026-11-01 立,MARKERS 票)——
  // 为什么它是**常备臂**而不是注册表映射的一臂:守门 79 的注册条目刻意**不带 stagedTriggers**
  // (全量/索引扫描本身就是它的判据面,见门体头注「当前接入」),而本器的选门只认 stagedTriggers ⇒
  // 79 在这条通道上**结构上永不复跑**(它就在 countUntriggered 量出来的 missing 那一截里)。
  // 实测后果:AGENTS.md 那三条空冲突区标记 2026-11-01 被合流枚带回 HEAD/索引/工作树/origin 四面,
  // 而落地后的"受影响判据复跑"报的是绿 —— 绿行覆盖不到它,而这一型恰是旁路通道的立项现场。
  // 判 HEAD 面 = 落地面(`--rev HEAD`,§0.4 取材面纪律);rc=1 ⇒ verdict 1;rc=2 ⇒ verdict 2(未判定≠通过)。
  // 换仓通道(镜像测试的 mkScratch 现场)按 mypy/tsc 同一条规矩:只承认桩,不拿本仓门体冒充别仓结论。
  const markerStub = String(env.LAND_GATE_RERUN_CONFLICT_MARKERS ?? '').trim()
  const markerGate = markerStub || join(REPO_ROOT, 'scripts', 'check-no-conflict-markers.mjs')
  if (!markerStub && !inHomeRepo) {
    res.notes.push(
      '冲突标记自证臂:被审根不是本器所在仓且未给桩(LAND_GATE_RERUN_CONFLICT_MARKERS)⇒ 本轮未跑,已点名(不是"跑过且绿")',
    )
  } else if (!existsSync(markerGate)) {
    res.undetermined.push({
      kind: 'conflict-markers',
      why: `门体取不到:${markerGate}(未判定不等于通过)`,
    })
  } else {
    const r = spawnGate(
      markerGate,
      ['--rev', 'HEAD'],
      root,
      resolveGateBudget(markerGate, { root, env }),
      env,
    )
    if (r.rc === 0) res.ran.push({ kind: 'conflict-markers', rev: 'HEAD' })
    else if (r.rc === 1)
      res.failed.push({
        kind: 'conflict-markers',
        why: '落地面(HEAD 树)仍带成对冲突标记 ⇒ 旁路落地把合并脚手架带进了正文(守门 79 的 P1/P4)',
        out: r.out,
      })
    else
      res.undetermined.push({
        kind: 'conflict-markers',
        rc: r.rc,
        out: r.out,
        why: '门体自身未能判定(取不到内容/git 不可用)⇒ 不记绿',
      })
  }

  if (res.dupFindings.length > 0) {
    for (const d of res.dupFindings.slice(0, 20)) {
      console.error(
        `❌ 重复定义:${d.path} 顶层同名 "${d.name}" 出现 ${d.lines.length} 次(行 ${d.lines.join(', ')})`,
      )
    }
  }
  for (const f of res.failed) {
    console.error(
      `❌ 落地后复跑判红:${f.kind}${f.id ? ` [门 ${f.id}]` : ''} ${f.why ?? '见门体输出'}`,
    )
    if (f.out)
      console.error(
        String(f.out)
          .split(/\r?\n/)
          .slice(-12)
          .map((l) => `   | ${l}`)
          .join('\n'),
      )
  }
  for (const w of res.warnFailures) {
    console.log(`⚠️ 落地后复跑 warn 门判红(不阻塞,与 runner 分级同形):[门 ${w.id}] ${w.script}`)
  }
  for (const u of res.undetermined) {
    console.error(
      `❌ 落地后复跑**无法判定**:${u.kind}${u.id ? ` [门 ${u.id}]` : ''}(rc=${u.rc ?? 'n/a'})${u.whyExtra ?? ''}—— 未判定不等于通过`,
    )
    if (u.why) console.error(`   ${u.why}`)
  }
  // 点名必须**真的打印出来**(2026-10-27 修):此前 notes 只被 push、从未有人 print,而绿行却写
  // 「点名 N 条(见上)」—— 那是一句自证"已经点过名"的谎(§0.3「把没判说成判过」同族)。
  // 落地时"被审根不是本器所在仓""tsc 有文件盘上没有""注册表门按 skipEnv 放行"这些格子
  // 全都只走这条路,不打印就等于静默少跑。措辞不叫"警告"叫"点名",因为它不改红绿、只交代覆盖面。
  for (const n of res.notes) console.log(`ℹ️ 落地后复跑点名:${n}`)
  if (res.failed.length > 0) res.verdict = 1
  else if (res.undetermined.length > 0) res.verdict = 2
  else {
    // 覆盖面边界写进绿行本身(2026-10-27):`N 臂全绿` 是**跑过的那些臂**全绿,不是"全部判据全绿"。
    // 未声明 stagedTriggers 的登记门在本通道结构上不复跑,这里必须把道数缀在绿行末尾 ——
    // 否则读绿行的人会把它当成全域通过(2026-10-27 门 193 盲绿就是这么发生的)。
    const untrig = res.untriggered
    console.log(
      `✅ 落地后受影响判据复跑:${res.ran.length} 臂全绿` +
        (res.registryAffected
          ? `(注册表受影响门 ${res.registryAffected.length} 道${res.registryAffected.length ? `:${res.registryAffected.join(' / ')}` : ''})`
          : '(注册表臂本轮未跑,见点名)') +
        (untrig && untrig.missing > 0
          ? `;未声明射程未复跑 ${untrig.missing} 道(blocking ${untrig.blocking})—— 本行"全绿"只覆盖跑过的臂,不是全域通过`
          : '') +
        (res.notes.length ? `;点名 ${res.notes.length} 条(见上)` : ''),
    )
  }
  return res
}

export const __test__ = {
  parseGateRegistry,
  extractEntryFields,
  selectAffectedGates,
  countUntriggered,
  scanDuplicateDefinitions,
  DUPDEF_EXTS,
  PY_EXTS,
  TS_EXTS,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
