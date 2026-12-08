// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ★ 2026-11-22 定案后的现状（2026-12-06 补注，必读）：
 *   本仓 `.husky/reference-transaction` 的 history-guard 段自 2026-11-22 起
 *   **在引用事务层直接拒绝创建** `refs/tags/lost-commit/*`（机主定案："本仓不保留历史"——
 *   一条 tag 就能让旧 pack 对象永久不可回收）。删除这类 tag 仍放行，便于存量清理。
 *   ⇒ 本函数在**这台机器上结构上恒失败**，这是设计，不是故障，也不是待修的 bug。
 *   ⇒ 门 30a 的"已备份"判据在这里**永远无法满足**；它后来能转绿靠的是另一条腿：
 *     同 tree 等价残留 / 逐路径覆盖（内容已在主线，仅提交身份未入库，见门体 3887-3896 段）。
 *   ⇒ 所以本函数在本仓的真实价值是**同 tree 去重**与**台账留痕**，不是打 tag。
 *   要恢复 tag 通道只能改钩子——那属于机主定案范围，工程侧不得自行放开。
 *   （2026-12-06 实测：`git tag lost-commit/selftest-lockcheck HEAD` 被 history-guard
 *     拒绝，且拒绝后**不留 lock**，说明 635 枚 tag lock 是更早的异常残留，不是常态产物。）
 *
 * 孤儿提交的 §29 零损失备份腿(2026-10-29 立,门 30a 根因票)。
 *
 * 为什么要在仓里、还要抽成 lib:本仓有**四台**旁路落地器会造出"已 commit-tree 而没进任何 ref"的
 * 孤儿提交(`object-space-land.mjs` / `git-sync-converge.mjs` / `union-converge.mjs` /
 * `plan-tasks-merge.mjs`)。守门 30a(`check-commit-loss-guard.mjs`,blocking、`stagedTriggers` 缺省
 * = 任何提交都跑)把"30 天窗内新产生且未 tag 备份"的孤儿**逐枚判红**,而它认账只认
 * `refs/tags/lost-commit/*` 的 sha 直等(见其 :1396-1402)。此前只有 `git-sync-converge.mjs` 一条腿,
 * 另外三台一枚都不备份 ⇒ 2026-10-29 现读 163 枚存量红、且日增(10-26:25 / 10-27:37 / 10-28:88),
 * 红与任何一次提交内容都无关 —— §12e 那一型:恒红的唯一结局是逼人 skipEnv、连带废掉全部守门。
 *
 * 立因读数(推翻"孤儿=被顶掉的旧 tip"这个直觉):实测 185 枚孤儿里 **178 枚的全部父提交都可达**、
 * **184 枚从未在 `refs/heads/main` 的 reflog 里当过 HEAD 值** ⇒ 绝大多数孤儿是**本轮造好却被当场弃掉的那枚新提交**
 * (CAS 没抢到 / 落地后自证不过),不是被推进的旧 tip;快进式推进结构上产不出孤儿
 * (`casUpdateRef` 对非快进 fail-closed)。所以这一腿的调用点是**弃落出口**,不是成功出口 ——
 * 给正常落地的 parentSha 打 tag 只会把每次落地变成 tag 噪声。
 *
 * 三条不可漂的写法:
 *  ① **命名族不变**:`lost-commit/wip-<档>-<sha7>`,`git-sync-converge` 的 `conv` 档一字不动
 *     (它的镜像测试钉着 `lost-commit/wip-conv-947ef34`);
 *  ② **打完必须 `pack-refs`**:嵌套 depth≥2 的 ref 会被宿主清理层静默删掉(§5b「嵌套 ref 存续」),
 *     tag 消失 = 30a 重新判红,等于这条腿自己失效;
 *  ③ **永不抛**:备份是善后,不能把落地器本身炸掉;但失败必须出声(log + 留痕),
 *     "没备份成功"绝不写成"已备份"(§0.3)。
 *  ④ **同 tree 去重**:顶层树已在 `lost-commit/*` 或分支/远端可达面 ⇒ 只记台账、不打 tag
 *     (与门 30a 的 tree 等价放行面一致;实测 22k tag 里大量是同一份内容被反复备份)。
 *
 * 留痕 `.ihui-agent/state/orphan-backup.jsonl` 是给 §29 那条"保留期 30 天、GC 由维护者人工触发"
 * 用的名单:守门不擅删 tag,但必须有人能一次列出"这台机器替谁留了债"。
 *
 * 纪律:本文件只放判据 + 一次 IO,不 import 任何调用方(叶子模块不得反向依赖主文件 ⇒ 成环);
 * 无 CLI 主流程(门 194 的 isDirectRun 那一格对纯 lib 不适用,顶层不得有 main)。
 */
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, renameSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = resolve(HERE, '..', '..')

