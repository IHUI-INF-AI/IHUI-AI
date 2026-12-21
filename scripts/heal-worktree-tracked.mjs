// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// scripts/heal-worktree-tracked.mjs
/**
 * 工作区"已跟踪文件存续性"自愈(2026-09-23 立)。
 *
 * 成因:本机宿主清理层会**成批删除工作区里的目录**(实测同日三轮:137 个 → 27 个 → 1 个,
 * 命中 `tests/`、`__tests__/` 整目录、`installer-assets` 下 `assets-NNN` 的 bmp 资源、4 个在役守门脚本)。
 * `.git`/嵌套 ref 早有 `git-guardian` 分层自愈,但**工作区文件存续性无人管** ——
 * 缺失只体现为 `git status` 一片 ` D`,下一次提交就会把它们从版本树里删掉(等价静默回滚)。
 *
 * 判据(三条同时成立才恢复,任一不成立一律不碰):
 *   ① 工作区缺该文件(`git status` 的 ` D`);
 *   ② 索引里的 blob == HEAD 里的 blob —— 说明**没人对它做过任何暂存**(含 `git rm` 暂存删除),
 *      所以它是被外部清掉的,不是他人在制改动;
 *   ③ HEAD 中该路径确实存在。
 * 因此本脚本恢复的内容全部按定义零独有数据,不会覆盖任何人的未提交工作。
 *
 * 用法:
 *   node scripts/heal-worktree-tracked.mjs              # 检出即恢复
 *   node scripts/heal-worktree-tracked.mjs --dry-run    # 只报告不写盘
 *   node scripts/heal-worktree-tracked.mjs --self-test  # 独立临时仓端到端演练
 *   node scripts/heal-worktree-tracked.mjs --json       # 供 git-guardian 巡检读取
 *   node scripts/heal-worktree-tracked.mjs --check      # 只判不改 + 有可恢复项即 exit 1(CI/巡检口径)
 *   node scripts/heal-worktree-tracked.mjs --align-drift # 对齐"幻影漂移" + 恢复"旁路提交孤儿路径"(第四层)
 *   node scripts/heal-worktree-tracked.mjs --declare-deletion <path>... --reason "<≥10字>" [--until YYYY-MM-DD]
 *                                                       # 记一张"整文件有意删除"通知书(只写台账,不删不恢复)
 *   node scripts/heal-worktree-tracked.mjs --revoke-deletion <path>...   # 撤回通知书(其余行逐字保留)
 * 紧急跳过:IHUI_SKIP_WORKTREE_HEAL=1
 * 活工作保护窗:IHUI_ALIGN_DRIFT_FRESH_GUARD_SEC(默认 600,0=关闭 —— 最近被写过的文件不判不还原)
 * 活工作二审(2026-10-29 立,与上一条**互补**):即使内容逐字节等于某祖先版本,只要工作树那一份
 *   比"HEAD 那一版被提交的时刻"更晚写下,就判为在飞编辑/正当恢复,不还原并逐条点名。
 *   上一条挡的是"写完立刻被判"的窄缝(墙钟 600s),这一条不随任务时长失效 —— 事故根因见
 *   splitLiveRestorePaths 头注(补回历史内容 == 幻影漂移,内容上同形)。
 *
 * 分层:第一层 findOrphanedDeletions+heal(` D` 外部删除)、第二/三层 refreshStaleIndex+alignDrifts
 * (` M ` 落后索引与幻影漂移)、第四层 restoreBypassOrphans(2026-09-26 补:HEAD 有 / 索引无 / 盘无,
 * 前三层判据都从"索引里的 blob"出发,这一型索引里根本没有 blob,结构上永不成立 —— 只在 --align-drift 档执行)。
 *
 * 两条 2026-09-30 的收口(票面 G-794 / G-742,读这两段再改本文件):
 *  ① **锁不是崩溃的理由**。`index.lock` 由并行会话持有时,写索引那条路一律"本层跳过 + 一行原因"
 *     并按三态分档(被持有 / 疑似悬挂 / 此刻已解除 / 判不出),四种措辞的处置不同;非锁故障照旧上抛,
 *     **绝不伪装成让路**。旧行为是 refreshStaleIndex 末尾一条裸奔的 `update-index` 把异常冒到
 *     main() ⇒ exit 2 ⇒ 那一轮三层连带不执行,而守护"健康时不写行"把崩溃与平静写成同一件事。
 *     本层永不代删、也不抢别人的锁(§12 铁律);`--check`/`--dry-run` 结构上进不到写循环。
 *  ② **祖先窗口只许有一份**,住在守门 84(`windowFor`/`ancestorWindow`);本器原先自带 30 枚的浅窗口
 *     并且只给布尔,于是"窗外还有更早版本"与"不是回写"同形,账面写成"无需对齐"。现四态判定
 *     (proven / absent / beyond-window / undetermined),后两态一律**不动 + 逐条点名**。
 *     本层刻意**不**为补这一格跑无界遍历:现测真仓一次全深度 `git log -- <热档>` >120s
 *     (2026-09-30 现读:58 个可判定路径全深度问一遍约 4 分钟),而本层每 2 分钟一轮 —— 出口是
 *     逐条 `git log --find-object=<blob> -- <path>` 人工定性,不是把门弄绿。
 */
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
// git 派生一律走共用层 scripts/lib/face-reader.mjs(2026-09-25 收口):绝对路径 git +
// `safe.directory` + `core.quotepath=false` + windowsHide + 显式接管 stdio(钩子/计划任务
// 派生下裸 'git' 依赖 PATH 会直接找不到二进制,而"自愈静默失效"正是本层要防的那一类)。
// 判据复用守门 84(§22d 已把 CLI 入口与导出分离,import 不会触发副作用)
// G-742(2026-09-30 接):祖先窗口**只许有一份**,住在守门 84。本器原先自带 `--max-count=30`,
// 比 84 的 40/活档 400 更浅 —— 两条尺子量同一件事却各留一个上限,于是 84 判得出"把历史版本写回
// 来了"而自愈层看不见,账面表现为"无需对齐"(实测 .github/workflows/ci.yml 与 apps/api/src/index.ts)。
// `ancestorWindow` 同时把"窗口确证用尽"这一维带回来,本器才可能把"没看到"与"没有"分成两件事说。
import { analyze, ancestorWindow, windowFor } from './check-stale-revert.mjs'
// ②′ 通道要读两面内容(索引 blob 与 HEAD blob)—— 一律走 face-reader 那一份取材层,
// 不在本器里自拼 `git show`(守门 118:引了层却自己读内容 = 半接线)。
import { catBatch, catBatchOids, catBatchSizes, gitRaw } from './lib/face-reader.mjs'
// 第五层「落地欠回写」要问"这份陈旧是哪一枚旁路落地造成的",留痕台账是唯一出处
import { BYPASS_KIND, ledgerPath, readLedgerRecords } from './lib/commit-attestation.mjs'
// §26:新增临时夹具唯一落点(mkScratch 不落 os.tmpdir、不落仓库树内)。第四层取证用。
import { mkScratch, rmScratch } from './lib/scratch-dir.mjs'
import { makeRegistrar } from './lib/selftest-registrant.mjs'
// 2026-11-04:整文件有意删除的**通知书**通道。判据与三态解析只许有一份实现(§0.6),
// 本器只消费 `readFileDeletionNotices` / `isDeletionDeclared`,不在这里另造解析器。
import {
  INTENTIONAL_FILE_DELETION_FILE,
  NOTICE_REASON_MIN,
  isDeletionDeclared,
  normalizeNoticePath,
  readFileDeletionNotices,
} from './lib/intentional-file-deletion.mjs'
import { flagValue } from './lib/flag-value.mjs'
import { normalizeDotSlashPath } from './lib/script-utils.mjs'
// 2026-11-05 结构缺陷票③:第四层反向例外 —— HEAD 里仍被引用的路径,即使父树全在位也恢复。
import { findReferencersInRev } from './lib/rev-reference-graph.mjs'
import { resolveWriteLockDir } from './lib/git-dir-boundary.mjs'

export const SKIP_ENV = 'IHUI_SKIP_WORKTREE_HEAL'

/** 本脚本认得的所有旗标(值不在此列 —— 带值的老写法按"不认识"处理)。 */
const HEAL_KNOWN_FLAGS = new Set([
  '--check',
  '--dry-run',
  '--align-drift',
  '--align-debt',
  '--json',
  '--help',
  '-h',
  '--self-test',
  '--declare-deletion',
  '--revoke-deletion',
  '--reason',
  '--until',
])

/**
 * 运行档判定(纯函数,不碰 IO)。
 *
 * §5b 承诺 `--check` 零副作用;手滑一枚旗标(`--hlep` / `--check=1`)绝不按真恢复执行,
 * 而是**降到只读**并把降级事实点出来(静默少做比报错更坏)。
 */
export function healRunMode(argv = []) {
  const tokens = Array.isArray(argv) ? argv.map(String) : []
  const unknown = tokens.filter((t) => t.startsWith('-') && !HEAL_KNOWN_FLAGS.has(t))
  const help = tokens.includes('--help') || tokens.includes('-h')
  const selfTest = tokens.includes('--self-test')
  const check = tokens.includes('--check')
  const dryRun = check || tokens.includes('--dry-run') || unknown.length > 0
  return {
    dryRun,
    degradedToReadOnly: unknown.length > 0 && !check,
    unknown,
    help,
    selfTest,
    check,
  }
}

/**
 * 本自愈的派生出口。**`timeout: 0` 是刻意的**:共用层默认为只读派生封顶 60s,而本脚本的
 * `g` 同时承载写操作(`update-index` / `read-tree` / `restore`)—— 写操作中途被 SIGTERM
 * 可能留下 `.git/index.lock`,把一次挂起换成全局阻塞(守门 80 的口径正是"只给只读动词加
 * timeout")。逐动词分流会在每个调用点上多一层"这是读还是写"的判断,漏一处就是引入新风险,
 * 故整条出口保持与本收口之前**逐字相同**的"无界"语义,不顺手改行为。
 * maxBuffer 同理保持原有 256MB(`git status --porcelain -z` / `ls-tree -r HEAD` 在滞后严重
 * 的工作区里都可能超出共用层默认的 64MB)。
 */
function makeGit(repoRoot) {
  return (args, opts = {}) => gitRaw(args, repoRoot, { timeout: 0, maxBuffer: 1 << 28, ...opts })
}

/* ------------------------------------------------------------------ *
 * G-794(2026-09-30 立)—— 索引锁三态与"本层跳过"出口。
 *
 * 立因是实测,不是假想:`node scripts/heal-worktree-tracked.mjs --align-drift` 在 2026-09-29
 * 05:2x/05:4x 两次以 **exit 2** 崩掉,栈为 `gitRaw ← makeGit ← refreshStaleIndex ← alignDrifts
 * ← main` —— 抛出点是 refreshStaleIndex 末尾那条**裸奔的** `update-index --cacheinfo` 写循环
 * (写索引需要 index.lock,而锁由并行会话持有)。后果不是一次没跑成,而是**那一轮里三层全部
 * 连带不执行**(工作区存续恢复 / 幻影漂移对齐 / 陈旧索引刷新),而 §5b 的守护"健康时不写行"
 * 让崩溃与平静在日志里长得一样 —— 判据失效的表现永远是安静。
 *
 * 三态必须分开,因为它们该做的事不同(题面第 3 条):
 *   ① 锁不存在(`absent`)而 git 报了锁文本 ⇒ 竞争**已解除**(取用与判读之间别人放锁了),
 *      或根本不是锁故障 ⇒ 本层跳过并如实说"此刻无锁",下一轮自动重试;绝不因此把故障说成"没故障";
 *   ② 锁在位且年轻/带内容(`held-live`)⇒ 正常竞争,本层跳过 + 一行原因,exit 0,不自旋不抢锁;
 *   ③ 锁在位但已超龄且空(`dangling-suspected`)⇒ 同样跳过,但措辞必须点出"**每一轮都会跳过**",
 *      因为悬挂锁意味着这一层被永久关闭而账面只是安静。
 *   ④ 问不到锁状态(`undetermined`)⇒ 按"少做一件事"处理并点名,绝不折进 ①/②/③。
 * 四种结论下本层都不写盘,也**都不代删别人的锁**(§12 铁律 + §5b:锁的处置属持有人)。
 *
 * 为什么不顺手加 `--no-optional-locks`:实测(git 2.55,临时仓造 stale index + 持锁)
 * `git status` / `git diff` / `git ls-files` 这些只读派生**并不因锁失败**(git 自己跳过可选回写),
 * 真正抛出的只有写动词 —— 所以这里修的是"写失败要归因并让路",不去给共用出口加一把
 * 当前无人需要的旗(那会同时改到写命令的语义,属于"顺手改行为",本文件头注已记过同一条纪律)。
 * ------------------------------------------------------------------ */

/** 锁龄超过这个值就判"疑似悬挂"(与 git-lock 的 staleMs 同量级)。只用于**判读与措辞**,不作为删锁依据。 */
const INDEX_LOCK_LIVE_MS = 300_000
const LOCK_PROBE_TIMEOUT_MS = 20_000
/** git 关于索引锁的两种措辞(builtin/lock.c):命中其一才有资格说"让路"。 */
const LOCK_TEXT_RE = /index\.lock|Another git process/i

/**
 * 对齐层永久豁免路径(2026-10-12 立,台账被对齐层两层接力吃掉的根因修复):
 * PROJECT_PLAN.md 是活文档台账,工作树常态是"去重后的进行时形态",与 HEAD 的 union-merge
 * 重复行形态**结构性不等** —— 本层两条"回潮"判据(③a 整块等于祖先 / ②′ 行级子集)对它
 * 都可能给出"看似可证"的祖先性,2026-10-12 13:55 的两层接力(陈旧索引刷新把 index 对齐 HEAD,
 * 幻影漂移对齐再把工作树 restore 到 HEAD)正是这么吃掉 19339 行台账的。
 * 对这一格,"防回滚"的正确防线在**提交时**的活文档闸(工作树 ⊇ HEAD),不在对齐层的祖先判据
 * —— 故本层对它整体绕行,`exempt` / `exemptPaths` 字段逐轮点名,**绝不静默**。
 */
export const ALIGN_EXEMPT_PATHS = new Set(['PROJECT_PLAN.md'])

/**
 * 问 git 要锁的真实落点。**不得自己拼 `<root>/.git/index.lock`** —— 本仓真 gitdir 在工作区外
 * (题面那次的报错原文就是 `D:/IHUI-AI-git-repo/index.lock`),linked worktree / `--separate-git-dir`
 * 两种形态拼出来的路径都不存在,那样探到的"absent"是一次假阴性(把有锁读成没锁 = 反过来骗人抢写)。
 */
export function indexLockPath(repoRoot, g = makeGit(repoRoot)) {
  let out = ''
  try {
    // 这是路径不是 blob 内容 ⇒ trim 安全(取内容才禁止 trim)
    out = g(['rev-parse', '--git-path', 'index.lock'], { timeout: LOCK_PROBE_TIMEOUT_MS }).trim()
  } catch (e) {
    return { ok: false, reason: `问不到 index.lock 落点:${String(e?.message ?? e).slice(0, 160)}` }
  }
  if (!out) return { ok: false, reason: 'git 没给出 index.lock 路径' }
  const abs = /^[A-Za-z]:[\\/]/.test(out) || out.startsWith('/') ? out : resolve(repoRoot, out)
  return { ok: true, path: abs }
}

/**
 * 锁的现读探针(只读:一次 rev-parse + 一次 lstat,不建不删不抢)。
 * @returns {{state:'absent'|'held-live'|'dangling-suspected'|'undetermined',lockPath:string,ageMs:number,sizeBytes:number,reason:string}}
 */
export function probeIndexLock(repoRoot, g = makeGit(repoRoot)) {
  const p = indexLockPath(repoRoot, g)
  if (!p.ok)
    return { state: 'undetermined', lockPath: '', ageMs: 0, sizeBytes: 0, reason: p.reason }
  let st = null
  try {
    st = lstatSync(p.path)
  } catch (e) {
    if (e?.code === 'ENOENT')
      return {
        state: 'absent',
        lockPath: p.path,
        ageMs: 0,
        sizeBytes: 0,
        reason: `此刻无 index.lock(${p.path})`,
      }
    // EPERM/EACCES/… 一律"判不出"——"量不到"与"没有"不并桶(本仓最高频失效型)
    return {
      state: 'undetermined',
      lockPath: p.path,
      ageMs: 0,
      sizeBytes: 0,
      reason: `量不到 index.lock(${p.path},${String(e?.code ?? e)} ⇒ 不判为无锁)`,
    }
  }
  const ageMs = Math.max(0, Date.now() - st.mtimeMs)
  const detail = `${Math.round(ageMs / 1000)}s/${st.size}B@${p.path}`
  if (ageMs <= INDEX_LOCK_LIVE_MS)
    return {
      state: 'held-live',
      lockPath: p.path,
      ageMs,
      sizeBytes: st.size,
      reason: `锁在位 ${detail}`,
    }
  return {
    state: 'dangling-suspected',
    lockPath: p.path,
    ageMs,
    sizeBytes: st.size,
    reason: `锁在位 ${detail},已超 ${Math.round(INDEX_LOCK_LIVE_MS / 1000)}s ⇒ 疑似悬挂`,
  }
}

/** 锁状态的投影(单一映射):探针状态 → 结论种类 + 该说什么。classify 与预探共用这一份。 */
function skipFromProbe(probe) {
  switch (probe?.state) {
    case 'held-live':
      return { kind: 'held', reason: `本层跳过(锁被持有)—— ${probe.reason}` }
    case 'dangling-suspected':
      return { kind: 'dangling', reason: `本层跳过(疑似悬挂锁)—— ${probe.reason}` }
    case 'absent':
      return {
        kind: 'cleared',
        reason: `本层跳过(报锁但此刻锁已不在位 ⇒ 竞争在取用与判读之间解除)—— ${probe.reason}`,
      }
    default:
      return {
        kind: 'undetermined',
        reason: `本层跳过(锁状态判不出,按"少做一件事"处理)—— ${probe?.reason ?? '未取到探针结论'}`,
      }
  }
}

/**
 * 一次派生失败的归因。四条结论,其中三条是"让路"、一条是"这跟锁无关,照旧抛":
 * **非锁故障绝不伪装成让路** —— 那等于把 exit 2 换成一句"没事",而真故障从此静默。
 */
export function classifyLockFailure(message, probe) {
  const msg = String(message ?? '')
  if (!LOCK_TEXT_RE.test(msg)) return { kind: 'not-lock', reason: msg.slice(0, 240) }
  return skipFromProbe(probe)
}

/** 让人类读者知道"跳过之后会发生什么":四种措辞各不同,不得合成一句"本轮没跑"。 */
export function lockSkipAdvice(kind) {
  switch (kind) {
    case 'held':
      return '并行会话正持有索引锁;本层每 2 分钟一轮,锁释放即自动补上,不代删、不自旋抢写(§12 铁律)。'
    case 'dangling':
      return '锁龄已超阈值 ⇒ **每一轮都会跳过**,直到有人确认无 git 写进程并处置该锁;本层不代删(处置属锁的持有人)。'
    case 'cleared':
      return '竞争已解除 ⇒ 下一轮自动重试;若反复出现这一行,查的是持锁方而不是本层。'
    case 'undetermined':
      return '锁状态判不出 ⇒ 本轮结论不算"已判定",也不写盘;先修取材(git 可执行/仓库可达)。'
    case 'write-lock-held':
      return 'safe-commit 等 git-lock 消费方正持逻辑写锁提交;本层让路,锁释放即自动补上(2026-10-12 立的守卫,只探不抢)。'
    case 'write-lock-undetermined':
      return '逻辑写锁状态判不出 ⇒ 本轮不写盘;先修取材(git 可执行/仓库可达)。'
    default:
      return ''
  }
}

/** 探针状态 → 建议档位(absent 与"未知"不给建议 —— 它们不是锁故障,不得跟着喊"等锁释放")。 */
export function adviceKindForState(state) {
  if (state === 'held-live') return 'held'
  if (state === 'dangling-suspected') return 'dangling'
  if (state === 'undetermined') return 'undetermined'
  return ''
}

/**
 * 逐路径 `update-index --cacheinfo`(写索引 ⇒ 需要 index.lock)。
 * 三条不可漂:① **动手前先探锁**,锁在位就一条都不试(省下 N 次注定失败的派生,也避免把
 * 同一把锁撞 N 遍);② 真撞上了按 `classifyLockFailure` 归因 —— 非锁文本原样上抛;
 * ③ 只把**写成的**计进 done,延后的逐路径点名(不得把没做的记成做过的)。
 */
export function writeIndexCacheInfos(g, repoRoot, entries) {
  const done = []
  const deferred = []
  if (!entries.length) return { done, deferred, lockSkip: null }
  const pre = probeIndexLock(repoRoot, g)
  if (pre.state === 'held-live' || pre.state === 'dangling-suspected') {
    return {
      done,
      deferred: entries.map(([p]) => p),
      lockSkip: skipFromProbe(pre),
    }
  }
  for (let i = 0; i < entries.length; i++) {
    const [p, hb] = entries[i]
    try {
      // 写动词:刻意不带 timeout(本文件头注 —— 写操作中途被 SIGTERM 可能留下 index.lock,
      // 把一次挂起换成全局阻塞)
      g(['update-index', '--cacheinfo', `100644,${hb},${p}`])
      done.push(p)
    } catch (e) {
      const verdict = classifyLockFailure(e?.message ?? e, probeIndexLock(repoRoot, g))
      if (verdict.kind === 'not-lock') throw e
      for (let k = i; k < entries.length; k++) deferred.push(entries[k][0])
      return { done, deferred, lockSkip: verdict }
    }
  }
  return { done, deferred, lockSkip: null }
}

/**
 * 分批把路径列表喂给 `git ls-files --stage --`。
 * 一次性传全部路径会撞 Windows 命令行长度上限(实测 5100 个滞后路径直接
 * `spawnSync git ENAMETOOLONG`,自愈层在"工作区滞后最严重"时恰好崩掉 —— 而它正是为这种场景写的)。
 * 150 个一批:按平均 60 字符/路径 ≈ 9KB,远低于 32767 上限。
 */
export function lsStageChunked(g, paths, chunkSize = 150) {
  const lines = []
  const seen = new Set()
  for (let i = 0; i < paths.length; i += chunkSize) {
    const batch = paths.slice(i, i + chunkSize)
    if (!batch.length) continue
    for (const l of g(['ls-files', '--stage', '--', ...batch])
      .split('\n')
      .filter(Boolean)) {
      if (seen.has(l)) continue
      seen.add(l)
      lines.push(l)
    }
  }
  return lines
}

/**
 * 分批把绝对路径喂给 `git hash-object --`(每路径一行 oid,与 `--stdin-paths` 逐字同值,
 * 已实测五个真实路径两侧 oid 全等)。用**参数**而不是 stdin:共用层的 `gitRaw` 不接 input
 * (它把 stdio[0] 显式设成 'ignore',好让任何派生都不可能挂在 stdin 上),而分批同样是
 * 为了绕开 Windows 命令行长度上限 —— 与 `lsStageChunked` 同一个 150 个一批的量级。
 * 任一批失败或行数与路径数不等 ⇒ 整批判"取不到"(返回 null),绝不采信半截结果。
 */
function hashObjectsChunked(g, absPaths, chunkSize = 150) {
  const out = []
  for (let i = 0; i < absPaths.length; i += chunkSize) {
    const batch = absPaths.slice(i, i + chunkSize)
    if (!batch.length) continue
    const lines = g(['hash-object', '--', ...batch])
      .split('\n')
      .filter(Boolean)
    if (lines.length !== batch.length) return null
    out.push(...lines)
  }
  return out
}

/**
 * 降级通道的**前提复核**(只在 restore 已经失败时才跑,正常路径零额外开销):
 * 这批路径此刻仍满足「索引里有该路径 且 索引 blob == HEAD blob」吗?
 * 调用方的判据在**计算时刻**成立,而判据与写盘之间并行会话可能推进索引 —— 若不复核就
 * `checkout-index`,写出去的是别人刚暂存的内容(等于替他落盘),那不是恢复而是越权。
 * 两次调用都只读(ls-files / ls-tree),因此不受 index.lock 影响 —— 这正是本通道存在的前提。
 */
function stillIndexEqualsHead(g, batch) {
  const indexBlob = new Map()
  for (const l of lsStageChunked(g, batch)) {
    const tab = l.indexOf('\t')
    if (tab < 0) continue
    const meta = l.slice(0, tab).split(' ')
    if (meta.length >= 2) indexBlob.set(l.slice(tab + 1), meta[1])
  }
  const headBlob = new Map()
  for (let i = 0; i < batch.length; i += 150) {
    const chunk = batch.slice(i, i + 150)
    for (const l of g(['ls-tree', '-r', 'HEAD', '--format=%(objectname) %(path)', '--', ...chunk])
      .split('\n')
      .filter(Boolean)) {
      const sp = l.indexOf(' ')
      if (sp <= 0) continue
      headBlob.set(l.slice(sp + 1), l.slice(0, sp))
    }
  }
  return batch.filter((p) => {
    const ib = indexBlob.get(p)
    return !!ib && ib === headBlob.get(p)
  })
}

/**
 * 逐批把路径恢复到 HEAD。**一次锁竞争不该让整轮自愈崩掉**:
 * 共享工作区里并行会话的 commit 会瞬时持有 index.lock(实测本会话就撞上一次),
 * 原先三处 restore 循环都是直接 execFileSync —— 抛出即整 tick 失败,而这一层的意义正是
 * "下一轮自己补上"。故失败只记账、延到下一 tick,并把延后数如实返回。
 *
 * **但"延到下一 tick"在锁被长期持有时等于永不恢复**(2026-09-29 实测:一次宿主清理删掉
 * 22 个跟踪文件,而 `D:/IHUI-AI-git-repo/index.lock` 由并发会话反复重建,连跑 6 轮守护
 * 全部 deferred;线上构建因此一次落后 102 个提交)。`restore --worktree` 之所以要锁,
 * 只是因为它顺手刷新索引里的 stat 信息;真正需要的动作(把工作树副本写回来)**不需要写索引**,
 * 而 `git checkout-index --force` 正是该动作的 git 原生形态 —— 它只读索引、只写工作树。
 * 所以 restore 失败后降级走它,并逐批复核前提(见 `stillIndexEqualsHead`);两条都不成立才记延后。
 */
function restoreToHead(g, paths) {
  const done = []
  const deferred = []
  const viaIndex = []
  for (let i = 0; i < paths.length; i += 40) {
    const batch = paths.slice(i, i + 40)
    try {
      g(['restore', '--source=HEAD', '--worktree', '--', ...batch])
      done.push(...batch)
      continue
    } catch {
      // 落到降级通道
    }
    let ok = []
    try {
      ok = stillIndexEqualsHead(g, batch)
    } catch {
      ok = []
    }
    if (!ok.length) {
      deferred.push(...batch)
      continue
    }
    try {
      g(['checkout-index', '--force', '--', ...ok])
      done.push(...ok)
      viaIndex.push(...ok)
      const rest = batch.filter((p) => !ok.includes(p))
      if (rest.length) deferred.push(...rest)
    } catch {
      deferred.push(...batch)
    }
  }
  return { done, deferred, viaIndex }
}

/** 路径归一(与 safe-commit 的 `normalize` 同算式:统一正斜杠、去 ./ 前缀)。 */
const normRepoPath = normalizeDotSlashPath

/**
 * 活工作保护窗(2026-10-22 立):幻影漂移对齐的 ③a/③b 两条通道都可能把一份**刚写下的编辑**
 * 证明成"历史回潮"(整块或逐块曾出现在某个历史版本里),实测后果是在飞改动被 restore 回 HEAD。
 * 判据只看文件 mtime:最近 N 秒内被写过的路径一律不判不写 —— converge 留下的落后文件必然是旧的,
 * 不会落进窗口;窗口内的真漂移只是延后一轮,不是丢数据。
 * 默认 600s;`IHUI_ALIGN_DRIFT_FRESH_GUARD_SEC=0` 关闭(演练/诊断用)。
 */
const ALIGN_FRESH_GUARD_DEFAULT_MS = 600_000
function alignFreshGuardMs() {
  const raw = process.env.IHUI_ALIGN_DRIFT_FRESH_GUARD_SEC
  if (raw === undefined || raw === '') return ALIGN_FRESH_GUARD_DEFAULT_MS
  const n = Number(raw)
  return Number.isFinite(n) && n >= 0 ? n * 1000 : ALIGN_FRESH_GUARD_DEFAULT_MS
}

/**
 * 按 mtime 把候选路径分成「窗口内活工作」与「可判」两堆。
 * 取不到 mtime 的路径进可判堆:读不到文件状态由后续 analyze/restore 自己的前提复核兜底,
 * 不在这里静默吞掉(与 G-742 "没判 ≠ 判过"同一纪律)。
 */
function splitFreshWorktreePaths(repoRoot, paths, guardMs) {
  if (guardMs <= 0) return { fresh: [], judgeable: paths }
  const fresh = []
  const judgeable = []
  const now = Date.now()
  for (const p of paths) {
    let mtimeMs
    try {
      mtimeMs = statSync(resolve(repoRoot, p)).mtimeMs
    } catch {
      judgeable.push(p)
      continue
    }
    if (Number.isFinite(mtimeMs) && now - mtimeMs < guardMs) fresh.push(p)
    else judgeable.push(p)
  }
  return { fresh, judgeable }
}

/**
 * 每轮漂移判定的**采样上限**(2026-11-07 立,性能票)。默认 8;`IHUI_DRIFT_ANALYZE_MAX` 可覆盖,
 * 非法值(非数/<=0)一律回落默认 —— 环境变量只该调档位,不该把判据改没。
 *
 * 为什么必须有上限:`analyze` 是逐路径全历史 `git log`(窗口用尽还会落一次不限深度的
 * `git log --format=%H HEAD -- <path>`),现读 4.5–8.5s/条;真仓eligible 常年数百条,
 * 一轮 30–55 分钟,而守护每 2 分钟一轮 ⇒ 旧实现**结构性跑不完**(单轮 20 分钟+ 的实测来源)。
 * 采样只是"这一轮判哪些",判据本身一条没改;没进本轮的路径必须逐条点名(见 alignDrifts)。
 */
function driftAnalyzeMax(env = process.env) {
  const raw = env.IHUI_DRIFT_ANALYZE_MAX
  const n = Number(raw)
  return raw !== undefined && raw !== '' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 8
}

/**
 * 按 mtime **最旧优先**取样:最陈旧的滞后副本离 HEAD 最远、也最可能是历轮遗留,先判它。
 *
 * 取不到 mtime(stat 失败 / 刚被删)按 **0** 排最前:"年龄读不出"不是"很新",让它先判比让它
 * 永远排队更诚实(与 splitFreshWorktreePaths 里"取不到 mtime 仍进可判堆"同一条取向)。
 * 未入选的路径**原样按 eligible 顺序**返回,调用方必须把它们逐条写进 driftUndetermined ——
 * 判不出 ≠ 判过(§0.3);静默丢样本会让"没跑"与"无事"同形。
 */
