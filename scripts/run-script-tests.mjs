// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// scripts/run-script-tests.mjs
//
// 把 scripts/tests/*.test.mjs **全量**跑起来的一个入口。
//
// 为什么要它(2026-09-24 立):这个仓的守门链有 100+ 道门,几乎每道门都配了镜像测试
// (`node --test scripts/tests/<门>.test.mjs` 就写在 AGENTS/README 的"取证"一栏里),
// 但**没有任何入口把它们一起跑** —— CI 只逐名点了几个文件(现读:`grep -rho "scripts/tests/[^ ]*\.test\.mjs" .github/workflows/ | sort -u | wc -l`,2026-10-16 = 8 个),
// 而 `scripts/tests/` 的规模以 `--list` 末行为准(同日现读共 499 个;这里不钉数字,§0.1 凡数字现读)。
// 后果是判据改了、镜像测试红了也无人知晓(全量首跑就抓到 2 枚稳定红,而它们红在 origin/main 上)。
// 这是"造好没装车"的第三形态:测试写好了,却没有跑测试的人。
//
// 反假绿三条(与守门 70/78/80 同取向):
//  ① 一个测试文件都没发现 → exit 1(目录漂移 / 过滤后为空都不等于"全过");
//  ② TAP 输出解析不到 `# pass` 与 `# fail` → 按失败计(runner 崩了 ≠ 测试过了);
//  ③ 任一片失败 → 汇总后 exit 1,末尾给出可逐条复现的命令。
//
// 改动面档 `--changed`(2026-10-29 立):
//   此前它只有"全量"和"手抄子串"两档,于是"把某条判据改坏"要等到 nightly 才被镜像测试抓到。
//   `--changed` 把输入面收窄到**本次改动涉及的 scripts/** 或 deploy/**",命中的测试文件走的是与 `-- <子串>`
//   **同一把尺**(`discover` 的文件名子串匹配),不新造第二套匹配法(§0.6 单一真相源)。
//   改动面本身也不新写一份:三路清单(staged / worktree / untracked)一律 import
//   `scripts/lib/git-paths.mjs` 的唯一出口(它带 -z 取真路径 + 显式 stdio,正是守门 193/199
//   要的形态;这里若再 execFileSync('git', …) 就是第二份取值实现,必然漂)。
//   反假绿(§0.3):git 取不到 ⇒ 未判定 exit 2;改动面里没有 scripts/** ⇒ 未判定 exit 2;
//   有改动但**一枚测试都没对上** ⇒ 同样未判定 exit 2 —— "枚举到 0 个候选"绝不等于"全绿"。
//
// 镜像锁定测试的选取映射(2026-11-06 立,治「巨型器物改了、锁它的测试永远选不到」):
//   `tokensForChanged` 只按**被改文件自己的 basename** 造令牌,于是 `scripts/git-guardian.mjs`
//   这一枚改了 ⇒ 只会选到文件名里含 `git-guardian` 的测试;按票命名的那批
//   (`cross-end-*-dispatch` / `hand-mirror-upgrade-dispatch` / `service-inventory-dispatch` …)
//   结构上永远选不到。现读实测(提交 57c3eb1a45eb):子串档 41 枚,而按 import 关系直接
//   import 了 `scripts/git-guardian.mjs` 的测试有 73 枚 ⇒ 漏 39 枚。镜像选不到 ⇒ 红能以红
//   形态长期入库(本仓 2026-10-30 那次 `__test__` 导出符号 1→0→1→0 反复被抹即此型)。
//   修法只有一条纪律能站住:**从测试文件自己的 import 关系派生**,不按文件名相似度猜
//   (按名推断在本仓有 20–70% 误判的实测前科),也不在测试器里硬编第二份清单(§0.6)。
//   解析器复用 `scripts/lib/import-graph.mjs` 的 `extractSpecifiers`/`joinRel`/`normalizeRel`
//   —— 本文件零新造 import 语法解析。
//
// 防爆量(选中集变大必须可控,否则 --changed 退化成"每次都拉满"):
//   派生腿只取**一跳**(测试直接 import 该器物)的锁定者,不做传递闭包:闭包会把
//   `lib/face-reader.mjs` 这类基座放大成"半套 suite",而半套等于没选(结论无法归因到本次改动)。
//   扇入上限 `SCRIPT_TESTS_LOCKER_FANIN_CAP`(默认 200)只作用在**这一条派生腿**上:
//   落票时现读分布 = 中位 1 / p90 1 / 全仓只有 2 枚 >100(`lib/scratch-dir.mjs` 与
//   `lib/face-reader.mjs`;确切枚数以运行时的超限点名行为准,§0.1 凡数字现读)
//   ⇒ 超上限那一档不是"被测物件"而是"人人拿来搭夹具的通用工具",把几百枚测试算成"锁它的测试"
//   本身就是错的语义。越限时**逐条点名**(器物 + 被弃枚数 + 全量档复跑命令),绝不静默弃
//   (§0.3);basename 令牌腿**不受上限影响**,`scratch-dir` 自己那批镜像照旧入选。
//
// 用法:
//   node scripts/run-script-tests.mjs                 # 全量
//   node scripts/run-script-tests.mjs -- push-sync    # 只跑文件名含该子串的
//   node scripts/run-script-tests.mjs --changed       # 只跑本次改动面对应的测试(无对应 ⇒ exit 2)
//   node scripts/run-script-tests.mjs --changed --base <ref>   # 再并入 <ref>..HEAD 提交区间面(CI 用)
//   node scripts/run-script-tests.mjs --changed --paths <p> …  # 显式给定改动面(取证/复盘用,免暂存现场)
//   node scripts/run-script-tests.mjs --list          # 只列清单
//   node scripts/run-script-tests.mjs --serial        # 一片一文件(排查相互干扰)
//   node scripts/run-script-tests.mjs --json          # 末尾追加机器可读汇总(可与 --changed 共存)
import { spawnSync } from 'node:child_process'
import { toPosixPath as rel } from './lib/script-utils.mjs'
import { readdirSync, existsSync, appendFileSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'

import { gitRaw } from './lib/face-reader.mjs'
import { gitStagedPaths, gitUntrackedPaths, gitWorktreePaths } from './lib/git-paths.mjs'
// 单一真相源(§0.6):import 说明符的抽取与相对路径归一全仓只许一份,这里只消费不重造。
import { extractSpecifiers, joinRel, normalizeRel } from './lib/import-graph.mjs'

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const TEST_DIR_REL = join('scripts', 'tests')
/**
 * deploy\tests 也是同一性质(部署链行为验证,harness 包装成 .test.mjs),2026-10-21 起并入发现面。
 * 立因(现读,不是推测):这批 .test.mjs 此前**没有任何 runner 跑** —— CI 只逐名点 8 个
 * scripts/tests 文件、`--test scripts/tests` 只扫一个目录 ⇒ alert-stall-dedup-harness 里那条
 * 9c 从"有人往两个参数之间插进 -Detail"那天起一直红,而它报的"Fail 未标记"根本没人看见;
 * 同目录 71 条用例里还躺着一枚真红(deploy-online.ps1 的第二份根解析)。测试写了不跑 = 没写。
 */
export const TEST_DIRS_REL = [TEST_DIR_REL, join('deploy', 'tests')]

/** 发现测试文件(绝对路径)。`filters` 为文件名子串白名单,空数组=全量。 */
export function discover(rootDir = ROOT, filters = []) {
  let files = []
  for (const rel of TEST_DIRS_REL) {
    const dir = join(rootDir, rel)
    if (!existsSync(dir)) continue
    for (const f of readdirSync(dir)) {
      if (f.endsWith('.test.mjs')) files.push(join(dir, f))
    }
  }
  files.sort()
  if (filters.length) files = files.filter((f) => filters.some((k) => f.includes(k)))
  return files
}

/**
 * 改动面射程:scripts/ 与 deploy/ 两族都参与"找对应测试"。
 * 此前只有 scripts/(deploy 改动既触发不了本作业 —— push/PR 的 paths 过滤无 deploy/**,
 * 触发了也映射不到用例,只能等 nightly 全量 ⇒ 时延 ≤24h,本票治理项)。
 * 现在两族同构:改动面 basename 去扩展名做令牌,discover 按子串命中对应测试文件。
 * CHANGED_SCOPE 保留为 'scripts/' 仅供旧消息/旧测试引用;实际射程以 CHANGED_SCOPES 为准。
 */
export const CHANGED_SCOPE = 'scripts/'
export const CHANGED_SCOPES = ['scripts/', 'deploy/']

/**
 * 本次改动涉及的 `scripts/**` 路径(相对仓库根,正斜杠)。
 *
 * 三路现场都要:staged(已 `git add` 的)/ worktree(改了但没暂存的)/ untracked(新建还没入库的)
 * —— 少任何一路,"这一格改动有没有对应测试"就会在结构上看不见它(与 commit-gate-attribution
 * 取"他人现场"同一口径,判据住 lib/git-paths.mjs,这里零复算)。
 *
 * `baseRef` 是给 **CI** 用的第二档输入面(2026-10-29 立):CI 的 checkout 是干净工作树,
 * 上面三路在 CI 上恒为空 ⇒ 只按本地三面选测试会永远读成"未判定"。CI 的"本次改动"只存在于
 * **提交区间**里,所以那里必须给基点(PR 用 base.sha,push 用 event.before)。
 * 区间取法走 `scripts/lib/face-reader.mjs` 的 `gitRaw`(与仓内所有守门同一把 git 派生尺:
 * 绝对二进制 + safe.directory + quotepath + 显式 stdio + 超时;这里再写一份 execFileSync('git')
 * 就是第二份取值实现,守门 193/199 正是为抓这一型立的)。
 * 基点取不到 ⇒ **点名并计入 error**,不静默退化成"没有改动"(§0.3)。
 *
 * `allowFail:false` ⇒ git 跑不动时**抛错**而不是返回空数组:空数组在这里有两种成因
 * ("真没改动" 与 "取不到"),必须分开点名,不得都读成"没有待测的改动"(§0.3)。
 *
 * @returns {{paths:string[], error:string|null, sources:string[]}}
 */
export function changedScriptsPaths(rootDir = ROOT, baseRef = '') {
  const base = String(baseRef ?? '').trim()
  const zeroSha = /^0{40}$/.test(base)
  const paths = new Set()
  const sources = []
  const errs = []
  const add = (list, source) => {
    for (const p of list) {
      const s = rel(p)
      if (CHANGED_SCOPES.some((sc) => s.startsWith(sc))) paths.add(s)
    }
    sources.push(source)
  }
  try {
    add(gitStagedPaths({ root: rootDir, allowFail: false }), 'staged')
    add(gitWorktreePaths({ root: rootDir, allowFail: false }), 'worktree')
    add(gitUntrackedPaths({ root: rootDir, allowFail: false }), 'untracked')
  } catch (e) {
    errs.push(`本地三面取不到:${String((e && e.message) || e)}`)
  }
  if (base && !zeroSha) {
    try {
      const out = gitRaw(['diff', '--name-only', '--no-renames', '-z', `${base}..HEAD`], rootDir, {
        timeout: 60_000,
      })
      add(
        String(out ?? '')
          .split('\0')
          .filter(Boolean),
        `base(${base})`,
      )
    } catch (e) {
      errs.push(
        `区间面取不到(base=${base} 不是 HEAD 的祖先或不在本仓):${String((e && e.message) || e)}`,
      )
    }
  } else if (base && zeroSha) {
    // push 事件在"新建分支/强推"时 event.before 是全 0 —— 这是"区间面无从取",如实点名。
    errs.push('区间基点是全 0(新建分支/强推)⇒ 区间面未判定')
  }
  return { paths: [...paths].sort(), error: errs.length ? errs.join(' ; ') : null, sources }
}

/**
 * 扇入上限的**默认值与解析**(纯函数,便于注入取证,与 resolveChunkTimeout 同形)。
 * 取不到/非法 ⇒ 回落默认,绝不变成 0(0 会把派生腿整条关掉而结论行仍像"判过了")。
 */
export const DEFAULT_LOCKER_FANIN_CAP = 200

export function resolveLockerFanInCap(env = process.env) {
  const raw = String((env || {}).SCRIPT_TESTS_LOCKER_FANIN_CAP ?? '').trim()
  if (!raw) return DEFAULT_LOCKER_FANIN_CAP
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : DEFAULT_LOCKER_FANIN_CAP
}

/**
 * 一枚测试文件 import 到的仓内目标(相对仓库根、正斜杠)。
 *
 * 三条纪律:
 *  1. **只在这枚测试文件自己的源码里取 import 目标** —— 不拿文件名猜、不拿目录猜、不做名字相似度推断
 *     (按名推断的类别本仓实测误判 20–70%,只能开队列不能判);
 *  2. 解析器全仓一份:`extractSpecifiers`(注释行动态 import 都管)+ `joinRel`/`normalizeRel`
 *     来自 `scripts/lib/import-graph.mjs`(§0.6);本文件零新造语法解析;
 *  3. 读不到文件 ⇒ 返回 `null` 交调用方**点名**,不折成"它什么都不 import"(§0.3)。
 *
 * 第三方裸包名(`node:fs`/`typescript`/`@ihui/*`)按定义不是本次改动面的器物,直接跳过;
 * 说明符**不要求目标真的存在** —— 删掉一枚器物时"仍在 import 它的测试"恰恰是要跑的那一批。
 *
 * @returns {string[]|null}
 */
export function testImportTargets(testAbs, rootDir = ROOT) {
  let text
  try {
    text = readFileSync(testAbs, 'utf8')
  } catch {
    return null
  }
  const importerRel = normalizeRel(relative(rootDir, testAbs))
  const out = new Set()
  for (const ref of extractSpecifiers(text)) {
    const spec = String(ref.spec ?? '')
    if (!spec) continue
    if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(spec)) continue // node: / data: / http(s):
    if (!spec.startsWith('.') && !spec.startsWith('/')) continue // 裸包名与 @ihui/*:不是本票射程
    const base = spec.startsWith('/') ? spec.slice(1) : joinRel(dirname(importerRel), spec)
    const target = normalizeRel(base)
    if (!target || target === importerRel || target.startsWith('..')) continue
    out.add(target)
  }
  return [...out].sort()
}

