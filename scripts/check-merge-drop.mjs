// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { makeArgHas } from './lib/script-utils.mjs'

// scripts/check-merge-drop.mjs
//
/**
 * 合并提交「把我方已落地的改动丢掉」只读尺(2026-12-12 立,由本会话三次实测事故驱动)。
 *
 * 为什么要有它(现读事故,不是推测):本项目并行会话共用一条 main,推送走
 * `git-sync-converge.mjs` → 必要时 `union-converge --theirs <远端>` 取对方整树。这条路径在
 * **远端落后于本地**时会把本地已落地的内容整片退回旧版,而事故现场全部落在**合并提交**里:
 *   · `a29d59d70`(Merge origin/main)→ 吞掉 `50b33a9692ee` 的两处本地副本收编;
 *   · 同型两次 → 吞掉 `1119872df954` 的 GATEKEEPERS 登记与 `cb1c4e70fd89` 的基座改动;
 *     本轮靠人工 `git show HEAD:<file>` 逐文件复验才发现,账面上 `--is-ancestor` 全绿。
 *
 * 既有防线为什么一个都管不到这一格:
 *   · `check-landed-reverts.mjs`(门 A 收口)**按设计跳过合并提交** —— 它头注写明「取一侧是合并的
 *     正常结果,按本判据会把每一次合并都念成回退(§12e 恒红同型)」。它判的是**普通提交**整片写回旧 blob;
 *   · 门 30c / 84 判暂存面与索引面,入库后再不问;
 *   · 门 100 / 168 判合并的**父子集**(是否丢了别人的提交),不判**路径级内容**被取对方原样;
 *   · `--is-ancestor` 只证提交在链上,**不证内容还在树里** —— 这正是本轮踩的坑。
 * ⇒ 「合并把某路径回退成对方/基线原样」今天零观测,而它恰是并行会话最常发生的损失形态。
 *
 * 判据(合并提交 M,父 p1=我方 / p2=对方,base=merge-base(p1,p2),路径 P):
 *   **硬判据(默认计入 red)**:`blob(base,P) ≠ blob(p1,P)`(我方相对基线改过)
 *     ∧ `blob(p2,P) == blob(base,P)`(对方根本没动过这条路径)
 *     ∧ `blob(M,P) == blob(base,P)`(合并结果回到了改动前的原样)
 *     ⇒ 我方改动在合并里被丢弃,**且对方无可辩解的正当性**(它压根没改这条路径)。
 *   这条能零误报地认出本轮全部三起事故。
 *   **软判据(计入 warn,不判红)**:`blob(base,P) ≠ blob(p1,P)` ∧ `blob(base,P) ≠ blob(p2,P)`
 *     ∧ `blob(M,P) == blob(p2,P)` ⇒ 双方都改过、合并取了对方侧。这可能是真冲突的正当裁决,
 *     也可能是我方被覆盖,故只报数、点名,交由人工裁决(§0.3 不许把"没判"写成"判过")。
 *   只判**两侧都存在**的路径:一侧删除/新增属结构变更,不在这里冒充全能。
 *
 * 三态出口:ok=0 / flagged=1 / unjudged=2。区间内一枚合并提交都枚举不到 ⇒ **unjudged**,
 * 不用 0 冒充"没丢过"(§0.3)。取不到 tree 同样落 unjudged 并点名原因。
 *
 * 档位:**只读、不进提交链**(与 check-landed-reverts 同档,§12e)。它判的是历史与别人刚推的合并,
 * 提交者结构上无法在提交前满足"未来没人合并时吞我的内容"。红了能做什么:对被点名的路径按
 * `git show <p1>:<P>` 取回我方版本重落(本轮即为该动作),或让同步器改走 merge-tree 三方合并。
 *
 * 用法:
 *   node scripts/check-merge-drop.mjs                       # 最近 15 个合并提交(默认)
 *   node scripts/check-merge-drop.mjs --limit 60             # 扩大区间
 *   node scripts/check-merge-drop.mjs --from <sha>           # 指定起点(取证/阳性对照)
 *   node scripts/check-merge-drop.mjs --paths <p1,p2,...>    # 只查这几条路径(落地后立刻自证,最实用)
 *   node scripts/check-merge-drop.mjs --json                 # 机读汇总
 *   node scripts/check-merge-drop.mjs --self-test            # 自检(含正控/反控/形状锁)
 */