function sampleDriftPaths(repoRoot, paths, max) {
  if (paths.length <= max) return { sample: paths, deferred: [] }
  const ranked = paths.map((p) => {
    let ageMs = 0
    try {
      const m = statSync(resolve(repoRoot, p)).mtimeMs
      if (Number.isFinite(m)) ageMs = m
    } catch {
      ageMs = 0
    }
    return { p, ageMs }
  })
  ranked.sort((a, b) => a.ageMs - b.ageMs) // 稳定排序:同龄按 eligible 原序
  const sample = ranked.slice(0, max).map((x) => x.p)
  const picked = new Set(sample)
  return { sample, deferred: paths.filter((p) => !picked.has(p)) }
}

/**
 * 幻影漂移的**活工作二审**(2026-10-29 立,事故根治)。
 *
 * 立因是当日实测,不是假想:一个子任务"恢复被误删的历史功能",补回的内容**逐字节等于祖先
 * 版本 `83321dbba3` 的 blob** —— 那正是恢复该做的(`git show <祖先>:<path>` 取回)。于是
 * alignDrifts 的三条判据(① 索引==HEAD ∧ ② 工作区!=HEAD ∧ ③a 内容==某祖先)全部成立,
 * 20:05:43 工作树被 restore 回 HEAD;该任务最后只能用 object-space-land 的 blob 模式
 * (只写对象空间、不碰工作树)绕过去。同一枚路径当日 19:5x~20:05 期间还被 safe-commit 的
 * `git reset HEAD` 清过一次共享索引 —— 索引归位 HEAD 之后,判据①也对它成立了。
 *
 * 为什么墙钟窗挡不住(现有活工作保护窗 = `IHUI_ALIGN_DRIFT_FRESH_GUARD_SEC`,默认 600s):
 * 它判的是"距离**现在**多久",而这类工作的耗时是**任务时长**,不是分钟级 —— 取祖先 blob、
 * 逐块 StrReplace、跑一遍 vitest + typecheck,很轻松就超过 10 分钟;那一刻编辑既"刚写过"又
 * 早已出窗,判据照旧把它证成回潮。把窗口调大只是把误伤推迟,并让真漂移越来越晚被清。
 *
 * 判据(单条,方向恒为**少误伤**):该路径工作树那份的 mtime **晚于** HEAD 上这一版被提交的
 * 时刻(`git log -1 --format=%ct HEAD -- <path>`)。语义是"HEAD 这一版是先存的,盘上这份是
 * 之后写的" ⇒ 要么是在飞编辑、要么是正当恢复;而真幻影漂移的成因是 HEAD 被并发推进
 * (converge / 旁路落地)后工作树落后,盘上那份必然**早于** HEAD 那一版被提交的时刻。
 *
 * 时间基准为什么取"HEAD 这一版的提交时刻"而不是"HEAD 指针最后一次前进的时刻":后者会随并发
 * 会话提交无关文件而抖动,判据跟着抖;前者只在该路径自己被提交时前进,与它自己有关。
 *
 * 为什么单看"内容==祖先"证明不了回潮(判据本身的缺口,今日事故的正身):恢复历史内容与
 * 陈旧副本**在内容上完全同形** —— 两者都是"某个历史版本的逐字节副本"。机器能从 git 侧拿到的
 * 唯一区别就是**写入先后**:回潮是"旧内容躺在盘上,HEAD 已经走远",恢复是"HEAD 走远之后,
 * 有人把旧内容取回来"。时间轴是唯一能区分它们的证据面,故本判据落在时间轴上。
 *
 * 代价(照实写):真幻影漂移若在"HEAD 那一版被提交之后"才被写回盘上(例如手工
 * `git show <祖先>:<f> > <f>` 造出来的回潮),本层会判活工作、不还原,只逐条点名。这是刻意
 * 选的方向 —— 多留一份不丢内容;那类现场由提交时的门 84(判索引 blob==祖先)与本层点名
 * 交给归属会话,不是无声放过。存量那族(converge / 旁路落地留下的落后副本;现读守护日志
 * 累计清理 11082 次)盘上那份天然早于 HEAD 那一版的提交时刻,照旧被清。
 *
 * 取不到 mtime / 取不到提交时刻 ⇒ 进 `undetermined` 并点名,**既不还原也不记绿**(§0.3)。
 *
 * 实测成本:每枚候选一次 `git log -1 -- <path>`,本机现读 0.5–0.8s;候选集先经墙钟窗与索引
 * 判据收窄(现读真仓 73 个脏路径里落进本层的通常个位数),且两条通道的历史遍历比它贵一个
 * 量级 —— 故本层排在墙钟窗之后、历史遍历之前。
 *
 * @returns {{judgeable:string[], live:string[], undetermined:Array<{path:string,reason:string}>}}
 */
function splitLiveRestorePaths(repoRoot, g, paths) {
  const judgeable = []
  const live = []
  const undetermined = []
  for (const p of paths) {
    let mtimeMs
    try {
      mtimeMs = statSync(resolve(repoRoot, p)).mtimeMs
    } catch (e) {
      undetermined.push({
        path: p,
        reason: `工作树 mtime 取不到:${String(e?.message ?? e).slice(0, 120)}`,
      })
      continue
    }
    let ctRaw = ''
    try {
      // `-1 HEAD -- <path>` 给的是"HEAD 上这一版是被哪一枚引入的"及其提交时刻。
      // 无关提交推进 HEAD 不影响它(别人提交别的文件不会把这条判据搅乱),
      // 所以它比"HEAD 指针最后前进的时刻"稳得多 —— 后者会让判据随并发提交抖动。
      ctRaw = g(['log', '-1', '--format=%ct', 'HEAD', '--', p]).trim()
    } catch (e) {
      undetermined.push({
        path: p,
        reason: `HEAD 当前版的提交时刻取不到:${String(e?.message ?? e).slice(0, 120)}`,
      })
      continue
    }
    const ct = Number(ctRaw)
    if (!ctRaw || !Number.isFinite(ct) || ct <= 0) {
      undetermined.push({
        path: p,
        reason: 'git log 未给出该路径当前版的提交时刻(空/非数值)⇒ 不猜它是旧的',
      })
      continue
    }
    // 两侧都归到**秒**再比:git 的 `%ct` 只有秒级精度,拿毫秒级 mtime 直接比会让
    // "同一秒内写完"因小数位被判成活工作(那是精度造成的假阳性,不是证据)。
    // 同一秒的情形按**可判**处理 —— 那一格本来就由墙钟窗(默认 600s)兜着,不需要这里再猜。
    const mtimeSec = Math.floor(mtimeMs / 1000)
    if (mtimeSec > ct) live.push(p)
    else judgeable.push(p)
  }
  return { judgeable, live, undetermined }
}

/**
 * G-1018292:读 safe-commit 清空前留下的"删除意图丢失"账,返回**路径集合**。
 *
 * 账的落点:`<repo>/.ihui-agent/state/staged-delete-intent-ledger.jsonl`(写入方是
 * `safe-commit.mjs` 的 `recordClearedStagedDeletions`;`.gitignore:377` 已忽略整个目录)。
 *
 * 三条判据纪律:
 *  - **取不到账 ⇒ 返回空集合,但调用方必须当成"判不出"而不是"没有删除"** ——
 *    调用点因此只把该路径移进报数档,**不做任何写动作**。
 *  - **只认 `actionTaken==='report-only'` 且 `clearedIntentLost` 非空的条目**:
 *    账是我们自己写的,读它时按"声明过没动过手"来验,免得账被改成"已恢复"而本层跟着信。
 *  - **读账失败(坏JSON / 权限 / 半截行)一律吞掉并按空集合走**:本层每 2 分钟被守护调一次,
 *    账坏了不该让整层崩掉(G-794 同一取向);而空集合的失效方向是"照原判据恢复",
 *    那正是改前的行为,不是新的破坏面。
 */
function readIntentLedger(repoRoot) {
  let raw
  try {
    raw = readFileSync(
      join(repoRoot, '.ihui-agent', 'state', 'staged-delete-intent-ledger.jsonl'),
      'utf8',
    )
  } catch {
    return [] // 账不存在 = 从没发生过清空 ⇒ 无证据(调用点按判不出处理,不做写动作)
  }
  const recs = []
  for (const line of raw.split('\n')) {
    const s = line.trim()
    if (!s) continue
    try {
      const rec = JSON.parse(s)
      if (rec && typeof rec === 'object') recs.push(rec)
    } catch {
      // 半截行(并发 append 撞上)不折进结论,也不让整层崩
    }
  }
  return recs
}

/**
 * 单源解析:路径 ⇒ **该路径最后一次被记进账的那一条事件**(含 actionTaken 与 ts)。
 *
 * 为什么必须"只看最新一条":2026-10-23 到期档落地后自审出的边界 —— 若读侧看"历史上任意一条
 * report-only",那么一枚曾被摘过标的路径会永久带着那枚陈旧时刻;归属会话哪天再删它,
 * 陈旧时刻早就超 TTL ⇒ 被"秒到期"立刻回盘,保护形同虚设。只看最新一条之后:
 * 新一次摘标会由 safe-commit 落下新的 report-only(时刻新 ⇒ 保护照在),
 * 而一次到期回盘后的再删没有新证据 ⇒ 按原判据①正常恢复,不留幽灵保护也不误伤。
 */
function latestIntentEventByPath(repoRoot) {
  const latest = new Map()
  for (const rec of readIntentLedger(repoRoot)) {
    const ts = typeof rec.ts === 'string' ? rec.ts : ''
    const actionTaken = typeof rec.actionTaken === 'string' ? rec.actionTaken : ''
    for (const p of Array.isArray(rec.clearedIntentLost) ? rec.clearedIntentLost : []) {
      if (typeof p !== 'string' || !p) continue
      const key = normRepoPath(p)
      const prev = latest.get(key)
      // 时刻缺失的记录也必须留在投影里(既有形状锁钉着:账可以没有 ts,不能没有证据)
      if (!prev || (ts && ts >= prev.ts)) latest.set(key, { ts, actionTaken })
    }
  }
  return latest
}

export function recentlyClearedStagedIntent(repoRoot) {
  return new Set(stagedIntentLatestTsByPath(repoRoot).keys())
}

/**
 * 同一次读账的第二把投影:仍处"待裁决"那一档的路径 ⇒ 它最后一次被摘标的时间戳。
 *
 * 为什么要有这把:2026-10-23 实测 —— 38 枚跟踪文件按"只报数不代裁"在盘上缺了 10 小时,
 * web/api typecheck 因此恒红、门 236 门体不在面上,而**归属会话早已停摆**,那枚删除意图
 * 永远不会有人再 stage。"分不清就不动"的失效方向在这条线上变成了"仓库长期验不动",
 * 而它本来该是"多要一次定向说明"。所以给这一档加**到期**:超 TTL 仍缺 ⇒ 文件回盘(内容恒等于
 * HEAD,零丢失),同时把逐字路径清单写回同一本账的新事件里 ⇒ 意图没有消失,只是换了载体。
 *
 * 判序纪律不变:与 `recentlyClearedStagedIntent` 共用同一次 parse(§0.6 单一真相源),
 * 账取不到 ⇒ 空 Map ⇒ 调用方按"无证据"走原判据,不新增破坏面。
 */
export function stagedIntentLatestTsByPath(repoRoot) {
  const out = new Map()
  for (const [p, ev] of latestIntentEventByPath(repoRoot)) {
    if (ev.actionTaken === 'report-only') out.set(p, ev.ts) // 非 report-only ⇒ 该路径已处置,不再保护
  }
  return out
}

/** TTL 现读(小时),默认 2;非法值一律回落默认,不靠环境变量把档位改没。 */
export function intentExpiryTtlHours(env = process.env) {
  const v = Number(env.IHUI_STAGED_INTENT_TTL_HOURS)
  return Number.isFinite(v) && v > 0 ? v : 2
}

/**
 * 到期恢复后把意图逐字写回同一本账(新事件名 + `actionTaken` 非 report-only ⇒ 读侧不再当它
 * 是"待裁决",也不会自我循环)。这一步必须排在**落地成功之后**:先写后落会把"面上还在"
 * 说成"已删"。写失败只喊一行,不撤销已经成功的恢复。
 *
 * ⚠️ 2026-11-04 起 `heal()` **不再调用**本函数:到期档已改为"只报数不代裁"(见
 * findOrphanedDeletions),没有"到期恢复"这个动作,也就没有"恢复后留痕"。保留导出只为
 * 读取既有账本/既有测试的形状锁;不要把它当成一条在用的恢复通道。
 */
export function appendIntentExpiryLedger(repoRoot, paths, { ttlHours, headSha = '' } = {}) {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    event: 'staged-intent-expiry-restored',
    actionTaken: 'restored-intent-expired',
    ttlHours,
    headSha,
    clearedIntentLost: paths,
  })
  try {
    const dir = join(repoRoot, '.ihui-agent', 'state')
    mkdirSync(dir, { recursive: true })
    appendFileSync(join(dir, 'staged-delete-intent-ledger.jsonl'), line + '\n', 'utf8')
    return true
  } catch (e) {
    console.log(`⚠️ 到期恢复的意图留痕写不进账(${e?.message ?? e})—— 文件已回盘,清单见本行末尾: ${paths.join(', ')}`)
    return false
  }
}

/** 工作区缺失但索引与 HEAD 完全一致的已跟踪文件 = 被外部删除 */
export function findOrphanedDeletions(repoRoot, { now = Date.now(), ttlHours = intentExpiryTtlHours() } = {}) {
  const g = makeGit(repoRoot)
  const st = g(['status', '--porcelain', '-z'])
  // 通知书台账一轮只读一次(§0.6:同一份证据只解析一次 —— 逐路径重读在每 2 分钟一轮的守护下
  // 会把台账读成 N 次热点,更会把"读到哪一版"变成时序问题)。
  const notices = readFileDeletionNotices(repoRoot)
  const intentTsByPath = stagedIntentLatestTsByPath(repoRoot)
  const safe = []
  const held = []
  /**
   * G-1018292 新增档:**只报数不代裁**。判据与理由见下面 `recentlyClearedStagedIntent` 调用处。
   * 它与 `held`(索引里也没有 = 他人已 `git rm`)是**两件不同的事**,不可折进同一格:
   * `held` 的证据在索引面(此刻仍读得到),`intentLost` 的证据在清空前留下的账
   * (索引面已被覆盖,标记已经不在了)——折进同一格会让账面读起来像"标记还在,只是没碰"。
   */
  const intentLost = []
  /** 同一档的**到期分支**(2026-10-23 立):账上有点名、但摘标已超 TTL。2026-11-04 起**只报数**,
   * 不再回盘 —— 理由见下面 `intentExpired.push(path)` 那一处。 */
  const intentExpired = []
  /**
   * 2026-11-04 新增档:**已声明删除**(通知书在册且未过期)⇒ 不恢复。
   *
   * 它与 `intentLost` / `intentExpired` **语义独立**,不可折进任何既有桶:
   *   · `intentLost` 的证据是"暂存标记被 reset 摘掉"的**推断**(账上有 report-only 事件);
   *   · `intentDeclared` 的证据是**人写下来的整句理由**(`reason` ≥10 字 + 可选 `until`),
   *     它直接回答"这次删除是有意的",不需要从时间窗反推。
   * 台账**坏档**(`verdict === 'undetermined'`)也进本档:判不出 ≠ 可以恢复(§0.3),
   * 但单独记进 `noticeUndetermined`,便于结论面点名"这一枚是台账坏了,不是有通知书"。
   */
  const intentDeclared = []
  /** `intentDeclared` 里因台账坏档而落进来的路径(布尔判不出 ⇒ 具名才可处置)。 */
  const noticeUndetermined = []
  /**
   * **只报不修**的一类:`git status` 首列 `D ` —— 索引里没有、磁盘也没有,而 HEAD 有该路径。
   * 两种成因在机器上分不开:① 会话有意 `git rm`(暂存删除,尚未提交);② 旁路提交
   * (commit-tree/merge-tree)把路径**加进** HEAD 却没动共享索引 ⇒ 索引成了"缺该路径"的孤儿态。
   * ② 的真实代价是静默烂掉:本仓 2026-09-24 有 5 个测试文件因 `packages/shared/src/chat/voice-subtitles.ts`
   * 处于此态而**加载失败**(报的是 vite "Failed to resolve import",看不出与工作区存续有关),
   * 而当时的巡检口径把它整个漏掉、还回一句"存续正常"。故本分支**如实报数**(退出码非 0),
   * 恢复动作仍交归属会话 —— 与守门层"分不清就不动"的取向一致。
   * (2026-09-26 补:这一型在**默认恢复档**依旧只报不修;分离办法落在第四层 ——
   * `restoreBypassOrphans` 的父树签名判据④,只在 --align-drift 上下文执行。)
   */
  const orphanIndex = []
  /**
   * HEAD 面 path→oid(2026-11-07 换法):旧实现是**每个** `D ` / ` D` 路径一次
   * `rev-parse HEAD:<p>`(现读 104 次;每次都要从根树逐级走),而同一张表一次
   * `ls-tree -r` 就全有了(2.9s 量级,与 alignDrifts 建 headBlob 同形)。
   * 懒建:没有这两种状态路径时一次也不跑 —— 常态轮不该为一格可能的开销付 3 秒。
   * 表里查不到与旧实现 `rev-parse` 抛 fatal 同义(对下游都是"HEAD 里没有")。
   */
  let headOidMap = null
  const headOidOf = (p) => {
    if (!headOidMap) {
      headOidMap = new Map()
      try {
        for (const rec of g(['ls-tree', '-r', '-z', 'HEAD', '--format=%(objectname) %(path)']).split(
          '\0',
        )) {
          if (!rec) continue
          const i = rec.indexOf(' ')
          if (i <= 0) continue
          headOidMap.set(rec.slice(i + 1), rec.slice(0, i))
        }
      } catch {
        // 取不到 ⇒ 空表 ⇒ 与旧实现"逐条 rev-parse 都抛"同判(不会把缺失读成存在)
        headOidMap = new Map()
      }
    }
    return headOidMap.get(p) ?? ''
  }
  for (const rec of st.split('\0')) {
    if (!rec) continue
    const xy = rec.slice(0, 2)
    const path = rec.slice(3).trim()
    if (xy === 'D ' && path) {
      // 不在 HEAD 表里 ⇒ 不是本类,忽略(旧实现靠 `rev-parse` 抛 fatal 得到同一结论)
      if (headOidOf(path) && !existsSync(resolve(repoRoot, path))) orphanIndex.push(path)
      continue
    }
    if (xy !== ' D' || !path) continue
    let indexBlob = ''
    try {
      indexBlob = (g(['ls-files', '-s', '--', path]).split('\t')[0] || '').split(' ')[1] || ''
    } catch {
      indexBlob = ''
    }
    // 路径可能不在 HEAD 里(新增文件);git 的 fatal 不得漏进结论面 —— 本脚本每 2 分钟被守护
    // 跑一次,stderr 噪音会淹掉真正的自愈审计行。取不到(不在表里)一律折成空串,与旧实现
    // 把 `rev-parse` 的 fatal 吞成 '' 逐字同义。
    const headBlob = headOidOf(path)
    if (indexBlob && indexBlob === headBlob && !existsSync(resolve(repoRoot, path))) {
      // G-1018292(2026-10-04):**恢复前的最后一道问句** —— 这枚删除的意图是否刚被
      // 共享索引的整批清空摘掉过?是则**只报数,不代裁**。
      //
      // 为什么必须问:本层那三条判据(工作树缺 ∧ 索引 blob==HEAD blob ∧ HEAD 有)在
      // "有意`git rm` 的暂存删除"与"宿主清理层误删"两种成因上**同形** —— 两者都是
      // ` D`、三条全成立。而 `safe-commit.mjs` 的 Step① `git reset HEAD` 会把整个共享
      // 索引清空,于是他人那枚 `D ` 退化成 ` D`,保护标记被摘掉 ⇒ 本层把一枚可能有意的
      // 删除当成外部删除恢复(2026-09-28 实测链,票G-1018292)。
      //
      // 为什么答不出就**只报数**:实测 reflog / `reflog show --name-status` / `fsck`
      // 三条路结构上都答不了"曾否是暂存态"(索引不是对象库的一部分,reset 不留痕),
      // 唯一的证据面是 safe-commit 清空前落下的那份账。故取不到账 =判不出,
      // 而**判不出不等于可以恢复**:恢复一枚有意的删除比留下它更危险。
      //
      // ⚠️ 这一档**只把该路径从 safe 移到 intentLost(报数)**,不改任何既有判据:
      // 索引/HEAD/工作树三条的算法、其余分支、退出码面全部逐字未动。
      //
      // 2026-11-04(先于上面那条问句):**通知书是更硬的证据,先判**。有有效通知书 ⇒
      // 这次缺失就是人主动删的,恢复它等于抹掉别人的删除。坏档(`undetermined`)同样不恢复:
      // 判不出的时候,恢复一枚有意删除比留下它更危险(§0.3)。
      const decl = isDeletionDeclared(notices, path)
      if (decl.declared || decl.verdict === 'undetermined') {
        intentDeclared.push(path)
        if (decl.verdict === 'undetermined') noticeUndetermined.push(path)
        continue
      }
      if (intentTsByPath.has(normRepoPath(path))) {
        const seenAt = Date.parse(intentTsByPath.get(normRepoPath(path)) || '')
        const age = Number.isFinite(seenAt) ? now - seenAt : NaN
        if (Number.isFinite(age) && age > ttlHours * 3600_000) {
          // 2026-11-04 改判:**只报数,不回盘**。
          // 旧行为是"超 TTL ⇒ safe.push(path) ⇒ 文件回盘 + 意图转留痕",理由是"归属会话已不在,
          // 拖久了整仓验不动"。但那条 report-only 是「人主动暂存删除、标记却被 reset 摘掉」的
          // **证据** —— 与"宿主误删"不是同一件事。按 TTL 把证据当过期作废,等于"等 2 小时再替你
          // 删一次",重启 2026-09-24 / 2026-11-04 那两起自动复活事故。故本档降为纯报数:
          // 要坐实就 `git rm --cached`,要留就 checkout 回来 —— 代裁这一步不再由本器做。
          intentExpired.push(path)
          continue
        }
        // TTL 内、或账上时刻根本读不出 ⇒ 照旧"只报数不代裁"(§0.3:判不出不是恢复的许可证)
        intentLost.push(path)
        continue
      }
      safe.push(path)
    } else if (!indexBlob) held.push(path) // 索引里也没有:他人已暂存删除,不碰
  }
  return { safe, held, orphanIndex, intentLost, intentExpired, intentDeclared, noticeUndetermined }
}

/**
 * 第七层(2026-11-21,第 67 项):\`AD\` —— **索引里有、磁盘上没了、HEAD 里还没有**(会话刚 \`git add\`
 * 的新增文件被外部清掉)。现行第一层判 \` D\` 且要求"索引 blob == HEAD blob",第四层判 \`D \` 且要求
 * "HEAD 有该路径";本形态两条都不成立 ⇒ 整片漏判,盘上任何器物都读不到"这枚文件存在过"。
 *
 * 现场代价(实测):门 42(event-closure-leak)的两枚取样文件
 * (\`apps/api/src/lib/oauth-config-check.ts\` / \`apps/api/tests/oauth-config-check.test.ts\`)以此形态
 * 消失后,该门连续读 \`未判定(2 个待扫文件不存在)\`,落地器只报 \`registry 门42 rc=2\`,没有任何器物
 * 点名"是工作区丢了文件、索引里还有那份字节"。
 *
 * 恢复只从**索引**取字节(\`checkout-index --force\`:读索引、只写工作树,不碰索引也不碰 HEAD);
 * 有有效删除通知书的不动(与第一层同一条问句),通知书坏档同样不动(§0.3 判不出不是恢复的许可证)。
 */
export function findStagedAddMissing(repoRoot, { notices = null } = {}) {
  const g = makeGit(repoRoot)
  let st
  try {
    st = g(['status', '--porcelain', '-z'])
  } catch (e) {
    return {
      safe: [],
      declared: [],
      verdict: 'undetermined',
      reason: `status 取不到:${String(e?.message ?? e).slice(0, 120)}`,
    }
  }
  const ns = notices ?? readFileDeletionNotices(repoRoot)
  const safe = []
  const declared = []
  for (const rec of st.split('\0')) {
    if (!rec) continue
    // `AD` = 索引新增(A) ∧ 工作树删除(D)。注意 ` D` / `D ` 由第一、四层负责,本层不接管。
    if (rec.slice(0, 2) !== 'AD') continue
    const path = rec.slice(3).trim()
    if (!path || existsSync(resolve(repoRoot, path))) continue
    const decl = isDeletionDeclared(ns, path)
    if (decl.declared || decl.verdict === 'undetermined') {
      declared.push(path)
      continue
    }
    safe.push(path)
  }
  return { safe, declared, verdict: 'ok' }
}

/**
 * 该 blob 是否出现在此路径的历史版本里 —— **四态**,不再是一个布尔(G-742 收口)。
 *
 * 旧实现是 `git log --max-count=30` 的布尔版:窗口用尽而窗外还有更早版本时,它和"历史就到
 * 这里"给出同一个 `false`,于是自愈层的**深度上限就是它的失明上限**,而账面只写"无需对齐"。
 * 现窗口取自守门 84 的 `windowFor`/`ancestorWindow`(同一件事只许有一份实现:84 判得出的回写,
 * 本层必须同样看得见),并把"确证用尽"单独成一档:
 *   'proven'          窗内命中 ⇒ 可证零独有数据,允许动;
 *   'absent'          历史就到这里且没命中 ⇒ 那是真新内容,不动也**不必点名**;
 *   'beyond-window'   窗口用尽而没命中 ⇒ **判不出**(窗外可能有更早版本),不动 + 逐条点名;
 *   'undetermined'    祖先清单或正文取不到 ⇒ 不动 + 逐条点名(与"没有"不同形)。
 * 失效方向一致是"少做一件事 + 大声点名",绝不为把门弄绿去覆写别人的现场。
 */
export function blobInAncestry(repoRoot, path, blob) {
  const win = windowFor(path)
  if (!blob)
    return {
      verdict: 'undetermined',
      window: win,
      seen: 0,
      reason: '待判的 blob 取不到 ⇒ 不判为"不是祖先"',
    }
  let aw
  try {
    aw = ancestorWindow(repoRoot, path)
  } catch (e) {
    return {
      verdict: 'undetermined',
      window: win,
      seen: 0,
      reason: `祖先清单取不到:${String(e?.message ?? e).slice(0, 160)}`,
    }
  }
  if (!aw.shas.length)
    return aw.truncated
      ? {
          verdict: 'beyond-window',
          window: aw.window,
          seen: 0,
          reason: `窗口 ${aw.window} 内一枚"动过该路径"的提交都取不到`,
        }
      : { verdict: 'absent', window: aw.window, seen: 0 }
  let oids
  try {
    oids = catBatchOids(
      repoRoot,
      aw.shas.map((c) => `${c}:${path}`),
    )
  } catch (e) {
    return {
      verdict: 'undetermined',
      window: aw.window,
      seen: aw.shas.length,
      reason: `历史正文对象取不到:${String(e?.message ?? e).slice(0, 160)}`,
    }
  }
  for (const c of aw.shas)
    if (oids.get(`${c}:${path}`) === blob)
      return { verdict: 'proven', window: aw.window, seen: aw.shas.length, commit: c.slice(0, 9) }
  return aw.truncated
    ? {
        verdict: 'beyond-window',
        window: aw.window,
        seen: aw.shas.length,
        reason: `祖先窗口 ${aw.window} 确证用尽(窗外还有更早"动过它"的提交)而窗内未命中`,
      }
    : { verdict: 'absent', window: aw.window, seen: aw.shas.length }
}

/**
 * 覆盖前留退路:把工作区现场字节按 UTC 时间戳目录快照一份,返回快照落点。
 * 只给"需要被覆盖的那几个文件"用,故不做全仓扫描;单文件上限由调用方的 maxBytes 保证。
 */
export function snapshotWorktreeBytes(repoRoot, paths, destDir) {
  if (!paths.length) return []
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, 'Z')
  const dir = join(destDir || repoRoot, '.ihui-agent', 'tmp', 'worktree-align-snapshots', stamp)
  const done = []
  for (const p of paths) {
    try {
      const abs = resolve(repoRoot, p)
      const to = join(dir, p.replace(/[\\/]/g, '_'))
      mkdirSync(dirname(to), { recursive: true })
      copyFileSync(abs, to)
      done.push(to)
    } catch {
      /* 快照失败不阻断对齐:判据本身已保证不含独有内容 */
    }
  }
  return done
}

/**
 * 复合滞后判定(2026-09-24 补,`alignDrifts` 的第二条判据通道)。
 *
 * 整块 blob **不等于**任何祖先版本,但工作区相对 HEAD 的**每一个改动块**都是该路径自己在
 * 某个历史提交里逐字有过的文本 ⇒ 同样是"回潮",按定义不含任何独有内容。
 *
 * 为什么整块判据不够:并行会话的「索引层重建 / 旧基线回写」产出的是**拼合态**(迁移前的取色段
 * + 迁移前的圆角段拼进同一份文件),这个组合从未作为整体提交过 —— 于是它既躲过守门 84 的整块
 * 祖先判定,也躲过 alignDrifts,却会在任何一次不带 pathspec 的 commit 里把已入库的迁移整体回滚。
 * 本会话实测 8 个 mobile-rn/共享包文件 18 处已删键悬空引用即此态。
 *
 * 四条硬护栏(宁可漏,不可误覆盖他人现场):
 *   ① **形状限定**:diff 里每一行(增、删两侧都算)必须是"取用行本身" —— 单行样式属性赋值
 *      (`color` / `backgroundColor` / `borderColor` / `border*Radius`)、import/export 行或空行。
 *      这一条同时挡住三类误伤:改逻辑/改 JSX;删掉整段尾巴(git 会把删除并进相邻改动块,
 *      所以"只删不增"的 hunk 判据单独用会漏 —— 见 self-test ⑱);新增任何成段代码。
 *   ② 每个新增块都必须逐字见于该路径某个历史 blob(真新编辑必打破此条);
 *   ③ **纯重排不算**:同一批行只是换了位置(import 排序等)既不携带回退风险,写回 HEAD 又会和
 *      lint-staged 的格式化器来回打架 —— 实测本仓这种"假滞后"多达 184 个文件;
 *   ④ 覆盖前把现场字节快照到 `.ihui-agent/tmp/worktree-align-snapshots/<UTC>/` 并报出份数,
 *      判据再严也留一次可逆退路(整块通道命中时工作区内容本就 == 某历史版本,无需快照)。
 *
 * 代价说清楚:只有"批量取色/圆角迁移被回写成旧档名"这一种形态能被自动收口。而那恰是本仓两次
 * 批量迁移(圆角 309 文件、CTA 26 文件)真实留下的滞后形态;其余拼合滞后仍需人判,不留机器错觉。
 */
/** 取用行:单行样式属性赋值,或 import/export 行 —— 两者都不可能是"一段功能逻辑" */
const STYLE_TAKE_LINE =
  /^\s*(?:border(?:Top|Bottom)?(?:Left|Right)?Radius|backgroundColor|borderColor|color)\s*:\s*[A-Za-z_$][\w$]*(?:\.[\w$]+)*\s*,?\s*$/
const MODULE_TAKE_LINE = /^\s*(?:import|export)\b/