/** §29 命名族前缀;30a 的"已备份"判据只认 refs/tags/lost-commit/* 的 sha 直等,不看中段。 */
export const ORPHAN_TAG_PREFIX = 'lost-commit/wip-'

/**
 * 纯函数:孤儿提交的备份 ref 名。
 * @param {string} sha 7-40 位十六进制;形状不对返回 null(调用方必须把 null 当"未备份"报出来)
 * @param {string} kind 产出方档位:conv(收敛器)/ land(落地器)/ uni(归并器)/ merge(台账合并器)
 */
export function orphanBackupRefName(sha, kind = 'conv') {
  const s = String(sha || '').trim()
  if (!/^[0-9a-f]{7,40}$/.test(s)) return null
  if (!/^[a-z]{2,8}$/.test(String(kind))) return null
  return `${ORPHAN_TAG_PREFIX}${kind}-${s.slice(0, 7)}`
}

/** 派生 git 一律显式 stdio + windowsHide(§5b 派生进程纪律 / §12g;漏此参数在守护下必弹控制台窗)。 */
function gitAt(root, args) {
  try {
    const out = execFileSync('git', ['-C', root, ...args], {
      encoding: 'utf8',
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 1 << 24,
    })
    return String(out || '').trim()
  } catch {
    return null
  }
}

/**
 * 纯判据 + 一次 IO:候选提交的**顶层树**是否已存在于"已备份 / 已落地"面(同 tree 去重)。
 *
 * 两道面与门 30a 的放行面按行为规格(改这里之前先读 check-commit-loss-guard.mjs 的 tree 等价档):
 *  ① `refs/tags/lost-commit/*` 下任一已备份提交的顶层树 —— 即 30a 的 backedTrees;
 *  ② `refs/heads` / `refs/remotes` 可达提交的顶层树 —— 即 30a 的 `git log --all --format=%T`
 *     (:1997-2038 那条 tree 等价放行)。
 * 只比**顶层树 OID**(顶层树相等 = 全仓内容逐字相等),不做子树包含 —— 30a 的 tree 等价本身就是
 * 顶层树粒度,这里多推一步反而会让"同内容副本"的语义漂开(§0.6 同一件事只许一份判据)。
 * 2026-11-04 实测:23,115 个 ref 下 `for-each-ref --format='%(refname)%09%(tree)'` ~0.85-1.0s,
 * `git log --format=%T --branches --remotes` ~2.2-2.4s;只在最终弃落出口调用,不进热路径。
 *
 * 取不到(命令失败)⇒ 返回 null(不判定)。调用方按"没命中"处理、照常打 tag:
 * 去重只能减少噪声,不能因为判据失灵反而漏备份(§0.3 未判定 ≠ 已备份)。
 *
 * @returns {{hit:'lost-commit-tag'|'reachable-history', detail:string}|null}
 */
export function findTreeAlreadyPresent(root, tree, runner = gitAt) {
  const t = String(tree || '').trim()
  if (!/^[0-9a-f]{40}$/.test(t)) return null
  const tagOut = runner(root, ['for-each-ref', '--format=%(refname)%09%(tree)', 'refs/tags/lost-commit'])
  if (tagOut !== null) {
    for (const line of String(tagOut).split('\n')) {
      const [refName, treeSha] = line.split('\t')
      if (treeSha === t) return { hit: 'lost-commit-tag', detail: refName }
    }
  }
  const histOut = runner(root, ['log', '--format=%T', '--branches', '--remotes'])
  if (histOut !== null) {
    if (String(histOut).split('\n').some((line) => line.trim() === t)) {
      return { hit: 'reachable-history', detail: 'refs/heads|refs/remotes' }
    }
  }
  return null
}