/**
 * 改动面 ⇒ 「按 import 锁住这批改动的测试」(绝对路径清单 + 越限与读不到的如实点名)。
 *
 * @param {string[]} changedPaths 相对仓库根的改动面(与 changedScriptsPaths 同形)
 * @param {{rootDir?:string, testFiles?:string[], importTargetsOf?:Function, cap?:number}} [opts]
 *   `importTargetsOf` 是本票唯一的测试缝(摘掉派生腿 = 注入 `() => []`,变异对照用);
 *   生产默认 `testImportTargets`。`testFiles` 默认取 `discover(rootDir)`(与选取档同一张清单)。
 * @returns {{files:string[], tokenUnrelated:false, capped:Array<{file:string,lockers:number}>,
 *            unreadable:string[], byTarget:Map<string,string[]>}}
 */
export function lockTestsForChanged(changedPaths, opts = {}) {
  const rootDir = opts.rootDir ?? ROOT
  const testFiles = opts.testFiles ?? discover(rootDir, [])
  const targetsOf = opts.importTargetsOf ?? testImportTargets
  const cap = opts.cap ?? resolveLockerFanInCap()
  /** 反向表:被 import 的器物 -> 直接 import 它的测试(绝对路径) */
  const byTarget = new Map()
  const unreadable = []
  for (const t of testFiles) {
    const targets = targetsOf(t, rootDir)
    if (targets === null) {
      unreadable.push(t)
      continue
    }
    for (const target of targets) {
      if (!byTarget.has(target)) byTarget.set(target, [])
      const arr = byTarget.get(target)
      if (!arr.includes(t)) arr.push(t)
    }
  }
  const files = new Set()
  const capped = []
  const changed = [...new Set((changedPaths ?? []).map((p) => normalizeRel(p)))].filter(Boolean)
  for (const p of changed) {
    const lockers = byTarget.get(p) ?? []
    if (!lockers.length) continue
    // 超限 = 这枚器物是"人人拿来搭夹具的通用工具",不是被测物件:整条派生腿对它让路,
    // 但**逐条点名并给出全量复跑命令**(静默弃等于把这一型又变回看不见)。
    if (lockers.length > cap) {
      capped.push({ file: p, lockers: lockers.length })
      continue
    }
    for (const f of lockers) files.add(f)
  }
  return { files: [...files].sort(), capped, unreadable, byTarget, changedCount: changed.length }
}

