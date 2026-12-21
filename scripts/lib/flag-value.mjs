// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 带值旗标的**唯一取值出口**(G-322)。
//
// 立据:`grep -rn "^function flagValue" scripts/` 在普查当日命中 **9 份逐字副本**(分散在门、
// 归并器、pre-deploy、migrate、lib/plan-line-age),这正是 §22c「同类实现全仓只许一份,第二份必然
// 漂移」的形状;而 `.ihui-agent/archive/flag-value-census-2026-09-28.md` 量到的后果不是"代码难看",
// 是**结论造假**:60 个取值点里 38 处静默降级 —— `--root`(结尾无值)26/56 站、`--root ""`
// 34/56 站照常出具 `✅ 通过`,因为旧写法要么 `argv[i+1]` 直传 `undefined`(裸栈),
// 要么 `|| '.'` / `!v.startsWith('-') ? v : null` 主动把坏值折回默认根。
//
// 因此本文件只锁一条口径,调用方一律不许自己重写:
//   **给了旗标就必须给一个"值"——非空字符串、且不以 `-` 开头;否则算错,绝不回落默认。**
// 不给旗标是合法用法(走调用方的默认档),给了旗标却不给值则是用法错 —— 这两件事必须可区分,
// 旧代码把它们混成一件事(`f.value || DEFAULT`)就是成片静默的根因。
//
// 三态点名(`describeFlagToken`)照普查里已收口的正解写:值被下一个旗标顶掉 / 结尾无值 / 空串
// 是三种不同的错,只断言其中一支会在另两支留洞(census「三支坏值不等价」一节)。

/** 紧邻旗标的那个 token 是不是一个"值":必须是字符串、非空、且不以 `-` 开头。 */
export function isFlagValueToken(token) {
  return typeof token === 'string' && token !== '' && !token.startsWith('-')
}

/**
 * 取 `flag` 紧邻的那个 token,**不判定好坏** —— 只把"给了没给"和"给的是什么"如实交出来。
 *
 * 语义(与它取代的那 9 份副本逐字同形,故替换是行为不变的):
 * - `list` 里没有 `flag` ⇒ `{ present: false, valid: false, value: null, token: null }`
 * - 有 `flag` 但紧邻 token 不是合法值 ⇒ `{ present: true, valid: false, value: null, token }`
 *   (空串 ⇒ `token: ''`;结尾无值或非字符串 ⇒ `token: null`)
 * - 有 `flag` 且紧邻 token 合法 ⇒ `{ present: true, valid: true, value: token, token }`
 *
 * 出现多次时按**第一次**取(沿用旧副本的 `indexOf`,不得顺手改成"最后一次"——那是行为变更)。
 */
export function flagValue(list, flag) {
  if (!Array.isArray(list) || !list.includes(flag))
    return { present: false, valid: false, value: null, token: null }
  const raw = list[list.indexOf(flag) + 1]
  const token = typeof raw === 'string' ? raw : null
  const valid = isFlagValueToken(token)
  return { present: true, valid, value: valid ? token : null, token }
}

/**
 * 把"实得了什么"写成一句能定位的话 —— 三态分开,不接受笼统的"参数错误"。
 * 用法错必须能让读到那行的人知道**自己少打了什么**,否则等于让人再猜一轮。
 */
export function describeFlagToken(f) {
  if (!f.present) return '(未给出该旗标)'
  if (f.token === null) return '(其后没有任何参数)'
  return JSON.stringify(f.token)
}

/**
 * 「给了旗标就要有值」的判定出口。
 *
 * 返回 `{ present, value, error }`:
 * - 没给旗标 ⇒ `{ present: false, value: fallback, error: null }` —— 调用方按默认档走;
 * - 给了但值无效 ⇒ `{ present: true, value: null, error: '<旗标> 需要…—— 紧邻的 token 实得:X;不得静默退回…' }`
 *   —— **调用方必须非零退出并打印 error**,不得把 `value: null` 当"没给"处理(那正是本票要消的形态);
 * - 给了且值有效 ⇒ `{ present: true, value: '<原样 token>', error: null }`。
 *
 * 域名校验(目录存在吗 / 端口是数字吗 / face 在枚举里吗)留给调用方 —— 本出口只管"值有没有被吞",
 * 免得把某一扇门的判据塞进公共层,变成第二个漂移点。
 */
export function requireFlagValue(list, flag, opts = {}) {
  const f = flagValue(list, flag)
  const noun = opts.noun ?? '参数'
  const fallback = opts.fallback ?? null
  if (!f.present) return { present: false, value: fallback, error: null }
  if (!f.valid) {
    return {
      present: true,
      value: null,
      error: `${flag} 需要一个${noun} —— 紧邻的 token 实得:${describeFlagToken(f)}(不得静默退回默认)`,
    }
  }
  return { present: true, value: f.value, error: null }
}