export function compositeDriftPaths(
  repoRoot,
  paths,
  { maxBytes = 512 * 1024, maxFiles = 80, windowLoss = null } = {},
) {
  const g = makeGit(repoRoot)
  const hits = []
  for (const p of paths.slice(0, maxFiles)) {
    let size = 0
    try {
      size = statSync(resolve(repoRoot, p)).size
    } catch {
      continue
    }
    if (!size || size > maxBytes) continue
    let diff = ''
    try {
      diff = g(['diff', '--no-color', '-U0', 'HEAD', '--', p])
    } catch {
      continue
    }
    const groups = []
    let cur = null
    let allTakeLines = true
    const shaped = (l) => !l.trim() || STYLE_TAKE_LINE.test(l) || MODULE_TAKE_LINE.test(l)
    for (const line of diff.split('\n')) {
      if (line.startsWith('@@')) {
        if (cur && cur.length) groups.push(cur)
        cur = []
        continue
      }
      if (!/^[-+]/.test(line) || /^(\+\+\+|---)/.test(line)) continue
      const body = line.slice(1).replace(/\r$/, '')
      if (!shaped(body)) allTakeLines = false
      if (line[0] === '+' && cur) cur.push(body)
    }
    if (cur && cur.length) groups.push(cur)
    if (!allTakeLines || !groups.length) continue
    const joined = groups.map((ls) => ls.join('\n'))
    // 窗口与整块通道**同源**(守门 84 的 ancestorWindow),不再自带第二个上限(G-742)。
    // 旧写法是 `--max-count=30` + 逐条 `git show`:同一件事两套深度 ⇒ 84 判得出的回写本层看不见,
    // 而"窗内没命中"与"窗外还有更早版本"在旧返回里都是 `continue`,账面同样安静。
    let aw
    try {
      aw = ancestorWindow(repoRoot, p)
    } catch (e) {
      if (windowLoss)
        windowLoss.push({
          path: p,
          window: windowFor(p),
          seen: 0,
          channel: 'composite',
          reason: `祖先清单取不到:${String(e?.message ?? e).slice(0, 120)}`,
        })
      continue
    }
    const texts = []
    if (aw.shas.length) {
      let got = null
      try {
        got = catBatch(
          repoRoot,
          aw.shas.map((c) => `${c}:${p}`),
        )
      } catch (e) {
        if (windowLoss)
          windowLoss.push({
            path: p,
            window: aw.window,
            seen: aw.shas.length,
            channel: 'composite',
            reason: `历史正文取不到:${String(e?.message ?? e).slice(0, 120)}`,
          })
        continue
      }
      // 该版本无此路径 ⇒ map 里没有这条规格(与旧 `git show` 抛错后跳过同义)
      for (const c of aw.shas) {
        const t = got.get(`${c}:${p}`)
        if (typeof t === 'string') texts.push(t)
      }
    }
    if (!texts.length) {
      if (aw.truncated && windowLoss)
        windowLoss.push({
          path: p,
          window: aw.window,
          seen: 0,
          channel: 'composite',
          reason: `窗口 ${aw.window} 用尽而窗内一条历史正文都没取到 ⇒ 判不出`,
        })
      continue
    }
    // 只做"内容回潮"的收口:**纯重排**(同一批行换了位置,典型是 import 排序)不在此列 ——
    // 它不携带任何回退风险,而把它写回 HEAD 会和 lint-staged 的格式化器来回打架。
    const norm = (s) =>
      s
        .split('\n')
        .map((l) => l.replace(/\r$/, '').trim())
        .filter(Boolean)
        .sort()
        .join('\n')
    if (norm(g(['show', `HEAD:${p}`])) === norm(readFileSync(resolve(repoRoot, p), 'utf8')))
      continue
    if (joined.every((grp) => texts.some((t) => t.includes(grp)))) hits.push(p)
    else if (aw.truncated && windowLoss)
      // 没命中 + 窗口确证用尽 ⇒ "没抓到"不等于"没有回写",必须点名(不得跟着旧写法安静地跳过)
      windowLoss.push({
        path: p,
        window: aw.window,
        seen: aw.shas.length,
        channel: 'composite',
        reason: `拼合通道窗口 ${aw.window} 确证用尽而未命中`,
      })
  }
  return hits
}

/**
 * 刷新"落后索引"(CAS / converge 用 commit-tree+update-ref 推进 HEAD 却不动主索引的后遗症)。
 * 危险在于:此时 `git status` 首列为 `M `,任何人一次不带 pathspec 的普通 commit
 * 就会把这批文件整体写回旧版 ⇒ 一次性静默回滚(实测本仓同一天出现 14 个这样的路径)。
 *
 * 判据(三条同时成立才刷新,且**逐路径 update-index**,绝不做全局 `git reset` —— 那会
 * 连带 unstage 他人真正的暂存):
 *   ① 索引 blob != HEAD blob;
 *   ② 索引 blob 确为该路径的某个**历史版本**(⇒ 不是新做的暂存);
 *      该"历史版本"判定自 2026-09-30 起走守门 84 的**同一份**窗口实现(`blobInAncestry`),
 *      并给出四态(命中/历史就到这里/窗口确证用尽/取不到)。后两态一律**不刷新**且逐条点名
 *      进 `ancestryUndetermined` —— 旧写法自带 `--max-count=30` 的布尔判据把"窗外还有更早版本"
 *      与"不是回写"读成同一个 false,那是把没判写成判过了(G-742 ①)。
 *      本层**刻意不去跑无界遍历**补这一格:现测真仓一次全深度 `git log -- <热档>` >120s,
 *      而这一层每 2 分钟一轮;出口写在报告里(逐条 `git log --find-object` 人工定性)。
 *   ③ 该路径上没有"现场":工作区 == 索引(无未暂存改动),**或**工作区 == HEAD
 *      (旁路提交后工作区已跟上 HEAD,刷索引只是把 index 补齐 —— 不覆盖任何东西)。
 *   ③ 的后一形态是 CAS/`commit-tree` 提交后最常见的残留(本仓 2026-09-23 实测 4 个路径),
 *   只写"工作区==索引"会把它永久漏掉:那些陈旧 index blob 会一直躺在暂存区里,
 *   等任何人一次不带 pathspec 的普通 commit 把文件写回旧版。
 *
 * **第二条通道(②′,2026-09-29 立)**:③ 不成立(工作树另有现场)时,若
 *   **索引内容逐行是 HEAD 该路径内容的子集(按行重数判)**,同样刷新。
 *   理由:刷新只写索引、从不写工作树 —— 别人真正在写的现场在盘上,一行都不动;
 *   而"索引里没有一行比 HEAD 更新"这件事是**可判的**,比"工作树恰好等于索引"强得多:
 *   前者直接证明"把 index 对齐到 HEAD 不会消失任何一行已暂存内容"。
 *   立因:同一台机一天内三次把外来旧快照 `git add` 进共享索引(实测 38 个路径的暂存内容
 *   等于其祖先版本),而 ①②③ 里 ③ 把这些路径全部 held ⇒ 守门 84 每轮判红、谁碰谁被拦,
 *   修的人只能逐路径手工作业(本会话已手工收过一次,下一拍又长回来)——
 *   **判据缺的不是严格,是"能证明无损时应当动手"**。
 *   两条护栏:① 暂存删除(diff-filter=D)**永不**走这条通道(删除可以是有意意图,
 *   "索引里没有"在多重集判据里天然成立,那是把意图读成无损);
 *   ② 单侧尺寸超过 `SUBSET_MAX_BYTES`(默认 2 MB)的路径不判 —— 行级子集判定每 2 分钟跑一次,
 *   拿它去扫任意巨型产物不划算,而产物那一格恰恰最不该自动动。
 *
 * **但这一刀切到不了热活文档**(G-182,2026-10-16 收口):`PROJECT_PLAN.md` / `AGENTS.md` /
 * `README.md` 三份是"必然几十 MB 级、又必然被并行会话的旧副本顶住"的那一族。2 MB 上限把它们
 * 整族挡在②′之外,而 LIVE-DOC 复原层要求"逐字出处在 HEAD∪归档∪远端" ⇒ **两层各自都对,
 * 叠在同一份文件上就永远无人能证明它可复原**。实测代价(2026-10-16 现读,同一台机同一轮):
 * 从 HEAD 读满 6.58 MB 的 `PROJECT_PLAN.md` = 77 ms、建行多重集 = 11 ms(15,932 行 / 9,374 个
 * 不同行);3.05 MB 的 `README.md` = 70 ms + 8 ms。两侧都读满一次 ≈ 0.2 s,按守护 2 分钟一轮
 * 算占空比 <0.2%,而它换来的是一枚真实停摆的消失:2026-10-11 一份 5.2 MB 滞后副本连挡
 * `git merge --ff-only` **146 分钟、28 枚提交没上线**,期间到人的告警按 4h 身份去重只寄了 2 封。
 * 所以热文档单给一档 `SUBSET_MAX_BYTES_HOT`(16 MB = 现读最大者 6.58 MB 的 ~2.4 倍余量),
 * **其余路径保持 2 MB 原档不动**(放宽的只是这一族点名过的三份,不是把护栏整体调松)。
 */
const SUBSET_MAX_BYTES = 2 * 1024 * 1024
/** 热活文档档(只此三份,逐字节路径等值):见上方 G-182 的实测理由。 */
const SUBSET_MAX_BYTES_HOT = 16 * 1024 * 1024
const HOT_LIVE_DOCS = new Set(['PROJECT_PLAN.md', 'AGENTS.md', 'README.md'])
/** 按路径取尺寸档 —— 两个面(索引 / HEAD)用同一把尺,免得一侧宽松一侧严格。 */
function subsetCapForPath(rel) {
  return HOT_LIVE_DOCS.has(rel) ? SUBSET_MAX_BYTES_HOT : SUBSET_MAX_BYTES
}
export function refreshStaleIndex(repoRoot, { dryRun = false } = {}) {
  const g = makeGit(repoRoot)
  // 逻辑写锁守卫(2026-10-12):safe-commit 等 git-lock 消费方在伞下提交时,索引写入窗口实测
  // 30–62 秒 —— 本层不等判据跑完,先把整轮让出去(探针只读;让路原因走既有 lockSkip 通道)。
  const wl = probeWriteLock(repoRoot, g)
  if (wl.state !== 'absent') {
    return {
      refreshed: 0,
      paths: [],
      deferred: [],
      held: 0,
      subsetRefreshed: 0,
      subsetPaths: [],
      lockSkip: skipFromWriteProbe(wl),
      ancestryUndetermined: [],
      subsetUndetermined: [],
      exempt: [],
    }
  }
  const stagedAll = g(['diff', '--name-only', 'HEAD', '--cached', '--no-renames'])
    .split('\n')
    .filter(Boolean)
  // 豁免路径先摘出来(2026-10-12):只报数,不判不写 —— 整块祖先与行子集两条通道对活文档
  // 都可能给出"看似可证"的祖先性,故在本层入口整体绕行,exempt 字段逐轮点名。
  const exempt = stagedAll.filter((p) => ALIGN_EXEMPT_PATHS.has(normRepoPath(p)))
  const staged = stagedAll.filter((p) => !ALIGN_EXEMPT_PATHS.has(normRepoPath(p)))
  if (!stagedAll.length)
    return {
      refreshed: 0,
      paths: [],
      deferred: [],
      held: 0,
      subsetRefreshed: 0,
      subsetPaths: [],
      lockSkip: null,
      ancestryUndetermined: [],
      subsetUndetermined: [],
      exempt: [],
    }
  const idxBlob = new Map()
  for (const l of lsStageChunked(g, staged)) {
    const meta = l.split('\t')[0].split(' ')
    if (meta.length >= 2) idxBlob.set(l.split('\t')[1], meta[1])
  }
  const headBlob = new Map(
    g(['ls-tree', '-r', 'HEAD', '--format=%(objectname) %(path)'])
      .split('\n')
      .filter(Boolean)
      .map((l) => {
        const i = l.indexOf(' ')
        return [l.slice(i + 1), l.slice(0, i)]
      }),
  )
  const wtBlob = new Map()
  // 暂存删除(diff-filter=D)的路径在工作区里根本不存在,把它们一起喂给
  // `hash-object` 会让整条命令 fatal 退出 ⇒ 本自愈每轮都崩在同一处,
  // 工作区存续恢复通道等于停摆(2026-09-23 实测:scripts/tests/gitdir-archive-paths.test.mjs)。
  const present = staged.filter((p) => existsSync(resolve(repoRoot, p)))
  if (present.length) {
    try {
      const hashOut = hashObjectsChunked(
        g,
        present.map((p) => resolve(repoRoot, p)),
      )
      if (hashOut && hashOut.length === present.length)
        present.forEach((p, i) => wtBlob.set(p, hashOut[i]))
    } catch {
      // 取不到工作区 blob ⇒ 宁可不刷新(held),也不要在看不到现场时动索引
    }
  }

  const refreshable = []
  /** ②′ 通道的候选:③ 不成立,但索引内容逐行是 HEAD 的子集(证明见 subsetRefreshable 头注) */
  const subsetHeld = []
  /** 判据②"整块祖先"这一维**判不出**的路径(G-742):窗口用尽 / 取不到 ⇒ 逐条点名,不折进 held 也不折进"不是回写" */
  const ancestryUndetermined = []
  let held = 0
  for (const p of staged) {
    const ib = idxBlob.get(p)
    const hb = headBlob.get(p)
    if (!ib || !hb || ib === hb) {
      held++
      continue
    }
    // ③ 无现场:工作区==索引(无未暂存改动)或 工作区==HEAD(旁路提交后工作区已跟上)
    const wt = wtBlob.get(p)
    const noLocalState = !wtBlob.size || wt === ib || wt === hb
    if (noLocalState) {
      // 只在"确实没有现场"时才付那次祖先取材(旧写法靠 && 短路,这条懒求值保持不变)
      const anc = blobInAncestry(repoRoot, p, ib)
      if (anc.verdict === 'proven') {
        refreshable.push([p, hb])
        continue
      }
      if (anc.verdict !== 'absent')
        ancestryUndetermined.push({
          path: p,
          verdict: anc.verdict,
          window: anc.window,
          seen: anc.seen,
          reason: anc.reason,
        })
      // 整块判据给不出结论 ⇒ 仍让 ②′ 用"行子集"那一维再证一次(它是另一种无损证明)
    }
    subsetHeld.push(p) // 交给 ②′:能证明"索引没有一行比 HEAD 新"就刷新,否则才算 held
  }
  const subsetLoss = []
  const viaSubset = subsetRefreshable(repoRoot, subsetHeld, idxBlob, headBlob, subsetLoss)
  const refreshedPaths = [...refreshable, ...viaSubset]
  held += subsetHeld.length - viaSubset.length
  if (!refreshedPaths.length)
    return {
      refreshed: 0,
      paths: [],
      deferred: [],
      held,
      subsetRefreshed: 0,
      subsetPaths: [],
      lockSkip: null,
      ancestryUndetermined,
      subsetUndetermined: subsetLoss,
      exempt,
    }
  if (dryRun)
    return {
      refreshed: 0,
      paths: refreshable.map(([p]) => p),
      deferred: [],
      held,
      subsetRefreshed: 0,
      subsetPaths: viaSubset.map(([p]) => p),
      // 零副作用档结构上碰不到写循环 ⇒ G-794 那句"同一异常在 --check 口径下根本不该出现"
      // 在这里是**定义**而不是一句承诺:lockSkip 恒为 null,由镜像 T5 钉住。
      lockSkip: null,
      ancestryUndetermined,
      subsetUndetermined: subsetLoss,
      exempt,
      dryRun: true,
    }
  const { done, deferred, lockSkip } = writeIndexCacheInfos(g, repoRoot, refreshedPaths)
  return {
    // 只把**真写进去的**计成 refreshed;撞锁延后的逐路径点名(不得把没做的记成做过的)
    refreshed: done.length,
    paths: done,
    deferred,
    held,
    subsetRefreshed: viaSubset.length,
    subsetPaths: viaSubset.map(([p]) => p),
    lockSkip,
    ancestryUndetermined,
    subsetUndetermined: subsetLoss,
    exempt,
  }
}

/**
 * ②′ 通道:索引内容是否**逐行(按重数)是 HEAD 的子集**。成立 ⇒ 对齐索引不可能让任何一行
 * 已暂存的内容消失,故"工作树另有现场"不再构成 held 的理由(刷新从不写工作树)。
 *
 * 三条不做的事,每一条都是代价换正确性:
 *  - **不看暂存删除**:`ib` 取不到就不进候选 —— "索引里没有"在多重集判据里天然成立,
 *    那会把一次有意的 `git rm` 读成无损(AGENTS §7 删除安全)。
 *  - **不碰超过 SUBSET_MAX_BYTES 的路径**:巨型活文档(PROJECT_PLAN.md 实测 15 MB)每 2 分钟
 *    做一次全量行判定不划算,而那一格恰恰最该走人工归并(§12 的活文档纪律)。
 *  - **取不到内容一律不算通过**:任何一侧读不出来 ⇒ held(判不出 ≠ 无损),
 *    并把条数带进返回值,免得"这一族没判"被读成"这一族干净" —— 自 2026-09-30 起这些"没判"
 *    不再只是折进 held 一个总数:`loss` 收集口(第 5 参)逐批点名路径与原因,由
 *    `refreshStaleIndex` 带到 `subsetUndetermined` 输出面(G-742 的"不得把没判写成判过了")。
 */
export function subsetRefreshable(repoRoot, candidates, idxBlob, headBlob, loss = null) {
  if (!candidates.length) return []
  const specs = []
  const sized = []
  for (const p of candidates) {
    const ib = idxBlob.get(p)
    const hb = headBlob.get(p)
    if (!ib || !hb) continue // 暂存删除 / 一侧不存在 ⇒ 永不自动动
    specs.push(`:${p}`, `HEAD:${p}`)
    sized.push(p)
  }
  if (!specs.length) return []
  let sizes
  try {
    sizes = catBatchSizes(repoRoot, specs)
  } catch (e) {
    if (loss)
      loss.push({ paths: sized, reason: `尺寸问不到:${String(e?.message ?? e).slice(0, 120)}` })
    return [] // 问不到尺寸 ⇒ 一条都不动
  }
  const keep = sized.filter((p) => (sizes.get(`:${p}`) ?? 1 << 30) <= (sizes.get(`HEAD:${p}`) ?? 0))
  const readable = keep.filter(
    (p) =>
      (sizes.get(`:${p}`) ?? 1 << 30) <= subsetCapForPath(p) &&
      (sizes.get(`HEAD:${p}`) ?? 1 << 30) <= subsetCapForPath(p),
  )
  // 超护栏的一族是**刻意不动**(活文档走人工归并),但它必须被点名 —— 否则"没判"与"判过"同形
  const oversized = sized.filter((p) => !readable.includes(p) && !keep.includes(p))
  const tooBig = keep.filter((p) => !readable.includes(p))
  // 两族必须分桶点名(2026-10-14):`oversized` 这名把它误标成"超尺寸护栏"——实测一枚 63 KB
  // 的水印文件走的是"索引侧字节大于 HEAD 侧"这一格,报成"超过 2097152 B"会把人引去查护栏
  // 阈值与文件体积,而真因是这一维判据结构上不适用(加行不是子集)。
  if (loss && oversized.length)
    loss.push({
      paths: oversized,
      reason: '索引侧字节**大于** HEAD 侧 ⇒ "行级子集"这一维结构上不成立(加行/扩写不是子集),本层不动',
      bucket: 'index-larger-than-head',
    })
  if (loss && tooBig.length) {
    // 报数必须说**这一批各自用的档**(热文档 16 MB / 其余 2 MB)—— 只印 2097152 会把
    // 一枚 17 MB 的 PROJECT_PLAN 报成"超 2 MB 护栏",那是第二个假归因(与上面 2026-10-14
    // 那条"oversized 名不副实"同型)。
    const caps = [...new Set(tooBig.map((p) => subsetCapForPath(p)))].sort((x, y) => x - y)
    loss.push({
      paths: tooBig,
      reason: `超尺寸护栏(本批档:${caps.join(' / ')} B;热活文档单档见 SUBSET_MAX_BYTES_HOT)⇒ 本层刻意不判,交人工归并`,
      bucket: 'oversized',
    })
  }
  if (!readable.length) return []
  const want = []
  for (const p of readable) want.push(`:${p}`, `HEAD:${p}`)
  let texts
  try {
    texts = catBatch(repoRoot, want)
  } catch (e) {
    if (loss)
      loss.push({ paths: readable, reason: `正文取不到:${String(e?.message ?? e).slice(0, 120)}` })
    return [] // 取不到 ⇒ held,不猜
  }
  const out = []
  for (const p of readable) {
    const a = texts.get(`:${p}`)
    const b = texts.get(`HEAD:${p}`)
    if (typeof a !== 'string' || typeof b !== 'string') {
      if (loss) loss.push({ paths: [p], reason: '索引侧或 HEAD 侧正文读不到 ⇒ 判不出(不算无损)' })
      continue
    }
    if (linesAreSubMultiset(a, b)) out.push([p, headBlob.get(p)])
  }
  return out
}

/** 行多重集包含:a 的每一行重数 ≤ b —— 尾部空行差异不计(两次 split 同形,故无需特判)。 */
function linesAreSubMultiset(a, b) {
  const m = new Map()
  for (const l of b.split('\n')) m.set(l, (m.get(l) || 0) + 1)
  for (const l of a.split('\n')) {
    const n = m.get(l) || 0
    if (n === 0) return false
    m.set(l, n - 1)
  }
  return true
}

/**
 * 第五层:旁路落地欠回写(2026-10-14 立)—— 只服务被 `ALIGN_EXEMPT_PATHS` 整体绕行的活文档,
 * 且**只写索引、绝不写工作树**(工作树那一半正是 2026-10-12 那次 19339 行台账事故的成因)。
 *
 * 为什么必须单独有一层:`ALIGN_EXEMPT_PATHS`(:130)防的是"把别人正在写的台账写回旧版",
 * 代价是落地器(commit-tree + CAS)推进 HEAD 之后,这一格**没人负责**。2026-10-14 实测:
 * 22:45:55 那枚 `union-converge --apply`(留痕 landed=25d1b148c1 / headBefore=b9b41997a6 /
 * declaredFiles 含 PROJECT_PLAN.md)落地后,索引里长期挂着 b9b41997a6 那份旧基线 ——
 * 一次不带 pathspec 的普通提交会把合并成果写回旧态(守门 84 判红),而 `git merge --ff-only`
 * 会被这条脏索引直接挡下 ⇒ 停部署。机主看到的那句"怎么还有暂存更改没提交"就是它。
 *
 * 四条判据同时成立才动,任一不成立一律只报数:
 *   ① 该路径在 `ALIGN_EXEMPT_PATHS` 里(非豁免路径已由 `refreshStaleIndex` 判,不在此重复);
 *   ② 索引 blob 存在 ∧ != HEAD blob ∧ **逐字节等于某一枚"自己声明过该路径"的旁路落地的前像**
 *      (`rec.headBefore` 面该路径的 blob)⇒ 这份陈旧是那次落地换掉的,不是谁有意暂存的;
 *      且 `rec.landedSha` 必须是 HEAD 的祖先(含 HEAD 本身)⇒ 那一枚确在当前线上;
 *   ③ 工作区 blob == 索引 blob(无人在其上继续写);
 *   ④ 无 MERGE_HEAD(由 `alignDrifts` 入口把关)∧ 索引锁未被他人持有(由 `writeIndexCacheInfos` 把关)。
 * 台账读不到 / 前像对不上 / 取不到 blob ⇒ 逐条点名 `undetermined` 或 `held`,不记绿也不冒红(§0.3)。
 */
export function alignLandingDebtIndex(repoRoot, { dryRun = false } = {}) {
  const g = makeGit(repoRoot)
  const out = {
    aligned: 0,
    paths: [],
    held: [],
    undetermined: [],
    deferred: [],
    candidates: [],
    lockSkip: null,
  }
  const targets = [...ALIGN_EXEMPT_PATHS]
  if (!targets.length) return out
  const ledger = readLedgerRecords(repoRoot)
  if (!ledger.ok) {
    out.undetermined.push({
      path: targets.join(', '),
      reason: `旁路落地台账${ledger.state === 'missing' ? '不存在' : '读不到'}(${String(ledger.why ?? '').slice(0, 120)})⇒ 无法证明这份陈旧由哪一次落地造成,本层不动`,
    })
    return out
  }
  const landings = (ledger.records || []).filter(
    (r) => r?.kind === BYPASS_KIND && r.landedSha && Array.isArray(r.declaredFiles),
  )
  const entries = []
  for (const p of targets) {
    let ib = ''
    let hb = ''
    try {
      ib = g(['rev-parse', `:${p}`]).trim()
      hb = g(['rev-parse', `HEAD:${p}`]).trim()
    } catch (e) {
      out.undetermined.push({
        path: p,
        reason: `索引面或 HEAD 面取不到 blob:${String(e?.message ?? e).slice(0, 120)}⇒ 不回落另一个面`,
      })
      continue
    }
    if (ib === hb) continue // 本就一致 ⇒ 不是悬留
    let wt = ''
    try {
      wt = hashObjectsChunked(g, [resolve(repoRoot, p)])[0] ?? ''
    } catch {
      wt = ''
    }
    if (!wt) {
      out.undetermined.push({ path: p, reason: '工作区 blob 取不到 ⇒ 看不到现场,不动索引' })
      continue
    }
    if (wt !== ib) {
      out.held.push({ path: p, reason: '工作区 != 索引 ⇒ 有人正在这份台账上继续写,不代裁' })
      continue
    }
    let proven = null
    for (let i = landings.length - 1; i >= 0 && !proven; i--) {
      const r = landings[i]
      if (!r.declaredFiles.map((f) => normRepoPath(f)).includes(p)) continue
      let pre = ''
      try {
        pre = g(['rev-parse', `${r.headBefore}:${p}`]).trim()
      } catch {
        continue // 前像取不到 ⇒ 这一枚不能作证
      }
      if (pre !== ib) continue // 索引形态不是这一枚换掉的 ⇒ 不是落地欠账
      try {
        g(['merge-base', '--is-ancestor', r.landedSha, 'HEAD'])
      } catch {
        continue // 那一枚不在当前线上
      }
      proven = r
    }
    if (!proven) {
      out.held.push({
        path: p,
        reason: '索引 blob 对不上任何一枚旁路落地的前像 ⇒ 不是落地欠账(可能是有意暂存),不代裁',
      })
      continue
    }
    out.candidates.push({ path: p, landingSha: proven.landedSha, headBefore: proven.headBefore })
    entries.push([p, hb])
  }
  if (!entries.length) return out
  if (dryRun) return { ...out, dryRun: true }
  const w = writeIndexCacheInfos(g, repoRoot, entries)
  return {
    ...out,
    aligned: w.done.length,
    paths: w.done,
    deferred: w.deferred,
    lockSkip: w.lockSkip,
  }
}

/**
 * 幻影漂移对齐(比缺失恢复更严的判据,供 `--align-drift` 与 git-sync-converge 调用):
 * 只对齐**同时满足**三条的路径 —— ① 索引 blob == HEAD blob(该路径上无人暂存过任何东西);
 * ② 工作区内容 != HEAD;③ 内容属"回潮",两条通道任一成立即算:
 *    ③a 守门 84 判定工作区内容**字节级等于该路径某祖先提交版本**;
 *    ③b `compositeDriftPaths` 判定**每个改动块**逐字见于该路径某个历史版本,且**无纯删除块**
 *       (拼合旧基线形态:整块从未作为整体提交过,③a 看不见它)。
 * 会话真实未提交编辑必然打破 ① 或 ③,故不会被覆盖。
 *
 * 为什么需要它:§12d 的 converge 用 merge-tree/commit-tree 只推进 HEAD 与 index、从不 checkout,
 * HEAD 每前进一次,工作区就多一批落后文件(实测 503 个文件落后 486 个提交)。这些文件被
 * `git add` 提交出去就是静默回滚 —— 守门 84 会拦,但拦住之后仍要有人手工对齐,故在此自动化。
 *
 * 本函数同时是第四层 restoreBypassOrphans 的唯一执行面(2026-09-26):converge 成功出口调的就是
 * `--align-drift`,旁路孤儿恢复挂在这里等于"HEAD 每被旁路推进一次,下一拍就被补一次"。
 * 恢复层(heal 默认档)刻意**不**调用它 —— 新档只在显式的 --align-drift 下写盘。
 */
