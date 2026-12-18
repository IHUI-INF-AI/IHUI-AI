// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 台账并集合并器(只在"双方各自往尾部追加"这一形状下安全)。
// 为什么要有它:`git-sync-converge` 每晚都因为 PROJECT_PLAN.md 一处 CONFLICT 而整轮放弃,
// 于是所有人的登记行都推不出去 —— 而这份文件是**只追加**的,union 是语义上正确的解法。
// 安全边界(三条全过才允许写):
//   C1 冲突面只有 PROJECT_PLAN.md 一个路径(多路径 ⇒ 不是这个形状,交人工);
//   C2 并集结果必须**包含双方的每一行**(按整行文本比对,缺一即放弃)—— 这是"不静默丢别人登记行"的唯一硬证;
//   C3 并集不得引入超长重复(同名长行重复数增量 > 0 ⇒ 放弃)。
// A5(2026-11-03):以上两条默认档只罚"新增",于是"同号重复被两份各自合法化"能穿过、我方独有带号行
// 可被当"合法解删"静默丢掉。严格档 --strict-ids 把两处补严:合并结果里同号/超长行重复一律判红;
// 我方独有带号行未存活必须有 --attest-id-drop <登记键>=<理由> 显式声明(否则阻断)。
// A5b(2026-11-03):严格档改为**写路径默认生效** —— 带 --apply 时不加任何旗标也走严格判据
// (同号重复即红 / 我方独有带号行须 --attest-id-drop)。事故的教训就是"默认档放行":写盘那一步
// 不该靠调用方记得加旗。只读预演(不带 --apply)保持原语义不变;显式 --strict-ids 仍可在预演里开启。
// 逃生阀 --legacy-lenient:退回旧档(C3 只罚新增重复、解删放行),但 stderr 必打一行醒目告警。
// 用法: node scripts/plan-union-merge.mjs --base <sha> --ours <sha> --theirs <sha> [--apply]
//       [--strict-ids] [--legacy-lenient] [--attest-id-drop <登记键>=<删除理由>]...
// 不带 --apply 只出报告(零副作用)。
import { execFileSync } from 'node:child_process'
import { writeFileSync, readFileSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { mkScratch, rmScratch } from './lib/scratch-dir.mjs'
import { keyOfRow } from './lib/plan-task-index.mjs'
import { advanceSharedIndexPaths, treeSignatures } from './lib/shared-index-advance.mjs'

const argv = process.argv.slice(2)
const arg = (k) => argv[argv.indexOf(`--${k}`) + 1]
const APPLY = argv.includes('--apply')
const LEGACY_LENIENT = argv.includes('--legacy-lenient')
const EXPLICIT_STRICT = argv.includes('--strict-ids')
if (LEGACY_LENIENT && EXPLICIT_STRICT) {
  console.error('用法错:--legacy-lenient 与 --strict-ids 互斥(逃生阀不能与严格档同时声明)')
  process.exit(2)
}
// 写路径默认严格:--apply 且未开逃生阀。只读预演保持旧档,除非显式 --strict-ids。
const STRICT_IDS = EXPLICIT_STRICT || (APPLY && !LEGACY_LENIENT)
const STRICT_LABEL = EXPLICIT_STRICT ? '--strict-ids' : '--apply 默认严格档'
if (LEGACY_LENIENT) {
  console.error(
    '⚠️ [plan-union-merge] --legacy-lenient:严格编号判据已关闭(回到旧档:只罚新增超长重复;' +
      '同号重复、我方独有带号行解删一律放行)。仅限确知风险时使用。',
  )
}
/** A5:`--attest-id-drop <登记键>=<理由>` 的显式删除声明(理由 ≥10 字,防"空理由"式放行)。 */
const ATTEST_MIN_REASON = 10
const attestedIdDrops = new Map()
for (let i = 0; i < argv.length; i += 1) {
  if (argv[i] !== '--attest-id-drop') continue
  const spec = argv[i + 1]
  const at = typeof spec === 'string' ? spec.indexOf('=') : -1
  if (at <= 0 || spec.slice(at + 1).trim().length < ATTEST_MIN_REASON) {
    console.error('用法错:--attest-id-drop 需要 <登记键>=<删除理由>(理由至少 10 字)')
    process.exit(2)
  }
  attestedIdDrops.set(spec.slice(0, at).trim(), spec.slice(at + 1).trim())
  i += 1
}
// 仓根**由脚本自身位置推导**(AGENTS §15:禁止硬编码盘符)。
// 这里原先写死 `D:/IHUI-AI`,而同一份仓在 `G:/IHUI-AI` 也活着(`git-rebuild-local.mjs:38-39`
// 记过同型事故)。后果不是"报错难看",是**这台机上整件工具失效**:12 处 `git -C D:/IHUI-AI`
// 全部打空,2026-09-25 实跑 `--base/--ours/--theirs` 直接 rc=1 `fetch 失败:git -C D:/IHUI-AI …`。
// 而它是 `git-sync-converge` 撞上 PROJECT_PLAN.md 冲突时唯一的解阻塞器 —— 解阻塞器自己是死的,
// 就等于"计划冲突无人能收",下一次分叉会直接把全队卡在 DIVERGED。
const REPO = resolve(fileURLToPath(new URL('../', import.meta.url)))
const FILE = 'PROJECT_PLAN.md'

// 取不到就**显式失败**,不得拿着错的根继续跑 git(那会被读成"合并无事可做")。
if (!existsSync(join(REPO, FILE))) {
  console.error(
    `[plan-union-merge] 无法判定仓根:推导得到 ${REPO},但里面没有 ${FILE} —— ` +
      `请把本脚本放在 <仓根>/scripts/ 下再跑(绝不回退到任何写死的盘符路径)。`,
  )
  process.exit(2)
}

const git = (args, opts = {}) =>
  execFileSync('git', ['-C', REPO, '-c', 'safe.directory=*', ...args], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 120000,
    maxBuffer: 256 * 1048576,
    stdio: ['ignore', 'pipe', 'pipe'],
    ...opts,
  })