/**
 * 改动面 ⇒ `-- <子串>` 的匹配令牌(复用同一把尺,不新造匹配)。
 * 取 basename 去扩展名;`x.test.mjs` 再去掉尾部 `.test`,使"直接改了测试文件"也能命中自己。
 *
 * ⚠️ 这一条只覆盖"测试与器物同名"那一格(本仓多数镜像测试确实同名)。
 *    同名之外的那批"按票命名"的 dispatch 镜像由 `lockTestsForChanged` 按 import 关系补齐,
 *    两腿取并集 —— 只留这一条时改 `scripts/git-guardian.mjs` 会漏掉 39 枚锁它的测试(见文件头实测)。
 */
export function tokensForChanged(paths) {
  const out = new Set()
  for (const p of paths ?? []) {
    const base = String(p).replace(/\\/g, '/').split('/').pop()
    const stem = base.replace(/\.[A-Za-z0-9]+$/, '').replace(/\.test$/, '')
    if (stem) out.add(stem)
  }
  return [...out].sort()
}

/**
 * 按累计字符数切片:Windows 命令行有长度上限,一条超长命令会 ENAMETOOLONG 后**静默少跑一批**。
 * 宁多跑几片也不丢文件 —— 只在"超限且已有内容"时才切。
 */
export function buildChunks(files, limit = 6000, serial = false) {
  if (serial) return files.map((f) => [f])
  const chunks = []
  let cur = []
  let len = 0
  for (const f of files) {
    if (len + f.length > limit && cur.length) {
      chunks.push(cur)
      cur = []
      len = 0
    }
    cur.push(f)
    len += f.length + 1
  }
  if (cur.length) chunks.push(cur)
  return chunks
}