export function alignDrifts(repoRoot, { dryRun = false } = {}) {
  const g = makeGit(repoRoot)
  // ── 合并进行中 ⇒ 整轮不写(2026-10-12 立,判据与 probeMergeHead 头注同一案)────────
  // 本轮三层(陈旧索引刷新 / 旁路孤儿恢复 / 幻影漂移对齐)全部假设「相对 HEAD 的差异 =
  // 意外」;合并未收口时暂存的是对侧已提交内容、工作树是三方合并结果 —— 差异即意图。
  // 不设这一格的代价实测过:g-814406 合并暂存项被反复打回 HEAD 旧版(见 probeMergeHead 头注)。
  const mh = probeMergeHead(repoRoot, g)
  if (mh.inProgress) {
    return {
      aligned: 0,
      paths: [],
      driftUndetermined: [],
      exemptPaths: [],
      refreshed: 0,
      refreshDeferred: [],
      refreshExempt: [],
      ancestryUndetermined: [],
      subsetUndetermined: [],
      landingAligned: 0,
      landingPaths: [],
      landingHeld: [],
      landingUndetermined: [],
      landingDeferred: [],
      landingCandidates: [],
      layerSkips: [mergeSkipEntry(mh, '对齐层整轮(索引刷新/旁路孤儿/漂移对齐/落地欠回写)')],
      bypassRestored: 0,
      bypassPaths: [],
      bypassHeldOnDisk: 0,
      bypassHeldUnproven: 0,
      bypassUnprovenPaths: [],
      bypassHeldDeclared: 0,
      bypassHeldDeclaredPaths: [],
      bypassSkippedNotBlob: 0,
      bypassDeferred: [],
      mergeInProgress: true,
    }
  }
  /**
   * G-794:各层**独立让路**。任何一层撞上"索引锁被他人持有"都只关自己那一层,
   * 不得把异常冒到 main() —— 旧行为是一次抛穿让整轮三层(存续恢复 / 漂移对齐 / 索引刷新)
   * 连带不执行,而守护的"健康时不写行"把崩溃与平静写成同一件事。
   * 非锁故障照旧上抛:把真故障伪装成"本轮让路"比崩掉更糟(那才是真的安静)。
   */
  const layerSkips = []
  const noteSkip = (layer, e) => {
    const verdict = classifyLockFailure(e?.message ?? e, probeIndexLock(repoRoot, g))
    if (verdict.kind === 'not-lock') throw e
    layerSkips.push({ layer, ...verdict })
    return verdict
  }
  // 逻辑写锁守卫(2026-10-12):整轮先让 —— 本层三层(索引刷新/旁路孤儿/漂移对齐)都会写盘,
  // 而这一格的写窗口(safe-commit 伞下的索引写入)实测 30–62 秒。让路走 layerSkips 通道,
  // 透明点名(与各层独立让路的 G-794 同一条设计,只是这一次的让路判据是逻辑锁不是 index.lock)。
  const wlEntry = probeWriteLock(repoRoot, g)
  if (wlEntry.state !== 'absent') {
    return {
      aligned: 0,
      paths: [],
      driftUndetermined: [],
      layerSkips: [
        { layer: '对齐层整轮(索引刷新/旁路孤儿/漂移对齐)', ...skipFromWriteProbe(wlEntry) },
      ],
      refreshed: 0,
      refreshDeferred: [],
      ancestryUndetermined: [],
      subsetUndetermined: [],
      exemptPaths: [],
      bypassRestored: 0,
      bypassPaths: [],
      bypassHeldOnDisk: 0,
      bypassHeldUnproven: 0,
      bypassUnprovenPaths: [],
      bypassHeldDeclared: 0,
      bypassHeldDeclaredPaths: [],
      bypassSkippedNotBlob: 0,
      bypassDeferred: [],
    }
  }
  // 先刷新"落后索引"(CAS/converge 只推进 HEAD 的后遗症),否则下面判据①会把它们全部误挡掉
  let refreshed = {
    refreshed: 0,
    paths: [],
    deferred: [],
    held: 0,
    subsetPaths: [],
    lockSkip: null,
    ancestryUndetermined: [],
    subsetUndetermined: [],
    exempt: [],
  }
  try {
    refreshed = refreshStaleIndex(repoRoot, { dryRun })
  } catch (e) {
    noteSkip('陈旧索引刷新', e)
  }
  // 写循环内部已把撞锁折成 lockSkip(不抛穿)⇒ 这里把它并进本层的点名清单,
  // 否则"让了路"这件事只剩一个 refreshed:0,与"本来无事"同形(G-794 的正身)。
  if (refreshed.lockSkip) layerSkips.push({ layer: '陈旧索引刷新', ...refreshed.lockSkip })
  // 第五层:旁路落地欠回写(只补 refreshStaleIndex 刻意绕行掉的那一格:活文档 + 仅索引)。
  let landing = {
    aligned: 0,
    paths: [],
    held: [],
    undetermined: [],
    deferred: [],
    candidates: [],
    lockSkip: null,
  }
  try {
    landing = alignLandingDebtIndex(repoRoot, { dryRun })
  } catch (e) {
    noteSkip('落地欠回写对齐', e)
  }
  if (landing.lockSkip) layerSkips.push({ layer: '落地欠回写对齐', ...landing.lockSkip })
  // 第四层:旁路提交孤儿路径(HEAD 有 / 索引无 / 盘无)。跑在 dirty 计算之前 —— 恢复完的
  // 路径已不再是"工作区 vs HEAD"的差集;若排在后面,它们会以"缺失"混进漂移判定并被
  // skippedStaged 错计。判据与恢复动作见 restoreBypassOrphans 头注(四判据全成立才动手)。
  const bypass = restoreBypassOrphans(repoRoot, { dryRun })
  if (bypass.lockSkip) layerSkips.push({ layer: '旁路孤儿恢复', ...bypass.lockSkip })
  // ── [方案A] state A 缺失文件自愈(HEAD 有 / 索引有 / 仅磁盘缺的未暂存删除 ` D`)──
  // 复用 findOrphanedDeletions 的 safe 集合:该集合已内含 recentlyClearedStagedIntent 门禁,
  // 绝不复活刚被 safe-commit 清空的暂存删除意图(safe-commit 的 git reset HEAD 把 `D ` 退化成
  // ` D`,保护标记丢失的那一格)。state B(`D ` / 索引无 / 盘无)仍由 restoreBypassOrphans 负责,
  // 本段只补 state A,不动判定④、不碰"有意 git rm"的意图、不调用会整体重写索引的逻辑。
  const orphan = findOrphanedDeletions(repoRoot)
  let orphanRestored = 0
  const orphanDeferred = []
  if (orphan.safe.length && !dryRun) {
    const r = restoreToHead(g, orphan.safe)
    orphanRestored = r.done.length
    orphanDeferred.push(...r.deferred)
  }
  // ── 第七层(第 67 项):`AD`(索引有 / 盘缺 / HEAD 无)从索引回盘 ──
  // 只写工作树:先逐批复核"索引里这份字节还在 ∧ 盘上仍然缺"(判据计算与写盘之间别的会话可能
  // 已落了盘),判据不成立的一律不写并点名 —— 失效方向恒为"多留一次人工复核"。
  const stagedAdd = findStagedAddMissing(repoRoot)
  let stagedAddRestored = 0
  const stagedAddDeferred = []
  if (stagedAdd.safe.length && !dryRun) {
    for (let i = 0; i < stagedAdd.safe.length; i += 40) {
      const batch = stagedAdd.safe.slice(i, i + 40)
      let stillMissing = []
      try {
        stillMissing = batch.filter((p) => {
          const idx = g(['ls-files', '-s', '--', p]).trim()
          return Boolean(idx) && !existsSync(resolve(repoRoot, p))
        })
      } catch {
        stillMissing = []
      }
      if (!stillMissing.length) {
        stagedAddDeferred.push(...batch)
        continue
      }
      try {
        g(['checkout-index', '--force', '--', ...stillMissing])
        stagedAddRestored += stillMissing.length
        const rest = batch.filter((p) => !stillMissing.includes(p))
        if (rest.length) stagedAddDeferred.push(...rest)
      } catch {
        stagedAddDeferred.push(...batch)
      }
    }
  }
  const bp = {
    bypassRestored: bypass.restored,
    bypassPaths: bypass.paths,
    bypassHeldOnDisk: bypass.heldOnDisk,
    bypassHeldUnproven: bypass.heldUnproven,
    bypassUnprovenPaths: bypass.unprovenPaths,
    // 2026-11-04:四判据成立但通知书在册(或台账坏档)⇒ 不恢复。单列:折进 bypassHeldUnproven 会让
    // 读日志的人以为"父树签名不成立",而这一档的判据**恰恰全成立**,挡它的是一句人的声明。
    bypassHeldDeclared: bypass.heldDeclared,
    bypassHeldDeclaredPaths: bypass.heldDeclaredPaths,
    bypassSkippedNotBlob: bypass.skippedNotBlob,
    bypassDeferred: bypass.deferred,
    // no-bypass-orphans 是本层的常态,不占字段;其余态必须把原因带到输出里(静默与"无事发生"是两回事)
    ...(bypass.reason && bypass.reason !== 'no-bypass-orphans'
      ? { bypassReason: bypass.reason }
      : {}),
  }
  // [方案A] state A 自愈结果并入 bp:确保所有后续 return(均 `...head(), ...bp`)都带这些字段。
  Object.assign(bp, {
    orphanRestored,
    orphanSafe: orphan.safe.length,
    orphanIntentLost: orphan.intentLost.length,
    // 2026-11-04:已声明删除必须与"意图丢失/到期"分字段读出 —— 前者有整句理由,后两者只是推断。
    orphanIntentExpired: orphan.intentExpired.length,
    orphanIntentDeclared: orphan.intentDeclared.length,
    orphanIntentDeclaredPaths: orphan.intentDeclared,
    orphanNoticeUndetermined: orphan.noticeUndetermined.length,
    orphanDeferred,
    // 第 67 项:`AD`(已暂存新增/盘上丢失)这一档必须单独读数 —— 折进 orphanSafe 会让"索引==HEAD
    // 的删除"与"索引里的新文件丢了"读起来像同一件事,而两者的修复动作、风险面都不同。
    stagedAddVerdict: stagedAdd.verdict,
    stagedAddRestored,
    stagedAddSafe: stagedAdd.safe.length,
    stagedAddPaths: dryRun ? stagedAdd.safe : [],
    stagedAddDeclared: stagedAdd.declared.length,
    stagedAddDeclaredPaths: stagedAdd.declared,
    stagedAddDeferred,
    ...(stagedAdd.reason ? { stagedAddReason: stagedAdd.reason } : {}),
  })
  /** 因"最近被写过"而本轮跳过判定的路径(活工作保护窗;见 alignFreshGuardMs 头注) */
  const recentSkips = []
  /** 因"盘上那份晚于 HEAD 那一版被提交"而跳过判定的路径(活工作二审;见 splitLiveRestorePaths 头注) */
  const liveSkips = []
  const head = () => ({
    refreshed: refreshed.refreshed,
    refreshDeferred: refreshed.deferred || [],
    refreshExempt: refreshed.exempt || [],
    recentlySkipped: recentSkips,
    // 活工作二审的跳过名单(2026-10-29)。与 recentlySkipped 分字段:前者可由"等一会儿"自然消解,
    // 后者不会 —— 它要的是归属会话收口(提交、或明确回滚),故读数里必须能分开看。
    liveSkipped: liveSkips,
    ancestryUndetermined: refreshed.ancestryUndetermined || [],
    subsetUndetermined: refreshed.subsetUndetermined || [],
    landingAligned: landing.aligned,
    landingPaths: landing.paths,
    landingHeld: landing.held,
    landingUndetermined: landing.undetermined,
    landingDeferred: landing.deferred,
    landingCandidates: landing.candidates,
    // 常态也必须带这一键(镜像 T17 撞到的源码事实):只在"合并让路"那个字面量里写 true、其余出口
    // 整个键缺失,读侧就只能靠 `undefined` 与 `false` 的差别判 —— 那是把形状不一致推给消费者。
    mergeInProgress: false,
    layerSkips,
  })
  let dirty = []
  try {
    dirty = g(['diff', '--name-only', 'HEAD', '--no-renames']).split('\n').filter(Boolean)
  } catch (e) {
    noteSkip('幻影漂移判定', e)
    return { aligned: 0, paths: [], driftUndetermined: [], exemptPaths: [], ...head(), ...bp }
  }
  if (!dirty.length)
    return { aligned: 0, paths: [], driftUndetermined: [], exemptPaths: [], ...head(), ...bp }
  // ① 索引 == HEAD 的路径才可对齐
  const indexLines = lsStageChunked(g, dirty)
  const indexBlob = new Map()
  for (const l of indexLines) {
    const meta = l.split('\t')[0].split(' ')
    if (meta.length >= 2) indexBlob.set(l.split('\t')[1], meta[1])
  }
  const headBlob = new Map(
    g(['ls-tree', '-r', 'HEAD', '--format=%(objectname) %(path)'])
      .split('\n')
      .filter(Boolean)
      .map((l) => {
        const i = l.indexOf(' ')
        return [l.slice(i + 1), l.slice(0, i)]
      }),
  )
  // 豁免路径先摘出来(2026-10-12):只报数,不判不写 —— ③a 整块祖先与 ③b 逐块拼合两条通道
  // 对活文档(PROJECT_PLAN.md)都可能给出"看似可证"的回潮结论,故在 eligible 之前整体绕行。
  const exemptDrift = dirty.filter((p) => ALIGN_EXEMPT_PATHS.has(normRepoPath(p)))
  const judgeable = dirty.filter((p) => !ALIGN_EXEMPT_PATHS.has(normRepoPath(p)))
  const indexEligible = judgeable.filter((p) => {
    const ib = indexBlob.get(p)
    return ib && ib === headBlob.get(p)
  })
  // 活工作保护窗:最近 N 秒被写过的路径不判不写(否则 ③a/③b 会把在飞编辑证成"回潮"并还原)
  const freshSplit = splitFreshWorktreePaths(repoRoot, indexEligible, alignFreshGuardMs())
  recentSkips.push(...freshSplit.fresh)
  const eligible = freshSplit.judgeable
  if (!eligible.length)
    return {
      aligned: 0,
      paths: [],
      skippedStaged: dirty.length - indexEligible.length,
      driftUndetermined: [],
      exemptPaths: exemptDrift,
      ...head(),
      ...bp,
    }
  // 采样上限(2026-11-07 立,见 driftAnalyzeMax 头注):两条通道**都**只跑本轮入选的那几条。
  // 采样点必须落在两条通道之前 —— 放在命中之后等于把全历史的钱照付一遍(与 T19 的护栏同理)。
  // 未入选的路径在下面统一并入 driftUndetermined,一条都不许丢。
  const driftMax = driftAnalyzeMax()
  const budget = sampleDriftPaths(repoRoot, eligible, driftMax)
  const sampledEligible = budget.sample
  // G-742:两条通道共用一个 windowLoss 收集口 —— "窗口用尽而没命中"必须逐条点名,
  // 不得和"真新工作"一起被读成"无需对齐"(旧账面就是这句)。
  const windowLoss = []
  const hits = analyze(repoRoot, sampledEligible, { source: 'worktree', windowLoss })
  const whole = new Set(hits.map((h) => h.path))
  // 第二条通道:整块不等于任何祖先、但逐块都能对上(索引层重建的拼合旧基线)
  const composite = compositeDriftPaths(
    repoRoot,
    sampledEligible.filter((p) => !whole.has(p)),
    { windowLoss },
  )
  // 同一路径可能由两条通道各点名一次 ⇒ 按路径只留第一条(计数与名单同源)
  const seenLoss = new Set()
  const driftUndetermined = windowLoss.filter((u) => {
    if (seenLoss.has(u.path)) return false
    seenLoss.add(u.path)
    return true
  })
  // 采样让路的这一族:不是"判过",是"本轮没轮到"—— 逐条点名并带上排队原因(§0.3)。
  for (const p of budget.deferred)
    driftUndetermined.push({
      path: p,
      channel: 'sample-budget',
      reason: `本轮采样上限 ${driftMax} 条,排队待下轮`,
    })
  // 活工作二审(2026-10-29 立):**只对两条通道已判为"内容==祖先"的路径**付这次 git log。
  // 恢复历史内容与陈旧副本在内容上同形,唯一能分开它们的证据是写入先后 —— 盘上那份晚于
  // HEAD 那一版被提交 ⇒ 是在飞编辑/正当恢复,不还原只点名(判据与代价见 splitLiveRestorePaths)。
  // 排在这里而不是两条通道之前,是量出来的:每枚候选一次 `git log -1 -- <path>` 现读 0.5–0.8s,
  // 而候选集(索引==HEAD ∧ 工作区!=HEAD)在真仓常有几十枚;放在命中之后,调用次数只等于
  // "真正会被还原的那几枚"(常态个位数),给存量那族(converge/旁路落地留下的落后副本)付的钱不变。
  const liveSplit = splitLiveRestorePaths(repoRoot, g, [...whole, ...composite])
  liveSkips.push(...liveSplit.live)
  for (const u of liveSplit.undetermined)
    driftUndetermined.push({ path: u.path, channel: 'live-guard', reason: u.reason })
  const paths = liveSplit.judgeable
  if (!paths.length || dryRun) {
    return {
      aligned: 0,
      paths,
      composite: composite.length,
      dryRun: true,
      skippedStaged: dirty.length - indexEligible.length,
      driftUndetermined,
      exemptPaths: exemptDrift,
      ...head(),
      ...bp,
    }
  }
  // 护栏④:拼合通道覆盖前留现场快照(整块通道命中的工作区内容本就 == 某历史版本,无独有数据)
  const snapshots = snapshotWorktreeBytes(repoRoot, composite)
  const { done, deferred } = restoreToHead(g, paths)
  if (deferred.length) {
    // "延后"要能说清是**哪一种**延后:锁在位 ⇒ 下一轮自动补;此刻无锁 ⇒ 是前提复核不成立
    // (别人刚暂存过该路径),不是锁问题 —— 两种措辞混成一句"本轮没跑"就是把没判写成判过了。
    const probe = probeIndexLock(repoRoot, g)
    const isLockState = probe.state === 'held-live' || probe.state === 'dangling-suspected'
    layerSkips.push({
      layer: '幻影漂移对齐',
      ...(isLockState
        ? skipFromProbe(probe)
        : probe.state === 'undetermined'
          ? skipFromProbe(probe)
          : {
              kind: 'deferred-no-lock',
              reason: `${deferred.length} 个延后与 index.lock 无关(此刻判不到锁 ⇒ 多为前提复核不成立)`,
            }),
      deferred,
    })
  }
  return {
    aligned: done.length,
    paths: done,
    composite: composite.length,
    snapshots: snapshots.length,
    deferred,
    skippedStaged: dirty.length - indexEligible.length,
    driftUndetermined,
    exemptPaths: exemptDrift,
    ...head(),
    ...bp,
  }
}

/**
 * 项目逻辑写锁(ihui-git-write.lock,safe-commit 等 git-lock.mjs 消费方持有)的只读探针。
 * 立因(2026-10-12):对齐层此前只让路给 git 原生 index.lock,而 git-lock 伞下一次 commit 的
 * 索引写入实测可持 index.lock 30–62 秒 —— 本层每 2 分钟一轮,恰好撞进写窗口,把别人的提交
 * 拦死在 index.lock 上(钩子侧当日表现为 lint-staged 连吃 4 次被误报成 EBUSY 的 exit 128)。
 * 只探不抢:锁的处置属持有人(§12 铁律 + 本文件 §5b);判据是"锁目录在位",
 * meta.json 只用来把主人讲清楚,读不到**不影响**"在位"结论(fail-safe 方向是让路)。
 * ⚠️ 落点**不跟 gitdir 走**(2026-11-17 收口):逻辑写锁已固定在建仓树内
 * `.ihui-agent/state/ihui-git-write.lock`(单一真相源 lib/git-dir-boundary.mjs::resolveWriteLockDir)。
 * 改造前这里自己拼 `<gitDir>/ihui-git-write.lock`,锁挪走后探针恒判 absent ⇒ 让路永不放行 ⇒
 * 对齐层照旧撞 30–62s 写窗口("锁修好了但看不见"的复发形态)。probeIndexLock 仍走 gitdir ——
 * 那是 git 原生索引锁,位置由 git 自己定,两者不可混同。
 * @returns {{state:'absent'|'held'|'undetermined',path:string,holder:object|null,ageMs:number,reason:string}}
 */
export function probeWriteLock(repoRoot, _g = makeGit(repoRoot)) {
  const path = resolveWriteLockDir(repoRoot)
  let st = null
  try {
    st = lstatSync(path)
  } catch (e) {
    if (e?.code === 'ENOENT')
      return {
        state: 'absent',
        path,
        holder: null,
        ageMs: 0,
        reason: `此刻无 ihui-git-write.lock(${path})`,
      }
    return {
      state: 'undetermined',
      path,
      holder: null,
      ageMs: 0,
      reason: `量不到 ihui-git-write.lock(${String(e?.code ?? e)} ⇒ 不判为无锁)`,
    }
  }
  let holder = null
  try {
    holder = JSON.parse(readFileSync(join(path, 'meta.json'), 'utf8'))
  } catch {
    /* meta 不可读不改判:在位就是让路 */
  }
  const ageMs = Math.max(0, Date.now() - (Number(st.mtimeMs) || 0))
  const who = holder ? `unit=${holder.unitId || ''} pid=${holder.pid ?? ''}` : 'meta 不可读'
  return {
    state: 'held',
    path,
    holder,
    ageMs,
    reason: `逻辑写锁在位(${who},${Math.round(ageMs / 1000)}s)@${path}`,
  }
}

/** 写锁探针 → 让路结论。kind 与 index.lock 侧的 held/dangling 刻意不同名,两种锁不混同。 */
function skipFromWriteProbe(probe) {
  const kind = probe?.state === 'held' ? 'write-lock-held' : 'write-lock-undetermined'
  return { kind, reason: `本层跳过(项目逻辑写锁)—— ${probe?.reason ?? '未取到探针结论'}` }
}

/**
 * 合并进行中探测(2026-10-12 立)。
 *
 * 为什么需要它:本脚本所有写索引层的世界观都是「暂存区/工作区相对 HEAD 的差异 = 意外,
 * 对齐回 HEAD」。合并未收口时这个前提整体翻转 —— 暂存的是**对侧已提交的内容**,
 * 工作树是**三方合并的结果**,两层差异全部是合并的意图。
 * 实测真因(历轮「合并过程索引更新丢失」的真相,不是写入抖动):
 * refreshStaleIndex 把 g-814406 的合并暂存项(对侧删除 2 行后的版本)判成「误暂存的旧快照」
 * 打回 HEAD —— 该 blob 恰好是我方祖先里的历史版本(判据② proven)、工作区无现场(判据③),
 * 三条同时成立即刷新;守护每 2 分钟一轮,合并每多挂一分钟暂存区就被打回一次,
 * 直到 commit 前最后一刻(2026-10-12 同一文件实测两次被打回)。
 * ⇒ 判据加一格:MERGE_HEAD 在 ⇒ 各写层整轮让路,让合并自己收口(commit / --abort 都会清掉它)。
 *
 * MERGE_HEAD 住在 **gitdir** 里,而本仓 gitdir 在工作区之外的指针文件后面 ⇒ 不能
 * existsSync(join(repoRoot, '.git', 'MERGE_HEAD'))。走 `rev-parse --git-path`(该命令
 * 在文件不存在时也 exit 0 并给出路径,与 check-commit-scope-consistency.mjs 同一写法),
 * 再 existsSync + 读 sha。
 * 失效方向:git 派生失败 ⇒ 按「在」处理(宁可少自愈一轮,不可把合并态当常态写索引)。
 */
export function probeMergeHead(repoRoot, g = makeGit(repoRoot)) {
  try {
    const p = g(['rev-parse', '--git-path', 'MERGE_HEAD']).trim()
    if (!p) return { inProgress: false, sha: '' }
    const abs = isAbsolute(p) ? p : resolve(repoRoot, p)
    if (!existsSync(abs)) return { inProgress: false, sha: '' }
    return { inProgress: true, sha: readFileSync(abs, 'utf8').trim() }
  } catch {
    return { inProgress: true, sha: '', undetermined: true }
  }
}

/** 合并让路条目(layerSkips 形状:layer + reason 是人读的两格,kind 走建议档位)。 */
function mergeSkipEntry(mh, layer) {
  return {
    layer,
    kind: 'merge-in-progress',
    reason: `合并进行中(MERGE_HEAD=${mh.sha ? mh.sha.slice(0, 12) : '取不到'})—— 暂存区与工作树相对 HEAD 的差异是合并意图而非漂移,整轮不写,让合并自己收口`,
    mergeHead: mh.sha || null,
    ...(mh.undetermined ? { undetermined: true } : {}),
  }
}

/**
 * 对齐"旁路提交没回写共享索引"留下的孤儿删除(2026-09-24 实测:本会话台账文件与另一会话
 * 9 个新文件都以 `D ` 躺在索引里,他人一次 `git add -A` + commit 就会把这些已入库的交付删掉)。
 *
 * 与 `git rm --cached`(有意删除)的区分**不看意图,看树**:
 *   索引当前树 == HEAD 某个祖先的树  ⇒ 索引是一份**陈旧快照**(里面没有任何人的暂存改动),
 *   那些 D 只是因为 HEAD 被 commit-tree 推进过而索引没跟着走 ⇒ 可安全整体对齐;
 *   有意删除会把索引变成"祖先树都不等于"的那棵(祖先树里该文件还在)⇒ 不碰。
 *
 * 动作两步且都只在上面成立时执行:`read-tree HEAD`(索引对齐) + `restore --source=HEAD --worktree`
 * (把只在提交里存在、磁盘上从未有过副本的新文件写回来)。逐路径不整体 reset 的顾虑在这里不适用,
 * 因为前提已经保证索引不含任何人的在飞暂存。
 */
export function reconcileStaleIndexOrphans(repoRoot, { dryRun = false } = {}) {
  const g = makeGit(repoRoot)
  try {
    return reconcileStaleIndexOrphansInner(g, repoRoot, dryRun)
  } catch (e) {
    // 共享仓里 git 随时可能被别人的写操作占住索引;守护每 2 分钟跑一轮 ⇒ **让路**比报错正确,
    // 但必须把让路的原因如实带出来(静默 skip 与"无事发生"是两回事)。
    // G-794:原因按锁三态分档(被持有 / 疑似悬挂 / 此刻已解除 / 判不出),措辞不同 ⇒ 处置不同。
    const verdict = classifyLockFailure(e?.message ?? e, probeIndexLock(repoRoot, g))
    if (verdict.kind === 'not-lock') throw e
    return {
      reconciled: 0,
      paths: [],
      deferred: [],
      reason: 'git 索引被占用,本轮让路',
      lockSkip: verdict,
    }
  }
}
function reconcileStaleIndexOrphansInner(g, repoRoot, dryRun) {
  // ⚠️ 形态是 `D `(索引相对 HEAD 是删除),不是 ` D`(工作区删除)—— 两者检测命令不同,
  //    混用会一条都抓不到(本函数第一版就是这么被自测当场抓红的)。
  const staged = g(['diff', '--cached', '--diff-filter=D', '--name-only', '-z'])
    .split('\0')
    .map((s) => s.trim())
    .filter(Boolean)
  if (!staged.length) return { reconciled: 0, paths: [], reason: 'no-staged-deletions' }
  let idxTree = ''
  try {
    idxTree = g(['write-tree']).trim()
  } catch {
    return { reconciled: 0, paths: staged, reason: 'index-unmerged(有冲突条目,跳过)' }
  }
  // ⚠️ %T 展开的是**裸 sha**(行首没有 "tree " 前缀),按 "tree " 过滤会让祖先树集合恒为空,
  //    本判据于是永远走"属有意删除,不碰"这支(自测 ⑭ 抓出来的正是这个错)。旧实现之所以能用
  //    前缀过滤,是因为它把 `<c>^{tree}` 喂给 `cat-file --batch`、拿的是对象**头部**;改用
  //    `rev-list --pretty=format:%T` 后取法是"整行恰为 40 位十六进制",而 `commit <sha>` 那几行
  //    带前缀、天然不会被误收。两侧集合已实测逐字相等(真仓 60 棵、插入顺序同)。
  // 一次派生问结论(旧写法是 rev-list + cat-file 两次,共用层不接 stdin 的批量读由它自己兜)。
  const ancTrees = new Set(
    g(['rev-list', '--max-count=60', '--pretty=format:%T', 'HEAD'])
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => /^[0-9a-f]{40}$/.test(l)),
  )
  if (!ancTrees.has(idxTree))
    return {
      reconciled: 0,
      paths: staged,
      // 把两侧值带进 reason:这条判据一旦"恒不碰",没有这几个值就查不出是树没算出来还是真不同
      reason: `索引不是任何祖先树 ⇒ 属有意删除,不碰(idx=${idxTree.slice(0, 10)} 祖先树 ${ancTrees.size} 个${
        ancTrees.size
          ? ': ' +
            [...ancTrees]
              .slice(0, 2)
              .map((x) => x.slice(0, 10))
              .join(',')
          : ''
      })`,
    }
  if (dryRun)
    return {
      reconciled: staged.length,
      paths: staged,
      dryRun: true,
      reason: '陈旧索引,可对齐(未执行)',
    }
  g(['read-tree', 'HEAD'])
  const rec2 = restoreToHead(g, staged)
  return {
    reconciled: rec2.done.length,
    paths: rec2.done,
    deferred: rec2.deferred,
    reason: rec2.deferred.length
      ? `陈旧索引已对齐 ${rec2.done.length} 个,${rec2.deferred.length} 个因 git 写锁竞争延到下一轮`
      : '陈旧索引已对齐 HEAD',
  }
}

/**
 * 第四层:旁路提交孤儿路径恢复(2026-09-26 立,**只挂在 --align-drift 档**)。
 *
 * 补的是既有各层共同的结构盲区:converge / commit-tree 旁路把路径**加进** HEAD 却不写共享索引,
 * 于是这些路径 HEAD 有、索引没有、磁盘也没有 ⇒ `git status` 首列 `D `。第一层(缺失恢复)与
 * 第二/三层(refreshStaleIndex / alignDrifts)的判据都从"索引里的 blob"出发,这一型**索引里根本
 * 没有 blob**,条件结构上永不成立 ⇒ 层与层之间是空档而不是分工。立因(2026-09-26 实测):远端
 * `5f1d207b2` 新增 16 个文件,converge 推进 HEAD 后 `--align-drift` 只做了前几层,16 条 `D ` 长挂
 * —— 任何人一次不带 pathspec 的普通提交就会把刚上线的功能整批从版本树里删掉。
 *
 * 四条判据(全部成立才恢复;任一不成立 ⇒ 只报数,绝不代裁):
 *   ① 被审面 HEAD 里该路径以 **blob** 存在(gitlink/树条目不判 —— checkout 语义不同,交人工);
 *   ② 索引里没有该路径(`git diff --cached HEAD --diff-filter=D` 全集即此类);
 *   ③ 磁盘上没有该文件 —— **只要盘上存在(哪怕内容与 HEAD 不同)一律不碰**:那可能是别人
 *      正在写的现场(§16 越权红线),也是 `git rm --cached`/取消跟踪的可见形态,计入 heldOnDisk;
 *   ④ 与"有意 `git rm` 并等待提交"的显式区分 —— 不看意图,看父树:候选必须**缺席于 HEAD 至少
 *      一个直接父提交的树**,即它是"HEAD 前进时新带进来的路径",共享索引只是没跟上。人做
 *      `git rm <老文件>` 的前提是该文件在跟踪中 ⇒ 它存在于所有父树 ⇒ 本条不成立,只报数不修
 *      (失效方向 = 少修,不是多修)。①②③成立而 ④ 也成立的唯一残余误伤形态是"别人刚用旁路
 *      提交收下新文件、又立即连工作树副本一起 rm 并等待提交"—— 与本仓反复出现的"已入库交付
 *      被一次误提交整批抹掉"相比,选择修 + 在审计行点名,不静默。
 *
 * 恢复动作 = `git checkout HEAD -- <path>`(索引与工作树一次回写;"索引没有该路径"时
 * restore --worktree 无从落点,checkout 是唯一有既有语义的形态)。逐路径、分批、失败只延不抛
 * (与 restoreToHead 同一取向);**动手前逐批复读 ③** —— 判据计算与写盘之间并行会话可能刚落盘。
 */
const BYPASS_READ_TIMEOUT_MS = 60_000
/** 150 一批:同 lsStageChunked 的 ENAMETOOLONG 理由(Windows 命令行长度上限) */
const BYPASS_CHUNK = 150
/** 与 restoreToHead 同批宽:一次锁竞争只延一批,不炸整轮 */
const BYPASS_RESTORE_CHUNK = 40

/** 分批问 HEAD:"这些路径各是什么对象类型"(判据①只认 blob) */
function headEntryTypes(g, paths) {
  const types = new Map()
  for (let i = 0; i < paths.length; i += BYPASS_CHUNK) {
    const batch = paths.slice(i, i + BYPASS_CHUNK)
    for (const l of g(['ls-tree', '--format=%(objecttype) %(path)', 'HEAD', '--', ...batch], {
      timeout: BYPASS_READ_TIMEOUT_MS,
    })
      .split('\n')
      .filter(Boolean)) {
      const sp = l.indexOf(' ')
      if (sp <= 0) continue
      types.set(l.slice(sp + 1), l.slice(0, sp))
    }
  }
  return types
}

/** 某个提交(如 HEAD 的某父)的树里存在哪些候选路径;不存在的路径不会出现在输出里 */
function presentInTree(g, rev, paths) {
  const has = new Set()
  for (let i = 0; i < paths.length; i += BYPASS_CHUNK) {
    const batch = paths.slice(i, i + BYPASS_CHUNK)
    for (const p of g(['ls-tree', '--name-only', '-z', rev, '--', ...batch], {
      timeout: BYPASS_READ_TIMEOUT_MS,
    }).split('\0')) {
      if (p) has.add(p)
    }
  }
  return has
}

/**
 * 判据④的求值。HEAD 没有父(根提交)⇒ 无可证明,一律不修 —— "路径很新"本身不构成
 * "是旁路带进来的"的证据。
 */
