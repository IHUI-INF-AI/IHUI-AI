// 守门自检的断言盒:三门的镜像测试共用一份 `__test__.makeAssert`。
//
// 立因(2026-12-15,§0.6 单一真相源):check-merge-deletion-resurrection /
// check-mirror-purge-intact / check-skip-env-promise 各写一份,三者实测逐字相同(502 字符同 sha)。
// 这类断言盒最容易"一处修了 §22c 的函数式 cond 陷阱、另两处照旧假装通过",必须只有一份。
//
// 语义:cond 传函数 ⇒ 判红并点名(断言从未求值,§22c);cond === true 才算过;
// 其余一律记失败并把实得值打出来。sink 可换成任意收集器,便于测试静默取证。
export function makeAssert(sink = console.log) {
  const state = { pass: 0, fails: [] }
  const ok = (name, cond, note = '') => {
    if (typeof cond === 'function') {
      state.fails.push(name)
      sink(`❌ ${name} —— cond 是函数 ⇒ 断言从未求值(§22c:应写成 (() => {...})())`)
      return
    }
    if (cond === true) {
      state.pass++
      sink(`✅ ${name}`)
      return
    }
    state.fails.push(name)
    sink(`❌ ${name}${note ? ` —— ${note}` : ` —— 实得 ${JSON.stringify(cond)}`}`)
  }
  return { ok, state }
}
