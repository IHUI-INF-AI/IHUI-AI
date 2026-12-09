#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * SSE 帧「端内 dispatch 层漏接」守门(PROJECT_PLAN.md D107,2026-09-23 立)
 *
 * 与 `check-sse-parser-parity.mjs`(守门 63)的分工:
 *   63 管**解析层** —— 同一份协议的两个解析器(api-client/client.ts 与 shared/sse-parse.ts)覆盖是否齐;
 *   本闸管**注册层** —— 帧被解析出来后,各端 `streamChat` 的回调表里到底有没有人接。
 *   63 的注释自己写明"帧到了各端 dispatch 表仍会二次静默丢弃,不在本闸覆盖范围内",本条补的正是这一层。
 *
 * 为什么需要它(实证而非推测):第 44 / 68 轮逐端复查发现 `citations` / `onSteer` / `onInjectionApplied`
 * 这类帧在部分端**既不注册也不声明** —— 既不是"该端不需要",也不是"已接",而是没人发现。
 * 本闸把这种状态从"运行时静默"变成"提交时清单",并要求**每一个未注册的帧都必须显式写理由**
 * (可复用分组理由,见数据文件 groups),不允许沉默。
 *
 * 帧清单**不写在数据文件里**,而是每次运行从 `client.ts` 的 `onXxx` 成员自动提取(减去 toolCallbacks),
 * 因此数据文件不可能与代码脱节;新增帧会自动进入判据并要求各端显式处理。
 *
 * 四类判定:
 *  ① 判据自洽:抽不到帧回调名 / 数据文件缺端 / toolCallbacks 里的名字在 client.ts 不存在 = 判据失效,
 *     **按失败**(不许"解析不出来就当全绿")。
 *  ② 派生基线自洽:baseline = 帧集合 - missing 条数,每次现算;台账里不得再手填数字。
 *     命中数必须等于派生值(否则帧集合与 missing 台账不同源)。
 *  ③ 唯一真源:数据文件 `missing[端]` 的键集合 **必须精确等于**实测未命中集合。
 *     - 实测未命中却没登记 → 红(这正是"静默丢弃"本身);
 *     - 登记了却实际已命中 → 红(该删的删,登记项不得变成掩盖真相的墓志铭)。
 *  ④ 理由完备:每条 missing 必须解析到非空理由(直接写,或指向 `groups` 里的复用分组)。
 *
 * 刻意**不**判"命中即注册":各端写法不一(对象属性 / 解构 / import 类型),按形状区分会大量误报。
 * 本闸口径是**出现即算已处理**,精度靠 ③ 的"精确等于"兜住 —— 既不放过漏接,也不冤枉已接。
 *
 * 用法:
 *   node scripts/check-sse-dispatch-parity.mjs [--json] [--self-test] [--report] [--staged] [--worktree]
 *   --report 打印逐端矩阵与缺口清单(可直接当补接工单)
 *   --staged 由 guardian-runner 在 pre-commit 模式下自动下发(改判暂存区,见下)
 *   --worktree 显式人工磁盘档(2026-09-26 补;此前未知开关会被**静默忽略**仍按 head 判);
 *   --staged 与 --worktree 同给 ⇒ exit 2 —— 两个判定面互斥,取哪一面都会让另一面成为假绿。
 *
 * **取材基准:提交面(HEAD / 索引),按面判,绝不悄悄按磁盘读。** 命中侧走 `git grep HEAD`(手动 / CI)、
 * `git grep --cached`(pre-commit)或 `git grep`(显式 --worktree 人工档),帧清单与台账同口径经
 * `scripts/lib/face-reader.mjs` 的 `catBatch` 取 `HEAD:<path>` / `:<path>` 的 blob 正文
 * (2026-09-26 迁,原先是自己派生 `git show` / `readFileSync` 磁盘)。
 * 两侧必须**同一修订**:若帧清单改读工作树的 `client.ts`,并发会话刚加进去、尚未提交的
 * `onNewFrame` 会让**五端同时**判"静默丢弃" —— 红点与本票改动毫无关系,却只逼人
 * `--no-verify`(连带废掉其余全部守门,与守门 57/77 今日同一取向)。读不到即按
 * **判据失效 exit 2**,不回退工作树、不静默放行。
 *
 * 为什么 pre-commit 必须切到暂存区而不是 HEAD:本闸要求"代码与台账**同票**"——
 * 补接一帧就要在同一张票里删 `missing` 条目;派生基线随帧集合与 missing 现算。只看 HEAD 时,
 * 提交那一刻台账已删条目而 HEAD 仍留着 ⇒ "登记项不得掩盖真相"判红,**正常推进被自己的门卡死**。
 *
 * 集成位置:scripts/guardian-runner.mjs 第 90 项(blocking,pre-commit)
 * 紧急跳过:HUSKY_SKIP_SSE_DISPATCH_PARITY=1 git commit ...
 *
 * 2026-10-08(gitRaw 型 B 收尾批)git 出口收口:本文件唯一自拼派生 `git()`(唯一调用点是
 * grepFrameHits 的 `git grep <rev>`)迁取材层 scripts/lib/face-reader.mjs 的 `gitRaw`;
 * `const GIT_BIN = process.env.IHUI_GIT_BIN || resolveGitBin() || 'git'` 与
 * execFileSync / resolveGitBin 两行 import 随之删除。行为面对照:
 *  · 二进制:层内 `resolveGitBin() || 'git'` 绝对路径兜底链(§5b 同规)。差异:旧码的
 *    IHUI_GIT_BIN 逃生舱不在层候选链 ⇒ 迁后失效——镜像测试核查无该 env 注入(注入面只有
 *    archive-completed-tasks.test.mjs,不涉本门),非活契约,失效无可观察面。
 *  · `-c safe.directory=*` + `-C <ROOT>` 同;层另带 core.quotepath=false(本门 grep 的
 *    pathspec 全 ASCII 代码路径,无涉);stdio 旧 ['ignore','pipe','pipe'] → 层无 input 态
 *    同形;timeout 旧 120000 显式保留({timeout:120_000});maxBuffer 旧 64MB → 层 64MB 同值。
 *  · 失败语义三态一字未动:rc=1(无匹配)→ 命中清单空(旧取 e.stdout,git grep 无匹配时
 *    stdout 恒空 ⇒ 折 '' 等值;层 Undetermined 不携带 stdout,本就无须取);rc≥128 / 派生
 *    故障 → throw Error('git grep 未能真正运行(exit …)…'),措辞一字未动,仅 stderr 文案
 *    换源(e.stderr → 层 Undetermined 消息,含 git stderr 首行;exit 2 判据失效路径不变)。
 */
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
// 判定面取材的唯一出口(2026-09-26 迁):帧清单那份 blob 正文改由共用层读 ——
// git 绝对路径 / stdio[0]='pipe' / 一次 batch 读完 / maxBuffer 给足,这四件事各门自己写必错。
// 命中侧仍是一次 `git grep <rev>`:那是"在指定修订上检索"的原语,不把 blob 正文读进 JS。
// ⚠️ 本段原先还写着"台账与帧清单同面,不存在'表读磁盘 + 内容读 HEAD'的错面" —— 那句是**假的**:
// readData() 一直是裸 readFileSync(磁盘),而并发会话改这个台账不需要碰任何被审代码。
// 2026-09-26 由 readLedger() 收口,台账现与帧清单同面同轮取。
import { catBatch, gitRaw, readWorktreeFile, selectFace } from './lib/face-reader.mjs'
import { maskCommentsAndStrings } from './lib/code-mask.mjs'
// 合并提交的“本次新增”判据(唯一一份):父集 = HEAD ∪ MERGE_HEAD;非合并时父集只有 HEAD。
import { deltaParents, newOccurrences, readParentTexts } from './lib/merge-delta.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const API_CLIENT_PATH = ['packages', 'api-client', 'src', 'client.ts'].join('/')
const API_CLIENT_FILE = join(ROOT, API_CLIENT_PATH)
/** 台账在仓内的**相对**路径:判定面按它取 blob(见 readLedger),磁盘路径只作诊断文案用。 */
const DATA_PATH = ['scripts', 'data', 'sse-dispatch-coverage.json'].join('/')
const DATA_FILE = join(ROOT, DATA_PATH)
const SKIP_ENV = 'HUSKY_SKIP_SSE_DISPATCH_PARITY'