/**
 * 解析一片的 TAP 汇总。`parsed:false` 表示**计数缺失** —— 绝不能当成"没有失败"。
 */
export function parseTap(stdout) {
  const out = String(stdout || '')
  const grab = (key) => {
    const m = out.match(new RegExp('^# ' + key + ' (\\d+)$', 'm'))
    return m ? Number(m[1]) : null
  }
  const pass = grab('pass')
  const fail = grab('fail')
  if (pass === null && fail === null) return { parsed: false, notOk: [] }
  return {
    parsed: true,
    tests: grab('tests') ?? 0,
    pass,
    fail,
    skipped: grab('skipped') ?? grab('skip') ?? 0,
    cancelled: grab('cancelled') ?? 0,
    notOk: collectFailures(out.split('\n')),
  }
}

/**
 * 每条失败带「名字 + 为什么 + 哪枚文件」。
 * - 名字:`not ok N - <名字>`
 * - 为什么:TAP 诊断块里的前 3 条关键行(error/code/expected/actual/stack/message)
 * - 文件:`location: '<绝对路径>:<行>:<列>'`,Node 的 TAP 在每个 `not ok` 块里都给全路径
 *   (Node 22/24 一致,本机 v22.22.2 实测)。这是**唯一可靠的文件来源**:旧实现靠 junit 的
 *   `file=`,但本机 Node 22.22.2 的 junit 不输出 file=(实测命中 0),那份归因在此机恒空转,
 *   正是「911 文件 252 红无法按文件归因」的真因。方向:拿不到 location ⇒ file 为 null,
 *   由调用方记「归因未判定」,绝不当成没红。
 */