function splitByParentSignature(g, candidates) {
  let parents = []
  try {
    // 用 rev-list 而不是 rev-parse:`--parents` 不是 rev-parse 的选项(实测 git 2.55 会把
    // 无法识别的参数**原样打印到 stdout**,于是 parents 数组里混进 HEAD 自己 ⇒ 候选被误判
    // "存在于每个父树" ⇒ 本层恒不修)。`--parents` 输出的第一个 token 是提交**自己**
    // (§12d 记过的同一陷阱),必须丢掉。
    const line = g(['rev-list', '--parents', '-n1', 'HEAD'], {
      timeout: BYPASS_READ_TIMEOUT_MS,
    }).trim()
    parents = line.split(/\s+/).slice(1).filter(Boolean)
  } catch {
    return { proven: [], unproven: candidates }
  }
  if (!parents.length) return { proven: [], unproven: candidates }
  const present = parents.map((rev) => presentInTree(g, rev, candidates))
  const proven = candidates.filter((p) => present.some((set) => !set.has(p)))
  const provenSet = new Set(proven)
  return { proven, unproven: candidates.filter((p) => !provenSet.has(p)) }
}

/**
 * 逐批 `git checkout HEAD -- <path>`(索引+工作树一次回写;绝不 read-tree/reset 整树 —— 那会
 * 连带吞掉别人真正的暂存,§12d"逐路径"纪律)。checkout 是写操作:刻意不加 timeout
 * (守门 80 的口径 —— 写操作中途被 SIGTERM 可能留下 index.lock,把挂起换成全局阻塞)。
 */
function restoreMissingFromHead(g, repoRoot, paths) {
  const done = []
  const deferred = []
  const appeared = []
  for (let i = 0; i < paths.length; i += BYPASS_RESTORE_CHUNK) {
    const batch = paths.slice(i, i + BYPASS_RESTORE_CHUNK).filter((p) => {
      if (existsSync(resolve(repoRoot, p))) {
        appeared.push(p) // 判据③与动手之间别人落了盘 ⇒ 让路,绝不覆盖现场
        return false
      }
      return true
    })
    if (!batch.length) continue
    try {
      g(['checkout', 'HEAD', '--', ...batch])
      done.push(...batch)
    } catch {
      deferred.push(...batch)
    }
  }
  return { done, deferred, appeared }
}

export function restoreBypassOrphans(repoRoot, { dryRun = false } = {}) {
  const g = makeGit(repoRoot)
  try {
    return restoreBypassOrphansInner(g, repoRoot, dryRun)
  } catch (e) {
    // 与 reconcileStaleIndexOrphans 同一让路规矩:锁竞争延到下一轮,但原因必须带出来,
    // 不得静默成"无事发生"。G-794 起原因按锁三态分档,并带 `lockSkip` 供上层聚合点名。
    const verdict = classifyLockFailure(e?.message ?? e, probeIndexLock(repoRoot, g))
    if (verdict.kind === 'not-lock') throw e
    return {
      restored: 0,
      paths: [],
      heldOnDisk: 0,
      heldUnproven: 0,
      unprovenPaths: [],
      // 让路档也保持形状一致:缺键会被读侧当成 undefined,那是把形状不一致推给消费者(与
      // intentDeclared 在 merge 让路档的处置同一条)。
      heldDeclared: 0,
      heldDeclaredPaths: [],
      skippedNotBlob: 0,
      deferred: [],
      reason: 'git 索引被占用,本轮让路',
      lockSkip: verdict,
    }
  }
}

function restoreBypassOrphansInner(g, repoRoot, dryRun) {
  const base = {
    restored: 0,
    paths: [],
    heldOnDisk: 0,
    heldUnproven: 0,
    unprovenPaths: [],
    heldDeclared: 0,
    heldDeclaredPaths: [],
    skippedNotBlob: 0,
    deferred: [],
  }
  // 通知书台账**函数级读一次**(与 findOrphanedDeletions:697 同一纪律:同一份证据只解析一次;
  // 逐路径重读会把台账读成 N 次热点,更会把"读到哪一版"变成时序问题)。
  //
  // 为什么本层也必须问这一句:四条判据证明的是"这枚缺失**可以由**旁路提交解释",不是"它一定
  // 是旁路遗留"。`git rm` 一枚上一枚提交刚加进来的文件、或 converge 刚从远端合进来的新文件
  // 被有意删掉 —— 四判据**同样全成立**,而本层一次 `git checkout HEAD -- <batch>` 会同时写回
  // 索引与工作树,等于把人的删除意图连同 `git rm` 的暂存一起撤销(2026-11-04 实测形态;同一
  // 判据源的第一层闸见 findOrphanedDeletions:786)。
  const notices = readFileDeletionNotices(repoRoot)
  // ② 索引没有该路径 = HEAD↔索引差集里"删除"那一类(`D ` 形态,与 reconcileStaleIndexOrphans 同源)
  let missing = []
  try {
    missing = g(['diff', '--cached', '--diff-filter=D', '--name-only', '-z'], {
      timeout: BYPASS_READ_TIMEOUT_MS,
    })
      .split('\0')
      .filter(Boolean)
  } catch {
    return { ...base, reason: '索引↔HEAD 差集取不到 ⇒ 本层不判(不记为通过)' }
  }
  if (!missing.length) return { ...base, reason: 'no-bypass-orphans' }
  // ① HEAD 面必须是 blob;gitlink 等只报数
  const types = headEntryTypes(g, missing)
  const inHead = missing.filter((p) => types.get(p) === 'blob')
  const skippedNotBlob = missing.length - inHead.length
  // ③ 磁盘上没有的才是候选;盘上有的(内容与 HEAD 是否相同都算)一律不碰
  const candidates = []
  let heldOnDisk = 0
  for (const p of inHead) {
    if (existsSync(resolve(repoRoot, p))) heldOnDisk++
    else candidates.push(p)
  }
  if (!candidates.length)
    return {
      ...base,
      heldOnDisk,
      skippedNotBlob,
      reason: heldOnDisk
        ? '候选全部有工作树副本(git rm --cached / 取消跟踪形态)⇒ 只报数不碰'
        : '差集全为 gitlink/非 blob ⇒ 不判',
    }
  // ④ 父树签名:与"有意 git rm 并等待提交"分开
  const { proven, unproven } = splitByParentSignature(g, candidates)
  // ④′ 反向例外(2026-11-05 结构缺陷票):父树全在位**不再等于**"有意删除"。
  // 旁路落地合进来的新文件本来就同时存在于两侧父树,旧判据把它与 `git rm` 归成同一格 ⇒
  // 只报不修,`D ` 长期挂账,下一次不带 pathspec 的提交就固化成删除。这里补一句人话判据:
  // **HEAD 里还有没有人引用它**——有引用 ⇒ 构建读工作树必挂,按旁路残留恢复;
  // 零引用且无删除理由 ⇒ 才落"疑似 git rm"只报数桶。引用面取不到(未判定)同样不恢复(§0.3)。
  let referenced = []
  let refUndetermined = []
  /** 引用面是否降级(批量读失败 ⇒ 逐条回退)。降级仍是"判过",但慢回小时级必须让上层看得见。 */
  let refDegraded = null
  if (unproven.length) {
    const ref = findReferencersInRev({ root: repoRoot, rev: 'HEAD', paths: unproven })
    referenced = unproven.filter((p) => (ref.hits.get(p) || []).length > 0)
    refUndetermined = ref.undetermined ?? []
    if (ref.degraded) refDegraded = ref.degradedReason || '引用面批量读取失败,已降级逐条'
  }
  const referencedSet = new Set(referenced)
  const restorableCandidates = [...proven, ...referenced]
  // 通知书闸(2026-11-04):**四判据全成立之后、动手之前**。判据结论(`proven`)与动作清单
  // (`restorable`)在此分开 —— 前者一字不动,后者才是本层可以 checkout 的集合。
  //   · 有效通知书(`declared`)      ⇒ 这次缺失就是人主动删的,恢复它 = 抹掉别人的删除;
  //   · 台账坏档(`undetermined`)    ⇒ 判不出,**同样不恢复**(§0.3:判不出不是恢复的许可证);
  //   · `expired` / `not-declared` / 台账缺席 ⇒ 回到原判据(通知书到期即失效,见 lib 头注)。
  const heldDeclared = []
  const restorable = []
  for (const p of restorableCandidates) {
    const decl = isDeletionDeclared(notices, p)
    if (decl.declared || decl.verdict === 'undetermined') heldDeclared.push(p)
    else restorable.push(p)
  }
  // 未进入可恢复候选集的 unproven:只有"零引用 ∧ 无删除理由"才落疑似 git rm 桶;
  // 有有效通知书 ⇒ 归 heldDeclared(有人写了理由,不该混进"疑似 git rm")。
  const suspects = []
  for (const p of unproven) {
    if (referencedSet.has(p)) continue
    const decl = isDeletionDeclared(notices, p)
    if (decl.declared) heldDeclared.push(p)
    else suspects.push(p)
  }
  if (!restorable.length)
    return {
      ...base,
      heldOnDisk,
      heldUnproven: suspects.length,
      unprovenPaths: suspects,
      heldDeclared: heldDeclared.length,
      heldDeclaredPaths: heldDeclared,
      referencedRestorable: referenced.length,
      referenceUndetermined: refUndetermined,
      ...(refDegraded ? { referenceDegraded: refDegraded } : {}),
      skippedNotBlob,
      reason: heldDeclared.length
        ? `四判据成立但 ${heldDeclared.length} 个持有删除通知书(或台账坏档判不出)⇒ 只报数不恢复`
        : suspects.length
          ? '候选在 HEAD 的每个父树里都在位且零引用 ⇒ 与有意 git rm 分不清,只报数不修'
          : '候选全部有工作树副本 / 非 blob ⇒ 不判',
    }
  if (dryRun)
    return {
      ...base,
      paths: restorable,
      heldOnDisk,
      heldUnproven: suspects.length,
      unprovenPaths: suspects,
      heldDeclared: heldDeclared.length,
      heldDeclaredPaths: heldDeclared,
      referencedRestorable: referenced.length,
      referenceUndetermined: refUndetermined,
      ...(refDegraded ? { referenceDegraded: refDegraded } : {}),
      skippedNotBlob,
      dryRun: true,
      reason: '旁路提交孤儿路径,四判据成立,可恢复(未执行)',
    }
  const { done, deferred, appeared } = restoreMissingFromHead(g, repoRoot, restorable)
  return {
    restored: done.length,
    paths: done,
    heldOnDisk: heldOnDisk + appeared,
    heldUnproven: suspects.length,
    unprovenPaths: suspects,
    heldDeclared: heldDeclared.length,
    heldDeclaredPaths: heldDeclared,
    referencedRestorable: referenced.length,
    referenceUndetermined: refUndetermined,
    ...(refDegraded ? { referenceDegraded: refDegraded } : {}),
    skippedNotBlob,
    deferred,
    reason: deferred.length
      ? `已恢复 ${done.length} 个,${deferred.length} 个因 git 写锁竞争延到下一轮`
      : `恢复 ${done.length} 个旁路提交孤儿路径(HEAD有blob/索引无/盘无/父树签名或 HEAD 仍被引用)` +
        (heldDeclared.length ? `;${heldDeclared.length} 个因通知书在册(或台账坏档)不恢复` : '') +
        (suspects.length ? `;${suspects.length} 个零引用且无删除理由 ⇒ 疑似 git rm,只报数` : ''),
  }
}

/**
 * 默认恢复档的**只读**旁路层读数(2026-11-04)。
 *
 * `heal()` 按设计**不**跑第四层的恢复动作(新层只在 `--align-drift` 写盘 —— T1 装车锁),
 * 但"被通知书挡下"这一档必须在巡检面上看得见:否则 `--check` 会把"有 3 个路径在旁路层被
 * 一声声明挡住"读成无事发生,而"安静"恰恰是本仓反复吃过的失效形态(§22c)。
 *
 * 故这里只以 `dryRun: true` 跑一次判据、**只取 `heldDeclared` 一档**:恢复清单(restorable)
 * 仍归 `--align-drift` 处置,本档一个字节都不写盘。读数取不到也不得读成 0(§0.3):
 * 抛错折成 `reason` 带回,调用方原样点名。
 */
function readBypassHeldDeclared(repoRoot) {
  try {
    const r = restoreBypassOrphans(repoRoot, { dryRun: true })
    if (r.lockSkip)
      return {
        count: 0,
        paths: [],
        reason: `旁路孤儿层本轮让路(${r.lockSkip.state ?? r.lockSkip.kind})⇒ 该档未判,不是 0`,
      }
    return {
      count: r.heldDeclared || 0,
      paths: r.heldDeclaredPaths || [],
      // 引用面降级(批量读失败 ⇒ 逐条回退)必须冒到最外层:这一档不影响判据,但会把单轮
      // 拉回小时级 —— 巡检面只看得见"慢",看不出"为什么慢"。
      degraded: r.referenceDegraded || null,
      reason: null,
    }
  } catch (e) {
    return {
      count: 0,
      paths: [],
      reason: `旁路孤儿层读数取不到:${String(e?.message ?? e).slice(0, 160)}`,
    }
  }
}

export function heal(repoRoot, { dryRun = false } = {}) {
  // 合并进行中 ⇒ 本层两层同样不写(与 alignDrifts 同一判据,2026-10-12 立):
  // findOrphanedDeletions / reconcileStaleIndexOrphans 的世界观也是「相对 HEAD 的差异 =
  // 意外」,合并态下暂存的删除与缺失全部可能是合并意图 ⇒ 整轮让路,理由随 layerSkips 带回。
  const mh = probeMergeHead(repoRoot)
  if (mh.inProgress) {
    return {
      restored: 0,
      held: 0,
      reconciled: 0,
      orphanIndex: 0,
      paths: [],
      intentLost: 0,
      intentLostPaths: [],
      intentExpired: 0,
      intentExpiredPaths: [],
      // 2026-11-04:合并让路时也保持形状一致(缺键会被读侧当成 undefined,那是把形状不一致推给消费者)
      intentDeclared: 0,
      intentDeclaredPaths: [],
      noticeUndetermined: 0,
      noticeUndeterminedPaths: [],
      // 旁路层的"已声明挡住"档:合并态下四判据的世界观本身不成立 ⇒ 未判,不是 0。
      bypassHeldDeclared: 0,
      bypassHeldDeclaredPaths: [],
      bypassHeldDeclaredReason: '合并未收口 ⇒ 旁路孤儿层本轮未判(该档不是 0)',
      layerSkips: [mergeSkipEntry(mh, '工作区存续自愈整轮(存续恢复/陈旧索引孤儿对齐)')],
      mergeInProgress: true,
    }
  }
  /**
   * 锁守卫(2026-11-07 立):**只在写盘档**生效。
   *
   * 立因:本函数的恢复动作(state A 的 `git restore`、reconcile 的 `update-index`)要写索引,
   * 而改造前这一档只有"撞锁后归因"、没有"动手前预探" —— 撞上 safe-commit 那 30–62s 的写窗口
   * 时整轮抛穿,连"这一轮没判"都留不下来(G-794 的同一失效形态)。判据与措辞照抄
   * alignDrifts:1550(probeWriteLock → probeIndexLock,非 absent 即整轮让路),结论走
   * layerSkips 带回:让路 ≠ 无事(§0.3),四档措辞由 skipFrom*Probe 统一给。
   *
   * 为什么 `dryRun` 档**不**让路(`--check` / `--dry-run`):这两档结构上进不到写循环
   * (findOrphanedDeletions 只读、reconcile 收 dryRun),锁既不会让它们失败,也不该让它们少判。
   * 这一格是既有契约、有牙:g794 的 T5 断言"dryRun 带锁不得报『本层跳过(锁被持有)』" ——
   * 用一把只会挡住写的锁去关掉一次纯读判定,等于把"没判"伪装成"让路"(§0.3 的同一错)。
   */
  const g = makeGit(repoRoot)
  if (!dryRun) {
    const wlEntry = probeWriteLock(repoRoot, g)
    if (wlEntry.state !== 'absent')
      return {
        restored: 0,
        held: 0,
        reconciled: 0,
        orphanIndex: 0,
        paths: [],
        intentLost: 0,
        intentLostPaths: [],
        intentExpired: 0,
        intentExpiredPaths: [],
        intentDeclared: 0,
        intentDeclaredPaths: [],
        noticeUndetermined: 0,
        noticeUndeterminedPaths: [],
        bypassHeldDeclared: 0,
        bypassHeldDeclaredPaths: [],
        bypassHeldDeclaredReason: '整轮让路(项目逻辑写锁在位)⇒ 旁路孤儿层本轮未判(该档不是 0)',
        layerSkips: [
          {
            layer: '工作区存续自愈整轮(存续恢复/陈旧索引孤儿对齐)',
            ...skipFromWriteProbe(wlEntry),
          },
        ],
      }
    const ilEntry = probeIndexLock(repoRoot, g)
    if (ilEntry.state !== 'absent')
      return {
        restored: 0,
        held: 0,
        reconciled: 0,
        orphanIndex: 0,
        paths: [],
        intentLost: 0,
        intentLostPaths: [],
        intentExpired: 0,
        intentExpiredPaths: [],
        intentDeclared: 0,
        intentDeclaredPaths: [],
        noticeUndetermined: 0,
        noticeUndeterminedPaths: [],
        bypassHeldDeclared: 0,
        bypassHeldDeclaredPaths: [],
        bypassHeldDeclaredReason: '整轮让路(index.lock 在位)⇒ 旁路孤儿层本轮未判(该档不是 0)',
        layerSkips: [
          {
            layer: '工作区存续自愈整轮(存续恢复/陈旧索引孤儿对齐)',
            ...skipFromProbe(ilEntry),
          },
        ],
      }
  }
  const { safe, held, orphanIndex, intentLost, intentExpired, intentDeclared, noticeUndetermined } =
    findOrphanedDeletions(repoRoot)
  const bypassHeld = readBypassHeldDeclared(repoRoot)
  const rec = reconcileStaleIndexOrphans(repoRoot, { dryRun })
  // 让路原因必须随返回值走:reconcile 跳过 ≠ 无事发生(G-794 —— 旧形状里这一层的跳过只剩
  // 一个 reconciled:0,读报告的人无从知道它是"被锁挡了"还是"本来就没有"。)
  const layerSkips = rec.lockSkip ? [{ layer: '陈旧索引孤儿对齐', ...rec.lockSkip }] : []
  // G-1018292:这一档不进 restored,也不进 paths(那是"已恢复"的清单),单列一个字段 ——
  // 折进 paths 会让读日志的人以为这些文件已回到盘上,而它们**恰恰没有**(那正是本票的事故)。
  const intentLostPaths = [...intentLost]
  const intentExpiredPaths = [...intentExpired]
  // 2026-11-04:已声明删除不进 restored/paths(它们恰恰不该回到盘上),单列一档逐条点名。
  const intentDeclaredPaths = [...intentDeclared]
  const noticeUndeterminedPaths = [...noticeUndetermined]
  // 旁路层(第四层)的"四判据成立但通知书在册"一档。**单列,不合进 intentDeclared**:
  // 两层判据不同(第一层=索引有/盘缺/未暂存,第四层=HEAD有blob/索引无/盘无/父树签名),
  // 合成一格会让人去第一层找一只在第四层被挡的文件。
  const bpDeclared = {
    bypassHeldDeclared: bypassHeld.count,
    bypassHeldDeclaredPaths: bypassHeld.paths,
    ...(bypassHeld.reason ? { bypassHeldDeclaredReason: bypassHeld.reason } : {}),
    // 只在真的降级时出现(常态不带这一键):引用面退回逐文件 `git show` ⇒ 本轮判据仍成立,
    // 但慢回小时级 —— 不点名的话,账面只剩"这一轮特别慢",没人知道下一步该修什么。
    ...(bypassHeld.degraded ? { bypassReferenceDegraded: bypassHeld.degraded } : {}),
  }
  if (!safe.length)
    return {
      restored: 0,
      held: held.length,
      reconciled: rec.reconciled,
      orphanIndex: orphanIndex.length,
      paths: [],
      intentLost: intentLostPaths.length,
      intentLostPaths,
      intentExpired: intentExpiredPaths.length,
      intentExpiredPaths,
      intentDeclared: intentDeclaredPaths.length,
      intentDeclaredPaths,
      noticeUndetermined: noticeUndeterminedPaths.length,
      noticeUndeterminedPaths,
      ...bpDeclared,
      layerSkips,
    }
  if (dryRun)
    return {
      restored: 0,
      held: held.length,
      reconciled: rec.reconciled,
      orphanIndex: orphanIndex.length,
      paths: safe,
      intentLost: intentLostPaths.length,
      intentLostPaths,
      intentExpired: intentExpiredPaths.length,
      intentExpiredPaths,
      intentDeclared: intentDeclaredPaths.length,
      intentDeclaredPaths,
      noticeUndetermined: noticeUndeterminedPaths.length,
      noticeUndeterminedPaths,
      ...bpDeclared,
      dryRun: true,
      layerSkips,
    }
  const { done, deferred, viaIndex } = restoreToHead(g, safe)
  // 2026-11-04:到期档不再回盘 ⇒ 这里没有"到期后要写回留痕"的动作了。
  // 旧实现会在落地成功后调 appendIntentExpiryLedger;现在 safe 里根本不含到期路径,
  // 那个调用只会是一条恒不命中的死路(留着会让人以为有一条在用的恢复通道)。
  return {
    restored: done.length,
    held: held.length,
    reconciled: rec.reconciled,
    paths: done,
    deferred,
    restoreDeferred: deferred.length,
    // 降级通道恢复了多少条必须单独可见:它说明这一刻索引锁被占着,而"restore 一路成功"的
    // 常态下这个数是 0。只报总数会让下一次读日志的人以为锁是通的。
    restoreViaIndex: viaIndex.length,
    orphanIndex: orphanIndex.length,
    // G-1018292:报数档(删除意图被共享索引清空摘掉标记 ⇒ 分不清是宿主误删还是有意删除,不代裁)。
    intentLost: intentLostPaths.length,
    intentLostPaths,
    // 2026-10-23 到期档。2026-11-04 起**只报数不回盘**(见 findOrphanedDeletions 的注释):
    // 因此这里报的是"账上到期仍缺"的全量清单,不再与 done 求交 —— 恒空会让整档静默消失。
    intentExpired: intentExpiredPaths.length,
    intentExpiredPaths,
    // 2026-11-04 已声明删除档:通知书在册(或台账坏档判不出)⇒ 不恢复,逐条点名。
    intentDeclared: intentDeclaredPaths.length,
    intentDeclaredPaths,
    noticeUndetermined: noticeUndeterminedPaths.length,
    noticeUndeterminedPaths,
    // 第四层:四判据成立但持有删除通知书(或台账坏档判不出)⇒ 不恢复。默认档只报数,
    // 恢复动作仍只在 --align-drift 第四层发生。
    ...bpDeclared,
    layerSkips,
    // 延后的原因不能只留一个数字:锁在位 / 疑似悬挂 / 此刻无锁(⇒ 前提复核不成立)是三种结论
    ...(deferred.length ? { lockStateAtReport: probeIndexLock(repoRoot, g) } : {}),
  }
}

/**
 * 自检夹具专用:把「工作区相对 HEAD 有差异」的那些路径的 mtime 一律回拨到活工作保护窗之外。
 *
 * 为什么必须有这一步(2026-10-23 现读十例红的**唯一**根因,不是器物坏):
 * 幻影漂移对齐自 `e5e01735b9` 起带一条**活工作保护窗**(`alignFreshGuardMs`,默认 600s):
 * 最近被写过的路径在 eligible 之前就被 `splitFreshWorktreePaths` 整条摘走,既不判也不写。
 * 而自检夹具里的"滞后副本"是 `writeFileSync` 刚写下的,mtime == now ⇒ 永远落在窗内,于是
 * ①写动作读成 `aligned:0`(⑥⑭c⑭d⑮b⑯b⑩⑮差分)、②判定根本不跑 ⇒ `windowLoss` 收集口为空,
 * 连"窗口用尽未判定"都点不出名(㉜b㉜c㉜d)。**护栏本身是对的,错的是夹具没造出护栏射程外的形态。**
 * 真实现场恰好相反:converge / 旁路落地留下的滞后文件必然是**旧的**(文件没被人碰过才会滞后),
 * 所以"陈旧"本来就是这些用例的前提,不是为了让断言变绿而放的口子。
 * 年龄 = `alignFreshGuardMs() * 2 + 60s`,与判据同源取数(§0.6,不在夹具里另抄一个 600):
 * 覆盖者把窗口调大照样落在窗外;窗口设 0(关闭)时回拨 60s 同样无害。
 * 盘上取不到的路径(删除形态)静默跳过 —— 那一格由既有判据自己处置,这里不替它做决定。
 * 第二参 `onlyPaths`:只回拨点名的路径,其余脏路径留在窗内。用在"这一轮只管这一个文件、
 * 不想让前面用例留下的滞后副本被这一轮顺路收走"的夹具上(⑩ 即此型)。
 */
function ageWorktreeDriftsForSelfTest(repoRoot, onlyPaths = null) {
  const ageMs = alignFreshGuardMs() * 2 + 60_000
  const t = (Date.now() - ageMs) / 1000
  const gg = makeGit(repoRoot)
  let paths = []
  try {
    paths = gg(['diff', '--name-only', 'HEAD', '--no-renames']).split('\n').filter(Boolean)
  } catch {
    return
  }
  if (onlyPaths) {
    const want = new Set(onlyPaths.map(normRepoPath))
    paths = paths.filter((p) => want.has(normRepoPath(p)))
  }
  for (const p of paths) {
    try {
      utimesSync(resolve(repoRoot, p), t, t)
    } catch {
      // 该路径此刻不在盘上(删除形态)⇒ 无 mtime 可回拨,交由判据的缺失分支处理
    }
  }
}

/**
 * 自检夹具专用:在指定的活工作保护窗档位下跑一次 fn,跑完原样还原环境变量。
 *
 * 为什么 ⑥b/⑥c 要自己钉窗口、而不是沿用进程环境:窗口档位是**环境事实**,而这两条断言判的
 * 就是这条窗口。沿用环境会让结论取决于调用方设没设 `IHUI_ALIGN_DRIFT_FRESH_GUARD_SEC`
 * (兄弟测试 `git-guardian-drift-align.test.mjs` 就常把它设成 0),那既不是器物坏也不是夹具坏,
 * 只是账面在随风飘 —— 档位由用例自己给,红绿才只跟判据走。还原走 `delete`,不把"本来没设"
 * 记成"设成空串"(后者会被 `alignFreshGuardMs` 读成默认档,与"关闭"是两回事)。
 */
function withFreshGuardSec(sec, fn) {
  const key = 'IHUI_ALIGN_DRIFT_FRESH_GUARD_SEC'
  const prev = process.env[key]
  process.env[key] = String(sec)
  try {
    return fn()
  } finally {
    if (prev === undefined) delete process.env[key]
    else process.env[key] = prev
  }
}