/**
 * 把一枚当场弃掉的提交按 §29 备份成 annotated tag 并 pack-refs,再追一行留痕。
 * 幂等:同名 ref 已在 ⇒ 只报 already,不重复打、不撞名。
 * 同 tree 去重:顶层树已在 lost-commit tag / 分支远端可达面 ⇒ 只记台账、不打 tag(见上条判据)。
 * @returns {{ok:boolean, ref:string|null, already?:boolean, dedup?:boolean, why:string}}
 */
export function backupOrphanCommit({
  sha,
  why = '未署名弃落',
  kind = 'conv',
  root = REPO_ROOT,
  logger = () => {},
  runner = gitAt,
  ledgerFile = resolve(root, '.ihui-agent', 'state', 'orphan-backup.jsonl'),
  now = new Date(),
} = {}) {
  const ref = orphanBackupRefName(sha, kind)
  if (!ref) {
    logger(`⚠️ 孤儿提交备份未执行:sha 形状不对(${String(sha).slice(0, 12)})或档名不合法(${kind})—— 未备份不等于不需要备份`)
    return { ok: false, ref: null, why: 'bad-sha-or-kind' }
  }
  const s = String(sha).trim()
  /**
   * 回收本次 tag 尝试留下的锁(2026-12-06 立)。
   *
   * 立因:`.husky/reference-transaction` 的 history-guard 段自 2026-11-22 起在引用事务层
   * 拒绝创建 `refs/tags/lost-commit/*`,但它在 prepared 阶段 exit 1 后**不会**回收 `.lock`
   * (git 认为事务已由钩子处置)。于是每枚孤儿都留一枚 41 字节锁,实测曾积 635 枚(最老 2041s),
   * 把这条腿自己堵死。本函数只删**本次专属**路径(sha 唯一,撞不到别人的活锁),删不掉就算了。
   */
  const reapTagLock = () => {
    try {
      const gd = String(runner(root, ['rev-parse', '--absolute-git-dir']) ?? '').trim()
      if (!gd) return
      const lockPath = join(gd, 'refs', 'tags', `${ref}.lock`)
      if (!existsSync(lockPath)) return
      // 本机文件系统对**删除类**操作有一层拦截（unlink/Remove-Item/del 全部静默无效，
      // 与"移走 pack 必须 Move-Item 而不是 Remove-Item"是同一层），只有改名生效。
      // 所以这里不是 unlink，而是 rename 到 gitdir 内的非 ref 目录（放 `refs/` 下会被
      // git 当成 ref 名报 bad object，见 2026-11-22 那次 .stale-* 事故）。
      const parking = join(gd, 'ihui-quarantine', 'reaped-tag-locks')
      mkdirSync(parking, { recursive: true })
      renameSync(lockPath, join(parking, `${ref.replace(/\//g, '__')}.lock.${Date.now()}`))
    } catch {
      // 清不掉不能反过来说备份成了:调用方照样按 tag-failed / threw 处理
    }
  }
  const writeLedger = (fields) => {
    try {
      mkdirSync(dirname(ledgerFile), { recursive: true })
      appendFileSync(
        ledgerFile,
        JSON.stringify({
          at: now.toISOString(),
          sha: s,
          kind,
          why: String(why).slice(0, 200),
          ...fields,
        }) + '\n',
        'utf8',
      )
    } catch (e) {
      // 留痕写不进不能反过来说没备份:tag 已是既成事实,这里只出声
      logger(`⚠️ 孤儿备份留痕未写入 ${ledgerFile}:${String(e?.message ?? e).slice(0, 120)} —— 名单缺这一行`)
    }
  }
  try {
    if (runner(root, ['rev-parse', '--verify', '--quiet', `refs/tags/${ref}`]) !== null) {
      return { ok: true, ref, already: true, why: 'already-tagged' }
    }
    // 2026-11-04 治本(失败沉积单向增长):同 tree 去重。顶层树已在 lost-commit tag 或分支/远端可达面
    // ⇒ 内容已有等价副本,30a 的 tree 等价档会放行,再打一枚 tag 只是纯噪声;只记台账留痕。
    const tree = runner(root, ['rev-parse', '--verify', '--quiet', `${s}^{tree}`])
    const dedup = tree ? findTreeAlreadyPresent(root, tree, runner) : null
    if (dedup) {
      writeLedger({ ref: null, dedup: dedup.hit, tree: String(tree).trim(), detail: dedup.detail })
      logger(
        `🛟 孤儿 ${s.slice(0, 7)} 的树 ${String(tree).trim().slice(0, 10)} 已在 ${dedup.detail} 的可达面 ⇒ 只记台账、不再加 tag(§29 同 tree 去重)`,
      )
      return { ok: true, ref: null, dedup: true, why: `tree-already-${dedup.hit}` }
    }
    const tagged = runner(root, [
      'tag',
      ref,
      s,
      '-m',
      `孤儿提交(${why}):已 commit-tree 而未进任何 ref,按 §29 零损失备份`,
    ])
    if (tagged === null) {
      reapTagLock()
      logger(`⚠️ 孤儿提交备份失败(git tag 未成):${ref} → ${s.slice(0, 12)} —— 30a 会继续把它记成未备份`)
      return { ok: false, ref, why: 'tag-failed' }
    }
    // 嵌套 ref 不 pack 就会被宿主清理层删掉(§5b),tag 消失 = 这条腿静默失效
    runner(root, ['pack-refs', '--all', '--prune'])
    writeLedger({ ref })
    logger(`🛟 已备份孤儿提交为 ${ref}(否则守门 30a 会让每一次提交都被逼跳门)`)
    return { ok: true, ref, why: 'tagged' }
  } catch (e) {
    reapTagLock()
    logger(`⚠️ 备份孤儿提交异常:${String(e?.message ?? e).slice(0, 120)}`)
    return { ok: false, ref, why: 'threw' }
  }
}

