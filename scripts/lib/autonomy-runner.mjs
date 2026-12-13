// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * autonomy-runner — 自开发发起腿的「执行体存续」判据单源(2026-11-01 立)。
 *
 * 病灶(auto-evolve 台账 53 行现读:dispatch 48 轮里 session-ok 仅 1):
 * `scripts/data/auto-evolve-gates.json` 把 `G:/IHUI-AI/apps/cli/npm-dist/dist/index.js` 钉死 ——
 * 盘符是另一台机的,而且本机 `apps/cli` 下没有 npm-dist 这一层,真实入口是 `apps/cli/dist/index.js`。
 * 后果不只是"起不来":派发器把这种**环境级失败按票面失败计数**,连败 3 次即封票 48h,
 * 于是调度器自己的腿断了,却把债摊到每一张真工作上(实测 B53 被冤封至 2026-11-03)。
 *
 * 本层只做判据,不做 IO 决策:
 *  - 归一口径直接 import `check-service-inventory.mjs` 的 `${REPO_ROOT}` 令牌与盘符 token 正则
 *    (§0.6 单一真相源 —— 同一道"盘符是 §0 七类现读机器事实"的理,不另造第二把尺);
 *  - 判据必须在真派发的那一刻才成立(§0.9):preflight 拿当次仓根去问盘上在不在位,
 *    拿不到输入一律 `undetermined`,绝不回落成"应该能跑"(§0.3)。
 */
import { existsSync, statSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { DRIVE_PATH_TOKEN_RE, REPO_ROOT_TOKEN } from '../check-service-inventory.mjs'

export { REPO_ROOT_TOKEN }

/** 仓根的两种分隔符形态(长形优先替换,防半截命中)。
 *  形态坏一律返回 `[]` 交上层落 undetermined —— 静默不匹配比判不出更贵:
 *  实测把 `D:IHUI-AI`(丢了反斜杠)当仓根传进来时,归一与核验都会"一切正常"地放行。 */
export function repoRootVariants(repoRoot) {
  const norm = String(repoRoot ?? '').replace(/[\\/]+$/, '')
  if (!/^[A-Za-z]:[\\/].+/.test(norm)) return []
  return [...new Set([norm, norm.replace(/[\\/]/g, '/')])].sort((a, b) => b.length - a.length)
}

/** 把 `${REPO_ROOT}` 令牌展开成当次实测仓根(反斜杠形,cmd.exe 消费)。 */
export function expandRepoRootTemplate(text, repoRoot) {
  const variants = repoRootVariants(repoRoot)
  if (variants.length === 0) return null
  return String(text ?? '')
    .split(REPO_ROOT_TOKEN)
    .join(variants[0])
}

/**
 * 他机仓根钉死形态 → 当次仓根。
 * 只认「盘符 + 仓根末段逐字同名」这一族(`G:/IHUI-AI`、`g:\IHUI-AI`),
 * 因为仓根末段是本仓自己的名字,不随机器变;`C:\Users\…\node.exe` 这类盘外路径不碰
 * (口径与 bakedRepoPathHits 同:落在仓根之下才算,盘外不算)。
 */
export function rewriteForeignRepoRoot(text, repoRoot) {
  const variants = repoRootVariants(repoRoot)
  if (variants.length === 0) return null
  const base = variants[0].split(/[\\/]/).filter(Boolean).pop()
  if (!base) return null
  const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`(^|[^A-Za-z0-9])[A-Za-z]:[\\\\/]${escaped}(?![A-Za-z0-9._-])`, 'g')
  return String(text ?? '').replace(re, (_m, lead) => `${lead}${variants[0]}`)
}

/** 配置里的模板 → 本轮真正交给 cmd.exe 的命令行(先救他机钉死,再展开令牌)。 */
export function resolveSessionCommand(template, repoRoot) {
  const rewritten = rewriteForeignRepoRoot(template, repoRoot)
  if (rewritten === null) return null
  return expandRepoRootTemplate(rewritten, repoRoot)
}

