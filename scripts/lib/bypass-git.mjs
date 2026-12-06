// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 对象空间落地 plumbing 的唯一实现(2026-09-27 立,工程工具收口票)。
 *
 * 成因(票面要求写进头注,这里只放共用层这份,各工具头注再放各自那半):
 * 主会话一轮交付 8 枚票,"对象空间落地"(临时 GIT_INDEX_FILE + hash-object + update-index +
 * write-tree + commit-tree + CAS update-ref)必须在共享工作区里做 —— 工作树副本常年滞后 HEAD,
 * 按 pathspec 交工作树就把别人已入库的行整批写回旧态(AGENTS §12 记过一夜三次自伤)。
 * 于是同一会话手写了 6 份近乎同形的落地脚本(land-r24 / reconcile-index / insert-live-doc /
 * append-eof / fix-runner-block / wire-gate-r24),全躺在 .ihui-agent/tmp/ 不受版本控制,
 * 且已经漂了三处(本票立项实测):
 *  ① 索引对齐判据:land-r24 判"索引==落地前 HEAD blob",reconcile-index 判"索引==父提交 blob" —— 同一条规矩两份实现;
 *  ② 零损失判据:wire-gate 用重复行计数当判据,把块内合法复用的 `  },` / 空串行误判成"凭空多出 1322 条",
 *     整块一次都没落地成功过,直到换成**结构等值**(new == 前缀 ⊕ 本块 ⊕ 后缀)才通过;
 *  ③ 字符串风格:wire-gate 用 JSON.stringify 生成块 ⇒ `id: "134"` 对一切按 `id: '(\d+)'` 解析注册表的判据
 *     (含守门 89 的撞号检测、也包括它自己的取号逻辑)隐身 —— 取号必须同时认单/双引号两种形态,产出一律单引号。
 * 这些工具不在仓里 = 下次会话要么带着同一个 bug 重新手写一遍,要么直接按 pathspec 交旧工作树。
 *
 * 本层只装 plumbing(派生传输 + blob 取数 + 临时索引提交 + CAS + 一份索引对齐判据);
 * 各工具自己的判据(锚点唯一性、取号规则、结构组装)刻意留在工具内 —— 不为了 DRY 把决策揉在一起。
 *
 * G-816708(2026-10-05)起本层再装**第二条落地契约**:`landsLedger()` / `rerunLedgerHeal()` ——
 * 旁路落地(`commit-tree` + CAS)结构上不跑任何钩子,所以挂在 `.husky/post-commit` 第 6 节的
 * 守门 71 台账自愈对旁路落地**结构性失明**(台账被滞后副本写回时,门的全量档点名已入库的红,
 * 而同一分钟的自愈日志写着"无缺失,无需回捞")。判据必须在真跑它的那一刻才成立,否则等于没有
 * (§1 为 `git-sync-converge` 补"落合并提交后就地补跑一次自愈"是同一原则),所以每一台旁路落地器
 * 都要在 CAS 成功出口自己补跑一次。补跑的派生/措辞只在 `lib/post-merge-ledger-sync.mjs` 那一份,
 * 本层加的只是"这次落地是否含台账"那条触发条件与大声点名 —— 两台落地器各写一份条件必然漂开
 * (本文件头注那三条漂移实例之一正是"同一规矩两份实现")。
 *
 * RP-71 / §0.3 起本层再装**第三条落地契约**:`landingExitWithHeal(baseCode, heal)` 把落地器原有
 * 结论与就地补跑自愈的结果折成最终退出码 —— `heal` 缺失 / `triggered=false` / `baseCode!==0` 一律
 * 原样返回 baseCode;baseCode===0 且自愈已触发时,跑成(`ran && ok`)⇒ 0,自愈未跑成 ⇒ **2 未判定**
 * (拒绝报绿,但落地内容不回滚、不判红)。各落地器必须消费 `rerunLedgerHeal()` 的返回值再走这里折算,
 * 不得再让末尾 process.exit 把自愈软设的退出码洗掉。
 *
 * 纪律(与本仓既有共用层同规):
 *  - git 一律**绝对路径**候选解析(AGENTS §5b"git 调用不得依赖环境";2026-10-08 起二进制取数走
 *    scripts/lib/face-reader.mjs 的 gitBinary(),与其同一条兜底链,不再抄第三份候选表)。
 *  - 每次派生带 `-c safe.directory=*` + windowsHide:true + 数字 timeout + 64MB maxBuffer(守门 52 / 80 的口径)。
 *  - `git()` 默认剥 GIT_INDEX_FILE —— 临时索引只许调用方显式经 opts.env 挂入,绝不允许从 caller shell 漏进来
 *    (漏进来就会把"对齐共享主索引"写成别人的临时索引,或反之)。
 *  - 临时索引/临时内容文件一律落 scripts/lib/scratch-dir.mjs(§26 唯一夹具落点),不写 os.tmpdir()、不落仓库树内。
 */