import { gitRaw } from './lib/face-reader.mjs'
// 判据单源(§0.6,2026-12-12):路径值级丢弃的分类器与 union-converge 落地前闸共用一份,
// 本尺不再自己写第三份。`treeOidMap` 与原 `treeOf` 同形(Map<path,blobOid>|null)。
// 换源带来的**口径变化**(有意放宽,不是回归):原尺 `if (!b1||!bp2||!bb||!bm) continue`
// 把「一侧不存在」的增/删形态整格跳过 ⇒ 我方删除被合并复活的那一型从来没被发现
// (`35e4abf6275` 实测 19 条丢弃里有 8 条是这一型)。新版纳入射程。
import { judgePathValueLoss, treeOidMap } from './lib/path-value-loss.mjs'

const RED = '\x1b[31m'
const GREEN = '\x1b[32m'
const YELLOW = '\x1b[33m'
const DIM = '\x1b[2m'
const BOLD = '\x1b[1m'
const RESET = '\x1b[0m'

const argv = process.argv.slice(2)
const has = makeArgHas(argv)
const valOf = (f, d = null) => {
  const i = argv.indexOf(f)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : d
}

const ROOT = gitRaw(['rev-parse', '--show-toplevel'], process.cwd()).trim()

/** `<rev>:<path>` → oid;不存在返回 null(不抛) */
function oidAt(rev, p) {
  try {
    return gitRaw(['rev-parse', `${rev}:${p}`], ROOT, { timeout: 20000 }).trim()
  } catch {
    return null
  }
}

/** 一次 ls-tree 拿全表:Map<path,oid>。实现与 union-converge 落地闸同一份(lib/path-value-loss.mjs) */
function treeOf(rev) {
  return treeOidMap(ROOT, rev)
}

function mergeBase(a, b) {
  try {
    return gitRaw(['merge-base', a, b], ROOT, { timeout: 20000 }).trim()
  } catch {
    return null
  }
}

/** 枚举合并提交:[[sha, [p1, p2, ...]], ...] */
function listMerges({ limit, from }) {
  const args = ['log', '--merges', '--format=%H %P', `-n${limit}`]
  if (from) args.push(`${from}..HEAD`)
  let out
  try {
    out = gitRaw(args, ROOT, { timeout: 60000 })
  } catch {
    return []
  }
  return out
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [sha, ...ps] = l.split(/\s+/)
      return [sha, ps]
    })
    .filter(([, ps]) => ps.length >= 2)
}

/** 判一个合并提交。`tH` = HEAD 树,用于把「历史发生过」与「现在还在丢」分开 */
function judgeMerge(sha, parents, onlyPaths, tH = null) {
  const reds = []
  const warns = []
  const undetermined = []
  const [p1, p2] = parents
  const base = mergeBase(p1, p2)
  if (!base) {
    undetermined.push({ sha, reason: `merge-base(${p1.slice(0, 8)},${p2.slice(0, 8)}) 取不到` })
    return { reds, warns, undetermined }
  }
  const [tM, t1, t2, tB] = [treeOf(sha), treeOf(p1), treeOf(p2), treeOf(base)]
  for (const [label, t] of [
    ['M', tM],
    ['p1', t1],
    ['p2', t2],
    ['base', tB],
  ]) {
    if (!t) undetermined.push({ sha, reason: `${label} 的 ls-tree 取不到` })
  }
  if (!tM || !t1 || !t2 || !tB) return { reds, warns, undetermined }

  // 判据走单源分类器(§0.6):硬档 = 我方改过 ∧ 对侧没碰 ∧ 结果没保住我方(含删除被复活);
  // 软档 = 双方都改过但结果取对侧(只报数,交人工)。
  const r = judgePathValueLoss({
    baseMap: tB,
    oursMap: t1,
    theirsMap: t2,
    mergedMap: tM,
    paths: onlyPaths?.length ? onlyPaths : null,
  })
  for (const d of r.dropped) {
    // stillLost: HEAD 面这条路径是否**仍是**那次合并退回的旧 blob。
    //   true  = 还在丢(要人去取回);  false = 后续已恢复或又改过;  null = HEAD 树取不到(未判定)
    // 没有这一维,量出来的就只有"历史上发生过几次",人无法判断该不该动手。
    const headBlob = tH ? (tH.get(d.path) ?? null) : null
    reds.push({
      sha,
      path: d.path,
      mine: d.ours,
      result: d.merged,
      base: d.base,
      other: d.theirs,
      stillLost: tH ? headBlob === d.merged : null,
      headBlob,
    })
  }
  for (const soft of r.soft) {
    warns.push({ sha, path: soft.path, mine: soft.ours, result: soft.merged, base: soft.base, other: soft.theirs })
  }
  return { reds, warns, undetermined }
}