/**
 * 中间轮次的**只记台账**出口(2026-11-04 立,第五单)。
 *
 * 立因:plan-tasks-merge / git-sync-converge 这类"每轮按当时 HEAD 现读重算"的 CAS 循环里,
 * 中间轮次造出的 sha 结构上会被下一轮取代 —— 但它们的载荷**不是**同一批 blob(每轮重算),
 * 所以不能照搬 object-space-land 的"内容必然被下一轮覆盖"论证。保守收法是把中间 sha 记进
 * 同一本 jsonl 台账(**只记不 tag**),末枚才走 backupOrphanCommit 打 tag。
 *
 * 三条界线(不得漂):
 *  ① 本函数**只追加台账**,不建 ref、不 pack-refs ⇒ 它对 30a 的 `--list-unbacked` 完全不可见;
 *     30a 看到的仍是"这枚没有 tag ⇒ 未备份"。台账不是备份,不得据此放宽任何门(§12e)。
 *  ② 台账字段带 `superseded:true` + `ref:null`,与真备份行(`ref:lost-commit/...`)可机读区分。
 *  ③ 写不进台账不反过来说"已处理":返回 ok:false,调用方按告警出声。
 */
export function recordAbandonedCommit({
  sha,
  why = '中间轮次被下一轮取代',
  kind = 'conv',
  root = REPO_ROOT,
  ledgerFile = resolve(root, '.ihui-agent', 'state', 'orphan-backup.jsonl'),
  now = new Date(),
} = {}) {
  const s = String(sha || '').trim()
  if (!/^[0-9a-f]{40}$/.test(s) || !orphanBackupRefName(s, kind)) {
    return { ok: false, ref: null, why: 'bad-sha-or-kind' }
  }
  try {
    mkdirSync(dirname(ledgerFile), { recursive: true })
    appendFileSync(
      ledgerFile,
      JSON.stringify({
        at: now.toISOString(),
        sha: s,
        kind,
        why: String(why).slice(0, 200),
        ref: null,
        superseded: true,
      }) + '\n',
      'utf8',
    )
    return { ok: true, ref: null, why: 'ledger-only' }
  } catch (e) {
    return { ok: false, ref: null, why: `ledger-write-failed:${String(e?.message ?? e).slice(0, 120)}` }
  }
}

/** §22c:镜像测试直接吃这份判据,不在测试里复制。 */
export const __test__ = {
  orphanBackupRefName,
  backupOrphanCommit,
  findTreeAlreadyPresent,
  recordAbandonedCommit,
  ORPHAN_TAG_PREFIX,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