/**
 * 读一个「路径」旗标:缺省返回 null(调用方按缺省处理),报错推进 errors。
 *
 * 立因(2026-12-15,§0.6):deploy-feedback / deploy-outcome-intake / monitor-signal-intake /
 * triage-discovery / triage-incidents / user-feedback-intake 六份逐字同体。
 */
export function pathFlag(argv, flag, errors) {
  const r = requireFlagValue(argv, flag, { noun: '路径' })
  if (r.error) {
    errors.push(r.error)
    return null
  }
  return r.value
}

/**
 * 读一个「正整数」旗标:缺省回落到 fallback;非法值把中文错误推进 errors 并回落。
 *
 * 立因(2026-12-15,§0.6):deploy-feedback / deploy-outcome-intake / monitor-signal-intake /
 * triage-incidents / user-feedback-intake 五份逐字同体(第五份多 allowZero 一档),
 * 收成这一份;错误文案保持原样(「需要正整数」/「需要非负整数」)。
 */
export function intFlag(argv, flag, noun, fallback, errors, { allowZero = false } = {}) {
  const r = requireFlagValue(argv, flag, { noun })
  if (r.error) {
    errors.push(r.error)
    return fallback
  }
  if (!r.present) return fallback
  if (!/^\d+$/.test(r.value)) {
    errors.push(`${flag} 需要${allowZero ? '非负' : '正'}整数,实得 ${JSON.stringify(r.value)}`)
    return fallback
  }
  const n = Number(r.value)
  if (!allowZero && n < 1) {
    errors.push(`${flag} 需要正整数,实得 ${JSON.stringify(r.value)}`)
    return fallback
  }
  return n
}

/**
 * 读一个「正整数」旗标,非法即**静默回落** fallback(不收集错误)。
 *
 * 立因(2026-12-15,§0.6):prune-lost-commit-tags / prune-repo-bloat / prune-tmp-scratch
 * 三个清理脚本各带一份逐字相同的 `argOf`。它们都是「给了上限就按上限跑、没给或给坏了
 * 按默认跑」的批处理工具,不读 errors —— 与严格档(intFlag,非法值必须进 errors 并
 * 由调用方非零退出)是两种语义,故并存而不合并成一个。
 */
export function positiveIntArgOf(argv, flag, fallback) {
  const i = argv.indexOf(flag)
  if (i <= 0) return fallback
  const raw = Number(argv[i + 1])
  return Number.isFinite(raw) && raw > 0 ? raw : fallback
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 宽松取旗标值:支持 `--name=value` 与 `--name value`,取不到返回 undefined。
 * 仅保留给既有工具链的兼容口径;新门请优先用 requireFlagValue(缺值必须报错)。
 */
export function looseFlagValue(argv, name) {
  const eq = argv.find((a) => a.startsWith(`--${name}=`))
  if (eq) return eq.slice(name.length + 3)
  const i = argv.indexOf(`--${name}`)
  return i >= 0 ? argv[i + 1] : undefined
}

/** 取旗标紧邻值（缺失即抛）；桌面发布/订阅脚本共用的严格取值口径。 */
export function takeFlagValue(args, name, fallback = '') {
  const at = args.indexOf(name)
  if (at < 0) return fallback
  const value = args[at + 1]
  if (!value || value.startsWith('-')) throw new Error(`${name} 缺值`)
  return value
}

/** 按旗标名取紧邻值(不认 --name=value);旗标缺失或位于末尾时返回 fallback。 */
export function flagArgValue(argv, name, fallback = null) {
  const i = argv.indexOf(name)
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : fallback
}

/** 绑定 argv 的旗标取值闭包:等价于 `(flag, fallback = null) => flagArgValue(argv, flag, fallback)`。 */
export function flagArgReader(argv) {
  return (flag, fallback = null) => flagArgValue(argv, flag, fallback)
}

/** 取旗标紧邻值;缺失、位于末尾或值为空串时回落 fallback(兼容旧脚本真值回退口径)。 */
export function flagArgValueOr(argv, name, fallback = null) {
  const i = argv.indexOf(name)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback
}

/** 按「不带前导 -- 的名字」查 argv 的取值器:返回 (name, fallback) => value。 */
export function namedFlagLookup(argv) {
  return (name, fallback) => {
    const i = argv.indexOf(`--${name}`)
    return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback
  }
}

/** 闭包取值器:argv 中的旗标名即完整写法(含 --),保留旧脚本真值回退与缺省值语义。 */
export function flagLookup(argv) {
  return (flag, fallback) => {
    const i = argv.indexOf(flag)
    return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback
  }
}

/** 闭包取值器:拒绝把下一个 -- 开头的旗标误当取值。 */
export function flagLookupNoDash(argv) {
  return (flag, fallback = null) => {
    const i = argv.indexOf(flag)
    return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback
  }
}

/** 闭包取值器:只认紧邻值原样返回,缺失或结尾返回 null(不做空串/旗标校验)。 */
export function flagLookupRaw(argv) {
  return (flag) => {
    const i = argv.indexOf(flag)
    return i >= 0 ? argv[i + 1] : null
  }
}