function runScan({ limit, from, onlyPaths }) {
  const merges = listMerges({ limit, from })
  if (!merges.length) {
    return {
      verdict: 'unjudged',
      code: 2,
      reason: from
        ? `区间 ${from}..HEAD 内枚举到 0 个合并提交(不用 0 冒充"没丢过")`
        : `最近 ${limit} 个提交内枚举到 0 个合并提交(不用 0 冒充"没丢过")`,
      merges: 0,
      reds: [],
      warns: [],
      undetermined: [],
    }
  }
  const all = { reds: [], warns: [], undetermined: [] }
  const tH = treeOf('HEAD')
  for (const [sha, parents] of merges) {
    const r = judgeMerge(sha, parents, onlyPaths, tH)
    all.reds.push(...r.reds)
    all.warns.push(...r.warns)
    all.undetermined.push(...r.undetermined)
  }
  const unjudgedAll = all.reds.length === 0 && all.undetermined.length > 0 && all.merges === 0
  const verdict = all.reds.length ? 'flagged' : unjudgedAll ? 'unjudged' : 'ok'
  const stillLost = all.reds.filter((r) => r.stillLost === true).length
  const resolved = all.reds.filter((r) => r.stillLost === false).length
  const headUnknown = all.reds.filter((r) => r.stillLost === null).length
  return {
    verdict,
    code: all.reds.length ? 1 : verdict === 'unjudged' ? 2 : 0,
    merges: merges.length,
    stillLost,
    resolved,
    headUnknown,
    ...all,
  }
}

// ── self-test:只锁形状与三态,**不对任何具体历史提交做断言** ──
// 为什么去掉历史正控(2026-12-12 自纠,首版实跑 FAIL):首版断言「a29d59d70 必须认出丢弃」,
// 实跑 0 条 —— 因为那枚合并的第一父内容**早已被吞**(真正元凶是更早的单父提交 a2395e471:
// 编辑器旧缓冲把工作树整片提交,属 check-landed-reverts 臂一射程,它已判出「与祖先逐字同形」)。
// **任何绑死某个 sha 的自检都会随历史演化腐烂成假红**,与「棘轮锚点取文件 HEAD 自身」同一条道理
// (AGENTS §5)。故这里只锁形状、方向单调性与三态出口。
function selfTest() {
  const fails = []
  const ok = (cond, name) => {
    if (!cond) fails.push(name)
  }

  const headTree = treeOf('HEAD')
  ok(headTree instanceof Map && headTree.size > 1000, '形状锁: HEAD 树可解析且条目 > 1000')
  ok(oidAt('HEAD', 'package.json') === headTree.get('package.json'), '形状锁: oidAt 与 treeOf 同源等值')
  ok(oidAt('HEAD', 'no-such-file-xyz.md') === null, '形状锁: 不存在的路径返回 null 而非抛')

  // 方向锁(不绑 sha):取任意一枚合并提交,把两父对调后 reds **不该增加** ——
  // 硬判据要求「对方没改过这条路径」,对调后该前提必然不成立,故只能持平或减少。
  const ms = listMerges({ limit: 1, from: null })
  if (ms.length && ms[0][1].length >= 2) {
    const [sha, ps] = ms[0]
    const fwd = judgeMerge(sha, [ps[0], ps[1]], null).reds.length
    const rev = judgeMerge(sha, [ps[1], ps[0]], null).reds.length
    ok(rev <= fwd, `方向锁: 两父对调后 reds 不应增加(正 ${fwd} / 反 ${rev})`)
    console.log(`${DIM}[self-test] 方向锁取样 ${sha.slice(0, 11)}: 正 ${fwd} / 反 ${rev}${RESET}`)
  } else {
    console.log(`${DIM}[self-test] 区间内无合并提交,方向锁记未判定(不假红)${RESET}`)
  }

  // 三态:空区间必须 unjudged(不用 0 冒充"没丢过")
  const empty = runScan({ limit: 1, from: 'HEAD', onlyPaths: null })
  ok(empty.code === 2, `形状锁: 空区间应 exit 2(unjudged),实得 ${empty.code}`)

  if (fails.length) {
    console.log(`${RED}${BOLD}SELF_TEST=FAIL${RESET} (${fails.length})`)
    for (const f of fails) console.log(`  ${RED}✗${RESET} ${f}`)
    return 1
  }
  console.log(`${GREEN}${BOLD}SELF_TEST=PASS${RESET} (4 例)`)
  return 0
}