// 2026-10-08(gitRaw 型 B 批)git 出口收口(部分):本层两处自拼派生,`isAncestor()` 一处迁取材层
// scripts/lib/face-reader.mjs 的 `gitRaw`;`git()` 保留自拼(不可迁依据逐字见下)。行为面对照:
//  · isAncestor():二进制同一兜底链(层内 `resolveGitBin() || 'git'`,与本层旧 GIT_BIN 恒等);-C <root> 同;
//    旧 win32 附加的 `-c core.protectNTFS=false` 只作用于路径面(index/checkout 的路径校验),
//    merge-base --is-ancestor 只读提交图、无路径输入输出 ⇒ 无可观察输出面,随迁省去(层另带
//    core.quotepath=false,对本命令同样无涉);stdio 旧 'ignore'(三口全弃)→ 层无 input 态
//    ['ignore','pipe','pipe'](face-reader.mjs gitRaw 两态规则),stderr 由层收进异常消息、不外漏,
//    本命令无 stdout 消费 ⇒ 同面;timeout 旧 180s 显式保留(层默认 60s);maxBuffer 旧默认 1MB →
//    层 64MB(放宽;本命令 stdout 为空,判定面不变)。三态语义一字未动:rc=0 → true;rc=1 → false
//    (层把退出码带到 Undetermined.status);128 取不到对象 / 超时(signal 杀、status=null)/
//    派生故障(无 status)→ null —— 与旧 r.error/r.signal 分支同语义。层另带 EBUSY 兜底(净收益;
//    本调用无 stdin 管道,病窗两形态本就不发病)。
//  · git() 不迁(gitRaw 层盖不住的两条,逐字依据):① env 维度 —— 本函数默认剥 GIT_INDEX_FILE
//    (caller shell 残留的幽灵索引不得改变取材面,镜像测试 T2 钉此条)且显式注入调用方 env
//    (commitTreeWithIndex 的临时索引只许经 opts.env 挂入,绝不允许从 caller shell 漏进来),
//    而 gitRaw 的 opts 只有 {input,timeout,maxBuffer,binary},无 env 形态;② win32
//    `-c core.protectNTFS=false` 为 hash-object -w <scratch 路径> / update-index --cacheinfo 的
//    路径面所需,层不带此 -c。派生形态(execFileSync + stdio ['ignore','pipe','pipe'] + timeout
//    180s + 64MB maxBuffer)与失败语义一字未动。
//  · GIT_BIN 取数改走层 gitBinary()(返回值恒等 `resolveGitBin() || 'git'`,同一兜底链)——本文件
//    由此脱离型 B 判据(scripts/tests/face-reader.test.mjs 的 PATH_BOUND_GIT_BASELINE)。
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { gitBinary, gitRaw } from './face-reader.mjs'
import { mkScratch, rmScratch } from './scratch-dir.mjs'
// 旁路留痕的写口只有一份(lib/commit-attestation.mjs);这里不另开一本台账、不自己拼 JSONL 行。
import { readLedgerRecords, recordBypassLanding } from './commit-attestation.mjs'
import { gitCommitPaths } from './git-paths.mjs'
// G-816708:旁路落地后补跑台账自愈的**唯一派生出口**(命令行形状、派生参数、失败臂措辞都在那一份里,
// 与 git-sync-converge / union-converge 用的是同一个器物 —— 不另发明第二套调用协议)。
import { postMergeLedgerSync } from './post-merge-ledger-sync.mjs'

const GIT_BIN = gitBinary()
const DEFAULT_TIMEOUT_MS = 180_000
// 2026-12-06:64MB→256MB。同一族病:execFileSync 的 maxBuffer 一撞顶就抛 ENOBUFS,
// 而 ENOBUFS 时 e.status 是 undefined —— 调用方拿不到退出码,极容易被兜底成"未判定/失败",
// 表现成"git 莫名其妙报错"而不是"输出太大"。本仓对象量 64 万,`ls-tree -r` / `log --raw`
// 这类取全量的调用已在 38MB 量级,离 64MB 只差一倍。抬顶只占上限、不预分配。
const GIT_MAX_BUFFER = 256 << 20
export const ABSENT = 'ABSENT'
export const UNKNOWN = 'UNKNOWN'

/** 把 execFileSync 失败压成一行可读文本(取第一行;不吞整个对象)。 */
function gitErrText(e) {
  const raw = e?.stderr ?? e?.message ?? String(e)
  return String(raw).split(/\r?\n/)[0]
}

/**
 * 错误全文(不截首行)。git 有些报错把"哪个文件挡住了"放在第二行之后,
 * 只读首行就会把"锁残留"误判成别的失败 —— 2026-12-06 的 refs 锁就是这么藏住的。
 */
function gitErrAll(e) {
  const raw = e?.stderr ?? e?.message ?? String(e)
  return String(raw)
}

/**
 * 统一 git 派生。opts:
 *  - root:工作树根(必传;本层不猜"调用方站在哪")
 *  - env:追加环境变量(如 GIT_INDEX_FILE;默认环境里 GIT_INDEX_FILE 已被剥掉)
 *  - allowFail:失败返回 null 而非抛(用于"取不到"分支)
 *  - raw:true ⇒ 不 trim(取 blob 正文时必须,否则吃掉文末换行)
 */
