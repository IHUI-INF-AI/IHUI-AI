// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 判定面取材的共用底层(2026-09-25 立)。
 *
 * 为什么要有这一层:守门 70/77/83/91/94/98/100/101 全都收敛到同一口径 ——
 * 「全量判 **HEAD blob**、`--staged` 判**索引 blob**、`--worktree` 只作人工逃生舱」。
 * 但实现此前一人一份(94 / 101 / 91 各写过一个 `makeFaceReader`),而**易错的部分恰好是同一批**:
 *
 *   1. git 二进制必须是**绝对路径**。GUI 宿主 / LocalSystem 服务账户的 PATH 与交互终端不通
 *      (AGENTS §5b"git 调用不得依赖环境")。实测三格里只有一格当初写对了,
 *      守门 80 只查 `timeout` 不查裸 `'git'`,所以这条**没有任何门会红** —— 只能靠单一实现兜住。
 *   2. `cat-file --batch` 的 `stdio[0]` 必须是 `pipe`。设成 `'ignore'` 会让 git 读到空输入,
 *      于是每个 rev 都"取不到"—— 一个环境问题伪装成业务结论(守门 101 真仓自验时踩过)。
 *   3. 逐文件派生 git 在真仓是上千次进程创建(§5b fork 风暴同型),所以必须**一次 batch 读完一批**,
 *      且 `read()` 遇到未预取的路径要**抛**而不是偷偷补一次派生 —— 否则退化被掩盖成正常。
 *   4. 仓库根比较要先穿 junction。本机 DevEnv 系改道(§26)使同一目录有两个字面写法,
 *      只比 `path.resolve` 会把正常仓判成"基准错位"。
 *   5. `maxBuffer` 必须给足:真仓语言包单文件已实测 1,080,001 字节,默认 1MB 会被截成"读不出/仓库坏了"。
 *
 * 本层**只提供原语**,不规定各门的对外 API(94 要 `{relPath,lang}`、101 要 `has/listDir`、
 * 91 要 `.tsx` 枚举)—— 强行统一对外形状会让三门的镜像测试一起改语义,那是重构事故不是收口。
 */

