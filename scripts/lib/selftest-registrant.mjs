// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 自检用例登记的**唯一共用出口**。
 *
 * 为什么要有这一格(G-1038420 第一阶段的根因,不是"把潜伏清零"):
 *   本仓 200+ 道守门各带 `--self-test`,而"登记一条用例"这件事**每道门各抄一份**。
 *   抄得最多的那一族恰好是坏的那一族(不求值的 `{name, ok}` 裸存 vs 会求值的 `{name, fn}`),
 *   于是"潜伏洞"不是 41 个独立缺陷,而是**一个结构问题的 41 个投影**。
 *   守门 156 已把出路写死:修复出口 = 改登记侧求值(体内调用该形参,或 thunk 族),
 *   **不是**把用例改成布尔去过门。本模块就是那条"改登记侧"的标准答案。
 *
 * 为什么是 thunk 族(`{name, fn}` + 消费循环 `c.fn()`)而不是 `cond === true`:
 *   `cond === true` 那一档要求调用方**先算好**再传,所以它"传函数必翻红"—— 安全但死板,
 *   而且 `scripts/tests/plan-collide-renumber.test.mjs` 已用 `assert.match(src, /cond === true/)`
 *   把那一格逐字钉死在 `plan-collide-renumber-selftest.mjs` 上,改它必红。
 *   thunk 族允许用例随手写 `() => 断言`(这才是人写断言的天然形态),把求值点**收进出口**,
 *   消费循环成为全文唯一的求值位置 —— 登记侧再也不可能"忘了调用"。
 *
 * 自诊断字段 `got` 的由来(照抄 `plan-collide-renumber-selftest.mjs` 那套,一字不改):
 *   `got: 'function(从未求值)'` 是"断言从未被判过"的那一支体温计。
 *   在 thunk 族里它换了触发点但没换含义 —— 消费点拿到手的**仍然是个函数**,
 *   就说明这条用例返回的不是一个结论而是又一个待执行的 thunk,断言依然没跑过。
 *
 * ⚠️ 本文件住在 `scripts/lib/**`,而守门 156 的射程是仓库根一级 `scripts/*.mjs`
 *   (`check-selftest-registrant-evaluates.mjs` 的 `SCOPE_RE`),**出口本身不在它自己的面上**。
 *   这是对的:判据的"宿主内自造登记器"判据(R-EXIST)要的正是"出口之外的每处自造都被点名",
 *   出口自己被自己的门扫到只会在文件里读出自己的函数名、制造无意义的自咬。
 *   出口的合规性由**消费方**的判据证明(样板门 `check-baseline-freshness.mjs` 的实测读数)。
 *
 * 用法(两种登记形态都收,登记侧判据一律是"求值后的结论"而非布尔字面量):
 *   const { t, report } = makeRegistrar()
 *   t('①落后 1 枚 ⇒ exit 1', () => B(1).code === 1)   // thunk:登记的是待判的断言
 *   t('②清单为空 ⇒ 0', list.length === 0)              // 值:即算即得的结论
 *   t('③报出实得面', v.state === 'drift', JSON.stringify(v.drift)) // 第三参=失败时的诊断,可省
 *   const r = report()            // { pass, fail, cases:[{name, pass, got}] }
 *   return r.fail ? 1 : 0
 *
 * 判据三态(任一为假/取不到 ⇒ self-test 真失败,绝不记绿):
 *   真判据:结论 === true ⇒ pass。
 *   假判据:结论 === false ⇒ fail 并记 got(打印出来就是"这条为什么红")。
 *   取不到:用例没给结论(undefined)/ 返回的仍是函数(又一个待执行 thunk)/ 抛错
 *          ⇒ 一律 fail,got 如实记 `undefined` / 'function(从未求值)' / `抛错:…`
 *          —— "取不到"归失败不归通过,这是本出口不成为反假绿帮凶的最后一道锁。
 *
 * 求值时机的坑(消费方必须知道):thunk 形态**只存,不求值** —— 求值点在 `report()` 的
 * 消费循环里。所以 `report()` 必须在它依赖的夹具还在世时调用。先 `cleanup()` 再 `report()`
 * 拿到的是空目录上的读数,而账面记的是绿。
 */