/**
 * 从 client.ts 源码里取出现的 onXxx 候选(权威帧清单 = 本集合 - toolCallbacks)。
 *
 * ⚠️ **必须先遮掉注释与字符串**(2026-09-28 修,本门自己的假绿/假红双型现场):命中侧
 * `filterHitsToCodeFace` 早就是"遮完再找",而清单侧此前拿的是**未遮罩原文** ⇒ 两侧不同形。
 * 后果不是少判,是**凭空造出一条没人要求的帧**:`client.ts:2225` 的注释里写着
 * "…与 onToolDelta/onInjection 同口径",而真成员叫 `onInjectionApplied`(wire 事件
 * `injection_applied`,见 `app/core/sse_contract.py:103`)—— 于是五个端各被判红一次
 * (`onInjection` 未注册且未声明理由),而**这一帧结构上不可能被注册**:它不存在。
 * 该红挂在 blocking 批里,使每次提交都要合法跳一次钩子(§12f 那一型)。
 * 同一个函数同时供清单与帧集(`resolveFrameCallbacks`),所以遮罩只能加在这里 —— 加在调用点
 * 会漏掉另一条路径。反向锁见 `--self-test` 的 S10/S11 与镜像测试。
 */
export function extractCallbackNames(source) {
  const names = new Set()
  const re = /\b(on[A-Z][A-Za-z]*)\b/gu
  const face = maskCommentsAndStrings(source)
  let m
  while ((m = re.exec(face)) !== null) names.add(m[1])
  return names
}

/** 帧清单 = client.ts 回调名 - 非帧成员(如 onAbort) */
export function resolveFrameCallbacks(source, toolCallbacks) {
  const excluded = new Set(toolCallbacks ?? [])
  return [...extractCallbackNames(source)].filter((n) => !excluded.has(n)).sort()
}

/**
 * 回调别名表(2026-11-13 立):端内用**自研命名**承载同一帧语义时,让门禁仍能正确认定。
 *
 * 立因(实测):`miniapp-taro` 把 `onDelta` 这个帧的回调叫 `onChunk`,且是 `chatStream(...)` 的
 * **位置参数**而不是命名成员;`api/index.ts:561` 声明 `onChunk: (delta: string) => void`,
 * 载荷与 `client.ts:2076` 的 `onDelta: (delta: string) => void` **逐字同构**,绑定同一个
 * `chunk` 帧的 `content`,消费点在 `chat.tsx:1139`。旧判据按 `client.ts` 的回调名做字面量
 * grep ⇒ 该帧恒判"未命中",登记里那句"未逐 delta 消费"因此写错了事实。
 *
 * **为什么不做前缀/模糊匹配**:那会把"名字沾边"当"已实现",等于给骗绿开后门。别名必须
 * **逐条显式登记**,且每条都要带:
 *   - `why`:为什么这两个名字是同一件事(载荷形状 + 帧来源 + 消费点)
 *   - `anchor`:端内承载点的**代码锚点**(文件:行号附近的特征串),门禁会现读源码核对它真在
 * `anchor` 核对不过 ⇒ 该别名整条失效并判红 —— 豁免必须"验过才免"(AGENTS §0.7)。
 *
 * @returns {Map<string, {canonical: string, eps: Set<string>, why: string, anchor: string}>}
 *   key = 端内别名,value.canonical = client.ts 的规范帧名
 */
export function resolveAliases(data) {
  const out = new Map()
  for (const [alias, spec] of Object.entries(data.dispatchAliases ?? {})) {
    if (!spec || typeof spec !== 'object') continue
    const canonical = spec.canonical
    if (typeof canonical !== 'string' || !canonical) continue
    out.set(alias, {
      canonical,
      eps: new Set(Array.isArray(spec.eps) ? spec.eps : []),
      why: String(spec.why ?? ''),
      anchor: String(spec.anchor ?? ''),
    })
  }
  return out
}

/**
 * 别名登记自检:**每条必须 why + anchor 齐备,且 canonical 必须是真帧名**。
 * 这一层只判形状;anchor 的"真在源码里"由调用方按被审面现读核对(见 `verifyAliasAnchors`)。
 */
export function validateAliases(data, callbacks) {
  const errors = []
  const known = new Set(callbacks)
  for (const [alias, spec] of Object.entries(data.dispatchAliases ?? {})) {
    if (!spec || typeof spec !== 'object') {
      errors.push(`dispatchAliases.${alias} 必须是对象`)
      continue
    }
    if (typeof spec.why !== 'string' || spec.why.trim() === '') {
      errors.push(`dispatchAliases.${alias} 缺 why(别名必须说明为什么是同一件事)`)
    }
    if (typeof spec.anchor !== 'string' || spec.anchor.trim() === '') {
      errors.push(`dispatchAliases.${alias} 缺 anchor(必须给端内承载点的代码锚点,验过才免)`)
    }
    if (typeof spec.canonical !== 'string' || !known.has(spec.canonical)) {
      errors.push(
        `dispatchAliases.${alias}.canonical=${JSON.stringify(spec.canonical)} 不是 client.ts 里的帧回调名`,
      )
    }
    if (!Array.isArray(spec.eps) || spec.eps.length === 0) {
      errors.push(`dispatchAliases.${alias} 必须点名 eps(该别名适用于哪些端,不得全端默认生效)`)
    }
    if (alias === spec.canonical) {
      errors.push(`dispatchAliases.${alias} 的别名与规范名相同 —— 无意义登记,删掉`)
    }
  }
  return errors
}

/**
 * 纯判据(可离线自测):喂"每端命中集合"与数据文件,输出违规。
 * @param {{ hit: Record<string, Set<string>>, callbacks: string[], known: Set<string>, data: object }} input
 */