import { sleepSync } from './script-utils.mjs'
export { sleepSync }
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import {
  appendFileSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { resolveGitBin } from './gitdir.mjs'
import {
  GATE_FACE_ENV,
  assertGateBodyProvenance,
  declaredFaceFromRegistry,
  findRepoRoot,
  parseFaceFromArgv,
} from './gate-body-provenance.mjs'

export const FACES = ['staged', 'head', 'worktree']

export const FACE_LABEL = {
  staged: '索引 blob(git show :<path>)',
  head: 'HEAD blob(git show HEAD:<path>)',
  worktree: '工作树(磁盘)',
}

/** 各面的"为什么"。写进结论行,免得下一个人把某一面当成偷懒。 */
export const FACE_NOTE = {
  staged: '盘上随后改对不算修好:提交进去的仍是索引这一份',
  head: '不判滞后的共享工作树(与守门 70/77/83/98 同口径)',
  worktree: '人工排查逃生舱:盘上内容可能属于并行会话的半编辑态,不得作为提交门禁',
}

/** 判据取不到输入时抛它 —— 调用方折成 exit 2「无法判定」,既不冒红也绝不记绿。 */
export class Undetermined extends Error {}

const GIT = resolveGitBin() || 'git'
// 临时可经环境变量抬高(不改默认值;仅 IHUI-AI 收敛遇多会话争锁时由调用方设高,跑完即还原)
const GIT_TIMEOUT = Number(process.env.IHUI_GIT_TIMEOUT_MS) || 60000
const BATCH_TIMEOUT = Number(process.env.IHUI_BATCH_TIMEOUT_MS) || 120000

/**
 * AGENTS §5b:派生 git 子进程必须 `windowsHide`(Windows 不弹控制台窗口)+ 有界 `timeout`
 * (不无限挂起)。本函数是**唯一出口**:镜像测试按接口钉死,实现从 `execFileSync` 换成
 * `gitRaw` 也不允许字段失守。非法/缺失 timeout 一律回落默认值,绝不把护栏关成 0(无界)。
 */
export function gitProcessGuards({ timeout } = {}) {
  const n = Number(timeout)
  return Object.freeze({
    windowsHide: true,
    timeout: Number.isFinite(n) && n > 0 ? n : GIT_TIMEOUT,
  })
}
/** 64MB:真仓单文件最大已实测 >1MB,默认 1MB 会把大 blob 截成"取不到" */
// 2026-12-06:64MB→256MB。撞顶抛 ENOBUFS 时 e.status 为 undefined,调用方会把
// "输出太大"误读成"git 出错/未判定" —— 与巡检那笔同一族病。
const GIT_MAX_BUFFER = 256 << 20
/**
 * 每块最多 2500 个规格 —— 这只是**条数**护栏(防止一批几千个小文件挤成一次巨大派生),
 * 真正防溢出的是下面的字节预算。依据是实测而不是估算:2026-09-25 按 500 条/块切分时第 4 块仍
 * `ENOBUFS` —— 那 500 个 blob 恰好都是大文件,合计超过默认 64MB。候选集里有什么,取材层预料不了,
 * 所以块大小必须由字节说话,条数只当上限。
 *
 * 2026-10-12 提速:500 → 2500(与字节预算同向放宽)。10296 个候选时旧值切出 21 块,
 * 每块一次子进程,Windows 上 git 启动 + 管道往返合计吃掉 ~8s;放宽后同一批切 3 块。
 * 防溢出语义**没有放松**:超预算的老路径(按字节切、单条巨型自成一块、ENOBUFS 抛错)原样保留。
 */
const CAT_BATCH_CHUNK = 2500
/**
 * 小集直取的上限(2026-11-12 立;逃生舱 `IHUI_FACE_SMALL_DIRECT=0` 与
 * `IHUI_FACE_OID_DIRECT=0` / `IHUI_FACE_SPEC_FASTPATH=0` 同口径,排障/对照用)。
 *
 * 实测(A/B 交错 5 轮,本机):2 条规格走原链(`catBatchSizesByOid` 问一次 size + 一次读块)
 * = 767~1054ms;同 2 条规格直送一次 `cat-file --batch` = 393~530ms。多出来的那次派生只服务
 * "按字节切块",可 2~4 条规格根本切不出两块(单块 48MB / 2500 条的护栏都在天上)。
 * 规格数 == 1 时原链本就不问 size(已是一次派生),故直取只接管 2..本值条;更大一批的
 * 折 oid 与字节切块仍是正路(14,963 规格那次优化治的就是大集,不是小集)。
 */
const SMALL_DIRECT_SPECS = 4

/**
 * 显式临时绕开代理(2026-10-26 立;`--no-proxy` 旗标的取值)。
 * 立因:AGENTS §0.8「文档不得写跑不通的出路」——当天给的出路是"手打 `git -c http.proxy= …`",
 * 而收敛器/推送守卫**不吃**这个参数,人照着敲只会再撞一次。这里给一条真跑得通的通道:
 * 调用方设 `process.env.IHUI_GIT_NO_PROXY='1'`(或由 `--no-proxy` 旗标置上)⇒ 本层所有
 * **网络动词**第一趟就带摘代理配置(仍然只碰网络动词、不改任何持久配置、不碰代理客户端)。
 * ⚠️ 这是**单次进程内的临时绕过**,不是"把代理关掉"的开关 —— 长期修法仍是恢复代理节点或由机主改配置。
 * (刻意**不**在此处引用 GIT_EGRESS_DIRECT_ARGS:那个常数在下面才定义,顶层引用会踩 TDZ。)
 */
export function isForceDirect() {
  return process.env.IHUI_GIT_NO_PROXY === '1'
}
/**
 * 单块累计字节预算:必须小于默认 64MB,留出一条巨型 blob 也装得下的余量。
 * 2026-10-12:16MB → 48MB。单块 maxBuffer 取 `max(64MB, 本块字节+1MB)`(见 catBatchRaw),
 * 48MB 块落进 64MB 缓冲,余量 = 16MB ≥ 表头开销(每条 ~50B × 2500 ≈ 1.25MB)。
 */
const BATCH_BLOCK_BYTES = 48 << 20
const HASH_RE = /^([0-9a-f]{40}) blob (\d+)$/

export function gitBinary() {
  return GIT
}

// ─── 代理腿退化 ⇒ 直连兜底(2026-10-26 立;判据唯一出口,消费点只有下面的 gitRaw) ───
/**
 * 立因(本机当次实测,不是推断):仓库级 `http.proxy=http://127.0.0.1:7897`(verge-mihomo 在听),
 * 成组对照 20 次 = 20 次 `Recv failure: Connection was aborted`,而**同一条 URL 摘掉代理直连回 200**
 * ⇒ 本地 19 枚提交积压推不出去、与远端双向分叉,`push-state.json` 只留下一句"退出码 128 且无
 * 可辨认特征"(§12f:失效的表现永远是安静)。
 *
 * 为什么收在这一层而不是 git-push-guard:全仓 git 派生都从 `gitRaw` 走(converge 的 `git()`、
 * guardian 自愈轮、post-commit 推送腿、各类尺子的取材面)。只修推送那一格,fetch 当天照样在死
 * (§0.6 单一真相源:两处各写一份判据必然漂移)。
 *
 * 三条边界(缺一条就退化成"多放一次跳门"那一型,§0.10):
 *  ① 只碰**网络动词** —— `cat-file` / `rev-parse` 这类本地失败绝不补第二趟派生,
 *     否则等于把"仓库本身坏了"洗成"第二次也失败"。
 *  ② 只在**传输形态**的错误上兜 —— 远端拒收/分支保护/竞态/钩子失败各有专档
 *     (判序在 `lib/push-attempt-triage.mjs`),这里绝不把服务器裁决换成"换个腿再试一次"。
 *  ③ **只多跑一次**,兜底仍失败就抛**第一次**的错误 —— 失效方向是多要一次定向说明(留痕),
 *     不是多放一次。特征串刻意不含 `[rejected]` 这类服务器侧用语。
 *
 * 零持久改动:不碰机主的 git 配置、不碰代理客户端,只在**这一趟派生**用 `-c http.proxy=` 覆盖
 * (argv 传空值合法;env 传空值在 Windows 会被吃掉 —— 当天实测)。
 */
export const GIT_EGRESS_NETWORK_VERBS = Object.freeze([
  'fetch',
  'pull',
  'push',
  'ls-remote',
  'clone',
  'fetch-pack',
  'archive',
])

/** 摘代理重跑时注入的配置串(与 gitRaw 前置的 safe.directory 并列,git 多 -c 累积)。 */
export const GIT_EGRESS_DIRECT_ARGS = Object.freeze(['-c', 'http.proxy=', '-c', 'https.proxy='])

/**
 * 传输形态特征串:逐条取自 git/curl 对"连不上/链路被切"的原话形态,含本机当天实测的
 * `Recv failure: Connection was aborted` 与 `unable to access`。**不含**服务器裁决用语。
 */
export const GIT_EGRESS_TRANSPORT_RE =
  /(recv failure|send failure|connection was aborted|could not connect|failed to connect|connection reset by peer|connection timed out|tls connect error|ssl connection|empty reply from server|proxy (?:auth|unreachable)|unable to access)/i

/**
 * "网络形状"的统一判据(2026-10-26 第二次实测补):
 *  - 快速失败:回显是传输形态 ∧ 退出码 128;
 *  - **挂死到超时**:`status` 为 null / code=ETIMEDOUT 且**没有任何回显**(当天实测 `--no-proxy`
 *    第一趟 200s 零输出被 timeout 杀掉)—— 这一型过去既不换腿也不留痕,把失效做成了安静(§12f)。
 * 只认这两型;服务器裁决(403/GH006/`[rejected]`)与"仓库坏了"(`not a git repository`)仍落 false。
 */
export function isTransportEgress({ errText = '', status = null, timedOut = false } = {}) {
  if (timedOut) return true
  if (status !== 128) return false
  return GIT_EGRESS_TRANSPORT_RE.test(errText)
}

/**
 * 纯判据(零 IO,便于镜像测试逐格钉):这一趟该不该**换腿**重跑。
 * 两个方向共用同一把尺子(缺对称格就是"只兜一个方向"的偏判):
 *  - 第一趟走的是代理 ⇒ 失败时换**直连**(`useDirectArgs: true`,即摘代理);
 *  - 第一趟走的是直连(`--no-proxy`,或调用方自己带了摘代理参数)⇒ 失败时换回**代理腿**
 *    (`useDirectArgs: false`) —— 2026-10-26 实测:显式绕过后若只剩代理腿能用,不兜这一格
 *    就把"我明明有腿"判成"无法判定远端位置",收敛器整轮白跑。
 * @param {{verb?:string, errText?:string, status?:number|null, proxyUrl?:string,
 *          alreadyDirect?:boolean, usedDirect?:boolean, timedOut?:boolean, attempt?:number}}
 * @returns {{apply:boolean, why:string, useDirectArgs:boolean}}
 */
export function egressFallbackPlan({
  verb = '',
  errText = '',
  status = null,
  proxyUrl = '',
  alreadyDirect = false,
  usedDirect = false,
  timedOut = false,
  attempt = 0,
} = {}) {
  if (!GIT_EGRESS_NETWORK_VERBS.includes(verb)) {
    return {
      apply: false,
      why: `动词 ${verb || '(空)'} 不碰网络 ⇒ 不补第二趟`,
      useDirectArgs: false,
    }
  }
  if (attempt > 0) {
    return {
      apply: false,
      why: '兜底只多跑一次 ⇒ 第二次仍失败就如实上报,不得连环换腿',
      useDirectArgs: usedDirect,
    }
  }
  const proxy = String(proxyUrl ?? '').trim()
  // 网络形状只有一个口径(见 isTransportEgress):快速失败(128+传输回显)与挂死到超时同罪。
  const networkShaped = isTransportEgress({ errText, status, timedOut })
  // ── 方向 A:失败的那一趟走的是直连 ⇒ 唯一可换的腿是代理 ──
  if (usedDirect || alreadyDirect) {
    if (!networkShaped) {
      return {
        apply: false,
        why: `退出码 ${String(status)} 且回显既非传输形态也非挂死 ⇒ 交既有分档处理`,
        useDirectArgs: true,
      }
    }
    if (!proxy) {
      return {
        apply: false,
        why: '直连这趟已失败,而仓内没配 http.proxy ⇒ 没有另一条腿可换,失败就是失败',
        useDirectArgs: true,
      }
    }
    return {
      apply: true,
      why: `直连腿不通(第一趟已走直连),而仓内配了代理 ${proxy} ⇒ 换回代理腿重跑一次`,
      useDirectArgs: false,
    }
  }

  // ── 方向 B:失败的那一趟走的是代理 ⇒ 唯一可换的腿是直连 ──
  if (!proxy) {
    return {
      apply: false,
      why: '没配 http.proxy ⇒ 不存在"退化腿"可摘,失败就是失败',
      useDirectArgs: false,
    }
  }
  if (!networkShaped) {
    return {
      apply: false,
      why: `退出码 ${String(status)} 且回显既非传输形态也非挂死 ⇒ 交既有分档(拒收/策略/竞态/钩子)处理`,
      useDirectArgs: false,
    }
  }
  return {
    apply: true,
    why: `配了代理 ${proxy} 且回显是网络失败形态 ⇒ 摘代理直连重跑一次`,
    useDirectArgs: true,
  }
}

/** 该 root 生效中的 http.proxy(每进程缓存一次;读不到 ⇒ 空串 ⇒ 不兜,绝不猜)。 */
const egressProxyCache = new Map()
export function proxyConfiguredFor(root) {
  if (egressProxyCache.has(root)) return egressProxyCache.get(root)
  let value = ''
  try {
    value = String(
      batchExecFileSync(
        GIT,
        ['-c', 'safe.directory=*', '-C', root, 'config', '--get', 'http.proxy'],
        {
          cwd: root,
          encoding: 'utf8',
          windowsHide: true,
          timeout: 10000,
          maxBuffer: 1 << 20,
          stdio: ['ignore', 'pipe', 'pipe'],
        },
      ),
    ).trim()
  } catch {
    value = ''
  }
  egressProxyCache.set(root, value)
  return value
}

/** 留痕存活期(天)。超窗按行首 ISO 时刻裁;裁掉的条数写回同一本账,**不往 stdout/stderr 打** ——
 *  本层被全仓几百把尺子共用,守门按 stdout/stderr 做逐字基线比对,漏一行就是把诊断混进判定里。 */
export const EGRESS_LEDGER_KEEP_DAYS = 30

/**
 * 退化留痕的存活期(§0.7「豁免会到期」同一纪律,日志也一样:只增不减的账本迟早没人看)。
 * 30 天足够覆盖一次"代理腿抖动 ↔ 直连兜底"的归因窗口;超窗行按 ISO 前缀裁掉。
 * 刻意**只裁带合法 ISO 时刻的行**:解析不出时刻 ⇒ 保留(失效方向是多留,不是静默删证据)。
 * @param {string} text 整份日志文本
 * @param {{nowMs?:number, keepDays?:number}} [opts]
 * @returns {{text:string, kept:number, dropped:number}}
 */
export function pruneEgressLedger(
  text,
  { nowMs = Date.now(), keepDays = EGRESS_LEDGER_KEEP_DAYS } = {},
) {
  const cutoff = nowMs - keepDays * 86400_000
  const lines = String(text ?? '').split('\n')
  const kept = []
  let dropped = 0
  for (const line of lines) {
    if (!line) continue
    // ⚠️ 时刻取「行首到第一个制表符」这一段:写成 slice(0, slice(0,i)) 会把字符串当长度传进去
    //    ⇒ 恒 NaN ⇒ 老化形同虚设(镜像测试 ⑤ 正是钉这一格的,别顺手"优化"回去)
    const tab = line.indexOf('\t')
    const stamp = tab > 0 ? line.slice(0, tab) : line.slice(0, 24)
    const ts = Date.parse(stamp)
    if (Number.isFinite(ts) && ts < cutoff) {
      dropped += 1
      continue
    }
    kept.push(line)
  }
  return { text: kept.length ? `${kept.join('\n')}\n` : '', kept: kept.length, dropped }
}

/** 退化留痕:兜住了也要看得见(写不动不影响判定,只回 null)。 */
function noteEgressDegradation({ root, verb, plan, ok }) {
  try {
    const file = path.join(root, '.ihui-agent', 'state', 'git-egress-degradation.log')
    mkdirSync(path.dirname(file), { recursive: true })
    appendFileSync(
      file,
      `${new Date().toISOString()}\tverb=${verb}\tfallback=${ok ? 'recovered' : 'both-failed'}\t依据=${plan?.why ?? '(无)'}\n`,
      'utf8',
    )
    // 超窗老化:每次写入顺手裁,不做第二次调度器(本文件的教训:关键自愈别挂到会自己消失的东西上)。
    // 被裁条数必须报名 —— 静默丢行等于"账本看起来一直完整"。
    const raw = readFileSync(file, 'utf8')
    const pruned = pruneEgressLedger(raw)
    if (pruned.dropped > 0) {
      // 被裁条数**写进账本自己**(不 print):本层被全仓几百把尺子共用,任何一行 stdout/stderr
      // 都会混进守门的逐字基线比对(§12f:失效的表现永远是安静 —— 但治它不能靠制造噪声)。
      // marker 行本身带合法 ISO 时刻 ⇒ 30 天后照样老化,账本不会长歪。
      writeFileSync(
        file,
        `${pruned.text}${new Date().toISOString()}\tcad=prune\tdropped=${pruned.dropped}\tkept=${pruned.kept}\tkeepDays=${EGRESS_LEDGER_KEEP_DAYS}\n`,
        'utf8',
      )
    }
    return file
  } catch {
    return null
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 并发档一过性取材失败的**串行退避重试**(2026-10-27 立,守门 84/107/117/243 同批次红的
// 清偿)。立因(现读 `gates-progress.log` 实证,不是推断):同一道门在同一批里 pass 与 fail
// 交替出现且耗时跨两个数量级(84:509ms pass ↔ 228285ms fail;117:108692ms pass ↔
// 142553ms fail;243:72179ms pass ↔ 259137ms fail;107 亦在 16:28:18 与 84/117 同刻整排 fail)
// ⇒ 形状是"并发抢不到派生/IO 资源"的一过性失败,而单跑复验全绿。门体把这种失败读成违规
// 判红,按 §12e/§12f 那正是会逼人 `--no-verify` 的形状。
//
// 三条边界(与既有 egress 换腿同一条纪律,缺一条就退化成"多放一次跳门"):
//  ① **只重试只读动词**(下表)。写动词(add/commit/checkout/reset/update-index/…)绝不重跑 ——
//     重跑一次写操作等于把"可能已落了一半"的状态再写一遍。
//  ② **不碰网络动词**:那一族已有 `egressFallbackPlan` 的换腿通道,再加重试就是两条兜底叠床架屋。
//  ③ **只认一过性形态**:超时被杀(ETIMEDOUT)、派生面 EBUSY、以及"无退出码+无信号+无回显"
//     (并发下 git 连启动都没启动完那一型)。git 自己给的结论(如 status 128 + `fatal:`)照旧
//     一次就抛 —— 那是真失败,重试只是把同一个错多付一次。
//  ④ **只多跑两次**,仍失败就抛**第一次**的错误(失效方向是如实报第一次失败,不是"再多放一次")。
// ─────────────────────────────────────────────────────────────────────────────
export const GIT_RETRY_READ_VERBS = Object.freeze([
  'log',
  'show',
  'cat-file',
  'ls-tree',
  'ls-files',
  'rev-parse',
  'diff',
  'hash-object',
  'for-each-ref',
  'show-ref',
  'grep',
  'merge-base',
  'status',
])
export const GIT_RETRY_MAX_ATTEMPTS = 2
/** 退避:150ms → 450ms(串行退避,不并发重跑 —— 并发重跑只会把抢资源那一型再撞一次) */
export const GIT_RETRY_BACKOFF_MS = Object.freeze([150, 450])

/** 同步退避(取材面全是 sync 派生,不能用 await)。写不动/不支持则立即返回,不因此改判定。 */

/**
 * 纯判据(零 IO,便于镜像测试逐格钉):这一趟失败该不该**串行退避重跑**。
 * @param {{verb?:string, code?:string|null, status?:number|null, signal?:string|null,
 *          stderrText?:string, attempt?:number, maxAttempts?:number}} p
 * @returns {{apply:boolean, why:string, delayMs:number}}
 */
export function gitRetryPlan({
  verb = '',
  code = null,
  status = null,
  signal = null,
  stderrText = '',
  attempt = 0,
  maxAttempts = GIT_RETRY_MAX_ATTEMPTS,
} = {}) {
  if (!GIT_RETRY_READ_VERBS.includes(verb))
    return {
      apply: false,
      why: `动词 ${verb || '(空)'} 不在只读重试表 ⇒ 不重跑(写动词/网络动词绝不多跑一次)`,
      delayMs: 0,
    }
  if (attempt >= maxAttempts)
    return { apply: false, why: `已重试 ${attempt}/${maxAttempts} 次仍失败 ⇒ 如实上报`, delayMs: 0 }
  const timedOut = code === 'ETIMEDOUT' || /ETIMEDOUT/i.test(String(code ?? ''))
  const spawnBusy = code === 'EBUSY'
  // 无退出码 + 无信号 + 无回显 = 派生面连 git 都没跑完(并发下 `git log` 无输出那一型)。
  const noVerdict = status === null && signal === null && String(stderrText ?? '').trim() === ''
  if (!timedOut && !spawnBusy && !noVerdict)
    return {
      apply: false,
      why: `退出码 ${String(status)} 且 git 有回显 ⇒ 这是 git 的结论/真失败,不是一过性`,
      delayMs: 0,
    }
  const shape = timedOut ? '超时被杀' : spawnBusy ? '派生面 EBUSY' : '无退出码无回显'
  return {
    apply: true,
    why: `${shape} ⇒ 串行退避重跑(第 ${attempt + 1}/${maxAttempts} 次)`,
    delayMs: GIT_RETRY_BACKOFF_MS[Math.min(attempt, GIT_RETRY_BACKOFF_MS.length - 1)],
  }
}

/**
 * 统一 git 派生:绝对路径 + safe.directory + quotepath(中文路径)+ windowsHide + 数字 timeout
 * + **显式 stdio**。
 *
 * ⚠️ stdio 必须显式接管:`execFileSync` 默认把子进程 stderr **直接透到父进程 stderr**
 * (实测:空仓里 `rev-parse --verify HEAD` 漏出 32 字节 `fatal: Needed a single revision`)。
 * 守门靠 stdout/stderr 做逐字基线比对与归因取证,漏一行就把"取数失败"混进判定输出里 ——
 * 而错误文本本来已在 `e.stderr` 内、由 gitErrText 收进 Undetermined 消息,不需要它再漏一遍。
 *
 * 外层只负责**一过性失败的串行退避重试**(判据与边界见 `gitRetryPlan`);单趟派生的全部
 * 语义(stdio 两态、egress 换腿、Undetermined 抛出)仍住在 `gitRawOnce`,逐字未改。
 */
export function gitRaw(args, root, opts = {}) {
  const maxAttempts = opts.retryMax ?? GIT_RETRY_MAX_ATTEMPTS
  let first = null
  let retryNote = ''
  for (let attempt = 0; ; attempt++) {
    try {
      return gitRawOnce(args, root, opts)
    } catch (e) {
      if (attempt === 0) first = e
      const errStatus = typeof e?.status === 'number' ? e.status : null
      const errSignal = e?.signal ?? null
      const plan = gitRetryPlan({
        verb: String(args[0] ?? ''),
        code: e?.code ?? null,
        status: errStatus,
        signal: errSignal,
        stderrText: e?.stderr === undefined || e?.stderr === null ? '' : String(e.stderr),
        attempt,
        maxAttempts,
      })
      if (!plan.apply) {
        // 重试过但没救回来 ⇒ 把"试过几次、为什么不算数"并进第一次错误的话里(§0.3 未判定
        // 必须点名原因:只报一句 `git log 失败` 看不出这是重试两趟后的结论)。只增诊断,
        // 不改判定 —— 仍抛**第一次**的错误,失效方向是如实报第一次失败,不是"再多放一次"。
        if (retryNote && first && !first.retryNote) {
          first.retryNote = retryNote
          first.message = `${first.message}(已${retryNote}仍失败)`
        }
        throw first ?? e
      }
      retryNote = plan.why
      sleepSync(plan.delayMs)
    }
  }
}

/** `gitRaw` 的单趟实现(原 `gitRaw` 函数体逐字搬入,判定语义一字未改)。 */
function gitRawOnce(args, root, opts = {}) {
  // stdio[0] 分两态:不带 input 时 'ignore'(继承会挂),带 input 时**必须** 'pipe' ——
  // 这正是 `cat-file --batch` / `hash-object --stdin-paths` 那一族的老陷阱:stdio[0] 设成
  // 'ignore' 时喂进去的清单被丢弃,而 git 不报错,只是"每个对象都取不到"。
  // 两态都写死,不给调用方留"顺手删掉 stdio"的空间。
  const stdio = opts.input === undefined ? ['ignore', 'pipe', 'pipe'] : ['pipe', 'pipe', 'pipe']
  /**
   * binary 档的 encoding 必须是 **`null`** 而不是 `'buffer'`(2026-11-10 实测,门 30a 触发)。
   *
   * `encoding:'buffer'` 在**不带 input** 时确实返回 Buffer(Node v22 实测),所以本仓 5 处既有
   * 调用方(check-ps1-bom / check-live-doc-duplicates / dedupe-live-doc / git-sync-converge /
   * guardian-gate-cache)都没暴露问题 —— 它们全都不带 input。
   * 但 `execFileSync` 在 `input !== undefined` 时会把 `encoding` 用作**输入编码**
   * (`Buffer.from(input, encoding)`)⇒ `'buffer'` 不是合法编码 ⇒ 抛
   * `Unknown encoding: buffer`,而且该错误无退出码无回显,`gitRetryPlan` 会把它当"可重试"
   * 串行重跑一遍再失败,最终话术变成"git log 失败"(完全看不出是 encoding 的问题)。
   *
   * `null` 两态都成立:`execFileSync` 见 `encoding:null` 一律返回 Buffer,且不参与 input 编码。
   * 同时把 binary 档的 input 预先转成 Buffer(双保险:即使某个 Node 版本仍按 encoding 编 input,
   * Buffer 输入也不需要编码)。
   */
  const binaryInput =
    opts.binary && opts.input !== undefined && opts.input !== null && !Buffer.isBuffer(opts.input)
      ? Buffer.from(String(opts.input), 'utf8')
      : opts.input
  // 显式绕过(调用方 `--no-proxy` / `IHUI_GIT_NO_PROXY=1`)时**第一趟就直连**:
  // 代理腿已确认死的情况下,再让它先烧一次 21s 超时纯属浪费(guardian 巡检轮当天实测每轮都付这笔)。
  const forceDirect = Boolean(opts.forceDirect) || isForceDirect()
  const runOnce = (extraArgs) =>
    batchExecFileSync(
      GIT,
      ['-c', 'safe.directory=*', '-c', 'core.quotepath=false', ...extraArgs, '-C', root, ...args],
      {
        cwd: root,
        encoding: opts.binary ? null : 'utf8',
        ...gitProcessGuards({ timeout: opts.timeout }),
        maxBuffer: opts.maxBuffer ?? GIT_MAX_BUFFER,
        stdio,
        // 2026-11-10:binary 档的 input 转 Buffer,避免 `encoding` 参与输入编码(见上方长注释)。
        ...(opts.input === undefined ? {} : { input: binaryInput }),
      },
    )
  try {
    return runOnce(forceDirect ? GIT_EGRESS_DIRECT_ARGS : [])
  } catch (e) {
    /**
     * ENOENT 有两种成因,Node 的文本只点名**二进制**("spawnSync <git.exe> ENOENT"),
     * 而另一一种是 `cwd` / `-C` 指向的目录不存在 —— 实测把 `runAudit(repoRoot, face)` 的参数序
     * 写反就得到同一句,于是排查方向被整个带去"IDE 自带 git 被升级烂掉了"。两种都点名,
     * 只改可诊断性,不改判定(仍然抛 Undetermined,不会因此少判一次)。
     */
    // ── 网络腿退化 ⇒ 换腿重跑一次(判据与三条边界见 egressFallbackPlan 的头注) ──
    // 第一趟走的是直连(forceDirect / 调用方自带摘代理)⇒ 这趟要换回代理腿;反之换直连。
    // timedOut:挂死到超时没有退出码也没有回显,必须同样算"网络形状"(2026-10-26 实测 200s 零输出)。
    const egressErrText = gitErrText(e)
    const egressStatus = typeof e?.status === 'number' ? e.status : null
    const timedOut =
      e?.code === 'ETIMEDOUT' || /ETIMEDOUT/i.test(String(e?.message ?? '')) || !egressErrText
    const firstTriedDirect = forceDirect || args.includes('http.proxy=')
    const plan = egressFallbackPlan({
      verb: String(args[0] ?? ''),
      errText: egressErrText,
      status: egressStatus,
      timedOut,
      proxyUrl: proxyConfiguredFor(root),
      alreadyDirect: firstTriedDirect,
      usedDirect: firstTriedDirect,
      attempt: opts.egressAttempt ?? 0,
    })
    if (plan.apply) {
      try {
        const out = runOnce(plan.useDirectArgs ? GIT_EGRESS_DIRECT_ARGS : [])
        const log = noteEgressDegradation({ root, verb: String(args[0] ?? ''), plan, ok: true })
        if (log) e.egressNote = log
        return out
      } catch {
        // 两条腿都不通 ⇒ 落到下面,回吐**第一次**的 git 原话(失效方向是如实报第一次失败,
        // 不是"再多放一次");留痕照写,让"两条腿都断"这件事看得见。
        noteEgressDegradation({ root, verb: String(args[0] ?? ''), plan, ok: false })
      }
    } else if (
      GIT_EGRESS_NETWORK_VERBS.includes(String(args[0] ?? '')) &&
      isTransportEgress({ errText: egressErrText, status: egressStatus, timedOut })
    ) {
      // 网络形状成立但没有另一条腿可换(没配代理 / 显式绕过 / 已换过一次)⇒ 也必须留痕,不得静默。
      // ⚠️ 必须先过动词表:本地动词(`for-each-ref` 等)失败时 stderr 也可能撞出"connection reset"字样
      //    (当天实测把 `fallback=both-failed 依据=动词不碰网络` 记进了账本) —— 那是在账上造脏行。
      noteEgressDegradation({ root, verb: String(args[0] ?? ''), plan, ok: false })
    }
    const hint = e?.code === 'ENOENT' ? `(git 二进制或该 root 不可达:root=${root})` : ''
    const err = new Undetermined(`git ${args[0]} 失败: ${gitErrText(e)}${hint}`)
    // **退出码必须带上来**:`git grep` 无命中、`git diff --quiet` 无差异这类是 git 的正常非零结论,
    // 调用方要能区分"git 说没有"与"git 没跑成"。只给一句错误文本会逼调用方去 parse 自己的异常消息
    // (把结论建立在字符串上),而 e.status 是 Node 直接给的机器事实。
    if (typeof e?.status === 'number') err.status = e.status
    // 兜底为什么没生效,原样带在异常上:问责时不用重新猜(只增诊断,不改任何判定)。
    err.egressPlan = plan
    throw err
  }
}

/**
 * 一次 `cat-file --batch-check` 问一批对象的存在性(只回 sha/type/size,不回内容)。
 * 与 `catBatch` 同族的陷阱,所以在同一处收口:rev 清单靠 `stdio[0]='pipe'` 喂进去、
 * maxBuffer 给足、windowsHide、数字 timeout。
 * @returns {{missing:Set<string>, total:number}} 读不到的行一律不计 missing(宁漏不误伤推送)
 */
export function catBatchCheck(root, oids) {
  const list = [...new Set(oids)].filter((s) => /^[0-9a-f]{7,40}$/i.test(s))
  if (list.length === 0) return { missing: new Set(), total: 0 }
  let out
  try {
    out = batchExecFileSync(
      GIT,
      ['-c', 'safe.directory=*', '-C', root, 'cat-file', '--batch-check'],
      {
        input: Buffer.from(list.join('\n') + '\n', 'utf8'),
        encoding: 'utf8',
        windowsHide: true,
        maxBuffer: GIT_MAX_BUFFER,
        timeout: BATCH_TIMEOUT,
        stdio: ['pipe', 'pipe', 'pipe'],
      },
    )
  } catch (e) {
    throw new Undetermined(
      `git cat-file --batch-check 失败(${list.length} 个对象): ${gitErrText(e)}`,
    )
  }
  const missing = new Set()
  for (const line of String(out).split(/\r?\n/)) {
    if (!/\bmissing\b/.test(line)) continue
    const head = line.split(' ')[0]
    if (head) missing.add(head)
  }
  return { missing, total: list.length }
}

/**
 * 一次 `cat-file --batch-check` 把一批**任意对象规格**解成 oid(不是内容)。
 * 与 `catBatchCheck` 的分工:那个只答"哪些不存在"(给推送前的存活预检用),本出口答
 * "`<rev>:<path>` / `<oid>^{tree}` 各是什么 oid"(比较 blob sha 的判据要用,如守门 84)。
 * 所以本出口**不做** hex-only 过滤 —— 那会把 `<oid>^{tree}` 这类合法规格整型丢掉。
 *
 * 输出与输入**按行对齐**,所以直接按索引回填;`missing` 与空行都归 null(交调用方判"取不到")。
 *
 * `opts.env` 透传给派生层(2026-11-11):本仓是 `blob:none` 部分克隆,`--batch-check` 要回
 * type/size 就得把对象取到本地,缺失时会**真联网 lazy-fetch** —— 实测 2674 条规格 120s 一个
 * 字节都不输出(`spawnSync ... ETIMEDOUT`),把"判本地对象库"变成"等网"。调用方要离线判据时
 * 传 `{ env: { GIT_NO_LAZY_FETCH: '1' } }`,缺失即 missing ⇒ null(与 `git-refs-heal.mjs`
 * 的同名约束同源)。只透传、不改缺省:是否联网由调用方按自己的契约决定(§0.6)。
 * @returns {Map<string, string|null>}
 */
export function catBatchOids(root, specs, opts = {}) {
  const map = new Map()
  const list = [...specs]
  if (list.length === 0) return map
  let out
  try {
    out = batchExecFileSync(
      GIT,
      ['-c', 'safe.directory=*', '-C', root, 'cat-file', '--batch-check'],
      {
        cwd: root,
        input: Buffer.from(list.join('\n') + '\n', 'utf8'),
        encoding: 'utf8',
        windowsHide: true,
        maxBuffer: opts.maxBuffer ?? GIT_MAX_BUFFER,
        timeout: opts.timeout ?? BATCH_TIMEOUT,
        stdio: ['pipe', 'pipe', 'pipe'],
        ...(opts.env ? { env: opts.env } : {}),
      },
    )
  } catch (e) {
    throw new Undetermined(
      `git cat-file --batch-check 失败(${list.length} 个规格),${root} 的判定面无法取材: ${gitErrText(e)}`,
    )
  }
  const lines = String(out).split('\n')
  list.forEach((spec, i) => {
    const line = (lines[i] || '').trim()
    // `--batch-check` 对**不存在**的规格回的是 `<原规格> missing`(整行只写 missing 的是裸 oid 形态),
    // 所以两种都要归 null。只判 `=== 'missing'` 会把规格原文当成 oid 返回 —— 那是一个
    // "看起来有值、永远不相等"的第三种状态,守门 84 的旧实现正好一直处在这一状态(它比较的是
    // sha,取到规格串与取到 null 结果相同,故实测无行为差;新出口按正确的判序写)。
    if (!line || line === 'missing' || /\smissing$/.test(line)) {
      map.set(spec, null)
      return
    }
    map.set(spec, line.split(' ')[0])
  })
  return map
}

/**
 * 一次 `cat-file --batch-check=%(objectname) %(objecttype)` 问一批对象的**类型**。
 * 与 `catBatchCheck`(只答哪些不存在)和 `catBatchOids`(只答 oid)的分工:本出口答
 * "这个 sha 是 commit 还是 blob/tree"。审计类判据要区分「绑到一枚提交」与「绑到一个别的对象」,
 * 用标准 `--batch-check` 只能拿到"存在",会把 blob 误当成提交。
 *
 * 为什么必须在层里(2026-10-26):型 C 尺子把任何 `['cat-file', '--batch…']` 自拼都记成债,
 * 而每自拼一次就要重写 stdio[0]=pipe / maxBuffer / 头解析 —— 这三处本仓都真踩过(见文件头)。
 *
 * 输出与输入按行对齐;missing 行与空行归 null。key 统一小写(调用方用小写 sha 取值)。
 * @returns {Map<string, string|null>}
 */
export function catBatchTypes(root, oids) {
  const list = [...new Set(oids)]
  const map = new Map()
  if (list.length === 0) return map
  let out
  try {
    out = batchExecFileSync(
      GIT,
      [
        '-c',
        'safe.directory=*',
        '-C',
        root,
        'cat-file',
        '--batch-check=%(objectname) %(objecttype)',
      ],
      {
        cwd: root,
        input: Buffer.from(list.join('\n') + '\n', 'utf8'),
        encoding: 'utf8',
        windowsHide: true,
        maxBuffer: GIT_MAX_BUFFER,
        timeout: BATCH_TIMEOUT,
        stdio: ['pipe', 'pipe', 'pipe'],
      },
    )
  } catch (e) {
    throw new Undetermined(
      `git cat-file --batch-check 失败(${list.length} 个对象): ${gitErrText(e)}`,
    )
  }
  const lines = String(out).split('\n')
  list.forEach((spec, i) => {
    const line = (lines[i] || '').trim()
    if (!line || line === 'missing' || /\smissing$/.test(line)) {
      map.set(spec.toLowerCase(), null)
      return
    }
    const [sha, type] = line.split(/\s+/)
    map.set((sha || spec).toLowerCase(), type || null)
  })
  return map
}

export function gitErrText(e) {
  const raw = e?.stderr ?? e?.stdout ?? e?.message ?? String(e)
  const text = String(typeof raw === 'string' ? raw : Buffer.from(raw).toString('utf8')).trim()
  const first = text.split(/\r?\n/)[0]
  if (first) return first
  // 空正文 ≠「git 没说话」。超时(SIGTERM)、资源耗尽(ENOMEM/ENOBUFS)时原因住在
  // signal/code/errno 上,而 stderr 是**空字符串**(不是 nullish,`??` 不会回退)——
  // 旧写法把这一类一律折成「(git 无输出)」,2026-10-28 实测它在守护日志里堆了 145 条,
  // 把「派生 git 慢到超时」这条可整改的真因洗成了噪声。
  // 只在**没有正常退出码**时补元信息:status 有值说明 git 正常退出,那句话确实是"没输出",
  // 而 `check-staged-deletions` / `check-glyph-arrow-icon` 的零命中断言逐字依赖它。
  if (typeof e?.status === 'number') return '(git 无输出)'
  const meta = [
    e?.signal && `signal=${e.signal}`,
    e?.code && `code=${e.code}`,
    e?.errno && `errno=${e.errno}`,
    e?.message && `message=${String(e.message).split('\n')[0].slice(0, 160)}`,
  ]
    .filter(Boolean)
    .join(' ')
  return meta ? `(git 无输出;${meta})` : '(git 无输出)'
}

/**
 * EBUSY 病窗兜底(2026-10-01 立):把 `input` 写进临时文件,子进程 stdio[0] 直接指向该文件的
 * **fd**。fd 不是管道,病窗(只杀 Node 建 stdin 管道,与父 stdin 形态无关)实测不发病;病窗内
 * "stdin 管道假成功产空输出"的事故形态也一并绕开 —— 内容躺在文件里,git 读到的必然是全文。
 * 先例:`scripts/lib/agent-event-coverage.mjs` 的 `catBatchViaTempStdinFile`(矩阵 6/6 验证)。
 * 返回 spawnSync 的原始结果;**不抛** —— 由 `batchExecFileSync` 翻译成 execFileSync 的错误形状。
 */
export function spawnViaTempStdinFile(file, args, opts) {
  const tmpDir = path.join(opts.cwd ?? '.', '.ihui-agent', 'tmp')
  mkdirSync(tmpDir, { recursive: true })
  const tmp = path.join(
    tmpDir,
    `face-reader-stdin-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.txt`,
  )
  let fd = -1
  try {
    // input 缺省(不带 stdin 的派生)写空文件:fd 指向空文件与 stdio[0]='ignore' 语义等价
    //(命令不读 stdin 就无所谓),换来的是**无 input 的派生在 EBUSY 病窗同样有兜底** ——
    // 否则 writeFileSync(tmp, undefined) 会抛 TypeError,把"兜底"变成第二个故障点(2026-10-02 补)。
    writeFileSync(tmp, opts.input ?? Buffer.alloc(0))
    fd = openSync(tmp, 'r')
    const { input: _dropped, stdio: _stdio, ...rest } = opts
    return spawnSync(file, args, { ...rest, stdio: [fd, 'pipe', 'pipe'] })
  } finally {
    if (fd >= 0) {
      try {
        closeSync(fd)
      } catch {}
    }
    try {
      unlinkSync(tmp)
    } catch {}
  }
}

/**
 * Windows 派生超时后收掉整棵后代进程树(2026-12-20 立)。
 * execFileSync 的 timeout 只终止直系 git.exe;git 在 Windows 上还会派生 git-remote-https.exe、
 * 凭据助手等孙进程,它们会以孤儿身份永久滞留。实测一夜累计 1300+ 进程、可用内存被吃到 0.5GB,
 * 部署内存门被迫白等。这里按 ParentProcessId 链递归收尾(父进程已退出也能沿旧父 PID 找到子代)。
 * 非 Windows 或 PID 非法时静默跳过;收尾失败绝不影响原错误抛出。
 */
function killOrphanDescendantsWindows(rootPid) {
  const pid = Number(rootPid)
  if (process.platform !== 'win32' || !Number.isInteger(pid) || pid <= 0) return
  const psExe = path.join(
    process.env.SystemRoot || 'C:\\Windows',
    'System32',
    'WindowsPowerShell',
    'v1.0',
    'powershell.exe',
  )
  const script = [
    "$ErrorActionPreference='SilentlyContinue'",
    `$root=${pid}`,
    '$all=@(Get-CimInstance Win32_Process)',
    '$by=@{}',
    'foreach($p in $all){ if(-not $by.ContainsKey($p.ParentProcessId)){ $by[$p.ParentProcessId]=New-Object System.Collections.ArrayList }; [void]$by[$p.ParentProcessId].Add($p) }',
    '$q=New-Object System.Collections.Queue; $q.Enqueue($root); $seen=@{}',
    'while($q.Count -gt 0){ $id=[int]$q.Dequeue(); if($seen.ContainsKey($id)){continue}; $seen[$id]=1; if($by.ContainsKey($id)){ foreach($c in $by[$id]){ $q.Enqueue([int]$c.ProcessId); Stop-Process -Id $c.ProcessId -Force -ErrorAction SilentlyContinue } } }',
  ].join('\n')
  try {
    execFileSync(
      psExe,
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
      {
        stdio: 'ignore',
        timeout: 20000,
        windowsHide: true,
      },
    )
  } catch {}
}

/**
 * batch 出口的统一派生包装:**主路径仍是带 input 的 execFileSync(stdio[0]='pipe')**,
 * 形态锁判据(`scripts/tests/face-reader.test.mjs` 的 stdio[0]=pipe / input: Buffer.from( /
 * timeout / maxBuffer floor 四项)照旧在调用点逐字可见;唯一的行为变化是 —— 派生层报 **EBUSY**
 * 时,换 `spawnViaTempStdinFile` 的临时文件 fd 通道重试一次。判断条件只认 `e.code === 'EBUSY'`:
 * ENOENT(git 二进制/根不可达)、ENOBUFS(maxBuffer 命中)等其它派生故障**原样抛**,绝不把
 * 真故障吞成一次"重试过了"。
 */
export function batchExecFileSync(file, args, opts = {}) {
  // 只读派生不抢 index.lock(2026-10-13 立):git status/diff 默认会"顺手"刷新索引 stat
  // 缓存 ⇒ 需抢 index.lock。大量并行 agent 高频轮询时与彼此的 add/commit 撞锁,而提交钩子
  // (lint-staged + 守门批查,全程 ~140s)持锁窗口长 ⇒ 反复把提交打断重来(2026-10-13 实证:
  // 同一批 40 次 status,带 GIT_OPTIONAL_LOCKS=0 时锁命中 10/200 采样,不带则 101/200)。
  // 该开关只关"可选锁",add/commit/checkout 的必需锁不受影响 ⇒ 写路径语义不变;调用方仍可
  // 用 opts.env 显式覆盖(极少数确需 stat 刷新的场景)。放在收口层 = 一处改动覆盖全仓守门脚本。
  const opts2 = {
    ...opts,
    env: {
      ...process.env,
      GIT_OPTIONAL_LOCKS: '0',
      // 服务账户(LocalSystem)没有交互桌面:绝不能让 git/凭据助手停在提示上把整条链挂死
      GIT_TERMINAL_PROMPT: '0',
      GCM_INTERACTIVE: 'never',
      ...(opts.env ?? {}),
    },
  }
  try {
    return execFileSync(file, args, opts2)
  } catch (e) {
    // 超时只杀直系 git,git 在 Windows 上派生的 git-remote-https / 凭据助手会成孤儿并持续吃内存。
    // 超时后按 ParentProcessId 链收掉整棵树(2026-12-20 实测泄漏 1300+ 进程)。
    if (e?.code === 'ETIMEDOUT' || e?.signal === 'SIGTERM') killOrphanDescendantsWindows(e?.pid)
    if (e?.code !== 'EBUSY') throw e
    const r = spawnViaTempStdinFile(file, args, opts2)
    if (r.error) {
      const err = new Error(`${r.error.message} (EBUSY 兜底通道重试仍失败)`)
      err.code = r.error.code
      err.cause = r.error
      throw err
    }
    if (r.status !== 0) {
      const err = new Error(`Command failed: ${args.join(' ')}\n${String(r.stderr ?? '')}`)
      err.status = r.status
      err.signal = r.signal
      err.stdout = r.stdout
      err.stderr = r.stderr
      err.output = [r.stdout, r.stderr]
      throw err
    }
    return r.stdout
  }
}

/**
 * `batchExecFileSync` 的**异步孪生**（2026-11-20 立，守门 30a 的 fsck 全库遍历要用它）。
 *
 * 为什么要孪生而不是让门里自己 `spawn`：fsck 的故障注入夹具替掉的正是**这一层**
 * （`scripts/tests/check-commit-loss-guard-fsck-unread.test.mjs` 把本文件换成 stub，只桩
 * "fsck 那一支"）。门里另起一条派生通道就等于把那条接线锁架空 —— 那是"多一条出口"
 * 而不是"多一条通道"。所以异步只加**通道**、出口仍是这一层。
 *
 * 与同步档**逐条对齐**：同一份 env 收口（`GIT_OPTIONAL_LOCKS=0`，调用方 `opts.env` 可覆盖）、
 * 同一份 `timeout` / `maxBuffer` / `windowsHide` / `stdio` 语义（不传 stdio 时默认
 * `['ignore','pipe','pipe']`，与本环境"pipe-stdin spawn git 确定性 EBUSY"那条注一致）。
 *
 * 结局一律 **resolve** 成四元组 `{ok,status,stdout,stderr,spawnError}`，**不抛异常**：
 * "跑完了但退出码非 0"与"根本没跑成"在同步档里靠 `e.status` 区分，这里同样分开给
 * （`status` 有值 vs `spawnError` 有值 / 两者皆无 ⇒ 超时或被信号杀）。
 * 什么时候算"取不到"是**调用方判据**的事（§0.6），本层只负责如实交账。
 *
 * @param {string} file 可执行(git 绝对路径)
 * @param {string[]} args
 * @param {object} opts 同 `execFileSync` 的 cwd/env/encoding/timeout/maxBuffer/windowsHide/stdio
 * @returns {Promise<{ok:boolean,status:number|null,stdout:string,stderr:string,spawnError:any}>}
 */
export function batchExecFileAsync(file, args, opts = {}) {
  const opts2 = {
    ...opts,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', ...(opts.env ?? {}) },
  }
  const maxBuffer =
    typeof opts2.maxBuffer === 'number' && opts2.maxBuffer > 0 ? opts2.maxBuffer : 1 << 30
  return new Promise((resolve) => {
    let child = null
    let timer = null
    let settled = false
    /**
     * `binary` 档(2026-11-20 补,门 30a 的整面 raw 读数要用它):
     * 同步孪生 `batchExecFileSync` 的 binary 档返回 **Buffer**(`encoding:null`),异步档原先
     * 只会 `String(d)` 累加 —— 对 8 位字节流来说那是"解码再拼",非 UTF-8 字节会被改形,
     * 而 30a 的整面读数要按字节找 0x00 逐段解码,解码错一位就是判据错一位。
     * 所以这里按 Buffer 收集、按**字节数**判 maxBuffer(与同步档同义),出参仍是四元组。
     */
    const binary = Boolean(opts2.binary)
    const chunks = []
    let stdout = ''
    let stderr = ''
    let bytes = 0
    const outSoFar = () => (binary ? Buffer.concat(chunks) : stdout)
    const finish = (v) => {
      if (settled) return
      settled = true
      if (timer) clearTimeout(timer)
      resolve(v)
    }
    const kill = () => {
      try {
        if (child) child.kill()
      } catch {
        /* 杀不掉也照样按原结局收口 */
      }
    }
    try {
      child = spawn(file, args, {
        cwd: opts2.cwd,
        env: opts2.env,
        windowsHide: opts2.windowsHide !== false,
        stdio: opts2.stdio ?? ['ignore', 'pipe', 'pipe'],
      })
    } catch (e) {
      finish({ ok: false, status: null, stdout: '', stderr: '', spawnError: e })
      return
    }
    if (typeof opts2.timeout === 'number' && opts2.timeout > 0) {
      timer = setTimeout(() => {
        kill()
        finish({ ok: false, status: null, stdout: outSoFar(), stderr, spawnError: null })
      }, opts2.timeout)
    }
    child.stdout?.on('data', (d) => {
      if (binary) {
        const buf = Buffer.isBuffer(d) ? d : Buffer.from(String(d), 'utf8')
        chunks.push(buf)
        bytes += buf.length
      } else {
        stdout += String(d)
        // 与 execFileSync 的 maxBuffer 同义：超限即杀并判"没拿到完整读数"，不静默截断当完整。
        bytes = Buffer.byteLength(stdout, 'utf8')
      }
      if (bytes > maxBuffer) {
        kill()
        finish({ ok: false, status: null, stdout: '', stderr: 'maxBuffer 超限', spawnError: null })
      }
    })
    child.stderr?.on('data', (d) => {
      stderr += String(d)
    })
    child.on('error', (e) => finish({ ok: false, status: null, stdout: '', stderr, spawnError: e }))
    child.on('close', (code, signal) => {
      const okExit = typeof code === 'number' && code === 0 && !signal
      finish({
        ok: okExit,
        status: typeof code === 'number' ? code : null,
        stdout: outSoFar(),
        stderr,
        spawnError: null,
      })
    })
  })
}

/**
 * `cat-file --batch-check` 的**三态**头解析(纯函数,与派生分开 —— `ambiguous` 与"行序错位"两支
 * 在真仓里造不出来,只能构造证明)。
 *
 * 与 `parseBatchCheckSizes` / `catBatchOids` 的分工:那两个答"多大 / 是哪枚 oid",本出口答
 * "git 认不认得这枚规格、认成了谁",所以它必须分得出**三态**而不是两态:
 *  - `resolvable` —— git 回显了全量 oid,且它以输入为前缀(缩写被展开);
 *  - `unresolvable` —— git 明说 missing,且**同时回显输入原样**(否则是行序错位);
 *  - `undetermined` —— `ambiguous`(缩写撞号,git 自己认不出指哪个对象)、前缀对不上、行数为 0。
 * 后两态里 `undetermined` **绝不并进 `unresolvable`**:把"没判"写成"判过了"是本仓最高频的失效型,
 * 而 `--batch-check` 恰好是唯一会老实告诉你"我分不清"的探测形态。
 * 行数与输入不等 ⇒ 抛 `Undetermined`(输出被截断 ≠ 对象不存在)。
 *
 * ⚠️ 解析成功那一支的判序是 **"回显的 40 hex 必须以输入为前缀"**，不是反过来的那一句。
 * 本仓曾把这条写反(把"回显以输入开头"当成失败回显)，结果是**全仓所有短 sha 都落未判定**，
 * 而账面读起来像"探测不可靠" —— 判据自己的假阴不会报错,只会让每一维都变成"没判"。
 *
 * 为什么这要把尺子住在层里而不是住在门里:守门 118 记过「管子共用不等于面共用」—— 借 `gitRaw`
 * 派生却自己重写头解析,仍是半接线;本仓 `--batch-check` 的解析此前已有三份,第四份必然漂开。
 * @returns {Map<string,'resolvable'|'unresolvable'|'undetermined'>}
 */
export function parseBatchCheckStates(stdout, specs) {
  const map = new Map()
  const lines = String(stdout)
    .split(/\r?\n/)
    .filter((l) => l !== '')
  if (lines.length !== specs.length) {
    throw new Undetermined(
      `cat-file --batch-check 输出 ${lines.length} 行 ≠ 输入 ${specs.length} 条 ⇒ 无法判定(不是"都不存在")`,
    )
  }
  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i]
    const line = lines[i]
    if (/(?:^|\s)ambiguous(?:\s|$)/.test(line)) {
      map.set(spec, 'undetermined')
    } else if (/(?:^|\s)missing(?:\s|$)/.test(line)) {
      map.set(spec, line.startsWith(spec) ? 'unresolvable' : 'undetermined')
    } else {
      const m = /^([0-9a-f]{40})[ \t]/.exec(line)
      map.set(spec, m && m[1].startsWith(spec) ? 'resolvable' : 'undetermined')
    }
  }
  return map
}

/**
 * 层内 `cat-file --batch-check` 的**唯一**派生出口(供 `catBatchStates` / `catBatchEcho` 共用)。
 *
 * 为什么不用 `gitRaw`:本层的形态锁要求**每个 batch 调用点自己看得见** stdio[0]=pipe /
 * `input: Buffer.from(` / 数字 timeout / maxBuffer 四项 —— 它防的正是"靠别处保证了"这种推理
 * (`gitRaw` 的 stdio 是按 `opts.input` 有无分两态算出来的,调用点上看不见,而 stdio[0]='ignore'
 * 喂进清单时 git **不报错**,只是每个对象都"取不到")。委派少四行,换来的是判据对整型出口失明,
 * 这笔账不划算;所以这里与三个同族出口(`catBatchCheck` / `catBatchOids` / `catBatchSizes`)同形。
 * 错误消息仍与 `gitRaw` 逐字同形(`git cat-file 失败: ` 前缀 + ENOENT 那一档补 root),
 * 因为调用方的报告把这句话原样打进"探测失败"一行,换出口不得换措辞。
 *
 * ⚠️ 四个属性必须**写成显式形态**而不是 `timeout,` 这类简写 —— 本层的形态锁按字面读它们,
 * 简写不会让锁变绿而是让锁看不见下限(实测第一次就红在这一条)。
 */
function runBatchCheck(root, input, opts = {}) {
  try {
    return batchExecFileSync(
      GIT,
      [
        '-c',
        'safe.directory=*',
        '-c',
        'core.quotepath=false',
        '-C',
        root,
        'cat-file',
        '--batch-check',
      ],
      {
        cwd: root,
        input: Buffer.from(input, 'utf8'),
        encoding: 'utf8',
        windowsHide: true,
        maxBuffer: opts.maxBuffer ?? GIT_MAX_BUFFER,
        timeout: opts.timeout ?? BATCH_TIMEOUT,
        stdio: ['pipe', 'pipe', 'pipe'],
      },
    )
  } catch (e) {
    const hint = e?.code === 'ENOENT' ? `(git 二进制或该 root 不可达:root=${root})` : ''
    const err = new Undetermined(`git cat-file 失败: ${gitErrText(e)}${hint}`)
    if (typeof e?.status === 'number') err.status = e.status
    throw err
  }
}

/**
 * 一次(分批)`cat-file --batch-check` 问完一批规格的三态存在性 —— 只问"在不在 / 认不认得",不取正文。
 * 去重与切块都在这里:输出按行对齐,一批过大时一次挂起会换成整门失明,所以宁可分块多次问。
 * 派生走层内那一个出口(`runBatchCheck`),三态解析走 `parseBatchCheckStates`。
 */
export function catBatchStates(root, specs, opts = {}) {
  const list = [...new Set(specs)]
  const status = new Map()
  const chunkSize = opts.chunkSize && opts.chunkSize > 0 ? opts.chunkSize : 400
  for (let i = 0; i < list.length; i += chunkSize) {
    const chunk = list.slice(i, i + chunkSize)
    const out = runBatchCheck(root, chunk.join('\n') + '\n', { timeout: opts.timeout })
    for (const [k, v] of parseBatchCheckStates(out, chunk)) status.set(k, v)
  }
  return status
}

/**
 * 单枚规格的 **git 原话首行**,只为报告可读,不改判据 —— 所以它**不抛**:取不到就回一句带原因的文本。
 * 失败文本与调用方自己 catch `runBatchCheck` 的异常时逐字同形(换出口不得换措辞)。
 */
export function catBatchEcho(root, spec, opts = {}) {
  try {
    const out = runBatchCheck(root, spec + '\n', { timeout: opts.timeout ?? 20_000 })
    return String(out).split(/\r?\n/)[0] || '(空)'
  } catch (e) {
    return `(探测失败:${e?.message ?? e})`
  }
}

/**
 * 把 `execFileSync` 抛出的**派生层故障**翻成可诊断的一句话(纯函数,与真实 git 分开,所以每一支都能构造)。
 *
 * 为什么必须有这一层:2026-09-25 实测,守门 99 对"以删除为主的提交"一路报 `无法取材: (git 无输出)`,
 * 现场像是 git 坏了。真因是**一次批量读 11,182 个索引 blob 超过默认 64MB**,`execFileSync` 抛
 * `ERR_CHILD_PROCESS_STDOUT_MAXBUFFER` 而 stderr 为空 —— 旧写法把 e.stderr 折成 `(git 无输出)`,
 * 于是"我自己的缓冲区太小"被表达成"git 什么都没写"。一个把自己病因说反的层,会把每个调用方
 * 都带去查错的方向(与 §5d "读不到文件被下游报成凭据失效"同族)。
 */
export function spawnCauseText(e, maxBuffer, chunkLabel) {
  const code = e?.code
  const raw = String(e?.message ?? '')
  // Node 把"子进程输出超过 maxBuffer"报成 `ENOBUFS`(并且顺手 SIGTERM 掉子进程),
  // 而**超时**报成 `ETIMEDOUT`。两者都带 signal,所以必须先按 code 分流:
  // 把缓冲区溢出误标成"派生超时",会让人去加 timeout 参数,而真实缺口在块大小上。
  if (code === 'ENOBUFS' || code === 'ERR_CHILD_PROCESS_STDOUT_MAXBUFFER' || /maxBuffer/i.test(raw))
    return (
      `单块输出超过 maxBuffer(${maxBuffer}B)——不是 git 没输出,是本层缓冲区不足(${chunkLabel});` +
      `调 opts.maxBytes / opts.maxBuffer`
    )
  if (code === 'ETIMEDOUT') return `git 派生超时(${chunkLabel},code=${code})`
  return gitErrText(e)
}

/**
 * 按**字节**装箱(纯函数,构造面即可证明,不依赖真仓大小)。
 *
 * 为什么不能只按条数分块:2026-09-25 实测 500 条/块仍会 `ENOBUFS` —— 块里挤进几个大文件就破 64MB。
 * 判据覆盖面不该由"这一批里恰好有多少大文件"决定,所以规格数与累计字节**两个上限都要守**;
 * 单条自身就超过 maxBytes 时单独成块(绝不丢弃 —— 丢了就是一道静默少扫的假绿)。
 */
export function packByBytes(specs, sizeOf, opts = {}) {
  const maxBytes = opts.maxBytes ?? BATCH_BLOCK_BYTES
  const maxCount = opts.maxCount ?? CAT_BATCH_CHUNK
  if (!Number.isFinite(maxBytes) || maxBytes < 1)
    throw new Undetermined(`maxBytes 必须是 ≥1 的整数,实得 ${String(opts.maxBytes)}`)
  if (!Number.isFinite(maxCount) || maxCount < 1)
    throw new Undetermined(`maxCount 必须是 ≥1 的整数,实得 ${String(opts.maxCount)}`)
  const blocks = []
  let cur = []
  let curBytes = 0
  for (const spec of specs) {
    const size = Math.max(0, Number(sizeOf(spec)) || 0)
    if (cur.length && (cur.length >= maxCount || curBytes + size > maxBytes)) {
      blocks.push(cur)
      cur = []
      curBytes = 0
    }
    cur.push(spec)
    curBytes += size
    if (cur.length >= maxCount || curBytes >= maxBytes) {
      blocks.push(cur)
      cur = []
      curBytes = 0
    }
  }
  if (cur.length) blocks.push(cur)
  return blocks
}

/**
 * `cat-file --batch` 的头解析(纯函数,与派生分开,这样"截断"那条分支能被构造出来测)。
 * 抽出来之前它埋在 `catBatch` 里,而截断需要"git 少写字节但不报错"这种真实管道事故才能触发 ——
 * 于是这条分支从来没有被证明过有牙。判据分支不可构造 = 判据未被验证。
 * @returns {Map<string,string|null>}
 */
export function parseBatch(out, revs) {
  const map = parseBatchBuffers(out, revs)
  for (const [k, v] of map) {
    if (v !== null) map.set(k, v.toString('utf8'))
  }
  return map
}

/**
 * parseBatch 的**字节保真**核心(G-467,2026-10-01 落地):返回 `Map<rev, Buffer|null>`,
 * 绝不 `toString('utf8')` —— `E4 B8 3F 41` 这类字节经 utf8 解码会变成 `\uFFFD?A`,
 * 偏移、字节值、"第 3 字节是 0x3F"全部销毁。"判字节/判哈希"的门(如 UTF-8 完整性)
 * 只能用本出口或 `catBatchBinary`,走 utf8 出口等于把门做瞎。
 * 判据分支与 `parseBatch` 逐字同构:截断先填满剩余 null 再抛,绝不静默少扫。
 * @returns {Map<string,Buffer|null>}
 */
export function parseBatchBuffers(out, revs) {
  const map = new Map()
  let pos = 0
  for (let i = 0; i < revs.length; i++) {
    const rev = revs[i]
    const nl = out.indexOf(0x0a, pos)
    if (nl < 0) {
      // **输出被截断 ≠ 对象不存在**。git 对每一条输入都会写一条头,所以在读完 revs 之前
      // 拿不到下一行,只可能是管道断了(maxBuffer 命中 / Windows 侧写失败)。
      // 旧写法 `set(rev,null) + break` 有两个后果:① 当前这条被当成"取不到";② **后面的 rev 根本没进 Map**,
      // 于是调用方 `.get()` 拿到 `undefined`,凡是"取不到就 continue"的判据都从此**静默少扫** ——
      // 少扫不红,是一道假绿。守门 93 早就在自己那份实现里修过这件事(注释还在),
      // 而收口成一层之后,这个正确行为必须由层统一提供,否则每道门各修一遍、各漏一遍。
      for (let k = i; k < revs.length; k++) map.set(revs[k], null)
      throw new Undetermined(
        `cat-file --batch 输出在第 ${i}/${revs.length} 个对象处截断 ⇒ 无法判定(不是"没有违规",是"没看完")`,
      )
    }
    const header = out.subarray(pos, nl).toString('utf8')
    pos = nl + 1
    const m = HASH_RE.exec(header)
    if (!m) {
      map.set(rev, null) // "<rev>:<path> missing" / "fatal: ... is unmerged"
      continue
    }
    const size = Number(m[2])
    map.set(rev, out.subarray(pos, pos + size))
    pos += size + 1
  }
  return map
}

// ─────────────────────────────────────────────────────────────────────────────
// 规格 → oid 预解析(2026-10-30 立:治"每道门都在超时边缘")
//
// 现象:门 25 连续 rc=2 ——`git cat-file --batch-check 失败(14963 个规格) … ETIMEDOUT`,
//   而同一批对象换成 blob sha 只要 7 秒级。本机实测(17,705 在册文件):
//     `HEAD:<path>` × 14,963  ⇒ **2 分 48 秒**   ← 每条规格都从根树逐级走到该路径
//     `<blob oid>`   × 17,299  ⇒ **7.2 秒**      ← 直接按 oid 查 pack
//     `git ls-tree -r -z HEAD` ⇒ **1.5 秒**      ← 一次线性枚举出全部 path→oid
//   根因是**规格形态**,不是 tag 数量、不是对象库大小(`for-each-ref` 全量仅 2.6 秒)。
//   `BATCH_TIMEOUT=120s` 恰好卡在 168s 的中位,于是同一道门时绿时红;而 rc=2 不报警,
//   跑久了所有人都当成绿的(AGENTS §0.3) —— 这比判红危险得多。
//
// 语义等价性(只许换取法,不许换判定):
//   - 路径在被审面不存在 ⇒ 映射 null,与 `HEAD:<path> missing` 同义(cat-file 对 missing
//     与 unmerged 都返回非 blob 头,`parseBatchCheckSizes` 一律归 null);
//   - 合并冲突(unmerged):`ls-files -s` 对同一路径给出多个 stage ⇒ 同样归 null;
//   - 子模块(gitlink):`ls-tree` 给的是 commit oid;cat-file 对它与对 `HEAD:sub` 都返回
//     `commit <size>`,两边都归 null,batch 读到的也是同一份 commit 正文;
//   - 非路径形态(`HEAD^{tree}` / 分支名 / 标签 / 短 sha)原样透传,一个都不猜。
//   同一 blob 被多条路径引用时**只查一次**再回填每条 spec —— 这正是 17,705→17,299 的差。
//
// 逃生舱:`IHUI_FACE_SPEC_FASTPATH=0` 强制走老路(对照测试与线上排障用);
//   规格数 < `FASTPATH_MIN_SPECS` 时不启用(小批量不值得多一次派生)。
// 解析失败 ⇒ 写一行 stderr 并**透传原 spec**,行为与改造前完全一致 —— 不引入新的失败模式。
const FASTPATH_MIN_SPECS = Number(process.env.IHUI_FACE_SPEC_FASTPATH_MIN) || 200
const OID_SPEC_RE = /^[0-9a-f]{40,64}$/
const HEAD_PATH_SPEC_RE = /^HEAD:(.+)$/s
const INDEX_PATH_SPEC_RE = /^:(.+)$/s

/** `ls-tree -r -z` 的解析:`<mode> <type> <oid>TAB<path>NUL`。路径用 indexOf 切,不按 TAB 全拆(文件名允许含 TAB)。 */
function parseZPathOidTable(out, { unmergedAsNull = false } = {}) {
  const map = new Map()
  const conflicted = new Set()
  for (const rec of String(out).split('\u0000')) {
    if (!rec) continue
    const tab = rec.indexOf('\t')
    if (tab < 0) continue
    const meta = rec.slice(0, tab).split(' ')
    const rel = rec.slice(tab + 1)
    if (meta.length < 3 || !rel) continue
    const oid = meta[2]
    if (!OID_SPEC_RE.test(oid)) continue
    if (map.has(rel)) {
      // 同一路径第二次出现 ⇒ 多 stage(合并冲突)。`:path` 在冲突态本就是 unmerged,
      // 这里必须显式置 null,不能留成"最后一条赢"。
      conflicted.add(rel)
      continue
    }
    map.set(rel, oid)
  }
  if (unmergedAsNull) for (const rel of conflicted) map.set(rel, null)
  return map
}

/**
 * `git ls-files --cached -s -z` 的解析:`<mode> <oid> <stage>TAB<path>NUL` —— 与
 * `ls-tree -r -z`(`<mode> <type> <oid>TAB<path>`)的**第三段语义不同**:索引面第三段是
 * stage 号(`0`..`3`),oid 在第二段。
 *
 * 立因(2026-10-30 实测):两种格式此前共用 `parseZPathOidTable`(取 meta[2]),于是在
 * 索引面取到的是 `"0"`,过不了 `OID_SPEC_RE` ⇒ 整张表为空 ⇒ `--staged` 面**每一枚**
 * blob 都被判"取不到"(门 47/194/221/254 全落未判定),把每枚提交逼向 `--no-verify`
 * (RP-80 的真根因;全量档走 ls-tree 所以一直是绿的,把病灶藏在了另一个面)。
 * 同路径多 stage(= 合并冲突)按 `unmergedAsNull` 置 null,与 `:path` 的 unmerged 语义一致。
 */
function parseZLsFilesTable(out, { unmergedAsNull = true } = {}) {
  const map = new Map()
  const conflicted = new Set()
  for (const rec of String(out).split('\u0000')) {
    if (!rec) continue
    const tab = rec.indexOf('\t')
    if (tab < 0) continue
    const meta = rec.slice(0, tab).split(' ')
    const rel = rec.slice(tab + 1)
    if (meta.length < 3 || !rel) continue
    const oid = meta[1]
    if (!OID_SPEC_RE.test(oid)) continue
    if (map.has(rel)) {
      conflicted.add(rel)
      continue
    }
    map.set(rel, oid)
  }
  if (unmergedAsNull) for (const rel of conflicted) map.set(rel, null)
  return map
}

/**
 * 单轮只读扫描的面快照:同一进程里 HEAD 树表只物化一次。
 * 为什么是 opt-in(`IHUI_FACE_TREE_SNAPSHOT=1`):face-reader 的镜像测试会在**同一进程**里
 * 连续造提交并移动 HEAD,默认缓存会让第二次读拿到上一棵树的 oid。门/尺子这类"一轮一面"
 * 的短命进程由调用方显式开启 —— 2026-11-07 302p 提速:六把尺各自重复跑 2~7 次全树 ls-tree,
 * 开启后每把尺只跑 1 次,读数不变(树在轮内是静止的,§0.4 同面同轮)。
 */
const headTreeSnapshot = new Map()
function headTableOf(root, timeout) {
  if (process.env.IHUI_FACE_TREE_SNAPSHOT !== '1') {
    return parseZPathOidTable(gitRaw(['ls-tree', '-r', '-z', 'HEAD'], root, { timeout }))
  }
  if (!headTreeSnapshot.has(root)) {
    headTreeSnapshot.set(
      root,
      parseZPathOidTable(gitRaw(['ls-tree', '-r', '-z', 'HEAD'], root, { timeout })),
    )
  }
  return headTreeSnapshot.get(root)
}

/**
 * 把一批 rev 规格解析成 oid。返回 `Map<spec, oid|null>`(null = 被审面上不存在)。
 * 无法离线解析的形态原样映射到自身,由 cat-file 自己去解释。
 */
export function resolveSpecOids(root, specs, opts = {}) {
  const list = [...specs]
  const result = new Map()
  const headPaths = []
  const indexPaths = []
  for (const s of list) {
    if (OID_SPEC_RE.test(s)) {
      result.set(s, s)
      continue
    }
    const hm = HEAD_PATH_SPEC_RE.exec(s)
    if (hm) {
      headPaths.push([s, hm[1]])
      continue
    }
    const im = INDEX_PATH_SPEC_RE.exec(s)
    if (im) {
      indexPaths.push([s, im[1]])
      continue
    }
    result.set(s, s)
  }
  const fastpathEnabled = process.env.IHUI_FACE_SPEC_FASTPATH !== '0'
  if (!fastpathEnabled || list.length < FASTPATH_MIN_SPECS) {
    for (const [s] of headPaths) result.set(s, s)
    for (const [s] of indexPaths) result.set(s, s)
    return result
  }
  const timeout = opts.timeout ?? BATCH_TIMEOUT
  try {
    if (headPaths.length) {
      const table = headTableOf(root, timeout)
      for (const [spec, rel] of headPaths) result.set(spec, table.has(rel) ? table.get(rel) : null)
    }
    if (indexPaths.length) {
      const out = gitRaw(['ls-files', '--cached', '-s', '-z'], root, { timeout })
      const table = parseZLsFilesTable(out, { unmergedAsNull: true })
      for (const [spec, rel] of indexPaths) result.set(spec, table.has(rel) ? table.get(rel) : null)
    }
  } catch (e) {
    // 取不到树/索引 ⇒ 退回改造前的形态,并如实点名(不静默、不折成"没有文件")
    process.stderr.write(
      `⚠ face-reader: 规格预解析失败,回退逐条 derive(${String((e && e.message) || e)
        .split('\n')[0]
        .slice(0, 160)})\n`,
    )
    for (const [s] of headPaths) result.set(s, s)
    for (const [s] of indexPaths) result.set(s, s)
  }
  return result
}

/** 把 `Map<spec, oid>` 折成「去重后的 oid 清单」+「回填表」,不丢任何 spec。 */
function foldSpecsByOid(oidOfSpec) {
  const query = []
  const seen = new Set()
  for (const [, oid] of oidOfSpec) {
    if (oid === null || oid === undefined) continue
    if (seen.has(oid)) continue
    seen.add(oid)
    query.push(oid)
  }
  return query
}

/**
 * `cat-file --batch-check` 的头解析(纯函数,与派生分开 —— "某条 missing"这一支只能构造证明)。
 * 行格式 `<oid> blob <size>`;missing / unmerged / 目录树都归 null。
 */
export function parseBatchCheckSizes(out, specs) {
  const map = new Map()
  const lines = String(out).split('\n')
  ;[...specs].forEach((spec, i) => {
    const m = /^\S+ blob (\d+)$/.exec((lines[i] || '').trim())
    map.set(spec, m ? Number(m[1]) : null)
  })
  return map
}

/** 先问一遍大小(输出只有几十字节/条),这样后面的读**按字节装箱**而不是按条数瞎切。 */
export function catBatchSizes(root, specs, opts = {}) {
  const list = [...specs]
  if (list.length === 0) return new Map()
  const oidOfSpec = resolveSpecOids(root, list, opts)
  const query = foldSpecsByOid(oidOfSpec)
  if (query.length === 0) return new Map(list.map((s) => [s, null]))
  const byOid = catBatchSizesByOid(root, query, opts, list.length)
  const out = new Map()
  for (const s of list) {
    const oid = oidOfSpec.get(s)
    out.set(s, oid === null || oid === undefined ? null : (byOid.get(oid) ?? null))
  }
  return out
}

/** 只吃 oid 的取大小实现(`catBatchSizes` 的底座;预解析后规格已折成去重 oid 集)。 */
function catBatchSizesByOid(root, oids, opts = {}, specCount = null) {
  let out
  try {
    out = batchExecFileSync(
      GIT,
      ['-c', 'safe.directory=*', '-C', root, 'cat-file', '--batch-check'],
      {
        cwd: root,
        input: Buffer.from(oids.join('\n') + '\n', 'utf8'),
        encoding: 'utf8',
        windowsHide: true,
        maxBuffer: opts.maxBuffer ?? GIT_MAX_BUFFER,
        timeout: opts.timeout ?? BATCH_TIMEOUT,
        stdio: ['pipe', 'pipe', 'pipe'],
      },
    )
  } catch (e) {
    // 报原始规格数(调用方关心的是"多少个文件没取到",不是折成多少个 oid)
    throw new Undetermined(
      `git cat-file --batch-check 失败(${specCount ?? oids.length} 个规格),${root} 的判定面无法取材: ${spawnCauseText(e, opts.maxBuffer ?? GIT_MAX_BUFFER, '取大小')}`,
    )
  }
  return parseBatchCheckSizes(out, oids)
}

/**
 * 一次读完一批对象,返回 `Map<rev, text|null>`;missing / unmerged / 非 blob 一律 null,
 * 由调用方判"取不到"(本层不代替业务结论)。
 *
 * **调用方的候选集大小从来不是本层能预料的**,所以这里按字节装箱:先用 `--batch-check`
 * 问一遍大小(输出每条约几十字节),再按 `min(opts.maxBytes, 16MB)` + 条数上限切块,
 * 每块给子进程的 maxBuffer 取 `max(调用方给的, 本块字节数 + 1MB)`。
 * 因此 ① 单条巨型 blob 仍能读出(不会被"默认值"判成取不到),② 一批几千个大文件也不会
 * 再让整门 `无法判定`。2026-09-25 立:此前不分块时,守门 99 对"以删除为主的提交"一路报
 * `(git 无输出)`,真因是 11,182 个候选 blob 超过默认 64MB,而层把 `ENOBUFS` 折成了那句话。
 * 超限/超时一律**抛**(见 `spawnCauseText`),绝不静默降级成"每个 rev 都取不到" ——
 * 那会被下游读成"没有违规",是一道假绿。
 */
export function catBatch(root, revs, opts = {}) {
  const raw = catBatchRaw(root, revs, opts)
  for (const [k, v] of raw) {
    if (v !== null) raw.set(k, v.toString('utf8'))
  }
  return raw
}

/**
 * **取证探针**(2026-10-30 立,RP-47 的可观测腿):对单个 spec 跑 `git cat-file -t`,把
 * **实际命令 + 退出码 + stderr 首行**一起带回,供门在「取不到 ⇒ 未判定」时点名。
 *
 * 为什么非有它不可(票面一手现场):门 221/254 的 `--staged` 档曾报「N 枚 blob 取不到(首:path)」
 * 并以 exit 2 收场,而同一句话在**三种完全不同的故障**下逐字相同 —— 索引里根本没有该路径 /
 * 并发写者把索引锁住 / 底层 exec 崩掉。定位因此只能靠猜,票面把它记成「恒逼人 --no-verify」。
 * 本函数只取证、不判红:问到了给 `ok:true` 与对象类型,问不到给 `ok:false` 与 rc/stderr。
 *
 * 派生 git 一律走本层的 `gitRaw`(§12g 的显式 stdio 与重试策略都在那一处,本函数不另起子进程)。
 * @returns {{ok:boolean, spec:string, argv:string[], rc:number|null, type:string|null, stderr:string}}
 */
export function probeFaceSpec(root, spec) {
  const argv = ['cat-file', '-t', String(spec)]
  try {
    const type = gitRaw(argv, root, { retryMax: 1 })
    return {
      ok: true,
      spec: String(spec),
      argv,
      rc: 0,
      type: String(type ?? '').trim(),
      stderr: '',
    }
  } catch (e) {
    return {
      ok: false,
      spec: String(spec),
      argv,
      rc: typeof e?.status === 'number' ? e.status : null,
      type: null,
      stderr: String(e?.stderr ?? e?.message ?? '')
        .split('\n')[0]
        .slice(0, 160),
    }
  }
}

/** 把 `probeFaceSpec` 的结论折成一行可贴进未判定文案的取证串(两门共用,避免各写一份)。 */
export function describeProbe(p) {
  const argv = Array.isArray(p?.argv) ? p.argv.join(' ') : '(取不到 argv)'
  return `git ${argv} ⇒ rc=${p?.rc ?? 'null'} stderr="${p?.stderr || '(空)'}"`
}

/**
 * **二进制安全的批量读取出口**(G-467,2026-10-01 落地):与 `catBatch` 同档同轮同装箱
 * (字节装箱 / maxBuffer floor / 超限抛),唯一区别是返回 `Map<rev, Buffer|null>` ——
 * 不做任何字符解码。任何"判字节/判哈希"的门(如 check-api-client-utf8 的 UTF-8 完整性)
 * 必须走它:走 `catBatch` 等于把门做瞎(`E4 B8 3F 41` → `\uFFFD?A`),不走层会被守门 118
 * 判 half-wired —— 本出口就是那一档的 sanctioned 通路。
 * @returns {Map<string,Buffer|null>}
 */
export function catBatchBinary(root, revs, opts = {}) {
  return catBatchRaw(root, revs, opts)
}

/**
 * **批量工作树 hash 原语**(2026-11-15 立,治门 298 工作树臂的 fork 风暴)。
 *
 * 立因(门 298 独立审计三次 300s 超时被看门狗终止,实证见
 * `.ihui-agent/state/hook-logs/pre-commit.log`):`check-staged-downgrade.mjs` 的工作树臂
 * 此前逐条调 `git -c core.autocrlf=false hash-object -- <path>`,共享工作树 1393 条 M 路径
 * × 每条一次 spawn ≈ 1393 次进程创建,Windows 上仅 spawn 开销即吃满 300s ⇒ 判据从未跑出结论。
 * 而索引臂早已用 `catBatchOids` 一次批量 —— 不对称是病灶。
 *
 * 本出口与 `gitRaw(['hash-object','--',rel])` 同一把尺(`git hash-object` 默认按 blob 写入
 * sha1,`--stdin-paths` 只是不落对象库、逐路径回显 oid),`-z` 让路径里的空格/中文不被拆错。
 * 一次派生喂全部路径:`hash-object --stdin-paths -z` 读 NUL 分隔路径、按行回显 oid。
 *
 * 缺席/取不到语义与逐条版一致:`existsSync` 为 false 的路径 ⇒ 'ABSENT'(调用方
 * `worktreeBlobOid` 的三态契约);git 整批失败 ⇒ 抛 `Undetermined`(§0.3 不折成"没有")。
 * 单条路径 git 报错(极少:权限/换行怪档)在该路径行回非 oid ⇒ 归 'UNKNOWN',交调用方判未判定。
 *
 * @param {string} root 仓库根
 * @param {string[]} rels 相对路径清单(调用方已去重)
 * @returns {Map<string,string>} rel → 40hex oid(小写)/ 'ABSENT' / 'UNKNOWN'
 */
export function worktreeHashObjectBatch(root, rels, opts = {}) {
  const map = new Map()
  const present = []
  for (const rel of rels) {
    // 与逐条版 `worktreeBlobOid` 同序:先 existsSync 快判缺席,缺席的不进派生清单
    if (!existsSync(path.resolve(root, rel))) {
      map.set(rel, 'ABSENT')
      continue
    }
    present.push(rel)
  }
  if (present.length === 0) return map
  let out
  try {
    out = batchExecFileSync(
      GIT,
      // 注意:`hash-object --stdin-paths` **不支持 `-z`**(2026-11-15 实测 error: unknown switch `z`);
      // 路径以 LF 分隔喂入,git 按行回显 oid 且与输入同序 —— 这就是为何 present 顺序必须与 rels 一致。
      [
        '-c',
        'safe.directory=*',
        '-C',
        root,
        '-c',
        'core.autocrlf=false',
        'hash-object',
        '--stdin-paths',
      ],
      {
        cwd: root,
        // LF 分隔路径(--stdin-paths 唯一接受的分隔);路径含空格安全,含换行的文件名本仓不存在。
        input: Buffer.from(present.map((r) => `${r}\n`).join(''), 'utf8'),
        encoding: 'utf8',
        windowsHide: true,
        maxBuffer: opts.maxBuffer ?? GIT_MAX_BUFFER,
        timeout: opts.timeout ?? BATCH_TIMEOUT,
        stdio: ['pipe', 'pipe', 'pipe'],
      },
    )
  } catch (e) {
    throw new Undetermined(
      `git hash-object --stdin-paths 失败(${present.length} 个工作树路径),${root} 的工作树 blob 无法取材: ${gitErrText(e)}`,
    )
  }
  // 无 `-z` 输出形态:每个 oid 独占一行,与输入路径同序(不回显路径)。
  // 因此不能用「oid↔path 配对」,只能按行号对齐 present[i] ⇔ oid 行 i。
  const lines = String(out)
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l !== '')
  const oidByPath = new Map()
  for (let i = 0; i < present.length && i < lines.length; i += 1) {
    const oid = lines[i].split(/\s+/)[0]
    if (/^[0-9a-f]{40}$/i.test(oid)) oidByPath.set(present[i], oid.toLowerCase())
  }
  for (const rel of present) {
    const oid = oidByPath.get(rel)
    map.set(rel, oid && /^[0-9a-f]{40}$/.test(oid) ? oid : 'UNKNOWN')
  }
  return map
}

/**
 * **纯 oid 直达分支**(2026-11-04 立,治迁移带来的 oid 面 2× 回退)。
 *
 * 立因(同机实测,`check-installed-asset-catalog` 的 192 条 / 5,004,711 字节资产面):
 * 收口到本层后每次多出一次 `cat-file --batch-check`(尺寸探测,只为按字节装箱),而本机
 * 单次 git 派生 ≈ 400ms(28 个 node 守门进程并行)—— 同一批 192 条小样本 455ms → 638~893ms。
 * 输入本身就是完整 oid 时,这一步**没换到任何判定**:`--batch` 的头行自带 `<oid> blob <size>`,
 * 正文一次就能读回;`resolveSpecOids` 对 oid 也只是原样映射(零派生、零 rev-parse)。
 * 于是这一支只发**一次** `cat-file --batch`,跳过预解析与尺寸折返。
 *
 * 语义逐字不变(硬门槛是等价性,见 face-reader.test.mjs 的 oid 面/路径面差分):
 *  - missing / unmerged / 非 blob ⇒ null,与 `parseBatchBuffers` 老路同构;
 *  - 同一 oid 出现多次 ⇒ 只读一次再回填每个规格;
 *  - 输出截断 ⇒ 抛 `Undetermined`(绝不静默少扫)。
 *
 * 安全边界:本支按**条数**单块(`maxCount`),不再知道字节量 ⇒ 单块可能撑爆 maxBuffer。
 * 那一刻只认 `ENOBUFS` 并**交回老路**(按尺寸装箱的主体),绝不把"缓冲不足"降级成"取不到";
 * 超过条数护栏的清单同样交回老路。其它派生故障一律原样抛,不吞。
 * @returns {Map<string,Buffer|null>|null} null = 本支不适用/缓冲不足,由调用方走老路
 */
/**
 * 尺寸预检跳过档(2026-11-20 立):小集先按"整块"读,省掉一次尺寸查表派生(本机 ~0.4s/次);
 * 真把缓冲区撑爆(ENOBUFS)⇒ 由 catBatchRaw 带 noSizeSkip 重进一次老路,绝不把"缓冲不足"
 * 降级成"取不到"。逃生舱 IHUI_FACE_SIZE_SKIP=0 强制走老路(对照/排障用)。
 */
const SIZE_SKIP_MAX = 2500
function sizeSkipFor(n) {
  if (process.env.IHUI_FACE_SIZE_SKIP === '0') return false
  return n > 1 && n <= SIZE_SKIP_MAX
}

function catBatchPureOids(root, list, opts, maxCount) {
  for (const s of list) if (!OID_SPEC_RE.test(s)) return null
  const uniq = [...new Set(list)]
  if (uniq.length > maxCount) return null
  let raw
  try {
    raw = batchExecFileSync(GIT, ['-c', 'safe.directory=*', '-C', root, 'cat-file', '--batch'], {
      cwd: root,
      input: Buffer.from(uniq.join('\n') + '\n', 'utf8'),
      windowsHide: true,
      maxBuffer: opts.maxBuffer ?? GIT_MAX_BUFFER,
      timeout: opts.timeout ?? BATCH_TIMEOUT,
      stdio: ['pipe', 'pipe', 'pipe'],
    })
  } catch (e) {
    if (e?.code === 'ENOBUFS' || e?.code === 'ERR_CHILD_PROCESS_STDOUT_MAXBUFFER') return null
    throw new Undetermined(
      `git cat-file --batch 失败,${root} 的判定面无法取材(纯 oid 直达,${list.length} 个 oid): ${spawnCauseText(e, opts.maxBuffer ?? GIT_MAX_BUFFER, '纯 oid 直达')}`,
    )
  }
  const byOid = parseBatchBuffers(raw, uniq)
  const out = new Map()
  for (const s of list) out.set(s, byOid.get(s) ?? null)
  return out
}

/** `catBatch` / `catBatchBinary` 共用的派生与装箱实现;返回字节面,解码交给出口。 */
function catBatchRaw(root, revs, opts = {}) {
  const list = [...revs]
  if (list.length === 0) return new Map()
  const maxBuffer = opts.maxBuffer ?? GIT_MAX_BUFFER
  const maxCount = opts.chunkSize ?? CAT_BATCH_CHUNK
  // 纯 oid 输入直达(见 `catBatchPureOids` 头注):必须在 `resolveSpecOids` 之前 ——
  // 放到后面就等于先折返再直取,回退原样还在。
  // 逃生舱 `IHUI_FACE_OID_DIRECT=0` 强制走老路(与 `IHUI_FACE_SPEC_FASTPATH=0` 同口径,对照/排障用)。
  const direct =
    process.env.IHUI_FACE_OID_DIRECT === '0'
      ? null
      : catBatchPureOids(root, list, { ...opts, maxBuffer }, maxCount)
  if (direct) return direct
  // ── 小集直取(2~SMALL_DIRECT_SPECS 条规格):不问 size、不折返,一次 `--batch` 直送 ──
  // 只许**先试后落回**:本段用同一批规格 + 同一个 `parseBatchBuffers`(missing→null、截断→
  // 抛 Undetermined 都与原链同源),成功 ⇒ 返回值与原链逐字节等价;任何异常(截断、巨型 blob
  // 顶爆 maxBuffer、派生失败)⇒ 吞掉并落回下面**一字未动的老路**,字节预算、切块与错误文案
  // 全部保持原样。因此这条快路最坏只是白跑一趟派生,不可能让任何一道门变差。
  if (
    list.length >= 1 &&
    list.length <= SMALL_DIRECT_SPECS &&
    process.env.IHUI_FACE_SMALL_DIRECT !== '0'
  ) {
    try {
      const out = batchExecFileSync(
        GIT,
        ['-c', 'safe.directory=*', '-C', root, 'cat-file', '--batch'],
        {
          cwd: root,
          input: Buffer.from(list.join('\n') + '\n', 'utf8'),
          windowsHide: true,
          // 与本函数开头的 `maxBuffer` 同一个下限;此处写全形态是层内 fence 认的样子(§5b 镜像判据)
          maxBuffer: opts.maxBuffer ?? GIT_MAX_BUFFER,
          timeout: opts.timeout ?? BATCH_TIMEOUT,
          stdio: ['pipe', 'pipe', 'pipe'],
        },
      )
      return parseBatchBuffers(out, list)
    } catch {
      // 落回原链:直取没成不是取材失败,原链才是本体(它的预算与切块语义未动)
    }
  }
  // 单块预算取 min(默认块上限, 调用方给的缓冲区) —— 调用方把 maxBuffer 调大只该让它
  // **更敢读**,不该反过来把块撑大到一个 blob 就能顶爆的量。
  const maxBytes = opts.maxBytes ?? Math.min(BATCH_BLOCK_BYTES, maxBuffer)
  // 规格先折成 oid(见 resolveSpecOids 头注):同一个 blob 被多条路径引用时只读一次,
  // `HEAD:<path>` 也不再逐条走树 —— 本机实测 14,963 条路径规格 168s → 9s 级。
  const oidOfSpec = resolveSpecOids(root, list, opts)
  const query = foldSpecsByOid(oidOfSpec)
  if (query.length === 0) return new Map(list.map((s) => [s, null]))
  const skipSizes = !opts.noSizeSkip && sizeSkipFor(query.length)
  const sizes =
    query.length > 1 && !skipSizes ? catBatchSizesByOid(root, query, opts, list.length) : new Map()
  const bytesOf = (o) => sizes.get(o) ?? 0
  const blocks = packByBytes(query, bytesOf, { maxBytes, maxCount })
  const byOid = new Map()
  let seen = 0
  for (let c = 0; c < blocks.length; c++) {
    const part = blocks[c]
    // 给子进程的实际缓冲区 = max(调用方的, 本块字节数 + 1MB 余量):单条巨型 blob 因此
    // 仍能读出来,而不是被"默认值"判成取不到。
    const budget = Math.max(maxBuffer, part.reduce((a, s) => a + bytesOf(s), 0) + (1 << 20))
    let raw
    try {
      raw = batchExecFileSync(GIT, ['-c', 'safe.directory=*', '-C', root, 'cat-file', '--batch'], {
        cwd: root,
        input: Buffer.from(part.join('\n') + '\n', 'utf8'),
        windowsHide: true,
        maxBuffer: budget,
        timeout: opts.timeout ?? BATCH_TIMEOUT,
        stdio: ['pipe', 'pipe', 'pipe'],
      })
    } catch (e) {
      // 跳过尺寸预检的那一档把缓冲区撑爆 ⇒ 带 noSizeSkip 重进一次(按字节重切),判据与老路同义
      const overflow = e?.code === 'ENOBUFS' || e?.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER'
      if (skipSizes && overflow) return catBatchRaw(root, revs, { ...opts, noSizeSkip: true })
      throw new Undetermined(
        `git cat-file --batch 失败,${root} 的判定面无法取材(第 ${c + 1}/${blocks.length} 块,${part.length} 个规格): ${spawnCauseText(e, budget, `块 ${c + 1}/${blocks.length}`)}`,
      )
    }
    for (const [k, v] of parseBatchBuffersWithOffset(raw, part, seen)) byOid.set(k, v)
    seen += part.length
  }
  // 回填到调用方给的**原始规格**键上(调用方按 faceSpecOf(face, rel) 取值,键形状不能变)
  const out = new Map()
  for (const s of list) {
    const oid = oidOfSpec.get(s)
    out.set(s, oid === null || oid === undefined ? null : (byOid.get(oid) ?? null))
  }
  return out
}

/** 复用纯解析器 `parseBatchBuffers`(字节保真),只把"第几块"补进截断消息,便于定位是哪一段没读完。 */
function parseBatchBuffersWithOffset(out, revs, offset) {
  try {
    return parseBatchBuffers(out, revs)
  } catch (e) {
    if (e instanceof Undetermined)
      throw new Undetermined(`${e.message}(规格起点 ${offset},块长 ${revs.length})`)
    throw e
  }
}

/**
 * 同一个目录吗 —— 先各自 realpath 穿过 junction / 符号链接,再按平台大小写敏感性比。
 * §26 的改道机制使 `D:\DevEnv\...` 与 junction 旧路径指向同一实体,只比字面路径会误判。
 */
export function sameDir(a, b) {
  const norm = (p) => {
    let real = p
    try {
      real = realpathSync(p)
    } catch {
      /* 目标不存在时退回原路径,让调用方去点名它 */
    }
    const resolved = path.resolve(real)
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved
  }
  return norm(a) === norm(b)
}

/**
 * 判定面的相对基准必须是仓库根。root 若是仓库**子目录**,`ls-tree` 的路径与 `join(root, rel)`
 * 就会错位 —— 那正好产出门最不该产出的东西:看起来自洽、实则混面的绿。故判死,不静默容忍。
 */
export function assertRepoRoot(root, label) {
  const top = gitRaw(['rev-parse', '--show-toplevel'], root).trim()
  if (top && !sameDir(top, root)) {
    throw new Undetermined(`${label} 的 ROOT(${root})不是仓库根(${top}),两基准会错位`)
  }
  return top
}

/**
 * 从 argv 选面。三门共用这一条,免得某道门悄悄少一个面。
 * 两个面旗同给 = 自相矛盾,返回 error 让调用方判死(取哪一面都会让另一面成为假绿)。
 * @returns {{face:string, error:string|null}}
 */
export function selectFace({ staged, worktree, def = 'head' }) {
  if (staged && worktree) {
    return { face: null, error: '--staged 与 --worktree 不得同用(两个判定面互斥)' }
  }
  const face = staged ? 'staged' : worktree ? 'worktree' : def
  // 2026-11-08:门在判定**之前**先自检"正在执行的这份门体 == 被判修订里那一份"。
  // 这是直跑单门(`node scripts/check-x.mjs`)的唯一入口 —— 不走 selectFace 的门由派发层
  // (guardian-executor / gate-worker)兜住。不同代 ⇒ exit 2,绝不以 0/1 作答。
  enforceGateBodyForFace(face)
  if (staged) return { face: 'staged', error: null }
  if (worktree) return { face: 'worktree', error: null }
  return { face: def, error: null }
}

/**
 * 直跑判面:声明面 = worktree 的门统一走这一处,不再各门自己拼 selectFace 块(2026-12-15 收口)。
 *
 * 为什么收:35 门各写一遍 6 行「selectFace + error 分支 + exit 2」,改一次判据要改 35 处,
 * 且错误分支永远是死代码(worktree 档下 error 恒 null)—— 真正的拦门动作在 selectFace
 * 内部的 enforceGateBodyForFace:门体与被判面不同代时它直接 exit 2,绝不以 0/1 作答。
 *
 * 用法:
 *   if (isDirectRun) requireWorktreeFace()
 * 或在模块顶层就跑判据的脚本里:
 *   if (__faceDirectRun) requireWorktreeFace()
 *
 * @returns {string} 判定面('worktree')
 */
export function requireWorktreeFace(face = 'worktree') {
  const { face: resolved } = selectFace({ worktree: true, def: face })
  return resolved
}

/**
 * 面 → 「路径 → 全文」表,worktree 读盘、staged 读索引、head 读 HEAD blob。
 *
 * 立因(2026-12-15,§0.6):check-bare-decode-uri / check-control-height-tokens /
 * check-typography-tokens / check-web-button-single-source 四门各写一份 faceTexts(唯一差别是
 * 第四份换行排版),语义逐字相同 —— 收成这一份,四门只留调用。
 */
export function faceTextMap(
  face,
  paths,
  { root = findRepoRoot(fileURLToPath(import.meta.url)) } = {},
) {
  if (face === 'worktree') {
    const map = new Map()
    for (const p of paths) map.set(p, readWorktreeFile(root, p))
    return map
  }
  const specs = paths.map((p) => (face === 'staged' ? `:${p}` : `HEAD:${p}`))
  return catBatch(root, specs)
}

let gateBodyChecked = null

function enforceGateBodyForFace(face) {
  if (gateBodyChecked) return
  const entry = process.argv[1]
  // 只对门脚本(self-run)生效;测试/工具/被 import 的 lib 一律不拦。
  if (!entry || !/[\\/]scripts[\\/]check-[^\\/]+\.mjs$/i.test(entry)) return
  if (/[\\/]scripts[\\/](tests|lib)[\\/]/i.test(entry)) return
  if (!face) return
  let root
  let selfRoot
  try {
    root = findRepoRoot(entry)
    selfRoot = findRepoRoot(fileURLToPath(import.meta.url))
  } catch {
    return
  }
  // 只判"执行门体所在仓库"的判面;夹具/异仓(门拿 --root 去判别的树)不适用本层。
  if (!root || !selfRoot || path.resolve(root) !== path.resolve(selfRoot)) return
  // 最小演练仓(测试夹具)没有声明表 scripts/data/gate-face-declarations.json,也没有把这枚门
  // 入库;它不是产品仓的提交面,provenance 的「门体必须与修订同代」前提不存在。声明表在位的
  // 真仓仍一律走下面的强校验(不因缺声明表放行任何产品门)。
  if (!existsSync(path.join(root, 'scripts', 'data', 'gate-face-declarations.json'))) return
  const entryRel = path.relative(root, path.resolve(entry)).replace(/\\/g, '/')
  // 本层管的是"门在哪个面上作答",而"门"的定义就是声明表里在册的那 321 道。
  // scripts/check-*.mjs 里还有一批**不是门**的尺子(如被门 302p spawn 的
  // check-web-rn-style-tiers.mjs):它们不为判面负责、也没有声明义务,只要没给显式判面旗,
  // 就照原样走自己的缺省面 —— 否则"子尺被另一道门按缺省面调用"会被读成门体事故。
  // 在册门一律有声明(实测 321 注册 = 321 声明),所以这条不会给在册门开口子。
  if (!declaredFaceFromRegistry(root, entryRel) && !parseFaceFromArgv(process.argv.slice(2))) {
    if (!process.env[GATE_FACE_ENV]) return
  }
  try {
    const result = assertGateBodyProvenance({
      root,
      entryRel,
      argv: process.argv.slice(2),
      env: process.env,
    })
    gateBodyChecked = result
    if (result.escaped && result.note) process.stderr.write(`[gate-body] ${result.note}\n`)
  } catch (e) {
    if (e?.exitCode === 2) {
      process.stderr.write(`${e.message}\n`)
      process.exit(2)
    }
    throw e
  }
}

/**
 * 磁盘面读单文件。目录里不存在 → null(由调用方决定"少扫一个"算不算红);
 * 读失败**原样抛** —— 一个编码/权限错误不得伪装成"该文件不存在"的业务结论。
 */
/**
 * 按取材面读单个文件正文;读不到即按未判定抛出。
 *
 * 立因(2026-12-15,§0.6):check-acp-method-registration 与 check-skin-surface-coverage
 * 各写一份 readSource,逐字同体(都写成 async,层里同样返回 Promise 以保持调用形态)。
 * @param {string} root
 * @param {'head'|'staged'|'worktree'} face
 * @param {string} rel
 */
export async function readSourceText(root, face, rel) {
  if (face === 'worktree') {
    const txt = await readWorktreeFile(root, rel)
    if (txt === null || txt === undefined) throw new Undetermined(`${rel}:worktree 面读不到`)
    return txt
  }
  const spec = face === 'head' ? `HEAD:${rel}` : `:${rel}`
  const out = await catBatch(root, [spec])
  const txt = out.get(spec)
  if (txt === null || txt === undefined) throw new Undetermined(`${rel}:${face} 面读不到`)
  return txt
}

/**
 * 按取材面读一组「必需输入」的正文,任一必需项取不到即按未判定抛出。
 *
 * 立因(2026-12-15,§0.6):check-tool-activity-coverage 与 check-tool-display-resolvable
 * 各写一份 readFaceInputs,函数体逐字同体 —— 清单与提示词表由调用方传(两门各有一份)。
 * @param {string} repoRoot
 * @param {'head'|'staged'|'worktree'} face
 * @param {{ rels: string[], requiredRels: string[], faceText: Record<string,string> }} spec
 */
export function readFaceInputsOf(repoRoot, face, { rels, requiredRels, faceText }) {
  const map = new Map()
  if (face === 'worktree') {
    for (const rel of rels) map.set(rel, readWorktreeFile(repoRoot, rel))
  } else {
    const prefix = face === 'staged' ? ':' : 'HEAD:'
    const specs = rels.map((rel) => prefix + rel)
    const got = catBatch(repoRoot, specs, { maxBuffer: 1 << 28 })
    for (let i = 0; i < rels.length; i++) map.set(rels[i], got.get(specs[i]) ?? null)
  }
  const lack = requiredRels.filter((r) => map.get(r) === null || map.get(r) === undefined)
  if (lack.length)
    throw new Undetermined(
      `${faceText[face] ?? face} 取不到必需输入 ${lack.join(' , ')} ⇒ 无法判定(不记为通过)`,
    )
  return map
}

/**
 * 按取材面把一组相对路径读成 `{ rel, src }` 数组(取不到记 null,不抛)。
 *
 * 立因(2026-12-15,§0.6):check-projection-replay-equality 与
 * check-redundant-discriminator-predicate 各写一份 readFace,逐字同体。
 * @param {string} root
 * @param {'head'|'staged'|'worktree'} face
 * @param {string[]} files
 * @param {number} [timeout] catBatch 超时(毫秒)
 */
export function readFacePairs(root, face, files, timeout) {
  if (face === 'worktree') return files.map((rel) => ({ rel, src: readWorktreeFile(root, rel) }))
  const pre = face === 'staged' ? ':' : 'HEAD:'
  const got = catBatch(
    root,
    files.map((p) => `${pre}${p}`),
    { timeout, maxBuffer: 1 << 28 },
  )
  return files.map((rel) => ({ rel, src: got.get(`${pre}${rel}`) ?? null }))
}

/**
 * 按取材面把一组相对路径读成 Map(worktree 面读不到记 null)。
 *
 * 立因(2026-12-15,§0.6):check-miniapp-style-tiers 与 check-web-rn-style-tiers
 * 各写一份 fetchTexts,逐字同体(差别只是在场的 ROOT/FACE/SPEC_PREFIX)。
 * @param {string} root
 * @param {'head'|'staged'|'worktree'} face
 * @param {string[]} paths
 * @param {string} prefix 非 worktree 面的修订前缀(例 `HEAD:` / `:`)
 */
export function fetchTextsFace(root, face, paths, prefix) {
  const m = new Map()
  if (face === 'worktree') {
    for (const p of paths) {
      try {
        m.set(p, readWorktreeFile(root, p))
      } catch {
        m.set(p, null)
      }
    }
    return m
  }
  const specs = paths.map((p) => prefix + p)
  const got = catBatch(root, specs, { maxBuffer: 1 << 28 })
  for (const p of paths) m.set(p, got.get(prefix + p) ?? null)
  return m
}

/**
 * 按取材面批量读一组相对路径(取不到的记 null,不抛)。
 *
 * 立因(2026-12-15,§0.6):check-registry-layer-drift 与 cross-end-pipeline-inventory
 * 各写一份 readBatch,逐字同体(差别只是在场的 ROOT/FACE 常量与各自的 revOf)。
 * @param {string} root
 * @param {'head'|'staged'|'worktree'} face
 * @param {string[]} rels
 * @param {(rel: string) => string} revOf 相对路径 → git 修订式(`HEAD:path` / `:path`)
 * @returns {Map<string, string|null>}
 */
export function readBatchFiles(root, face, rels, revOf) {
  const map = new Map()
  const uniq = [...new Set(rels.filter(Boolean))]
  if (uniq.length === 0) return map
  if (face === 'worktree') {
    for (const rel of uniq) {
      try {
        map.set(rel, readFileSync(path.join(root, rel), 'utf8'))
      } catch {
        map.set(rel, null)
      }
    }
    return map
  }
  const got = catBatch(root, uniq.map(revOf), { maxBuffer: 512 * 1024 * 1024 })
  for (const rel of uniq) map.set(rel, got.get(revOf(rel)) ?? null)
  return map
}

export function readWorktreeFile(root, rel) {
  const abs = path.join(root, rel)
  if (!existsSync(abs)) return null
  let text
  try {
    text = readFileSync(abs, 'utf8')
  } catch (e) {
    throw new Undetermined(`${FACE_LABEL.worktree} 取不到 ${rel}: ${e.message}`)
  }
  return text.includes('\u0000') ? null : text
}

/**
 * **一次取多份文件内容**(对象形态,键 = 相对路径)。worktree 面逐文件读,staged/head 面走
 * `cat-file --batch`;两种面统一「取不到记 null」的语义(不抛),由调用方判未判定。
 *
 * 立因(2026-12-15,§0.6 单一真相源):同一段「面 → 内容表」的取材逻辑此前在
 * agent 词表两门、load-state 两门、provider-health 词表、mode-permission-matrix、
 * model-capacity-parity、style-key-consumption 共 8 个门里各写一遍(其中 5 份逐字相同),
 * 任一处改面口径都要改 8 地。收敛到本层后,门只传面与路径清单。
 *
 * @param {string} root 仓库根
 * @param {'worktree'|'staged'|'head'} face 取材面
 * @param {string[]} rels 相对路径清单
 * @param {{chunk?: number, maxBuffer?: number}} [opts] chunk>0 时按批切(治参数表过长);maxBuffer 透传给 cat-file
 * @returns {Record<string, string|null>}
 */
export function readContentsOf(root, face, rels, opts = {}) {
  const out = {}
  if (face === 'worktree') {
    for (const rel of rels) {
      try {
        out[rel] = readWorktreeFile(root, rel)
      } catch {
        out[rel] = null
      }
    }
    return out
  }
  const prefix = face === 'staged' ? ':' : 'HEAD:'
  const batchOpts = opts.maxBuffer ? { maxBuffer: opts.maxBuffer } : {}
  const step = opts.chunk > 0 ? opts.chunk : rels.length || 1
  for (let i = 0; i < rels.length; i += step) {
    const slice = rels.slice(i, i + step)
    const specs = slice.map((rel) => prefix + rel)
    const got = catBatch(root, specs, batchOpts)
    slice.forEach((rel, k) => {
      out[rel] = got.get(specs[k]) ?? null
    })
  }
  return out
}

/**
 * **面 → Map(相对路径 → 内容)**。与 `readContentsOf` 同一口径,只是返回 Map(保序、可直接迭代),
 * 且允许短路径缺失记 null(由调用方自行判未判定)。
 *
 * 立因(2026-12-15,§0.6):同一段「worktree 逐读 / staged|head 走 cat-file --batch」的取材逻辑
 * 在 check-button-height、check-doom-loop-parity、check-admin-gate-consistency 等门里各写一遍。
 */
export function readFaceMap(root, face, rels, opts = {}) {
  const out = new Map()
  if (rels.length === 0) return out
  if (face === 'worktree') {
    for (const rel of rels) out.set(rel, readWorktreeFile(root, rel))
    return out
  }
  const prefix = face === 'staged' ? ':' : 'HEAD:'
  const batchOpts = {}
  if (opts.maxBuffer) batchOpts.maxBuffer = opts.maxBuffer
  if (opts.timeout) batchOpts.timeout = opts.timeout
  const step = opts.chunk > 0 ? opts.chunk : rels.length
  for (let i = 0; i < rels.length; i += step) {
    const slice = rels.slice(i, i + step)
    const specs = slice.map((rel) => prefix + rel)
    const got = catBatch(root, specs, batchOpts)
    for (let k = 0; k < slice.length; k += 1) out.set(slice[k], got.get(specs[k]) ?? null)
  }
  return out
}

/**
 * **面 → Map,但缺一份就判未判定**(`Undetermined` 抛出,绝不回落成"空内容当作没命中")。
 *
 * 立因(2026-12-15,§0.6):i18n 两门(重复命名空间 / 语言归属)各写一遍同一段策略,
 * 差别只在错误话术里的面名。
 */
export function readFaceStrict(root, face, rels, opts = {}) {
  const out = new Map()
  const batchOpts = opts.maxBuffer ? { maxBuffer: opts.maxBuffer } : {}
  if (face === 'worktree') {
    for (const rel of rels) {
      const t = readWorktreeFile(root, rel)
      if (t === null || t === undefined) throw new Undetermined(`工作树取不到 ${rel}`)
      out.set(rel, t)
    }
    return out
  }
  const prefix = face === 'staged' ? ':' : 'HEAD:'
  const specs = rels.map((rel) => prefix + rel)
  const got = catBatch(root, specs, batchOpts)
  for (let i = 0; i < rels.length; i += 1) {
    const t = got.get(specs[i])
    if (t === null || t === undefined)
      throw new Undetermined(`${face === 'staged' ? '索引' : 'HEAD'} 取不到 ${rels[i]}`)
    out.set(rels[i], t)
  }
  return out
}

/**
 * 按判定面枚举**全部跟踪文件**(2026-10-23 立,G-880)。
 *
 * 为什么这一格必须住在层里:§0.4 要求"清单与内容同面同轮",而 `catBatch` 只能按
 * `<rev>:<path>` 取正文 —— **路径清单从哪来,决定这一轮判的是哪个面**。此前每道门各写一份
 * (`check-auth-refresh-singleton` / `check-button-height` / `check-image-source-domains` /
 * `check-spawn-output-channel` / `check-privacy-*` … 现读十余份),于是同一件事有十余种写法,
 * 其中若干份还在 `worktree` 档复用 `--cached` 的清单却不说明。收成一份之后:
 *
 *   - `head`     ⇒ `git ls-tree -r --name-only -z HEAD`(HEAD 树 = 提交面)
 *   - `staged`   ⇒ `git ls-files --cached -z`(索引面 = pre-commit 面)
 *   - `worktree` ⇒ `git ls-files -z`(跟踪路径,正文读盘 = 人工逃生舱)
 *
 * 未跟踪文件在**任何**一档都不进清单:`head`/`staged` 本来就没有它们;`worktree` 档若改用
 * 磁盘递归当清单,又会把 `.gitignore` 掉的构建产物卷进来 —— 那正是各门自己 walk 的老毛病
 * (minified chunk 里的 emoji / `refreshAccessToken` 都被误判过)。要看未跟踪文件,请显式
 * `git ls-files --others --exclude-standard`,不要在这里偷偷加面。
 *
 * ⚠️ `-z`:路径含空格/中文时不被打断,也不经 `core.quotepath` 转义(层里虽已关 quotepath,
 * 但 NUL 分帧才是唯一不依赖转义规则的取法)。取不到被审面 ⇒ `gitRaw` 抛 `Undetermined`,
 * 由调用方折成 exit 2「未判定」—— 绝不回落另一个面、也绝不返回空数组冒充"没有文件"。
 *
 * @param {string} root 仓库根
 * @param {'head'|'staged'|'worktree'} face 判定面
 * @param {{paths?:string[], timeout?:number}} [opts] `paths` = 限定子树(相对仓库根,git pathspec)
 * @returns {string[]} 相对仓库根的路径(正斜杠),按被审面的序;空数组由调用方判"枚举到 0"
 */
export function listFaceFiles(root, face, opts = {}) {
  if (!FACES.includes(face)) {
    throw new Undetermined(`未知判定面 ${String(face)}(只认 ${FACES.join(' / ')})`)
  }
  const pathspec = Array.isArray(opts.paths) && opts.paths.length ? ['--', ...opts.paths] : []
  const args =
    face === 'head'
      ? ['ls-tree', '-r', '--name-only', '-z', 'HEAD', ...pathspec]
      : face === 'staged'
        ? ['ls-files', '--cached', '-z', ...pathspec]
        : ['ls-files', '-z', ...pathspec]
  const out = gitRaw(args, root, { timeout: opts.timeout ?? 120000 })
  return String(out)
    .split('\u0000')
    .filter((p) => p.length > 0)
}

/**
 * 「按前缀枚举 + 批量取文」的面读取工厂 —— 前缀面(`list(prefix)` / `readMany(paths)`)的唯一出口。
 *
 * 与 `listFaceFiles` 的分工:`listFaceFiles` 一次给全仓路径清单;本工厂按调用方给的**子树
 * 前缀**逐个列、再按需批量取文,适合"先枚举若干目录、筛完再只读需要的那几份"的门(大屏对账
 * 就是这一形:先列三棵大屏树,再连同台账一起读)。两者语义不同,不可互相冒充。
 *
 * 三面语义与 §0.4 取材面纪律一致:
 *  - `worktree`:走文件系统 + 跳过依赖/构建目录(junction 会递归穿透,必须挡);
 *  - `staged`:判 `git ls-files`(索引面),读 `:<path>` 索引 blob;
 *  - 其余:判 `git ls-tree HEAD`(HEAD 面),读 `HEAD:<path>` blob。
 * 取不到被审面返回 `null`(调用方折成 exit 2 未判定),绝不回落另一个面、也绝不返回空数组冒充"没有"。
 *
 * @param {string} root 仓库根
 * @param {'head'|'staged'|'worktree'} face 判定面
 * @param {(args:string[]) => string|null} git 可注入的 git 执行器(取不到时返回 null)
 * @returns {{list:(prefix:string)=>string[]|null, readMany:(paths:string[])=>Map<string,string|null>}}
 */
export function makePrefixFace(root, face, git) {
  const run = (args) => git(args)
  if (face === 'worktree') {
    return {
      list(prefix) {
        const abs = path.join(root, prefix)
        if (!existsSync(abs)) return []
        const out = []
        const walk = (d) => {
          for (const e of readdirSync(d, { withFileTypes: true })) {
            if (e.isDirectory()) {
              if (/(node_modules|dist|build|\.venv|venv|__pycache__|\.next|coverage)/.test(e.name))
                continue
              walk(path.join(d, e.name))
            } else out.push(path.relative(root, path.join(d, e.name)).split(path.sep).join('/'))
          }
        }
        walk(abs)
        return out
      },
      readMany(paths) {
        const out = new Map()
        for (const p of paths) {
          const abs = path.join(root, p)
          out.set(p, existsSync(abs) && statSync(abs).isFile() ? readFileSync(abs, 'utf8') : null)
        }
        return out
      },
    }
  }
  return {
    list(prefix) {
      const args =
        face === 'staged'
          ? ['ls-files', '--', prefix]
          : ['ls-tree', '-r', '--name-only', 'HEAD', '--', prefix]
      const out = run(args)
      if (out === null) return null
      return out
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
    },
    readMany(paths) {
      const prefix = face === 'staged' ? ':' : 'HEAD:'
      const specs = paths.map((p) => prefix + p)
      const raw = catBatch(root, specs)
      const out = new Map()
      paths.forEach((p, i) => out.set(p, raw.get(specs[i]) ?? null))
      return out
    },
  }
}

/**
 * 「远端分支现在在哪」的唯一取法 —— 凡是拿远端位置做**决策**(已收敛 / 已被包含 / 分叉 /
 * 合并输入新鲜度 / 推送后回读)的地方都必须用它,不要再各写一份。
 *
 * 为什么不能 `rev-parse origin/<branch>`:AGENTS §5b 实测,本机宿主清理层会删掉 depth≥2 的
 * remote-tracking 引用(松散文件被删后 `packed-refs` 里的**旧值**照样被读回来),那一刻它是
 * "上一次同步时"的答案。用它落槌有两种都不报错的错向:残值==本地 ⇒ 报"已收敛"而根本不推
 * (提交堆在本地还被当成完成);残值落后 ⇒ 去合一个早已不存在的分叉。git-push-guard 与
 * check-push-sync 在 2026-09-12 就因这两类真实事故改成 ls-remote 优先,本出口把那一次的口径
 * 收进来给全仓共用。
 *
 * 三档依次退让,并如实报用的是哪一档:
 *  ① `ls-remote` 直问服务器(唯一当次真值)
 *  ② 本轮 fetch 成功 ⇒ `FETCH_HEAD`
 *  ③ 只剩跟踪 ref(可能残值)⇒ **不参与落槌**,只随"无法判定"报出供诊断
 *
 * @param run 可注入的 git 执行器(镜像测试要**构造**三态;测网络通断不叫取证,叫赌运气)
 * @returns {{sha:string|null,source:string|null,stale?:string,reason?:string}}
 */
export function resolveRemoteHead(branch, { root, fetchedNow = false, run } = {}) {
  const exec = run || ((args) => gitRaw(args, root, { timeout: 45_000 }))
  const SHA = /^[0-9a-f]{40,64}$/
  const clean = (v) => String(v ?? '').trim()
  let netReason = null
  try {
    const first = clean(exec(['ls-remote', 'origin', `refs/heads/${branch}`])).split('\t')[0]
    if (SHA.test(first)) return { sha: first, source: 'ls-remote(当次服务器真值)' }
    netReason = first
      ? `ls-remote 输出解不出 sha:${first.slice(0, 40)}`
      : 'ls-remote 无该分支输出(远端可能没有此分支)'
  } catch (e) {
    netReason = `ls-remote 不可达:${String((e && e.message) || e).slice(0, 70)}`
  }
  if (fetchedNow) {
    try {
      const fh = clean(exec(['rev-parse', 'FETCH_HEAD']))
      if (SHA.test(fh)) return { sha: fh, source: 'FETCH_HEAD(本轮 fetch)' }
    } catch {
      /* FETCH_HEAD 不存在 ⇒ 继续降级 */
    }
  }
  let stale = null
  try {
    const t = clean(exec(['rev-parse', `refs/remotes/origin/${branch}`]))
    if (SHA.test(t)) stale = t
  } catch {
    /* ref 已被清理(§5b 正常态),不是错误 */
  }
  const tail = stale
    ? `;仅有跟踪 ref 残值 ${stale.slice(0, 11)} —— 不足以判定收敛,不拿它落槌`
    : ';跟踪 ref 也取不到'
  return { sha: null, source: null, stale, reason: `${netReason}${tail}` }
}
/**
 * 裸 git 派生的计数尺子。⚠️ 必须同时覆盖两个维度,少一个都会让棘轮"看起来在收口、实际没量到":
 *  · 入口:`execFileSync` / `execSync` / `spawnSync` / `spawn` 四种(`git-push-guard` 用的就是 spawnSync);
 *  · 形态:数组式 `execFileSync('git', […])` **和** shell 串式 `execSync('git status --porcelain')`
 *    —— 后者 `git` 后面跟的是空格而不是引号,只匹配 `['"]git['"]` 会把它整类漏掉(实测本仓有大量这种写法)。
 * 判据要覆盖自己想拦的那一种形态,否则分母骗人。
 */
export const BARE_GIT_RE =
  /(execFileSync|execSync|spawnSync|spawn)\(\s*['"]git(?:\.exe)?(?=['"\s])/g
export const bareGitCountOf = (text) => (text.match(BARE_GIT_RE) || []).length

/**
 * 只抹注释(整行行注释与成对斜杠星…星斜杠包围的块注释),**不抹字符串** ——
 * 型 A 要找的派生调用里 `'git'` 本身就是字符串字面量,抹字符串等于把靶子涂掉。
 *
 * 为什么必须有这一步(2026-09-25 实测):`scripts/lib/import-graph.mjs` 明明已经 `import catBatch`
 * 走本层,却被型 C 记成"自拼 batch 的门" —— 命中的是它第 164 行**JSDoc 注释**里那句
 * "一次 cat-file --batch"。一条把注释当代码的尺子会把"已经收口"判成"又长了一枚债",
 * 而这类误报的最终出路是有人去削判据或跳门。与守门 80 的 `markHidden` 同一取向。
 *
 * (本头注刻意不写出块注释的两个闭合字符 —— 写出来就是把本注释自己提前关掉,已踩过一次。)
 */
export function hideComments(src) {
  const out = []
  let inBlock = false
  for (const line of src.split(/\r?\n/)) {
    let res = ''
    let i = 0
    let quote = null // 当前所在字符串的引号(' " `);字符串里的 // 与 /* 都不是注释
    while (i < line.length) {
      const ch = line[i]
      if (inBlock) {
        if (line.startsWith('*/', i)) {
          i += 2
          inBlock = false
        } else i += 1
        continue
      }
      if (quote) {
        res += ch
        if (ch === '\\') {
          res += line[i + 1] ?? ''
          i += 2
          continue
        }
        if (ch === quote) quote = null
        i += 1
        continue
      }
      if (ch === "'" || ch === '"' || ch === '`') {
        quote = ch
        res += ch
        i += 1
        continue
      }
      if (line.startsWith('//', i)) {
        // 行注释:整段抹平(URL 的 `://` 落在字符串里,已由上面的 quote 分支保住)
        i = line.length
        continue
      }
      if (line.startsWith('/*', i)) {
        const end = line.indexOf('*/', i + 2)
        if (end < 0) {
          inBlock = true
          i = line.length
        } else i = end + 2
        continue
      }
      res += ch
      i += 1
    }
    // 抹掉的部分补回等量空格以外的字符会导致行内列号漂移,但三条判据都不依赖列号 ⇒ 直接截断即可;
    // 唯一必须保住的是**换行**,否则 `$`/multiline 类锚点会跨行误配。
    out.push(res)
  }
  return out.join('\n')
}

/**
 * §22c:暴露给镜像测试的核心判据(`scripts/tests/git-egress-fallback.test.mjs` 直接 import 这一份,
 * **不得**在测试里再抄一份动词表/正则/判序 —— 两处算同一件事必漂移)。
 * 命名导出与此处指向**同一批函数对象**,不是副本。
 */
/**
 * 按被审面批量读内容：返回 路径 → 文本（或 null = 该面不存在）。
 *
 * 抽出来的起因：81 个 check-*.mjs 各自写一份 5 行的 readFace（逻辑逐字相同），
 * 底下的 catBatch / readWorktreeFile / ROOT / GIT_TIMEOUT 本来就来自本文件 ——
 * 缺的只是这一层组合。判据实现散在门外，任何一处漂移都会让门假绿。
 */
export function readFace(root, paths, face, { timeout = 120000 } = {}) {
  const map = new Map()
  if (!paths.length) return map
  if (face === 'worktree') {
    for (const p of paths) map.set(p, readWorktreeFile(root, p))
    return map
  }
  const rev = face === 'staged' ? '' : 'HEAD'
  const specs = paths.map((p) => `${rev}:${p}`)
  const got = catBatch(root, specs, { maxBuffer: 1 << 29, timeout })
  for (let i = 0; i < paths.length; i++) map.set(paths[i], got.get(specs[i]) ?? null)
  return map
}

/**
 * 按被审面列出文件清单。必须与 readFace 同源同面：清单取自 A 面、内容读自 B 面，
 * 就是拿旧清单查新内容（AGENTS.md 守门取材面纪律）。
 */
export function listFacePathsFor(
  root,
  face,
  { timeout = 120000, paths, diffFilter = 'ACMR' } = {},
) {
  const pathspec = Array.isArray(paths) && paths.length ? ['--', ...paths] : []
  if (face === 'head')
    return gitRaw(['ls-tree', '-r', '--name-only', 'HEAD', '-z', ...pathspec], root, { timeout })
      .split('\0')
      .filter(Boolean)
  if (face === 'staged')
    return gitRaw(
      ['diff', '--cached', '--name-only', `--diff-filter=${diffFilter}`, '-z', ...pathspec],
      root,
      { timeout },
    )
      .split('\0')
      .filter(Boolean)
  return gitRaw(['ls-files', '-z', ...pathspec], root, { timeout })
    .split('\0')
    .filter(Boolean)
}

/**
 * 解析 `git diff --cached -U0` 输出：返回「文件绝对路径 → 该文件在索引面新增的行号集合」。
 *
 * 抽出来的起因：check-rounded-full / check-rounded-overflow / check-native-title-tooltip /
 * check-tailwind-class-conflict 四个门各写一份（928 / 894 字符同体），差异只有注释与
 * maxBuffer（前者 50MB、后两者用默认 64MB，结果等价）。这是「按行号判本次新增」这类门
 * 共用的底座，行号算错会让整道门指向错行。
 */
export function stagedAddedLines(root, { maxBuffer } = {}) {
  const result = new Map()
  let output
  try {
    output = gitRaw(
      ['diff', '--cached', '-U0', '--diff-filter=ACM', '--no-color'],
      root,
      maxBuffer ? { maxBuffer } : {},
    )
  } catch {
    return result
  }
  if (!output) return result

  let curFile = null
  let curLine = 0
  for (const raw of output.split('\n')) {
    if (raw.startsWith('+++ b/')) {
      const m = raw.match(/^\+\+\+\s+b\/(.+)$/)
      curFile = m ? path.join(root, m[1]) : null
      curLine = 0
      continue
    }
    if (raw.startsWith('diff --git')) {
      curFile = null
      curLine = 0
      continue
    }
    if (raw.startsWith('@@')) {
      const m = raw.match(/@@\s+-\d+(?:,\d+)?\s+\+(\d+)(?:,(\d+))?\s+@@/)
      curLine = m ? parseInt(m[1], 10) : 0
      continue
    }
    if (curFile && curLine > 0) {
      if (raw.startsWith('+') && !raw.startsWith('+++')) {
        if (!result.has(curFile)) result.set(curFile, new Set())
        result.get(curFile).add(curLine)
        curLine++
      } else if (raw.startsWith('-') && !raw.startsWith('---')) {
        // 删除行，不推进 curLine
      } else {
        curLine++
      }
    }
  }
  return result
}

export const __test__ = {
  egressFallbackPlan,
  GIT_EGRESS_NETWORK_VERBS,
  GIT_EGRESS_DIRECT_ARGS,
  GIT_EGRESS_TRANSPORT_RE,
  proxyConfiguredFor,
  isForceDirect,
  isTransportEgress,
  pruneEgressLedger,
  EGRESS_LEDGER_KEEP_DAYS,
  noteEgressDegradation,
  probeFaceSpec,
  describeProbe,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 按 git 版本(HEAD sha / 暂存面 ':')批量取一组文件正文,返回 path -> 文本 Map。
 * 取不到的文件对应值为 null(由调用方决定是否未判定)。
 * check-guarded-write-affected 与 check-identity-principal-source 共用。
 */
export async function revTextsOf(root, rev, files, { timeout = 120000 } = {}) {
  const out = new Map()
  if (!files.length) return out
  const specs = files.map((f) => (rev === ':' ? `:${f}` : `${rev}:${f}`))
  const got = await catBatch(root, specs, { timeout })
  for (let i = 0; i < files.length; i++) out.set(files[i], got.get(specs[i]) ?? null)
  return out
}