export function collectFailures(lines) {
  const KEY = /^\s+(error|code|expected|actual|stack|message):\s*(.*)$/
  const LOC = /^\s+location:\s*'([^']+)'/
  const out = []
  let cur = null
  const flush = () => {
    if (cur) out.push({ name: cur.name, why: cur.why.join(' | ').slice(0, 400), file: cur.file })
    cur = null
  }
  for (const raw of lines) {
    const line = String(raw).replace(/\r$/, '')
    if (line.startsWith('not ok ')) {
      flush()
      cur = { name: line.replace(/^not ok \d+ - /, '').trim(), why: [], file: null }
      continue
    }
    if (line.startsWith('ok ') || line.startsWith('# Subtest:')) {
      flush()
      continue
    }
    if (!cur) continue
    const lm = LOC.exec(line)
    if (lm) {
      // 剥掉尾部的 `:行:列`(Windows 路径本身含 `C:` 冒号,不能从右整段 split)
      cur.file = lm[1].replace(/:\d+:\d+$/, '')
      continue
    }
    const m = KEY.exec(line)
    if (m && cur.why.length < 3) cur.why.push(`${m[1]}=${m[2].slice(0, 160)}`.trim())
  }
  flush()
  return out
}

/**
 * 单片超时(2026-11-01 立)。默认 15 分钟/片,可用 `SCRIPT_TESTS_CHUNK_TIMEOUT_MS` 覆盖。
 *
 * 立因(现读,不是推测):本 runner 用 `spawnSync` **串行**跑片,而 spawnSync 默认**没有超时**。
 * 2026-11-01 09:0x 全量档实测:第 1 片里三枚用例各自派生的脚本进程挂了 24 分钟不返回,
 * 于是整个套件**一行输出都产不出来**(片没跑完 ⇒ 归因数字一个都出不来),只能整轮杀掉。
 * 这正是「911 文件 252 红无法按文件归因」的另一半成因 —— 不是没人修,是**跑不完**。
 * 超时把「某枚用例挂死」与「整套永不返回」解耦:超时的片按**未判定**点名(带文件清单),
 * 其余片照跑、归因照出。方向性判据:超时**绝不能**被算成"这片的用例过了",也不能被静默吞掉。
 */
export const DEFAULT_CHUNK_TIMEOUT_MS = 15 * 60 * 1000

/** 解析超时配置(纯函数,便于注入取证)。取不到/非法 ⇒ 回落默认值,不得变成 0/NaN 把片一启动就杀掉。 */
export function resolveChunkTimeout(env = process.env) {
  const raw = String((env || {}).SCRIPT_TESTS_CHUNK_TIMEOUT_MS ?? '').trim()
  if (!raw) return DEFAULT_CHUNK_TIMEOUT_MS
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : DEFAULT_CHUNK_TIMEOUT_MS
}

export const CHUNK_TIMEOUT_MS = resolveChunkTimeout()
/** spawnSync 的结果是不是"被超时杀掉"(而不是用例失败)。纯函数,便于反控用例注入。 */
export function isTimeoutResult(r) {
  return Boolean(r && r.error && r.error.code === 'ETIMEDOUT')
}

/** 跑一片(一个 `node --test` 子进程)。 */
export function runChunk(files) {
  // 每次调用时现读配置:镜像测试要能在同一进程里用环境变量把超时压到秒级取证,
  // 模块加载期就钉死的话那条用例只能靠"命令行另起进程"来测,取证链断在这里。
  const timeoutMs = resolveChunkTimeout()
  // 2026-10-04：不吃的子进程必须给 stdio，否则本机报 spawnSync EBUSY
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...files], {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: ROOT,
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 1 << 28,
    // 没有这一行,一枚挂死的用例就能让整套永不出结果(见 resolveChunkTimeout 头注)。
    timeout: timeoutMs,
    killSignal: 'SIGKILL',
    // 剥掉 NODE_TEST_CONTEXT:被别的 runner 调起时它会继承下来,嵌套的 `node --test`
    // 就不再正常输出 TAP 计数(实测镜像测试里调 main() 时一片明明全过却拿不到计数)。
    // 本工具的正常用法是 CLI(该变量本就不存在),这里只是让它**可被测试**。
    env: (() => {
      const e = { ...process.env }
      delete e.NODE_TEST_CONTEXT
      return e
    })(),
  })
  return { ...parseTap(r.stdout), timedOut: isTimeoutResult(r), timeoutMs }
}

/**
 * 红项按**文件**归因:见 `collectFailures` —— 从 TAP 的 `location` 字段直接取全路径(Node 22/24
 * 一致),不再二次派生 junit。旧实现依赖 junit 的 `file=`,但本机 Node 22.22.2 的 junit 不输出
 * `file=`(实测命中 0),那份归因在此机恒空转;且每片有红就多 spawn 一次,拖慢整轮。2026-11-01 删除。
 */

/**
 * `rootDir` 是**测试专用注入口**(默认仍是真仓 ROOT):反假绿两条性质("发现 0 ⇒ 判红"、
 * "计数缺失 ⇒ 判红")必须在隔离目录里用真假测试文件端到端取证,又不能往真仓 `scripts/tests/`
 * 里丢临时文件(§25;且并发会话的一次 `add -A` 会把它当成正式测试收走)。
 */