export function git(args, opts = {}) {
  const { root, env = {}, timeout = DEFAULT_TIMEOUT_MS, allowFail = false, raw = false } = opts
  if (!root) throw new Error('git() 必须显式传 root(不猜调用方位置)')
  const baseEnv = { ...process.env }
  delete baseEnv.GIT_INDEX_FILE
  const full = ['-c', 'safe.directory=*']
  if (process.platform === 'win32') full.push('-c', 'core.protectNTFS=false')
  full.push('-C', root, ...args)
  try {
    const out = execFileSync(GIT_BIN, full, {
      encoding: 'utf8',
      windowsHide: true,
      timeout,
      maxBuffer: GIT_MAX_BUFFER,
      env: { ...baseEnv, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    return raw ? out : out.trim()
  } catch (e) {
    if (allowFail) return null
    throw new Error(`git ${args.join(' ')} 失败: ${gitErrText(e)}`)
  }
}

/**
 * 祖先判定:a 是否被 b 包含(a === b 也算)。返回 true / false / null。
 *
 * 为什么要单列一个出口,而不是让调用方各自 `git merge-base --is-ancestor` 看退出码:
 * execFileSync 对**非零退出**一律抛错,而这条判据的三种结果各有各的含义 ——
 * 0 = 是祖先;1 = git 明确说不是;128 及其它 = 对象根本取不到(未判定)。
 * 用 allowFail 的二值通道会把"未判定"折叠成"不是祖先",于是"我推的那枚没上远端"
 * 与"仓库处于半恢复态、对象读不到"在账面上长得一模一样。null 一律交调用方明写。
 * 只读判据,不产生任何写操作。
 */
export function isAncestor(a, b, { root }) {
  if (!root) throw new Error('isAncestor() 必须显式传 root(不猜调用方位置)')
  if (!a || !b) return null
  // 2026-10-08 迁 gitRaw(逐处行为对照见文件头"gitRaw 型 B 批"注)。三态语义一字未动:
  // rc=0 不抛 ⇒ true;rc=1 ⇒ false(层把退出码带到 Undetermined.status);128 取不到对象 /
  // 超时(signal 杀、status=null)/ 派生故障(无 status)⇒ null —— 与旧 r.error/r.signal 分支同语义。
  try {
    gitRaw(['merge-base', '--is-ancestor', a, b], root, { timeout: DEFAULT_TIMEOUT_MS })
    return true
  } catch (e) {
    if (e?.status === 1) return false
    return null
  }
}

/** 某 ref 下路径的 blob oid;取不到(路径不在该提交/该提交不存在)= ABSENT。 */
export function headBlobOf(ref, path, { root }) {
  const out = git(['rev-parse', '--verify', '--quiet', `${ref}:${path}`], { root, allowFail: true })
  return out === null ? ABSENT : out
}

/** 共享主索引里路径的 blob;索引里没有 = ABSENT;git 问不到 = UNKNOWN(不冒充 ABSENT)。 */
export function indexBlobOf(path, { root }) {
  const line = git(['ls-files', '-s', '--', path], { root, allowFail: true })
  if (line === null) return UNKNOWN
  if (line === '') return ABSENT
  const oid = line.split(' ')[1]
  return oid || UNKNOWN
}

/** 把文本写成 blob(hash-object -w,经临时夹具文件),返回 oid。 */
export function writeBlob(text, { root }) {
  const dir = mkScratch('bypass-blob-')
  try {
    const f = join(dir, 'content')
    writeFileSync(f, text, { encoding: 'utf8' })
    return git(['hash-object', '-w', f], { root })
  } finally {
    rmScratch(dir)
  }
}

/** 把工作树某路径的当前字节写成 blob(落地器"以盘上内容为准"的那条通道)。 */
export function writeBlobOfWorktree(path, { root }) {
  return git(['hash-object', '-w', '--', path], { root })
}

/**
 * 提交身份随调用一起给,不依赖"当前环境配过 identity"。
 *
 * 实测两处同型故障:① union-converge 头注记的那一次 —— 收敛器由 IHUI-DEPLOYLOOP 以服务身份
 * (LocalSystem)后台发起,而 user.name/user.email 只配在交互账户的 .gitconfig 里,于是
 * `commit-tree` 直接 `fatal: unable to auto-detect email address`,收敛一次都没成功过;
 * ② 本层的镜像测试 T5/T6/T8/T10 在**没有 global identity 的干净 shell**里恒红
 * (`Author identity unknown`)—— 与 ① 同一个成因,只是发生在测试面,长期被读成"环境不好"。
 * 取值与本仓既有三处字面量同源(`scripts/git-rebuild-local.mjs` 的 init 配置、
 * `scripts/git-sync-converge.mjs` 与 `scripts/union-converge.mjs` 各自的 GIT_IDENTITY);
 * 那三处是本票之前各写各的存量,**迁移到本出口**属另一票(动别人的热路径文件要与其持有者错开)。
 */
export const REPO_GIT_IDENTITY_ARGS = ['-c', 'user.name=智汇AGI社区', '-c', 'user.email=ok502319984@gmail.com']

/**
 * 临时索引提交:read-tree <baseRef> → 逐条 update-index --cacheinfo(或 --force-remove)→ write-tree → commit-tree。
 * 全程不触碰共享主索引、不触碰工作树(GIT_INDEX_FILE 只挂在本函数派生上)。
 * entries:[{path, blob}] 或 [{path, text}](text 走 writeBlob);也兼容单路径 {treePath, text|blob}。
 * 删除档(G-1080881,2026-10-07 补):entries 里写 `{path, deleted:true}` ⇒ 该路径从结果树里消失。
 *   这条出口此前不存在,所以每一次"旁路落地要删文件"都得像本层镜像测试 T11/T12 那样手搓临时索引,
 *   而手搓那份不会带上本函数的两条护栏(基底存在性、onTree 落地前校验)⇒ 删错的形状没人拦。
 *   硬要求两条:① deleted 项不得同时带 text/blob(带了就是自相矛盾,拒);② 该路径必须在 baseRef
 *   的树里**真的在位**(不在 ⇒ 拒)。第 ② 条是"声明的路径必须可被回读证明"这条仓规在删除侧的镜像:
 *   少它则一个拼错的路径会静默落成一枚"什么都没删"的提交,而调用方随后按声明去证明存在性时才发现扑空。
 * 返回 { tree, commit, entries:[{path,blob,deleted}] }(删除项 blob 为 null);传 onTree 时另可返回 { rejected }。
 *
 * onTree(tree) ⇒ 在 commit-tree **之前**拿树做校验的钩子(G-815985)。返回非空字符串即放弃提交,
 *   返回 { tree, commit: '', entries, rejected: <该字符串> }。放这里的理由是硬性的:
 *   若先 commit-tree 再校验,被拒的那枚就成了 unreachable commit —— 守门 30a 只看
 *   `git fsck --unreachable` 里的 `unreachable commit` 行,于是"一次被拦的落地"会给全仓
 *   埋一颗"下次提交必须先把这枚悬空 commit 备份成 tag"的地雷。树/blob 不在它的判据面内。
 */
/**
 * 运行态台账路径 —— **不得经任何旁路落地进 HEAD**(2026-10-23 立,实测)。
 *
 * `.ihui-agent/tmp/` 与 `.ihui-agent/state/` 是 gitignored 的本机现场(§15),而旁路落地
 * 结构性不跑钩子 ⇒ 提交链上的 `check-tracked-ignored`(门 236)对这条通道**看不见**。
 * 实测后果:plan-pointer-purge 每轮把取证台账(每轮新名字)落进 HEAD,清理侧逐枚
 * `git rm --cached`,合并侧又按对侧副本带回 ⇒ `git-sync-converge` 每轮被门 168 拦一次
 * (2026-10-23 同一晚撞两轮,只能靠应急变量放行)。生产者已改为只写盘;这里再从**落地原语**
 * 堵死这一族,免得下一个工具重犯。
 *
 * 有意为之的例外必须给理由(§0.10:多要一次定向说明,不多放一次跳门)。
 */
const RUNTIME_LEDGER_PATH_RE = /^\.ihui-agent\/(?:tmp|state)\//

export function commitTreeWithIndex({ root, parent, message, entries, treePath, text, blob, baseRef = 'HEAD', mode = '100644', onTree }) {
  // 运行态台账护栏**排在 writeBlob 之前**:被拒的一次落地不该顺手在对象库里留一枚孤儿 blob。
  // 单路径档(treePath/text)也覆盖 —— 那条通道同样绕过钩子。
  // `deleted:true` 的条目**必须放行** —— 取消跟踪正是这一族想要的运动方向;本护栏只拦"往里加"。
  for (const e of entries ?? [{ path: treePath }]) {
    if (!e || e.deleted === true) continue
    const p = e.path
    if (p === undefined || !RUNTIME_LEDGER_PATH_RE.test(p)) continue
    const reason = (process.env.IHUI_ALLOW_RUNTIME_LEDGER_LAND_REASON ?? '').trim()
    if (process.env.IHUI_ALLOW_RUNTIME_LEDGER_LAND === '1' && reason) {
      console.warn(`⚠️ 旁路落地运行态台账 ${p}(理由:${reason})—— 例外须可追责`)
      continue
    }
    throw new Error(
      `commitTreeWithIndex:${p} 落在 .ihui-agent/tmp|state(本机现场)⇒ 免检旁路会把它写进 HEAD,` +
        `而旁路不跑钩子 ⇒ 门 236 看不见;清理侧与合并侧随后互相对打(实测每轮被门 168 拦)。` +
        `改写成盘、不作为提交条目;确需例外:IHUI_ALLOW_RUNTIME_LEDGER_LAND=1 且 IHUI_ALLOW_RUNTIME_LEDGER_LAND_REASON=<理由>`,
    )
  }
  const norm = (e) => (e.deleted ? { path: e.path, deleted: true } : { path: e.path, blob: e.blob ?? writeBlob(e.text, { root }), mode: e.mode ?? mode })
  const list = entries ? entries.map(norm) : [{ path: treePath, blob: blob ?? writeBlob(text, { root }), mode }]
  // 删除档的两条护栏(头注):自相矛盾的声明一律拒,不猜调用方想干什么。
  for (const e of entries || []) {
    if (e.deleted && (e.text !== undefined || e.blob !== undefined)) {
      throw new Error(`commitTreeWithIndex:删除项 ${e.path} 同时带了 text/blob ⇒ 自相矛盾,拒`)
    }
    if (e.deleted && headBlobOf(baseRef, e.path, { root }) === ABSENT) {
      throw new Error(`commitTreeWithIndex:删除项 ${e.path} 在基底 ${baseRef} 的树里不在位 ⇒ 落地会静默变成"什么都没删",拒`)
    }
  }
  const dir = mkScratch('bypass-idx-')
  try {
    const idx = join(dir, 'index')
    const env = { GIT_INDEX_FILE: idx }
    git(['read-tree', baseRef], { root, env })
    for (const e of list) {
      if (e.deleted) {
        git(['update-index', '--force-remove', '--', e.path], { root, env })
        continue
      }
      git(['update-index', '--add', '--cacheinfo', `${e.mode},${e.blob},${e.path}`], { root, env })
    }
    const tree = git(['write-tree'], { root, env })
    const outEntries = list.map((e) => ({ path: e.path, blob: e.deleted ? null : e.blob, deleted: !!e.deleted }))
    if (typeof onTree === 'function') {
      const rejected = onTree(tree)
      if (typeof rejected === 'string' && rejected !== '') {
        // 只留下 unreachable tree/blob(30a 不判这两类),不产生任何 commit 对象。
        return { tree, commit: '', entries: outEntries, rejected }
      }
    }
    const commit = git([...REPO_GIT_IDENTITY_ARGS, 'commit-tree', tree, '-p', parent, '-m', message], { root, env })
    return { tree, commit, entries: outEntries }
  } finally {
    rmScratch(dir)
  }
}

/** HEAD 指向的完整 ref 名(detached ⇒ null;测试临时仓里分支名不固定,故现读而非写死 refs/heads/main)。 */
export function resolveHeadRef({ root }) {
  return git(['symbolic-ref', '-q', 'HEAD'], { root, allowFail: true })
}

/**
 * CAS update-ref:new 落盘且 old 仍是当前值 ⇒ true;old 已被别人推进 ⇒ false(调用方重读 HEAD 重试);
 * 其余失败(锁住 gitdir / ref 非法)照抛 —— 那是"跑不动",不是"抢输了"。
 *
 * **丢失集守卫(G-939,2026-10-21 补)**:CAS 只保证"当前值 == oldSha"这一格**原子性**,
 * 不保证**祖先性**。现读事故:枚 `12898ccd9bcb2b8e094e0057d94e0fab0380293a`(11 枚文件的功能提交)
 * 被并发 relay 重落 —— main 从 `72b3a20c50` CAS 到一枚"父=更早的 `573e171c72`"的同内容新提交,
 * CAS 恰好命中(ref 确实还停在 72b3a20c50),但 `rev-list new..old` = {72b3a20c50, 12898ccd9b},
 * 前者被重落等价顶掉、后者**整枚静默蒸发**,内容退回未提交态(台账 G-939;两道守门 100/168 是
 * 合并形态判据,对这种单亲重写结构上看不见)。
 * 本守卫的判据:`oldSha` 必须是 `newSha` 的祖先(`isAncestor` 三态,null ⇒ 判不出,fail-closed 照抛),
 * 否则枚举丢失集并拒绝 —— 仓内全部旁路落地器都以"现读 HEAD 为父"构造提交,丢失集恒空、守卫零感知;
 * 它拦的正是"重落到旧基底/把 ref 往回搬"这一型。**有意回退**(如 plan-tasks-merge 复验不过回退
 * 自家刚落的那枚)必须显式传 `allowNonFastForward: '<非空理由>'`,理由随 ⚠️ 行打印留痕;
 * 空串/纯空白不构成理由。方向与收敛器一致:判不出不当"判过了",拦下喊话不当静默放行。
 */
/**
 * 存量「给不出 oldSha」的调用方白名单(票 2026-11-09「没 CAS 的 update-ref 不许存在」)。
 *
 * 逐条必须写明 file:line / 谁在用 / 为什么暂时免 / 迁移计划 —— 白名单不是免死金牌,
 * 迁移计划过期不还的条目由 `scripts/tests/landing-ref-cas.test.mjs` 侧的形状锁逼人看。
 * 现读结论:本仓生产调用方**全部**能现读 oldSha(现读 HEAD / 父提交 / CAS 前像),
 * 因此这里刻意留空。新增调用方请直接传 oldSha;首建 ref 用 40 个 `0`(git 语义 = 必须不存在)。
 */
export const CAS_OLD_ALLOWLIST = []

const OID_RE = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/

/**
 * CAS 参数校验(实测语义,不是建议):**oldSha 一旦给了就必须是完整 oid**。
 * 空串 / `HEAD` / 短 sha 一律 throw —— 它们要么让 `update-ref` 退化成无 CAS 的盲写
 * (`git update-ref <ref> <new> ""` 会把 "" 当"必须不存在"以外的宽松语义),
 * 要么根本判不出"抢没抢到"。只有 `undefined`(真没有旧值)才允许走显式豁免。
 */
function assertCasArgs(newSha, oldSha, { allowUnconditional, reason }) {
  if (oldSha === undefined) {
    if (allowUnconditional !== true)
      throw new Error(
        'casUpdateRef:缺 oldSha ⇒ 拒绝盲写(update-ref 无旧值 = 无 CAS,06:25 那类非快进改写正是这条路)。' +
          '确有"无旧值"的合法场景请显式传 allowUnconditional:true 并给非空 reason(该行即留痕)。',
      )
    if (String(reason ?? '').trim() === '')
      throw new Error('casUpdateRef:allowUnconditional 必须配非空 reason(空理由不构成豁免)')
    return
  }
  const old = String(oldSha)
  if (old.trim() === '')
    throw new Error('casUpdateRef:oldSha 传了空串 ⇒ 拒绝(空串不是"没有旧值";要用无旧值请传 undefined 并显式豁免)')
  if (!OID_RE.test(old))
    throw new Error(
      `casUpdateRef:oldSha 必须是完整 oid(40/64 位小写十六进制),收到 "${old.slice(0, 20)}" ⇒ 拒绝(` +
        '短 sha / HEAD / 分支名都判不出"抢没抢到",等于无 CAS)',
    )
}

/**
 * 把 git 自报"挡住我"的那一枚 ref 锁**改名**出 refs 面(2026-12-06,refs 面 G-262)。
 *
 * 立因(实测,不是推演):本机 `update-ref` 的 lock→rename 那一步会被文件系统拦截,
 * 于是**每一次** CAS 都可能把锁留在原地;而锁一旦在,后续 update-ref 全部报
 * `Unable to create '…/HEAD.lock': File exists`. 原实现把这句并进 `/cannot lock ref/`
 * 一律 `return false`(当成"CAS 抢输了"),调用方于是无限重试空转 —— 现象是
 * "不落地、不报错、也不动",我一整天在手工移锁,自动落地器全部等死。
 *
 * 三条纪律:
 *  ① **只碰 git 在报错里点名的那一条路径** —— 不扫描、不推断、不批量,天然避碰别人的活锁;
 *  ② **不是 unlink 是 rename**:本机删除类操作(unlink/Remove-Item/del)被同一层拦截、静默无效,
 *     只有改名生效(与"移走 pack 必须 Move-Item"同源);落点必须在 gitdir 内且**不在 `refs/` 下**
 *     ——`refs/` 里留任何 `.stale-*` 都会被 git 当成 ref 名报 bad object、连带 fetch 失败(2026-11-22 事故);
 *  ③ **年龄闸 10s**:update-ref 持锁是毫秒级,超 10s 的不可能是活锁;不到 10s 一律不动,
 *     宁可失败也不误伤正在写的进程。
 *
 * @returns {boolean} 是否真的移走了一枚
 */
function reapRefLock(lockPath, { root, minAgeMs = 10_000, now = Date.now() } = {}) {
  try {
    if (!lockPath || !existsSync(lockPath)) return false
    const st = statSync(lockPath)
    const ageMs = now - st.mtimeMs
    if (ageMs < minAgeMs) return false
    const gd = String(git(['rev-parse', '--absolute-git-dir'], { root, allowFail: true }) ?? '').trim()
    if (!gd) return false
    const parking = join(gd, 'ihui-quarantine', 'reaped-ref-locks')
    mkdirSync(parking, { recursive: true })
    const leaf = String(lockPath).replace(/^.*[\\/]/, '')
    renameSync(lockPath, join(parking, `${leaf}.${now}`))
    console.log(
      `🧹 落地清障:${lockPath} 龄 ${Math.round(ageMs / 1000)}s 是残留锁(不是活锁)⇒ 改名出 refs 面,重试一次`,
    )
    return true
  } catch {
    return false
  }
}

export function casUpdateRef(
  newSha,
  oldSha,
  { root, ref, allowNonFastForward = '', allowUnconditional = false, reason = '' } = {},
) {
  assertCasArgs(newSha, oldSha, { allowUnconditional, reason })
  const target = ref ?? resolveHeadRef({ root })
  if (!target) throw new Error('HEAD 处于 detached 状态 ⇒ 无法 CAS,拒绝盲写')
  // 全 0 的 old 是 git 的"必须不存在"语义(首建 ref):它不是祖先,不能进 G-939 的祖先性判定。
  const zeroOld = typeof oldSha === 'string' && /^0+$/.test(oldSha)
  if (oldSha && newSha && newSha !== oldSha && !zeroOld) {
    const anc = isAncestor(oldSha, newSha, { root })
    if (anc === null)
      throw new Error(
        `casUpdateRef:${oldSha.slice(0, 11)}→${newSha.slice(0, 11)} 的祖先关系问不到(半恢复仓/对象缺失)⇒ fail-closed,拒绝写`,
      )
    if (anc === false) {
      const dropped = git(['log', '--format=%h %s', '--max-count=50', `${newSha}..${oldSha}`], { root, allowFail: true })
      const lines = (dropped ?? '').split(/\r?\n/).filter(Boolean)
      const shown = lines.length ? `\n  丢失集(${lines.length}${lines.length >= 50 ? '+' : ''} 枚,可达 old 不可达 new):\n${lines.map((l) => `    ${l}`).join('\n')}` : '\n  (丢失集枚举取不到 ⇒ 按非空对待)'
      const reason = String(allowNonFastForward ?? '').trim()
      if (!reason)
        throw new Error(
          `casUpdateRef:非快进重写 ⇒ 拒(G-939 丢失集守卫;CAS 只保原子性不保祖先性,这一型曾整枚吞掉 12898ccd9b)${shown}\n  有意回退请显式带 allowNonFastForward 理由;重落请先让被丢的提交回到 new 的祖先链(merge/rebase 现读 HEAD),不要把别人已入库的现场抹掉。`,
        )
      console.log(`⚠️ casUpdateRef 非快进重写被显式放行(allowNonFastForward="${reason}")${shown}`)
    }
  }
  try {
    if (oldSha === undefined) {
      // 显式豁免档(必须由调用方举 allowUnconditional:true + 非空 reason):这一行即留痕。
      console.log(
        `⚠️ casUpdateRef 无旧值写入被显式放行(ref=${target},reason="${String(reason).trim()}")—— 无 CAS,事后靠这一行归因`,
      )
      git(['update-ref', target, newSha], { root })
    } else {
      git(['update-ref', target, newSha, oldSha], { root })
    }
    return true
  } catch (e) {
    const t = gitErrText(e)
    // ★ 2026-12-06 refs 面 G-262:先分"锁残留"与"CAS 抢输",这两件事的处置正相反。
    //   锁残留 = 原地死锁(重试一万次也不会变),要清障后重试一次;
    //   CAS 抢输 = 别人先落,要老实 return false 让调用方重算。
    //   原实现不分,一律 false ⇒ 自动落地器反复空转,一整天靠人工移锁。
    const lockRefused = gitErrAll(e).match(/Unable to create '([^']+\.lock)'/)
    if (lockRefused && reapRefLock(lockRefused[1], { root })) {
      try {
        if (oldSha === undefined) git(['update-ref', target, newSha], { root })
        else git(['update-ref', target, newSha, oldSha], { root })
        return true
      } catch (e2) {
        const t2 = gitErrText(e2)
        if (/cannot lock ref|old value|but expected|was no longer expected/i.test(t2)) return false
        throw e2
      }
    }
    if (/cannot lock ref|old value|but expected|was no longer expected/i.test(t)) return false
    throw e
  }
}

/**
 * **自动化旁路提交也要留痕**(2026-10-11 立,判读"本机可疑"那一格时逼出来的洞)。
 * 现象:每天有若干提交由 post-commit 的归档器 / 台账自愈器 / 排空器 / 注册表插入器 / 副本清行器经
 * `commit-tree + CAS` 落地 —— 这条通道结构上不跑钩子,而这五个写入者**都不写旁路留痕**,
 * 于是总量统计只能把它们留在 unknown。现读口径(数字一律重跑,勿照本行派单):
 * `node scripts/plan-bypass-ledger-report.mjs --since 2026-10-09 --json` 给 `unknownWitnessed` 18,
 * 按提交主题粗分(启发式,不是留痕判据)得 归档 3 + 自愈回捞 10 = **13 枚属本型**,另 5 枚是普通
 * `fix/feat` 提交(那一格才是真该逐枚读钩子日志定性的)。留痕不是为了好看:**没有留痕,
 * "自动化把提交绕过了门禁"这件事和"有人 --no-verify 塞了一枚红"在两行文本上同形。**
 * 三条不许漂:
 *  ① 声明面**自己从提交对象取**(`diff-tree --root -z`),不由调用方手抄 —— 抄一份就会漏抄;
 *  ② 同一枚已有留痕 ⇒ 跳过(调用方自己已 attest 的四家不在此列,去重让"一本台账一种事实"成立);
 *  ③ 取不到路径 ⇒ 拒写并给原因(`buildBypassRecord` 明令 declaredFiles 非空),**不写空清单**。
 * 永不抛:留痕失败不得改变调用方的落地结论(它已经在 HEAD 上了),但必须把 why 交回调用方喊出来。
 */
export function attestBypassCommit(sha, { root, source = 'bypass-git:casUpdateRef', reason, headBefore } = {}) {
  try {
    const existing = readLedgerRecords(root)
    if (existing.ok && existing.records.some((r) => r.landedSha === sha)) return { ok: true, skipped: 'already-recorded' }
    const files = gitCommitPaths({ sha, root })
    if (files.length === 0) return { ok: false, why: '该提交取不到任何路径 ⇒ 空声明面不该留痕(留了等于伪造声明)' }
    return recordBypassLanding({ root, landedSha: sha, declaredFiles: files, source, ...(headBefore ? { headBefore } : {}), ...(reason ? { reason } : {}) })
  } catch (e) {
    return { ok: false, why: `留痕派生失败:${String(e?.message ?? e).slice(0, 200)}` }
  }
}

/** 行级结构等值(零损失判据的原子比较)。 */
export function sameLines(a, b) {
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((l, i) => l === b[i])
}

/** 同步等待(不派生控制台程序;reconcile-index 旧版用 cmd timeout 等待,在守门 52 的射程里)。 */
export function sleepMs(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

function indexLockPath({ root }) {
  const gd = git(['rev-parse', '--git-dir'], { root })
  return join(resolve(root, gd), 'index.lock')
}

/**
 * 把共享主索引逐路径对齐到新 blob。**只有一条实现**(land-r24 与 reconcile-index 曾各写一份并漂开):
 * 动某路径 ⇔ 索引里没有它,或索引 blob == **父提交**(= 本次 CAS 的旧值那一枚提交)在该路径的 blob。
 * 两者都不成立 ⇒ 别人已真暂存 ⇒ 一律不动并点名"归属他人"。锁在位时按轮等待;锁龄超上限不代删。
 * **删除与改动同判据**:新 HEAD 里没有这条路径时,"索引==父提交态"就清掉索引里的残留(不留 `D ` 幽灵,
 * 否则任何人一次不带 pathspec 的提交会把刚删的文件加回 HEAD —— 本仓一枚孤儿组件因此连着复活四次);
 * "索引里没有"算已就位;"索引≠父提交态"仍归他人不动。
 * 返回 { moved, already, skipped:[{path,reason}], undetermined:[{path,reason}], lockAbandoned, failed }。
 * **四个桶在每一条出口都必须是数组**(让路档与"轮次耗尽/持续失败"档也一样,零条就是空数组):
 * 曾有两处把 moved/already 写成数字 0,下游 `[...(align.moved ?? [])]` 里 `0 ?? []` 仍是 0 ⇒
 * `TypeError: 0 is not iterable`(Z42 实测崩型;Z63 在消费侧加归一化守卫兜住,Z69 在这一侧治本)。
 * 计数一律由消费方 `桶.length` 现算,本层不代算 —— 把"没对齐"写成 0 会被读成"对齐了 0 个"。
 */
export function alignSharedIndex({
  root,
  paths,
  parentRef,
  rounds = 20,
  waitMs = 6_000,
  lockMaxAgeMs = 120_000,
}) {
  const lock = indexLockPath({ root })
  for (let round = 1; round <= rounds; round++) {
    if (existsSync(lock)) {
      let age = 0
      try {
        age = Date.now() - statSync(lock).mtimeMs
      } catch {
        /* 锁刚被释放,下一轮重判 */
      }
      if (age > lockMaxAgeMs) {
        return { moved: [], already: [], skipped: [], undetermined: [], lockAbandoned: true, failed: false }
      }
      sleepMs(waitMs)
      continue
    }
    const moved = []
    const already = []
    const skipped = []
    const undetermined = []
    try {
      for (const p of paths) {
        const want = headBlobOf('HEAD', p, { root })
        const cur = indexBlobOf(p, { root })
        if (want === ABSENT) {
          // 本次提交把这条路径**删掉**了 ⇒ 索引里也不该再留着它。
          // 判据与"改动"档同形,不是另立一套:索引没有 ⇒ 已就位;索引==父提交态 ⇒ 是本次删除的残留,清掉;
          // 否则别人真暂存过 ⇒ 归属他人,一律不动。
          // 为什么不能像旧版那样一句"HEAD 里没有这条 ⇒ 无法对齐"就放过:那会让索引留着旧 blob、
          // `git status` 显一条 `D `,此后任何人一次不带 pathspec 的普通提交就把刚删的死文件**加回 HEAD**
          // —— 本仓一枚孤儿组件被这样连着复活四次(2026-09-27 至 09-28),而每次复活都让引用它的
          // 语言包判据红在干净 HEAD 上(恒红门 ⇒ 各会话被逼跳门 ⇒ 全部守门作废)。
          if (cur === UNKNOWN) {
            undetermined.push({ path: p, reason: '索引问不到(git 不可达) ⇒ 删除残留无从判定' })
            continue
          }
          if (cur === ABSENT) {
            already.push(p)
            continue
          }
          const parentBlobForDelete = headBlobOf(parentRef, p, { root })
          if (cur === parentBlobForDelete) {
            git(['update-index', '--force-remove', '--', p], { root })
            moved.push(p)
          } else {
            skipped.push({
              path: p,
              reason: `索引=${String(cur).slice(0, 9)} ≠ 父提交态 ⇒ 别人已暂存,归属他人,不代删`,
            })
          }
          continue
        }
        if (cur === UNKNOWN) {
          undetermined.push({ path: p, reason: '索引问不到(git 不可达)' })
          continue
        }
        if (cur === want) {
          already.push(p)
          continue
        }
        const parentBlob = headBlobOf(parentRef, p, { root })
        if (cur === ABSENT || cur === parentBlob) {
          git(['update-index', '--add', '--cacheinfo', `100644,${want},${p}`], { root })
          moved.push(p)
        } else {
          skipped.push({
            path: p,
            reason: `索引=${String(cur).slice(0, 9)} ≠ 父提交态 ⇒ 别人已暂存,归属他人,不动`,
          })
        }
      }
      return { moved, already, skipped, undetermined, lockAbandoned: false, failed: false }
    } catch (e) {
      if (round === rounds) {
        return {
          moved: [], already: [], skipped: [], undetermined: [],
          lockAbandoned: false, failed: true, error: gitErrText(e),
        }
      }
      sleepMs(waitMs)
    }
  }
  return { moved: [], already: [], skipped: [], undetermined: [], lockAbandoned: false, failed: true, error: '轮次耗尽' }
}

/**
 * 台账的仓库相对路径(逐字比较)。git 的 pathspec 是大小写敏感的规范名,落地器声明的也是它,
 * 所以这里不做大小写折叠 —— 折叠会把 `project_plan.md`(另一个仓里的同名文件)也算成台账。
 */
export const LEDGER_DOC = 'PROJECT_PLAN.md'

/**
 * 这次落地的路径里有没有台账?只判**声明的落地面**,不判"消息里提到了它"(LAND_MSG / LIVE_MSG 是
 * 提交信息文本,不是路径 —— 本仓为这一格踩过取证坑)。分隔符与 `./` 前缀归一是唯一的形态处理。
 */
export function landsLedger(paths) {
  const norm = (p) =>
    String(p ?? '')
      .replace(/\\/g, '/')
      .replace(/^\.\//, '')
  return (Array.isArray(paths) ? paths : []).some((p) => norm(p) === LEDGER_DOC)
}

/**
 * G-816708:旁路落地器在 CAS 成功出口**就地补跑一次台账自愈**。
 *
 * 为什么必须由落地器自己跑:钩子对 `commit-tree` 那一族结构性不跑 ⇒ 自愈挂在 `.husky/post-commit`
 * 就等于对旁路落地永不触发;而"账面读起来像每轮都跑过、什么都没缺"正是本票的成因。
 *
 * 用**提交档**(`--heal --commit`)而不是报告档,一行理由:这一跑是**钩子的替身**,替身必须与原件
 * 同形 —— 原件(`.husky/post-commit` 第 6 节)跑的就是 `--heal --commit`,只给报告档等于把
 * "回补"留给下一个人(plan-union-merge 那条先例写的就是这句),而旁路落地缺的恰恰是已入库那一档。
 *
 * **不成环**(票面硬要求,三条都是既有事实而不是新造的旗):
 *  ① 恢复提交由 `commit-tree` + `update-ref` 产生 ⇒ 钩子结构性不跑 ⇒ 永远不会回调本落地器;
 *  ② 幂等判据已在生产侧:该档只在 HEAD 真的缺登记行时才建提交,补完后再扫一次即
 *     "无缺失,无需回捞"(`heal()` 的 `headMissing.length === 0` 那一支),故严格收敛、不会自激;
 *  ③ 规模安全闸(>40% 判基线异常)拒绝写盘并返回 1 ⇒ 异常形态只会喊,不会连着产提交。
 * 紧急旗沿用**既有**那一个:`HUSKY_SKIP_PLAN_HEAL=1` 由 `.husky/post-commit` 读;本器刻意**不**读它 ——
 *  给落地器同一个逃生舱等于把本票要闭的那个洞重新开一条(旁路落地不跑钩子,那面旗在钩子里才有意义)。
 *
 * 谁在调用本出口(逐台点名,少一台就是该型缺陷没兜住):
 *  · 已接补跑并折算:`object-space-land.mjs` · `live-doc-edit.mjs` ·
 *    `plan-tasks-merge.mjs`(方案 A:9 站收返回值 + landingExitWithHeal 折算)
 *  · 早已接(先例,走的是同一个器物):`git-sync-converge.mjs` / `union-converge.mjs`
 *    (收敛器刻意"失败不阻断收敛,下一枚走钩子的提交仍会再兜一次",不改本轮结论)
 *
 * 失败仍一律**大声点名**,但按 RP-71 / §0.3 的新契约:**落地内容不回滚、不判红,调用方却必须以
 * exit 2 记未判定、拒绝报绿**(与 lib/post-merge-ledger-sync.mjs 第 2 条同规:零丢失自证已经通过的
 * 落地,不该被一次补跑没跑成判成失败;但"没跑成"必须被喊出来,且不得静默报绿 —— 静默的自愈等于
 * 没有自愈)。退出码折算统一走下方 `landingExitWithHeal`,本函数只如实返回 `ran/ok`、不改退出码本身
 * —— 这**不等于**"失败也不影响退出码":折算统一交给 `landingExitWithHeal`,调用方**必须消费返回值**
 * 去折最终退出码,否则自愈跑而未成会被静默吞成报绿。
 *
 * @param {{root:string, paths:string[], log?:Function, loud?:Function}} a
 * @returns {{triggered:boolean, ran:boolean, ok:boolean, why:string}}
 */
export function rerunLedgerHeal({
  root,
  paths,
  log = (s) => console.log(s),
  loud = (s) => console.error(s),
} = {}) {
  if (!landsLedger(paths)) return { triggered: false, ran: false, ok: true, why: '' }
  log(
    `🩹 [G-816708] 本次落地声明含 ${LEDGER_DOC} ⇒ 就地补跑守门 71 台账自愈` +
      `(` +
      '`node scripts/check-plan-line-loss.mjs --heal --commit`' +
      `;旁路落地不跑钩子,这一跑就是 post-commit 第 6 节的替身)`,
  )
  const r = postMergeLedgerSync({ root, log })
  if (!r.ran)
    loud(
      `❌ [G-816708] 台账自愈**未派生成功**(这不等"跑过且没问题"):${r.why}\n` +
        `   本轮台账的登记行缺失此刻无人核过 ⇒ 请手工补跑:node scripts/check-plan-line-loss.mjs --heal --commit`,
    )
  else if (!r.ok)
    loud(
      `❌ [G-816708] 台账自愈**跑而未成**(rc≠0/超时):${r.why}\n` +
        `   这一轮的"缺不缺登记行"没有任何一面得出过结论 ⇒ 不得当成"什么都没缺";手工补跑:node scripts/check-plan-line-loss.mjs --heal --commit`,
    )
  return { triggered: true, ran: r.ran, ok: r.ok, why: r.why }
}

/**
 * RP-71 / §0.3:把落地器原有结论与「就地补跑台账自愈」的结果折成最终退出码(纯函数,不写盘不打日志)。
 *  - `heal` 缺失或 `triggered=false`(本次落地不含台账)、`baseCode!==0`(落地器自己已有结论)⇒ 原样返回;
 *  - 自愈跑成(`ran && ok`)⇒ 0;
 *  - 自愈跑而未成 / 未派生成功 ⇒ **2 未判定**(不是 1:不判红、不回滚,只拒绝报绿)。
 * @param {number} baseCode
 * @param {{triggered:boolean, ran:boolean, ok:boolean, why:string}|null|undefined} heal
 * @returns {number}
 */
export function landingExitWithHeal(baseCode, heal) {
  if (!heal || !heal.triggered) return baseCode
  if (baseCode !== 0) return baseCode
  return heal.ran && heal.ok ? 0 : 2
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