export function evaluateDispatchParity({ hit, callbacks, known, data, parentMissing = null }) {
  const errors = []
  const warnings = []
  const endpoints = Object.keys(data.endpoints ?? {})

  if (endpoints.length === 0) {
    errors.push('数据文件未声明任何端(endpoints 为空)—— 判据失效,按失败处理')
  }
  if (callbacks.length === 0) {
    errors.push('从 client.ts 抽不到任何帧回调名 —— 判据失效,按失败处理(不许"解析不出来就当全绿")')
  }

  // ① 自洽:被排除的"非帧成员"必须真的存在于 client.ts
  for (const name of data.toolCallbacks ?? []) {
    if (!known.has(name)) {
      errors.push(
        `toolCallbacks 声明的非帧成员 ${name} 在 packages/api-client/src/client.ts 中不存在 —— 数据文件与代码脱节`,
      )
    }
  }

  for (const ep of endpoints) {
    const hits = hit[ep]
    if (!hits) {
      errors.push(`端 ${ep} 未参与统计(源码路径可能在数据文件里写错)—— 判据失效,按失败处理`)
      continue
    }
    // ② 派生基线:baseline = 帧集合 - missing 条数,每次现算;台账里不得再手填数字。
    const declaredMissing = Object.keys(data.missing?.[ep] ?? {}).sort()
    const derivedBaseline = callbacks.length - declaredMissing.length
    if (Object.hasOwn(data.baseline ?? {}, ep)) {
      errors.push(
        `端 ${ep} 仍在台账里手填 baseline=${data.baseline[ep]} —— 该字段已废弃,派生基线 = 帧集合 ${callbacks.length} - missing ${declaredMissing.length} = ${derivedBaseline}`,
      )
    }
    if (hits.size !== derivedBaseline) {
      errors.push(
        `端 ${ep} 派生基线不自洽:命中 ${hits.size} ≠ 帧集合 ${callbacks.length} - missing ${declaredMissing.length} = ${derivedBaseline} —— 帧集合与基线条数必须同源现算`,
      )
    }

    // ③ 唯一真源:实测未命中集合 === 登记的 missing 键集合
    const measuredMissing = callbacks.filter((c) => !hits.has(c)).sort()
    // 合并未收口时,`measuredMissing` 里由上游带进来的既有缺帧不该记本次新增:
    // 父集 = HEAD ∪ MERGE_HEAD,只有「每一枚父提交的缺帧集合里都没有」的才是本次新增。
    const parentLists = parentMissing ? parentMissing.map((m) => m[ep] ?? []) : []
    const freshMissing =
      parentLists.length > 1 ? newOccurrences(measuredMissing, parentLists) : measuredMissing
    const undeclared = freshMissing.filter((c) => !declaredMissing.includes(c))
    const stale = declaredMissing.filter((c) => !measuredMissing.includes(c))
    if (undeclared.length > 0) {
      errors.push(
        `端 ${ep} 有 ${undeclared.length} 个帧未注册且未声明理由(静默丢弃):${undeclared.join(', ')} —— 要么补接,要么在 scripts/data/sse-dispatch-coverage.json 的 missing.${ep} 写明理由`,
      )
    }
    if (stale.length > 0) {
      errors.push(
        `端 ${ep} 的 missing 声明了其实已注册的帧:${stale.join(', ')} —— 该删的删,登记项不得掩盖真相`,
      )
    }

    // ④ 理由完备
    for (const [cb, reason] of Object.entries(data.missing?.[ep] ?? {})) {
      if (typeof reason !== 'string' || reason.trim() === '') {
        errors.push(`端 ${ep} 的 ${cb} 理由为空`)
        continue
      }
      if (Object.hasOwn(data.groups ?? {}, reason) && String(data.groups[reason]).trim() === '') {
        errors.push(`端 ${ep} 的 ${cb} 指向的分组理由 ${reason} 为空`)
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings }
}

/**
 * 真跑:用 git grep 统计每端命中(出现即算已处理)。
 * @param {object} data 台账
 * @param {string[]} callbacks 帧清单
 * @param {'head'|'index'} basis 与帧清单**同一修订**(head = HEAD 提交树,index = 暂存区)
 */
/**
 * 自检专用:用**内存夹具**跑一遍别名折算,不碰真 git。
 *
 * 不能复用 `confirmedFrameHits` —— 它走真实 `git grep`,而夹具里的文件并不在仓库里,
 * 那样"别名①"验的就成了仓库内容而不是折算判据(自检必须与仓库状态无关)。
 * 这里直接构造命中并走与 `collectHitMap` **同一段**别名折算逻辑。
 */
export function collectHitMapFromFixture(data, callbacks, fileBodies) {
  const hit = {}
  for (const ep of Object.keys(data.endpoints ?? {})) hit[ep] = new Set()
  const aliases = resolveAliases(data)
  // 夹具命中 = 每个文件里真实出现的帧名/别名(按文件归属的端归集)
  const dirsByEp = Object.entries(data.endpoints ?? {})
  for (const [file, body] of Object.entries(fileBodies)) {
    const ep = dirsByEp.find(([, dirs]) => dirs.some((d) => file.startsWith(`${d}/`)))?.[0]
    if (!ep) continue
    for (const token of [...callbacks, ...aliases.keys()]) {
      if (!body.includes(token)) continue
      const spec = aliases.get(token)
      if (spec && spec.eps.has(ep)) hit[ep].add(spec.canonical)
      else if (!spec) hit[ep].add(token)
    }
  }
  return hit
}

/**
 * 自检专用:anchor 核对的内存夹具版(正文来自入参,不读盘)。
 */
export function verifyAliasAnchorsWithFixture(data, fileBodies) {
  const errors = []
  for (const [alias, spec] of resolveAliases(data)) {
    const sep = spec.anchor.indexOf('::')
    if (sep <= 0) {
      errors.push(`${alias}: anchor 形态不对`)
      continue
    }
    const file = spec.anchor.slice(0, sep)
    const needle = spec.anchor.slice(sep + 2)
    const body = fileBodies[file]
    if (typeof body !== 'string') {
      errors.push(`${alias}: ${file} 读不到`)
      continue
    }
    if (!body.includes(needle)) errors.push(`${alias}: ${file} 里找不到特征串`)
  }
  return errors
}

/**
 * 别名 anchor 核对:**逐条按被审面现读源码**,锚点找不到即该别名不得生效。
 *
 * 为什么必须有这一层:别名本质是"我声称这个名字等于那个帧"。只填一个字面量就能让门禁
 * 认定已实现 —— 那正是本仓反复记过的"注释里的提及把缺口洗成通过"的同型后门。所以每条
 * 别名都要带一个**端内承载点的代码锚点**(`文件:特征串`),门禁现读那个文件、确认特征串
 * 真在,才让它折算。
 *
 * anchor 格式:`<仓库相对路径>::<特征串>`,特征串按**字面量**匹配(不做正则,避免歧义)。
 *
 * @returns {string[]} 不通过清单(空 = 全部验过)
 */
export function verifyAliasAnchors(data, basis = 'head') {
  const errors = []
  const aliases = resolveAliases(data)
  if (aliases.size === 0) return errors
  // 一次性批量取正文(禁止逐文件 spawn —— 守门 83 的耗时教训)
  const specs = [...new Set([...aliases.values()].map((s) => s.anchor))]
    .map((a) => {
      const sep = a.indexOf('::')
      return sep > 0 ? { raw: a, file: a.slice(0, sep), needle: a.slice(sep + 2) } : null
    })
    .filter(Boolean)
  const files = [...new Set(specs.map((s) => s.file))]
  const bodies = new Map()
  for (const f of files) {
    let text = null
    try {
      if (basis === 'worktree') text = readWorktreeFile(ROOT, f)
      else {
        const rev = basis === 'index' ? '' : basis === 'head' ? 'HEAD' : basis
        const got = catBatch(ROOT, [`${rev}:${f}`], { maxBuffer: 1 << 28, timeout: 120000 })
        const v = got.get(`${rev}:${f}`)
        text = typeof v === 'string' ? v : null
      }
    } catch {
      text = null
    }
    bodies.set(f, typeof text === 'string' ? text : null)
  }
  for (const [alias, spec] of aliases) {
    const sep = spec.anchor.indexOf('::')
    if (sep <= 0) {
      errors.push(`dispatchAliases.${alias}.anchor 必须是「路径::特征串」形态,实得 ${spec.anchor}`)
      continue
    }
    const file = spec.anchor.slice(0, sep)
    const needle = spec.anchor.slice(sep + 2)
    const body = bodies.get(file)
    if (typeof body !== 'string') {
      errors.push(`dispatchAliases.${alias}.anchor 指向的 ${file} 在被审面读不到 —— 别名不得生效`)
      continue
    }
    if (!body.includes(needle)) {
      errors.push(
        `dispatchAliases.${alias}.anchor 特征串在 ${file} 里找不到(${JSON.stringify(needle)})—— 端内承载点已漂开,别名不得生效`,
      )
    }
  }
  return errors
}

/**
 * 命中集合(端 → 已接帧名)。**必须走代码面复核**,见 `filterHitsToCodeFace` 头注。
 *
 * 别名折算(2026-11-13):端内用自研命名承载同一帧语义时(如 miniapp-taro 的 `onChunk`
 * ≙ `onDelta`),把别名折回 `canonical` 再计入该端命中。只在 `eps` 点名过的端生效,
 * 且别名必须已通过 `validateAliases` 的形状判与 anchor 现读核对 —— 否则一个名字写错地方
 * 就能把"没实现"洗成"已实现"。
 */
export function collectHitMap(data, callbacks, basis = 'head', readBody = null) {
  const hit = {}
  for (const ep of Object.keys(data.endpoints ?? {})) hit[ep] = new Set()
  const aliases = resolveAliases(data)
  for (const { name, ep } of confirmedFrameHits(data, callbacks, basis, readBody)) {
    const spec = aliases.get(name)
    // 别名只在登记的端生效;未点名的端即使源码里出现该名字,也不折算(不蔓延)
    if (spec && spec.eps.has(ep)) hit[ep].add(spec.canonical)
    else if (!spec) hit[ep].add(name)
    // spec 存在但该端未点名:不计入任何帧 —— 保持"这条别名与本端无关"
  }
  return hit
}

/**
 * 合并档的父面缺帧集合:每一枚父提交各自从 `client.ts@rev` 取帧清单、各自 grep@rev 取命中,
 * 得到 `{ 端: 缺帧名[] }`。只有 >1 父(合并未收口)才由调用方传给纯判据;非合并不传。
 */
export function collectParentMissing(data, parents, root = ROOT) {
  const texts = readParentTexts({ root, rels: [API_CLIENT_PATH], parents })
  const out = []
  for (const p of parents) {
    const source = texts.get(p.label)?.get(API_CLIENT_PATH)
    if (typeof source !== 'string') {
      throw new Error(`读不到 ${p.label} 面 ${API_CLIENT_PATH} —— 合并父集的缺帧锚点取不到`)
    }
    const callbacks = resolveFrameCallbacks(source, data.toolCallbacks)
    const hit = collectHitMap(data, callbacks, p.rev)
    const miss = {}
    for (const ep of Object.keys(data.endpoints ?? {})) {
      miss[ep] = callbacks.filter((c) => !hit[ep].has(c))
    }
    out.push(miss)
  }
  return out
}

/**
 * 承接面归属:`--report` 用,把"某帧已覆盖"落到**具体文件**上。
 * 起因(本会话登记在 PROJECT_PLAN 的盲区):本门只按端聚合命中,所以 mobile-rn 的
 * `budget` 只在 RetiredWorkflow 助手屏注册过、主聊天屏仍一帧不接,矩阵上却与"全端已接"同形。
 * 判据不变(不计红),只把归因摊开给人看。
 */
export function collectSurfaceMap(data, callbacks, basis = 'head', readBody = null) {
  const surfaces = {}
  for (const ep of Object.keys(data.endpoints ?? {})) surfaces[ep] = new Map()
  for (const { file, name, ep } of confirmedFrameHits(data, callbacks, basis, readBody)) {
    if (!surfaces[ep].has(file)) surfaces[ep].set(file, new Set())
    surfaces[ep].get(file).add(name)
  }
  return surfaces
}

/**
 * 一次 grep + 一次批量读正文,两张图共用同一份复核结果 —— 分别复核会因读取时刻不同而分歧。
 * @param readBody 注入点(自检用):file → 正文。缺省时按 basis 从被审面批量读。
 */
function confirmedFrameHits(data, callbacks, basis, readBody = null) {
  const raw = [...grepFrameHits(data, callbacks, basis)]
  if (raw.length === 0) return raw
  return filterHitsToCodeFace(raw, readBody ?? buildBodyReader(raw, basis))
}

/**
 * 把 `git grep` 的候选枚举收成**代码面**命中。
 *
 * 立因(2026-09-27 实测,由主会话自己的一枚提交抓到):票⑳ 把 `onToolDelegate` /
 * `onToolApproval` 写进一段"为什么本端**不该**接"的注释里,本门于是把两个未接帧读成已接 ——
 * extension 命中从 18 跳到 20、台账里那两条 missing 被判"该删的删,登记项不得掩盖真相"。
 * 也就是**一段解释缺口的散文,把缺口本身洗成了通过**。这是本仓记过最多次的那一型
 * (守门 89/115/121/131/135 全部"注释里的提及不算装车"),差别在后果:那一侧是漏拦,这一侧是**造假绿**。
 * 判据只收窄一步:名字必须仍在剥掉注释与字符串的面上出现。文件读不到 ⇒ 保留该命中并如实计数,
 * 不静默丢弃(把"读不到"写成"没命中"等于用一次 IO 失败冒充结论)。
 *
 * @param hits  grepFrameHits 的产出({file,name,ep})
 * @param readBody file → 正文(string|null;null=读不到)
 * @returns 复核后的命中;`undetermined` 计数挂在返回数组的 .undetermined 上
 */
export function filterHitsToCodeFace(hits, readBody) {
  const masked = new Map()
  const undetermined = []
  const out = []
  for (const h of hits) {
    if (!masked.has(h.file)) {
      const body = readBody(h.file)
      if (typeof body !== 'string') {
        undetermined.push(h.file)
        masked.set(h.file, null)
      } else masked.set(h.file, maskCommentsAndStrings(body))
    }
    const face = masked.get(h.file)
    if (face === null) {
      out.push(h) // 读不到就维持 grep 的结论,但点名(见 .undetermined)
      continue
    }
    if (face.includes(h.name)) out.push(h)
  }
  out.undetermined = [...new Set(undetermined)]
  if (out.undetermined.length > 0) {
    // 如实报数:把"读不到"混进"没命中"等于用一次 IO 失败冒充结论(本仓最高频失效型的反向)
    console.error(
      `⚠️ 代码面复核有 ${out.undetermined.length} 个文件读不到正文,其 grep 命中按原样保留并点名:` +
        ` ${out.undetermined.slice(0, 6).join(', ')}${out.undetermined.length > 6 ? ' …' : ''}`,
    )
  }
  return out
}

/** 按被审面**一次性**批量读正文:候选清单由 grep 给出,禁止逐文件 spawn(守门 83 的耗时教训)。 */
function buildBodyReader(hits, basis) {
  const files = [...new Set(hits.map((h) => h.file))]
  const bodies = new Map()
  if (files.length === 0) return (file) => bodies.get(file) ?? null
  if (basis === 'worktree') {
    for (const f of files) {
      let text = null
      try {
        text = readWorktreeFile(ROOT, f)
      } catch {
        text = null
      }
      bodies.set(f, typeof text === 'string' ? text : null)
    }
    return (file) => bodies.get(file) ?? null
  }
  const rev = basis === 'index' ? '' : basis === 'worktree' || basis === 'head' ? 'HEAD' : basis
  const specs = files.map((f) => `${rev}:${f}`)
  let got
  try {
    got = catBatch(ROOT, specs, { maxBuffer: 1 << 30, timeout: 180000 })
  } catch {
    // 整批读失败 ⇒ 不猜:全部按"读不到"处理,由 filterHitsToCodeFace 点名 undetermined
    for (const f of files) bodies.set(f, null)
    return (file) => bodies.get(file) ?? null
  }
  files.forEach((f, i) => {
    const t = got.get(specs[i])
    bodies.set(f, typeof t === 'string' ? t : null)
  })
  return (file) => bodies.get(file) ?? null
}

/** 共享同一次 grep 与同一套失败口径 —— 两张图不允许各自跑一遍再出现分歧 */
function* grepFrameHits(data, callbacks, basis) {
  // 别名一并纳入 grep 模式:端内自研命名也要能被搜到(否则恒判未命中,见 resolveAliases 头注)。
  // 归集时由 collectHitMap 把别名折回 canonical —— 这里只负责"搜得到",不负责"算已接"。
  const aliases = [...resolveAliases(data).keys()]
  const alt = [...callbacks, ...aliases].join('|')
  const paths = Object.values(data.endpoints ?? {}).flat()
  // ⚠️ 修订位置不是可选风格:`git grep -o -E <pat> --cached` 会把 `--cached` 当**修订名**
  // 解析并 `unable to resolve revision` 退出,届时五端命中全为 0 —— 门会报一堆
  // "低于 baseline / 静默丢弃"的红,而真相是 grep 根本没跑。选项必须在模式串之前。
  const args =
    basis === 'index'
      ? ['grep', '--cached', '-o', '-E', alt, '--', ...paths]
      : basis === 'worktree'
        ? // 人工磁盘档:不带 --cached 也不带修订 = grep 工作树(仅 --worktree 可达,提交链永走此档即面纪律失守)
          ['grep', '-o', '-E', alt, '--', ...paths]
        : ['grep', '-o', '-E', alt, basis === 'head' ? 'HEAD' : basis, '--', ...paths]
  let raw = ''
  try {
    raw = gitRaw(args, ROOT, { timeout: 120_000 })
  } catch (e) {
    // git grep:0=有匹配 / 1=无匹配 / ≥128=自身失败(fatal)。
    // rc=1 ⇒ stdout 恒空(无匹配即无输出行),折 '' 与旧 e.stdout 等值。
    if (e?.status === 1) raw = ''
    else {
      throw new Error(
        `git grep 未能真正运行(exit ${e?.status}):${String(e?.stderr ?? e?.message ?? e).split('\n')[0]}` +
          ' —— 判据失效按失败处理,不许把"没跑成"当成"没命中"',
      )
    }
  }
  const dirsByEp = Object.entries(data.endpoints ?? {})
  for (const line of raw.split('\n')) {
    if (!line) continue
    const idx = line.lastIndexOf(':')
    if (idx === -1) continue
    // 合并父面的 basis 是父提交 sha(非 head/index/worktree),前缀要按同一个修订名剥。
    const revPrefix = basis === 'index' || basis === 'worktree' ? null : `${basis === 'head' ? 'HEAD' : basis}:`
    const file =
      revPrefix && line.startsWith(revPrefix)
        ? line.slice(revPrefix.length, idx)
        : line.slice(0, idx).replace(/^HEAD:/u, '')
    const name = line.slice(idx + 1)
    for (const [ep, dirs] of dirsByEp) {
      if (dirs.some((d) => file.startsWith(`${d}/`))) {
        yield { file, name, ep }
        break
      }
    }
  }
}

/**
 * 帧清单的取材源:**提交面**(不是工作树磁盘),除非显式走 `--worktree` 人工档。
 * basis='head' → HEAD blob;basis='index' → 索引 blob(暂存区);basis='worktree' → 磁盘逃生舱。
 * 经 `scripts/lib/face-reader.mjs` 的 `catBatch` 取正文(2026-09-26 迁,原先是自己派生 `git show`)。
 * 返回 { source, error } —— error 非空即判据失效,调用方必须 exit 2 而非回退另一个面。
 *
 * @param batch 注入点:自检用它**构造**「同一条路径在索引面与 HEAD 面内容不同」的现场,
 *   不真改仓库、不依赖并发会话此刻往索引里放了什么。
 */
export function readFrameSource(basis = 'head', batch = null) {
  if (basis === 'worktree') {
    try {
      const text = readWorktreeFile(ROOT, API_CLIENT_PATH)
      if (typeof text !== 'string')
        return {
          source: '',
          error: describeUnreadable('worktree', '磁盘上没有此文件 / 含 NUL 非文本'),
        }
      return { source: text, error: null }
    } catch (e) {
      return {
        source: '',
        error: describeUnreadable('worktree', String(e?.message ?? e).split('\n')[0]),
      }
    }
  }
  const spec = `${basis === 'index' ? '' : 'HEAD'}:${API_CLIENT_PATH}`
  let got
  try {
    // 显式调用层的读取入口 `catBatch(...)` —— 把它写成默认参数值**不算**调用
    // (守门 118 的判据是"真用了层的读取入口取过内容",半接线正是它这一档要抓的形态)。
    got = batch
      ? batch(ROOT, [spec], { maxBuffer: 1 << 29, timeout: 120000 })
      : catBatch(ROOT, [spec], { maxBuffer: 1 << 29, timeout: 120000 })
  } catch (e) {
    const reason = String(e?.stderr ?? e?.message ?? e).split('\n')[0]
    return { source: '', error: describeUnreadable(basis, reason) }
  }
  const text = got.get(spec)
  if (typeof text !== 'string')
    return {
      source: '',
      error: describeUnreadable(basis, '该面没有此对象(missing / unmerged / 非 blob)'),
    }
  return { source: text, error: null }
}

function describeUnreadable(basis, reason) {
  const label = basis === 'index' ? '暂存区' : basis === 'worktree' ? '工作树' : 'HEAD'
  return (
    `读不到 ${label} 版 ${API_CLIENT_PATH}(${reason})。` +
    `磁盘侧${existsSync(API_CLIENT_FILE) ? '存在该文件' : '也不存在该文件'}` +
    ` —— 不回退另一个面取帧清单(把"没判"写成"判过了"是守门 94 同型;非 --worktree 档绝不读磁盘)`
  )
}

/**
 * 台账的取材源:**与帧清单同一个修订**(head = HEAD blob,index = 索引 blob)。
 *
 * 为什么必须同面:本门原有的两处判据各自取面 —— 命中侧与帧清单走 git 修订,台账走磁盘。
 * 于是并发会话对 `scripts/data/sse-dispatch-coverage.json` 的**未暂存**改动会直接改写在飞
 * 提交的结论:别人把某帧从 missing 里删掉(尚未提交),我的提交就被判成"登记项掩盖真相";
 * 反过来别人误删的一行也能替我把一条真敞目洗成"已登记"。守门 93 R6 把这条写成过判据
 * ("登记表与用量必须同面 —— 表读磁盘 + 用量读 HEAD 会在并行会话刚补行的瞬间产出假红/假绿"),
 * 本门此前只在头注里**否认**存在这一型,而 readData() 一直是裸 readFileSync。
 *
 * 取不到(该面没有此对象 / JSON 解析失败)⇒ error 非空,调用方必须 exit 2,
 * **绝不回退磁盘** —— 那等于把"没判"写成"判过了"(守门 94 同型)。
 *
 * @param basis 'head' | 'index'
 * @param batch 注入点:自检用它构造"同一路径两面不同"的现场,不真改仓库
 */
export function readLedger(basis = 'head', batch = null) {
  const label = basis === 'index' ? '暂存区' : basis === 'worktree' ? '工作树' : 'HEAD'
  if (basis === 'worktree') {
    try {
      const text = readWorktreeFile(ROOT, DATA_PATH)
      if (typeof text !== 'string')
        return {
          data: null,
          error: `读不到 ${label} 版台账 ${DATA_PATH}(磁盘上没有此文件 / 含 NUL 非文本)—— 不回退提交面`,
        }
      try {
        return { data: JSON.parse(text), error: null }
      } catch (e) {
        return { data: null, error: `${label} 版台账 ${DATA_PATH} 不是合法 JSON:${e.message}` }
      }
    } catch (e) {
      return {
        data: null,
        error: `读不到 ${label} 版台账 ${DATA_PATH}:${String(e?.message ?? e).split('\n')[0]}`,
      }
    }
  }
  // 冒号必须在两种面都保留(索引规格是 `:path`,不是 `path`)—— 写成
  // `${basis === 'index' ? '' : 'HEAD:'}${DATA_PATH}` 会让 index 面变成一个裸路径,
  // `cat-file --batch` 把它当对象名解析而回 missing,于是暂存区永远"读不到"。
  // 这个坑是本枚改动自己踩出来的,由上面第 3 条自检(index 面必须读到 onIndexOnly)钉住。
  const spec = `${basis === 'index' ? '' : 'HEAD'}:${DATA_PATH}`
  let got
  try {
    got = batch
      ? batch(ROOT, [spec], { maxBuffer: 1 << 29, timeout: 120000 })
      : catBatch(ROOT, [spec], { maxBuffer: 1 << 29, timeout: 120000 })
  } catch (e) {
    const reason = String(e?.stderr ?? e?.message ?? e).split('\n')[0]
    return { data: null, error: `读不到 ${label} 版台账 ${DATA_PATH}(${reason})` }
  }
  const text = got.get(spec)
  if (typeof text !== 'string') {
    return {
      data: null,
      error:
        `读不到 ${label} 版台账 ${DATA_PATH}(该面没有此对象 —— missing / unmerged / 非 blob)。` +
        `工作树侧${existsSync(DATA_FILE) ? '存在该文件' : '也不存在该文件'} —— 不回退磁盘`,
    }
  }
  try {
    return { data: JSON.parse(text), error: null }
  } catch (e) {
    return { data: null, error: `${basis} 版台账 ${DATA_PATH} 不是合法 JSON:${e.message}` }
  }
}

/**
 * 纯四态取材面选择(判据的**入口**,不是调用方各写一遍的 if):
 * 默认 head;`--staged` → index;`--worktree` → worktree;两面旗同给 → 判死,不猜哪一面。
 * 由 face-reader 的 selectFace 兜语义,这里只做 index 命名映射(与 readLedger/readFrameSource 同词)。
 */
export function pickBasis(argv) {
  const picked = selectFace({
    staged: argv.includes('--staged'),
    worktree: argv.includes('--worktree'),
    def: 'head',
  })
  if (picked.error) return { basis: null, error: picked.error }
  return { basis: picked.face === 'staged' ? 'index' : picked.face, error: null }
}

const BASIS_LABEL = {
  head: 'HEAD blob(git grep HEAD + git cat-file HEAD:<path>)',
  index: '索引 blob(暂存区,git grep --cached + :<path>)',
  worktree: '工作树(磁盘,--worktree 人工逃生舱)',
}

function selfTest() {
  const callbacks = ['onAlpha', 'onBeta', 'onGamma']
  const data = {
    toolCallbacks: ['onAbort'],
    endpoints: { web: ['apps/web/src'], cli: ['apps/cli'] },
    groups: { 'no-ui': '该端无对应 UI。' },
    missing: { web: { onGamma: 'no-ui' }, cli: { onBeta: 'no-ui', onGamma: 'no-ui' } },
  }
  const known = new Set([...callbacks, 'onAbort'])
  const baseHit = { web: new Set(['onAlpha', 'onBeta']), cli: new Set(['onAlpha']) }
  const run = (over) =>
    evaluateDispatchParity({ hit: over.hit ?? baseHit, callbacks, known, data: over.data ?? data })
  const cases = []

  cases.push(['正例:登记与实测一致必须放行', run({}).ok === true])

  cases.push([
    '反演:某端命中数与派生基线不自洽必须判红',
    run({ hit: { web: new Set(['onAlpha']), cli: new Set(['onAlpha']) } }).ok === false,
  ])

  const undeclared = run({
    data: { ...data, missing: { web: {}, cli: { onGamma: 'no-ui' } } },
  })
  cases.push([
    '反演:实测未命中却未登记(静默丢弃)必须判红',
    undeclared.ok === false && undeclared.errors.some((e) => e.includes('静默丢弃')),
  ])

  const stale = run({
    data: {
      ...data,
      missing: { web: {}, cli: { onBeta: 'no-ui', onGamma: 'no-ui' } },
    },
    hit: { web: new Set(['onAlpha', 'onBeta']), cli: new Set(['onAlpha', 'onBeta']) },
  })
  cases.push([
    '反演:登记了其实已注册的帧必须判红',
    stale.ok === false && stale.errors.some((e) => e.includes('其实已注册')),
  ])

  const emptyReason = run({ data: { ...data, missing: { web: { onGamma: '' }, cli: {} } } })
  cases.push(['反演:空理由必须判红', emptyReason.ok === false])

  const manualBaseline = run({ data: { ...data, baseline: { web: 2 } } })
  cases.push([
    '反演:台账手填 baseline 必须判红(基线只能由帧集合 - missing 条数现算)',
    manualBaseline.ok === false &&
      manualBaseline.errors.some((e) => e.includes('手填 baseline')),
  ])

  /**
   * BUG-0022 改前必红样本:onOpenAiContent / onOpenAiToolCall 是 client.ts 从
   * content/toolCalls 派生出来的投影,不是协议帧。旧台账把它们留在 toolCallbacks 里,
   * 于是被当成"五端都没接"的帧,5 个端各报一条"静默丢弃"。
   * 修后把二者登记进 toolCallbacks,帧集合只剩 onRealFrame,五端全绿。
   */
  const fiveEndpoints = {
    web: ['apps/web/src'],
    extension: ['apps/extension'],
    'miniapp-taro': ['apps/miniapp-taro/src'],
    'mobile-rn': ['apps/mobile-rn'],
    cli: ['apps/cli'],
  }
  const derivedCallbacks = ['onOpenAiContent', 'onOpenAiToolCall']
  const realFrame = 'onRealFrame'
  const hitFive = Object.fromEntries(
    Object.keys(fiveEndpoints).map((ep) => [ep, new Set([realFrame])]),
  )
  const oldBugData = {
    toolCallbacks: ['onAbort'],
    endpoints: fiveEndpoints,
    groups: {},
    missing: Object.fromEntries(Object.keys(fiveEndpoints).map((ep) => [ep, {}])),
  }
  const oldBug = evaluateDispatchParity({
    hit: hitFive,
    callbacks: [realFrame, ...derivedCallbacks],
    known: new Set([realFrame, ...derivedCallbacks, 'onAbort']),
    data: oldBugData,
  })
  cases.push([
    'BUG-0022 改前必红:派生回调被误当帧时 5 端各报静默丢弃',
    oldBug.errors.filter((e) => e.includes('静默丢弃')).length === 5 &&
      oldBug.errors.some((e) => e.includes('onOpenAiContent')),
  ])
  const fixedBugData = { ...oldBugData, toolCallbacks: ['onAbort', ...derivedCallbacks] }
  const fixedBug = evaluateDispatchParity({
    hit: hitFive,
    callbacks: [realFrame],
    known: new Set([realFrame, ...derivedCallbacks, 'onAbort']),
    data: fixedBugData,
  })
  cases.push([
    'BUG-0022 修后转绿:派生回调登记为非帧后 5 端全绿',
    fixedBug.ok === true && fixedBug.errors.length === 0,
  ])

  const noCallbacks = evaluateDispatchParity({ hit: baseHit, callbacks: [], known, data })
  cases.push(['反演:抽不到帧清单必须判红(判据失效不得当全绿)', noCallbacks.ok === false])

  const unknownTool = run({ data: { ...data, toolCallbacks: ['onGhost'] } })
  cases.push(['反演:toolCallbacks 里有 client.ts 不存在的名字必须判红', unknownTool.ok === false])

  /**
   * 取材面迁移的两条构造面证明(2026-09-26)+ 一条"取不到即判据失效"。
   * 注入假 batch 而不是跑真仓:索引/HEAD 此刻由并发会话决定,拿它当夹具就是一台时红时绿的尺子;
   * 而"同一批路径两面内容不同"是唯一能区分两面的情形 —— 若 readFrameSource 忽略 basis,
   * 下面前两条必有一条翻红,所以它们不是恒真式。
   */
  // 一把**校验规格形态**的假 batch,而不是"按前缀二选一"的宽松夹具。
  // 真 `cat-file --batch` 对裸路径(没有 `<rev>:` 前缀)是按对象名解析并回 missing 的;
  // 若夹具写成 `s.startsWith('HEAD:') ? A : B`,那么"索引面把冒号丢了"这种错法会被
  // 静默归到 B 臂 ⇒ 两条认面用例双双通过,判据没有牙。
  // 实测:本枚改动的第一版正是丢了那个冒号,而旧夹具一路报绿,只有真跑 --staged 才炸出来。
  const makeSpecCheckingBatch = (headValue, indexValue) => (root, specs) =>
    new Map(
      specs.map((s) => {
        if (s.startsWith('HEAD:')) return [s, headValue]
        if (s.startsWith(':')) return [s, indexValue]
        // 既不是 `HEAD:<path>` 也不是 `:<path>` —— git 读不到,层也不许"顺手当索引面"
        return [s, null]
      }),
    )

  const fakeBatch = makeSpecCheckingBatch('HEAD-SIDE-SOURCE', 'INDEX-SIDE-SOURCE')
  cases.push([
    '正例:--staged(index 面)必须跟**索引 blob** 走(规格是 `:path`,冒号不可缺)',
    readFrameSource('index', fakeBatch).source === 'INDEX-SIDE-SOURCE',
  ])
  cases.push([
    '反演(同输入不同面):head 面必须取 **HEAD blob**,与上一条给出不同结论 ⇒ 判据认面',
    readFrameSource('head', fakeBatch).source === 'HEAD-SIDE-SOURCE',
  ])
  // 直接把生产代码**发出的规格**钉成字面量。
  // 实测:本枚改动第一版就是发了裸路径(少一个冒号),而"只看结论"的用例一律察觉不到 ——
  // 少冒号 ⇒ git 回 missing ⇒ 门在暂存区永远"读不到",而任何断言 error/结果的用例在
  // 夹具宽松时都照旧绿。规格形状只能按字面量锁。
  const frameSpecs = []
  readFrameSource('index', (root, specs) => {
    specs.forEach((s) => frameSpecs.push(s))
    return new Map(specs.map((s) => [s, 'S']))
  })
  readFrameSource('head', (root, specs) => {
    specs.forEach((s) => frameSpecs.push(s))
    return new Map(specs.map((s) => [s, 'S']))
  })
  cases.push([
    '装车:帧清单两面发出的规格必须逐字是 `:path` 与 `HEAD:path`(冒号在两边都不得缺)',
    frameSpecs[0] === `:${API_CLIENT_PATH}` && frameSpecs[1] === `HEAD:${API_CLIENT_PATH}`,
  ])
  cases.push([
    '反演:该面取不到正文 ⇒ error 非空(exit 2),绝不静默回退工作树',
    readFrameSource('head', () => new Map()).error !== null,
  ])

  /**
   * 台账同面取材的三条(2026-09-26)。此前 readData() 走磁盘,所以并发会话不必碰任何
   * 被审代码就能改写在飞提交的结论 —— 而本门口头一直声称没有这一型。
   * 夹具用**构造面**(假 batch 两面给不同 JSON),不依赖索引此刻被谁放过什么。
   */
  const ledgerBatch = makeSpecCheckingBatch(
    JSON.stringify({ toolCallbacks: ['onAbort'], baseline: { web: 1 } }),
    JSON.stringify({ toolCallbacks: ['onIndexOnly'], baseline: { web: 2 } }),
  )
  cases.push([
    '正例:台账 index 面必须跟索引 blob(规格是 `:path`,冒号不可缺)',
    readLedger('index', ledgerBatch).data?.toolCallbacks?.[0] === 'onIndexOnly',
  ])
  cases.push([
    '反演(同输入不同面):台账 head 面必须取 HEAD blob,与上一条给出不同结论 ⇒ 判据认面',
    readLedger('head', ledgerBatch).data?.toolCallbacks?.[0] === 'onAbort' &&
      readLedger('head', ledgerBatch).data?.baseline?.web === 1,
  ])
  const ledgerSpecs = []
  readLedger('index', (root, specs) => {
    specs.forEach((s) => ledgerSpecs.push(s))
    return new Map(specs.map((s) => [s, '{}']))
  })
  readLedger('head', (root, specs) => {
    specs.forEach((s) => ledgerSpecs.push(s))
    return new Map(specs.map((s) => [s, '{}']))
  })
  cases.push([
    '正例:台账实际发出的规格逐字为 `:path` 与 `HEAD:path`(这条就是那个冒号的看守)',
    ledgerSpecs.length === 2 &&
      ledgerSpecs[0] === `:${DATA_PATH}` &&
      ledgerSpecs[1] === `HEAD:${DATA_PATH}`,
  ])
  cases.push([
    '反演:台账该面取不到 ⇒ error 非空且 data 为 null,绝不回退磁盘凑一份',
    readLedger('head', () => new Map()).error !== null &&
      readLedger('head', () => new Map()).data === null,
  ])
  cases.push([
    '反演:该面台账不是合法 JSON ⇒ error 非空(把"读到一半坏了"报成无法判定,不是"台账为空")',
    readLedger('head', () => new Map([[`HEAD:${DATA_PATH}`, '{ not json ']])).error !== null,
  ])

  /** 面选择四态(纯函数,构造 argv 证明;两面旗同给必须判死而非"顺手挑一个")。 */
  cases.push([
    '正例:pickBasis 默认 head;--staged→index;--worktree→worktree',
    pickBasis([]).basis === 'head' &&
      pickBasis(['--staged']).basis === 'index' &&
      pickBasis(['--json', '--worktree']).basis === 'worktree',
  ])
  cases.push([
    '反演:pickBasis 两面旗同给 ⇒ basis 为 null 且带原因(不许选出一个面)',
    pickBasis(['--staged', '--worktree']).basis === null &&
      typeof pickBasis(['--staged', '--worktree']).error === 'string',
  ])
  cases.push([
    '装车:worktree 档必须真换面 —— 走磁盘 readWorktreeFile 且**绝不派生 git batch**(用一枚会抛的 batch 证明不经它)',
    (() => {
      const r = readFrameSource('worktree', () => {
        throw new Error('worktree 档竟派生了 batch')
      })
      return r.error === null && typeof r.source === 'string' && r.source.length > 0
    })(),
  ])

  /** 代码面复核(2026-09-27 立):注释里的帧名不得被读成"该端已接"。 */
  const cfHits = [
    { file: 'a.ts', name: 'onToolDelegate', ep: 'web' },
    { file: 'b.ts', name: 'onToolDelta', ep: 'web' },
    { file: 'c.ts', name: 'onBudget', ep: 'cli' },
  ]
  const cfBodies = {
    // 只在注释里提过一次 ⇒ 必须被剔掉(票⑳ 的真实现场:解释缺口的散文把缺口洗成通过)
    'a.ts': '// 本端不接 onToolDelegate,理由是委托面缺失\nexport const x = 1\n',
    // 真注册点 ⇒ 必须保留
    'b.ts': 'export const opts = { onToolDelta: (e) => store.push(e) }\n',
    // 字符串字面量里出现 ⇒ 同样不算装车
    'c.ts': 'console.log("onBudget 还没接")\n',
  }
  cases.push([
    '正例:代码面复核保留真注册、剔掉纯注释提及与字符串提及(三条各归位)',
    (() => {
      const kept = filterHitsToCodeFace(cfHits, (f) => cfBodies[f])
      return (
        kept.length === 1 && kept[0].name === 'onToolDelta' && (kept.undetermined?.length ?? 0) === 0
      )
    })(),
  ])
  cases.push([
    '反例(有牙):把注释那条改成真代码 ⇒ 该条必须回到命中里(证明剔除不是因为判据失明)',
    (() => {
      const fixed = { ...cfBodies, 'a.ts': 'const h = { onToolDelegate: noop }\n' }
      const kept = filterHitsToCodeFace(cfHits, (f) => fixed[f])
      return kept.length === 2 && kept.some((h) => h.name === 'onToolDelegate')
    })(),
  ])
  cases.push([
    '读不到正文 ⇒ 维持 grep 原结论并点名 undetermined,绝不静默当"没命中"',
    (() => {
      const kept = filterHitsToCodeFace(cfHits, () => null)
      return kept.length === cfHits.length && kept.undetermined.length === 3
    })(),
  ])
  // S10/S11:清单侧与命中侧必须同形(都看代码面)。立因是本仓实测的"凭空帧":client.ts 的
  // 注释里写着 `…与 onToolDelta/onInjection 同口径`,而真成员叫 onInjectionApplied ⇒ 未遮罩的
  // 清单侧把这条散文当成一帧需求,五个端各判红一次(那一帧结构上不可能被注册,因为它不存在)。
  cases.push([
    'S10 清单侧必须遮注释与字符串:只在注释里出现的 onZzz 不得进权威帧清单(真仓那条评论的形态)',
    (() => {
      const src =
        '// …与 onToolDelta/onZzzPhantom 同口径\n' +
        'const c = "别把 onStrPhantom 写进字符串"\n' +
        'export type H = { onRealFrame: (x: unknown) => void }\n'
      const names = [...extractCallbackNames(src)].sort().join(',')
      return names === 'onRealFrame'
    })(),
  ])
  cases.push([
    'S11 反向锁(有牙):同一名字写成真代码 ⇒ 必须回到清单里(证明 S10 不是判据失明)',
    (() => {
      const src = 'const h = { onZzzPhantom: noop }\nexport type H = { onRealFrame: f }\n'
      const names = [...extractCallbackNames(src)].sort().join(',')
      return names === 'onRealFrame,onZzzPhantom'
    })(),
  ])

  /**
   * 别名折算(2026-11-13 立)。锁四件事,每件都是"别名不得变成骗绿通道"的必要条件:
   *   ① eps 点名的端折算成 canonical;② eps 未点名的端不折算(不蔓延);
   *   ③ 形状判咬住缺 why/anchor/eps 与假 canonical;④ anchor 读不到 ⇒ 别名不得生效。
   */
  const aliasData = {
    toolCallbacks: ['onAbort'],
    endpoints: { alpha: ['a'], beta: ['b'] },
    groups: {},
    missing: { alpha: {}, beta: {} },
    dispatchAliases: {
      onAlias: {
        canonical: 'onRealFrame',
        eps: ['alpha'],
        why: '夹具:端内自命名承载同一帧',
        anchor: 'a/x.ts::onAlias',
      },
    },
  }
  const aliasBodies = { 'a/x.ts': 'export const o = { onAlias: (d) => push(d) }\n' }
  const aliasHit = collectHitMapFromFixture(aliasData, ['onRealFrame'], aliasBodies)
  cases.push([
    '别名①:eps 点名的端把自研命名折算成 canonical(alpha 计到 onRealFrame)',
    aliasHit.alpha.has('onRealFrame') === true,
  ])
  cases.push([
    '别名②:eps 未点名的端不得折算(beta 不因出现该名字而多出命中)',
    aliasHit.beta.has('onRealFrame') === false && aliasHit.beta.size === 0,
  ])
  cases.push([
    '别名③:缺 why/anchor/eps 或 canonical 非真帧名 ⇒ 形状判必咬(至少 4 条)',
    validateAliases(
      { dispatchAliases: { onX: { canonical: 'onNotAFrame', eps: [], why: '', anchor: '' } } },
      ['onRealFrame'],
    ).length >= 4,
  ])
  cases.push([
    '别名④:anchor 指向的文件读不到 ⇒ 别名不得生效(不许静默放过)',
    verifyAliasAnchorsWithFixture(aliasData, {}).length === 1,
  ])
  cases.push([
    '别名⑤:anchor 特征串不在正文里 ⇒ 别名不得生效(承载点漂开即失效)',
    verifyAliasAnchorsWithFixture(aliasData, { 'a/x.ts': 'export const o = {}\n' }).length === 1,
  ])
  cases.push([
    '别名⑥ 装车反证:真仓 HEAD 面登记的每条别名 anchor 必须真找得到',
    (() => {
      const { data: realData } = readLedger('head')
      if (!realData) return true // 取不到台账时不在自检里冒充判过
      if (Object.keys(realData.dispatchAliases ?? {}).length === 0) return true
      return verifyAliasAnchors(realData, 'head').length === 0
    })(),
  ])

  let failed = 0
  for (const [name, pass] of cases) {
    console.log(`${pass ? '✅' : '❌'} ${name}`)
    if (!pass) failed += 1
  }
  console.log(`\n[self-test] ${cases.length - failed}/${cases.length} 通过`)
  return failed === 0
}

function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) {
    process.exit(selfTest() ? 0 : 1)
  }
  if (process.env[SKIP_ENV] === '1') {
    console.log(`[check-sse-dispatch-parity] ${SKIP_ENV}=1 已跳过`)
    process.exit(0)
  }
  // pre-commit(runner 下发 --staged)判暂存区,手动 / CI 判 HEAD —— 台账与代码同票时
  // 只看 HEAD 会把自己的正常推进判成"baseline 倒退",门就成了拦进步的那道,只能靠 --no-verify。
  // --worktree 是显式人工档(2026-09-26 补):此前它会被**静默忽略**而落进 head 面 ——
  // "未知开关不判死也不改面"与"面旗被接受"是两回事,静默吞旗正是守门 118 要点名的形态。
  const { basis, error: basisError } = pickBasis(argv)
  if (basisError) {
    console.log(`❌ ${basisError}(两个判定面互斥,取哪一面都会让另一面成为假绿)`)
    process.exit(2)
  }
  // 台账与帧清单**同面同轮**取(见 readLedger 的理由):两个面各取一份就是一把自洽却错位的尺子。
  const { data, error: ledgerError } = readLedger(basis)
  if (ledgerError) {
    console.log(`❌ ${ledgerError}`)
    process.exit(2)
  }
  const { source, error: sourceError } = readFrameSource(basis)
  if (sourceError) {
    console.log(`❌ ${sourceError}`)
    process.exit(2)
  }
  const known = extractCallbackNames(source)
  const callbacks = resolveFrameCallbacks(source, data.toolCallbacks)
  // 别名登记的形状判(why/anchor/eps/canonical 齐备)。形状不过 ⇒ 判据失效,不猜。
  const aliasShapeErrors = validateAliases(data, callbacks)
  if (aliasShapeErrors.length > 0) {
    console.log('❌ 回调别名登记不合法:')
    for (const e of aliasShapeErrors) console.log(`   · ${e}`)
    process.exit(1)
  }
  // anchor 现读核对:豁免必须"验过才免"(§0.7)。锚点不在被审面里 ⇒ 该别名不得生效。
  const aliasAnchorErrors = verifyAliasAnchors(data, basis)
  if (aliasAnchorErrors.length > 0) {
    console.log('❌ 回调别名的 anchor 核对不过(别名不得生效):')
    for (const e of aliasAnchorErrors) console.log(`   · ${e}`)
    process.exit(1)
  }
  let hit
  try {
    hit = collectHitMap(data, callbacks, basis)
  } catch (e) {
    console.log(`❌ ${e?.message ?? e}`)
    process.exit(2)
  }
  // 合并未收口时,`measuredMissing` 里由上游带进来的既有缺帧不该记本次新增:父集 = HEAD ∪ MERGE_HEAD。
  let parentMissing = null
  try {
    const delta = deltaParents({
      root: ROOT,
      face: basis === 'index' ? 'staged' : basis === 'worktree' ? 'worktree' : 'head',
    })
    if (delta.applicable && delta.merge) parentMissing = collectParentMissing(data, delta.parents)
  } catch (e) {
    console.log(`❌ 合并父集锚点取不到,按无法判定退出(exit 2):${e?.message ?? e}`)
    process.exit(2)
  }
  const result = evaluateDispatchParity({ hit, callbacks, known, data, parentMissing })

  if (argv.includes('--report')) {
    console.log(`=== 端内 dispatch 覆盖矩阵(帧 ${callbacks.length} 个)===`)
    for (const ep of Object.keys(data.endpoints ?? {})) {
      const hits = hit[ep] ?? new Set()
      const miss = callbacks.filter((c) => !hits.has(c))
      console.log(
        `${ep.padEnd(14)} ${hits.size}/${callbacks.length}  缺: ${miss.join(', ') || '-'}`,
      )
    }
    // 承接面归因:矩阵按端聚合,"该端已覆盖某帧"看不出**是哪块界面**接的 —— 主聊天屏一帧不接
    // 也能靠某个次级屏把端凑成已覆盖。这里把每个端"哪个文件接了哪些帧"摊开(不计红,仅供核工单)。
    let surfaces
    try {
      surfaces = collectSurfaceMap(data, callbacks, basis)
    } catch (e) {
      console.log(`⚠️  承接面归因未能取得:${e?.message ?? e}(矩阵结论不受影响,该项不判红)`)
      surfaces = null
    }
    if (surfaces) {
      console.log(
        '\n=== 帧名出现位置归因(mention 级:该文件文本里出现过这些帧回调名。' +
          '**不校验是否真挂进 dispatch**,故"面数"含类型/透传文件 —— 只用来定位"某帧全仓只有一处在接",不计红)===',
      )
      for (const [ep, files] of Object.entries(surfaces)) {
        const rows = [...files.entries()].sort((a, b) => b[1].size - a[1].size)
        console.log(`\n${ep}:命中文件 ${rows.length} 个`)
        const solo = new Set()
        for (const cb of callbacks) {
          const n = rows.filter(([, s]) => s.has(cb)).length
          if (n === 1) solo.add(cb)
        }
        for (const [file, set] of rows.slice(0, 6)) {
          const only = [...set].filter((c) => solo.has(c))
          console.log(
            `  ${String(set.size).padStart(2)} 帧  ${file}${only.length ? `  ◇仅此面: ${only.join(', ')}` : ''}`,
          )
        }
        if (rows.length > 6) console.log(`  …另 ${rows.length - 6} 个面未列`)
      }
    }
    console.log('')
  }

  if (argv.includes('--json')) {
    console.log(
      JSON.stringify(
        {
          basis,
          basisLabel: BASIS_LABEL[basis],
          result,
          callbacks,
          hit: Object.fromEntries(Object.entries(hit).map(([k, v]) => [k, [...v]])),
        },
        null,
        2,
      ),
    )
    process.exit(result.ok ? 0 : 1)
  }

  for (const w of result.warnings) console.log(`⚠️  ${w}`)
  for (const e of result.errors) console.log(`❌ ${e}`)
  console.log(
    result.ok
      ? `✅ SSE 端内 dispatch 覆盖守门通过(${Object.keys(data.endpoints ?? {}).length} 端,帧 ${callbacks.length} 个)`
      : `🚫 SSE 端内 dispatch 覆盖守门失败:${result.errors.length} 项`,
  )
  console.log(`判定面:${BASIS_LABEL[basis]}`)
  process.exit(result.ok ? 0 : 1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