/** 独立临时仓演练:①外部删除必被识别并恢复 ②他人 `git rm --cached` 的删除绝不碰 */
function selfTestRun() {
  const tmp = mkScratch('wt-heal-drill-')
  const g = makeGit(tmp)
  // 登记侧走共用出口 scripts/lib/selftest-registrant.mjs(R-EXIST):thunk 族 + 消费循环求值。
  const { t: check, report } = makeRegistrar()
  try {
    g(['init', '-q', '--initial-branch=main'])
    g(['config', 'core.autocrlf', 'false'])
    g(['config', 'user.email', 't@t'])
    g(['config', 'user.name', 't'])
    writeFileSync(join(tmp, 'keep.ts'), 'v1\n')
    writeFileSync(join(tmp, 'sub-dir.ts'), 'v1\n')
    g(['add', '-A'])
    g(['commit', '-qm', 'A'])

    // ① 模拟宿主清理:只删工作区,索引不动
    rmSync(join(tmp, 'keep.ts'), { force: true })
    const f1 = findOrphanedDeletions(tmp)
    check('① 外部删除被识别为可恢复', f1.safe.includes('keep.ts') && !f1.held.includes('keep.ts'))
    const h1 = heal(tmp)
    check('② 恢复后文件回到工作区', h1.restored === 1 && existsSync(join(tmp, 'keep.ts')))

    // ③ 他人有意删除:同时暂存删除 ⇒ 不得恢复
    g(['rm', '-q', '--cached', 'sub-dir.ts'])
    rmSync(join(tmp, 'sub-dir.ts'), { force: true })
    const f2 = findOrphanedDeletions(tmp)
    check('③ 他人暂存的删除不被插手', !f2.safe.includes('sub-dir.ts'))
    heal(tmp)
    check('④ 恢复动作后该文件仍为删除态', !existsSync(join(tmp, 'sub-dir.ts')))

    // ⑤ 干净工作区 ⇒ 无事发生
    g(['commit', '-qm', 'B'])
    const h2 = heal(tmp)
    check('⑤ 无缺失时零动作', h2.restored === 0)

    // ⑥ 幻影漂移:工作区写回祖先版本(索引仍 == HEAD)⇒ 必须被对齐
    //    夹具先把这份"滞后副本"做成旧的(见 ageWorktreeDriftsForSelfTest 头注),
    //    否则它落在活工作保护窗内,本层按设计就不该动它 —— 那测的是护栏,不是漂移判据。
    writeFileSync(join(tmp, 'keep.ts'), 'v2\n')
    g(['commit', '-qam', 'C: v2'])
    writeFileSync(join(tmp, 'keep.ts'), 'v1\n') // == 提交 A 的版本,!= HEAD
    ageWorktreeDriftsForSelfTest(tmp)
    const d1 = alignDrifts(tmp)
    check(
      '⑥ 漂移被识别并对齐',
      d1.aligned === 1 && readFileSync(join(tmp, 'keep.ts'), 'utf8') === 'v2\n',
    )

    // ⑥b/⑥c 活工作保护窗自身的成对锁(2026-10-23 补:护栏装车后 10 例红,却**没有任何一条
    //     用例钉住这条护栏**,于是"夹具全部落在窗内"与"护栏生效"两面都读不出来)。
    //     ⑥b 窗内:落在墙钟窗里的真漂移(与 ⑥ 同一判据面)必须**不写且点名** ——
    //     摘掉 alignDrifts 里 splitFreshWorktreePaths 那一行,本条立刻红(aligned 会变成 1)。
    //     ⑥c 对照:同一现场把窗口设 0 ⇒ 必须被对齐 —— 摘掉护栏的"窗口"取值或把它
    //     写成恒跳过,本条立刻红。两条互为正反面,单留任何一条都不构成守住。
    //
    //     2026-10-29 补:⑥b 的 mtime 已不再取"刚写完那一刻",而取**提交时刻前 5 秒**。
    //     原因是新增的活工作二审(见 splitLiveRestorePaths)把"盘上那份晚于 HEAD 那一版被提交"
    //     单独拿走了 —— 而 ⑥b 原先的现场(提交之后才写)恰好落在二审射程里,于是 ⑥b 的
    //     aligned=0 会由二审造成而非墙钟窗造成,那两条断言就不再各自可归因。
    //     拨到提交时刻之前 5 秒之后:对墙钟窗而言它仍是"刚写过的"(now-mtime ≈ 5s ≪ 600s),
    //     对二审而言它是"旧的"(mtime < ct)⇒ 两个护栏各自射程内只剩自己。
    const keepCt = Number(g(['log', '-1', '--format=%ct', 'HEAD', '--', 'keep.ts']).trim())
    writeFileSync(join(tmp, 'keep.ts'), 'v1\n')
    const justBefore = new Date((keepCt - 5) * 1000)
    utimesSync(join(tmp, 'keep.ts'), justBefore, justBefore)
    const dFresh = withFreshGuardSec(ALIGN_FRESH_GUARD_DEFAULT_MS / 1000, () => alignDrifts(tmp))
    check(
      '⑥b 活工作保护窗:窗内的漂移不判不写,且逐条点名到 recentlySkipped',
      dFresh.aligned === 0 &&
        (dFresh.recentlySkipped || []).includes('keep.ts') &&
        readFileSync(join(tmp, 'keep.ts'), 'utf8') === 'v1\n',
    )
    // ⑥c 同一现场、同一判据面,只把窗口设 0 ⇒ 必须被对齐:
    //    这样 ⑥b 少做的那件事只能归因于窗口,不可能是"判据本身失明"。
    const dOff = withFreshGuardSec(0, () => alignDrifts(tmp))
    check(
      '⑥c 对照:窗口设 0 ⇒ 同一现场被对齐(⑥b 少做的那件事确由窗口造成)',
      dOff.aligned === 1 &&
        readFileSync(join(tmp, 'keep.ts'), 'utf8') === 'v2\n' &&
        (dOff.recentlySkipped || []).length === 0,
    )

    // ⑦ 真实未提交编辑 ⇒ 绝不覆盖
    writeFileSync(join(tmp, 'keep.ts'), 'v3 未提交的新工作\n')
    ageWorktreeDriftsForSelfTest(tmp)
    const d2 = alignDrifts(tmp)
    check(
      '⑦ 真编辑不被覆盖',
      d2.aligned === 0 && readFileSync(join(tmp, 'keep.ts'), 'utf8') === 'v3 未提交的新工作\n',
    )

    // ⑭ 拼合旧基线(取用行形态):整块从未作为整体提交过(整块通道看不见),
    //    但每一块逐字见于历史 ⇒ 复合通道判回潮并对齐。改动行一律写成真实的
    //    单行属性赋值(backgroundColor / color / borderColor),与 §4 取用形态同构。
    const P1 = Array.from({ length: 12 }, (_, i) => '  padA' + i + ': 0,').join('\n')
    const P2 = Array.from({ length: 12 }, (_, i) => '  padB' + i + ': 0,').join('\n')
    const mix = (x, y, z) =>
      'export const st = {\n  backgroundColor: tokens.brand.' +
      x +
      ',\n' +
      P1 +
      '\n  color: tokens.brand.' +
      y +
      ',\n' +
      P2 +
      '\n  borderColor: tokens.brand.' +
      z +
      ',\n}\n'
    writeFileSync(join(tmp, 'mix.ts'), mix('one', 'one', 'one'))
    g(['add', 'mix.ts'])
    g(['commit', '-qm', 'M1 one/one/one'])
    writeFileSync(join(tmp, 'mix.ts'), mix('two', 'one', 'one'))
    g(['commit', '-qam', 'M2 two/one/one'])
    writeFileSync(join(tmp, 'mix.ts'), mix('two', 'two', 'one'))
    g(['commit', '-qam', 'M3 two/two/one'])
    writeFileSync(join(tmp, 'mix.ts'), mix('two', 'two', 'two'))
    g(['commit', '-qam', 'M4(HEAD) two/two/two'])
    writeFileSync(join(tmp, 'mix.ts'), mix('one', 'one', 'two')) // 该组合从未整体提交过
    check(
      '⑭a 拼合态整块不等于任何祖先(整块通道失效)',
      analyze(tmp, ['mix.ts'], { source: 'worktree' }).length === 0,
    )
    check(
      '⑭b 取用行逐块可对上历史 ⇒ 判为回潮',
      compositeDriftPaths(tmp, ['mix.ts']).includes('mix.ts'),
    )
    ageWorktreeDriftsForSelfTest(tmp)
    const d14 = alignDrifts(tmp)
    check(
      '⑭c 对齐后工作区回到 HEAD',
      d14.composite === 1 && readFileSync(join(tmp, 'mix.ts'), 'utf8') === mix('two', 'two', 'two'),
    )
    check(
      '⑭d 覆盖前留了现场快照(护栏③)',
      d14.snapshots === 1 && existsSync(join(tmp, '.ihui-agent/tmp/worktree-align-snapshots')),
    )

    // ⑮ 单块回潮:本仓 8 个滞后文件的真实形态就是"一条取用行换回旧档名" ⇒ 不受块数限制
    writeFileSync(join(tmp, 'mix.ts'), mix('one', 'two', 'two'))
    check('⑮ 单块取用行回潮同样判拼合', compositeDriftPaths(tmp, ['mix.ts']).includes('mix.ts'))
    ageWorktreeDriftsForSelfTest(tmp)
    alignDrifts(tmp)
    check(
      '⑮b 已复位到 HEAD',
      readFileSync(join(tmp, 'mix.ts'), 'utf8') === mix('two', 'two', 'two'),
    )

    // ⑯ 逻辑行被改回旧写法(逐字见于历史,但不是取用行)⇒ 形状护栏不认领本通道;
    //    该文件整块恰等于 M5,故由**既有整块通道**收口 —— 两条通道的分工在这里钉死。
    const lg = (v) => 'export function run() {\n' + P1 + '\n  return ' + v + '\n}\n'
    writeFileSync(join(tmp, 'mix2.ts'), lg('a1'))
    g(['add', 'mix2.ts'])
    g(['commit', '-qm', 'M5 mix2=a1'])
    writeFileSync(join(tmp, 'mix2.ts'), lg('a2'))
    g(['commit', '-qam', 'M6(HEAD) mix2=a2'])
    writeFileSync(join(tmp, 'mix2.ts'), lg('a1'))
    check('⑯ 非取用行 ⇒ 本通道不认领(护栏①)', compositeDriftPaths(tmp, ['mix2.ts']).length === 0)
    ageWorktreeDriftsForSelfTest(tmp)
    const d16 = alignDrifts(tmp)
    check(
      '⑯b 整块等于祖先 ⇒ 由既有整块通道收口(composite=0/aligned=1)',
      d16.composite === 0 && d16.aligned === 1,
    )

    // ⑰ 取用行形态、但该写法从未出现在任何历史版本 ⇒ 判据②挡下
    writeFileSync(join(tmp, 'mix.ts'), mix('zz9', 'two', 'two'))
    check('⑰ 未见过的取用行 ⇒ 不判拼合(护栏②)', compositeDriftPaths(tmp, ['mix.ts']).length === 0)
    ageWorktreeDriftsForSelfTest(tmp)
    alignDrifts(tmp)
    check(
      '⑰b 该文件未被覆盖',
      readFileSync(join(tmp, 'mix.ts'), 'utf8') === mix('zz9', 'two', 'two'),
    )

    // ⑱ 删掉整段尾巴:git 会把删除并进相邻改动块,"只删不增"的 hunk 判据单独用会漏 —— 靠形状护栏兜住
    const cut = mix('one', 'one', 'two').replace(P2 + '\n', '')
    writeFileSync(join(tmp, 'mix.ts'), cut)
    check('⑱ 含非取用行的删除 ⇒ 不判拼合', compositeDriftPaths(tmp, ['mix.ts']).length === 0)
    ageWorktreeDriftsForSelfTest(tmp)
    alignDrifts(tmp)
    check('⑱b 删除现场保留', readFileSync(join(tmp, 'mix.ts'), 'utf8') === cut)
    g(['restore', '--source=HEAD', '--worktree', '--', 'mix.ts'])

    // ⑲ 纯重排(同一批行只是换位置)⇒ 护栏③不认领:写回 HEAD 只会和 lint-staged 的格式化器互踩
    //    (实测本仓这种"假滞后"184 个文件,若不排除会让守护与格式化器永久对打)
    const headTxt = mix('two', 'two', 'two')
    const hl = headTxt.replace(/\n$/, '').split('\n')
    const reorderTxt = [hl[0], ...hl.slice(2), hl[1], hl[hl.length - 1]].join('\n') + '\n'
    writeFileSync(join(tmp, 'mix.ts'), reorderTxt)
    check('⑲ 纯重排 ⇒ 本通道不认领(护栏③)', compositeDriftPaths(tmp, ['mix.ts']).length === 0)
    ageWorktreeDriftsForSelfTest(tmp)
    alignDrifts(tmp)
    check('⑲b 重排现场保留', readFileSync(join(tmp, 'mix.ts'), 'utf8') === reorderTxt)
    g(['restore', '--source=HEAD', '--worktree', '--', 'mix.ts'])

    // ⑳ 一次 git 写锁竞争不得让整轮自愈崩掉:失败批次只记账、延到下一 tick(实测本会话就撞上过)
    const boom = () => {
      throw new Error('index.lock: File exists')
    }
    const r20 = restoreToHead(boom, ['a.ts', 'b.ts'])
    check('⑳ 锁竞争降级为延后而非抛出', r20.done.length === 0 && r20.deferred.length === 2)
    const r20b = restoreToHead(boom, [])
    check('⑳b 空清单不产生假延后', r20b.done.length === 0 && r20b.deferred.length === 0)
    /**
     * ㉑ 源码级反向锁:打印"✅ …存续正常"的那个分支必须把 deferred 一起判掉。
     * 2026-09-26 实测缺陷就是这条:10 个跟踪文件因 native index.lock 长期被占而全部延后,
     * 而普通档照样回一句"存续正常"。这类失效无法用行为断言长期守住(要造真锁竞争),
     * 但"判据的分支条件里有没有 deferred"是形状,形状锁不会被重构悄悄改掉。
     */
    const selfSrc = readFileSync(fileURLToPath(import.meta.url), 'utf8')
    const allClear = selfSrc.match(
      /if \(([^)]*?)\) \{\s*\n\s*console\.log\('✅ 工作区已跟踪文件存续正常'/,
    )
    check(
      '㉑ "存续正常"判据必须含 deferred 守卫(反向锁:延后≠正常)',
      !!allClear && /deferred/.test(allClear[1]),
    )
    check(
      '㉑b 延后必须有名册与出口(不得只报数不指路)',
      selfSrc.includes('本轮未恢复') && selfSrc.includes('cat-file blob HEAD:'),
    )
    /**
     * ㉘ 真锁竞争下降级通道必须真把文件写回来(2026-09-29 的根因修复)。
     * 立因:「失败就延到下一 tick」在锁被**长期**持有时等于永不恢复 —— 实测本仓 22 个
     * 被宿主删掉的跟踪文件连跑 6 轮守护全部 deferred,线上构建因此一次落后 102 个提交,
     * 而账面只多一行"⚠️ 本轮未恢复"。这里造一份真实 `.git/index.lock`(不是模拟抛错:
     * 模拟只能证明"不崩",证明不了"仍能恢复"),然后要求 restore 那条路确实失败、
     * 降级那条路确实把内容写回。用独立小仓,理由同 ⑭⑮:累积的索引状态会让判据互踩。
     * ㉘b 是同一条判据的反面:索引 blob 已不等于 HEAD(别人刚暂存)时降级通道**不得**动手,
     * 否则它写出去的是别人的在飞内容,那比不修更糟。
     */
    {
      const t5 = mkScratch('wt-heal-lock-')
      try {
        const q = makeGit(t5)
        q(['init', '-q', '--initial-branch=main'])
        q(['config', 'user.email', 't@t'])
        q(['config', 'user.name', 't'])
        q(['config', 'core.autocrlf', 'false'])
        writeFileSync(join(t5, 'fall.ts'), 'fall-back\n')
        writeFileSync(join(t5, 'other.ts'), 'head\n')
        q(['add', '-A'])
        q(['commit', '-qm', 'root'])
        writeFileSync(join(t5, 'other.ts'), 'staged-by-someone-else\n')
        q(['add', 'other.ts']) // 索引 != HEAD
        writeFileSync(join(t5, '.git', 'index.lock'), '') // 并发会话持锁
        rmSync(join(t5, 'fall.ts'), { force: true })
        rmSync(join(t5, 'other.ts'), { force: true })
        const r22 = restoreToHead(q, ['fall.ts', 'other.ts'])
        check(
          '㉘ 索引锁在位时降级通道仍恢复(index==HEAD 那一条)',
          existsSync(join(t5, 'fall.ts')) &&
            readFileSync(join(t5, 'fall.ts'), 'utf8') === 'fall-back\n',
        )
        check(
          '㉘b 索引已偏离 HEAD 的那条不得被降级通道写回(protect 他人在飞)',
          !existsSync(join(t5, 'other.ts')) && r22.deferred.includes('other.ts'),
        )
        check('㉘c 降级数量必须单独如实上报(不得与正常通道混计)', r22.viaIndex.length === 1)
        rmSync(join(t5, '.git', 'index.lock'), { force: true })
      } finally {
        rmScratch(t5)
      }
    }
    // ⑧ 暂存后工作区又有新改动(判据③不成立)⇒ 绝不刷新、绝不对齐(protect 现场)
    writeFileSync(join(tmp, 'keep.ts'), 'v1\n')
    g(['add', 'keep.ts']) // index = v1(祖先版本)
    writeFileSync(join(tmp, 'keep.ts'), 'v4 暂存后又改了\n') // worktree != index ⇒ 有现场
    const r0 = refreshStaleIndex(tmp)
    check('⑧ 暂存后又有改动 ⇒ 不刷新', r0.refreshed === 0)
    ageWorktreeDriftsForSelfTest(tmp)
    alignDrifts(tmp)
    check(
      '⑧b 该文件工作区改动未被覆盖',
      readFileSync(join(tmp, 'keep.ts'), 'utf8') === 'v4 暂存后又改了\n',
    )
    g(['restore', '--staged', '--worktree', '--', 'keep.ts'])

    // ⑧′ 第二条通道(②′):索引内容**逐行是 HEAD 的子集**但不是任何历史版本(拼合旧档),
    //     而工作树另有现场 ⇒ ①②③ 挡下、②′ 放行。刷的只是索引,盘上那行新写必须一字不动。
    writeFileSync(join(tmp, 'sub.ts'), 'k1\n')
    g(['add', 'sub.ts'])
    g(['commit', '-qm', 'S1 k1'])
    writeFileSync(join(tmp, 'sub.ts'), 'k1\nk2\nk3\n')
    g(['commit', '-qam', 'S2(HEAD) k1/k2/k3'])
    const subBlob = g(['hash-object', '-w', '--stdin'], { input: 'k1\nk3\n' }) // 从未整体提交过 ⇒ ② 挡下
    g(['update-index', '--cacheinfo', `100644,${subBlob.trim()},sub.ts`])
    writeFileSync(join(tmp, 'sub.ts'), 'k1\nk2\nk3\nX 别人正在写的一行\n')
    const rSub = refreshStaleIndex(tmp)
    check(
      '⑧′ 索引是 HEAD 的行子集(非祖先版本)而工作树有现场 ⇒ 走 ②′ 刷新,且不动盘上内容',
      rSub.refreshed === 1 &&
        rSub.subsetRefreshed === 1 &&
        rSub.paths.join() === 'sub.ts' &&
        g(['ls-files', '-s', '--', 'sub.ts']).split(/\s+/)[1] ===
          g(['rev-parse', 'HEAD:sub.ts']).trim() &&
        readFileSync(join(tmp, 'sub.ts'), 'utf8') === 'k1\nk2\nk3\nX 别人正在写的一行\n',
    )
    // ⑧″ 反向对照:索引里有**一行 HEAD 没有**(= 别人真暂存的新工作)⇒ 两条通道都不许动
    writeFileSync(join(tmp, 'sub2.ts'), 'c1\nc2\n')
    g(['add', 'sub2.ts'])
    g(['commit', '-qm', 'T1 c1/c2'])
    const newWork = g(['hash-object', '-w', '--stdin'], { input: 'c1\nc2\n别人新加的字段\n' })
    g(['update-index', '--cacheinfo', `100644,${newWork.trim()},sub2.ts`])
    writeFileSync(join(tmp, 'sub2.ts'), 'c1\nc2\n别人新加的字段\n再改一行\n')
    const rKeep = refreshStaleIndex(tmp)
    check(
      '⑧″ 索引含 HEAD 没有的行 ⇒ held(新通道不得把"真新暂存"读成无损)',
      !rKeep.subsetPaths.includes('sub2.ts') &&
        !rKeep.paths.includes('sub2.ts') &&
        g(['ls-files', '-s', '--', 'sub2.ts']).split(/\s+/)[1] === newWork.trim() &&
        readFileSync(join(tmp, 'sub2.ts'), 'utf8') === 'c1\nc2\n别人新加的字段\n再改一行\n',
    )
    // ⑧‖ 删除护栏:暂存删除在多重集判据里"天然无损"(索引里没有该行),但它**可以**是有意的
    //    `git rm` ⇒ 新通道必须完全不碰删除路径(AGENTS §7 删除安全)。
    g(['rm', '-q', '--cached', '--', 'sub.ts'])
    const rDel = refreshStaleIndex(tmp)
    check(
      '⑧‖ 暂存删除永不走 ②′(删除可能是有意意图,不是"没有行")',
      !rDel.paths.includes('sub.ts') && !rDel.subsetPaths.includes('sub.ts'),
    )
    g([
      'update-index',
      '--add',
      '--cacheinfo',
      `100644,${g(['rev-parse', 'HEAD:sub.ts']).trim()},sub.ts`,
    ])
    writeFileSync(join(tmp, 'sub.ts'), 'k1\nk2\nk3\n')
    writeFileSync(join(tmp, 'sub2.ts'), 'c1\nc2\n')
    g(['add', 'sub2.ts']) // 复位到 HEAD 形态即止(不额外造提交,`commit -a` 在无差异时会直接失败)

    // ⑨ 落后索引(CAS/converge 只推进 HEAD 的后遗症)⇒ 逐路径刷新,并随之对齐工作区
    writeFileSync(join(tmp, 'keep.ts'), 'v9\n')
    g(['commit', '-qam', 'D: v9'])
    writeFileSync(join(tmp, 'keep.ts'), 'v2\n')
    g(['add', 'keep.ts']) // index==v2(祖先版本)、worktree==v2 ⇒ 典型"HEAD 前移而索引留在原地"
    const r1 = refreshStaleIndex(tmp)
    check('⑨ 落后索引被逐路径刷新', r1.refreshed === 1)
    // 只把 keep.ts 做成旧的:本条只管"刷新之后工作区随之对齐",不该顺路把 ⑧′/⑧″
    // 留在盘上的在飞现场也收走(它们各自另有断言)。
    ageWorktreeDriftsForSelfTest(tmp, ['keep.ts'])
    alignDrifts(tmp)
    check('⑩ 刷新后工作区随之对齐到 HEAD', readFileSync(join(tmp, 'keep.ts'), 'utf8') === 'v9\n')

    // ⑫ 旁路提交(commit-tree + update-ref)后的真实残留形态:HEAD 与工作区都已前进,
    //    **只有索引停在祖先版本**(本仓 2026-09-23 实测 4 个路径即此态,原判据③漏掉它)。
    writeFileSync(join(tmp, 'keep.ts'), 'v11\n')
    g(['commit', '-qam', 'E: v11'])
    const ancestorBlob = g(['rev-parse', 'HEAD~1:keep.ts']).trim()
    g(['update-index', '--cacheinfo', `100644,${ancestorBlob},keep.ts`]) // 人为把 index 退回祖先版本
    const r1b = refreshStaleIndex(tmp)
    const indexAfter = g(['ls-files', '-s', '--', 'keep.ts']).split(/\s+/)[1]
    check(
      '⑫ 工作区==HEAD 而索引停在祖先版本 ⇒ 刷新 index 且不动工作区',
      r1b.refreshed === 1 &&
        indexAfter === g(['rev-parse', 'HEAD:keep.ts']).trim() &&
        readFileSync(join(tmp, 'keep.ts'), 'utf8') === 'v11\n',
    )

    // ⑴ HEAD 有、索引与磁盘都没有(旁路提交把路径加进 HEAD 却不动共享索引,或有意 git rm)
    //    ⇒ 默认恢复档必须**报数**(本仓 5 个测试文件因此静默加载失败),但 heal 不自动恢复;
    //    第四层(restoreBypassOrphans,仅 --align-drift)用父树签名把两种成因分开后才动手 ——
    //    本例的 orphan.ts 是"HEAD tip 新增"(父树没有它),在第四层会被判为旁路签名并恢复,
    //    这正是 ㉖(老文件的完整 git rm ⇒ 不修)成对的另一侧。
    writeFileSync(join(tmp, 'orphan.ts'), 'export const orphan = 1' + String.fromCharCode(10))
    g(['add', 'orphan.ts'])
    g(['commit', '-qm', 'G: 新增 orphan.ts'])
    g(['rm', '--cached', '-q', 'orphan.ts'])
    rmSync(join(tmp, 'orphan.ts'), { force: true })
    const o1 = findOrphanedDeletions(tmp)
    check('⑴ 索引孤儿被如实报数', o1.orphanIndex.includes('orphan.ts'))
    check(
      '⑴b 索引孤儿绝不自动恢复',
      !o1.safe.includes('orphan.ts') && !existsSync(join(tmp, 'orphan.ts')),
    )
    // ⑬ 暂存删除(工作区根本没有该文件)不得把刷新整条打崩
    //     —— hash-object --stdin-paths 遇到缺失文件会 fatal 退出,曾使本自愈每轮必崩。
    writeFileSync(join(tmp, 'gone.ts'), 'to be deleted\n')
    g(['add', 'gone.ts'])
    g(['commit', '-qm', 'F: 新增 gone.ts'])
    g(['rm', '-q', 'gone.ts']) // 索引=删除态,工作区无文件
    // ⑭⑮ 旁路提交新增文件的残留形态 —— 用**独立小仓**造现场,不复用上面 17 例累积的索引状态
    //     (第一版复用同一仓库时,祖先树判据被前序用例留下的改动污染,⑭b 恒红 ⇒ 假故障)。
    {
      const t3 = mkScratch('wt-heal-idx-')
      const q = makeGit(t3)
      q(['init', '-q', '--initial-branch=main'])
      q(['config', 'user.email', 't@t'])
      q(['config', 'user.name', 't'])
      writeFileSync(join(t3, 'a.ts'), 'a1\n')
      q(['add', '-A'])
      q(['commit', '-qm', 'root'])
      // 旁路提交的**同形现场**:该路径 HEAD 有、索引无、磁盘也没有。
      // 旧写法是 `hash-object -w --stdin` + `mktree` + `commit-tree` + `update-ref` 四连
      // (前两条要喂 stdin,而共用层刻意不接 stdin —— 它在层里会变成"读到空输入、静默生成
      // 空树"那一类假结论)。改用真实命令造出**逐字相同的终态**(HEAD 多一个路径、索引停在
      // 它的祖先树、磁盘没有该文件),既不再需要门内自拼派生,⑭ 的牙齿也没变松:
      // `existsSync` 在 restore 之前仍是 false —— 因为写完就先删掉。
      writeFileSync(join(t3, 'born-by-bypass.ts'), 'born by commit-tree\n')
      q(['add', 'born-by-bypass.ts'])
      q(['commit', '-qm', 'bypass: HEAD 里多一个路径(索引随后退回祖先树)'])
      rmSync(join(t3, 'born-by-bypass.ts'), { force: true })
      q(['read-tree', 'HEAD~1']) // 索引原地停在旁路提交之前 ⇒ 与 commit-tree+update-ref 同形
      const rec = reconcileStaleIndexOrphans(t3)
      check(
        '⑭ 旁路新增文件以"暂存删除"形态被识别并回写(reason=' + rec.reason + ')',
        rec.reconciled === 1 &&
          rec.paths.includes('born-by-bypass.ts') &&
          existsSync(join(t3, 'born-by-bypass.ts')),
      )
      q(['rm', '-q', '--cached', 'a.ts']) // 这次是**有意**删除:索引不再是任何祖先树
      rmSync(join(t3, 'a.ts'), { force: true })
      const rec2 = reconcileStaleIndexOrphans(t3, { dryRun: true })
      check(
        '⑮ 有意 rm --cached(索引非祖先树)绝不插手',
        rec2.reconciled === 0 && /不碰/.test(rec2.reason),
      )
      rmScratch(t3)
    }

    // ㉒–㉗ 第四层(旁路提交孤儿路径恢复,2026-09-26)—— 全部用独立小仓,理由同 ⑭⑮:
    //     父树签名判据对累积的索引状态敏感,复用主演练仓必然互踩。
    {
      const t4 = mkScratch('wt-heal-bypass-')
      try {
        const q = makeGit(t4)
        q(['init', '-q', '--initial-branch=main'])
        q(['config', 'user.email', 't@t'])
        q(['config', 'user.name', 't'])
        q(['config', 'core.autocrlf', 'false'])
        writeFileSync(join(t4, 'a.ts'), 'a1\n')
        writeFileSync(join(t4, 'old.ts'), 'old content\n')
        q(['add', '-A'])
        q(['commit', '-qm', 'base'])
        // ㉒ 旁路提交推进 HEAD 后的典型残留:HEAD 有 born.ts、索引停在父树、磁盘也没有
        writeFileSync(join(t4, 'born.ts'), 'born by commit-tree\n')
        q(['add', 'born.ts'])
        q(['commit', '-qm', 'advance: HEAD 多一个 born.ts'])
        rmSync(join(t4, 'born.ts'), { force: true })
        q(['read-tree', 'HEAD~1']) // 索引停在旁路提交之前 ⇒ 与 commit-tree+update-ref 同形
        const b1 = restoreBypassOrphans(t4)
        check(
          '㉒ 四判据齐备 ⇒ 索引+工作树同时恢复(checkout 语义,恢复后 status 干净)',
          b1.restored === 1 &&
            b1.paths.includes('born.ts') &&
            existsSync(join(t4, 'born.ts')) &&
            readFileSync(join(t4, 'born.ts'), 'utf8') === 'born by commit-tree\n' &&
            q(['ls-files', '-s', '--', 'born.ts']).trim() !== '' &&
            q(['status', '--porcelain']).trim() === '',
        )
        // ㉓ 幂等:第二次跑必须 no-op
        const b2 = restoreBypassOrphans(t4)
        check('㉓ 第二次跑幂等 no-op', b2.restored === 0 && b2.paths.length === 0)
        // ㉔ 反向回归锁:同型路径只要**磁盘存在文件**(git rm --cached 那一型)就一律不碰 ——
        //     这一例真拦住,判据就不能被简化成"看盘上没有就补"(任务书点名的失效方向)
        writeFileSync(join(t4, 'kept.ts'), 'export const v = 1\n')
        q(['add', 'kept.ts'])
        q(['commit', '-qm', 'add kept.ts'])
        q(['rm', '-q', '--cached', 'kept.ts'])
        writeFileSync(join(t4, 'kept.ts'), '别人正在写的现场\n')
        const b3 = restoreBypassOrphans(t4)
        check(
          '㉔ 盘上有副本 ⇒ 计数不碰,且现场内容一字不改',
          b3.restored === 0 &&
            b3.heldOnDisk === 1 &&
            readFileSync(join(t4, 'kept.ts'), 'utf8') === '别人正在写的现场\n',
        )
        // ㉕ 索引里有该路径(仅工作树缺失 ` D`)⇒ 本层不判,边界交给第一层
        rmSync(join(t4, 'a.ts'), { force: true })
        const b4 = restoreBypassOrphans(t4)
        check(
          '㉕ 索引里有该路径 ⇒ 本层不碰(边界:第一层负责)',
          b4.restored === 0 && !b4.paths.includes('a.ts') && !existsSync(join(t4, 'a.ts')),
        )
        // ㉖ 他人对**老文件**做完整 git rm 等待提交:该路径存在于每个父树 ⇒ 判据④不成立 ⇒ 只报数不修
        q(['rm', '-q', 'old.ts']) // 索引与磁盘一起删 —— 与旁路残留在单路径面上同形,靠父树签名分开
        const b5 = restoreBypassOrphans(t4)
        check(
          '㉖ 老文件的完整 git rm ⇒ 父树签名分判为分不清,只报数不修',
          b5.restored === 0 &&
            b5.heldUnproven === 1 &&
            b5.unprovenPaths.includes('old.ts') &&
            !existsSync(join(t4, 'old.ts')),
        )
      } finally {
        rmScratch(t4)
      }
    }
    // ㉗ 事故真实形态(converge 合并:路径来自**第二父**,第一父没有)+ 装车证明 ——
    //    走 alignDrifts(converge 成功出口调的就是它)而不是直调本层函数,防"函数在、自检过,
    //    但 alignDrifts 没接线"那一型(守门 70/76/81/102 同型盲区)。
    {
      const t5 = mkScratch('wt-heal-merge-')
      try {
        const q = makeGit(t5)
        q(['init', '-q', '--initial-branch=main'])
        q(['config', 'user.email', 't@t'])
        q(['config', 'user.name', 't'])
        q(['config', 'core.autocrlf', 'false'])
        writeFileSync(join(t5, 'a.ts'), 'a1\n')
        q(['add', '-A'])
        q(['commit', '-qm', 'root'])
        q(['checkout', '-q', '-b', 'feature'])
        writeFileSync(join(t5, 'fborn.ts'), 'from remote\n')
        q(['add', 'fborn.ts'])
        q(['commit', '-qm', 'feature: 新增 fborn.ts'])
        q(['checkout', '-q', 'main'])
        writeFileSync(join(t5, 'a.ts'), 'a2\n')
        q(['commit', '-qam', 'main 前进'])
        q(['merge', '-q', '--no-ff', 'feature', '-m', 'merge']) // HEAD 两父:HEAD^1 无 fborn、HEAD^2 有
        rmSync(join(t5, 'fborn.ts'), { force: true })
        q(['read-tree', 'HEAD^1']) // 索引停在收敛前位置 ⇒ 与 commit-tree+update-ref 同形
        const m1 = alignDrifts(t5)
        check(
          '㉗ 合并形态(路径来自第二父)经 alignDrifts 装车被恢复',
          m1.bypassRestored === 1 &&
            m1.bypassPaths.includes('fborn.ts') &&
            existsSync(join(t5, 'fborn.ts')),
        )
      } finally {
        rmScratch(t5)
      }
    }

    /* ------------------------------------------------------------------ *
     * ㉞ 合并未收口(MERGE_HEAD 在)⇒ 各写索引层不得把「对侧已提交内容」打回 HEAD
     *    (2026-10-12 立。实测真因:g-814406 合并暂存项两次被打回 HEAD 旧版 ——
     *    该 blob 恰好是我方祖先里的历史版本 + 工作区无现场,refreshStaleIndex 三条
     *    判据全中。历轮「合并过程索引更新丢失」的真相是判据缺合并感知,不是写入抖动。)
     *    A/B 对照:同一形态没有 MERGE_HEAD 时必须照旧刷新 —— 证明这不是"永远不刷"。
     * ------------------------------------------------------------------ */
    {
      // 对照组(无合并):c0 a.ts=old → c1 a.ts=v1(HEAD);把 c0 的版本暂存进来 ⇒
      // 落后索引形态(索引=历史版本 + 工作区==索引),必须被刷新回 HEAD 形态。
      const tc = mkScratch('wt-heal-mguard-ctl-')
      try {
        const q = makeGit(tc)
        q(['init', '-q', '--initial-branch=main'])
        q(['config', 'user.email', 't@t'])
        q(['config', 'user.name', 't'])
        q(['config', 'core.autocrlf', 'false'])
        writeFileSync(join(tc, 'a.ts'), 'old\n')
        q(['add', '-A'])
        q(['commit', '-qm', 'c0: a.ts=old(将成历史版本)'])
        writeFileSync(join(tc, 'a.ts'), 'v1\n')
        q(['commit', '-qam', 'c1: a.ts=v1(HEAD)'])
        q(['checkout', '-q', 'HEAD~1', '--', 'a.ts']) // 暂存 old + 工作树 old
        const r0 = alignDrifts(tc)
        const idxCtl = q(['ls-files', '-s', 'a.ts']).trim().split(/\s+/)[1]
        const headCtl = q(['rev-parse', 'HEAD:a.ts']).trim()
        check(
          '㉞-A 对照(无 MERGE_HEAD):历史版本暂存项照旧被刷新回 HEAD',
          r0.refreshed === 1 && idxCtl === headCtl,
        )
      } finally {
        rmScratch(tc)
      }
    }
    {
      // 实验组(合并中):c0 old → c1 v1 → feature 把 a.ts 改回 old(对侧真改)、main 只动 b.ts
      // ⇒ 自动合并结果 a.ts=old(恰好是 HEAD 祖先 c0 的 blob)—— 与 2026-10-12 真案同形。
      const t7 = mkScratch('wt-heal-mguard-')
      try {
        const q = makeGit(t7)
        q(['init', '-q', '--initial-branch=main'])
        q(['config', 'user.email', 't@t'])
        q(['config', 'user.name', 't'])
        q(['config', 'core.autocrlf', 'false'])
        writeFileSync(join(t7, 'a.ts'), 'old\n')
        writeFileSync(join(t7, 'b.ts'), 'b0\n')
        q(['add', '-A'])
        q(['commit', '-qm', 'c0: a.ts=old,b.ts=b0'])
        const c0 = q(['rev-parse', 'HEAD']).trim()
        const oldBlob = q(['rev-parse', `${c0}:a.ts`]).trim()
        writeFileSync(join(t7, 'a.ts'), 'v1\n')
        q(['commit', '-qam', 'c1: a.ts=v1(合并 base)'])
        q(['checkout', '-q', '-b', 'feature'])
        writeFileSync(join(t7, 'a.ts'), 'old\n') // 对侧把 a.ts 改回 c0 的内容(真改动)
        q(['commit', '-qam', 'feature: a.ts=old'])
        q(['checkout', '-q', 'main'])
        writeFileSync(join(t7, 'b.ts'), 'b1\n')
        q(['commit', '-qam', 'c2: b.ts=b1(HEAD,a.ts 保持 v1)'])
        q(['merge', '--no-commit', '--no-ff', 'feature', '-m', 'merge']) // 不收口 ⇒ MERGE_HEAD 在
        // 合并态事实核对(否则后面断言失去意义):MERGE_HEAD 在、索引 a.ts = c0 的历史 blob
        const mhOk = probeMergeHead(t7).inProgress
        const idxBefore = q(['ls-files', '-s', 'a.ts']).trim().split(/\s+/)[1]
        check('㉞-B 前提:合并未收口且暂存项确为历史版本 blob', mhOk && idxBefore === oldBlob)
        const r1 = alignDrifts(t7)
        const h1 = heal(t7)
        const idxAfter = q(['ls-files', '-s', 'a.ts']).trim().split(/\s+/)[1]
        const wt = readFileSync(join(t7, 'a.ts'), 'utf8')
        check(
          '㉞-B 合并中:alignDrifts 整轮不写(mergeInProgress + refreshed=0 + aligned=0)',
          r1.mergeInProgress === true && r1.refreshed === 0 && r1.aligned === 0,
        )
        check(
          '㉞-B 合并中:heal 整轮不写(mergeInProgress + restored=0)',
          h1.mergeInProgress === true && h1.restored === 0,
        )
        check(
          '㉞-B 合并中:暂存项未被刷新回 HEAD、工作树未被对齐(内容与索引都保持合并结果)',
          idxAfter === oldBlob && wt === 'old\n',
        )
      } finally {
        rmScratch(t7)
      }
    }

    /* ------------------------------------------------------------------ *
     * ㊺ 落地欠回写层(2026-10-14 立)—— 活文档的索引停在"旁路落地前像"时,机器必须自己认领。
     *   立因实测:22:45:55 那枚 `union-converge --apply` 落地后,PROJECT_PLAN.md 的索引与工作区
     *   停在 HEAD^1 的逐字节版本(留痕 landed=25d1b148c1 / headBefore=b9b41997a6 / declaredFiles
     *   含该路径),而 `ALIGN_EXEMPT_PATHS` 把这一格从 `refreshStaleIndex` 整体摘除 ⇒ 悬留没人负责,
     *   直到机主亲自问出"怎么还有暂存更改没提交"。一次不带 pathspec 的普通提交会把合并成果写回
     *   旧态(守门 84 判红),而 `git merge --ff-only` 会被这条脏索引挡下 ⇒ 停部署。
     *   五组断律:①正控必须经 alignDrifts 装车命中 ②**本层绝不写工作树**(19339 行事故的成因)
     *   ③工作区有现场必须不碰 ④前像对不上必须不碰 ⑤无留痕必须判"未判定"而非 0(§0.3)。
     *   ㊺-D 是变异对照:同一形态只跑既有那一层 ⇒ 读数必须归零,证明起作用的是新层而不是老代码。
     * ------------------------------------------------------------------ */
      const buildDebtRepo = (tag) => {
        const t = mkScratch(tag)
        const q = makeGit(t)
        q(['init', '-q', '--initial-branch=main'])
        q(['config', 'user.email', 't@t'])
        q(['config', 'user.name', 't'])
        q(['config', 'core.autocrlf', 'false'])
        writeFileSync(join(t, 'PROJECT_PLAN.md'), 'line-old\n')
        q(['add', '-A'])
        q(['commit', '-qm', 'c0 落地前像'])
        const headBefore = q(['rev-parse', 'HEAD']).trim()
        writeFileSync(join(t, 'PROJECT_PLAN.md'), 'line-old\nline-merged\n')
        q(['commit', '-qam', 'c1 合并成果(HEAD)'])
        const landed = q(['rev-parse', 'HEAD']).trim()
        // 悬留形态:索引 + 工作树双双退回 c0(与 commit-tree+update-ref 只推进 HEAD 同形)
        q(['checkout', '-q', 'HEAD~1', '--', 'PROJECT_PLAN.md'])
        return { t, q, headBefore, landed }
      }
      const writeLandingRecord = (t, rec) => {
        writeFileSync(
          ledgerPath(t),
          `${JSON.stringify({
            ts: new Date().toISOString(),
            kind: BYPASS_KIND,
            landedSha: rec.landed,
            headBefore: rec.headBefore,
            declaredFiles: rec.declared,
            source: 'unit-fixture union-converge --apply',
          })}\n`,
          { flag: 'a' },
        )
      }
      const idxBlobOf = (q) => q(['ls-files', '-s', 'PROJECT_PLAN.md']).trim().split(/\s+/)[1]
    {
      const a = buildDebtRepo('wt-heal-debt-a-')
      try {
        mkdirSync(join(a.t, '.ihui-agent', 'state'), { recursive: true })
        writeLandingRecord(a.t, { landed: a.landed, headBefore: a.headBefore, declared: ['PROJECT_PLAN.md'] })
        const headBlob = a.q(['rev-parse', 'HEAD:PROJECT_PLAN.md']).trim()
        const oldBlob = a.q(['rev-parse', 'HEAD~1:PROJECT_PLAN.md']).trim()
        check('㊺ 前提:索引确停在落地前像(且 != HEAD)', idxBlobOf(a.q) === oldBlob && oldBlob !== headBlob)
        const r = alignDrifts(a.t)
        check(
          '㊺-A 正控(装车):落地前像形态被 alignDrifts 对齐回 HEAD —— 只算索引',
          r.landingAligned === 1 && r.landingPaths.includes('PROJECT_PLAN.md') && idxBlobOf(a.q) === headBlob,
        )
        check(
          '㊺-A 反向断律:本层绝不写工作树(19339 行事故那一半),工作区仍是落地前像',
          readFileSync(join(a.t, 'PROJECT_PLAN.md'), 'utf8') === 'line-old\n',
        )
      } finally {
        rmScratch(a.t)
      }
    }
    {
      const b = buildDebtRepo('wt-heal-debt-b-')
      try {
        mkdirSync(join(b.t, '.ihui-agent', 'state'), { recursive: true })
        writeLandingRecord(b.t, { landed: b.landed, headBefore: b.headBefore, declared: ['PROJECT_PLAN.md'] })
        const idxBefore = idxBlobOf(b.q)
        // 有人正在这份台账上继续写(工作区 != 索引)⇒ 判据③不成立
        writeFileSync(join(b.t, 'PROJECT_PLAN.md'), 'line-old\n某会话正在写的一行\n')
        const r = alignLandingDebtIndex(b.t)
        check(
          '㊺-B 反控:工作区有现场 ⇒ 零写,且 held 逐条点名原因(不静默)',
          r.aligned === 0 && r.held.some((h) => h.path === 'PROJECT_PLAN.md') && idxBlobOf(b.q) === idxBefore,
        )
      } finally {
        rmScratch(b.t)
      }
    }
    {
      const c = buildDebtRepo('wt-heal-debt-c-')
      try {
        const idxBefore = idxBlobOf(c.q)
        // §0.3 反控:没有任何落地留痕 ⇒ 证明不了"这份陈旧由哪次落地造成",只能判未判定
        const r = alignLandingDebtIndex(c.t)
        check(
          '㊺-C §0.3:台账缺失 ⇒ 判"未判定"并点名原因,不得记绿也不得动索引',
          r.aligned === 0 &&
            r.undetermined.length === 1 &&
            /未判定|无法证明/.test(String(r.undetermined[0]?.reason ?? '')) &&
            idxBlobOf(c.q) === idxBefore,
        )
      } finally {
        rmScratch(c.t)
      }
    }
    {
      const e = buildDebtRepo('wt-heal-debt-e-')
      try {
        mkdirSync(join(e.t, '.ihui-agent', 'state'), { recursive: true })
        // 有留痕,但那一枚声明的路径不含本文件 ⇒ 前像对不上 ⇒ 不是落地欠账(可能是有意暂存)
        writeLandingRecord(e.t, { landed: e.landed, headBefore: e.headBefore, declared: ['other.md'] })
        const idxBefore = idxBlobOf(e.q)
        const r = alignLandingDebtIndex(e.t)
        check(
          '㊺-E 反控:留痕前像对不上 ⇒ held,零写(不许把别人的暂存当成落地欠账)',
          r.aligned === 0 && r.held.length === 1 && idxBlobOf(e.q) === idxBefore,
        )
      } finally {
        rmScratch(e.t)
      }
    }
    {
      const d = buildDebtRepo('wt-heal-debt-d-')
      try {
        mkdirSync(join(d.t, '.ihui-agent', 'state'), { recursive: true })
        writeLandingRecord(d.t, { landed: d.landed, headBefore: d.headBefore, declared: ['PROJECT_PLAN.md'] })
        const oldBlob = d.q(['rev-parse', 'HEAD~1:PROJECT_PLAN.md']).trim()
        // 变异对照:既有那一层(refreshStaleIndex)对本形态必须读数归零 —— 豁免是刻意的
        const only = refreshStaleIndex(d.t)
        check(
          '㊺-D 变异对照:同一形态只跑 refreshStaleIndex ⇒ refreshed=0 且该路径在 exempt 里',
          only.refreshed === 0 && only.exempt.includes('PROJECT_PLAN.md') && idxBlobOf(d.q) === oldBlob,
        )
        const r2 = alignLandingDebtIndex(d.t)
        check(
          '㊺-D 正控面:同一形态只有本层能对齐 ⇒ aligned=1(证明新层不是永远不刷)',
          r2.aligned === 1 && r2.paths.includes('PROJECT_PLAN.md'),
        )
      } finally {
        rmScratch(d.t)
      }
    }

    /* ------------------------------------------------------------------ *
     * G-794 ㉚/㉛ —— 锁被他人持有时的正确结论是"本层跳过 + 一行原因",不是把异常冒到 main()。
     * 造**真** index.lock(不是模拟抛错):模拟只能证明"不崩",证明不了"三层照跑、一条都没写成"。
     * 实测崩点(2026-09-29 05:2x/05:4x,exit 2)就是 refreshStaleIndex 末尾那条裸奔的
     * `update-index --cacheinfo` 写循环。
     * ------------------------------------------------------------------ */
    {
      const t6 = mkScratch('wt-heal-g794-')
      try {
        const q = makeGit(t6)
        q(['init', '-q', '--initial-branch=main'])
        q(['config', 'user.email', 't@t'])
        q(['config', 'user.name', 't'])
        q(['config', 'core.autocrlf', 'false'])
        writeFileSync(join(t6, 'r.ts'), 'v1\n')
        q(['add', '-A'])
        q(['commit', '-qm', 'R1 v1'])
        writeFileSync(join(t6, 'r.ts'), 'v2\n')
        q(['add', '-A'])
        q(['commit', '-qm', 'R2(HEAD) v2'])
        const v1oid = q(['rev-parse', 'HEAD~1:r.ts']).trim()
        const headOid = q(['rev-parse', 'HEAD:r.ts']).trim()
        // 落后索引现场:索引停在祖先 v1、工作区==HEAD ⇒ 判据①②③全成立,正要走那条写循环
        q(['update-index', '--cacheinfo', `100644,${v1oid},r.ts`])
        writeFileSync(join(t6, '.git', 'index.lock'), '')
        const pre = probeIndexLock(t6, q)
        check(
          '㉚a 锁在位 ⇒ 探针判 held-live(绝不读成"无锁")',
          pre.state === 'held-live' && pre.lockPath.includes('index.lock'),
        )
        let threw = false
        let d30 = null
        try {
          d30 = alignDrifts(t6)
        } catch {
          threw = true
        }
        check('㉚b 锁被持有时 alignDrifts 不抛穿(旧行为 exit 2 ⇒ 三层连带不执行)', !threw && !!d30)
        check(
          '㉚c 报告点名"本层跳过(锁被持有)"',
          !!d30 &&
            d30.layerSkips.some((s) => s.kind === 'held' && /本层跳过\(锁被持有\)/.test(s.reason)),
        )
        check(
          '㉚d 一条都没写成:refreshed=0 且延后逐路径点名',
          !!d30 && d30.refreshed === 0 && d30.refreshDeferred.includes('r.ts'),
        )
        check(
          '㉚e 让路 = 少做一件事,不是做一半(索引仍是祖先 blob)',
          q(['ls-files', '-s', '--', 'r.ts']).split(/\s+/)[1] === v1oid,
        )
        // ㉚f 反向对照:锁没了就真补上 —— "跳过"不得变成一句永久托辞
        rmSync(join(t6, '.git', 'index.lock'))
        const d30b = alignDrifts(t6)
        check(
          '㉚f 锁释放后同一现场被刷新(跳过 ≠ 永久 no-op)',
          d30b.refreshed === 1 &&
            q(['ls-files', '-s', '--', 'r.ts']).split(/\s+/)[1] === headOid &&
            d30b.layerSkips.length === 0,
        )
        // ㉚g --check(零副作用档)结构上进不到写循环 ⇒ "同一异常在 --check 口径下根本不该出现"
        q(['update-index', '--cacheinfo', `100644,${v1oid},r.ts`])
        writeFileSync(join(t6, '.git', 'index.lock'), '')
        const chk = refreshStaleIndex(t6, { dryRun: true })
        check(
          '㉚g --check 档带锁:不抛、lockSkip 恒 null、索引未动',
          chk.dryRun === true &&
            chk.refreshed === 0 &&
            chk.lockSkip === null &&
            q(['ls-files', '-s', '--', 'r.ts']).split(/\s+/)[1] === v1oid,
        )
        rmSync(join(t6, '.git', 'index.lock'))
      } finally {
        rmScratch(t6)
      }
    }
    // ㉛ 锁归因四态(纯构造面,不依赖仓库瞬时状态):非锁故障**绝不**伪装成"让路"
    {
      const mkProbe = (state) => ({
        state,
        lockPath: '/x/.git/index.lock',
        ageMs: 10,
        sizeBytes: 0,
        reason: `r(${state})`,
      })
      const LOCKMSG = "fatal: Unable to create '/x/.git/index.lock': File exists."
      const a = classifyLockFailure(LOCKMSG, mkProbe('held-live'))
      const b = classifyLockFailure(LOCKMSG, mkProbe('absent'))
      const c = classifyLockFailure(LOCKMSG, mkProbe('dangling-suspected'))
      const d = classifyLockFailure(LOCKMSG, mkProbe('undetermined'))
      const e = classifyLockFailure('fatal: bad object deadbeefdeadbeef', mkProbe('held-live'))
      check('㉛a 锁文本 + 锁在位 ⇒ held', a.kind === 'held' && /锁被持有/.test(a.reason))
      check(
        '㉛b 锁文本 + 此刻无锁 ⇒ cleared(既不读成"有锁",也不读成"没故障")',
        b.kind === 'cleared',
      )
      check(
        '㉛c 锁文本 + 超龄空锁 ⇒ dangling,建议必须点出"每一轮都会跳过"',
        c.kind === 'dangling' && /每一轮都会跳过/.test(lockSkipAdvice('dangling')),
      )
      check(
        '㉛d 锁文本 + 判不出 ⇒ undetermined(按"少做一件事"处理)',
        d.kind === 'undetermined' && /判不出/.test(d.reason),
      )
      check('㉛e 非锁故障 ⇒ not-lock(照旧上抛,不换措辞)', e.kind === 'not-lock')
      check(
        '㉛f held-live 的建议不得教人去删锁(§12 铁律)',
        !/rm .*index\.lock|删除.*index\.lock/.test(lockSkipAdvice('held')),
      )
    }
    /* ------------------------------------------------------------------ *
     * G-742 ㉜/㉝ —— 祖先窗口的**两档**各归其位,谁也不许冒充对方。
     * ㉝(索引刷新 / `blobInAncestry`)走守门 84 的浅窗 `windowFor`,窗尽必须点名"判不出";
     * ㉜(整块/拼合两条漂移通道)走 `analyze` 的**深档**(2026-10-25 起:浅窗用尽即回落全历史)——
     * 深档取到了 ⇒ 已判过(命中判红/未命中判绿),不得再点"未判定"。
     * 2026-11-21(第 67 项)修正:㉜a/㉜b/㉜d 原先把"46 枚 > 浅窗 40"当成"判不出",而现设计下
     * 深档会把它取到 ⇒ 三格恒红、`--self-test` 读数整片不可信。旧例测的是**旧设计**;
     * 现改为钉现设计,并补 ㉜e 把浅档那一维的诚实面单独钉住(两档窗口不混用)。
     * 本层刻意不跑无界遍历补浅档那一格:现测真仓一次全深度 `git log -- <热档>` >120s,
     * 而这一层每 2 分钟一轮(2026-09-30 现读:58 个可判定路径全深度问一遍跑了 ~4 分钟)。
     * ------------------------------------------------------------------ */
    {
      const t7 = mkScratch('wt-heal-window-')
      try {
        const q = makeGit(t7)
        q(['init', '-q', '--initial-branch=main'])
        q(['config', 'user.email', 't@t'])
        q(['config', 'user.name', 't'])
        q(['config', 'core.autocrlf', 'false'])
        writeFileSync(join(t7, 'deep.ts'), 'L0\n')
        q(['add', '-A'])
        q(['commit', '-qm', 'D0'])
        const firstOid = q(['rev-parse', 'HEAD:deep.ts']).trim()
        for (let i = 1; i <= 45; i++) {
          writeFileSync(join(t7, 'deep.ts'), `L${i}\n`)
          q(['commit', '-qam', 'D' + i])
        }
        const win = windowFor('deep.ts')
        const depth = q(['log', '--format=%H', 'HEAD', '--', 'deep.ts'])
          .split('\n')
          .filter(Boolean).length
        check(`㉜0 夹具确实把该路径历史做深到窗口之外(共 ${depth} 枚 > 窗口 ${win})`, depth > win)
        // 工作树回到**最老**那一版(深度 46,窗内取不到)
        writeFileSync(join(t7, 'deep.ts'), 'L0\n')
        ageWorktreeDriftsForSelfTest(t7, ['deep.ts'])
        // ㉜a 深档:46 枚深(浅窗只有 win)的祖先复归,**整块通道照样判得出并回到 HEAD**。
        // 这一格过去写成"保守不动"是旧设计(深档还没接上);现接上后,把"能判却说不判"当成绿
        // 会让下一次有人把深档摘掉时本用例仍然全绿 —— 那才是真正的失明。
        const d32 = alignDrifts(t7)
        check(
          '㉜a 深档:46 枚深的祖先复归仍判得出并对齐到 HEAD(浅窗不缩小整块通道的射程)',
          d32.aligned === 1 && readFileSync(join(t7, 'deep.ts'), 'utf8') === 'L45\n',
        )
        check(
          '㉜b 且不得进"未判定"名单(深档真取到了全历史 ⇒ 已判过,不许再冒充判不出)',
          !d32.driftUndetermined.some((u) => u.path === 'deep.ts'),
        )
        // ㉜c 反例(点名不是放过):窗内祖先版本 ⇒ 照旧被识别并回到 HEAD
        writeFileSync(join(t7, 'deep.ts'), 'L40\n') // 深度 6,窗内
        ageWorktreeDriftsForSelfTest(t7, ['deep.ts'])
        const d32c = alignDrifts(t7)
        check(
          '㉜c 窗内祖先复归 ⇒ 仍被对齐,且不进未判定名单',
          d32c.aligned === 1 &&
            readFileSync(join(t7, 'deep.ts'), 'utf8') === 'L45\n' &&
            !d32c.driftUndetermined.some((u) => u.path === 'deep.ts'),
        )
        // ㉜d 第三态:真新内容 —— 深档取到全历史、未命中任何版本 ⇒ **已判过且不动**。
        //     (旧例把它读成"窗口用尽 ⇒ 判不出",同一旧设计假设;现在"取到全历史"是明文能力。)
        writeFileSync(join(t7, 'deep.ts'), 'X 从未在任何版本出现过的一行\n')
        ageWorktreeDriftsForSelfTest(t7, ['deep.ts'])
        const d32d = alignDrifts(t7)
        check(
          '㉜d 真新内容 ⇒ 不动;深档取到全历史未命中 ⇒ 已判过,不点"未判定"',
          d32d.aligned === 0 &&
            readFileSync(join(t7, 'deep.ts'), 'utf8') === 'X 从未在任何版本出现过的一行\n' &&
            !d32d.driftUndetermined.some((u) => u.path === 'deep.ts'),
        )
        // ㉜e 浅档那一维的诚实面必须在:同一 46 枚深的祖先,`blobInAncestry`(浅窗 win)仍要点
        //     `beyond-window` + 窗口与已见枚数。两档窗口各有出处,谁也不许拿对方的结果替自己作答。
        const shallow = blobInAncestry(t7, 'deep.ts', firstOid)
        check(
          `㉜e 浅档(blobInAncestry,窗口 ${win})对同一 46 枚深祖先仍点名 beyond-window(两档不混用)`,
          shallow.verdict === 'beyond-window' && shallow.window === win && shallow.seen >= win,
        )
        // ㉝ 同一件事在 refreshStaleIndex 那一维:索引停在**窗外**祖先 ⇒ 不刷新 + 点名 verdict
        writeFileSync(join(t7, 'deep.ts'), 'L45\n') // 工作树 == HEAD,排除别的通道
        q(['update-index', '--cacheinfo', `100644,${firstOid},deep.ts`])
        const r33 = refreshStaleIndex(t7)
        check(
          '㉝a 索引停在窗外祖先 ⇒ 不刷新(旧布尔判据在这里静默读成"不是祖先")',
          r33.refreshed === 0 &&
            q(['ls-files', '-s', '--', 'deep.ts']).split(/\s+/)[1] === firstOid,
        )
        check(
          '㉝b 且逐条点名 verdict=beyond-window 带窗口与已见枚数',
          r33.ancestryUndetermined.some(
            (u) => u.path === 'deep.ts' && u.verdict === 'beyond-window' && u.window === win,
          ),
        )
        // ㉝c 反例:窗内祖先(HEAD~3)⇒ proven ⇒ 照旧刷新
        const inWindow = q(['rev-parse', 'HEAD~3:deep.ts']).trim()
        q(['update-index', '--cacheinfo', `100644,${inWindow},deep.ts`])
        const r33c = refreshStaleIndex(t7)
        check(
          '㉝c 窗内祖先 ⇒ 照旧刷新且不点名(收口不是放过)',
          r33c.refreshed === 1 &&
            !r33c.ancestryUndetermined.some((u) => u.path === 'deep.ts') &&
            q(['ls-files', '-s', '--', 'deep.ts']).split(/\s+/)[1] ===
              q(['rev-parse', 'HEAD:deep.ts']).trim(),
        )
        // ㉝d 窗口只许有一份实现:取自守门 84,而那个"只给布尔、把判不出折成 false"的旧helper
        //     不得回来(形状锁按**函数名**判,不写含 `--max-count=30` 的整串 —— 那会让断言匹配到
        //     自己的源码,AGENTS §117 记过的"说明性文字也带执行性字符"同型)
        const srcText = readFileSync(fileURLToPath(import.meta.url), 'utf8')
        check(
          '㉝d 祖先窗口取自守门 84,单一布尔判据不得回来(形状锁)',
          /from '\.\/check-stale-revert\.mjs'/.test(srcText) &&
            /ancestorWindow\(/.test(srcText) &&
            /blobInAncestry\(/.test(srcText) &&
            // 用 \s+ 而不是空格写这个正则:整串"函数名 + 空格 + 旧 helper 名"若原样出现在
            // 本文件任何位置(包括注释),这条断言就会匹配到自己的源码而恒红
            // (说明性文字也带执行性字符,AGENTS 记过同型)
            !/function\s+isAncestorBlob\b/.test(srcText),
        )
      } finally {
        rmScratch(t7)
      }
    }

    let threw = false
    try {
      refreshStaleIndex(tmp)
    } catch {
      threw = true
    }
    check('⑬ 暂存删除不使刷新崩溃', !threw)

    // ⑪ 他人真暂存的新内容(blob 不是任何历史版本)⇒ 绝不刷新
    writeFileSync(join(tmp, 'keep.ts'), '他人暂存的新工作\n')
    g(['add', 'keep.ts'])
    const r2 = refreshStaleIndex(tmp)
    check(
      '⑪ 他人真暂存不被刷新',
      r2.refreshed === 0 && readFileSync(join(tmp, 'keep.ts'), 'utf8') === '他人暂存的新工作\n',
    )

    // ⑮ 对齐层豁免(2026-10-12 立,台账被两层接力吃掉的回归钉):PROJECT_PLAN.md 在
    //    ALIGN_EXEMPT_PATHS ⇒ ③a/③b 两条通道整体绕行,只报数不判不写。
    //    差分形态(不是单测豁免路径):同一轮里非豁免路径(keep2.ts,工作区==祖先)必被对齐,
    //    豁免路径同轮一字不动 —— 这样"是豁免在拦"与"判据失明"两种全绿成因被分开钉住。
    //    ⚠️ 提交一律用**显式 pathspec**,不用 -a:-a 会把另一条路径的在飞改动一起扫进
    //    HEAD(本用例第一版正是如此,台账的 v1 被 K2 的 -a 提交,豁免分支整段没被执行到)。
    writeFileSync(join(tmp, 'keep2.ts'), 'w1\n')
    g(['add', 'keep2.ts'])
    g(['commit', '-qm', 'K1', '--', 'keep2.ts'])
    writeFileSync(join(tmp, 'keep2.ts'), 'w2\n')
    g(['add', 'keep2.ts'])
    g(['commit', '-qm', 'K2', '--', 'keep2.ts'])
    writeFileSync(join(tmp, 'keep2.ts'), 'w1\n') // == 祖先版本(非豁免对照)
    writeFileSync(join(tmp, 'PROJECT_PLAN.md'), 'v1\n')
    g(['add', 'PROJECT_PLAN.md'])
    g(['commit', '-qm', 'P1', '--', 'PROJECT_PLAN.md'])
    writeFileSync(join(tmp, 'PROJECT_PLAN.md'), 'v2\n')
    g(['add', 'PROJECT_PLAN.md'])
    g(['commit', '-qm', 'P2', '--', 'PROJECT_PLAN.md'])
    writeFileSync(join(tmp, 'PROJECT_PLAN.md'), 'v1\n') // == 祖先版本 ⇒ ③a 本会命中,若无豁免必被对齐
    // 只把非豁免的对照文件做成旧的(豁免那条靠"路径在台账里"绕行,与新鲜度无关)
    ageWorktreeDriftsForSelfTest(tmp, ['keep2.ts'])
    const dDiff = alignDrifts(tmp)
    check(
      '⑮ 同轮差分:非豁免被对齐、台账豁免只报数不写',
      (dDiff.paths || []).includes('keep2.ts') &&
        !(dDiff.paths || []).includes('PROJECT_PLAN.md') &&
        readFileSync(join(tmp, 'keep2.ts'), 'utf8') === 'w2\n' &&
        readFileSync(join(tmp, 'PROJECT_PLAN.md'), 'utf8') === 'v1\n' &&
        (dDiff.exemptPaths || []).includes('PROJECT_PLAN.md'),
    )

    // ⑯ 逻辑写锁让路(2026-10-12;2026-11-17 落点随单一真相源迁到仓内):仓根下
    //    .ihui-agent/state/ihui-git-write.lock(safe-commit 等 git-lock 消费方持有)出现 ⇒
    //    整轮跳过 + layerSkips/lockSkip 透明点名,只探不抢。锁目录建在 tmp 仓自己的
    //    .ihui-agent/state 里(与真仓无关),判据与生产同源 resolveWriteLockDir。
    const lockPath = resolveWriteLockDir(tmp)
    mkdirSync(lockPath, { recursive: true })
    let dLock = null
    let rLock = null
    try {
      dLock = alignDrifts(tmp)
      rLock = refreshStaleIndex(tmp)
    } finally {
      rmSync(lockPath, { recursive: true, force: true })
    }
    check(
      '⑯ 逻辑写锁在位 ⇒ 整轮让路且点名(kind=write-lock-held)',
      dLock.aligned === 0 &&
        (dLock.layerSkips || []).some((s) => s.kind === 'write-lock-held') &&
        rLock.refreshed === 0 &&
        rLock.lockSkip?.kind === 'write-lock-held',
    )

    const { fail, cases } = report()
    for (const r of cases) console.log(`${r.pass ? '✅' : '❌'} ${r.name}`)
    console.log(
      fail
        ? `self-test FAILED ${fail}/${cases.length}`
        : `✅ check heal-worktree-tracked self-test 全部通过(${cases.length} 例)`,
    )
    return fail ? 1 : 0
  } finally {
    // 清理失败不得掩盖真结果(2026-10-12):本会话环境里 WorkBuddy 的 safe-delete shim 会拦
    // >50 项的 rmSync —— 旧写法让 finally 的清理异常**顶掉** try 里真正的断言输出,
    // 自测表现为"一行判据都看不见,只剩清理报错",真红被假红吞掉。判据结果第一,清理失败点名即可。
    rmScratch(tmp, { bestEffort: true })
  }
}

/**
 * 人类档共用出口:把"哪一层因什么跳过"与"哪一格判不出"逐条点名。
 * 立规理由:§5b 明写守护"健康时不写行",所以**安静不是绿的同义词** —— 一次跳过或一格判不出
 * 若在账面上与"无事发生"长得一样,它就是本仓记过最多次的那一型(判据失效的表现永远是安静)。
 */
function printSkipsAndLoss(o) {
  for (const s of o.layerSkips || []) {
    const more = s.deferred?.length
      ? `|本层延后 ${s.deferred.length} 个:${s.deferred.slice(0, 10).join(', ')}`
      : ''
    const advice = lockSkipAdvice(s.kind)
    console.log(`⚠️ [${s.layer}] ${s.reason}${advice ? ' —— ' + advice : ''}${more}`)
  }
  const lost = o.driftUndetermined || []
  // 三族必须分开说:live-guard 是"证据取不到"(窗口/seen 这两个字段它根本没有),sample-budget
  // 是"本轮没轮到"(有采样上限以来才有这一族),剩下那族才是"祖先窗口确证用尽"。
  // 混进同一句会让读数去核对一个不存在的祖先窗口 —— 账面错认比报数更糟。
  const liveLost = lost.filter((u) => u.channel === 'live-guard')
  const sampledOut = lost.filter((u) => u.channel === 'sample-budget')
  const windowLost = lost.filter((u) => u.channel !== 'live-guard' && u.channel !== 'sample-budget')
  if (sampledOut.length) {
    console.log(
      `ℹ️ ${sampledOut.length} 个路径本轮**未进入漂移判定**(本轮采样上限 ${driftAnalyzeMax()} 条,${sampledOut[0]?.reason ?? ''})` +
        '⇒ 既不算判过,也不算干净,排队待下一轮:',
    )
    for (const u of sampledOut.slice(0, 10)) console.log(`   ⏳ 排队 ${u.path}`)
    console.log(
      '   出口:等下一轮(按 mtime 最旧优先逐轮消化);要立刻判就 IHUI_DRIFT_ANALYZE_MAX=<n> node scripts/heal-worktree-tracked.mjs --align-drift --dry-run --json',
    )
  }
  if (liveLost.length) {
    console.log(
      `⚠️ ${liveLost.length} 个路径的**写入先后**判不出(mtime 或 HEAD 那一版的提交时刻取不到)⇒ 本轮不判不写(既不还原也不记绿):`,
    )
    for (const u of liveLost.slice(0, 10)) console.log(`   ⚠ 未判定 ${u.path}(${u.reason})`)
    console.log(
      '   出口:确认该路径归属后再定 —— 盘上那份是归属会话在飞/恢复就走 object-space-land 落地,确属陈旧回写才由归属会话 `git checkout HEAD -- <path>`',
    )
  }
  if (windowLost.length) {
    console.log(
      `⚠️ ${windowLost.length} 个路径工作树内容与 HEAD 不等、祖先窗口**确证用尽**而窗内未命中 ⇒ 本轮判不出是否陈旧回写(既不覆写别人的现场,也不得被读成"无需对齐"):`,
    )
    for (const u of windowLost.slice(0, 10))
      console.log(`   ⚠ 未判定 ${u.path}(窗口 ${u.window},窗内已取 ${u.seen} 枚)`)
    console.log(
      '   出口:逐条 `git log --format=%H --find-object=<工作树 blob> -- <path>` 问全深度后人工定性(本层刻意不跑无界遍历 —— 现测真仓热档一次全深度 log >120s,而本层每 2 分钟一轮);确属回写由归属会话 `git checkout HEAD -- <path>`',
    )
  }
  // 活工作二审的跳过名单同样必须出声:它与"没有漂移"在 aligned=0 上同形,而处置完全不同
  // (等一会儿 vs 找归属会话收口)。静默在这里就是 §5b 记过的"安静不是绿的同义词"。
  if (o.liveSkipped?.length) {
    console.log(
      `ℹ️ ${o.liveSkipped.length} 个路径盘上那份**晚于 HEAD 那一版被提交** ⇒ 判为在飞编辑/正当恢复,本轮不还原(2026-10-29 立):` +
        o.liveSkipped.slice(0, 10).join(', ') +
        `${o.liveSkipped.length > 10 ? ' …' : ''}`,
    )
  }
  const anc = o.ancestryUndetermined || []
  if (anc.length) {
    console.log(
      `⚠️ ${anc.length} 个路径的索引 blob 落在祖先窗口之外或取不到 ⇒ 不刷新(单独一档,不折进 held 总数):`,
    )
    for (const u of anc.slice(0, 10))
      console.log(`   ⚠ 未判定 ${u.path}(${u.verdict},窗口 ${u.window}/已看 ${u.seen})`)
    console.log(
      '   出口:同上 `git log --find-object=<索引 blob> -- <path>`;确属落后索引则由归属会话逐路径 update-index',
    )
  }
  for (const s of o.subsetUndetermined || []) {
    const n = (s.paths || []).length
    console.log(
      `⚠️ ${n} 个路径的 ②′ 行子集判据**未判定**(${s.reason}${s.bucket ? ',档位 ' + s.bucket : ''}):` +
        (s.paths || []).slice(0, 10).join(', '),
    )
  }
}

/**
 * 取 `flag` 之后、下一个 `-` 开头 token 之前的**全部**实参。
 * 多路径子命令必须一次收完:`--declare-deletion a b c` 是三条通知书,不是一条带空格的路径。
 * 返回 `null` 表示没给该旗标(与"给了但零路径"区分开 —— 后者是用法规错)。
 */
function collectPathArgs(argv, flag) {
  const i = argv.indexOf(flag)
  if (i < 0) return null
  const out = []
  for (let j = i + 1; j < argv.length; j++) {
    const t = argv[j]
    if (!t || t.startsWith('-')) break
    out.push(t)
  }
  return out
}

/** 通知书子命令的用法(两条子命令共用;错一次就把"该怎么写"完整说一遍,不让人再猜)。 */
function printDeletionNoticeUsage() {
  console.log(
    '用法: node scripts/heal-worktree-tracked.mjs --declare-deletion <path>... --reason "<≥' +
      NOTICE_REASON_MIN +
      ' 字理由>" [--until YYYY-MM-DD]',
  )
  console.log(
    '      node scripts/heal-worktree-tracked.mjs --revoke-deletion <path>...',
  )
  console.log(
    '  --reason 必填且 ≥' +
      NOTICE_REASON_MIN +
      ' 字:通知书是"人写下为什么删"的证据,不接受一句空话顶替(判据见 lib/intentional-file-deletion.mjs)',
  )
  console.log('  --until 可选(ISO 日期);省略 ⇒ 长期有效,可用 --revoke-deletion 撤回')
  console.log('  两条子命令只写台账,不触发任何恢复/删除动作')
}

/** `--declare-deletion`:追加通知书。只写台账,不进恢复逻辑。 */
function runDeclareDeletion(repoRoot, argv) {
  const rawPaths = collectPathArgs(argv, '--declare-deletion') || []
  const paths = rawPaths.map(normalizeNoticePath).filter(Boolean)
  const reason = flagValue(argv, '--reason')
  const until = flagValue(argv, '--until')
  const reasonText = reason.valid ? reason.value.trim() : ''
  const untilText = until.valid ? until.value.trim() : ''
  if (
    !paths.length ||
    reasonText.length < NOTICE_REASON_MIN ||
    (until.present && !until.valid) ||
    (untilText && !/^\d{4}-\d{2}-\d{2}$/.test(untilText))
  ) {
    printDeletionNoticeUsage()
    return 2
  }
  const abs = join(repoRoot, INTENTIONAL_FILE_DELETION_FILE)
  mkdirSync(dirname(abs), { recursive: true })
  // 行尾显式写 '\n':os.EOL 在 Windows 是 CRLF,而台账的解析按 '\n' 切分后再 trim ——
  // 混用会让"逐字保留"变成"逐字带 \r",撤销时无法按行原样比对。
  const rows = paths.map((p) =>
    JSON.stringify({ path: p, reason: reasonText, ...(untilText ? { until: untilText } : {}) }),
  )
  appendFileSync(abs, rows.join('\n') + '\n', 'utf8')
  console.log(`DECLARED ${rows.length}`)
  return 0
}

/**
 * `--revoke-deletion`:按 path 删除台账行,**其余行逐字保留、行尾顺序不变**。
 * 因此这里不做 parse→reserialize(那会重排键序、丢掉注释行),只做逐行分流:
 * 解不开的行一律保留(坏行不该因为撤销一枚路径被顺手抹掉)。
 */
function runRevokeDeletion(repoRoot, argv) {
  const rawPaths = collectPathArgs(argv, '--revoke-deletion') || []
  const paths = rawPaths.map(normalizeNoticePath).filter(Boolean)
  if (!paths.length) {
    printDeletionNoticeUsage()
    return 2
  }
  const abs = join(repoRoot, INTENTIONAL_FILE_DELETION_FILE)
  if (!existsSync(abs)) {
    console.log('REVOKED 0')
    return 0
  }
  const target = new Set(paths)
  const kept = []
  let revoked = 0
  for (const line of readFileSync(abs, 'utf8').split('\n')) {
    let row = null
    if (line.trim() && !line.trimStart().startsWith('//')) {
      try {
        row = JSON.parse(line)
      } catch {
        row = null
      }
    }
    if (row && typeof row === 'object' && !Array.isArray(row) && target.has(normalizeNoticePath(row.path))) {
      revoked++
      continue
    }
    kept.push(line)
  }
  // split('\n') 会把文件末尾的换行折成最后一个空串,join 回去即原样(含 CRLF 行的 '\r')。
  writeFileSync(abs, kept.join('\n'), 'utf8')
  console.log(`REVOKED ${revoked}`)
  return 0
}

async function main() {
  const argv = process.argv.slice(2)
  if (argv.includes('--self-test')) return selfTestRun()
  const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  // 通知书子命令只写台账,必须排在 SKIP_ENV 之前:跳过自愈不等于禁止记账。
  if (argv.includes('--declare-deletion')) return runDeclareDeletion(repoRoot, argv)
  if (argv.includes('--revoke-deletion')) return runRevokeDeletion(repoRoot, argv)
  if (process.env[SKIP_ENV]) return 0
  // `--check` 必须是**只判不改**的巡检口径(AGENTS.md §5b 承诺"零副作用"):
  // 旧实现只认 `--dry-run`,`--check` 会一路落到真恢复分支,把他人**有意**的未暂存删除
  // 直接 `git restore` 复活(2026-09-24 差点咬掉并发会话正在收口的 4 个分类栏文件)。
  const mode = healRunMode(argv)
  const checkOnly = mode.check
  if (mode.degradedToReadOnly) {
    console.warn(`⚠️ 旗标不认识:${mode.unknown.join(' ')} ⇒ 本次降到只读(不写盘,§5b 零副作用)`)
  }
  const dryRun = mode.dryRun || checkOnly
  // --align-drift:幻影漂移对齐 + 落后索引刷新 + 第四层旁路孤儿恢复(git-sync-converge 推进 HEAD 后调用)
  if (argv.includes('--align-drift')) {
    const d = alignDrifts(repoRoot, { dryRun })
    if (argv.includes('--json')) console.log(JSON.stringify(d))
    else {
      // 审计行只在非 --json 档打印:守护/converge 都是"取 stdout 最后一行 JSON.parse",
      // 任何一行跟在 JSON 之后都会把整轮记成"自愈失败"(§22c 记过的静默失效形态)。
      if (d.bypassRestored) {
        console.log(
          `✅ 旁路提交孤儿路径已恢复 ${d.bypassRestored} 个(四判据齐备:HEAD 有 blob / 索引无 / 磁盘无 / 缺席于至少一个父树 ⇒ 陈旧索引遗留,非人为 git rm;checkout 语义索引+工作树同回写,零独有数据)`,
        )
        for (const p of (d.bypassPaths || []).slice(0, 10)) console.log('   - 已恢复 ' + p)
      }
      if (dryRun && d.bypassPaths?.length)
        console.log(
          `[check] ${d.bypassPaths.length} 个旁路提交孤儿路径可恢复(HEAD有/索引无/盘无/父树签名;未执行)`,
        )
      if (d.bypassHeldOnDisk)
        console.log(
          `ℹ️ ${d.bypassHeldOnDisk} 个路径 HEAD 有而索引无,但磁盘存在文件(git rm --cached / 别人现场)⇒ 不碰,只报数`,
        )
      if (d.bypassHeldUnproven)
        console.log(
          `⚠️ ${d.bypassHeldUnproven} 个路径 HEAD 有而索引+磁盘都无,但存在于 HEAD 每个父树 ⇒ 与有意 git rm 分不清,只报数不修(处置出口:归属会话提交其删除,或人工 git checkout HEAD -- <path>)`,
        )
      for (const p of (d.bypassUnprovenPaths || []).slice(0, 10)) console.log('   ⚠ 未判定 ' + p)
      // 2026-11-04:四判据成立但通知书在册 —— 必须在人类档点名。这一档的四个判据**全成立**,
      // 挡它的是一句人的声明;不点名就会读成"四判据没成立",去修一个不存在的判据。
      if (d.bypassHeldDeclared)
        console.log(
          `🚫 ${d.bypassHeldDeclared} 个路径四判据成立但持有删除通知书(或台账坏档判不出)⇒ 只报数不恢复` +
            '(恢复它们等于替人撤销一次有意删除;要坐实删除就提交它,要撤回声明 ⇒ --revoke-deletion)',
        )
      for (const p of (d.bypassHeldDeclaredPaths || []).slice(0, 10))
        console.log('   🚫 已声明删除(旁路层) ' + p)
      if (d.bypassDeferred?.length)
        console.log(
          `⚠️ ${d.bypassDeferred.length} 个旁路孤儿本轮未恢复(已延后,原因见下面 [旁路孤儿恢复] 那一行的锁状态归因):` +
            (d.bypassDeferred || []).slice(0, 10).join(', '),
        )
      // [方案A] state A 缺失文件自愈的审计行
      if (d.orphanRestored)
        console.log(
          `✅ 已还原 ${d.orphanRestored} 个缺失跟踪文件(索引有/盘缺,state A 未暂存删除;restore 仅写工作树不碰索引)`,
        )
      if (dryRun && d.orphanSafe)
        console.log(`[check] ${d.orphanSafe} 个可还原(未执行)`)
      if (d.orphanIntentLost)
        console.log(`ℹ️ ${d.orphanIntentLost} 个删除意图刚被 safe-commit 清空,只报数不代裁`)
      if (d.orphanIntentExpired)
        console.log(`ℹ️ ${d.orphanIntentExpired} 个删除意图摘标已超 TTL —— 2026-11-04 起不再回盘,只报数(要坐实请 git rm --cached)`)
      if (d.orphanIntentDeclared)
        console.log(
          `🚫 ${d.orphanIntentDeclared} 个路径已声明删除(通知书在册)⇒ 不恢复` +
            (d.orphanNoticeUndetermined ? `;其中 ${d.orphanNoticeUndetermined} 个因台账坏档判不出` : ''),
        )
      for (const p of (d.orphanIntentDeclaredPaths || []).slice(0, 10)) console.log('   🚫 已声明删除 ' + p)
      for (const p of (d.orphanDeferred || []).slice(0, 10))
        console.log('   ⚠️ state A 延后(撞锁/前提复核不成立) ' + p)
      // 第七层(第 67 项):`AD` 已暂存新增/盘上丢失
      if (d.stagedAddRestored)
        console.log(
          `✅ 已从索引回盘 ${d.stagedAddRestored} 个"已暂存但磁盘丢失"的新增文件(索引有 blob / HEAD 无 / 盘缺;checkout-index 只写工作树,不碰索引与 HEAD)`,
        )
      if (dryRun && d.stagedAddSafe)
        console.log(`[check] ${d.stagedAddSafe} 个已暂存新增文件在磁盘上缺失,可从索引回盘(未执行)`)
      for (const p of (d.stagedAddPaths || []).slice(0, 10)) console.log('   - 可回盘 ' + p)
      if (d.stagedAddDeclared)
        console.log(
          `🚫 ${d.stagedAddDeclared} 个已暂存新增文件有删除通知书(或台账坏档判不出)⇒ 不回盘(与第一层同一条问句)`,
        )
      for (const p of (d.stagedAddDeclaredPaths || []).slice(0, 10)) console.log('   🚫 已声明删除(暂存新增档) ' + p)
      if (d.stagedAddDeferred?.length)
        console.log(
          `⚠️ ${d.stagedAddDeferred.length} 个已暂存新增文件本轮未回盘(前提取不到或撞锁,不猜):` +
            (d.stagedAddDeferred || []).slice(0, 10).join(', '),
        )
      if (d.stagedAddReason) console.log(`⚠️ 已暂存新增档判不出:${d.stagedAddReason}`)
      if (d.landingAligned) {
        console.log(
          `✅ 落地欠回写已对齐 ${d.landingAligned} 个路径的**索引**回到 HEAD(工作树未动;判据=索引 blob 逐字节等于某枚旁路落地声明过该路径的前像,故零独有)`,
        )
        for (const p of (d.landingPaths || []).slice(0, 10)) console.log('   - 已对齐(仅索引) ' + p)
      }
      if (dryRun && d.landingCandidates?.length)
        console.log(
          `[check] ${d.landingCandidates.length} 个路径的索引停在旁路落地前像,可对齐(未执行):` +
            d.landingCandidates
              .slice(0, 6)
              .map((c) => `${c.path}←落地 ${String(c.landedSha).slice(0, 10)}`)
              .join(', '),
        )
      for (const h of (d.landingHeld || []).slice(0, 6))
        console.log(`ℹ️ ${h.path} 未按落地欠账对齐:${String(h.reason).slice(0, 150)}`)
      for (const u of (d.landingUndetermined || []).slice(0, 6))
        console.log(`⚠️ 未判定 ${u.path}:${String(u.reason).slice(0, 150)}`)
      if (d.landingDeferred?.length)
        console.log(
          `⚠️ ${d.landingDeferred.length} 个落地欠回写路径本轮未对齐(撞锁延后):` +
            d.landingDeferred.slice(0, 10).join(', '),
        )
      // G-794 / G-742:跳过与判不出必须在人类档点名(守护 --json 档由字段带,converge 读末行)
      printSkipsAndLoss(d)
      if (d.aligned)
        console.log(
          `${dryRun ? '[check] 可对齐' : '✅ 幻影漂移对齐'} ${d.aligned} 个文件(索引==HEAD 且内容==祖先版本)` +
            (d.refreshed ? `;落后索引已刷新 ${d.refreshed} 个路径(工作树未动)` : ''),
        )
      else {
        // "无需对齐"这句必须自带它**没**判到的部分,否则读起来像"全部判过且干净"(G-742 账面)
        const caveats = []
        if (d.layerSkips?.length) {
          // 锁让路与合并让路分措辞(2026-10-12):合并让路不是锁故障,写成"因锁跳过"
          // 会让人去查持锁方,而真因是合并还没收口 —— 与 G-794"把形态讲错"同一条禁令。
          const lockSkips = d.layerSkips.filter((s) => s.kind !== 'merge-in-progress').length
          const mergeSkips = d.layerSkips.length - lockSkips
          const parts = []
          if (lockSkips) parts.push(`${lockSkips} 层本轮因锁跳过`)
          if (mergeSkips) parts.push(`${mergeSkips} 层本轮因合并未收口让路(MERGE_HEAD 在,提交或 abort 后自动补上)`)
          caveats.push(parts.join(';'))
        }
        if (d.driftUndetermined?.length) {
          // 采样排队与"窗口用尽"是两件事:合成一句"未判定"会让人去查祖先窗口,而真相是配额
          // (见 driftAnalyzeMax)。逐族报数,总数仍等于 driftUndetermined.length。
          const queued = d.driftUndetermined.filter((u) => u.channel === 'sample-budget').length
          const rest = d.driftUndetermined.length - queued
          if (rest) caveats.push(`${rest} 处窗口用尽未判定`)
          if (queued) caveats.push(`${queued} 处排队待下轮(本轮采样上限 ${driftAnalyzeMax()} 条)`)
        }
        if (d.ancestryUndetermined?.length)
          caveats.push(`${d.ancestryUndetermined.length} 处索引祖先判不出`)
        if (d.refreshDeferred?.length) caveats.push(`${d.refreshDeferred.length} 个索引刷新延后`)
        if (d.landingHeld?.length)
          caveats.push(`${d.landingHeld.length} 格活文档索引停在旧版但证明不了是落地欠账(只报数)`)
        if (d.landingUndetermined?.length)
          caveats.push(`${d.landingUndetermined.length} 格落地欠回写未判定(台账读不到/取不到 blob)`)
        console.log(
          `✅ 无需对齐(可判定 ${d.paths ? d.paths.length : 0} 个,已跳过有暂存的 ${d.skippedStaged || 0} 个)` +
            (caveats.length ? ` —— ⚠️ 这句不等于"全部判过且干净":${caveats.join(';')}` : ''),
        )
      }
    }
    return d.aligned && checkOnly ? 1 : 0
  }
  const res = heal(repoRoot, { dryRun })
  if (argv.includes('--json')) {
    console.log(JSON.stringify(res))
    // 已声明删除同样是"可判定的问题",--check 必须非零(沿用 paths/orphanIndex 的既有口径):
    // 它不写盘,但它代表工作树与 HEAD 的差异**经人工声明**,巡检不该报绿。
    // 2026-11-04:旁路层的同型档(四判据成立但通知书在册)一并计入 —— 它同样不写盘、同样
    // 是"差异已被人声明",把它读成绿会让巡检放过一次正在进行的整文件删除。
    return checkOnly &&
      (res.paths.length ||
        res.orphanIndex ||
        (res.intentDeclaredPaths?.length || 0) ||
        (res.bypassHeldDeclaredPaths?.length || 0))
      ? 1
      : 0
  }
  if (
    !res.restored &&
    !res.paths.length &&
    !res.held &&
    !res.intentLost &&
    !res.intentExpired &&
    !res.intentDeclared &&
    !res.bypassHeldDeclared &&
    !res.orphanIndex &&
    !res.deferred?.length &&
    !res.layerSkips?.length
  ) {
    console.log('✅ 工作区已跟踪文件存续正常')
    return 0
  }
  // G-794:默认档的让路也要点名(旧形状里 reconcile 被锁挡下只剩 reconciled:0,读不出原因)
  printSkipsAndLoss(res)
  /**
   * 延后 ≠ 正常。2026-09-26 实测:10 个跟踪文件(含 8 张 tabbar 位图 + 两份测试)被外部删除,
   * `restoreToHead()` 因 native `index.lock` 被并发会话长期持有而把它们记成 deferred,
   * 而普通档那句"✅ 工作区已跟踪文件存续正常"照样打印 —— 判据失效的表现又是安静,与 §22c
   * 记过的"门报 0 而其实没跑"同型。故此处必须点名"未恢复"并给出出口,不得回平安。
   * 退出码仍取 0:持锁不是本脚本的故障,而非零退出会让 git-guardian 每 2 分钟对同一件事重复喊人。
   * **原因按锁三态现读给出**(G-794),不再把"索引写锁失败"当既定事实写死 —— 此刻无锁时它是
   * 前提复核不成立(别人刚暂存),措辞错了会把人带去修一个不存在的东西。
   */
  if (!res.restored && !res.paths.length && res.deferred?.length) {
    const why = res.lockStateAtReport
      ? `此刻锁判读:${res.lockStateAtReport.state} —— ${res.lockStateAtReport.reason}`
      : '此刻未探锁(降级通道成功过,原因不在锁)'
    console.log(
      `⚠️ ${res.deferred.length} 个被外部删除的跟踪文件**本轮未恢复**:` +
        'restore 未成功,降级通道(checkout-index,不需要锁)也没走通 —— ' +
        '要么这些路径此刻索引 blob 已不等于 HEAD(别人刚暂存过,本层按纪律不碰),' +
        '要么 git 本身不可用。下一次不带 pathspec 的普通提交就会把它们从版本树里抹掉。',
    )
    console.log(`   ${why} ${lockSkipAdvice(adviceKindForState(res.lockStateAtReport?.state))}`)
    for (const p of res.deferred.slice(0, 10)) console.log('   - 待恢复 ' + p)
    console.log(
      '   出口:等锁释放后重跑本脚本,或直接 `git cat-file blob HEAD:<path> > <path>`(回写工作树不需要索引)',
    )
    return 0
  }
  console.log(
    `${dryRun ? '[check] 可恢复' : '已恢复'} ${res.restored || res.paths.length} 个被外部删除的跟踪文件` +
      (res.restoreViaIndex
        ? `(其中 ${res.restoreViaIndex} 个经 checkout-index 降级写回 —— 此刻索引锁被占用)`
        : '') +
      (res.held ? `;另有 ${res.held} 个他人已暂存的删除(不碰)` : '') +
      // G-1018292:报数档必须在这里出声。折进 held 会让读日志的人以为"标记还在、只是没碰",
      // 而这一档的标记**已经**被共享索引的整批清空摘掉了 —— 那正是本票的事故本身。
      (res.intentLost
        ? `;⚠️ ${res.intentLost} 个删除意图已丢失(暂存标记被共享索引清空摘掉,分不清是宿主误删还是有意删除 ⇒ 不代裁恢复)`
        : '') +
      (res.orphanIndex
        ? `;⚠️ ${res.orphanIndex} 个路径 HEAD 有而索引+磁盘都无(旁路提交孤儿或有意 git rm;恢复走 --align-drift 第四层,四判据可证才修,其余只报数)`
        : '') +
      // 2026-10-23 到期档。2026-11-04 改判:**不再回盘** —— 缩标账上的 report-only 是"人主动
      // 删除、标记被 reset 摘掉"的证据,按 TTL 作废等于"等 2 小时替你删一次"。只报数,不代裁。
      (res.intentExpired ? `;另有 ${res.intentExpired} 个删除意图摘标已超 TTL(按纪律不再代裁恢复)` : '') +
      // 2026-11-04 已声明删除档:通知书在手 ⇒ 这就是人主动删的,不恢复。
      (res.intentDeclared
        ? `;🚫 ${res.intentDeclared} 个已声明删除(不恢复)` +
          (res.noticeUndetermined ? `(其中 ${res.noticeUndetermined} 个因台账坏档判不出)` : '')
        : '') +
      // 第四层的同型档(2026-11-04):四判据全成立但通知书在册 ⇒ 也不恢复。必须与上面那档
      // 分句读出 —— 两层的判据不同,合成一句会让人去第一层找一只在第四层被挡的文件。
      (res.bypassHeldDeclared
        ? `;🚫 ${res.bypassHeldDeclared} 个旁路孤儿候选四判据成立但持有删除通知书(不恢复)`
        : '') +
      (res.bypassHeldDeclaredReason ? `;⚠️ 旁路层该档未判:${res.bypassHeldDeclaredReason}` : ''),
  )
  if (res.intentDeclaredPaths?.length) {
    console.log(
      '   已声明删除(不恢复):' +
        res.intentDeclaredPaths.slice(0, 10).join(', ') +
        `${res.intentDeclaredPaths.length > 10 ? ' …' : ''}`,
    )
    console.log(
      '   出口:要撤回声明 ⇒ node scripts/heal-worktree-tracked.mjs --revoke-deletion <path>(文件随即恢复由下一轮判据决定)',
    )
  }
  if (res.bypassHeldDeclaredPaths?.length) {
    console.log(
      '   已声明删除(旁路层,四判据成立但不恢复):' +
        res.bypassHeldDeclaredPaths.slice(0, 10).join(', ') +
        `${res.bypassHeldDeclaredPaths.length > 10 ? ' …' : ''}`,
    )
    console.log(
      '   出口:确属删除 ⇒ 由归属会话提交该删除;要撤回声明 ⇒ --revoke-deletion <path>(此后 --align-drift 第四层才按四判据处置)',
    )
  }
  if (res.intentExpiredPaths?.length) {
    console.log(
      `   ⏳ 超 TTL 仍缺 ${res.intentExpiredPaths.length} 个 —— 本器不再代裁;要坐实删除: git rm --cached -- <path>,要留: git checkout HEAD -- <path>`,
    )
    for (const p of res.intentExpiredPaths.slice(0, 20)) console.log('   ⏳ 待裁决 ' + p)
  }
  for (const p of res.paths.slice(0, 20)) console.log('   - ' + p)
  if (res.intentLostPaths?.length) {
    for (const p of res.intentLostPaths.slice(0, 20))
      console.log(
        '   ⚠ 删除意图丢失 ' +
          p +
          ' —— 清空前它是暂存删除(`D `),标记已被一次 `git reset HEAD` 摘掉;' +
          '出口:归属会话确认意图(要删就重新 `git rm --cached -- <路径>`,要留就 checkout 回来)',
      )
  }
  if (res.orphanIndex) {
    const { orphanIndex } = findOrphanedDeletions(repoRoot)
    for (const p of orphanIndex.slice(0, 10))
      console.log(
        '   ⚠ 索引孤儿 ' +
          p +
          ' —— 出口:node scripts/heal-worktree-tracked.mjs --align-drift(第四层按四判据可证才恢复);确属删除则由归属会话提交',
      )
  }
  return checkOnly &&
    (res.paths.length ||
      res.orphanIndex ||
      (res.intentDeclaredPaths?.length || 0) ||
      (res.bypassHeldDeclaredPaths?.length || 0))
    ? 1
    : 0
}

export const healTrackedFiles = heal

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  main()
    .then((code) => {
      if (code) process.exit(code)
    })
    .catch((e) => {
      console.error(`❌ ${e?.message ?? e}\n${e?.stack ?? ''}`)
      process.exit(2)
    })
}

export const __test__ = {
  findOrphanedDeletions,
  // 第 67 项:`AD`(已暂存新增/盘上丢失)这一档的判据出口(镜像测按行为断言,不重抄判据 —— §22c)
  findStagedAddMissing,
  // 2026-10-23 到期档三件(判据单源在此,测试不许另抄一份 —— §22c)
  stagedIntentLatestTsByPath,
  intentExpiryTtlHours,
  appendIntentExpiryLedger,
  heal,
  alignDrifts,
  refreshStaleIndex,
  // ②′ 行级子集那一档(G-182 加行为测:热活文档单档 vs 其余 2 MB,必须在测试里真跑判据,
  // 不能再靠读源码文本断言 —— 读文本断不出"16 MB 的档到底落在哪条路径上")
  subsetRefreshable,
  subsetCapForPath,
  compositeDriftPaths,
  restoreToHead,
  restoreBypassOrphans,
  // G-794 的三态出口与写索引出口(镜像测按行为断言,不在测试里重抄判据 —— §22c)
  probeIndexLock,
  indexLockPath,
  classifyLockFailure,
  lockSkipAdvice,
  adviceKindForState,
  writeIndexCacheInfos,
  // G-742 的四态祖先判定
  blobInAncestry,
  // ㊺ 第五层:旁路落地欠回写(镜像测按行为断言,不在测试里重抄判据 —— §22c)
  alignLandingDebtIndex,
  INDEX_LOCK_LIVE_MS,
  // 活工作保护窗的默认档(镜像测 T19 用它取窗口与回拨量,不得在测试里另抄 600 —— §22c)
  ALIGN_FRESH_GUARD_DEFAULT_MS,
  // 活工作二审(2026-10-29 立):按"写入先后"而不是"距离现在多近"分堆,判据单源在此,
  // 镜像测按行为断言(不另抄一份时间比较 —— §22c)
  splitLiveRestorePaths,
  SKIP_ENV,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