/** 消费点拿到手的东西仍然是个函数 ⇒ 断言从未被判过(沿用既有自诊断字面量)。 */
import { appendFileSync } from 'node:fs'

const NEVER_EVALUATED = 'function(从未求值)'

/**
 * 造一个用例登记器。
 * @returns {{
 *   t: (name: string, verdict: (Function | unknown), detail?: string) => void,
 *   report: () => { pass: number, fail: number, cases: Array<{name: string, pass: boolean, got: string}> }
 * }}
 */
export function makeRegistrar() {
  const cases = []
  /**
   * 登记一条用例。**thunk 只存不求值**(求值点在 `report()` 的消费循环里);
   * 传值(布尔表达式)则是即算即得的结论,登记时已在调用侧求过值 —— 两种形态下
   * 登记侧判据都是"求值后的结论",函数对象永远到不了结论位(`!!fn` 恒真的老洞被结构封死)。
   * 第三参 `detail` 是失败时的诊断文本(如实进 `got`),成功时不用。
   */
  const t = (name, verdict, detail) => cases.push({ name, verdict, detail })
  /** 消费全部用例并结账。thunk 的求值只发生在这里,登记侧结构上无法"忘了调用"。 */
  const report = () => {
    let pass = 0
    let fail = 0
    const rows = []
    // §0.3 零用例 = 一条判据都没登记 ⇒ 「判不出」,绝不记绿。消费方一律 `return r.fail ? 1 : 0`,
    // 所以这里必须自己把 fail 顶起来,并留一行能被打印出来的诊断(空台账不许静默通过)。
    // 返回形状与 T4 的 pass+fail === cases.length 对账不变量保持一致。
    if (cases.length === 0) {
      return {
        pass: 0,
        fail: 1,
        cases: [
          {
            name: '零用例守卫',
            pass: false,
            got: '自检一条用例都没登记(§0.3 取不到结论 ⇒ 判死不记绿)',
          },
        ],
      }
    }
    for (const c of cases) {
      let value
      try {
        value = typeof c.verdict === 'function' ? c.verdict() : c.verdict
      } catch (e) {
        // 一条用例抛错不许带走其余用例:逐条兜住并记成失败,否则自检本身会变成恒红门。
        fail += 1
        rows.push({ name: c.name, pass: false, got: `抛错:${e?.message ?? e}` })
        continue
      }
      if (value === true) pass += 1
      else fail += 1
      rows.push({
        name: c.name,
        pass: value === true,
        got:
          typeof value === 'function'
            ? NEVER_EVALUATED
            : c.detail !== undefined && c.detail !== null && c.detail !== ''
              ? String(c.detail)
              : String(value),
      })
    }
    return { pass, fail, cases: rows }
  }
  return { t, report }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 计数型自检断言器（ran/fail 递增 + ✅/❌ 打印的同型实现）。
 * 计数仍由调用方的回调维护，收尾统计与返回口径完全不变。
 */
export function makeEqRecorder({ onRan = () => {}, onFail = () => {}, log = console } = {}) {
  return (label, got, want) => {
    onRan()
    const g = JSON.stringify(got)
    const w = JSON.stringify(want)
    if (g !== w) {
      onFail()
      log.log(`  ❌ ${label}\n      got  ${g}\n      want ${w}`)
    } else log.log(`  ✅ ${label}`)
  }
}

/**
 * pass/fail 计数型条件断言器。rejectFunction=true 用于把"cond 是函数"当场记红。
 */
export function makeCondRecorder({
  onPass = () => {},
  onFail = () => {},
  rejectFunction = false,
  red = '',
  reset = '',
  indent = '',
  failAsError = false,
  log = console,
} = {}) {
  const outFail = failAsError && typeof log.error === 'function' ? log.error.bind(log) : log.log.bind(log)
  return (name, cond, extra = '') => {
    if (rejectFunction && typeof cond === 'function') {
      onFail(name, extra)
      log.log(`${indent}❌ ${name} —— cond 是函数 ⇒ 断言从未求值(应写成 (() => {...})())`)
      return
    }
    if (cond) {
      onPass(name, extra)
      log.log(`${indent}✅ ${name}`)
    } else {
      onFail(name, extra)
      outFail(`${red}${indent}❌ ${name}${extra ? ` —— ${extra}` : ''}${reset}`)
    }
  }
}

/** 抛错即失败并把结果字符串写入 cases 的用例登记器。 */
export function makeCaseCollector(cases) {
  return (name, fn) => {
    try {
      fn()
      cases.push(`  ✅ ${name}`)
    } catch (e) {
      cases.push(`  ❌ ${name}: ${e.message}`)
      throw e
    }
  }
}

/** 构造严格等值断言(不相等即抛错)。 */
export function makeThrowingEq() {
  return (name, actual, expected) => {
    if (actual !== expected)
      throw new Error(`${name}: 期望 ${JSON.stringify(expected)},实得 ${JSON.stringify(actual)}`)
  }
}

/** 构造按 JSON 等值写入 cases 的断言器。 */
export function makeJsonCaseEq(cases) {
  return (name, got, want) => cases.push({ name, pass: JSON.stringify(got) === JSON.stringify(want), got, want })
}

/** 构造去 ANSI 控制码的结果文件追写器。 */
export function makeResultTee(resultFile) {
  return (line) => {
    try {
      appendFileSync(resultFile, line.replace(/\x1b\[[0-9;]*m/g, '') + '\n')
    } catch {}
  }
}

/** 构造记录 { n, ok } 并打印 ok/FAIL 的断言器。 */
export function makeBoolCaseLogger(cases) {
  return (n, c) => {
    cases.push({ n, ok: Boolean(c) })
    console.log(`${c ? 'ok' : 'FAIL'} ${n}`)
  }
}

/** 构造按四元组 [name, pass, got, want] 写入 cases 的 JSON 等值断言器。 */
export function makeJsonCaseEqTuple(cases) {
  return (name, got, want) => cases.push([name, JSON.stringify(got) === JSON.stringify(want), got, want])
}

/** 构造严格布尔结果记录器(附带是否误传函数)。 */
export function makeStrictBoolResultCollector(results) {
  return (name, cond) => results.push({ name, ok: cond === true, isFn: typeof cond === 'function' })
}

/** 构造失败即打印并退出的自检断言器。 */
export function makeExitAssert() {
  return (cond, msg) => {
    if (!cond) {
      console.error(`❌ self-test 失败: ${msg}`)
      process.exit(1)
    }
  }
}

/** 构造 ok/FAIL 日志并回调失败标记的断言器。 */
export function makeFlagBoolLogger(onFail) {
  return (n, c) => {
    if (!c) onFail()
    console.log(`${c ? 'ok' : 'FAIL'} ${n}`)
  }
}

/** 构造抛错型自检断言器(默认前缀「self-test 失败:」)。 */
export function makeSelfTestAssert(prefix = 'self-test 失败:') {
  return (cond, msg) => {
    if (!cond) throw new Error(`${prefix}${msg}`)
  }
}

/** 构造抛错型轻量断言器(无消息时用「断言失败」)。 */
export function makeSoftAssert() {
  return (cond, msg) => {
    if (!cond) throw new Error(msg || '断言失败')
  }
}

/** 构造计划校验结果收集器。 */
export function makePlanResultRecorder(results) {
  return (name, cond, detail = '') => results.push({ name, pass: !!cond, detail })
}

/** 构造 { name, ok, why } 检查结果收集器。 */
export function makeCheckCollector(checks) {
  return (name, cond, why = '') => checks.push({ name, ok: Boolean(cond), why })
}

/**
 * 旧式 [name, verdict] 用例表登记器：同时接受函数（求值一次）与布尔值，函数抛错按失败计。
 */
export function makeEvaluatedCaseList() {
  const cases = []
  const t = (name, ok) => {
    let verdict = false
    try {
      verdict = typeof ok === 'function' ? Boolean(ok()) : Boolean(ok)
    } catch (e) {
      verdict = false
      name = `${name}(用例抛错:${e && e.message ? e.message : e})`
    }
    cases.push([name, verdict])
  }
  return { cases, t }
}

/**
 * 抛错即失败的 { name, ok, why } 用例表登记器（canary / 决策链等自检共用）。
 */
export function makeThrowingCaseCollector() {
  const checks = []
  const t = (name, fn) => {
    try {
      fn()
      checks.push({ name, ok: true })
    } catch (e) {
      checks.push({ name, ok: false, why: e?.message ?? String(e) })
    }
  }
  return { checks, t }
}

/** 抛错即失败的计数型用例 runner（benchmark 自检等沿用 pass/failures 计数的脚本共用）。 */
export function makeTryCaseRunner({ onPass = () => {}, onFail = () => {}, log = console } = {}) {
  return (name, fn) => {
    try {
      fn()
      onPass()
      log.log(`  ✅ ${name}`)
    } catch (e) {
      onFail(name)
      log.log(`  ❌ ${name} :: ${(e && e.message) || String(e)}`)
    }
  }
}

/**
 * 严格布尔条件断言器：cond 必须 === true；传函数当场记红（防恒绿假断言）。
 */
export function makeStrictCondRecorder({
  onRan = () => {},
  onFail = () => {},
  log = console,
} = {}) {
  return (name, cond) => {
    onRan()
    if (typeof cond === 'function') {
      onFail()
      log.log(`  ❌ ${name}:cond 是函数 ⇒ 断言从未求值(应写成 (() => {...})())`)
      return
    }
    if (cond !== true) {
      onFail()
      log.log(`  ❌ ${name}`)
    } else log.log(`  ✅ ${name}`)
  }
}

/**
 * pass/fail 计数型布尔用例报告器：按 ok 打印并回写调用方计数。
 */
export function makePassFailReporter({
  onPass = () => {},
  onFail = () => {},
  log = console,
  failAsError = false,
} = {}) {
  const outFail = failAsError && typeof log.error === 'function' ? log.error.bind(log) : log.log.bind(log)
  return (name, ok, extra = '') => {
    if (ok) {
      onPass()
      log.log(`✅ ${name}`)
    } else {
      onFail()
      outFail(`❌ ${name}${extra ? `:${extra}` : ''}`)
    }
  }
}

/** 构造抛错即记入 cases 的函数用例执行器。 */
export function makeCaseFnRunner(cases) {
  return (name, fn) => {
    try {
      fn()
      cases.push(`  ✅ ${name}`)
    } catch (e) {
      cases.push(`  ❌ ${name}\n      ${e.message}`)
      process.exitCode = 1
    }
  }
}

/** 构造总数/通过数自增、失败仅打印抛错信息的函数用例执行器。 */
export function makeThrowingTallyRunner({ onStart = () => {}, onPass = () => {}, log = console } = {}) {
  return (name, fn) => {
    onStart()
    try {
      fn()
      onPass()
    } catch (e) {
      log.log(`  ✗ ${name}: ${e && e.message}`)
    }
  }
}

/** 构造严格布尔(|cond === true)且带失败诊断的 { name, ok, extra } 用例收集器。 */
export function makeStrictCondCaseCollector(cases) {
  return (name, cond, extra = '') => {
    cases.push({ name, ok: cond === true, extra: cond === true ? '' : String(extra ?? '') })
  }
}

/** 构造打印 ✅/❌ 并返回原布尔值的自检断言器。 */
export function makeSymbolCaseLogger() {
  return (name, ok, extra = '') => {
    console.log(`${ok ? '✅' : '❌'} ${name}${ok || !extra ? '' : `: ${extra}`}`)
    return ok
  }
}

/** 构造带缩进 ✅/❌ 日志并回调失败的布尔断言器。 */
export function makeSpacedBooleanLogger(onFail) {
  return (name, cond) => {
    if (cond) console.log(`  ✅ ${name}`)
    else {
      console.error(`  ❌ ${name}`)
      onFail()
    }
  }
}

/** 构造累计总数、按 ✓/✗ 打印并回调失败的断言器。 */
export function makeTickCaseLogger(onTotal, onFail) {
  return (n, cond) => {
    onTotal()
    if (cond) console.log(`✓ ${n}`)
    else {
      onFail()
      console.log(`✗ ${n}`)
    }
  }
}

/** 构造把 ✅/❌ 行写入 results 的自检结果收集器。 */
export function makeEmojiResultCollector(results) {
  return (name, cond, extra = '') => {
    results.push(`${cond ? '✅' : '❌'} ${name}${extra ? ` → ${extra}` : ''}`)
  }
}

/** 构造打印 ✅/❌ 并在失败时回调的轻量检查器。 */
export function makeSimpleCheckLogger(onFail) {
  return (name, pass) => {
    console.log(`${pass ? '✅' : '❌'} ${name}`)
    if (!pass) onFail()
  }
}

/** 构造失败时回调并打印带前缀错误信息的断言器。 */
export function makeSilentErrorFlagAssert(onFail, prefix = '[self-test] ✗ ') {
  return (cond, msg) => {
    if (!cond) {
      onFail()
      console.error(`${prefix}${msg}`)
    }
  }
}

/** 构造累计用例数、失败即抛错的自检断言器。 */
export function makeCountingThrowAssert({ onCase = () => {}, prefix = 'self-test 失败:' } = {}) {
  return (ok, message) => {
    onCase()
    if (!ok) throw new Error(`${prefix}${message}`)
  }
}

/** 构造宽松等值断言(不一致时抛出带实得/期望的错)。 */
export function makeLooseEq() {
  return (a, b, msg) => {
    if (a !== b) throw new Error(`${msg || ''} 期望 ${b} 实得 ${a}`)
  }
}

/** 构造用例收集器:把自检断言压入 { name, pass } 列表。 */
export function makeCasePusher(cases) {
  return (name, cond) => cases.push({ name, pass: Boolean(cond) })
}

/** 构造严格等值断言器(消息格式「${msg}: 期望 ${b},实际 ${a}」)。 */
export function makeExpectEq() {
  return (a, b, msg) => {
    if (a !== b) throw new Error(`${msg}: 期望 ${b},实际 ${a}`)
  }
}

/** 构造失败时回调并打印 ✗ 信息的断言器。 */
export function makeFailRecorder(onFail) {
  return (cond, msg) => {
    if (cond) return
    onFail()
    console.error(`✗ ${msg}`)
  }
}


/** 构造逐条即时打印 ✓/✗ 的自检登记器(底层 reg(name, cond))。 */
export function makeSimpleTester(reg) {
  return (name, cond) => {
    reg(name, cond)
    console.log(`${cond ? '✓' : '✗'} ${name}`)
  }
}

/** 构造 { name, pass, why } 用例记录器。 */
export function makePassWhyCasePusher(cases) {
  return (name, cond, why = '') => cases.push({ name, pass: !!cond, why })
}

/** 构造失败消息收集器(条件不成立时追加说明,不打印)。 */
export function makeFailureCollector(failures) {
  return (cond, msg) => {
    if (!cond) failures.push(msg)
  }
}

/** 构造二选一分桶记录器:条件成立入 pass,否则入 fail。 */
export function makePassFailPusher(pass, fail) {
  return (name, cond) => (cond ? pass : fail).push(name)
}

/** 构造 { name, pass, got } 用例记录器。 */
export function makeCaseResultPusher(cases) {
  return (name, pass, got) => cases.push({ name, pass, got })
}

/** 构造严格二元组 [name, cond === true] 用例记录器。 */
export function makeStrictTupleCasePusher(out) {
  return (name, cond) => out.push([name, cond === true])
}

/** 构造 { name, ok } 用例记录器。 */
export function makeOkCasePusher(cases) {
  return (name, ok) => cases.push({ name, ok: !!ok })
}

/** 构造 { n, c } 短字段用例记录器。 */
export function makeShortCasePusher(cases) {
  return (n, c) => cases.push({ n, c: !!c })
}

/** 构造延迟求值的 { name, fn } 自检用例登记器。 */
export function makeThunkCasePusher(cases) {
  return (name, fn) => cases.push({ name, fn })
}

/** 构造原样保留 ok 值的 { name, ok } 自检用例登记器。 */
export function makeRawOkCasePusher(cases) {
  return (name, ok) => cases.push({ name, ok })
}

/** 构造元组形态的 [name, fn] 自检用例登记器。 */
export function makeTupleCasePusher(cases) {
  return (name, fn) => cases.push([name, fn])
}
/** 构造带调用计数的断言收集器(ok.count 取已判条数)。 */
export function makeCountedAssert(fails) {
  let count = 0
  const ok = (cond, msg) => {
    count += 1
    if (!cond) fails.push(msg)
  }
  Object.defineProperty(ok, 'count', { get: () => count })
  return ok
}