export function main(argv = process.argv.slice(2), rootDir = ROOT) {
  const LIST = argv.includes('--list')
  const JSON_OUT = argv.includes('--json')
  const SERIAL = argv.includes('--serial')
  const CHANGED = argv.includes('--changed')
  const sep = argv.indexOf('--')
  const filters = (sep >= 0 ? argv.slice(sep + 1) : []).filter((a) => !a.startsWith('--'))

  // `--changed`:把输入面换成"本次改动涉及的 scripts/**",令牌由改动面推出;
  // 若同时手给了 `-- <子串>`,子串**再收窄一档**(AND),不是并集。
  // `--base <ref>`(或 `--base=<ref>`)追加"提交区间面"这一路 —— CI 的检出是干净工作树,
  // 本地三面恒空,不给基点就只能读成"未判定"。
  // `--changed --paths <p> …`:**显式给出改动面**,让"某枚历史提交到底选中了哪些测试"能被一条命令
  // 复现,而不必先造出那次现场(取证用;拼错开关一律 exit 2,不静默落回默认档)。
  let tokens = filters
  let changed = null
  let lock = { files: [], capped: [], unreadable: [], changedCount: 0 }
  const pi = argv.indexOf('--paths')
  const explicitPaths = []
  if (pi >= 0) {
    for (let i = pi + 1; i < argv.length; i++) {
      const a = argv[i]
      if (a === '--' || a.startsWith('--')) break
      explicitPaths.push(a)
    }
    if (!CHANGED) {
      console.log('❔ 未判定:--paths 只与 --changed 同档使用(它替换的是"本次改动面"这一路输入)')
      return 2
    }
    if (!explicitPaths.length) {
      console.log('❔ 未判定:--paths 后面一枚路径都没给(不得把"没给输入"读成"没有改动")')
      return 2
    }
  }
  if (CHANGED) {
    const eq = argv.find((a) => a.startsWith('--base='))
    const bi = argv.indexOf('--base')
    const baseRef = eq ? eq.slice('--base='.length) : bi >= 0 ? String(argv[bi + 1] ?? '') : ''
    if (pi >= 0) {
      const rel = explicitPaths.map((p) => normalizeRel(p)).filter(Boolean)
      changed = {
        paths: rel.filter((p) => CHANGED_SCOPES.some((sc) => p.startsWith(sc))).sort(),
        error: null,
        sources: ['--paths'],
      }
    } else {
      changed = changedScriptsPaths(rootDir, baseRef)
    }
    if (changed.error) {
      console.log(`❔ 未判定:改动面取不全 ⇒ ${changed.error}`)
      console.log('  (§0.3 取不到输入 ⇒ exit 2:不记绿也不冒红,更不得读成"没有要跑的测试")')
      if (process.env.GITHUB_ACTIONS) console.log(`::warning::镜像测试未判定:${changed.error}`)
      return 2
    }
    if (!changed.paths.length) {
      console.log(`❔ 未判定:本次改动没有触及 scripts/** 也没有 deploy/**(改动面相关路径 = 0 个)`)
      console.log('  枚举到 0 个候选 ≠ 测试全过 ⇒ exit 2;要跑全量请去掉 --changed')
      if (process.env.GITHUB_ACTIONS) {
        console.log('::warning::镜像测试未判定:改动面没有 scripts/** 或 deploy/** 文件')
      }
      return 2
    }
    tokens = tokensForChanged(changed.paths)
    // 第二腿:按 import 关系补齐"按票命名"的镜像测试(basename 令牌腿结构上选不到它们)。
    lock = lockTestsForChanged(changed.paths, { rootDir })
  }
  let files = discover(rootDir, tokens)
  const tokenHits = files.length
  if (CHANGED && lock.files.length) files = [...new Set([...files, ...lock.files])].sort()
  if (CHANGED && filters.length) files = files.filter((f) => filters.some((k) => f.includes(k)))
  if (CHANGED) {
    // 选取面必须被量到,而且必须量在**任何出口之前**:只报"选中 N 枚"而不报**为什么**是这 N 枚,
    // 下次再退化回"只按 basename"时没人看得出来(判据失效的表现永远是安静,§12f);
    // 未判定档(0 候选 / 超限让路 / 测试读不到)同样要看得见这几行,所以这一整块排在判 0 之前。
    console.log(
      `🔎 选取:改动面 ${changed.paths.length} 枚 ⇒ basename 令牌 ${tokens.length} 枚命中 ${tokenHits} 个测试 + import 派生锁定 ${lock.files.length} 个 ⇒ 去重合计 ${files.length} 个`,
    )
    for (const c of lock.capped)
      console.log(
        `⚠️ 扇入超限(> ${resolveLockerFanInCap()}):${c.file} 被 ${c.lockers} 枚测试 import —— 它是通用夹具工具而不是被测器物,整条派生腿对它让路;要判它请跑全量:node scripts/run-script-tests.mjs`,
      )
    for (const u of lock.unreadable.slice(0, 20))
      console.log(
        `⚠️ 测试读不到 ⇒ 它的 import 关系**未判定**,不折成"什么都不 import":${u
          .slice(rootDir.length + 1)
          .split('\\')
          .join('/')}`,
      )
    if (lock.unreadable.length > 20) console.log(`   …另 ${lock.unreadable.length - 20} 枚`)
  }

  if (CHANGED && !files.length) {
    console.log(
      `❔ 未判定:改动面 ${changed.paths.length} 个 scripts/** 或 deploy/** 文件,没有任何一枚对应的镜像测试`,
    )
    for (const p of changed.paths.slice(0, 40)) console.log(`   ${p}`)
    if (changed.paths.length > 40) console.log(`   …另 ${changed.paths.length - 40} 个`)
    console.log(
      `   两腿同为空:basename 令牌 ${tokens.length} 枚 ⇒ 子串命中 ${tokenHits};import 派生锁定 ${lock.files.length}(超限让路 ${lock.capped.length} 枚器物 / 读不到的测试 ${lock.unreadable.length} 枚)`,
    )
    console.log('  枚举到 0 个候选 ⇒ exit 2(绝不打印"0 个文件 ⇒ 全绿"就退 0)')
    if (process.env.GITHUB_ACTIONS) {
      console.log(
        `::error::镜像测试未判定:${changed.paths.length} 个改动文件对到 0 枚测试,见作业日志清单`,
      )
    }
    // 有牙反向对照:改动面触发了本作业(含 deploy/**)却映射到 0 用例 ⇒ 点名并写 map_zero,
    // 交给我们加在 workflow 的"映射为 0 即判红"步去把 continue-on-error 吞掉的 exit 2 重新变红。
    // 否则又是 yml 头注记过的"连续 8 晚"型假绿(一行没跑而结论 success)。
    if (process.env.GITHUB_OUTPUT) {
      try {
        appendFileSync(process.env.GITHUB_OUTPUT, 'map_zero=true\n')
      } catch {
        /* 写不进输出文件不得影响主结论 */
      }
    }
    return 2
  }

  if (LIST) {
    for (const f of files)
      console.log(
        f
          .slice(rootDir.length + 1)
          .split('\\')
          .join('/'),
      )
    console.log(`共 ${files.length} 个`)
    return files.length ? 0 : 1
  }
  if (!files.length) {
    console.log(
      `❌ 没发现任何测试文件(${TEST_DIRS_REL.map((rel) => join(rootDir, rel)).join(' + ')}${filters.length ? ' / -- 过滤后为空' : ''})`,
    )
    return 1
  }
  const chunks = buildChunks(files, 6000, SERIAL)
  const tally = { tests: 0, pass: 0, fail: 0, skipped: 0, cancelled: 0 }
  const failures = []
  const unparsed = []
  const timeouts = []
  chunks.forEach((chunk, i) => {
    const p = runChunk(chunk)
    if (p.timedOut) {
      // 超时 ≠ 这片绿,也 ≠ 这片红:是"没判成"。逐片点名并带上文件清单,
      // 否则又是一次"只报 [片N] 不报文件"(归因无从下手)。
      timeouts.push({ chunk: i + 1, files: chunk, timeoutMs: p.timeoutMs })
      console.log(
        `  ❔ 片 ${i + 1}/${chunks.length}: ${chunk.length} 文件 → 超时未判定(${Math.round((p.timeoutMs || 0) / 1000)}s 未产出计数)`,
      )
      return
    }
    if (!p.parsed) {
      unparsed.push({ chunk: i + 1, files: chunk.length })
      return
    }
    tally.tests += p.tests
    tally.pass += p.pass
    tally.fail += p.fail
    tally.skipped += p.skipped
    tally.cancelled += p.cancelled
    // collectFailures 返回的是 {name, why};这里必须逐字段取出 —— 直接把对象塞进 name
    // 会让清单打成 `[object Object]`(2026-10-21 实测:CI 日志 100 条全成这个,等于把失败名
    // 整个丢了,比改之前更糟)。
    for (const n of p.notOk) failures.push({ chunk: i + 1, name: n.name, why: n.why, file: n.file })
    console.log(
      `  片 ${i + 1}/${chunks.length}: ${chunk.length} 文件 → pass ${p.pass} / fail ${p.fail}`,
    )
  })
  // 按文件归因:从 TAP 的 `location` 直接取路径(见 collectFailures 头注;不再二次派生 junit,
  // 那一路在本机 Node 22.22.2 恒空转)。location 取不到的失败 ⇒ 记「归因未判定」,绝不当成没红。
  const byFile = new Map()
  const unattributed = []
  for (const f of failures) {
    if (!f.file) {
      unattributed.push({ chunk: f.chunk, name: f.name })
      continue
    }
    const rel =
      f.file.replace(/\\/g, '/').replace(/^.*?(scripts\/tests\/|deploy\/tests\/)/, '$1') || f.file
    const cur = byFile.get(rel) || { count: 0, sample: f.name, why: f.why }
    cur.count += 1
    if (!cur.why && f.why) cur.why = f.why
    byFile.set(rel, cur)
  }
  const redFiles = [...byFile.entries()]
    .sort((a, b) => b[1].count - a[1].count)
    .map(([file, v]) => ({ file, ...v }))
  console.log(
    `文件 ${files.length} 个 / ${chunks.length} 片 ⇒ 用例 ${tally.tests},pass ${tally.pass},fail ${tally.fail},skip ${tally.skipped},cancelled ${tally.cancelled}`,
  )
  if (unparsed.length) {
    console.log(`⚠️ ${unparsed.length} 片解析不到 pass/fail 计数(runner 未真正完成,按失败计):`)
    for (const u of unparsed) console.log(`   片 ${u.chunk}(${u.files} 文件)`)
  }
  if (timeouts.length) {
    const secs = Math.round((timeouts[0].timeoutMs || DEFAULT_CHUNK_TIMEOUT_MS) / 1000)
    console.log(
      `❔ ${timeouts.length} 片超时未判定(${secs}s/片;片内用例既不算过也不算红,逐片点名以便单独复跑):`,
    )
    for (const t of timeouts) {
      console.log(`   片 ${t.chunk}(${t.files.length} 文件):`)
      for (const f of t.files.slice(0, 40))
        console.log(
          `     ${f
            .slice(rootDir.length + 1)
            .split('\\')
            .join('/')}`,
        )
      if (t.files.length > 40) console.log(`     …另 ${t.files.length - 40} 枚,见 --json`)
    }
    console.log(
      '   单独复跑:node --test <上面任一文件>(超时多半是该用例派生的子进程挂住 —— 先看它 fork 了什么、有没有等 stdin/网络)',
    )
  }
  if (failures.length) {
    console.log(`❌ 失败用例 ${failures.length} 条:`)
    for (const x of failures.slice(0, 40)) {
      console.log(`   [片${x.chunk}] ${x.name}`)
      if (x.why) console.log(`         ↳ ${x.why}`)
    }
    if (failures.length > 40) console.log(`   …另 ${failures.length - 40} 条`)
    console.log('单独复现:node --test scripts/tests/<文件>.test.mjs')
  } else if (!unparsed.length && !timeouts.length) {
    console.log(CHANGED ? '✅ 改动面对应的镜像测试绿' : '✅ 全量镜像测试绿')
  }
  // 按文件归因(修一片红要先知道红在哪枚文件里;tap 拍平后这是唯一拿得到的路径来源)
  if (redFiles.length) {
    console.log(`❌ 红项按文件归因:${redFiles.length} 枚文件(按红条数降序,前 30):`)
    for (const r of redFiles.slice(0, 30))
      console.log(
        `   ${String(r.count).padStart(3)} × ${r.file}\n         ↳ ${String(r.why || r.sample).slice(0, 150)}`,
      )
    if (redFiles.length > 30) console.log(`   …另 ${redFiles.length - 30} 枚文件,见 --json`)
  }
  for (const u of unattributed)
    console.log(
      `⚠️ 片 ${u.chunk} 的失败用例「${u.name}」TAP 未给出 location ⇒ **归因未判定**,不等于那片没红`,
    )
  if (CHANGED) {
    // 结论行:files=改动面命中的 scripts/** 枚数;suites=据此选出的测试文件枚数。
    // unparsed 单列(不为零)—— runner 崩了的那些片不摊进 fail 计数里冒充"判过了"。
    console.log(
      `SCRIPT-TESTS-CHANGED files=${changed.paths.length} suites=${files.length} pass=${tally.pass} fail=${tally.fail} lockers=${lock.files.length} capped=${lock.capped.length}${unparsed.length ? ` unparsed=${unparsed.length}` : ''}`,
    )
  }
  if (JSON_OUT) {
    console.log(
      JSON.stringify({
        files: files.length,
        chunks: chunks.length,
        ...tally,
        red: failures.length + unparsed.length,
        redFiles,
        attributionUnjudged: unattributed,
        timeoutChunks: timeouts.map((t) => ({
          chunk: t.chunk,
          files: t.files.map((f) =>
            f
              .slice(rootDir.length + 1)
              .split('\\')
              .join('/'),
          ),
        })),
        ...(redFiles.length + unattributed.length === 0
          ? {}
          : { attributed: redFiles.reduce((n, r) => n + r.count, 0) }),
        ...(CHANGED
          ? {
              changed: {
                files: changed.paths.length,
                suites: files.length,
                paths: changed.paths,
                tokens: tokens.length,
                tokenHits,
                // import 派生腿的可观测面:选中的测试、越限让路的器物、读不到的测试。
                lockerTests: lock.files.map((f) =>
                  f
                    .slice(rootDir.length + 1)
                    .split('\\')
                    .join('/'),
                ),
                lockerCapped: lock.capped,
                lockerUnreadable: lock.unreadable.map((f) =>
                  f
                    .slice(rootDir.length + 1)
                    .split('\\')
                    .join('/'),
                ),
              },
            }
          : {}),
      }),
    )
  }
  if (failures.length + unparsed.length) return 1
  // 超时是"没判成",与"判过且全绿"(0)、"判红"(1)是不同的结论 ⇒ 显式 exit 2,不糊进任一档。
  if (timeouts.length) return 2
  return 0
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  try {
    process.exit(main())
  } catch (e) {
    console.error(`❌ ${e && e.message ? e.message : e}`)
    process.exit(2)
  }
}

export const __test__ = {
  discover,
  changedScriptsPaths,
  tokensForChanged,
  testImportTargets,
  lockTestsForChanged,
  resolveLockerFanInCap,
  DEFAULT_LOCKER_FANIN_CAP,
  buildChunks,
  parseTap,
  runChunk,
  main,
  resolveChunkTimeout,
  isTimeoutResult,
  DEFAULT_CHUNK_TIMEOUT_MS,
  CHUNK_TIMEOUT_MS,
  ROOT,
  TEST_DIR_REL,
  CHANGED_SCOPE,
  CHANGED_SCOPES,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