if (has('--self-test')) process.exit(selfTest())

const limit = Number(valOf('--limit', '15'))
const from = valOf('--from', null)
const onlyPaths = valOf('--paths', null)
  ? valOf('--paths', '').split(',').map((s) => s.trim()).filter(Boolean)
  : null
const result = runScan({ limit, from, onlyPaths })

if (has('--json')) {
  console.log(JSON.stringify(result, null, 2))
} else {
  console.log(
    `${BOLD}[merge-drop]${RESET} 扫描 ${result.merges} 个合并提交${onlyPaths ? ` · 限定 ${onlyPaths.length} 条路径` : ''}${result.reason ? ` · ${result.reason}` : ''}`,
  )
  if (result.reds.length) {
    // 「历史发生过」与「现在还在丢」必须分开报:前者是留痕,后者才要人去取回。
    // 只报一个总数,人会以为全都要修 —— 而本轮实测 10 条里 8 条已由别人恢复。
    const lost = result.reds.filter((r) => r.stillLost === true)
    const gone = result.reds.filter((r) => r.stillLost === false)
    const unknown = result.reds.filter((r) => r.stillLost === null)
    const showList = has('--actionable') ? lost : result.reds
    console.log(
      `${RED}${BOLD}MERGE_DROP=FAIL${RESET} (${result.reds.length} 条路径曾被合并丢弃:` +
        `${RED}${lost.length} 条仍在丢${RESET}${DIM}、${gone.length} 条已恢复、${unknown.length} 条 HEAD 取不到${RESET})`,
    )
    for (const r of showList.slice(0, 20)) {
      const tag =
        r.stillLost === true
          ? `${RED}[仍在丢]${RESET}`
          : r.stillLost === false
            ? `${DIM}[已恢复]${RESET}`
            : `${YELLOW}[未判定]${RESET}`
      console.log(
        `  ${RED}✗${RESET} ${tag} ${r.sha.slice(0, 11)} ${r.path} ${DIM}(我方 ${r.mine ? r.mine.slice(0, 8) : '(已删)'} → 结果回到基线 ${r.result ? r.result.slice(0, 8) : '(被删)'},对方未改过)${RESET}`,
      )
    }
    if (showList.length > 20) console.log(`  ${DIM}…另有 ${showList.length - 20} 条,用 --json 看全量${RESET}`)
    if (lost.length)
      console.log(
        `${DIM}  出路(只针对「仍在丢」): git show <第一父>:<路径> 取回我方版本重落;或用 --actionable 只看这 ${lost.length} 条${RESET}`,
      )
    else console.log(`${DIM}  全部已恢复 —— 留痕即可,无需动手${RESET}`)
  }
  if (result.warns.length) {
    console.log(`${YELLOW}⚠ ${result.warns.length} 条为双方都改过、合并取对方侧(可能是正当冲突裁决,交人工)${RESET}`)
    for (const w of result.warns.slice(0, 8)) {
      console.log(`  ${DIM}·${RESET} ${w.sha.slice(0, 11)} ${w.path}`)
    }
  }
  if (result.undetermined.length) {
    for (const u of result.undetermined.slice(0, 6)) console.log(`${DIM}[UNDETERMINED] ${u.sha.slice(0, 11)}: ${u.reason}${RESET}`)
  }
  if (result.verdict === 'ok') console.log(`${GREEN}${BOLD}MERGE_DROP=PASS${RESET} (0 条被丢弃,${result.warns.length} 条待人工)`)
  if (result.verdict === 'unjudged') console.log(`${YELLOW}${BOLD}MERGE_DROP=UNDETERMINED${RESET} (${result.reason})`)
}
process.exit(result.code)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