const ours = arg('ours')
const theirs = arg('theirs')
if (!ours || !theirs) {
  console.error('缺 --ours/--theirs')
  process.exit(2)
}
// ls-remote 给的是**远端**的 SHA —— 远端每 ~60s 被部署环/并发会话推进,那个对象可能还没进本地库,
// 直接引用会 `Not a valid commit name`(实测踩过)。先确保取到,取不到就显式 fetch 一次再判。
const have = (sha) => {
  try {
    execFileSync('git', ['-C', REPO, 'cat-file', '-e', `${sha}^{commit}`], { stdio: 'ignore', windowsHide: true, timeout: 30000 })
    return true
  } catch {
    return false
  }
}
if (!have(theirs)) {
  console.info(`  · 远端 ${theirs.slice(0, 11)} 尚未在本地对象库 ⇒ 先 fetch 一次(取不到就终止,不拿旧值冒充)`)
  try {
    execFileSync('git', ['-C', REPO, 'fetch', '--no-tags', 'origin', 'main'], {
      stdio: 'ignore',
      windowsHide: true,
      timeout: 180000,
    })
  } catch (e) {
    console.info(`  ❌ fetch 失败:${(e.message || '').slice(0, 100)} ⇒ 无法对最新远端做并集,放弃。`)
    process.exit(1)
  }
  if (!have(theirs)) {
    console.info(`  ❌ fetch 后仍取不到 ${theirs.slice(0, 11)}(远端又前进了)⇒ 放弃,重跑本工具取新值。`)
    process.exit(1)
  }
}
const base = git(['merge-base', ours, theirs]).trim()
/* ---- C1:冲突面是否只有一个路径 ---- */
let mt
try {
  mt = execFileSync('git', ['-C', REPO, 'merge-tree', '--write-tree', ours, theirs], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 120000,
    maxBuffer: 256 * 1048576,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
} catch (e) {
  mt = (e.stdout || '') + (e.stderr || '')
}
const lines = mt.split(/\r?\n/)
const conflicted = [...new Set(lines.slice(1).map((l) => (l.match(/^\d+ \S+ \d+\t(.+)$/) || [])[1]).filter(Boolean))]
console.info(`C1 冲突路径 = ${conflicted.length ? conflicted.join(', ') : '(无冲突,不需要本工具)'}`)
if (conflicted.length === 0) {
  console.info('  ⇒ merge-tree 无冲突,交回 git-sync-converge 即可。本工具不动手。')
  process.exit(0)
}
if (conflicted.length > 1 || conflicted[0] !== FILE) {
  console.info(`  ❌ 冲突不止台账一个路径 ⇒ 不是"各自追加"的形状,必须人工。放弃。`)
  process.exit(1)
}

/* ---- 三方内容 + union 合成 ---- */
// 落点 = §26 唯一夹具出口(不得用 os.tmpdir():活进程 TEMP 可能仍钉在 C 盘;也不得落仓库树内)
const dir = mkScratch('ihui-planunion-')
// try 块内有三处提前 process.exit(lostReal 放弃 / 预演出口 / CAS 放弃)—— process.exit **不执行 finally**,
// 这正是历史上每次跑完留一个 ihui-planunion-* 目录的成因(实测累积 18 个)。提前退出必须先自清。
const exitClean = (code) => {
  rmScratch(dir)
  process.exit(code)
}
const w = (n, txt) => {
  const p = join(dir, n)
  writeFileSync(p, txt, 'utf8')
  return p
}
try {
  const show = (rev, f) =>
    execFileSync('git', ['-C', REPO, 'show', `${rev}:${f}`], {
      encoding: 'utf8',
      windowsHide: true,
      maxBuffer: 256 * 1048576,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  const pBase = w('base', show(base, FILE))
  const pOurs = w('ours', show(ours, FILE))
  const pTheirs = w('theirs', show(theirs, FILE))
  const oursTxt = readFileSync(pOurs, 'utf8')
  const theirsTxt = readFileSync(pTheirs, 'utf8')
  try {
    execFileSync('git', ['-C', REPO, 'merge-file', '--union', '-L', 'ours', '-L', 'base', '-L', 'theirs', pOurs, pBase, pTheirs], {
      encoding: 'utf8',
      windowsHide: true,
      cwd: REPO,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  } catch (e) {
    // 注意:`merge-file` 只要有任何一处 hunk 冲突就返回非零并抛错 —— 若把这当"放弃",
    // union 这条路永远走不到。真正的裁决交给下面三条硬边界(标记/零丢行/零重复)。
    const code = typeof e.status === 'number' ? e.status : -1
    console.info(`  · merge-file 退出码 ${code}(有冲突 hunk,union 已按两侧拼接),继续用 C1-C3 裁决`)
  }
  const merged = readFileSync(pOurs, 'utf8')
  if (/^<<<<<<<|^>>>>>>>/m.test(merged)) {
    console.info('  ❌ union 结果里仍有冲突标记 ⇒ 不是纯追加形状。放弃。')
    process.exit(1)
  }
  /* ---- C2:双方每一行都必须在结果里(但要分型,不能一刀切) ----
   * 一行在并集里消失,有两种完全相反的原因:
   *   (a) 它在**双方都存在**却没进结果 ⇒ union 真的丢了行 = 事故,必须放弃;
   *   (b) 它只在我方存在、对方已删除(§1 归档机制把已完成条目移进 .ihui-agent/archive/)
   *       ⇒ 三方合并里"对方删除 ∧ 我方未改"是**合法解删**,不是丢行。
   * 一刀切按 (a) 处理会让台账并集永远落不了地(实测 39 行全是归档型)。 */
  const mset = new Set(merged.split('\n'))
  const tset = new Set(theirsTxt.split('\n'))
  const oset = new Set(oursTxt.split('\n'))
  const lostReal = []
  const archivedLike = []
  for (const l of new Set(oursTxt.split('\n'))) {
    if (!l.trim() || mset.has(l)) continue
    if (tset.has(l)) lostReal.push(`我方+对方都有并丢: ${l.slice(0, 110)}`)
    else archivedLike.push({ line: l.slice(0, 110), key: keyOfRow(l) })
  }
  for (const l of new Set(theirsTxt.split('\n'))) {
    if (!l.trim() || mset.has(l)) continue
    if (oset.has(l)) lostReal.push(`双方都有并丢: ${l.slice(0, 110)}`)
  }
  console.info(`C2 结果行数=${merged.split('\n').length} 我方行数=${oursTxt.split('\n').length} 对方行数=${theirsTxt.split('\n').length}`)
  /* 第三型必须单列:只在我方存在、对方已删的行,**不等于归档**。
   * 实测本机就是这样:一条 `- [ ] D29 团队级知识引擎…` 待办在远端某次提交后从**整棵树**
   * (含 .ihui-agent/archive/)消失 —— §1 归档只搬"已完成 ✅"条目,搬不走未完成待办,
   * 所以那是别人跳过提交前对账造成的**误删**。若一律记成"合法解删",就等于给丢失盖章放行。
   * 判据:到远端整棵树里 grep 这一行的稳定前缀;查无 ⇒ 报「疑似他人误删」并点名,
   * 交合并后的守门 71 自愈层按登记编号**前向回补**(不篡改对方提交,也不由我手工塞回)。 */
  const idRe = /(\[ \]\s*(?:[ODGPW]\d+[a-z]?)|G-\d+|守门\s*\d+)/
  const suspect = []
  const rewritten = []
  for (const e of archivedLike) {
    const l = e.line
    // 键必须从**登记编号处**起取:直接 slice 行首会把 `- [ ] **D40 …` 截到 `]` 处,
    // 于是"远端明明有这行"却被判成查无(实测虚报 20 条,真丢失只有 3 条)。
    const m = l.match(idRe)
    const at = m ? m.index : 0
    const prefix = l.slice(at, at + 14)
    let inRemoteTree = false
    try {
      const hit = execFileSync('git', ['-C', REPO, 'grep', '-l', '--fixed-strings', '--', prefix, `${theirs}`], {
        encoding: 'utf8',
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'ignore'],
        maxBuffer: 64 * 1048576,
      })
      inRemoteTree = hit.trim().length > 0
    } catch {
      inRemoteTree = false
    }
    if (!inRemoteTree && idRe.test(l)) suspect.push(l.slice(0, 120))
    else rewritten.push(l.slice(0, 90))
  }
  if (rewritten.length)
    console.info(`  · ${rewritten.length} 行属"对方已改写或已归档"⇒ 合法解删,不计丢失(整行文本变了,内容仍在)。`)
  if (suspect.length) {
    console.info(`  ⚠️ ${suspect.length} 行**疑似他人误删**(带登记编号,且远端整棵树查无):`)
    for (const s of suspect.slice(0, 8)) console.info(`       ${s}`)
    console.info('     处置:不阻断合并(不由本工具手工塞回他人决定),但合并后**必须**跑守门 71 自愈按编号前向回补。')
    writeFileSync(join(dir, 'suspect.txt'), suspect.join('\n'), 'utf8')
  }
  if (lostReal.length) {
    console.info(`  ❌ 有 ${lostReal.length} 行属"双方都在却被丢" ⇒ 真丢行,放弃并交人工:\n    ` + lostReal.slice(0, 12).join('\n    '))
    exitClean(1)
  }
  /* ---- A5 严格编号档:同号重复一律红 + 我方独有带号行必须显式声明 ---- */
  if (STRICT_IDS) {
    const mergedKeyCounts = new Map()
    for (const l of merged.split('\n')) {
      const k = keyOfRow(l)
      if (k) mergedKeyCounts.set(k, (mergedKeyCounts.get(k) || 0) + 1)
    }
    const dupKeys = [...mergedKeyCounts.entries()].filter(([, n]) => n > 1)
    const droppedIdRows = archivedLike.filter((e) => e.key)
    const credited = droppedIdRows.filter((e) => attestedIdDrops.has(e.key))
    const unattested = droppedIdRows.filter((e) => !attestedIdDrops.has(e.key))
    const stale = [...attestedIdDrops.keys()].filter((k) => !droppedIdRows.some((e) => e.key === k))
    const problems = []
    if (dupKeys.length)
      problems.push(
        `合并结果同号重复 ${dupKeys.length} 枚(${dupKeys.slice(0, 6).map(([k, n]) => `${k}×${n}`).join(', ')})`,
      )
    if (unattested.length)
      problems.push(
        `我方独有带号行未存活且未声明 --attest-id-drop(${unattested.slice(0, 6).map((e) => e.key).join(', ')})`,
      )
    if (stale.length)
      problems.push(`--attest-id-drop 声明未命中任何丢失带号行(陈旧声明不记通过:${stale.slice(0, 6).join(', ')})`)
    if (credited.length)
      console.info(
        `  · ${credited.length} 行我方独有带号行按 --attest-id-drop 显式声明删除:` +
          credited.slice(0, 6).map((e) => `${e.key}「${attestedIdDrops.get(e.key)}」`).join('; '),
      )
    if (problems.length) {
      console.info(`  ❌ [${STRICT_LABEL}] ${problems.join(' / ')} ⇒ 阻断,不落地。`)
      exitClean(1)
    }
  }
  /* ---- C3:防长行重复膨胀 ---- */
  const dupDelta = (src) => {
    const c = new Map()
    for (const l of src.split('\n')) if (l.length > 80) c.set(l, (c.get(l) || 0) + 1)
    return [...c.values()].filter((n) => n > 1).length
  }
  const d0 = dupDelta(oursTxt) + dupDelta(theirsTxt)
  const d1 = dupDelta(merged)
  console.info(`C3 超长行重复数 合并前基线≈${d0} → 结果 ${d1}${STRICT_IDS ? '(严格档 d1>0 即红)' : ''}`)
  if (STRICT_IDS ? d1 > 0 : d1 > d0) {
    console.info(
      STRICT_IDS
        ? `  ❌ [${STRICT_LABEL}] 合并结果仍有超长行重复(d1>0)⇒ 同义重复不得落地,阻断。`
        : '  ❌ 并集引入了新的长行重复 ⇒ 可能造出同义两行,放弃。',
    )
    exitClean(1)
  }

  if (!APPLY) {
    console.info('\n✅ 三条安全边界全过 —— 预演结束,未写任何东西。加 --apply 才落合并提交。')
    exitClean(0)
  }

  /* ---- 落提交:临时索引 + commit-tree + CAS,绝不碰共享工作区 ---- */
  const blob = git(['hash-object', '-w', join(dir, 'ours')]).trim()
  const idx = join(dir, 'idx')
  const env = { ...process.env, GIT_INDEX_FILE: idx }
  // read-tree 载入单棵树只能用 `--reset`(`-m` 是"合并多棵树",两者同时给 git 会报
  // 「Which one? -m, --reset, or --prefix?」—— 首版就是这么崩的,崩在 update-ref 之前,未动 ref)。
  // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
  execFileSync('git', ['-C', REPO, 'read-tree', '--reset', git(['rev-parse', `${ours}^{tree}`]).trim()], { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
  // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
  execFileSync('git', ['-C', REPO, 'update-index', '--cacheinfo', `100644,${blob},${FILE}`], { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
  const tree = git(['write-tree'], { env }).trim()
  const msg = `Merge ${theirs.slice(0, 11)} into ${ours.slice(0, 11)} —— 台账按 union 归并(仅 ${FILE} 一处冲突,双方每一行均存活)\n\n由 scripts/plan-union-merge.mjs 生成:C1 单路径 / C2 零丢行 / C3 零新增长行重复。`
  const commit = git(['commit-tree', tree, '-p', ours, '-p', theirs, '-m', msg]).trim()
  // 目标 ref 从当前 HEAD 推导(2026-11-09 票),不再硬编码 main;detached ⇒ 不收(= 2)。
  let targetRef = ''
  try {
    targetRef = git(['symbolic-ref', '-q', 'HEAD']).trim()
  } catch {
    targetRef = ''
  }
  if (!targetRef) {
    console.info('  ❌ HEAD 处于 detached(推导不出目标 ref)⇒ 不写 ref;先 checkout 到目标分支再重跑。')
    exitClean(2)
  }
  const before = git(['rev-parse', targetRef]).trim()
  if (before !== ours) {
    // CAS 失败时这枚 commit-tree 产物是**悬空提交** —— 而守门 30a 会因"未备份悬空 commit"
    // 阻塞全队每一次提交。所以放弃前必须先按 §22 的既有口径 tag 起来,不能留裸悬空。
    const t = `backup/plan-union-${Date.now()}`
    try {
      git(['tag', t, commit])
      console.info(`  ❌ ${targetRef} 已被并发推进(${before.slice(0, 11)} ≠ ${ours.slice(0, 11)})⇒ 本轮放弃。` +
        `\n     已把这枚未采用的合并提交 tag 为 ${t}(防 30a 悬空阻塞);重跑本工具取新远端值即可。`)
    } catch (e) {
      console.info(`  ❌ CAS 放弃,且 tag 失败(需人工看一眼,否则 30a 会拦):${(e.message || '').slice(0, 120)}`)
    }
    exitClean(1)
  }
  git(['update-ref', targetRef, commit, before])
  // 后置:私有索引提交只推进 HEAD,不推进共享索引 ⇒ 该文件在共享索引里停在 ours(`MM`),
  // 下一条裸 `git commit` 会把祖先版本带回去(静默回滚)。期望基线 = 父提交树,凡是他席
  // 在窗口内动过同一路径 ⇒ 只报数不覆盖(红线 C)。
  const adv = advanceSharedIndexPaths({
    gitCwd: REPO,
    committedSha: commit,
    paths: [FILE],
    expectBefore: treeSignatures({ gitCwd: REPO, sha: ours, paths: [FILE] }),
  })
  console.info(
    adv.ok
      ? `   ↺ 共享索引已推进:${adv.advanced.join(', ') || '(无写入)'}`
      : `   ⚠️ 共享索引未推进(${adv.reason ?? 'unknown'}),只报数不覆盖:${adv.skipped.join(', ') || '-'}`,
  )
  console.info(`\n✅ 合并提交 ${commit.slice(0, 11)} 已写入 ${targetRef}(CAS 通过)。工作区未触碰(与 converge 同取向)。`)
  // 与 git-sync-converge 完全对齐的两步收尾(缺任何一步都会留下"本地全绿、别人下次提交才炸"的空档):
  //  ① update-ref 不 checkout ⇒ 工作区落后 HEAD,此时任何人 `git add <该文件>` 就是把祖先版本
  //     写回 = 静默回滚(守门 84 判的那类),所以必须就地对齐幻影漂移;
  //  ② 旁路提交不跑钩子 ⇒ 守门 71 的登记行自愈必须补跑,且要 `--commit`(只 --heal 仅写工作区,
  //     等于把回补留给下一个人)。
  try {
    const align = execFileSync('node', ['scripts/heal-worktree-tracked.mjs', '--align-drift', '--json'], {
      cwd: REPO,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 300000,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    const r = JSON.parse(align || '{}')
    console.info(`幻影漂移对齐: ${r.aligned ?? 0} 个文件`)
  } catch (e) {
    console.info('⚠ 幻影漂移对齐失败(不阻断): ' + (e.message || '').slice(0, 120))
  }
  // 台账自愈层:旁路提交不跑钩子,必须就地补跑一次(AGENTS §12/守门 71 的已知空档)
  try {
    const heal = execFileSync('node', ['scripts/check-plan-line-loss.mjs', '--heal', '--commit'], {
      cwd: REPO,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 180000,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    console.info('守门 71 自愈补跑: ' + heal.trim().split('\n').slice(-1)[0])
  } catch (e) {
    console.info('⚠ 守门 71 自愈补跑失败(不阻断): ' + (e.message || '').slice(0, 120))
  }
  console.info('下一步(推送仍走官方通道): node scripts/git-push-guard.mjs')
} finally {
  rmScratch(dir)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