/** 命令行里所有带盘符的绝对路径 token(共用 check-service-inventory 的单条正则)。 */
export function extractAbsPathTokens(command) {
  const text = String(command ?? '')
  const out = []
  for (const raw of text.match(DRIVE_PATH_TOKEN_RE) ?? []) {
    const token = raw.replace(/["'`),]+$/, '')
    if (token && !out.includes(token)) out.push(token)
  }
  return out
}

/**
 * 发起腿的**真实装载**探针(2026-11-26 立,RP-45 同批)。
 *
 * 为什么"文件在位"不够:2026-11-26 实测 `@ihui/agent-sdk` 已入库、`packages/agent-sdk/dist`
 * 也在位,唯独 `apps/cli/node_modules/@ihui/agent-sdk` 的工作区链接没建 ——
 * `preflightSessionRunner` 只问盘上在不在,于是放行;4 次真派全部在 `ERR_MODULE_NOT_FOUND`
 * 处死掉,预算被烧、票面没动。这正是 §0.9「判据必须在真跑它的那一刻才成立」的反面教材:
 * 装载失败属于调度器自身故障,必须拦在派发前,而不是记进票的连败。
 *
 * 探针命令由配置显式给出(`sessionSmokeCommandTemplate`),不靠猜主命令的参数尾:
 * 真实模板里有 `{promptFile}` 等占位,硬拼 `--version` 会把占位带进去。探针约定是
 * 「用同一入口与同一装载方式、跑一个必然立即返回的参数」,本仓 CLI 的契约是 `--version`。
 */
export function runSessionSmoke(smokeCommand, repoRoot, opts = {}) {
  const timeoutMs = Number.isInteger(opts.timeoutMs) && opts.timeoutMs > 0 ? opts.timeoutMs : 20000
  const command = resolveSessionCommand(smokeCommand, repoRoot)
  if (command === null) {
    return { ok: false, sign: 'repo-root-unavailable', status: null, output: '', why: '当次仓根取不到 ⇒ 探针不跑(§0.3)' }
  }
  const r = spawnSync(command, {
    cwd: repoRoot,
    shell: true,
    windowsHide: true,
    timeout: timeoutMs,
    encoding: 'utf8',
  })
  const output = `${String(r.stdout ?? '')}\n${String(r.stderr ?? '')}`.trim()
  const timedOut = r.error && (r.error.code === 'ETIMEDOUT' || r.error.code === 'ENOENT')
  const status = typeof r.status === 'number' ? r.status : null
  const blob = `${output}\n${String(r.error?.message ?? '')}`
  const sign = timedOut
    ? `timeout-${r.error?.code ?? 'unknown'}`
    : status === 0 && !r.error
      ? 'ok'
      : ENV_FAILURE_SIGNS.filter((s) => blob.includes(s))[0] ?? `exit=${status ?? 'null'}`
  return {
    ok: sign === 'ok',
    sign,
    status,
    output: output.length > 400 ? output.slice(-400) : output,
    why:
      sign === 'ok'
        ? `探针 ${timeoutMs}ms 内正常返回`
        : `探针失败(${sign});末 400 字:${output.slice(-400)}`,
  }
}

/**
 * 派发前闸:执行体在位且**真能装载**才准起会话。
 * state:
 *  - `ready`          每个盘符 token 都问到了且都在位,且(配置了探针时)探针通过
 *  - `missing`        点名哪几枚不在位 / 装载探针失败(可执行出路 = 改配置、建产物或修依赖)
 *  - `undetermined`   仓根取不到 / 模板里抽不出任何盘符 token / 要求探针却没给探针命令
 *  - `template-empty` 空模板 = dry-run 档,结构上不派发,不算缺也不算过
 *
 * 第三参(可选,向后兼容):`{ smokeCommand, requireSmoke, smokeTimeoutMs }`。
 * 老调用方只给两个参数时保持"只看路径"的旧语义,不给任何调用方悄悄降级;
 * 生产派发链(auto-evolve)必须带 `requireSmoke: true`,把"没配探针"判成未判定并喊人。
 */
export function preflightSessionRunner(template, repoRoot, opts = {}) {
  const tpl = String(template ?? '')
  if (!tpl.trim())
    return { state: 'template-empty', checked: [], missing: [], why: '模板空 = dry-run 档' }
  const command = resolveSessionCommand(tpl, repoRoot)
  if (command === null) {
    return {
      state: 'undetermined',
      checked: [],
      missing: [],
      why: '当次仓根取不到 ⇒ 无法核验执行体在位(§0.3 不回落)',
    }
  }
  const tokens = extractAbsPathTokens(command)
  if (tokens.length === 0) {
    return {
      state: 'undetermined',
      checked: [],
      missing: [],
      command,
      why: '命令行里没有可核验的带盘符路径 ⇒ 执行体存续判不出',
    }
  }
  const checked = []
  const missing = []
  for (const token of tokens) {
    let inPlace = false
    let isDir = false
    try {
      inPlace = existsSync(token)
      if (inPlace) isDir = statSync(token).isDirectory()
    } catch {
      inPlace = false
    }
    checked.push({ token, inPlace, isDir })
    if (!inPlace) missing.push(token)
  }
  if (missing.length > 0) {
    return {
      state: 'missing',
      checked,
      missing,
      command,
      why: `${missing.length}/${checked.length} 枚路径不在位`,
    }
  }

  // 路径全在位后再做真实装载探针:这一层只抓"文件在而依赖解不出"的那一格。
  const smokeCommand = String(opts.smokeCommand ?? '').trim()
  if (opts.requireSmoke && !smokeCommand) {
    return {
      state: 'undetermined',
      checked,
      missing: [],
      command,
      why: '配置要求真实装载探针,但 sessionSmokeCommandTemplate 为空 ⇒ 判不出执行体是否真能起来',
    }
  }
  if (smokeCommand) {
    const smoke = runSessionSmoke(smokeCommand, repoRoot, { timeoutMs: opts.smokeTimeoutMs })
    checked.push({ token: `runtime-smoke(${smoke.sign})`, inPlace: smoke.ok, isDir: false, smoke: true })
    if (!smoke.ok) {
      return {
        state: 'missing',
        checked,
        missing: [`runtime-smoke:${smoke.sign}`],
        command,
        why: `路径全在位,但真实装载探针失败(${smoke.sign})⇒ 执行体起不来,本轮不派`,
        smoke,
      }
    }
    return {
      state: 'ready',
      checked,
      missing: [],
      command,
      smoke,
      why: `${checked.length} 枚路径全部在位,装载探针通过`,
    }
  }

  return {
    state: 'ready',
    checked,
    missing: [],
    command,
    why: `${checked.length} 枚路径全部在位`,
  }
}

/**
 * 失败分型:区分「调度器自己的腿断了」与「这张票没干成」。
 * 环境级(ERR_MODULE_NOT_FOUND / Cannot find module / ENOENT / 路径不存在)不计票连败 ——
 * 否则一次配置腐烂会把整张派单面逐枚封禁,而真因一行也没被点名。
 */
export const ENV_FAILURE_SIGNS = [
  'ERR_MODULE_NOT_FOUND',
  'Cannot find module',
  'MODULE_NOT_FOUND',
  'ENOENT',
  'ERR_UNKNOWN_BUILTIN_MODULE',
  'The system cannot find the path specified',
  '系统找不',
]

/**
 * 通路级失败签名(2026-11-01 实测补):发起腿是四层链 —— 配置 → 执行体 → 本地服务 → 上游模型。
 * 实测 probe 把前三层穿通后卡在第三层(CLI 报"网络连接失败",api 侧报 "AI service unreachable:
 * fetch failed")。这类失败同样不是票的错:把它计进连败 = 一次服务抖动就封掉一张真票。
 */
export const TRANSPORT_FAILURE_SIGNS = [
  'ECONNREFUSED',
  'ETIMEDOUT',
  'ECONNRESET',
  'ENOTFOUND',
  'EAI_AGAIN',
  'fetch failed',
  'unreachable',
  '网络连接失败',
  'SERVICE_UNAVAILABLE',
  'proxyconnect',
  // 2026-11-05 实测加这一枚:中转/上游把间歇性拒绝包装成"请求包含不合法字符(400)"。
  // 为什么归 transport 而不是票级失败:同一份 body 的失败位置不稳定(第 3 / 10 / 14 / 19 轮都见过,
  // 也有整班无错),而 CLI 侧出站审计已证明那一刻 `sent=0 zwj=0 extra=0`(整族零宽为 0),
  // 载荷画像里控制符 0 / 孤立代理 0 / 非 BMP 0 / 最长行 515 ⇒ 拿"字符不合法"记到票的连败上是错归因,
  // 三次原样重发同错更是把它锁死成"这张票坏"。判据口径与 d13019e(发起腿断裂不得封票)同族。
  '请求包含不合法字符',
  // ── 2026-12-06 实测补:近 30 天 94 条 `session-failed` 里，这三族是主力，而原签名表一条都不认，
  //    于是全部落到 `kind:'session'`(票级失败) ⇒ 上游抖动被记成票的连败，好票被一步步封掉。
  //    判据一律取**窄串**，不用宽词：这三条都是上游/凭据面的确定性文案，宽词会误伤真正的业务失败。
  //    ① 并发闸：上游把并发卡在 3 个（实测 12-04 连续 3 次），自治环自己并发一超就整轮 400；
  //    ② 凭据过期：11-11..11-17 一周 61 条；
  //    ③ 角色枚举：上游把 `Invalid option` 包成 400，与 `请求包含不合法字符` 同族（同一载荷时中时不中）。
  'TM.00001041',
  '并发会话数已达上限',
  '登录已过期,请重新登录',
  'Invalid option: expected one of "user"|"assistant"|"system"',
  // 2026-12-09 实测补:上游 504 被 CLI 包成中文「AI 服务暂时不可用」/「api upstream timeout」，
  // 原表一条不认 ⇒ failureKind=session ⇒ 5s 退避不触发、票连败被误记。窄串只认上游超时文案。
  'api upstream timeout',
  'AI 服务暂时不可用',
]

/**
 * 判据侧「我量不动」签名(2026-11-04 /goal R2 立)。
 *
 * 立因:`.ihui-agent/state/auto-evolve-ledger.jsonl` 219/222/223 行 ——
 * 安全审查因 git 派生 ENOBUFS/ETIMEDOUT(或 untracked 超 30 文件上限)落
 * `status=undetermined`,本应只说明「调度器量不动」,却被本函数兜底成
 * `kind:'session'`("会话自身失败 exit=3"),于是 `isNonTicketFailure` 为假、
 * `informational` 标记没打,同一次班车写了 `session-failed` 与 `dispatched`,
 * 空转阶梯把工具故障算成票不推进 ⇒ rotate/cooldown/park 提前触顶,真票被冤封。
 *
 * 分型必须早于 `status` 兜底,但**不能**变成恒真门:只认判据自报的未判定令牌,
 * 不认泛化的 failed/error。真会话失败(exit≠0 且无这些令牌)仍归 session,
 * 由 T16/T23/T24 成对反向锁钉住。
 */
export const UNDETERMINED_FAILURE_SIGNS = [
  'ENOBUFS',
  'status=undetermined',
  'not-judged-safe',
  'git-diff-HEAD-unavailable',
  'git-ls-files-others-unavailable',
  'untracked-files-over-cap',
  'scan-budget-exhausted',
]

/**
 * 会话退出码的**契约含义**(2026-11-05 立,唯一一份)。
 *
 * 为什么判序必须是"终态先于文本签名":旧写法先拿 stderr 全文找签名,于是**任何一行诊断**
 * 都能盖掉退出码。实测(2026-11-05 用一次真会话的原样 stderr 复现,会话 rc=0、两个文件都真写出来了):
 *   status=0 ⇒ kind=undetermined sign=status=undetermined
 *   status=3 ⇒ kind=undetermined …
 *   status=1 ⇒ kind=undetermined …
 * 四臂同色。那句把它判成"未判定"的文本,来自 CLI 收尾自检的一行警告
 * (`⚠ [security-scan] … status=undetermined … untracked-files-over-cap`),不是失败本身。
 * 账面后果:调度器把成功会话记成 `runner-unavailable`(台账 248 行里 41 条),
 * 于是"自治环坏了"被记成"我的腿断了"—— 一个把自身故障当万用兜底的分类器,
 * 永远不需要为任何一次零产出负责(§0.3 的失效方向是"多要一次定向说明",不是"多给一个借口")。
 *
 * 现在:退出码有明确含义的(0/3/130)一律按含义判;只有**非零且含义不明确**的码(1/2/4/其它)
 * 才去扫签名,因为那些码本身只说"没成",没说"为什么没成"。
 * 签名命中而终态已定 ⇒ 收进 `diagnostics` 如实报出,不参与判定。
 */
export const SESSION_EXIT_MEANINGS = Object.freeze({
  0: 'ok',
  3: 'no-progress',
  130: 'cancelled',
})

/**
 * 发起腿断裂(承载体解不出可执行文件)的**结构**判据。
 * 立因(2026-11-05 实测):台账 `2026-11-04T23:04:28.835Z` 那条 session-failed 的 stderr 是
 * cmd.exe 的「'node' 不是内部或外部命令,也不是可运行的程序或批处理文件」,而它经错误码页解出来
 * 是乱码(`ڲⲿ…`)⇒ ENV_FAILURE_SIGNS 里中英文两条字面签名**都命中不了**,
 * 于是被分型成 `session`(算这张票的连败)⇒ 无辜票会被烧进封禁。
 * 这一型不能靠文字认:文字要先过码页,而码页正是坏的那一环。改按两条结构认:
 *  ① 首行形如 `'<裸命令名>' <后随内容>`(cmd.exe 这句报错的固定开头,与语种无关);
 *  ② 全段没有事件帧 —— 真起来的会话必然往 stdout 吐 `{"type":…}`,没起来就是一行报错。
 * 再加长度上限把射程收在"一行系统报错":长篇正文里恰好以 `'xxx'` 开头的会话失败不被吞掉。
 * @param {string} text 合并后的 stderr(+stdout) 文本
 */
export const LAUNCH_FAILURE_MAX_TEXT_CHARS = 600
export function isLaunchFailureText(text) {
  const t = String(text ?? '').trim()
  if (!t || t.length > LAUNCH_FAILURE_MAX_TEXT_CHARS) return false
  if (!/^'[\w.\-:/\\]+'\s/.test(t)) return false
  return !/\{["']?type["']?\s*:/.test(t)
}

export function classifySessionFailure({ status, stderr, error, signal = null } = {}) {
  const blob = `${String(stderr ?? '')}\n${String(error ?? '')}`
  const signsSeen = [
    ...ENV_FAILURE_SIGNS.filter((s) => blob.includes(s)),
    ...TRANSPORT_FAILURE_SIGNS.filter((s) => blob.includes(s)),
    ...UNDETERMINED_FAILURE_SIGNS.filter((s) => blob.includes(s)),
  ]
  const withDiag = (r) => ({ ...r, diagnostics: signsSeen })

  if (status === null || status === undefined) {
    return withDiag({
      kind: 'undetermined',
      sign: null,
      why:
        '退出码取不到 ⇒ 不判成功也不记票失败(被信号终止时按取消判:' +
        (signal ? String(signal) : '无信号') +
        ')',
    })
  }
  const meaning = SESSION_EXIT_MEANINGS[status]
  if (meaning === 'ok') {
    return withDiag({
      kind: 'ok',
      sign: null,
      why: signsSeen.length
        ? `rc=0 ⇒ 会话终态成功(stderr 有 ${signsSeen.length} 行诊断命中签名,只报数不改判)`
        : '',
    })
  }
  if (meaning === 'no-progress') {
    return withDiag({
      kind: 'no-progress',
      sign: 'exit=3',
      why: 'exit=3 = CLI 终态 no_progress(整班无工具调用 + 空正文,补救一次后仍未推进)⇒ 会话跑完了而零推进,不是发起腿故障',
    })
  }
  if (meaning === 'cancelled') {
    return withDiag({
      kind: 'cancelled',
      sign: 'exit=130',
      why: 'exit=130 = 会话被取消 ⇒ 不记票失败,也不记成功',
    })
  }
  // 以下:非零且退出码本身不带唯一含义(1=硬错误/验收未过、2=轮次耗尽/doom-loop/待批、4=CPU 限制、其它)
  // 先按结构认"发起腿断裂":乱码使字面签名必然失效,而这一型烧的是无辜票(排在 env 之后、session 之前,
  // 真英文形态仍由上面的 ENV_FAILURE_SIGNS 先接住,不改既有归类)。
  if (isLaunchFailureText(blob))
    return withDiag({
      kind: 'environment',
      sign: 'launch-unresolvable-exe',
      why: "发起腿断裂:首行是 `'<命令名>' …` 一行系统报错且全段零事件帧 ⇒ 承载体没解出可执行文件(乱码不参与判据),属调度器自身故障,不计票连败",
    })
  const env = ENV_FAILURE_SIGNS.find((s) => blob.includes(s))
  if (env)
    return withDiag({
      kind: 'environment',
      sign: env,
      why: `执行体/模块级失败(${env})⇒ 属调度器自身故障,不计票连败`,
    })
  const transport = TRANSPORT_FAILURE_SIGNS.find((s) => blob.includes(s))
  if (transport)
    return withDiag({
      kind: 'transport',
      sign: transport,
      why: `通路级失败(${transport})⇒ 服务面/上游依赖,不计票连败`,
    })
  const undetermined = UNDETERMINED_FAILURE_SIGNS.find((s) => blob.includes(s))
  if (undetermined)
    return withDiag({
      kind: 'undetermined',
      sign: undetermined,
      why: `判据取不到输入(${undetermined})⇒ "我量不动"不是"没推进",不记票连败、不触空转阶梯`,
    })
  return withDiag({ kind: 'session', sign: null, why: `会话自身失败(exit=${status})` })
}

/** 会冤封好票的几型(被取消也算:它既不是票坏,也不是推进):都不该进票的连败计数。 */
// 2026-12-13 补 stalled:会话模型端连续不动被看门狗杀掉,属施工级停滞,不是这张票干不动。
export const NON_TICKET_FAILURE_KINDS = ['environment', 'transport', 'undetermined', 'cancelled', 'stalled']
export function isNonTicketFailure(kind) {
  return NON_TICKET_FAILURE_KINDS.includes(kind)
}

// ===========================================================================
// 人工阀前置闸(2026-11-01 接线)
// ===========================================================================
//
// 病灶实测(回源核对,非推测):`scripts/human-gates.mjs` 的 `classify()` 在派发路径上
// **零调用** —— auto-evolve 只 loadHumanGates + summarizeHumanGates 打印了一句
// "自决 4 条 / 停机等人 7 条"。那 7 条"停机等人"既没进票 prompt、也没在任何动作前被问,
// 所以闸不在发信处,而在被派起的会话手里 —— 一个自觉遵守的闸等于没有闸。
//
// 分类判据一律 import `scripts/lib/human-valve.mjs`(§0.6 唯一实现),本层不另写第二份关键词表。
// 该实现是 fail-closed 的:动作不在已知清单 ⇒ stop-for-human。
// 因此这一档**必须从 observe 起步**:直接 enforce 会把所有未知措辞的票一律停掉,
// 等于刚把发起腿修活就把它再锁死。observe 期要量的是"命中分布",看清语料与票面是否对得上,
// 再择档 enforce —— 且 enforce 的前置条件写死在这里:observe 期必须真有过命中。
import { classifyAction, parseValveList, BUCKETS, HumanValveDataError } from './human-valve.mjs'

export const VALVE_MODES = ['observe', 'enforce']

/**
 * 派发前问一次人工阀。返回 action(返回值语义):
 *  - `allow`         未命中停机类(自决类未过期,或不受管)⇒ 放行
 *  - `block`         enforce 档命中停机类 ⇒ 本张票不派(单票跳过,不重试、不绕行)
 *  - `observe-stop`  observe 档命中停机类 ⇒ 本张票不派:派发侧 decideValveDispatch 折成
 *                    `skip-observe-stop` —— 跳过该票、继续本轮(不是照派)
 *  - `unjudged`      档位非法(合法档仅 observe|enforce,on-warn/allow 同属非法)/清单坏/
 *                    分类器拒判 ⇒ 不猜。enforce 档由调用方 fail-closed 整轮停;
 *                    非 enforce 档沿用既有行为照派。
 */
/**
 * `gateTicketByHumanValve` 的 action 值并集(唯一一份)。`auto-evolve.mjs` 拿它拼
 * `valve-${action}` 动作串,空转阶梯的覆盖锁按这一份展开对账 —— 新增一个 action 而忘了
 * 在阶梯里分档,锁当场判红。
 */
export const VALVE_ACTIONS = Object.freeze(['allow', 'block', 'observe-stop', 'unjudged'])

/**
 * `preflightSessionRunner` 的 state 值并集(唯一一份)。`auto-evolve.mjs` 用它拼
 * `runner-preflight-${state}` 轮级留痕串,覆盖锁按这一份展开对账。
 */
export const PREFLIGHT_STATES = Object.freeze([
  'ready',
  'template-empty',
  'missing',
  'undetermined',
])

export function gateTicketByHumanValve({ ticketText, mode, valveListText, now = new Date() } = {}) {
  if (!VALVE_MODES.includes(mode)) {
    return {
      action: 'unjudged',
      ruleId: null,
      reason: `humanValveMode 取值非法(${JSON.stringify(mode)})⇒ 不猜档(合法值 ${VALVE_MODES.join('|')})`,
    }
  }
  let rules
  try {
    rules = parseValveList(valveListText).rules
  } catch (e) {
    return {
      action: 'unjudged',
      ruleId: null,
      reason: `人工阀清单取不到或形状坏(${e instanceof HumanValveDataError ? e.message : String(e?.message ?? e)})⇒ 未判定`,
    }
  }
  let verdict
  try {
    verdict = classifyAction(String(ticketText ?? ''), { rules, now })
  } catch (e) {
    return {
      action: 'unjudged',
      ruleId: null,
      reason: `分类器拒绝判定(${e?.message ?? e})⇒ 未判定`,
    }
  }
  const stop = verdict.bucket === BUCKETS.STOP_FOR_HUMAN
  if (!stop) return { action: 'allow', ruleId: verdict.ruleId, reason: verdict.reason }
  return {
    action: mode === 'enforce' ? 'block' : 'observe-stop',
    ruleId: verdict.ruleId,
    reason: verdict.reason,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
