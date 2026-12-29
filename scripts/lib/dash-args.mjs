// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// **命令行参数解析的唯一出口**(2026-12-15 立,§0.6 单一真相源)。
//
// 立据:`node scripts/scan-duplicate-bodies.mjs --min 120 --json` 量到 `parseArgs` 在同族脚本里
// 有 **20 份**逐字副本,分三族:
//   ① 通用 dash 形态(`--key value` / `--key=value` / 裸 `--flag`)—— 8 份 513 字符(带 `_` 位置参数桶)
//      + 4 份 472 字符(丢掉位置参数),两族只差「非 `--` 开头的 token 收不收」一条;
//   ② 客户端会话同步族(`--dry-run` / `--json` / `--help`,未知参数记错)—— 5 份,三份只差行尾注释;
//   ③ 门用 `{ json, root }` —— 3 份逐字相同。
// 任一族改一处口径(比如通用族要不要支持 `--k=v`)都要改 8~20 个文件,必然漂移。
//
// 口径边界:
// - `parseDashArgs` 只做**词法切分**(认 `--k=v`、`--k v`、裸 `--k`),不校验未知旗标 —— 校验是各族的事。
//   `positional: true` 时非 `--` token 进 `out._`;`false` 时丢弃(与两族旧实现逐字同形)。
// - `parseSyncSessionArgs` / `parseJsonRootArgs` 是**有固定选项集**的严格解析:未知参数写进 `error` 而不是抛,
//   调用方据此打印用法(旧实现即如此,改成 throw 会变更可观测行为)。
//
// 禁:再在脚本里手写第三份 `function parseArgs`。

/**
 * 通用 dash 词法切分。
 *
 * 语义(与两族旧副本逐字同形):
 * - `--key=value` ⇒ `out.key = 'value'`
 * - `--key value` ⇒ `out.key = 'value'`(吃掉下一个 token)
 * - `--key`(结尾或下一个是 `--x`) ⇒ `out.key = true`
 * - 非 `--` 开头的 token: `positional: true` 时 push 进 `out._`,否则丢弃。
 *
 * 注意 `--` 裸分隔符本身:`'--'.slice(2) === ''` ⇒ 会落成 `out['']`(旧副本即如此,不在此顺手"修")。
 *
 * @param {string[]} argv 参数表(通常 `process.argv.slice(2)`)
 * @param {{positional?: boolean}} [opts]
 * @returns {Record<string, string|boolean|string[]>}
 */
export function parseDashArgs(argv, opts = {}) {
  const positional = opts.positional === true
  const out = positional ? { _: [] } : {}
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (!a.startsWith('--')) {
      if (positional) out._.push(a)
      continue
    }
    const key = a.slice(2)
    const eq = key.indexOf('=')
    if (eq >= 0) {
      out[key.slice(0, eq)] = key.slice(eq + 1)
      continue
    }
    const next = argv[i + 1]
    if (next === undefined || next.startsWith('--')) {
      out[key] = true
      continue
    }
    out[key] = next
    i += 1
  }
  return out
}

/** 通用 dash 切分 + 保留位置参数(旧 8 处一行包装的唯一出口)。 */
export function parseDashArgsPositional(argv) {
  return parseDashArgs(argv, { positional: true })
}

/**
 * 客户端会话同步族的参数:`--dry-run` / `--json` / `--help|-h`;`--` 是 pnpm 透传的裸分隔符,不算错。
 * 未知参数记进 `error`(不抛),由调用方打印用法并以非 0 退出。
 */
export function parseSyncSessionArgs(argv) {
  const options = { dryRun: false, json: false, help: false, error: null }
  for (const a of argv) {
    if (a === '--dry-run') options.dryRun = true
    else if (a === '--json') options.json = true
    else if (a === '--help' || a === '-h') options.help = true
    else if (a === '--') continue // pnpm 透传的裸分隔符,不是参数
    else options.error = `未知参数: ${a}`
  }
  return options
}

/**
 * 门脚本最常见的两档:`--json`(机读结论)+ `--root <dir>`(判谁)。
 * 旧实现遇到 `--root` 结尾无值会落成 `undefined`,调用方回落到默认根 —— 此处保持同一行为,
 * 因为改判"缺值即错"会变更既有门的退出码(那是另一票)。
 */
export function parseJsonRootArgs(argv) {
  const options = { json: false, root: undefined }
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--json') options.json = true
    else if (argv[i] === '--root') options.root = argv[++i]
  }
  return options
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 解析 \--flag\ 型命令行(默认黑名单 \self-test/strict/json\ 视为布尔,其余带一个值)。 */
export function parseArgvBoolSet(argv, bools = ['self-test', 'strict', 'json']) {
  const set = bools instanceof Set ? bools : new Set(bools)
  const out = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const key = argv[i].slice(2)
      if (set.has(key)) {
        out[key] = true
      } else {
        out[key] = argv[i + 1]
        i++
      }
    } else out._.push(argv[i])
  }
  return out
}
