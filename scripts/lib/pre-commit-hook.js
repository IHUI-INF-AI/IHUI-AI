#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// Pre-commit 守门钩子（跨平台兼容 Windows）
// lint-staged + guardian-runner 批量守门 + 条件 typecheck/database 闸门
// + staging area 快照还原(防 lint-staged/IDE 副作用污染 commit,2026-07-26 立)
//
// 2026-09-22 弹窗根治:原文件是 .husky/pre-commit,由 git 直接以 node 启动。
// 当 commit 在无 console 上下文触发(IDE 隐藏持久 shell / GUI git 面板 /
// windowsHide 的 spawn / WMI 链)时,本 node 进程被 Windows 分配可见控制台
// 窗口且存活数分钟(全 hook 链最长驻的弹窗源)。现在由 .husky/pre-commit
// 薄壳经 wscript + cmd /c SW_HIDE 执行本文件,stdout/stderr 落
// .ihui-agent/state/hook-logs/pre-commit.log,由薄壳回显摘要/失败详情。
// 本文件内部所有 execSync 均带 windowsHide:true,不受影响。
const { execFileSync, execSync, spawnSync } = require('child_process')
const path = require('path')
const {
  takeStagingSnapshot,
  setupRestoreOnExit,
  auditStagingFiles,
  captureIndexIntegrity,
  compareIndexIntegrity,
} = require('./staging-snapshot.js')
const { sanitizeGitEnv } = require('./hook-git-env.js')
const indexContext = require('./index-context.js')
const derivedArtifacts = require('./derived-artifacts.js')
const indexPinGuard = require('./index-pin-guard.js')
const { runCapturing } = require('./hook-capture.js')
const { buildToolPath } = require('./hook-tool-path.js')
// 取材层(Node 26 的 require(esm) 可直接载入 .mjs):绝对 git + stdio 接管 + timeout。
const { gitRaw } = require('./face-reader.mjs')
const HOOK_ROOT = path.resolve(__dirname, '..', '..')

/**
 * ⛔ 被 require()/import() 时必须**立即返回**,不得执行下面任何一步(§22d 的 CJS 对应形态:
 *    判定用 `require.main === module`,本文件是 CommonJS,没有 `import.meta`)。
 *
 * 为什么这一档不是"洁癖"而是事故(2026-09-29 实测,由本仓一次真实自伤换来):
 * 另一会话为了读下面那张 `TOKEN_SYNC_TARGETS` 表而 `import` 了本模块,于是**整条 pre-commit 链
 * 被真实执行了一遍** —— 第 0 步 `git-lock.mjs clean` 会去清它判定为 stale 的 `index.lock`;
 * 第 1 步 lint-staged 在**共享索引**上对别人正暂存的 28 个文件跑了 `prettier --write`/`eslint --fix`,
 * 并在"恢复未暂存改动"这一步失败,把 7 个文件的未暂存内容留在 `lint-staged_unstaged.patch`。
 * 而 `git status`、退出码与其余守门**全都看不出来**这件事发生过。
 *
 * 所以:想知道这张表里有什么,请**按文本读**(`fs.readFileSync` + 解析,或 grep),
 * 不要指望 import 本文件做内省 —— 那条路今天的代价是替全队改工作区。
 * 直接执行(`node scripts/lib/pre-commit-hook.js`,由 `.husky/pre-commit` 经
 * `scripts/hook-run-hidden.vbs` 拉起)的行为**逐字不变**。
 */
if (require.main !== module) {
  module.exports = {}
  return
}

// ─── GIT_* 去污(2026-10-01 立;2026-11-03 起 GIT_INDEX_FILE 改为有条件保留)─────
// 判据与 shell 入口 `.husky/pre-commit` 同源,唯一实现 = ./hook-git-env.js(头注写清判据)。
// 关键:IDE 注入的 GIT_DIR/GIT_WORK_TREE 无条件清;而 `git commit --only/--amend -- <路径>`
// 交给钩子的临时索引(next-index-<pid>.lock)**必须留住** —— 否则 lint-staged 会去写
// 父 git 正持锁的共享 index.lock(exit 128),或 restore --worktree 掉别人的未暂存改动。
sanitizeGitEnv(process.env)

// ─── 索引上下文(2026-11-04 立)────────────────────────────────────────────────
// 两处独立丢失点,都在那一份实现里(./index-context.js):
//  ① 调用方声明了私有索引(IHUI_EXPECTED_PRIVATE_INDEX,isolated-git 设置)而指针被清掉/被改
//     ⇒ 这里 fail-closed(「索引上下文丢失」+ exit 1),绝不让钩子链静默落到共享索引;
//  ② `git commit --only` 给的 next-index-<pid>.lock 会被切换成 `<gitdir>/ihui-isolated-index/
//     <pid>-<ms>-<rand>.idx` 副本 —— 上游 lint-staged 17.3.0 gitWorkflow.js:403-421 对
//     `.lock` 结尾的 activeIndexFile 会**额外**写默认索引(index.lock),实测把 8 个路径整份
//     索引写进去、父 git 收尾后变成共享索引上的 MM 残留。换名后那条分支结构上不可达。
//     钩子退出时再把副本回写原 .lock(仅当钩子整体成功),父 git 读到的仍是它自己那一份。
// ─── 钩子开工期(索引上下文/定版基线)失败的机器可读留痕(2026-11-04 立)────────
// 病灶(实测归因事故):下面三处 guard exit 都发生在 `process.on('exit', writeRoundRecord)` 注册
// 之前,于是轮次记录里**没有这一轮**;而 pre-gate 的 lint-staged/派生腿失败又因为 ROUND 字段
// 直到 L1213 才填,落成 `{"stagedFiles":[],"headBefore":"","gatesRan":false,"exitCode":1}`
// —— 两种完全不同的失败长得一模一样,被别席读成"索引上下文被并发抢面"(2026-11-04 21:19:12)。
// 修法:开工期 guard 失败也写一条同形状记录,用 `earlyExit` 字段标明是哪一格(ASCII-only),
// 让"未判定/索引上下文/定版基线"三类失败从此可区分。
function writeEarlyMarker(reason, exitCode) {
  try {
    const { appendFileSync, mkdirSync } = require('fs')
    const path = require('path')
    const file = path.join(process.cwd(), '.ihui-agent/state/hook-logs/pre-commit-rounds.jsonl')
    mkdirSync(path.dirname(file), { recursive: true })
    appendFileSync(
      file,
      JSON.stringify({
        ts: new Date().toISOString(),
        headBefore: '',
        stagedFiles: [],
        declaredFiles: [],
        gatesRan: false,
        gatesPassed: false,
        failed: null,
        total: null,
        gatesTimedOut: false,
        stagedMode: true,
        exitCode,
        earlyExit: reason,
      }) + '\n',
      'utf8',
    )
  } catch {
    /* 记录写不出去 ≠ 提交该失败(同 writeRoundRecord 的失效方向) */
  }
}

let INDEX_CTX
try {
  INDEX_CTX = indexContext.prepareIndexContext(process.env)
} catch (e) {
  console.error(`❌ ${e?.message ?? e}`)
  console.error('   提交已阻止:钩子拒绝在没有正确索引上下文的情况下继续(绝不落回共享索引)。')
  writeEarlyMarker('index-context', 1)
  process.exit(1)
}
// 共享索引视图基线:只取本次声明路径(index + 若存在的 index.lock),用于 lint-staged 前后比对。
// 路径来自 isolated-git 写下的内容快照(--only 模式无此快照 ⇒ 空集,不做共享视图断言)。
const SHARED_VIEW_PATHS = (() => {
  const file = process.env.IHUI_ISOLATED_INDEX_SNAPSHOT
  if (!file) return []
  try {
    const snap = JSON.parse(require('node:fs').readFileSync(file, 'utf8'))
    return Array.isArray(snap?.paths) ? snap.paths : []
  } catch {
    return []
  }
})()
const SHARED_VIEW_BEFORE = indexContext.captureSharedView(INDEX_CTX, SHARED_VIEW_PATHS)

// ─── 定版索引基线(2026-11-04 立,漏点 A 的第四个出口)──────────────────────────
// 病灶:调用方用私有索引 `git update-index --cacheinfo` 把某文件钉成**旧版本**(意图撤掉
// 被夹带进 HEAD 的半成品),而 lint-staged 的「Staging changes from tasks」用 `git add` 把
// **工作树版本**写回同一个 GIT_INDEX_FILE ⇒ 定版在钩子内部被静默取消,提交反向入库他人增量。
// 与 `AD`(复活已删件)/`MM`(共享索引挂旧 blob)/`git reset HEAD`(清空共享索引)同根:
// 钩子没有尊重调用方给出的索引上下文;本例是同一病灶在**私有索引内容**上的出口。
// 判据:只在调用方自带私有索引时启用;git 自己为 `--only/--amend -- <路径>` 建的
// `next-index-<pid>.lock` 不保护(那份索引的格式化回写正是 git 的提交面语义)。
const PIN_SNAPSHOT = (() => {
  if (INDEX_CTX.mode !== 'private') return null
  if (indexPinGuard.isGitTempIndex(INDEX_CTX.entry)) return null
  // 指针若就是共享索引本身(IDE 显式设 GIT_INDEX_FILE=<gitdir>/index),它就是"共享索引提交",
  // 格式化结果进提交是预期语义 ⇒ 不保护。只有"真的另一份索引"才保护。
  const norm = (p) =>
    String(p || '')
      .replace(/\\/g, '/')
      .toLowerCase()
  if (INDEX_CTX.sharedIndex && norm(INDEX_CTX.entry) === norm(INDEX_CTX.sharedIndex)) return null
  try {
    return indexPinGuard.capturePinnedIndex({ gitCwd: INDEX_CTX.cwd, env: process.env })
  } catch (e) {
    if (e?.code === indexPinGuard.UNDETERMINED_CODE) {
      console.error(`❓ 定版索引基线未判定:${e.message}`)
      console.error(
        '   提交已阻止(exit 2):索引内容读不全 ⇒ 既不能记绿(等于假装没被回灌),' +
          '也不能按"内容被改"记红(没有证据);按 §0.3 只能是未判定。',
      )
      writeEarlyMarker('pin-undetermined', 2)
      process.exit(2)
    }
    console.error(`❌ 定版索引基线读取失败:${e?.message ?? e}`)
    console.error('   提交已阻止:无法在钩子开工前留住调用方定版的索引内容,就不能保证它不被回灌。')
    writeEarlyMarker('pin-baseline', 1)
    process.exit(1)
  }
})()

// ─── 私有索引内容护栏调用点(2026-11-04 立)──────────────────────────────────
// 治什么:isolated-git 现有的"查声明集外条目"只看**路径集合**;而 lint-staged 对声明路径
// 执行的 `git add` 会用**工作树整份内容**替换索引条目 —— 路径没变、内容被整份换掉,
// 路径集合校验完全看不见(实测:AGENTS.md 提交前 numstat 1/0,钩子跑完变 8/12)。
// isolated-git 在 commit 前把每条声明路径的索引 (mode, blob, stage) 落成快照,这里在
// 钩子退出前(含 SIGINT/SIGTERM 转成的 exit)调 restore-index 逐条比对:blob 变了就用
// `git update-index --cacheinfo` 复原回快照(不 checkout/reset/restore,工作树一个字节不动),
// 复核仍不一致、或出现声明集外条目 ⇒ 抬 exit code 让父 git 拒绝落地。
// 取舍(明写):lint-staged --fix 对**声明路径**的自动格式化会被复原掉 —— 本通道优先保证
// "提交内容 = 作者声明时那一刻的索引内容";要保留格式化结果,请另起一笔专门提交格式化产物。
const ISOLATED_SNAPSHOT = process.env.IHUI_ISOLATED_INDEX_SNAPSHOT
if (ISOLATED_SNAPSHOT) {
  process.on('exit', (code) => {
    const r = spawnSync(
      process.execPath,
      [
        require('node:path').join(__dirname, '..', 'isolated-git.mjs'),
        '-C',
        process.cwd(),
        'restore-index',
        '--snapshot',
        ISOLATED_SNAPSHOT,
      ],
      { stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true },
    )
    if (r.status !== 0) {
      try {
        require('node:fs').writeSync(
          2,
          '❌ 私有索引内容护栏失败:声明路径的索引内容被钩子改动且无法复原,提交已阻止\n',
        )
      } catch {
        console.error('❌ 私有索引内容护栏失败:声明路径的索引内容被钩子改动且无法复原,提交已阻止')
      }
      if (code === 0 || code === null || code === undefined) process.exitCode = 1
    }
  })
}

// ── 专项段档位判据(2026-10-22 立,与 scripts/lib/gate-scope.mjs 同口径)───────────
// **必须定义在文件顶部**:下方 13 处专项守门(footer / portal / button / credential /
// agent / capability / miniapp parity / auth refresh / staged typecheck / tokens sync …)
// 都读它,而本文件第一个使用点在 650 行附近。曾把定义放在文件中部,结果
// `ReferenceError: Cannot access 'TOOL_ONLY' before initialization` 直接把 pre-commit
// 打崩(实测 2026-10-22 23:00,pre-commit 在守门批之前就退出,safe-commit 只能走应急跳门)。
//
// 2026-10-22 机主令"那就上 CI":全量守门(含这些业务专项)移交 CI,本地一律跳过 ——
// 包括改 apps/、packages/ 的业务提交。仍强制全跑的只剩**判据库**(face-reader 等),
// 因为改它们会让门静默失效,而 CI 是延迟发现。逃生:IHUI_SPECIAL_SCOPE=full。
function stagedIsToolOnly() {
  try {
    const out = gitRaw(['diff', '--cached', '--name-only'], process.cwd(), {
      timeout: 30_000,
    })
    const paths = String(out)
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
    if (paths.length === 0) return false // 取不到 ⇒ 全跑(失效方向永远是"多跑")
    // 判据库清单:**单一真相源 = ./judgement-libs.json**(与 gate-scope.mjs 共用同一份)。
    // 本文件是 CJS,import 不了 .mjs,所以读 JSON —— 从此两边不会漂移(§0.6)。
    // 入库口径与复核命令见 gate-scope.mjs 头注。
    const JUDGEMENT_LIBS = new Set(require('./judgement-libs.json'))
    const norm = paths.map((p) => p.replace(/\\/g, '/'))
    if (norm.some((p) => JUDGEMENT_LIBS.has(p))) return false
    // 2026-10-30 修:判据从"没碰判据库"改成"**真的只动工具/文档**"。
    // 旧实现只有上面那一行,于是**纯业务提交**(apps/** 改页面/路由/token)同样落专项档 ⇒
    // 12 段业务专项守门静默不跑(desktop 接线 / portal 定位 / 按钮换行 / footer / portal /
    // tokens / miniapp parity / auth-refresh / agent-engine / tool-registry / capability-matrix …),
    // 而各段 else 又把成因打成 "(HUSKY_SKIP_*=1, 跳过)" ⇒ 读日志的人会以为有人在跳门。
    // 翻转前置已满足:被掩盖的门逐道全量档现读 **10/10 绿**(其中 portal 定位与 desktop 接线的
    // 两道误报已在同一轮修掉,阈值一个没动)。业务前缀一旦出现就全跑;不认识的路径也全跑(失效方向=多跑)。
    if (norm.some((p) => /^(?:apps|packages|deploy)\//.test(p))) return false
    return norm.every(
      (p) =>
        /^(?:scripts|docs|tests?|tools?|\.ihui-agent|\.github|\.husky)\//.test(p) ||
        /^[^/]+$/.test(p) ||
        /\.(?:md|json|jsonl|ya?ml|txt)$/.test(p),
    )
  } catch {
    return false
  }
}
const TOOL_ONLY = process.env.IHUI_SPECIAL_SCOPE === 'full' ? false : stagedIsToolOnly()
if (TOOL_ONLY) {
  console.log(
    '⚡ 专项档:本次未碰判据库文件 ⇒ 跳过判业务代码的专项守门' +
      '(强制全跑:IHUI_SPECIAL_SCOPE=full)',
  )
  // 文案如实两件事(2026-10-30 补):
  // ① 这一档的判据是"staged 里没有判据库文件",不是"只含工具/文档路径"——纯业务提交
  //    (apps/** 改页面/路由)同样落进这一档,所以"专项档"三个字对业务席是误导;缺陷本身
  //    已登记工单,翻转判据的前置 = 被这一档掩盖的存量红先归零(§12e,否则当场变成恒红拦路门)。
  // ② 下文各段 else 的 ⏭ 由 skipCause() 打印**当次实测到的那一个**成因(2026-10-31 接入):
  //    "专项档(本次未碰判据库)" 与 "应急变量 HUSKY_SKIP_X=1" 从此分成两句话。旧形态无论哪种
  //    成因都写后者,于是一次谁都没跳门的普通提交,日志里长得像系统性跳门(归因失真比少跑几道
  //    门更贵:它会让人不去查到底是哪道门没跑)。
  console.log(
    '   ↳ 下文每道 ⏭ 均带实测成因;写"专项档"者本轮无人跳门,写"应急变量"者请查该次定向说明',
  )
}

// 跳门成因如实(§0.3「没判绝不写成判过」的同型;也是上面横幅点名的"后续工单另一格")。
// 病灶:专项档(!TOOL_ONLY 取反)与应急变量两种成因共用一条 else,而文案一律写成
// "(HUSKY_SKIP_X=1, 跳过)" ⇒ 一次谁都没跳门的普通工具提交,日志里长得像系统性跳门。
// 与 §5f judgeInterrupt 同一条纪律:只打印**当次实测到的那一个**成因,不猜、不并档。
function skipCause(envName, opts = {}) {
  const envSet = process.env[envName] === '1'
  // opt-in 腿(条件写的是 `(env ?? '1') !== '1'`)与 opt-out 腿的"没跑"成因完全不同:
  // 前者没设变量就是默认关闭,与专项档无关 —— 混报会把"本来就没这条腿"说成"被专项档掩盖"。
  if (opts.optIn) return envSet ? '应急变量 ' + envName + '=1' : '默认未开启该腿'
  if (envSet && TOOL_ONLY) return '专项档 + 应急变量 ' + envName + '=1'
  if (envSet) return '应急变量 ' + envName + '=1'
  if (TOOL_ONLY) return '专项档(本次未碰判据库)'
  return '成因未判定(请核对本段 if 条件)'
}

// 0. stale 锁清理(2026-09-19 立,根治 index.lock 卡死多 agent)
// 在任何 git 操作前清理可能残留的 index.lock(崩溃 git 进程)+ ihui-git-write.lock(死 PID)。
// 活进程持有的锁不会被误删(clean 内判据:index.lock>60s 或无 git 进程;ihui 锁需 PID 死亡)。
// 清理失败不阻塞 commit(try/catch 兜底)。
try {
  execSync('node scripts/git-lock.mjs clean', {
    stdio: 'inherit',
    cwd: process.cwd(),
    windowsHide: true,
  })
} catch {
  /* 清理失败不阻塞 commit */
}

// 0. staged 文件数预检(2026-07-30 立,防污染事故快速告警)
// 背景:多 agent 并行 + IDE 自动 stage / lint-staged 副作用曾导致 commit 包含非本任务文件。
// 现有 staging-snapshot 机制在 hook 退出前自动 unstage 新增文件,本步骤作为"显式文件数预检"
// 快速告警信号,让 agent 立即看到异常(默认 warn-only,不阻断 commit)。
// 跳过方法:HUSKY_SKIP_STAGED_COUNT=1
try {
  execSync('node scripts/check-staged-files-count.mjs --max=10', {
    stdio: 'inherit',
    cwd: process.cwd(),
    windowsHide: true,
  })
} catch {
  // 守门脚本失败不阻塞 commit(脚本内部 git 失败已自行 exit 0)
}

// 0b. 复活闸(2026-11-04 立,P0「已声明的删除被复活后收编进提交」)───────────────
// 判据单源 `lib/intentional-file-deletion.mjs#judgeResurrection`,与 `safe-commit.mjs`
// Step 3b-2 是**同一份**,区别只在从哪儿取新增面(那边用声明集,这边用索引面 diff)。
//
// 为什么 non-safe-commit 路径还要在 hook 里再立一道:`safe-commit` 只是 AGENTS §12 的
// **约定**入口,仓里仍有 `auto-commit-quiet` 的 `chore(auto)`、人工 `git commit`、各席位
// 自拼的 git 命令 —— pre-commit 是唯一所有提交路径都会经过的地方。实证 `8331e5460a`
// (父提交正是修好 healer 的 `54feeb4011`)把 `105a55a40c` 删掉的 3 件当新增提交回来,
// 全仓零外部引用,直到台账↔树对账才发现。
//
// 与上一段"文件数预检"不同,这一道**失败即阻塞**:回流件是"明确有害且可自动判定"的一档,
// 放过去只会让下一轮清理重来一遍。刻意**不设 HUSKY_SKIP_* 应急变量** —— 台账登记有误时
// 的正确出路是 `--revoke-deletion`(§0.10:多要一次定向说明),不是给一个谁都能按的跳过键。
// 台账坏档 / 读不到索引面 ⇒ 脚本自身 exit 0(判不出只报不拦,绝不当定罪证据)。
try {
  execSync('node scripts/check-staged-resurrection.mjs --quiet', {
    stdio: 'inherit',
    cwd: process.cwd(),
    windowsHide: true,
  })
} catch {
  console.error(
    '❌ Pre-commit 复活闸失败:本次提交把「已登记为有意删除」的文件当新增收编了。' +
      '按上文两条出路处理后重试(确要用回来 ⇒ --revoke-deletion;误带进来 ⇒ git restore --staged)。',
  )
  process.exit(1)
}

// 0c. 生成物拦截(2026-11-12 立,P0「一次 git add -A 把 9038 个生成物纳入提交面」)───────
// 实证:`.archify/verify/snapshot-backfill` 的 33 份隔离实验目录(7128 件)、`.agent_tmp/`(828 件)、
// 迁移目录副本 `drizzle-copy*`(800 件)、独立分析抓包副本 `*.keep.ts`、编译日志,被 `git add -A`
// 一并收编。生成物入库会永久加重仓库历史、淹没真实代码改动,且让"这次到底改了哪些真实代码"无从判断。
// 判据单源 `scripts/check-staged-artifacts.mjs#judgePath`(目录名 / 文件名 / 根目录错位三档),
// 删除侧与重命名删除侧一律放行(清垃圾本身正确)。
// 这一道**失败即阻塞**(与上面的文件数预检不同):生成物是"明确有害且可自动判定"的一档。
// 应急变量 HUSKY_SKIP_STAGED_ARTIFACTS=1 仅供判据确有误报时使用,日常不得按。
try {
  execSync('node scripts/check-staged-artifacts.mjs', {
    stdio: 'inherit',
    cwd: process.cwd(),
    windowsHide: true,
  })
} catch {
  console.error(
    '❌ Pre-commit 生成物拦截失败:暂存区含实验沙箱/日志/副本等生成物。' +
      '按上文出路处理(误带进来 ⇒ git restore --staged <路径>;确为一次性产物 ⇒ 删除或登记 .gitignore)后重试。',
  )
  process.exit(1)
}

// 0d. 单文件字节 / 污染路径(2026-11-22 立,仓库二次膨胀根治)──────────────
// 立因:`scripts/check-file-size.mjs --staged` 早已实现(新增 >2MB 拦、任意暂存 >20MB 拦、
// 生成物目录/密钥/日志路径拦),但 guardian-runner 的 11e 只传 `--staged` 的**触发面**、
// 没把 `--staged` 参数传给脚本 ⇒ 实际只跑行数报告,字节闸从未装车。2026-11-22 仓库从
// 1.5GB 瘦到 113MB 后,这是最后一道会再次被大文件/生成物撑大的缺口。
// 失败即阻塞;应急仅限判据误报:HUSKY_SKIP_FILE_SIZE=1(与脚本内提示同名)。
if (!process.env.HUSKY_SKIP_FILE_SIZE) {
  try {
    execSync('node scripts/check-file-size.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit 字节守门失败:暂存区含 >2MB 新增文件、>20MB 文件、生成物/密钥/日志路径。' +
        '把大文件移出仓库(Release 资产/外部存储),生成物写进 .gitignore,或 git restore --staged <路径> 后重试。',
    )
    process.exit(1)
  }
}

// 0e. RN 端 UI 单源(2026-12-10 立)───────────────────────────────
// 立因:本端 706 个源文件里 @ihui/ui-native 的 Button/Sheet/Dialog/Avatar 全被 import 0 次,
// 屏里散着 168 处裸 ActivityIndicator、65 处裸 <Modal>、341 处 activeOpacity、24 处裸 TextInput。
// 出口修好(共享件补值导出)之后若不设闸,迁一批的同时会长出两批。
// 判据单源 `scripts/check-rn-ui-single-source.mjs`:按 HEAD 面逐文件计数做**差值棘轮**,
// 只拦"本次新增",存量一律只报数(§12e:与本次提交无关的存量不得 blocking)。
// 面取**索引面**(--staged):与本次真带走的内容同面;工作区混着他席未提交改动,不能拿它判红。
// 干净仓库上本行必然 exit 0(基线就是从 HEAD 算的),真失败只可能是本次新增了第二条出口。
// 应急:HUSKY_SKIP_RN_UI_SINGLE_SOURCE=1(判据误报时用,须在提交信息写定向说明)。
if (!process.env.HUSKY_SKIP_RN_UI_SINGLE_SOURCE) {
  try {
    execSync('node scripts/check-rn-ui-single-source.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit UI 单源守门失败:本次改动在 RN 端新增了「同一件事的第二条出口」' +
        '(裸 ActivityIndicator / 裸 Modal / activeOpacity / 裸 TextInput)。' +
        '按上文逐条改成共享出口后重试;若确是把存量从 A 文件迁到 B 文件,请对齐基线' +
        '(node scripts/check-rn-ui-single-source.mjs --update-baseline)并在提交信息里写明迁移意图。',
    )
    process.exit(1)
  }
}

// 0e0b. 对话输入框 / 画布工具栏跨端同步守门(2026-12-24 李总定规)──────────
// 病根:Web 与 RN 各写一套工具条,R51 只锁 RN 内部锚点、管不到 Web 改动不同步;
// 结果底栏语音笔记/语音图标、画布缩放簇位置反复漂移。本门做两件事:
// ① 两端源码结构对账(Web↔RN 同序、同槽位、同信息架构);
// ② 单端改锚点文件而另一端没同批改 → 直接拒提交。
// 判据单源 scripts/check-chat-toolbar-parity.mjs(自测 --self-test)。
// 应急:HUSKY_SKIP_CHAT_TOOLBAR_PARITY=1(须在提交信息写「跨端:仅Web/仅RN(原因)」)。
if (!process.env.HUSKY_SKIP_CHAT_TOOLBAR_PARITY) {
  try {
    execSync('node scripts/check-chat-toolbar-parity.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit 对话工具条跨端同步守门失败:Web 与 RN 的输入框底栏/画布工具栏必须同批同步。' +
        '按提示对齐两端后重试;确属单端兼容修复请在提交信息写「跨端:仅Web/仅RN(原因)」并设 HUSKY_SKIP_CHAT_TOOLBAR_PARITY=1。',
    )
    process.exit(1)
  }
}

// 0e0b. Web 弹层取消键禁描边(2026-12-19 李总定规,与 RN R47 同源)──────────
// 弹层固定底栏 / 成对动作行的取消、关闭、次操作一律 tertiary(灰底无框)或 ghost,禁止 outline 描边。
// 判据单源 scripts/check-web-dialog-outline.mjs(AST,零存量,新增即红)。
// 应急:HUSKY_SKIP_WEB_DIALOG_OUTLINE=1(须在提交信息写定向说明)。
if (!process.env.HUSKY_SKIP_WEB_DIALOG_OUTLINE) {
  try {
    execSync('node scripts/check-web-dialog-outline.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit 弹层取消键守门失败:Web 弹层底栏/成对动作行的取消、关闭、次操作不得使用 ' +
        'variant="outline" 描边按钮,请改为 variant="tertiary"(灰底无框)或 ghost 后重试。',
    )
    process.exit(1)
  }
}

// 0e0c. Web 页面禁止 RN 共享屏渲染(2026-12-20 李总定规,根治 Web 钱包页出现 RN 样式)──
// Web 必须以 @ihui/ui-react / Web 原生组件渲染;禁止 import @ihui/rn-app / @ihui/ui-native /
// react-native / react-native-web 经 react-native-web 转出 RN 界面。跨端只共享类型、逻辑、API、i18n。
// 判据单源 scripts/check-web-native-screen-policy.mjs(AST 差值棘轮,存量债务见
// scripts/data/web-native-screen-debt.json,只减不增,新增即红)。
// 应急:HUSKY_SKIP_WEB_NATIVE_SCREEN_POLICY=1(须在提交信息写定向说明)。
if (!process.env.HUSKY_SKIP_WEB_NATIVE_SCREEN_POLICY) {
  try {
    execSync('node scripts/check-web-native-screen-policy.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit Web 原生渲染守门失败:Web 页面新增了 RN 共享屏/RN 基础包依赖' +
        '(@ihui/rn-app / @ihui/ui-native / react-native / react-native-web)。' +
        '请改用 @ihui/ui-react 的 Web 原生组件重写;跨端只共享类型/逻辑/API/i18n,' +
        '不得用 react-native-web 把 RN 界面转成 Web 页面。',
    )
    process.exit(1)
  }
}

// 0e1b. Web + 扩展头像单源(2026-12-17 李总定案)────────────────────────
// 头像一律走共享 Avatar,无描边、不得正圆/胶囊;禁止手写 <img>/<Image>、getInitials 与本地 Avatar。
// 判据单源 scripts/check-web-avatar-single-source.mjs(零存量,新增即红)。
// 应急:HUSKY_SKIP_WEB_AVATAR_SINGLE_SOURCE=1(须在提交信息写定向说明)。
if (!process.env.HUSKY_SKIP_WEB_AVATAR_SINGLE_SOURCE) {
  try {
    execSync('node scripts/check-web-avatar-single-source.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit 头像单源守门失败:Web/扩展端头像必须走共享 <Avatar>,不得手写 <img>/<Image>、' +
        'getInitials 首字盒、第二套 Avatar 组件,也不得给头像加 border/ring/rounded-full。' +
        '请按上文提示迁回共享组件后重试。',
    )
    process.exit(1)
  }
}

// 0e1c. 全项目图片 / 视频 / 二维码描边单源(2026-12-17 李总定案)──────────────
// 图片/视频一律无描边;二维码走 QrImage(Web/扩展)/RN 恒白底无描边;证照票据走 DocumentImage(仅最轻 subtle)。
// 判据单源 scripts/check-image-border-single-source.mjs(AST,零存量,新增即红)。
// 应急:HUSKY_SKIP_IMAGE_BORDER_SINGLE_SOURCE=1(须在提交信息写定向说明)。
if (!process.env.HUSKY_SKIP_IMAGE_BORDER_SINGLE_SOURCE) {
  try {
    execSync('node scripts/check-image-border-single-source.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit 图片描边单源守门失败:图片/视频/二维码不允许描边。' +
        '请按上文逐条去掉媒体容器 border/ring/outline;证照票据迁 DocumentImage,二维码迁 QrImage 后重试。',
    )
    process.exit(1)
  }
}

// 0e1d. 官网营销页视觉语言红线(2026-12-21 李总定规)───────────────────
// 立因:能力全景「美化」擅自引入彩色极光/渐变标题/领域彩色渐变卡片,被李总否决。
// 官网营销页只许语义令牌与品牌黑白语言;禁止名色调色板/任意色值/彩色渐变/极光光晕/渐变文字。
// 判据单源 scripts/check-marketing-visual-language.mjs(--staged 判新增/改动行,不设任何放行变量)。
try {
  execSync('node scripts/check-marketing-visual-language.mjs --staged', {
    stdio: 'inherit',
    cwd: process.cwd(),
    windowsHide: true,
  })
} catch {
  console.error(
    '❌ Pre-commit 官网营销页视觉语言守门失败:营销页不得自创彩色渐变、极光光晕、渐变文字或任意色值,请改回语义令牌/品牌黑白语言。',
  )
  process.exit(1)
}

// 0e1e. 无限画布 / AI 面板预览视觉语言红线(2026-12-29 李总定规)───────────
// 立因:画布总览预览占位把紫色示意块换成 bg-foreground/text-foreground 纯黑填充,
// 出现黑横条/黑实心圆/黑块,被李总当场否决「都有全局 token 为啥还要自己瞎搞」。
// 预览占位只许中性灰弱对比语义令牌;foreground/primary 只用于正文、图标、主按钮和选中态。
// 判据单源 scripts/check-canvas-visual-language.mjs(--staged,不设放行变量)。
try {
  execSync('node scripts/check-canvas-visual-language.mjs --staged', {
    stdio: 'inherit',
    cwd: process.cwd(),
    windowsHide: true,
  })
} catch {
  console.error(
    '❌ Pre-commit 无限画布预览视觉语言守门失败:画布总览占位禁用 foreground/primary 纯黑填充或黑描边,请改用 muted/muted-foreground 低对比灰阶语义令牌。',
  )
  process.exit(1)
}

// 0e2. RN 图标尺寸统一 token(2026-12-17 李总定案)─────────────────────
// 立因(李总原话):「纳闷了 图标为啥不一样大呢?为啥不是统一token」——顶栏、
// 列表、空态、按钮各自拿裸数字/rnType 字号/rnGeometry.glyph*/本地 ICON 常量当图标边长。
// 判据单源 scripts/check-rn-icon-sizes.mjs:AST 判据四类,零容忍,红即回潮。
// 应急:HUSKY_SKIP_RN_ICON_SIZES=1(判据误报时用,须在提交信息写定向说明)。
if (!process.env.HUSKY_SKIP_RN_ICON_SIZES) {
  try {
    execSync('node scripts/check-rn-icon-sizes.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit 图标尺寸 token 守门失败:本次改动在 RN 端写死了图标尺寸或绕开了统一 token。' +
        '按上文逐条改成 @ihui/design-tokens 的 ICON_SIZES(交互图标)或 DISPLAY_GLYPH_SIZES(非交互大号图形)后重试。',
    )
    process.exit(1)
  }
}

// 0e3. RN 页面容器间距唯一角色(2026-12-16 立)───────────────────────────
// 立因(李总原话):「rn端为什么所有页面的容器上下间距数值乱七八糟各种数值呢?
// 不能直接引用同一个 token 改一个数全局都变吗」——垂直方向此前无归属:
// 顶部呼吸硬编码 rnSpacing.xl、底部各屏自写 24/32/40/48/96,pageBottom 角色 0 消费。
// 判据单源 scripts/check-rn-page-spacing-roles.mjs:全部天然为绿、无需基线,红即回潮。
// 应急:HUSKY_SKIP_RN_PAGE_SPACING_ROLES=1(判据误报时用,须在提交信息写定向说明)。
if (!process.env.HUSKY_SKIP_RN_PAGE_SPACING_ROLES) {
  try {
    execSync('node scripts/check-rn-page-spacing-roles.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit 页面间距角色守门失败:页面容器垂直留白回潮成硬编码档位或角色断线。' +
        '顶部呼吸用 rnSpacingFor.pagePadTop、底部留白用 rnSpacingFor.pageBottom,' +
        '档位值只在 packages/design-tokens/src/spacing.ts 改一处。',
    )
    process.exit(1)
  }
}

// 0e3b. RN 顶栏统一规范(2026-12-19 立)──────────────────────────────────
// 立因:顶栏混用纯文字钮 / 自绘 Tappable / 不同尺寸墨色的图标按钮 / 各页自定义标题容器。
// 判据单源 scripts/check-rn-header-actions.mjs(AST,零存量,新增即红)。
// 应急:HUSKY_SKIP_RN_HEADER_ACTIONS=1(须在提交信息写定向说明)。
if (!process.env.HUSKY_SKIP_RN_HEADER_ACTIONS) {
  try {
    execSync('node scripts/check-rn-header-actions.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit RN 顶栏规范守门失败:顶栏动作/标题形态回潮。' +
        '动作按钮统一 HeaderIconButton(icon + accessibilityLabel);标题装饰用 PageHeaderTitle;' +
        '标题/副标题直接平铺 <Text>;NavBar 图标动作放 leftActions/rightActions 数组。',
    )
    process.exit(1)
  }
}

// 0e4. Web/扩展/共享 Web 基座表单控件单源(2026-12-15 立;2026-12-30 零基线硬锁彻底根治)──────────
// apps/web、apps/extension 与 packages/ui-react 共享基座生产 .tsx 禁止裸 <input>/<textarea>/<select>;
// 仅 input.tsx / textarea.tsx / native-select.tsx 三枚基座文件可各自保留本元素。F1/F2/F3 基线必须全 0,零豁免,不允许 form-exempt 绕行。
// 判据单源 scripts/check-web-form-controls-single-source.mjs;推送接收端与 guardian 全量档同判据硬拦。
if (!process.env.HUSKY_SKIP_WEB_FORM_CONTROLS) {
  try {
    execSync('node scripts/check-web-form-controls-single-source.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit 表单控件单源守门失败:本次改动在 Web/扩展/共享 Web 基座手搓了原生 input / textarea / select。' +
        '输入基座统一用 @ihui/ui-react 的 Input / Textarea / NativeSelect(与 RN 同源);' +
        '需要 label/error/计数/多选复合能力用 @/components/form 的 Input / Textarea / Select;' +
        '零豁免、不允许 form-exempt 绕行;推送接收端会再次硬拦,紧急跳过变量也绕不过。',
    )
    process.exit(1)
  }
}

// 0e4a. 桌面静态壳表单控件单源(2026-12-30 立,李总定案「彻底根治」)────────────────────────
// apps/desktop/src-tauri/shell/ 无法用 React 组件;所有原生 input/textarea/select 必须加载并继承
// shell-controls.css 唯一基座,页面只保留自身视觉样式;零例外,推送接收端与 guardian 同判据硬拦。
if (!process.env.HUSKY_SKIP_DESKTOP_SHELL_CONTROLS) {
  try {
    execSync('node scripts/check-desktop-shell-controls-single-source.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit 桌面静态壳表单控件单源守门失败:壳页面里的 input/textarea/select 没有走 shell-controls.css 唯一基座。' +
        '确保页面 head 在第一个 <style> 之前加载 shell-controls.css;基座规则(外观重置/字体继承/可拖拽区关闭/聚焦环)只保留在 shell-controls.css,页面只写自身视觉样式;推送接收端会再次硬拦。',
    )
    process.exit(1)
  }
}

// 0e4a2. 小程序端表单控件单源(2026-12-30 立,李总定案「彻底根治」)──────────────────────
// 小程序输入只能走 components/FocusField(FocusInput/FocusTextarea → @ihui/ui-native Input),
// 选择器也只能走 components/FocusField 的 FormPicker;开关/单选/复选只能走 @ihui/ui-native 共享 Switch/Radio/Checkbox;
// 禁止直接 import @tarojs/components 的 Input/Textarea/Picker/Switch/Checkbox/Radio/Group/Slider/PickerView,
// 也禁止绕开适配器直接引共享 Input。零基线全 0,推送接收端与 guardian 同判据硬拦。
if (!process.env.HUSKY_SKIP_MINIAPP_FORM_CONTROLS) {
  try {
    execSync('node scripts/check-miniapp-form-controls-single-source.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit 小程序表单控件单源守门失败:输入控件必须走 FocusField(FocusInput/FocusTextarea → 共享 Input),选择器也必须走 FocusField 的 FormPicker,开关/单选/复选必须走 @ihui/ui-native 共享组件。' +
        '禁止直接 import @tarojs/components 的 Input/Textarea/Picker/Switch/Checkbox/Radio/Group/Slider/PickerView,也禁止绕开 FocusField 直接引 @ihui/ui-native Input;推送接收端会再次硬拦。',
    )
    process.exit(1)
  }
}

// 0e4a3. 服务端/静态 HTML 控件单源(2026-12-30 立,李总定案「彻底根治」)────────────────────
// 分享页/制品外壳/导出页/报告/静态预览/oneclick/下载页等不走 React 的静态 HTML:
// TS 字符串页必须调用 @ihui/shared/design/static-html-controls 的 staticHtmlControlsStyleTag(),
// 独立 .html 文件由 scripts/sync-static-html-controls.mjs 同步同一基座并校验零漂移;零基线,推送接收端同判据硬拦。
if (!process.env.HUSKY_SKIP_STATIC_HTML_CONTROLS) {
  try {
    execSync('node scripts/check-static-html-controls-single-source.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit 服务端/静态 HTML 控件单源守门失败:静态 HTML 页里的原生 button/input/textarea/select 未走共享控件基座。' +
        'TS 生成页请导入并调用 @ihui/shared/design/static-html-controls 的 staticHtmlControlsStyleTag();' +
        '独立 .html 文件请运行 node scripts/sync-static-html-controls.mjs 同步基座块(须在第一个 <style> 之前);推送接收端会再次硬拦。',
    )
    process.exit(1)
  }
}

// 0e4b. 全项目搜索框单源(2026-12-18 立,李总定案「整个项目只允许有一个搜索框组件及样式」)
// 立因:两套搜索框实现样式各异,另有页面手写 <input type="search">。收口后按端原生分工:
// Web/扩展唯一实现 = packages/ui-react/src/components/search-input.tsx(纯 DOM),
// RN/共享屏唯一实现 = packages/app/src/components/SearchInput.tsx。
// 判据单源 scripts/check-search-input-single-source.mjs(差值棘轮,基线 search-input-single-source-baseline.json)。
if (!process.env.HUSKY_SKIP_SEARCH_INPUT_SINGLE_SOURCE) {
  try {
    execSync('node scripts/check-search-input-single-source.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit 搜索框单源守门失败:本次改动新增了第二套搜索框实现/手写搜索框/非统一出口。' +
        "Web/扩展只允许 import { SearchInput } from '@ihui/ui-react/search-input'(包内深出口,转出唯一共享实现 packages/app/src/components/SearchInput.tsx);" +
        '不提供行内或文件级豁免(旧 search-box-exempt 标记已废除)。逐条出口见门脚本 RULES.fix。',
    )
    process.exit(1)
  }
}

// 0e4c. 提示气泡(Tooltip)单源(2026-12-19 立,李总定规「提示窗全项目只允许一套样式」)
// 立因:feedback/Tooltip 与 ui-react tooltip 两套 Radix 实现样式/动画不一致,另有手写
// role="tooltip" 气泡各写外观。唯一实现 = packages/ui-react/src/components/tooltip.tsx,
// apps/web/src/components/feedback/Tooltip.tsx 只转出;自定位气泡复用 TOOLTIP_SURFACE_CLASS。
// 判据单源 scripts/check-tooltip-single-source.mjs。
if (!process.env.HUSKY_SKIP_TOOLTIP_SINGLE_SOURCE) {
  try {
    execSync('node scripts/check-tooltip-single-source.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit 提示气泡单源守门失败:本次改动新增了第二套 Tooltip 实现/直连 Radix/手写气泡外观。' +
        "统一从 '@ihui/ui-react/tooltip'(或 @/components/feedback)导入;自定位气泡复用 TOOLTIP_SURFACE_CLASS," +
        '确属特例行内写 tooltip-exempt: <原因>。逐条出口见门脚本。',
    )
    process.exit(1)
  }
}

// 0e4c2. 浏览器原生 title 气泡守门(2026-12-20 立,李总定规「彻底根治杜绝」)
// 立因:源码 title=/SVG <title>、运行时 .title 赋值、DOMPurify 放行 title 都会触发原生气泡。
// 与 0e4c 分开成门:Tooltip 单源管"样式唯一",本门管"原生提示窗归零",两者互不替代。
// 判据单源 scripts/check-native-title-tooltip.mjs。
if (!process.env.HUSKY_SKIP_NATIVE_TITLE_TOOLTIP) {
  try {
    execSync('node scripts/check-native-title-tooltip.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit 原生 title 气泡守门失败:本次改动新增了浏览器原生 title/SVG <title>/' +
        '动态 DOM .title/setAttribute("title")/未禁用 title 的 DOMPurify 净化调用。' +
        '改用统一 <Tooltip>(@/components/feedback 或 @ihui/ui-react/tooltip);' +
        'iframe 的 title 请写 aria-label,DOMPurify 显式 FORBID_ATTR/FORBID_TAGS 禁 title。',
    )
    process.exit(1)
  }
}

// 0e3. Web 端空态单源(2026-12-15 立)──────────────────────────────
// 立因:apps/web 带「暂无/还没有」文案的 200+ 文件里,精确判据下 15 个是手搓空态;
// Empty 组件全仓此前只有 1 个调用点 —— 不是不想复用,是它长期只有 64 图标砖一档,
// 后台表格要的「图标 + 一行灰字」根本表达不出来。三档补齐后设闸,只拦本次新增。
// 判据单源 scripts/check-web-empty-state-single-source.mjs(差值棘轮,基线 web-empty-state-baseline.json)。
if (!process.env.HUSKY_SKIP_WEB_EMPTY_STATE) {
  try {
    execSync('node scripts/check-web-empty-state-single-source.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit Web 空态单源守门失败:本次改动在 Web 端手搓了一套空态。' +
        '整屏用 <Empty icon title description action />;表格/列表行内用 <Empty variant="bare" icon title />;' +
        '卡片内紧凑档用 variant="dense";特化布局也必须复用共享 Empty,不设行内豁免。' +
        '存量迁移请对齐基线(node scripts/check-web-empty-state-single-source.mjs --update-baseline)并在提交信息写明意图。',
    )
    process.exit(1)
  }
}

// 0e3a. 分享单一真相源(2026-12-20 立,李总拍板全项目分享按钮/行为收口)──────────
// 立因:分享按钮/lucide Share2/系统分享/微信原生分享/ShareSheet 此前散落在页面里,
// 外观、热区、无障碍与降级行为各写各的。唯一实现:packages/shared/src/share/share-core.ts
// + apps/mobile-rn/src/share/share-service.tsx + apps/web/src/lib/share.ts
// + packages/ui-native/src/share-button.tsx + packages/ui-react/src/components/share-button.tsx。
// 判据单源 scripts/check-share-single-source.mjs(基线 share-single-source-baseline.json,存量已清零)。
if (!process.env.HUSKY_SKIP_SHARE_SINGLE_SOURCE) {
  try {
    execSync('node scripts/check-share-single-source.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit 分享单一真相源守门失败:本次改动新增了第二套分享按钮/图标或旁路分享调用。' +
        '分享按钮统一用 <ShareButton>,只读/菜单图标用 <ShareGlyph>;RN 走 useShare()/share(),Web 走 shareOnWeb();' +
        '微信/系统分享底层只允许在 share-service 内调用。不提供行内或文件级豁免(旧 share-single-source-exempt 标记已废除)。',
    )
    process.exit(1)
  }
}

// 0e2. 收编屏行数回涨(2026-12-13 立)──────────────────────────────
// 立因(真实事故):`41bf6dfc5` 基于早于 `a38587ae0` 的旧基线合并,把设备屏整块盖回
// 916 行自包含屏、删掉共享屏的 renderTopSlot 插槽、削掉端内 7 例测试与 5 语言词条;
// 门 344 判不出这一型(旧版自包含屏本身不违反 R1–R24,但第二条出口又回来了)。
// 判据单源 `scripts/check-rn-screen-collapse-regression.mjs`:登记过的收编屏只许降不许涨,
// 回滚级回涨必红,并点出 collapsedBy / restoredBy 两个笔号。
// 面取索引面(--staged):与本次真带走的内容同面。
// 基线只有「重新收编」才允许手改,刻意不提供 --update-baseline(否则回滚后能一键抹平)。
// 应急:HUSKY_SKIP_RN_SCREEN_COLLAPSE=1(判据误报时用,须在提交信息写定向说明)。
if (!process.env.HUSKY_SKIP_RN_SCREEN_COLLAPSE) {
  // 只在本次真暂存了登记文件时才判:不碰这些屏的提交一律放行。
  // 若某一笔回滚已落库成存量,本门不因此变恒红(恒红门只会逼人 --no-verify,连带废掉整条链)。
  let collapseHit = true
  try {
    const fsLocal = require('node:fs')
    const baseline = JSON.parse(
      fsLocal.readFileSync(
        path.join(process.cwd(), 'scripts/data/rn-screen-collapse-baseline.json'),
        'utf8',
      ),
    )
    const registered = (baseline.entries || []).map((e) => e.file)
    const stagedList = execFileSync(
      'git',
      ['diff', '--cached', '--name-only', '--diff-filter=ACMRT'],
      {
        stdio: ['ignore', 'pipe', 'pipe'],
        encoding: 'utf8',
        cwd: process.cwd(),
        windowsHide: true,
      },
    )
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
    collapseHit = stagedList.some((f) => registered.includes(f))
  } catch {
    collapseHit = true // 取不到输入就判(多跑一次比漏判安全;门体自己会给 exit 2)
  }
  if (collapseHit) {
    try {
      execSync('node scripts/check-rn-screen-collapse-regression.mjs --staged', {
        stdio: 'inherit',
        cwd: process.cwd(),
        windowsHide: true,
      })
    } catch {
      console.error(
        '❌ Pre-commit 收编屏回涨守门失败:本次改动把已收编为共享薄壳的 RN 屏整块退回旧版' +
          '(行数暴涨 / 共享插槽被删 / 关键形态丢失)。按基线 entries[].collapsedBy 的产物恢复;' +
          '确属重新收编才允许手改 scripts/data/rn-screen-collapse-baseline.json 并在提交信息写明。',
      )
      process.exit(1)
    }
  }
}

function run(label, cmd) {
  console.log(label)
  try {
    execSync(cmd, { stdio: 'inherit', cwd: process.cwd(), windowsHide: true })
    return true
  } catch {
    console.error(`❌ ${label}失败，提交已阻止`)
    return false
  }
}

// ─── 守门批捕获(run + 汇总行解析,2026-10-11 立,G-1118437)──────────────────────
// 为什么要有本地 runCapturing:守门批实测最坏 244s(push 门实测),而本文件的旧 run() 硬编码 60_000ms 超时
// —— 60s 一到,守门批整批被杀、pre-commit 看起来"跑完了"而其实一半都没判(§12f 记的恒红/假绿两侧同源)。
// 300s 是"push 门实测上界 + 余量"，不是拍脑袋。
//
// ⚠️ 2026-10-12 实测推翻 300s 这一档(合并提交,52 文件宽暂存集):
//   全量批 237 项检查 / 210 项执行(27 跳过)/ 并行池墙钟 **1023.8s**
//   (逐门耗时凭证 .ihui-agent/tmp/guardian-timing.json:门内和 2003.7s,最慢真门
//   check-staged-revert 132s / check-test-collection-runs 110s / provenance-ledger 102s)。
//   300s 处在 ~30% 进度被掐断:无汇总段、无归因,当日连续 3 次提交被阻的结构性真因
//   —— 宽暂存集(合并/大批量)触发远多于常规提交的门,批长随暂存面单调增长。
//   新默认 1_800_000ms = 1023.8s 实测 + ~75% 余量;`HUSKY_GATE_BATCH_TIMEOUT_MS` 可调
//   (重载合并 / CI 慢机按需上调,与 safe-commit 的 `IHUI_SAFE_COMMIT_BATCH_TIMEOUT_MS`
//   同型;注意 safe-commit 自跑档默认 900s 也已被同一实测超过,那处是它自己的参数)。
//   定位是兜底不是判据:单门仍有 `GUARDIAN_GATE_TIMEOUT_MS`(默认 300s)各自封顶,
//   批内和由并行池收敛;只有"runner 本身死住"才由这层拦,不该有正常批走到这。
//
// 为什么 capture 而不读 .ihui-agent/state/hook-logs/pre-commit.log:那份日志是 shell 层 tee 的产物，
// 写入与本进程读取之间没有同步点(tee 缓冲 + 文件系统延迟)，刚跑完就 readFileSync 会拿到半截
// —— 本仓 §12 记过一次同型(hook 日志当第二输入源而没有轮次绑定锁)。
// 管道直采不经过文件，没有这个窗口。
//
// 解析失败不等于门失败:parseGateSummary 拿不到"总检查数"时返回 total:null +
// timedOut:true(可能被杀/可能格式漂移)，但 runCapturing 的 ok 才是真退出码 ——
// guardian-runner 跑完且 blocking 门全绿 => ok:true => 本门放行；汇总行只是给
// ROUND.gatesRan/failed/total 记账用，判据不依赖它。

/** 剥 ANSI 色码(与 reporter 的 stripAnsi 同式;CJS 不能 require ESM)。 */
function stripAnsi(text) {
  const ESC = String.fromCharCode(27)
  const ansiRe = new RegExp(ESC + '\\[[0-9;]*m', 'g')
  return String(text ?? '').replace(ansiRe, '')
}

/**
 * 守门批输出捕获:实现与 maxBuffer 判据在 ./hook-capture.js(可被测试 import,本钩子不可 import)。
 */

/**
 * 从 guardian-runner 的 stdout 提取「总检查数 / 失败」汇总行。
 * 拿不到(格式漂移/被杀) => total:null + timedOut:true —— 未判定，不冒 0。
 */
function parseGateSummary(output) {
  const lines = stripAnsi(output).split(/\r?\n/)
  let total = null
  let failed = null
  for (const line of lines) {
    const m = line.match(/^\s*总检查数:\s*(\d+)/)
    if (m) {
      total = Number(m[1])
    }
    const f = line.match(/^\s*失败:\s*(\d+)/)
    if (f) {
      failed = Number(f[1])
    }
  }
  // runner 只在 failed>0 时打印"失败:"行；没打印 = 0(不是解析不出)。
  const timedOut = total === null
  return { total, failed: timedOut ? null : (failed ?? 0), timedOut }
}

// ─── 轮次正证(round witness,2026-09-30 立)───────────────────────────
// 要补的那一格:`scripts/plan-bypass-ledger-report.mjs` 想回答"这枚提交到底有没有被守门看过",
// 但它过去的唯一正证是**去钩子日志里找一段与提交文件集逐字等值的回显** —— 那条件太脆:
// lint-staged 改写过文件、并发会话同一窗口 stage 了别的东西,都会让一次正常提交找不到匹配轮,
// 于是 2026-09-30 现读 1466 枚里 normal 只认得出 5 枚。脆判据的失效方向是"多报 unknown",
// 看着诚实,实际是把"检查全废的提交量"这个问题永久留在答不准。
// 所以由钩子**自己**落一条机器可读记录(不靠解析彩色日志、不靠字符串对齐),统计器用
// `gatesRan ∧ gatesPassed ∧ headBefore == 该提交的父 ∧ 提交文件集 ⊆ 本轮所见的暂存集` 作正证。
// 三条不许漂:
//  ① **一方记录只能证明"门看过这些文件且没红"**,不能证明提交的正是那些文件(那需要 sha,
//     而 pre-commit 阶段还不存在)⇒ 它仍是**下界型**证据,只是比"逐字等值"结实;
//  ② 门根本没跑就退出(lint-staged 失败等)时 `gatesRan` 必为 false ⇒ 永远不得被用来发合格证;
//  ③ 写失败绝不影响提交:整个记录裹在 try 里,连 exit 回调也不允许抛。
const ROUND_FILE_REL = '.ihui-agent/state/hook-logs/pre-commit-rounds.jsonl'
const ROUND = {
  ts: new Date().toISOString(),
  headBefore: '',
  stagedFiles: [],
  // safe-commit 经 env 传入的声明文件清单(逐行一项);普通 git commit 下 env 不存在 ⇒ []
  // 空清单让 first-party 匹配落到 ⊆-weak 分支(见 plan-bypass-ledger-report.mjs L596+),这是设计而非缺陷
  declaredFiles: (process.env.IHUI_DECLARED_FILES || '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean),
  gatesRan: false,
  // 初始必须是 false(布尔),不能是 null —— 闸内任何提前 exit 时这条记录对统计器
  // 仍可读(gatesPassed:false + gatesRan:false = "没跑到",而 null 在分类器眼里是坏形状)
  gatesPassed: false,
  failed: null,
  total: null,
  gatesTimedOut: false,
  // 只读档:runner 一律以 --staged 跑(pre-commit 语义),此字段防统计器把它读成全量
  stagedMode: true,
}
let roundWritten = false
function writeRoundRecord(exitCode) {
  if (roundWritten) return
  roundWritten = true
  try {
    const { appendFileSync, mkdirSync } = require('fs')
    const path = require('path')
    const file = path.join(process.cwd(), ROUND_FILE_REL)
    mkdirSync(path.dirname(file), { recursive: true })
    appendFileSync(file, JSON.stringify({ ...ROUND, exitCode: exitCode ?? null }) + '\n', 'utf8')
  } catch {
    /* 记录写不出去 ≠ 提交该失败;但统计器会因此把这一轮读成"没跑过",方向是少发合格证 */
  }
}
// 本文件里有几十处 process.exit(1)(每个失败点一个),所以只挂**一个** exit 回调统一落记录;
// SIGINT/SIGTERM 走不到 'exit' 时由 staging-snapshot 那套信号处理负责还原暂存区,
// 记录缺失只意味着那一轮拿不到正证 —— 与"把没判写成判过了"相比,这是可接受的失效方向。
process.on('exit', writeRoundRecord)

// ─── 轮次记录的取证面提前填(2026-11-04 立)──────────────────────────────────
// 病灶(实测归因事故):下面 `if (!runLintStaged()) process.exit(1)` 以及派生腿的失败出口都在
// L1213(`ROUND.headBefore = ...`)之前 ⇒ 记录永远是 `stagedFiles:[],headBefore:""`,与
// "索引上下文拒绝"无法区分;实测 21:19:12 一轮 lint-staged eslint 红被别席读成"并发抢索引"。
// 修法:在**任何会失败的腿开跑之前**先把 HEAD 与暂存面填进记录(同一条命令、同一时刻的真相),
// lint-staged 之后的 L1213 仍会覆盖成门看到的那一份 —— 失败留下的则是"开跑时"那一份。
try {
  const gitOutEarly = (cmd) =>
    execSync(cmd, {
      encoding: 'utf8',
      cwd: process.cwd(),
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 30_000,
      // 2026-11-12:execSync 默认 maxBuffer 1MB。本仓索引 36,242 条时
      // `git diff --cached --name-only` 约 2MB,默认值下抛 ENOBUFS,被下面的 catch
      // 静默吞掉 ⇒ 轮次记录的 stagedFiles 永远是空,事后归因被读成"这轮没暂存"。
      // 抬到 256MB 只改容量不改判据。
      maxBuffer: 1 << 28,
    }).trim()
  ROUND.headBefore = ROUND.headBefore || gitOutEarly('git rev-parse HEAD')
  ROUND.stagedFiles = ROUND.stagedFiles.length
    ? ROUND.stagedFiles
    : gitOutEarly('git diff --cached --name-only')
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
} catch {
  /* 取不到就保持空 —— 失效方向是"记录少",与写失败同向 */
}
// ─── staging area 入口快照(2026-07-26 立) ──────────────────
// 背景:多 agent 并行时曾出现非本任务文件被 commit 的事故(IDE 自动 stage / 未察觉的
//       git add / lint-staged 副作用)。本机制在 pre-commit 入口快照 staging area,
//       在 hook 退出前(无论成功失败)对比当前 staged 与快照,自动 unstage 新增文件,
//       确保 commit 仅包含用户显式 staged 的文件。
// 信号处理(2026-07-26 立):setupRestoreOnExit 封装 exit + SIGINT + SIGTERM 三种退出路径,
//       避免 Ctrl+C 时 staging area 不还原(process.on('exit') 在 SIGINT 时不触发)。
// 豁免:HUSKY_SKIP_STAGING_RESTORE=1 跳过还原(紧急情况用)
// 详见:scripts/lib/staging-snapshot.js
const INITIAL_STAGED_SNAPSHOT = takeStagingSnapshot()
setupRestoreOnExit(INITIAL_STAGED_SNAPSHOT, {
  skip: process.env.HUSKY_SKIP_STAGING_RESTORE === '1',
})

// ─── 索引完整性入口自检(2026-11-08 立)──────────────────────────────────────
// 真实事故:提交时索引在 hook 期间被并跑进程清空,`git ls-files` 返回 0、全仓显示
// staged-deleted,于是约 30 道 blocking 门集体判“枚举到 0 个源码文件”而假红,与提交
// 内容无关。门禁层无法把“索引读成空”与“本来就没有文件”区分开,必须在入口 fail-closed:
//   - HEAD 有内容而索引 0 条 ⇒ 是索引被清空/删除,不是空的 staged 清单;
//   - 索引读不出来 ⇒ 未判定,不允许在盲区里跑门禁。
// 该判据不依赖任何 GIT_* 旁路,也不放宽任何门;恢复方式保持人工可控。
const ENTRY_INDEX_INTEGRITY = captureIndexIntegrity({ cwd: process.cwd() })
if (!ENTRY_INDEX_INTEGRITY.ok) {
  console.error(
    `\n❓ 索引完整性入口自检未判定:读取索引失败:${ENTRY_INDEX_INTEGRITY.error || '未知错误'}`,
  )
  console.error('   不能在读不到索引的情况下跑门禁(否则每道门都可能把 0 条当成事实)。')
  console.error('   提交已阻止(exit 2)。')
  process.exit(2)
}
if (ENTRY_INDEX_INTEGRITY.entries === 0 && ENTRY_INDEX_INTEGRITY.headEntries > 0) {
  console.error(
    `\n❌ 索引完整性入口自检失败:HEAD 有 ${ENTRY_INDEX_INTEGRITY.headEntries} 条,` +
      `当前索引 ${ENTRY_INDEX_INTEGRITY.indexFile || '(默认 .git/index)'} 却只有 0 条。`,
  )
  console.error('   这是索引被清空/删除,不是本次提交内容的问题;')
  console.error('   此时任何门禁都会“枚举到 0 个源码文件”并假红。')
  console.error('   恢复索引(先确认工作树没有他人未提交改动): git read-tree HEAD && git add -A')
  console.error('   提交已阻止(exit 2)。')
  process.exit(2)
}

// ─── 定版索引退出网(2026-11-04 立)──────────────────────────────────────────
// 位置:在 staging area 还原之后、`.lock` 回写之前 —— 前者可能按快照重排索引条目,
// 后者必须读到复原后的内容。runLintStaged 内已做过一次(挡住「Staging changes from tasks」);
// 这里兜住 lint-staged **之后**的任何腿再次回灌同一批条目。
if (PIN_SNAPSHOT) {
  process.on('exit', () => {
    const pin = indexPinGuard.restorePinnedIndex({
      gitCwd: INDEX_CTX.cwd,
      env: process.env,
      snapshot: PIN_SNAPSHOT,
    })
    if (pin.undetermined) {
      try {
        require('node:fs').writeSync(
          2,
          `❓ 定版索引保护未判定:${pin.detail}\n   提交已阻止(exit 2):索引内容读不全。\n`,
        )
      } catch {
        console.error(`❓ 定版索引保护未判定:${pin.detail}`)
      }
      process.exitCode = 2
      return
    }
    if (!pin.ok) {
      try {
        require('node:fs').writeSync(
          2,
          `❌ 定版索引保护失败:${pin.detail}\n   提交已阻止:调用方定版的私有索引内容无法复原。\n`,
        )
      } catch {
        console.error(`❌ 定版索引保护失败:${pin.detail}`)
      }
      if (process.exitCode === 0 || process.exitCode === null || process.exitCode === undefined)
        process.exitCode = 1
    }
  })
}

// ─── 索引上下文收尾(2026-11-04 立)──────────────────────────────────────────
// 必须**最后注册**:Node 的 'exit' 监听器按注册顺序执行,所以这里的顺序是
//   ① 私有索引内容护栏(文件顶部,最先注册)→ ② staging area 还原 → ③ 定版索引退出网
//   (上一段)→ ④ 这里回写 .lock。
// 回写只在钩子整体成功时做(失败时父 git 会丢弃自己那份临时索引),随后删掉本次副本。
process.on('exit', () => {
  try {
    indexContext.finalizeIndexContext(INDEX_CTX, process.exitCode)
  } catch (e) {
    console.error(
      `❌ 索引上下文收尾失败(不影响本次判定,但请核对父 git 的临时索引):${e?.message ?? e}`,
    )
  }
})

// 0b. staged 文件清单审计(2026-08-06 立,防同目录文件级污染)
// 背景:commit aa15bec23 "fix(web): message-list ..." 意外包含 message-input.tsx(其他 agent 改的)。
// 根因:message-input.tsx 在 hook 执行前已被 IDE/其他 agent staged,takeStagingSnapshot 把它
//       当成本任务文件,restoreStaging 不会 unstage。所有领域级守门都放过(同目录 scope=web 匹配)。
// 本步骤:打印 staged 文件清单(按目录分组)+ 同目录多文件警告 + 文件数 > 5 严重警告。
// warn-only(不阻塞 commit,避免误伤合法多文件 commit),但警告足够明显让 agent 察觉异常。
// 真正阻止污染的是 safe-commit.mjs(git reset HEAD + 只 add 声明文件 + 校验),见 AGENTS.md §12/§16/§20。
// 跳过方法:HUSKY_SKIP_STAGING_AUDIT=1
auditStagingFiles()

// ─── lint-staged 调用的 EBUSY 稳健性兜底(2026-10-06 立)────────────────────
// 为什么单独包一层而**不改 run()**:run() 被本文件几十处守门调用,给它加"失败自动重试"
// 会把「所有守门」都变成重试语义 —— 那是本票绝不允许的扩散(真实 lint 失败会被重试 3 次
// 再报错,日志噪音 + 耗时,还会掩盖"哪一门真的红")。重试只对下面这一条 EBUSY 兜底有意义。
//
// 病因(已实测,不重复推导):`node_modules/.pnpm/tinyexec@1.3.0/.../main.mjs:201` 的
// `defaultNodeOptions = { windowsHide: true }` **不设 stdio**,而 lint-staged 17.3.0 的
// 每一次 git 调用都走 `execGit.js` → `tinyexec.exec` → 那个 spawn ⇒ git.exe 继承 stdin 管道
// ⇒ 撞 EBUSY(errno -4082)。`--no-stash` 挡不住这条:`--no-stash` 只让 `runAll.js` 的
// `ctx.shouldBackup` 为 false,从而跳过 `gitWorkflow.js:252` 那块 **stash** 逻辑;
// 而 EBUSY 命中的是 `updateIndex()`(:442 `Failed to stage changes from tasks!`)与
// `applyModifications()` 之前的 `git restore`(:308),这两处**都不碰 stash**。
//
// 检测口径(两条都必须认,缺一条就漏):
//   ① 钩子这一层自己 spawn 失败 ⇒ `status === null` / `errno === -4082` / stderr 含 EBUSY。
//   ② lint-staged 内部 git 步骤被 EBUSY 打死 ⇒ 钩子这一层只看到 `status !== 0` 加一句
//      泛泛的 git 错误文案。**这是本机最常见的那一格**:lint-staged 把 EBUSY 吞进了
//      `gitWorkflow.js:443` 的 `debugLog(error)`,而 debug 默认关闭 ⇒ "EBUSY" 三个字
//      永远不会出现在钩子可见的输出里。所以还必须认它自己的指纹文案。
// ⚠️ 认指纹 ≠ 吞错误:重试耗尽后照样 exit 1(见调用点),只是把"这是 EBUSY 形态、已重试几次、
//    怎么绕"写成人能直接照做的诊断,而不是让人对着一句 git error 猜。
//
// ─── lint-staged 的「不碰共享面」双开关(2026-11-03 立)─────────────────────────
// 背景:本仓是多 agent 并行工作区,共享暂存区/工作树里常有别人的在途改动。lint-staged
// 17.3.0 有两处会写**共享真实索引或真实工作树**的分支,都必须关掉:
//
//  ① `--stash`(默认):prepare 阶段 `git stash` 真工作树、结束后 `git stash apply` 还原
//     (gitWorkflow.js:252 起)。本仓 2026-09-29 实测 stash 通道把 gitdir 弄坏过,故用
//     `--no-stash`(同时把 revert 置 false,见 cli.js:170)。
//
//  ② `--hide-partially-staged`(默认):对 MM 文件(暂存+未暂存)执行
//     `git restore --worktree -- <files>`(gitWorkflow.js:299,唯一一处 restore --worktree),
//     把工作树临时回滚到索引、跑完任务再用 $GIT_DIR/lint-staged_unstaged.patch 重放。
//     重放失败/进程被杀 ⇒ 别人的未暂存改动静默留在 patch 里、工作树里消失
//     (2026-09-29 一次丢 7 个文件;2026-11-03 又丢 PROJECT_PLAN.md 3 行)。
//     `--no-hide-partially-staged` 后 lib/state.js:shouldHidePartiallyStagedFiles 恒 false
//     ⇒ runAll.js:311 不进入该分支、:327 也不重放 ⇒ **全程不执行 restore --worktree**。
//     代价(明写):MM 文件若落在本次提交集内,任务按工作树内容跑、回写 `git add` 会连同
//     未暂存部分一起 stage —— 方向是"多暂存"而不是"静默丢弃",且本仓提交面由
//     safe-commit 只 add 声明文件,影响面收敛在本次提交集。两害相权取其轻,取"不丢"。
//
// 与 GIT_INDEX_FILE 保留的配合:`commit --only` 的临时索引只含本次路径、且 index 与
// worktree 逐字相同 ⇒ 既不产生 MM 判定,也不存在"别人的文件";lint-staged 全程只写
// 本次提交的临时索引,共享 index.lock 一次都不碰。
// ─── 启动方式:不依赖继承 PATH(2026-11-05 立)──────────────────────────────
// 旧写法 `npx lint-staged ...` 经 shell 解析 npx;钩子子进程在 GUI git 面板 / IDE 隐藏
// shell / WPS 链等上下文里继承的 PATH 可能既没有 node 目录也没有 npx ⇒ 当场报
// "'npx' is not recognized"(实测,PATH 只剩 System32+Windows+Git\cmd 时复现,exit 1)。
// 现在直接用**运行本钩子的那个 node**(process.execPath)+ 仓内绝对 bin 启动,不经过 shell;
// 同时把 PATH 显式构造成 [node 目录, <repo>/node_modules/.bin, ...原 PATH](见 hook-tool-path.js),
// 让 eslint / prettier 等任务二进制不靠继承值。Windows 与 POSIX 同一条代码路径。
const LINT_STAGED_BIN = path.join(HOOK_ROOT, 'node_modules', 'lint-staged', 'bin', 'lint-staged.js')
const LINT_STAGED_FLAGS = ['--max-arg-length', '4096', '--no-stash', '--no-hide-partially-staged']
// 递增退避 250/750/2000/5000ms:EBUSY 是负载相关的间歇病(本机空载复现率低、并发时升高),
// 给它几拍重试通常第二三次就通了。间隔递增是为了不给本机已经很忙的进程面再加压。
// 2026-10-08 由 [200,600,1500] 加厚到 4 档:当日多 agent 并发提交峰值期实测 5/5 连败 ——
// 拥塞窗口(残留 git.exe 被杀毒/索引扫描钉锁)寿命长于原 2.3s 总退避,探针在窗口消散后
// 12/20/1 全绿,故拉长梯尾扛窗口;仍保持同步 Atomics.wait 退避,不再加压进程面。
const LINT_STAGED_EBUSY_BACKOFF_MS = [250, 750, 2000, 5000]
// index.lock 争用退避(2026-10-12 立):同款指纹的另一种病 —— git 步骤 exit 128
// "Unable to create '.../index.lock': File exists"(另一写者持锁),被下面 isEbusyShaped
// 误归为 EBUSY,而 EBUSY 的 8s 总退避对"单次写索引 30-62 秒"的持锁者(guardian 对齐层 /
// 并行会话 commit 的索引写入,2026-10-12 监视器实测)4 档全灭。判据依赖 execGit 的
// 失败可见性针(scripts/lib/patch-lint-staged-stdio.mjs 第二针)把真实 stderr 带回来。
// 退避拉到 10s/30s/60s:30-60s 的索引重写窗口过去后,重试通常一拍就过。
const LINT_STAGED_INDEX_LOCK_BACKOFF_MS = [10000, 30000, 60000]
// lint-staged 自己的 git 步骤失败指纹(全部出自 node_modules/lint-staged/lib/messages.js
// 与 gitWorkflow.js,按行为规格;含 17.3.0 的原文拼写错误 "hude")。
const LINT_STAGED_GIT_STEP_FINGERPRINTS = [
  'Failed to hude unstaged changes to partially staged files',
  'Failed to stage changes from tasks',
  'lint-staged failed due to a git error',
]

function spawnLintStagedOnce() {
  // 形态说明:`process.execPath` + 仓内绝对 bin ⇒ 不再需要 shell,也不再依赖 PATH 里
  // 有 npx;Windows 与 POSIX 走同一条 spawn 路径。
  // `windowsHide: true` 是 AGENTS §5b 硬要求(shell 已去掉,但保留以覆盖 node 子进程)。
  // stdio[0]='ignore' 是**本票的兜底本体**:不写 stdio / 写 'pipe' 都是三通道全管道
  // ⇒ 这条 spawn 自己也 EBUSY(本机实测 `npx lint-staged --version` 裸调即 EBUSY)。
  // stdout 仍 inherit ⇒ lint-staged 的任务输出照旧原样透传(不改变它的实际行为)。
  // stderr 改 pipe ⇒ 仅为把指纹文案拿回来做判定,用完原样回显,见下。
  // 索引上下文(2026-11-04 立):显式传指针(而不是只靠继承)+ NODE_OPTIONS 预载校验;
  // 子进程拿不到同一份私有索引 ⇒ preload 直接 exit 1(报「索引上下文丢失」)。
  // env.PATH 显式构造(node 目录 + node_modules/.bin + 原 PATH):eslint/prettier 不靠继承值。
  const r = spawnSync(process.execPath, [LINT_STAGED_BIN, ...LINT_STAGED_FLAGS], {
    cwd: process.cwd(),
    windowsHide: true,
    stdio: ['ignore', 'inherit', 'pipe'],
    encoding: 'utf8',
    env: {
      ...indexContext.lintStagedEnv(INDEX_CTX),
      PATH: buildToolPath({
        envPath: process.env.PATH,
        execPath: process.execPath,
        root: HOOK_ROOT,
      }),
    },
  })
  const stderr = String(r.stderr || '')
  if (stderr) process.stderr.write(stderr)
  return { ...r, stderrText: stderr }
}

function isEbusyShaped(res) {
  // ① 钩子这一层 spawn 自己被 EBUSY 打死。注意 errno 挂在 res.error.errno 上,
  //    res.errno 在 spawnSync 上是 undefined(2026-10-06 实测,两处都认)。
  if (res.status === null && res.signal === null) return true
  if (res.error && (res.error.errno === -4082 || res.error.code === 'EBUSY')) return true
  if (res.errno === -4082) return true
  // ⚠️ 形态锁(2026-10-06 反向实测钉住,这不是洁癖):这里的文本判定**必须锚在 Node 自己的
  //    spawn 错误句式上**,不能拿裸 "EBUSY" 子串去捞。
  //    反例是本机首版栽的:一个**真实的 eslint 报错**提交被误判成 EBUSY 形态并重试 3 次,
  //    原因是我这个 worktree 目录名 `IHUI-AI-verify-ebusy` 里的 "ebusy" 被
  //    `/EBUSY/i` 命中了 —— 路径里出现了被检索的词,于是"lint 规则不通过"被讲成了
  //    "git 子进程起不来"。那正是本票最不许发生的一类误导(把真实 lint 失败说成环境抖动,
  //    让人去查并发进程,而真正该改的是那行代码)。
  //    真实句式固定为 `spawnSync <cmd> EBUSY` / `spawn <cmd> EBUSY`(Node 生成,不可拼错),
  //    故锚 "spawn…EBUSY" 即可;`resource busy or locked` 同样是 Windows 系统的固定串。
  if (/\bspawn(?:Sync)?\s+\S*\s*EBUSY\b/i.test(res.stderrText)) return true
  if (/resource busy or locked/i.test(res.stderrText)) return true
  // ② lint-staged 内部 git 步骤的 EBUSY(被它吞进 debugLog,只留指纹文案)
  return LINT_STAGED_GIT_STEP_FINGERPRINTS.some((fp) => res.stderrText.includes(fp))
}

// index.lock 争用形态(2026-10-12 立,与 EBUSY 分诊):git 步骤 exit 128
// "Unable to create '<gitdir>/index.lock': File exists" + "Another git process seems to be
// running"。依赖 execGit 失败可见性针(补丁脚本第二针)把真实 stderr 带回钩子;
// 针没打上时 stderr 只有指纹文案 ⇒ 本判据返回 false,调用方按旧 EBUSY 口径处理(不倒退)。
// 判据必须锚 "index.lock" + 系统固定句,不锚裸 "File exists"(防普通文案误命中)。
function isIndexLockShaped(res) {
  const t = String(res.stderrText || '')
  if (!/index\.lock/.test(t)) return false
  return /File exists/.test(t) || /Another git process seems to be running/.test(t)
}

function runLintStaged() {
  // 用 console.info 而非 console.log:两者都写 stdout(输出逐字不变),但 info 在本仓
  // eslint 的 no-console 白名单内 —— 不给本文件新增一条告警(基线 35 条,改后仍 35 条,
  // 2026-10-12 与 HEAD 版本对照实测;此前日志里写的"34"是误记)。
  console.info('🎨 运行 lint-staged...')
  let last = null
  // 分诊(2026-10-12 立):最近一次失败的真实形态决定退避梯。'index-lock' 走长梯(写索引
  // 30-62s 的持锁窗口等它过去),'ebusy' 维持原 4 档。顺序铁律:index.lock 判据(带真实
  // stderr,来自补丁第二针)必须先于泛 EBUSY 指纹 —— 否则指纹恒先命中,真因继续被讲成
  // EBUSY(2026-10-10 起两天事故的正身)。
  let shape = 'ebusy'
  const maxAttempts = Math.max(
    LINT_STAGED_EBUSY_BACKOFF_MS.length,
    LINT_STAGED_INDEX_LOCK_BACKOFF_MS.length,
  )
  for (let attempt = 0; attempt <= maxAttempts; attempt++) {
    if (attempt > 0) {
      // A failed `git add` can leave `<active>.idx.lock` behind; every later attempt then
      // dies with "File exists" before it even starts. Remove only OUR active index lock,
      // and only after the failed child is gone (>=1s old), so a live writer is never stolen.
      if (INDEX_CTX && INDEX_CTX.active) {
        const staleLock = `${INDEX_CTX.active}.lock`
        try {
          const st = require('node:fs').statSync(staleLock)
          if (Date.now() - st.mtimeMs >= 1000) require('node:fs').unlinkSync(staleLock)
        } catch {
          /* absent or still held: leave it to the retry diagnostics */
        }
      }
      const backoff =
        shape === 'index-lock' ? LINT_STAGED_INDEX_LOCK_BACKOFF_MS : LINT_STAGED_EBUSY_BACKOFF_MS
      const wait = backoff[attempt - 1]
      if (wait === undefined) break
      console.warn(
        shape === 'index-lock'
          ? `   ↻ lint-staged 命中 index.lock 争用(另一 git 写者持锁),${wait}ms 后重试(第 ${attempt} 次重试)`
          : `   ↻ lint-staged 命中 EBUSY 形态,${wait}ms 后重试(第 ${attempt} 次重试)`,
      )
      // 同步退避:本文件是全同步的 execSync 风格,不能改 async(会改掉后面几十处守门的时序)。
      // Atomics.wait 是唯一能在同步上下文里真睡的原生手段(不用第三方依赖、不 spawn 子进程 ——
      // 在一个正为 EBUSY 难受的进程里再 spawn 只会更糟)。
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, wait)
    }
    // 开工前校验:本次那份私有索引仍原样在位(否则不跑,直接 fail-closed)。
    try {
      indexContext.assertIndexContext(INDEX_CTX)
    } catch (e) {
      console.error(`❌ ${e?.message ?? e}`)
      console.error('   lint-staged 未启动,提交已阻止(绝不落回共享索引)。')
      return false
    }
    const res = spawnLintStagedOnce()
    // 收工后两道校验:
    //  ① 指针还在(子进程没把上下文弄丢);
    //  ② 共享索引(index + 若存在的 index.lock)里,本次声明路径的条目一条都不能变 ——
    //     典型违例就是上游 lint-staged 的「Staging changes from tasks」写默认索引。
    try {
      indexContext.assertIndexContext(INDEX_CTX)
    } catch (e) {
      console.error(`❌ ${e?.message ?? e}`)
      return false
    }
    const sharedCheck = indexContext.assertSharedViewUnchanged(
      INDEX_CTX,
      SHARED_VIEW_PATHS,
      SHARED_VIEW_BEFORE,
    )
    if (!sharedCheck.ok) {
      console.error(`❌ ${sharedCheck.detail}`)
      console.error(
        '   lint-staged 前后共享索引里本次声明路径的条目不一致 —— 拒绝提交,先排查是谁写了共享索引。',
      )
      console.error(`   改前:${sharedCheck.before.replace(/\n/g, ' | ')}`)
      console.error(`   改后:${sharedCheck.after.replace(/\n/g, ' | ')}`)
      return false
    }
    // ③ 定版保护:lint-staged 的 `git add` 把**工作树版本**写回 GIT_INDEX_FILE 指向的索引;
    //    对调用方用 `--cacheinfo` 钉过的私有索引,这是通用破坏面(路径未变、blob 被换)。
    //    按开工前的整份索引快照逐条复原(只写索引内容,工作树一个字节不碰),复原后仍不一致
    //    ⇒ fail-closed —— 绝不把"定版被回灌"当作成功。
    if (PIN_SNAPSHOT) {
      const pin = indexPinGuard.restorePinnedIndex({
        gitCwd: INDEX_CTX.cwd,
        env: process.env,
        snapshot: PIN_SNAPSHOT,
      })
      if (pin.undetermined) {
        console.error(`❓ 定版索引保护未判定:${pin.detail}`)
        console.error(
          '   提交已阻止(exit 2):无法确认索引全貌 ⇒ 不折绿(不假装没回灌),' +
            '也不按"内容被改"记红(没有证据)。',
        )
        process.exit(2)
      }
      if (!pin.ok) {
        console.error(`❌ 定版索引保护失败:${pin.detail}`)
        console.error(
          '   提交已阻止:钩子不得用工作树版本覆盖调用方显式定版的私有索引,且这里复原失败。',
        )
        return false
      }
    }
    if (res.status === 0) return true
    last = res
    if (isIndexLockShaped(res)) {
      shape = 'index-lock'
      continue
    }
    if (!isEbusyShaped(res)) {
      // 不是 EBUSY/index.lock 形态 ⇒ 是 lint/eslint 自己的真实判定(如 ESLint 报错)。
      // 这种情况**一个字都不能改**:它必须原样红,且不该被重试拖慢。
      console.error(`❌ lint-staged 失败,提交已阻止(非 EBUSY 形态,如为 eslint/prettier 真实报错)`)
      return false
    }
    if (shape !== 'index-lock') shape = 'ebusy'
  }
  // 重试耗尽:仍然 exit 1(见调用点)。这里只负责把"为什么"讲清楚 —— 讲**真实形态**,
  // 不再把 index.lock 争用讲成 EBUSY(那正是 2026-10-10 起误导排障两天的根)。
  if (shape === 'index-lock') {
    console.error(
      `❌ lint-staged 失败,提交已阻止(index.lock 争用,已重试 ${LINT_STAGED_INDEX_LOCK_BACKOFF_MS.length} 次仍失败)`,
    )
    console.error(
      `   形态:git 步骤 exit 128 "Unable to create '<gitdir>/index.lock': File exists" —— 另一 git 写者持锁。`,
    )
    console.error(
      `   已知写者:guardian 对齐层/heal(单次写索引实测 30-62 秒)、并行会话的 commit;本机 EBUSY/spawn 问题与本形态无关。`,
    )
    console.error(`   怎么绕(按代价从低到高):`)
    console.error(
      `     1) 等 1-2 分钟让在飞的写索引动作跑完再 commit(本形态会自行消散,不需杀任何进程);`,
    )
    console.error(
      `     2) 查写者:node scripts/git-lock.mjs check;git status 若长时间不动,看 .ihui-agent/state/git-guardian.out.log;`,
    )
    console.error(
      `     3) 长期修:让 guardian 对齐层守 git 写锁(scripts/heal-worktree-tracked.mjs,2026-10-12 报告已立项)。`,
    )
  } else {
    console.error(
      `❌ lint-staged 失败,提交已阻止(EBUSY 形态,已重试 ${LINT_STAGED_EBUSY_BACKOFF_MS.length} 次仍失败)`,
    )
    console.error(
      `   形态:lint-staged 的 git 步骤没跑完 —— git.exe 子进程起不来(errno -4082 EBUSY / status=null)。`,
    )
    console.error(
      `   判据:命中 git 步骤失败指纹或 spawn EBUSY 特征,**不是** lint 规则不通过(真 lint 报错不带这些指纹)。`,
    )
    console.error(
      `   根因:本机 lint-staged 17.3.0 的 git 调用走 tinyexec(不设 stdio,git 继承 stdin 管道)。`,
    )
    console.error(
      `   已做:已给钩子这条 spawn 补 stdio 兜底 + ${LINT_STAGED_EBUSY_BACKOFF_MS.length} 次递增退避重试;仍未通过说明当前是持续句柄争用。`,
    )
    console.error(`   怎么绕(按代价从低到高):`)
    console.error(
      `     1) 查并发面:tasklist | findstr /i "git node" —— 杀掉残留的 git/node 进程再 commit;`,
    )
    // ⚠️ 手工复跑必须与 LINT_STAGED_FLAGS **同旗**:少给 --no-hide-partially-staged 会走
    //    `git restore --worktree` 那条路,当场把并发会话未暂存的改动卷进 patch(见上方双开关注释)。
    console.error(
      `     2) 原样手工复跑一次(EBUSY 是间歇病,单独跑通常就通):node node_modules/lint-staged/bin/lint-staged.js ${LINT_STAGED_FLAGS.join(' ')}`,
    )
    console.error(
      `     3) 仍红则先看 lint-staged 自己的 git 步骤是否真有问题(别把这句 git error 当 lint 报错):`,
    )
    console.error(
      `        node node_modules/lint-staged/bin/lint-staged.js ${LINT_STAGED_FLAGS.join(' ')} --debug`,
    )
  }
  // ⚠️ 同款指纹的第二种病(2026-10-08 探针实证,2026-11-03 **已根治**):「Failed to stage changes from tasks」
  //    原形态是 pathspec/--only 提交 —— `git commit -- <路径>` 期间父 git 持有 .git/index.lock
  //    (GIT_INDEX_FILE=next-index-*.lock),而旧薄壳把这个指针无条件 unset ⇒ lint-staged 的
  //    git add 落在真实索引上必然失败:任务全绿仍死在 staging 步,重试无效(与负载无关)。
  //    现在 shell 与 sanitizeGitEnv 都会保留**存在**的 GIT_INDEX_FILE 指针 ⇒ 本形态理论上不再出现。
  //    若仍见到这句指纹,先按下一行核对"指针是不是被谁在中途清掉了",别再照旧建议改普通提交:
  //    那会绕过本次修复,把 lint-staged 重新推回共享索引。
  if (last && last.stderrText && last.stderrText.includes('Failed to stage changes from tasks')) {
    console.error(
      `   ⚠ 见到本指纹:旧形态(2026-11-03 前)是 --only 持锁病;本次修复后若仍出现,先核对钩子内`,
    )
    console.error(
      `     GIT_INDEX_FILE 是否仍是父 git 给的 next-index-*.lock(存在且非空)——被清掉才是病根。`,
    )
  }
  if (last && last.stderrText) {
    console.error(`   ---- lint-staged stderr 原文 ----`)
    console.error(last.stderrText.trimEnd())
  }
  return false
}

// 5. lint-staged：对暂存文件运行 eslint --fix 和 prettier --write
// ⚠️ 必须带 --no-stash(2026-09-12 立,事故根治):
//   lint-staged 默认在跑任务前用 `git stash` 备份现场。本机存在「宿主清理 gitdir 嵌套目录」
//   的病理,而 **git stash 路径会连带删掉工作区之外的整个 gitdir** —— 2026-09-12 当天两次
//   实证:① `git pull --rebase` 的 autostash;② 本文件 lint-staged 的备份 stash(16:10,
//   gitdir 整目录消失、deploy 失效、需守护从备份重建)。两次事故 100% 落在 stash 路径上。
//   staging area 的安全性已由本文件顶部的 staging-snapshot 机制兜住(hook 退出前自动
//   unstage 非预期新增文件),故不需要 lint-staged 自带备份。
//   回退方式:删掉 --no-stash 即可(但请先确认宿主清理病理已消失)。
// ⚠️ 2026-10-06:这一条改走 runLintStaged()(EBUSY 兜底 + 重试),命令串与 --no-stash 原样保留,
//   lint-staged 的配置/版本/检查规则一律没动。真实 lint 失败仍然原样阻断,见 runLintStaged 内注释。
if (!runLintStaged()) {
  process.exit(1)
}

// 🎨 design-tokens → 各端 CSS 副本 自动同步(2026-07-28 立 miniapp / 2026-09-25 收口成多目标)
// 背景:改 packages/design-tokens/src/styles/tokens.css 后,端内那份 CSS 字面量副本会漂移,
//       而 NativeWind(v3)/Taro 吃的正是副本 —— 源头改了端内没跟上 = "手机上改了 web 没改"。
// 策略:在 guardian-runner 之前检测 staged 是否含 tokens.css,若有则**逐目标**跑生成器 + git add。
// 2026-09-25 为什么改结构:这段原本只服务 miniapp 一个目标,而 mobile-rn 的 `global.css` 在同文件
//       下方只做"检出漂移即拦红"、不回写 —— 同一个需求一端自动一端人工。现在抽成
//       TOKEN_SYNC_TARGETS 表 + 单一实现:加一端只加一行,**不得复制第二份** git add / 快照 /
//       失败处理(复制出去的那份正是最先腐烂的那份)。
// 前置(为什么 RN 这一行今天才敢加):生成器旧写法是整块替换,会抹掉 `.dark` 里 13 个在用的
//       `--rn-*` 端内档;已改为原位写回 + 与守门共用取值实现,详见 `scripts/sync-rn-global-css.mjs` 头注。
// 跳过方法(紧急):HUSKY_SKIP_TOKENS_SYNC=1 git commit ...
// 错误处理:生成器失败时 exit 1,不静默忽略(避免副本漂移悄悄通过)
// 无变化处理:同步后与 index 一致时跳过 git add,不报错
// staging-snapshot 协同:git add 后同步更新 INITIAL_STAGED_SNAPSHOT,避免 setupRestoreOnExit
//       把新加的文件当作"非预期 staged 文件"unstage(见 staging-snapshot.js)
// ⚠️ 2026-10-10(G-816040 四端 ui-routes 上表时实测的两条形状结论,新加行必须照做):
//   ① **一行只登记一个 file 路径**。`INITIAL_STAGED_SNAPSHOT.add(t.file)` 走的是 Set.add,
//      空格分隔的多路径串会被当成**一个不存在的键**登记 ⇒ restoreStaging 照样把那几个文件全摘掉。
//      实测(临时仓 + 本目录 staging-snapshot.js):snapshot={a.txt},门内 `git add b.txt c.txt`
//      后 `snapshot.add('b.txt c.txt')` ⇒ restore 摘掉 b.txt 与 c.txt ⇒ 提交只带走 a.txt。
//      第 2 行(miniapp chrome 的两份副本)正是这个形态,其写回在 hook 退出前会被摘掉 —— 那是别人的行,
//      本票不动它,只把这一型登记出来(修它要改 add 的实现或拆成两行,归该行的票)。
//   ② 写回出口**不能放在守门脚本的判定路径里**。门自己 `git add` 的东西同样不在入口快照里,
//      一样会被摘掉 ⇒ 于是"门报了绿而提交仍是陈旧的"= 把恒红洗成静默恒红。实测见 ①。
//      所以:写回出口挂在本表(表持有快照,add 得动),判定门只判不写。
const TOKENS_CSS_REL = 'packages/design-tokens/src/styles/tokens.css'
// 粗触发 'v3-src' 的取值面(2026-10-10 起)。V3_USAGE_DIRS 是它的历史名字:v3 用量三端源码,
// 同时**就是**「ALPHA_USAGE 用量表」那一行的真实触发面 —— 一份清单两处用,不复制第二份。
// END_SRC_DIRS 在它之外补上 apps/web/ 与 apps/extension/:四端 ui-routes 的输入面有两端落在
// v3 三端之外,粗触发盖不住它们,那两行就过不了第一道筛(行在而永不触发 = 登记表最烂的一型)。
const V3_USAGE_DIRS = ['apps/miniapp-taro/src/', 'apps/mobile-rn/src/', 'packages/app/src/']
// 2026-11-06:粗触发面补 `apps/miniapp-taro/types/`(小程序端编译期契约派生件住在这里)。
// 只扩粗触发;各行的有效面仍由自己的 pathTrigger 收窄,原有行一字未动
// (ALPHA_USAGE 仍按引用钉回 V3_USAGE_DIRS,粗触发扩容的代价不由它付)。
const END_SRC_DIRS = [...V3_USAGE_DIRS, 'apps/web/', 'apps/extension/', 'apps/miniapp-taro/types/']
// 行的**精确**触发面:`pathTrigger`(空格分隔前缀,与 file 同形)在场就按它筛,不在场沿用粗触发。
// 为什么要这一维:守门 125(check-token-sync-registry)对 trigger 字段是**闭合枚举** {tokens, v3-src},
// 实测给它加第四个值 ⇒ 它当场 R1 判红(`trigger='ui-routes-src' 不在 {tokens, v3-src}`),而它自己的
// 修复口径写着"不得为消红放宽本门判据" ⇒ 新枚举值归那道门自己的词汇表(另票),本票把精确面挂进行内。
// 代价如实登记:pathTrigger 不在 125 的审计词表里,"前缀改名 ⇒ 该行永不触发"这一型 125 看不见,
// 由守门 105 的镜像测试 T21 拿**判定面真输入清单**逐行对账兜住(含"pathTrigger ⊆ 粗触发"的死行锁)。
const rowFaceOn = (t, stagedList) => {
  const face = typeof t.pathTrigger === 'string' ? t.pathTrigger.split(/\s+/).filter(Boolean) : []
  if (face.length === 0) return true
  return stagedList.some((f) => face.some((p) => f.startsWith(p)))
}

const TOKEN_SYNC_TARGETS = [
  {
    label: 'miniapp-taro app.css',
    file: 'apps/miniapp-taro/src/app.css',
    cmd: 'pnpm --filter @ihui/miniapp-taro sync-tokens',
    trigger: 'tokens',
    failMode: 'block',
    check: 'check-miniapp-tokens-sync.mjs',
  },
  {
    // 小程序原生 chrome 两份副本(2026-09-25 立项,AGENTS §4「副本一律是派生态」):
    // theme.json 是微信 darkmode 配置(app.config.ts 以 @变量 引用它,是编译期唯一源),
    // lib/theme.ts 的 THEME_CHROME 是运行期 setNavigationBarColor/setTabBarStyle 的取色。
    // 微信只认字面 hex,所以它们是"派生出的副本"而不是"该删的硬编码" —— 与 extension 那条同理。
    // file 为两个空格分隔路径:下游是 `git diff --quiet -- <file>` / `git add <file>` 的 shell 拼接,
    // 两个 pathspec 都合法;登记一个漏另一个会让第二份副本永不自动入库(两份必须同进同退)。
    // failMode=block 的依据:立项当日对真仓 --check exit 0,连跑两次写回 0 字节(幂等)。
    label: 'miniapp 原生 chrome 副本(theme.json + THEME_CHROME)',
    file: 'apps/miniapp-taro/src/theme.json apps/miniapp-taro/src/lib/theme.ts',
    cmd: 'node scripts/sync-miniapp-chrome.mjs --quiet',
    trigger: 'tokens',
    failMode: 'block',
    check: 'check-miniapp-chrome.mjs',
  },
  {
    label: 'mobile-rn global.css',
    file: 'apps/mobile-rn/global.css',
    cmd: 'node scripts/sync-rn-global-css.mjs --quiet',
    trigger: 'tokens',
    failMode: 'block',
    check: 'check-rn-global-css-sync.mjs',
  },
  {
    // rn-tokens.ts 的色值派生面(2026-09-25):改 tokens.css 一处,RN 侧手抄 HEX 表自动跟上。
    label: 'rn-tokens.ts 派生面',
    file: 'packages/design-tokens/src/rn-tokens.ts',
    cmd: 'node scripts/sync-rn-tokens.mjs --quiet',
    trigger: 'tokens',
    failMode: 'block',
    check: 'check-cross-end-tokens.mjs',
  },
  {
    // extension 注入第三方页面的内联色(2026-09-25):它不能依赖宿主 CSS 变量,必须自带字面量,
    // 所以是"派生出的副本"而不是"该删的硬编码"。profile 走 .dark(注入层永不反转)。
    label: 'extension 注入样式色值',
    file: 'apps/extension/entrypoints/content/content-toolbar.tsx',
    cmd: 'node scripts/sync-extension-tokens.mjs --quiet',
    trigger: 'tokens',
    failMode: 'block',
    check: 'sync-extension-tokens.mjs',
  },
  {
    // ALPHA_USAGE 由三端真实用量导出(2026-09-25):登记 surface 不再靠人记。
    // 触发面是**端源码**而不是 tokens.css,所以 trigger 用 v3-src;按索引面扫,才与本次提交带走的内容同形。
    // failMode=warn:生成器在"表体之外另有未提交差异"时按设计拒绝写回(那是 §12 防吞他人行的闸门,
    // 不是故障)。此时不得把别人的现场变成阻塞;正确性由守门 93 的 R6 继续兜。
    // 2026-10-10:粗触发 'v3-src' 扩容到四端源码后,本行用 pathTrigger 把面**钉回原来那三端** ——
    // 别人的行的有效触发面一字不改(扩容粗触动的代价不能由这一行来付)。
    label: 'ALPHA_USAGE 用量表',
    file: 'packages/design-tokens/src/tailwind-alpha-plugin.ts',
    cmd: 'node scripts/sync-alpha-usage.mjs --quiet --face staged',
    trigger: 'v3-src',
    pathTrigger: V3_USAGE_DIRS.join(' '),
    failMode: 'warn',
    check: 'check-cross-end-tokens.mjs',
  },
  {
    // 2026-10-26 小程序 RN 兼容层的生成面。共享层/RN 壳每新增一枚 lucide 图标名或一条 RN 路由名,
    // icons-generated.tsx / route-map.generated.ts 必须跟着长(名字全集按 **HEAD 面**现算,不靠人工登记)。
    // 不接这一格的现场:守门 251 的 C2/C3 判"消费面取用全集 ⊆ 生成物/在册页",缺一名就让**下一枚不相干的提交**
    // 整轮红(§12e 恒红门),而补名只需要跑一次生成器 ⇒ 正确性归生成腿自己,不归"记得跑它的人"。
    // failMode=warn:生成器在盘上内容与他席在飞改动冲突时按设计拒绝写回(§12 防吞他人现场),
    // 那不是故障;真值由守门 251 在提交链那一轮继续兜(§0.3 取不到不冒绿)。
    label: 'rn-compat 生成面(lucide 图标 + RN 路由名映射)',
    file: 'apps/miniapp-taro/src/rn-compat/icons-generated.tsx apps/miniapp-taro/src/rn-compat/route-map.generated.ts',
    cmd: 'node scripts/gen-rn-compat.mjs --write',
    trigger: 'v3-src',
    // 精确面 ⊆ 粗触发(守门 105 镜像 T21 的死行锁按这条判):本行只看两个消费面
    pathTrigger: 'packages/app/src/ apps/mobile-rn/src/',
    failMode: 'warn',
    check: 'check-rn-compat-coverage.mjs',
  },
  {
    // 2026-11-06 立:壳承载页的**编译期契约**派生件(rn-shells.generated.d.ts)。
    // 病灶(实测):52505f20c3 把 49 行手写 declare 塞进受管块内部,而提交链上没有任何环节
    // 重判这份派生件 —— 守门 251 C9 会判(判据在 check-rn-compat-coverage.mjs),但它的
    // stagedTriggers 不含 apps/miniapp-taro/types/ ⇒ 该提交在门 251 的触发面上是"没跑"。
    // 本行把同一把判据(生成器自己的 --check)挂进提交链,不在这里写第二份尺子。
    // 面必须取**索引面**:HEAD 面看不见"只改索引、未进 HEAD"的手改(本仓实测那一型),
    // 与 251 --staged 同面同轮;判据仍然只是"派生件是否落后",一个字节都不放宽。
    label: 'rn-shell-types 编译期契约派生件',
    file: 'apps/miniapp-taro/types/rn-shells.generated.d.ts',
    cmd: 'node scripts/gen-rn-shell-types.mjs --check --staged',
    trigger: 'v3-src',
    // 精确面 ⊆ 粗触发(守门 105 镜像 T21 的死行锁):派生件自身 + 它的输入面(小程序页)。
    pathTrigger: 'apps/miniapp-taro/types/ apps/miniapp-taro/src/',
    failMode: 'block',
    check: 'check-rn-compat-coverage.mjs',
  },
  // ── 四端「AI 可导航路由」派生产物(2026-10-10 立,G-816040)────────────────────
  // 病因(本仓人肉修过多次、每次都写"消守门 105 恒红"的那一型):`apps/web/app/**/page.tsx`
  // 之类的输入被别人改了并入库,而链条上没有任何环节重跑各端的 generate-ui-routes ⇒ 产物里的自述钉
  // (sourceCommit / inputsSha256 / 逐输入行)落后 ⇒ 守门 105 的 G5 在**干净 HEAD** 上判红 ⇒ blocking
  // 门红 = 本机每次提交都被迫 --no-verify(一次绕过约等于链上全部守门对该提交作废,§12e/§12f)。
  // 立点:按 §4「端内派生副本一律挂这张表」把四端生成器接进提交链,写完自动 git add + 登记快照。
  // 一行一端(见上面形状结论①:file 多路径会让 snapshot.add 失效)。
  // 写回出口 = 守门 105 自己的 --heal-ui-routes 档(同型先例:表第 5 行 cmd 与 check 同为
  // sync-extension-tokens.mjs,一个模式写、一个模式判)。它**只写不判**:面上取不到/生成器坏了/
  // 工作树副本与面副本不同(别人的在飞改动)/写回量级异常 ⇒ 一律拒绝并点名,绝不产出"绿"这个结论。
  // failMode=block 的依据(实测,2026-10-10):真仓 --staged 面跑一次 4 份产物全判"无需写回"、
  // 写回 0 字节、exit 0(幂等),即健康仓库上本行不会阻塞任何提交;生成器真失败才阻塞。
  // 复核门 = check-miniapp-generated.mjs(守门 105,blocking):同一轮里 --staged 判索引 blob,
  // 即"刚登记进去的产物"必须与"本次提交带走的那一份输入"同面算得平 —— 判定权在那一轮,不在这里。
  {
    label: 'web ui-routes 派生产物(AI 可导航路由)',
    file: 'apps/web/src/lib/ui-routes.generated.ts',
    cmd: 'node scripts/check-miniapp-generated.mjs --heal-ui-routes --staged',
    trigger: 'v3-src',
    pathTrigger: 'apps/web/app/',
    failMode: 'block',
    check: 'check-miniapp-generated.mjs',
  },
  {
    label: 'mobile-rn ui-routes 派生产物(AI 可导航路由)',
    file: 'apps/mobile-rn/src/constants/ui-routes.generated.ts',
    cmd: 'node scripts/check-miniapp-generated.mjs --heal-ui-routes --staged',
    trigger: 'v3-src',
    pathTrigger: 'apps/mobile-rn/src/navigation/',
    failMode: 'block',
    check: 'check-miniapp-generated.mjs',
  },
  {
    label: 'miniapp-taro ui-routes 派生产物(AI 可导航路由)',
    file: 'apps/miniapp-taro/src/constants/ui-routes.generated.ts',
    cmd: 'node scripts/check-miniapp-generated.mjs --heal-ui-routes --staged',
    trigger: 'v3-src',
    pathTrigger: 'apps/miniapp-taro/src/',
    failMode: 'block',
    check: 'check-miniapp-generated.mjs',
  },
  {
    label: 'extension ui-routes 派生产物(AI 可导航路由)',
    file: 'apps/extension/lib/ext-ui-routes.generated.ts',
    cmd: 'node scripts/check-miniapp-generated.mjs --heal-ui-routes --staged',
    trigger: 'v3-src',
    pathTrigger: 'apps/extension/entrypoints/sidepanel/',
    failMode: 'block',
    check: 'check-miniapp-generated.mjs',
  },
]

if (!TOOL_ONLY && process.env.HUSKY_SKIP_TOKENS_SYNC !== '1') {
  try {
    const stagedForTokens = gitRaw(
      ['diff', '--cached', '--name-only', '--diff-filter=ACMR'],
      process.cwd(),
    )
    const stagedList = stagedForTokens
      .split('\n')
      .filter(Boolean)
      .map((f) => f.replace(/\\/g, '/'))
    // 每个目标自带触发面:token 派生看 tokens.css,端源码派生看 v3-src(2026-10-10 起含 web/extension)。
    // git 在 Windows 下可能给反斜杠路径,统一成正斜杠再比(旧实现手写两条字面量比较,加一端就漏一端)
    const triggersOn = {
      tokens: stagedList.includes(TOKENS_CSS_REL),
      'v3-src': stagedList.some((f) => END_SRC_DIRS.some((d) => f.startsWith(d))),
    }
    // 第一道筛(粗触发)写法原样保留 —— sync-rn-global-css.test.mjs 的 T8 装车锁按字面读它;
    // 第二道筛是行自己的精确面 pathTrigger(没有就沿用粗触发,原有 6 行的有效面一字不改)。
    const matched = TOKEN_SYNC_TARGETS.filter((t) => triggersOn[t.trigger]).filter((t) =>
      rowFaceOn(t, stagedList),
    )
    if (matched.length === 0) {
      console.log(
        `⏭  派生自动同步(本次 staged 不含任何登记行的触发面:无 ${TOKENS_CSS_REL},也不在端源码面内, 跳过)`,
      )
    } else {
      for (const t of matched) {
        console.log(
          `🎨 派生自动同步:${t.label}(粗触发 ${t.trigger}${t.pathTrigger ? ` / 精确面 ${t.pathTrigger}` : ''})`,
        )
        try {
          execSync(t.cmd, { stdio: 'inherit', cwd: process.cwd(), windowsHide: true })
        } catch {
          if (t.failMode === 'warn') {
            // 生成器在"产物文件表体之外另有未提交差异"时按设计拒绝写回(那是 §12 防吞他人行的闸门,
            // 不是故障)。这种拒绝不得变成阻塞,否则别人的现场会钉红每一次提交;正确性由守门 93 R6 兜。
            console.warn(
              `⚠️  ${t.label} 本次未自动写回(${t.cmd} 拒绝或失败)。正确性仍由守门 93 的 R6 兜底;` +
                `需要自动登记时,先收敛该文件的未提交差异,再手动跑一次该命令。`,
            )
            continue
          }
          console.error(`❌ ${t.cmd} 失败,提交已阻止`)
          console.error(
            `   请手动排查 ${t.label} 的生成器错误,或紧急跳过:HUSKY_SKIP_TOKENS_SYNC=1 git commit ...`,
          )
          process.exit(1)
        }
        // git diff --quiet -- <file>: exit 0=工作区与 index 一致(无变化); exit 1=有差异或 index 无此文件
        let hasDiff = true
        try {
          execSync(`git diff --quiet -- ${t.file}`, {
            stdio: 'ignore',
            cwd: process.cwd(),
            windowsHide: true,
          })
          hasDiff = false
        } catch {
          hasDiff = true
        }
        if (!hasDiff) {
          console.log(`  ✅ ${t.label} 同步后无变化,跳过 git add`)
          continue
        }
        // ─── 派生申报(2026-11-04 立)──────────────────────────────────────────
        // 病灶:这条腿的产物天然在作者声明集之外,旧护栏只看"声明集外有没有条目",于是
        // 每次业务提交都被私有索保护栏判红,提交者只能拿 HUSKY_SKIP_TOKENS_SYNC=1 换绿。
        // 通道:**先申报(路径 + 工作树 blob),再 git add**,护栏把申报路径并入允许集并
        // 逐条核验索引 blob == 申报 blob;申报之外的条目仍按原样拒绝。
        // 只对"本次确实有变化"的产物申报 —— 生成器 warn 拒写时 continue 在上面,不会悬空申报。
        const productPaths = t.file.split(/\s+/).filter(Boolean)
        // 2026-11-08:逐路径留住"要拿来核验的申报 blob"。申报成功的用申报值(它对应
        // 生成器刚写完、即将 add 的字节);author-declared / 无 manifest 这两条 skipped 腿
        // 不带 blob,必须在这里按工作树现算 —— 旧调用方一律没传,verify 里 `cur.blob !== undefined`
        // 恒真,凡真产出差异就必红。
        const productBlobs = new Map()
        const manifestFile = process.env.IHUI_ISOLATED_INDEX_DERIVED_MANIFEST
        for (const p of productPaths) {
          try {
            const decl = derivedArtifacts.declareDerivedArtifact({
              manifestFile,
              path: p,
              generator: t.cmd,
              declaredPaths: SHARED_VIEW_PATHS,
              gitCwd: process.cwd(),
            })
            const declaredBlob = decl.declared
              ? decl.blob
              : derivedArtifacts.hashWorktreeBlob({ gitCwd: process.cwd(), relPath: p })
            if (!declaredBlob) throw new Error(`取不到 ${p} 的申报 blob(hash-object 返回空)`)
            productBlobs.set(p, declaredBlob)
            if (decl.declared)
              console.log(`  🧾 已申报派生产物:${p}(blob ${decl.blob.slice(0, 12)})`)
            else if (decl.skipped === 'author-declared')
              console.log(`  ℹ️  ${p} 已在本单声明集内,按声明内容护栏复原,不再重复申报`)
          } catch (e) {
            console.error(`❌ ${derivedArtifacts.LOST_PREFIX}:${e?.message ?? e}`)
            console.error('   提交已阻止:派生产物没有完成显式申报。')
            process.exit(1)
          }
        }
        try {
          for (const p of productPaths) {
            execSync(`git add -- ${p}`, { stdio: 'inherit', cwd: process.cwd(), windowsHide: true })
            // 同步更新 staging 快照(逐条 add,修掉旧实现把 "a b" 整体塞进集合、b 仍被 unstage 的漏洞)
            if (INITIAL_STAGED_SNAPSHOT && typeof INITIAL_STAGED_SNAPSHOT.add === 'function') {
              INITIAL_STAGED_SNAPSHOT.add(p)
            }
            const check = derivedArtifacts.verifyDeclaredEntryInIndex({
              gitCwd: process.cwd(),
              relPath: p,
              blob: productBlobs.get(p),
            })
            if (!check.ok)
              throw new Error(`索引内容与刚写入的工作树不一致:${check.reason}(须先排查并发写者)`)
          }
          console.log(`  ✅ 已将同步后的 ${t.file} 加入 staged`)
        } catch (e) {
          console.error(`❌ git add ${t.file} 失败,提交已阻止:${e?.message ?? e}`)
          process.exit(1)
        }
      }
    }
  } catch {
    console.log('⏭  design-tokens → 各端 CSS 副本自动同步(非 git 环境, 跳过)')
  }
} else {
  console.log(
    `⏭  design-tokens → 各端 CSS 副本自动同步(${skipCause('HUSKY_SKIP_TOKENS_SYNC')}, 跳过)`,
  )
}

// ── i18n 离线包 → 提交时强制重生成(2026-11-04 立)────────────────────────────────────
// 病灶(实测,2026-11-03 夜间):`4dc42b03` 删了 `miniapp-taro/ko.json` 两枚野键、另一席改了
//   `shared/zh-TW.json`,两处输入都进了提交,而 7 份离线包产物没有任何环节跟着重生成 ⇒
//   守门 105 G5 在 HEAD 上挂 blocking 红门(`94fd2f6a ≠ 455aaebe`),直到 21:2x 被另一单偶然
//   撞见才清偿。自愈腿在这期间明明返回 `state=written` —— 检测能力一直有,缺的是**提交时强制调用**。
// 判据与重生成全部复用 `healI18nFamily({ face:'staged' })`(单一实现,不在这里写第二把尺):
//   clean  ⇒ 零写盘。判的是 `inputsSha256`,不是产物字节差 ⇒ 只改 generatedAt/sourceCommit 类
//            元数据不会触发重写(否则每笔提交都会重写 4 份,制造无限脏面)。
//   healed ⇒ 已走派生申报通道 + `git add` + **复判 clean**;产物路径登记进入口快照,
//            防止 setupRestoreOnExit 把钩子窗口内新增的产物当"非预期 staged"unstage。
//   refused / undetermined / blocked ⇒ 一律阻断,绝不冒绿(§0.3 未判定就报未判定)。
// 无 skip 变量:这不是"可绕过的同步",是"输入变了产物必须跟上"的硬约束。
const I18N_INPUT_PREFIX = 'packages/i18n/messages/'
const I18N_GENERATOR_REL = 'scripts/gen-i18n-compressed.mjs'
try {
  const stagedForI18n = gitRaw(['diff', '--cached', '--name-only'], process.cwd())
  const i18nStaged = stagedForI18n
    .split('\n')
    .map((f) => f.trim().replace(/\\/g, '/'))
    .filter(Boolean)
  const i18nTouched = i18nStaged.some(
    (p) => p.startsWith(I18N_INPUT_PREFIX) || p === I18N_GENERATOR_REL,
  )
  if (!i18nTouched) {
    console.log('⏭  i18n 离线包派生同步(本次 staged 不含 i18n 输入/生成器, 跳过)')
  } else {
    console.log('🌐 i18n 离线包 → 提交时强制重生成判定')
    const r = spawnSync(
      process.execPath,
      ['scripts/hook-i18n-bundle-sync.mjs', '--staged', '--json'],
      {
        cwd: process.cwd(),
        encoding: 'utf8',
        windowsHide: true,
        timeout: 30 * 60 * 1000,
        maxBuffer: 1 << 26,
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    )
    const raw = String(r.stdout || '').trim()
    let res = null
    try {
      const lastLine = raw.split(/\r?\n/).filter(Boolean).pop()
      res = lastLine ? JSON.parse(lastLine) : null
    } catch {
      res = null
    }
    if (r.status !== 0 || !res) {
      const detail = [r.stderr, raw, r.error ? String(r.error.message || r.error) : '']
        .map((s) => String(s || '').trim())
        .filter(Boolean)
        .join('\n')
      console.error(
        `❌ i18n 离线包派生同步失败(exit=${r.status}):${res?.why || detail || '无输出'}`,
      )
      process.exit(1)
    }
    if (res.state === 'clean') {
      console.log(`  ✅ 钉与本次输入一致(inputsSha256 ${String(res.digest).slice(0, 12)}…),零写盘`)
    } else if (res.state === 'healed') {
      for (const f of res.files || []) {
        if (INITIAL_STAGED_SNAPSHOT && typeof INITIAL_STAGED_SNAPSHOT.add === 'function') {
          INITIAL_STAGED_SNAPSHOT.add(f.path)
        }
      }
      console.log(
        `  ✅ 已按本次输入重生成 ${(res.files || []).length} 份离线包产物并入索引(复判 clean)`,
      )
      for (const f of res.files || []) console.log(`   + ${f.path}`)
    } else {
      console.error(`❌ i18n 离线包派生同步未通过:${res.state}${res.why ? ` —— ${res.why}` : ''}`)
      process.exit(1)
    }
  }
} catch (e) {
  console.error(`❌ i18n 离线包派生同步无法判定,提交已阻止:${e?.message ?? e}`)
  process.exit(1)
}

// ── README 数字生成块自动同步(2026-10-19 立 · 李总诉求:项目改动自动更新文档)────
// 任何提交都先把 README 内嵌的"生成数字块"对齐 gen-doc-numbers 现算真值,再交给守门 173 判。
// 这样"数字随代码漂移"(596↔598、4393↔4443、48↔49、trackedFiles 15145↔15146 等)在提交瞬间被掐死,
// 不再靠人肉开会话催更。脚本自带"块外 prose 安全闸"(他人在飞 prose 改动时只写盘不 git add),
// 故 git add 仍由脚本内部完成;这里只把脚本 git add 过的文件登记进 staged 快照,
// 防止 setupRestoreOnExit 在退出时把它当成"非预期新增"unstage。
// ⚠️ 2026-10-22:本段**默认关闭**,移到 post-commit(见 post-commit-hook.js 第 9 段)。
// 理由不是"慢"(3.2s),而是它会 `git add` README —— 而 pre-commit 之后还有一道 O43②
// 「钩子运行期外来件」护栏:凡在钩子窗口期新进索引、又不在本票声明集里的文件,一律拒发。
// 两者结构冲突:本段每轮都 add README,护栏每轮都判红,提交永远过不去(实测连续 4 次)。
// 要在此刻跑(排障):HUSKY_SKIP_README_NUMBERS=0。
if ((process.env.HUSKY_SKIP_README_NUMBERS ?? '1') !== '1') {
  try {
    console.log('📊 README 数字生成块自动同步(现算对齐)')
    const out = execSync('node scripts/sync-readme-numbers.mjs', {
      encoding: 'utf8',
      cwd: process.cwd(),
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 64 * 1024 * 1024,
    })
    process.stdout.write(out)
    // 把脚本 git add 过的文件登记进 staged 快照(脚本会打印 STAGED:<rel>)
    for (const line of out.split('\n')) {
      const m = /^STAGED:(.+)$/.exec(line.trim())
      if (m && INITIAL_STAGED_SNAPSHOT && typeof INITIAL_STAGED_SNAPSHOT.add === 'function') {
        INITIAL_STAGED_SNAPSHOT.add(m[1].trim())
      }
    }
  } catch (e) {
    // 生成器运行失败 ≠ 必须阻断提交:守门 173 会在本轮(若触及 README)判红兜底;
    // 未触及 README 的轮次则只是数字暂时没刷,下次触及再纠正。绝不因一次性生成器故障卡住所有人的提交。
    console.warn(
      `⚠️  sync-readme-numbers.mjs 运行失败,README 数字本次未自动刷新:${(e && e.message) || e}。` +
        `正确性仍由守门 173 兜底;紧急跳过:HUSKY_SKIP_README_NUMBERS=1 git commit ...`,
    )
  }
} else {
  console.log(
    `⏭  README 数字生成块自动同步(${skipCause('HUSKY_SKIP_README_NUMBERS', { optIn: true })}, 跳过)`,
  )
}

// ── README 最近更新小节自动同步(2026-10-19 立 · 李总诉求:开发时即自动更新文档)────
// 提交时依据 git log 把四语言 README 的 RECENT UPDATES 标记区间刷新为最近提交摘要;
// 确定性、零网络、毫秒级,与"数字块同步"同族,都是派生副本随提交重算。正确性由守门 173 兜底(若触及 README)。
// 脚本自带"块外 prose 安全闸",git add 仍由脚本内部完成;这里只把脚本 git add 过的文件登记进 staged 快照。
// ⚠️ 2026-10-22:同上一段,默认关闭并移到 post-commit 第 9 段 —— 它同样 `git add` README,
// 会与 O43② 钩子窗口护栏结构性冲突。要在此刻跑:HUSKY_SKIP_README_RECENT=0。
if ((process.env.HUSKY_SKIP_README_RECENT ?? '1') !== '1') {
  try {
    console.log('📝 README 最近更新小节自动同步(git log 派生)')
    const out = execSync('node scripts/auto-update-readme-recent.mjs', {
      encoding: 'utf8',
      cwd: process.cwd(),
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 64 * 1024 * 1024,
    })
    process.stdout.write(out)
    for (const line of out.split('\n')) {
      const m = /^STAGED:(.+)$/.exec(line.trim())
      if (m && INITIAL_STAGED_SNAPSHOT && typeof INITIAL_STAGED_SNAPSHOT.add === 'function') {
        INITIAL_STAGED_SNAPSHOT.add(m[1].trim())
      }
    }
  } catch (e) {
    console.warn(
      `⚠️  auto-update-readme-recent.mjs 运行失败,最近更新本次未刷新:${(e && e.message) || e}。` +
        `正确性仍由守门 173 兜底;紧急跳过:HUSKY_SKIP_README_RECENT=1 git commit ...`,
    )
  }
} else {
  console.log(
    `⏭  README 最近更新小节自动同步(${skipCause('HUSKY_SKIP_README_RECENT', { optIn: true })}, 跳过)`,
  )
}

// 1-4c, 6-29: 批量执行所有守门脚本(guardian-runner 单进程顺序执行)
// 守门项数与分级见 `node scripts/guardian-runner.mjs --help` 输出
// (项数随 guardian-runner.mjs 注册表自动变化,勿在此写死数字——写死必然过期)
// 各项 id 清单见 `node scripts/guardian-runner.mjs --help` 输出
// 正证要在**批门实际看到的那一份索引**上取值,所以这一刻才测:lint-staged 刚刚跑过,
// 索引可能已被它改写过(取早了会把"门其实没看过的文件"也算进合格证)。
try {
  const gitOut = (args) =>
    execSync(args, {
      cwd: process.cwd(),
      windowsHide: true,
      encoding: 'utf8',
      timeout: 30_000,
      // EBUSY 根治(errno -4082):本机会话里 Node 建子进程 stdin 管道确定性失败。
      // 调用点只有 `rev-parse HEAD` 与 `diff --cached --name-only`,都不吃 stdin。
      // ⚠️ 形态锁:pre-commit-hook.test.mjs 对本行的timeout 断言按字面读,
      //    改这四行属性前先看那个用例(2026-10-03 加固时已复核过,一致)。
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
  ROUND.headBefore = gitOut('git rev-parse HEAD')
  ROUND.stagedFiles = gitOut('git diff --cached --name-only')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
} catch {
  /* 取不到就留空 ⇒ 这条记录对统计器等于"无从证",不会被误用 */
}
// --timing:逐门耗时落 pre-commit.log(默认关,不改判定/退出码)。提速优化的取数口 —— 238 门
// 单轮 525~850s 却从无逐门分布,任何并行化/收窄改动都必须先有这份数据才能证明收益。
// 预期与进度提示(2026-10-21):钩子运行期本机实测 ≈15 分钟,而下面 runCapturing 的 stdout
// 是**全量缓冲**的 —— 调用方在这 15 分钟里看不到任何输出,与"卡死"同形(实测 22:57 那轮
// 13 分钟日志一字不增)。给出预计时长与可 tail 的逐门进度文件,"是不是卡住了"当场可判。
console.log(
  '⏳ 守门批量检查本机实测约 9~15 分钟,期间本进程无输出属正常;' +
    '逐门实时进度: tail -f .ihui-agent/state/hook-logs/gates-progress.log',
)
// 2026-11-06 BUG-19① 根治:快档把 37 道重型 id 一律只 skipped++ 写 deferredGates,
// printSummary 与退出码都不因此变红 ⇒ 33+ 道 blocking 门在常规提交上根本没跑、退出码仍 0。
// 常规提交必须真跑全部 blocking 门 ⇒ 默认档改为**全量**(IHUI_GATE_FAST=0);快档只作显式逃生档,
// 且执行器对快档/预算/应急放行跳过的 blocking 门单列"未判定"档(不记绿、批量 exit 2)。
// 要临时快档请显式设 IHUI_GATE_FAST=1 并自行承担未判定后果;CI/发版/排障默认即全量。
process.env.IHUI_GATE_FAST = process.env.IHUI_GATE_FAST ?? '0'
console.log(
  process.env.IHUI_GATE_FAST === '1'
    ? '⚡ 快档:仅跑快门(重型门由 post-commit 后台补跑);全量请设 IHUI_GATE_FAST=0'
    : '🐢 全量档:本次会跑全部守门(预计 9~15 分钟)',
)
// i18n 提交档分层（单一真相源 scripts/lib/i18n-commit-tier.mjs）：
// 提交链只阻塞结构门（键存在/引用/占位符/ICU 等），目标语种补齐类检查延后到每日看板，
// 避免并发会话新增 zh-CN key 时卡住所有提交；全量/每日档不设该变量，仍按原严格档执行。
const prevI18nCommitTier = process.env.IHUI_I18N_COMMIT_TIER
process.env.IHUI_I18N_COMMIT_TIER = '1'
let gates
try {
  gates = runCapturing(
    '🛡️ 运行守门脚本批量检查...',
    'node scripts/guardian-runner.mjs --staged --timing',
  )
} finally {
  if (prevI18nCommitTier === undefined) delete process.env.IHUI_I18N_COMMIT_TIER
  else process.env.IHUI_I18N_COMMIT_TIER = prevI18nCommitTier
}
// ─── 索引完整性批后复核(2026-11-08 立)──────────────────────────────────────
// 入口基线 vs 批后现场:正常 hook 只增加/改写索引条目(派生申报 add、lint-staged 回写),
// 不会删条目、不会换 git dir。若条目减少或归零,说明批期间有并跑进程在同一索引上做了
// reset/rm/覆盖 —— 这时各门的“枚举结果”已经不可信,必须整批判为未判定,而不是让某一门
// 单独背“0 个源码文件”的假红。该检查只读,不改 GIT_* / 不放宽任何门。
const FINAL_INDEX_INTEGRITY = captureIndexIntegrity({ cwd: process.cwd() })
const INDEX_DRIFT = compareIndexIntegrity(ENTRY_INDEX_INTEGRITY, FINAL_INDEX_INTEGRITY)
if (!INDEX_DRIFT.ok) {
  console.error(`\n❌ 守门批期间索引完整性被破坏:${INDEX_DRIFT.code}`)
  console.error(`   ${INDEX_DRIFT.detail}`)
  console.error('   这不是本次提交内容的问题;各门在此索引上得到的枚举结果不可信。')
  console.error('   本次判为未判定并阻止提交(exit 2);恢复索引: git read-tree HEAD && git add -A')
  process.exit(2)
}
const gatesOk = gates.ok
const gateSummary = parseGateSummary(gates.output)
ROUND.gatesRan = true
ROUND.gatesPassed = gatesOk
ROUND.failed = gateSummary.failed
ROUND.total = gateSummary.total
ROUND.gatesTimedOut = gateSummary.timedOut
if (!gatesOk) {
  process.exit(1)
}

// 🌐 i18n 死 key 扫描挂 pre-commit 阻塞(2026-07-26 立,PROJECT_PLAN.md §1 后续任务收尾)
// 背景:scan-dead-i18n-keys.mjs 之前仅在 pre-push dry-run + i18n-dead-key-audit.yml paths 触发,
//      漏掉"main 分支全量 PR"场景;本步在每次 commit 都跑全量扫描,死 key > 0 立即阻断。
// 判定面(2026-09-28 收口,守门 70/118 同口径):本步改为 `--staged` ⇒ **索引 blob**。
//      旧形态按磁盘判 locale JSON 与参照语料,并行会话**未暂存**的半编辑态(实测 2026-09-28:
//      apps/web/app/status/page.tsx 短暂 orphan `statusPage.*`)会把本步判红 —— 而它是批外
//      blocking,各会话唯一出路是 --no-verify,一次绕过约等于链上全部守门对该提交作废(§12e/§12f)。
//      索引面上"别人的在飞改动"结构上不存在(未 add 即不进索引),红点从此只可能来自本次提交。
//      面上取不到 ⇒ 脚本 exit 2「未判定」:不冒红也不记绿,提交同样阻止(未判定≠通过),
//      但文案点名"取材失败≠仓库有死 key",归因层可据此区分。
// 跳过方法(紧急):HUSKY_SKIP_I18N_DEAD_KEY=1 git commit ...(本步在跑之前真读该 env,见下一行判据)
// 性能(web 端 4460 个语料文件,2026-09-28 现测):磁盘档 ~1.7s;--staged 档 ~1.4s
//      (git ls-files 一次 + cat-file --batch 一次读满,反而省掉逐文件 readFileSync)。
// ⚠️ 2026-10-22:本段**默认跳过**,已整体移入 guardian-runner 并行池(门 70b)。
// 理由:这里用 execSync **串行**跑,实测独占 6.6s;移进并行池后与其他 30 门重叠 ⇒ 等于白得。
// 判据(--staged 索引面)、退出码、跳过开关(HUSKY_SKIP_I18N_DEAD_KEY)全部原样搬过去,
// 且门 70b 是 blocking —— 死 key 依然阻断提交,语义没有放宽。
// 仅在排障时想单独看这一段:HUSKY_PRECOMMIT_I18N_INLINE=1(与门 70b 的
// HUSKY_SKIP_I18N_DEAD_KEY 是两件事:那个是"跳过",这个是"在这里也跑一遍")。
if (process.env.HUSKY_PRECOMMIT_I18N_INLINE === '1') {
  console.log(
    '🌐 i18n 死 key 扫描(判定面=索引 blob;死 key > 0 阻断 commit,2026-07-26 立 / 2026-09-28 收面)',
  )
  let deadKeyStatus = 0
  try {
    execSync('node scripts/scan-dead-i18n-keys.mjs --staged --exit 1', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch (e) {
    deadKeyStatus = typeof e.status === 'number' ? e.status : 1
  }
  if (deadKeyStatus === 2) {
    console.error('❌ i18n 死 key 扫描【未判定】(exit 2):索引面取材失败,提交已阻止。')
    console.error(
      '   这不是"仓库有死 key",是这次判不了 —— 先修 git 取材(索引锁 / 对象库)再 commit;',
    )
    console.error(
      '   未判定 ≠ 通过。确属环境故障需应急时,用 HUSKY_SKIP_I18N_DEAD_KEY=1(会在账面留下跳门痕迹)。',
    )
    process.exit(1)
  }
  if (deadKeyStatus !== 0) {
    console.error(
      '❌ i18n 死 key 扫描发现死 key,提交已阻止(请清理 packages/i18n/messages/* 中未引用的 key 后再 commit)',
    )
    process.exit(1)
  }
} else {
  console.log('⏭  i18n 死 key 扫描(已移入守门并行池 70b,此处不重复跑)')
}

// 🌐 4 端 i18n 死 key 扫描(miniapp-taro / mobile-rn / extension,warn-only 起步,2026-07-26 立)
// 背景:web 端已 blocking(上方 HUSKY_SKIP_I18N_DEAD_KEY 段),其余 3 端死 key 比例高
//      (miniapp-taro 66.9% / mobile-rn 36.4% / extension 43.1%),立即 blocking 会阻塞所有 commit。
// 策略:warn-only 起步(用 || true 吞掉 exit 1),1 周后(2026-08-02)评估升级 blocking。
// 2026-09-28:与 web 步同口径收面 —— 也走 `--staged`(判索引 blob;别人的磁盘半编辑态
//      不得再进这一档的结论,升级 blocking 时才不会复刻今天这次批外恒红)。
// 跳过方法:HUSKY_SKIP_I18N_DEAD_KEY_OTHER=1 git commit ...
// 注:3 端扫描器内置 5 语言 JSON 加载,key 不一致会直接报错(隐式 parity 校验)。
// ⚠️ 2026-10-22:本档**默认延后到 post-commit**(判据一字未动,只是换了执行时机)。
// 理由是它自己就是 warn-only(用 || true 吞掉 exit 1,从不阻断提交),而 3 端实测合计 8.3s
// 全额计入用户的提交等待。要在此刻跑(排障/升级 blocking 前评估):HUSKY_SKIP_I18N_DEAD_KEY_OTHER=0。
if ((process.env.HUSKY_SKIP_I18N_DEAD_KEY_OTHER ?? '1') !== '1') {
  console.log(
    '🌐 4 端 i18n 死 key 扫描(miniapp-taro/mobile-rn/extension,warn-only,判定面=索引 blob)',
  )
  for (const target of ['miniapp-taro', 'mobile-rn', 'extension']) {
    try {
      execSync(`node scripts/scan-${target}-dead-i18n-keys.mjs --staged --exit 1`, {
        stdio: 'inherit',
        cwd: process.cwd(),
        windowsHide: true,
      })
      console.log(`  ✅ ${target}: 死 key = 0`)
    } catch {
      console.warn(`  ⚠️  ${target}: 发现死 key(warn-only,不阻塞 commit;1 周后升级 blocking)`)
    }
  }
} else {
  console.log(
    '⏭  4 端 i18n 死 key 扫描(warn-only,已延后到 post-commit;要在此跑:HUSKY_SKIP_I18N_DEAD_KEY_OTHER=0)',
  )
}

// 🎨 miniapp-taro 跨端样式一致性守门(2026-09-03 立)
// 背景:web 与 miniapp-taro 必须视觉一致。本次重构建立守门,防止深色科技风回潮、
//       路由页漏挂 <ThemeRoot>、已删除装饰类重新引用、app.css token 块被手改。
// ── 专项段档位判据(2026-10-22 立,与 scripts/lib/gate-scope.mjs 同口径)───────────
// 下面这些"专项守门"跑在 guardian-runner 之外,原先**不看改动性质**,一律全跑。
// 而 miniapp 跨端样式 / auth refresh / staged typecheck 判的都是**业务代码** ——
// 实测 auth refresh 扫 9477 个候选、typecheck 走全量 tsconfig include;
// 在"只改 scripts/lib 工具"的提交里纯属浪费(本轮守门只花 16.5s,这 34s 主要在这里)。
// 判据(TOOL_ONLY / stagedIsToolOnly)已移到**文件顶部** —— 本文件第一个使用点在 650 行附近,
// 定义放这里会造成 TDZ ReferenceError,把 pre-commit 在守门批之前直接打崩。
// (TOOL_ONLY 定义已移到文件顶部 —— 本文件多处专项段都用它,必须在所有使用点之前初始化)

// 阻塞规则:RULE-1a(禁用色板)/RULE-2(app.css 回归)/RULE-3(路由页 ThemeRoot)/RULE-5(删除类复用)。
// WARN 规则:RULE-1b(其他 hex)/RULE-4(tsx 内联 hex)不阻塞提交。
// 跳过方法(紧急):HUSKY_SKIP_MINIAPP_PARITY=1 git commit ...
// 判定面(2026-09-28 收口):本步跑在守门批**之外**且 blocking,旧形态把 pages/components 整片
//   按**磁盘**读 ⇒ 别人一次未暂存的 miniapp 页面就把无关提交钉红,唯一出路 --no-verify
//   (约等于链上全部守门对该提交作废,§12e/§12f)。`--staged` ⇒ 判索引 blob,红点从此只可能
//   来自本次提交;面上取不到 ⇒ 脚本 exit 2「未判定」(不冒红也不记绿),不回退磁盘。
// 2026-10-22:判业务代码的专项段,专项档(TOOL_ONLY)下跳过 —— 判据见上方 TOOL_ONLY 头注。
if (!TOOL_ONLY && process.env.HUSKY_SKIP_MINIAPP_PARITY !== '1') {
  if (
    !run(
      '🎨 miniapp-taro 跨端样式一致性守门(2026-09-03 立,判定面=索引 blob)',
      'node scripts/check-miniapp-taro-style-parity.mjs --staged',
    )
  ) {
    console.error('❌ miniapp-taro 跨端样式一致性守门失败,提交已阻止')
    console.error(
      '   修复方法:见脚本输出定位 BLOCK 级问题(禁用色板/路由页 ThemeRoot/删除类复用/app.css 回归)',
    )
    console.error('   紧急跳过: HUSKY_SKIP_MINIAPP_PARITY=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(`⏭  miniapp-taro 跨端样式一致性守门(${skipCause('HUSKY_SKIP_MINIAPP_PARITY')}, 跳过)`)
}

// 🛡️ auth refresh 单例守门(2026-09-04 立,blocking 根治刷新风暴)
// 背景:客户端 refresh token 续期必须走 @ihui/api-client 的 refreshAccessTokenOnce 全局单例,
//       禁止任何端绕过单例直接发 /auth/refresh。曾因三套互不知情的 refresh 路径 + 单例失败
//       无冷却,形成 6+ 次串行重复 → 后端 refresh token 单次轮转 + RFC 6749 §10.4 family
//       重用检测 → 整个 family 吊销 → 登录态静默丢失。
// 跳过方法(紧急):HUSKY_SKIP_AUTH_REFRESH=1 git commit ...
// 2026-10-22:判业务代码的专项段,专项档(TOOL_ONLY)下跳过。
if (!TOOL_ONLY && process.env.HUSKY_SKIP_AUTH_REFRESH !== '1') {
  if (
    !run(
      '🛡️ auth refresh 单例守门(禁绕过单例直发 /auth/refresh,2026-09-04 立)...',
      'node scripts/check-auth-refresh-singleton.mjs --staged',
    )
  ) {
    console.error('❌ auth refresh 单例守门失败,提交已阻止')
    console.error(
      '   修复方法:客户端续期必须走 refreshAccessTokenOnce 全局单例(见脚本输出定位违规行)',
    )
    console.error('   紧急跳过:HUSKY_SKIP_AUTH_REFRESH=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(`⏭  auth refresh 单例守门(${skipCause('HUSKY_SKIP_AUTH_REFRESH')}, 跳过)`)
}

// 🔗 web↔RN 页面同生命周期守门(2026-12-14 立,blocking)
// 背景:AGENTS.md §0c 定「一个 web 页面 = 一张 RN 原生屏」——新增 web 页面必须同批建 RN
//   原生屏并登记台账,删 web 页面必须同批删门户条目/台账行/RN 路由,门户只许减不许增。
//   判据本体在 scripts/check-web-rn-sync-contract.mjs(R0–R8),此前只挂了 302r(warn 报数)
//   与 289(gap 棘轮),R0–R8 本身既没进提交链也没进 guardian ⇒ 制度"造好没装车"(§0.9)。
// 判定面:--staged 判索引 blob(红点只可能来自本次提交);取不到索引面由脚本自己 exit 2「未判定」。
// 跳过方法(紧急):HUSKY_SKIP_WEB_RN_SYNC_CONTRACT=1 git commit ...(须在提交信息写定向说明)
if (!TOOL_ONLY && process.env.HUSKY_SKIP_WEB_RN_SYNC_CONTRACT !== '1') {
  if (
    !run(
      '🔗 web↔RN 页面同生命周期守门(新增页同批原生屏/删除同批清台账,2026-12-14 立,判定面=索引 blob)',
      'node scripts/check-web-rn-sync-contract.mjs --staged',
    )
  ) {
    console.error('❌ web↔RN 同步契约守门失败,提交已阻止')
    console.error(
      '   修复方法:按脚本输出定位 —— 新增 web 页要同批建 RN 原生屏并登记 scripts/data/web-rn-screen-map.jsonl;',
    )
    console.error(
      '            删除 web 页要同批删 web-portal.ts 条目与台账行(R7);不要把新页面塞进 WebView 门户(R0)。',
    )
    console.error('   紧急跳过:HUSKY_SKIP_WEB_RN_SYNC_CONTRACT=1 git commit ...(须写定向说明)')
    process.exit(1)
  }
} else {
  console.log(`⏭  web↔RN 同步契约守门(${skipCause('HUSKY_SKIP_WEB_RN_SYNC_CONTRACT')}, 跳过)`)
}

// 15c. lucide 图标具名导入守门(2026-12-15 立,告警辨析驱动)
// 生产构建稳定报 29 条 `Attempted import error: 'X' is not exported from
// '__barrel_optimize__?names=X!=!lucide-react'`,涉及 13 个图标。
// 2026-12-15 当日曾判为「桶优化器没扫到、webpack 回退真实模块的误报,运行时无害」
// —— **2026-12-16 已证伪并纠正**:生产产物 t13(BUILD_ID YEVio8hbDpmaFfv1-5X96)上
// /settings/appearance 每次 SSR 抛 `Element type is invalid`(digest 146830290),
// 同页 SSR HTML 里 lucide-list-tree 计数 0;/settings/gateway 抛 digest 848033796,
// lucide-eye-off 计数 0 —— 这 13 个名字里至少 ListTree / EyeOff 在服务端确实是 undefined,
// 客户端 hydration 才补回来。当时「浏览器 561 个 SVG 全正常」只证明客户端没坏,
// 不能证明 SSR 没崩(dev/turbopack 同样不复现)。纠正后两道守门分工:
//   ① check-lucide-icon-exports.mjs : 名字是否真实存在(拦拼写错误);
//   ② check-lucide-safe-icons.mjs   : 危险名字是否又回到 lucide-react 具名导入(拦回潮)。
// 紧急跳过:HUSKY_SKIP_LUCIDE_ICON_EXPORTS=1 / HUSKY_SKIP_LUCIDE_SAFE_ICONS=1
if (!TOOL_ONLY && process.env.HUSKY_SKIP_LUCIDE_ICON_EXPORTS !== '1') {
  if (
    !run(
      '🔍 lucide 图标具名导入守门(名字必须真实存在, 2026-12-15 立)...',
      'node scripts/check-lucide-icon-exports.mjs --staged',
    )
  ) {
    console.error('❌ lucide 图标导入失败,提交已阻止')
    console.error('   修复方法: 把不存在的图标名改成 lucide-react 真实导出的名字,或改内联 SVG')
    console.error('   紧急跳过: HUSKY_SKIP_LUCIDE_ICON_EXPORTS=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(`⏭  lucide 图标具名导入守门(${skipCause('HUSKY_SKIP_LUCIDE_ICON_EXPORTS')}, 跳过)`)
}

// 15d. lucide 危险图标回潮守门(2026-12-16 立)
// 13 个名字在 Next 16 桶优化下解析为 undefined(生产 SSO 实测见上),必须从
// @/components/icons/lucide-safe 导入内联 SVG 版本;存量 385 条已登记基线,
// 本题按差值棘轮只拦新增。判据单一真相源 = scripts/check-lucide-safe-icons.mjs
// 紧急跳过:HUSKY_SKIP_LUCIDE_SAFE_ICONS=1 git commit ...
if (!TOOL_ONLY && process.env.HUSKY_SKIP_LUCIDE_SAFE_ICONS !== '1') {
  if (
    !run(
      '🔍 lucide 危险图标回潮守门(13 个桶优化黑洞必须走 lucide-safe, 2026-12-16 立)...',
      'node scripts/check-lucide-safe-icons.mjs --staged',
    )
  ) {
    console.error('❌ 有危险图标导入回潮,提交已阻止')
    console.error('   修复方法: 改从 @/components/icons/lucide-safe 导入同名图标(内联 SVG)')
    console.error('   紧急跳过: HUSKY_SKIP_LUCIDE_SAFE_ICONS=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(`⏭  lucide 危险图标回潮守门(${skipCause('HUSKY_SKIP_LUCIDE_SAFE_ICONS')}, 跳过)`)
}

// 16. staged typecheck 闸门(全端,2026-07-30 立,2026-08-18 根治)
// 全量 typecheck 的"失败阻塞"只针对 staged 文件:scripts/check-staged-typecheck.mjs
// 按 package 分组 + 临时 tsconfig 沿用全量 include(加载完整模块扩展,避免 TS2339
// 假阳性) + tsc 输出按行过滤,只保留错误文件 ∈ staged 的错误。
// 其他 agent 引入的非 staged 错误自动过滤不阻塞,跨端(web/api/mobile-rn/miniapp-taro/packages/*)统一。
// 紧急跳过:HUSKY_SKIP_STAGED_TYPECHECK=1 git commit ...
// 2026-10-22:staged typecheck 走全量 tsconfig include(实测 30s+),而它判的是 TS 业务代码;
// 只改 scripts/lib 工具(JS)时结论恒为"无关",专项档下跳过。要全跑:IHUI_SPECIAL_SCOPE=full。
if (!TOOL_ONLY && process.env.HUSKY_SKIP_STAGED_TYPECHECK !== '1') {
  if (
    !run(
      '🔍 staged typecheck 闸门(全量 include + 过滤非 staged 错误, 2026-08-18 根治)...',
      'node scripts/check-staged-typecheck.mjs --staged',
    )
  ) {
    console.error('❌ staged typecheck 失败,提交已阻止')
    console.error('   修复方法: 在对应 package 目录跑 pnpm typecheck 修复 staged 文件中的错误')
    console.error('   紧急跳过: HUSKY_SKIP_STAGED_TYPECHECK=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(`⏭  staged typecheck 闸门(${skipCause('HUSKY_SKIP_STAGED_TYPECHECK')}, 跳过)`)
}

// 16b-16e: 条件守门(非 git 环境用 try/catch 兜底,跳过)
try {
  const stagedFiles = gitRaw(
    ['diff', '--cached', '--name-only', '--diff-filter=ACMR'],
    process.cwd(),
  )
    .split('\n')
    .filter(Boolean)

  // 16b. 条件 database 重建闸门(仅 staged 涉及 packages/database/src/ 时跑)
  // 防止"schema 加字段但 dist 未重建导致运行时字段缺失"的循环(0108 icon_svg 字段踩坑)
  // database 包的 package.json 配置 import: ./dist/index.js,运行时加载 dist 而非 src
  // typecheck 用 src 不会报错,但 api 运行时用 dist 会字段缺失
  const involvesDatabase = stagedFiles.some(
    (f) => f.startsWith('packages/database/src/') || f.startsWith('packages\\database\\src\\'),
  )
  if (involvesDatabase) {
    if (
      !run(
        '📦 条件 database 重建闸门(packages/database/src staged)...',
        'pnpm --filter @ihui/database build',
      )
    ) {
      console.error('❌ @ihui/database build 失败,提交已阻止(请修复 schema 编译错误后再 commit)')
      process.exit(1)
    }
  } else {
    console.log('⏭  条件 database 重建闸门(无 packages/database/src staged 改动, 跳过)')
  }

  // 16c. 条件 RN global.css 同步守门(仅 staged 涉及 mobile-rn/global.css 或 tokens.css 时跑)
  // 防止 mobile-rn/global.css 手抄值与 design-tokens/tokens.css 漂移
  const involvesRnTokens = stagedFiles.some(
    (f) =>
      f.includes('apps/mobile-rn/global.css') ||
      f.includes('packages/design-tokens/src/styles/tokens.css'),
  )
  // 本门 2026-09-26 收口为"默认判 HEAD blob",而提交链要审的是**这次会带走的那一份** ⇒ 必须显式
  // 传 --staged。不带面旗等于让这条钩子悄悄换成审上一提交态:生成器刚写回、已 git add 的新值
  // 不会被本步看到(它判的是 HEAD 里的旧值),这一格是"门在跑、判的不是被提交的内容"那一型。
  if (involvesRnTokens) {
    if (
      !run('🔍 RN global.css 同步守门...', 'node scripts/check-rn-global-css-sync.mjs --staged')
    ) {
      console.error(
        '❌ RN global.css 与 tokens.css 变量值不一致,提交已阻止(请同步变量值后再 commit)',
      )
      process.exit(1)
    }
  } else {
    console.log('⏭  条件 RN global.css 同步守门(无相关 staged 改动, 跳过)')
  }

  // 16c2. 条件 design-tokens 重建闸门(2026-11-14 立,仅 staged 涉及 tokens.css 或 rn-tokens.ts 时跑)
  // 病灶(与 16b database 同型):design-tokens 的 package.json main/exports 指向 ./dist/index.js,
  // RN 端经包入口消费的是 **dist** 而非 src。上面的 TOKEN_SYNC_TARGETS 派生腿只写回 src
  // (sync-rn-tokens.mjs 末尾自述"仅写回 src,请接着手动 pnpm build"),而提交链上没有任何环节
  // 重建 dist ⇒ 改了 tokens.css 一处、派生腿把 src 写对了、但 dist 仍停在旧值,RN 设备上永远吃旧色
  // (2026-10-20 实测:glass.bg 0.66→0.3 调了四轮设备无变化,dist 停在 0.66)。
  // 本格把 dist 重建接进提交链,与 16b database 闸门同一取向:src 与 dist 必须同进同退。
  // failMode=block:build 失败说明 src 有编译错误,不该带着坏 dist 入库。
  const involvesDesignTokensDist = stagedFiles.some(
    (f) =>
      f.includes('packages/design-tokens/src/styles/tokens.css') ||
      f.includes('packages/design-tokens/src/rn-tokens.ts') ||
      f.includes('packages\\design-tokens\\src\\styles\\tokens.css') ||
      f.includes('packages\\design-tokens\\src\\rn-tokens.ts'),
  )
  if (involvesDesignTokensDist) {
    if (
      !run(
        '📦 条件 design-tokens 重建闸门(tokens.css / rn-tokens.ts staged,RN 运行时读 dist)...',
        'pnpm --filter @ihui/design-tokens build',
      )
    ) {
      console.error(
        '❌ @ihui/design-tokens build 失败,提交已阻止(请修复 design-tokens 编译错误后再 commit)',
      )
      process.exit(1)
    }
  } else {
    console.log('⏭  条件 design-tokens 重建闸门(无 tokens.css / rn-tokens.ts staged 改动, 跳过)')
  }

  // 16d. 条件 MiniApp-Taro dist 清理提示(仅 staged 涉及 miniapp-taro 配置时 warn)
  // 防止 config 改动后 IDE 仍指向陈旧 dist/dist-alipay,误判产物路径错误
  // 仅输出提示,不阻断(用户可手动运行 node scripts/clean-miniapp-taro-dist.mjs)
  const involvesMiniappConfig = stagedFiles.some(
    (f) =>
      f.startsWith('apps/miniapp-taro/config/') ||
      f.startsWith('apps\\miniapp-taro\\config\\') ||
      f === 'apps/miniapp-taro/package.json' ||
      f === 'apps\\miniapp-taro\\package.json',
  )
  if (involvesMiniappConfig) {
    console.log(
      '\n⚠️  检测到 miniapp-taro 配置改动 → 建议清理 dist + dist-alipay 避免 IDE 缓存混淆\n' +
        '   命令: node scripts/clean-miniapp-taro-dist.mjs\n',
    )
  } else {
    console.log('⏭  条件 miniapp-taro dist 清理提示(无相关 staged 改动, 跳过)')
  }

  // 16e. 条件 miniapp-taro ICU .replace 反模式扫描(2026-07-28 立,blocking 防回退)
  // 背景:commit 09a7849b9d 修了 11 处 tt('key', '{{n}}...').replace('{{n}}', val) 反模式
  //      (LearningStreak/pay/model-plaza/share/wallet-recharge/ai-history),但缺乏拦截
  //      机制防"修复后被人改回去"。
  // 挂载 scripts/check-miniapp-replace-antipattern.mjs --staged 守门:
  //   - 3 命中规则(tt().replace / t().replace / 字符串含 {{xxx}}.replace)
  //   - 5 白名单(t(key, { variables }) / t(key, params ?? {}) / 正则 .replace 等)
  //   - 纯 Node 0 依赖,扫描 382 个文件 ~1s
  // 跳过方法(紧急):HUSKY_SKIP_MINIAPP_ICU_CHECK=1 git commit ...
  // 仅 staged 涉及 apps/miniapp-taro/src/ 时跑,避免影响其他包 commit 速度
  if (process.env.HUSKY_SKIP_MINIAPP_ICU_CHECK !== '1') {
    const stagedForIcu = gitRaw(
      ['diff', '--cached', '--name-only', '--diff-filter=ACMR'],
      process.cwd(),
    )
    const involvesMiniappIcu = stagedForIcu
      .split('\n')
      .filter(Boolean)
      .some(
        (f) => f.startsWith('apps/miniapp-taro/src/') || f.startsWith('apps\\miniapp-taro\\src\\'),
      )
    if (involvesMiniappIcu) {
      if (
        !run(
          '🔍 条件 miniapp-taro ICU 反模式扫描(2026-07-28 立,blocking 防回退)...',
          'node scripts/check-miniapp-replace-antipattern.mjs --staged',
        )
      ) {
        console.error("❌ miniapp-taro 检测到 .replace('{{xxx}}') 反模式,提交已阻止")
        console.error(
          "   修复方法:把 .replace('{{n}}', val) 改为 t('key', { n: val }) 走 next-intl ICU",
        )
        console.error('   紧急跳过:HUSKY_SKIP_MINIAPP_ICU_CHECK=1 git commit ...')
        process.exit(1)
      }
    } else {
      console.log('⏭  条件 miniapp-taro ICU 反模式扫描(无 apps/miniapp-taro/src staged 改动, 跳过)')
    }
  } else {
    console.log(
      `⏭  条件 miniapp-taro ICU 反模式扫描(${skipCause('HUSKY_SKIP_MINIAPP_ICU_CHECK')}, 跳过)`,
    )
  }
} catch {
  // 非 git 环境,跳过
  console.log('⏭  条件 typecheck/database 闸门(非 git 环境, 跳过)')
}

// 跨端 storage-adapter 一致性守门(node 直接跑,避免 husky 环境变量污染)
// 判定面(2026-09-28 收口):批外 blocking,旧形态按磁盘读 5 份输入 ⇒ 别人未暂存的 adapter /
//   shared auth-store 改动会钉红无关提交(§12e/§12f)。`--staged` ⇒ 判索引 blob。
if (
  !run(
    '🔗 跨端 storage-adapter parity 守门(判定面=索引 blob)...',
    'node scripts/check-cross-store-parity.mjs --staged',
  )
) {
  process.exit(1)
}

// 🧭 Web↔RN 同生命周期守门(2026-12-14 立,blocking;制度 = AGENTS §0c)
// 新增 web 页必须同批建 RN 原生屏并登记台账;删除 web 页同批删门户/台账;门户只许减不许增。
// 判据零复算:复用 check-web-rn-screen-parity.mjs 的 __test__,本门只做契约判定。
if (process.env.HUSKY_SKIP_WEB_RN_SYNC_CONTRACT === '1') {
  console.log('⏭  Web↔RN 同生命周期守门(HUSKY_SKIP_WEB_RN_SYNC_CONTRACT, 跳过)')
} else if (
  !run(
    '🧭 Web↔RN 同生命周期守门(判定面=索引 blob)...',
    'node scripts/check-web-rn-sync-contract.mjs --staged',
  )
) {
  console.error(
    '   改法:新增 web 页 → 同批建 RN 原生屏并登记 scripts/data/web-rn-screen-map.jsonl;' +
      '删除 web 页 → 同批删门户条目/台账行;门户与重复入口只许减不许增(AGENTS §0c)',
  )
  console.error('   紧急跳过:HUSKY_SKIP_WEB_RN_SYNC_CONTRACT=1(须在提交信息写定向说明)')
  process.exit(1)
}

// 🛡️ 跨端同批交付守门(2026-12-21 立,blocking)
// 背景: 2026-12-21 资讯订阅中心「频道流」只做了 Web, RN 移动端事后才补, 被李总当场纠正。
//   旧 check-web-rn-sync-contract 只判新增/删除 Web 页面, 对已有页面内新增功能块/订阅流失明;
//   旧 check-multi-end-sync 只是 warn-only 拦不住提交。本守门补洞: 暂存包含面向用户 Web 功能代码时,
//   同一提交必须带对应业务域的 RN 非测试原生实现(packages/app/** 或 apps/mobile-rn/**), 否则拒提交。
//   纯桌面运维后台 apps/web/app/(main)/admin/** 豁免; 纯 Web 兼容修复走应急跳过(须提交信息写定向说明)。
// 判定面: --staged 判索引面(红点只可能来自本次提交); 取不到索引面由脚本 exit 2 显式未判定。
// 跳过方法(紧急): HUSKY_SKIP_CROSS_END_SAME_BATCH=1 git commit ...(须在提交信息写「跨端:仅Web(原因)」)
if (!TOOL_ONLY && process.env.HUSKY_SKIP_CROSS_END_SAME_BATCH !== '1') {
  if (
    !run(
      '🛡️ 跨端同批交付守门(Web 用户面改动必须同批 RN 原生实现,2026-12-21 立,判定面=索引面)...',
      'node scripts/check-cross-end-same-batch.mjs --staged',
    )
  ) {
    console.error('❌ 跨端同批交付守门失败,提交已阻止')
    console.error(
      '   修复方法: 同批补齐 RN 原生实现(packages/app/src/features/** 或 apps/mobile-rn/**), 共享逻辑/Hook 落 @ihui/shared',
    )
    console.error(
      '   紧急跳过: HUSKY_SKIP_CROSS_END_SAME_BATCH=1 git commit ...(提交信息写「跨端:仅Web(原因)」)',
    )
    process.exit(1)
  }
} else {
  console.log(`⏭  跨端同批交付守门(${skipCause('HUSKY_SKIP_CROSS_END_SAME_BATCH')}, 跳过)`)
}

// 💰 金额数字动效单一来源 / 金色高亮语义守门(2026-12-24 李总定规,blocking)
// 全项目金额数字动效只允许共享 spec + 每端一个原生实现；金色扫光仅涉钱场景(tone="money")才启用。
// 判据单源 scripts/check-money-number-single-source.mjs；应急跳过须提交信息写定向说明。
if (!TOOL_ONLY && process.env.HUSKY_SKIP_MONEY_NUMBER_SINGLE_SOURCE !== '1') {
  if (
    !run(
      '💰 金额数字动效单一来源守门(统一 MoneyNumberText + 仅涉钱允许金色高亮,2026-12-24 立)...',
      'node scripts/check-money-number-single-source.mjs',
    )
  ) {
    console.error('❌ 金额数字动效单一来源守门失败,提交已阻止')
    console.error(
      '   改法:统一改用 @ihui/rn-app 的 MoneyNumberText(tone="money" 才扫金)，禁止另写滚数字/扫金实现',
    )
    console.error(
      '   紧急跳过: HUSKY_SKIP_MONEY_NUMBER_SINGLE_SOURCE=1 git commit ...(提交信息写定向说明)',
    )
    process.exit(1)
  }
} else {
  console.log(
    `⏭  金额数字动效单一来源守门(${skipCause('HUSKY_SKIP_MONEY_NUMBER_SINGLE_SOURCE')}, 跳过)`,
  )
}

// 🛑 生产客户端不可触碰守门(2026-12-29 李总定规,blocking,AGENTS.md §0e)
// 严禁仓库内脚本/自动化对李总正在用的「智汇AI」正式版(ihui-app.exe)做启停/置前台/改写数据;
// 验收/调试一律走开发端独立实例(tauri.dev.json 的 com.ihui.desktop.dev)。
// 判据单源 scripts/check-prod-client-untouched.mjs;应急跳过须在提交信息写定向说明。
if (!TOOL_ONLY && process.env.HUSKY_SKIP_PROD_CLIENT_UNTOUCHED !== '1') {
  if (
    !run(
      '🛑 生产客户端不可触碰守门(禁对安装版 ihui-app.exe 启停/改写数据,2026-12-29 立)...',
      'node scripts/check-prod-client-untouched.mjs',
    )
  ) {
    console.error('❌ 生产客户端不可触碰守门失败,提交已阻止')
    console.error(
      '   改法:验收/调试走开发端独立实例(pnpm dev:desktop:saas → com.ihui.desktop.dev,或本仓 target 内自建产物),不要碰安装版 ihui-app.exe 与 %LOCALAPPDATA%\\com.ihui.desktop',
    )
    console.error(
      '   紧急跳过: HUSKY_SKIP_PROD_CLIENT_UNTOUCHED=1 git commit ...(提交信息写定向说明)',
    )
    process.exit(1)
  }
} else {
  console.log(`⏭  生产客户端不可触碰守门(${skipCause('HUSKY_SKIP_PROD_CLIENT_UNTOUCHED')}, 跳过)`)
}

// 🛡️ button 文字换行守门(2026-07-28 立,warn-only 起步,1 周后评估升级 strict)
// 背景:小高度 button(h-4~h-8)+ 极小字号(text-xs / text-[10px])+ 中文 label 时,
//      若缺 shrink-0 / whitespace-nowrap,在 flex 父容器窄空间下会被压缩/换行,
//      导致 UI 错位 / 文字溢出 / 布局抖动。
//      真实案例:apps/web/src/components/ai/agent-task-progress-pane.tsx "对话流" / "时间线"
//      tab 按钮原缺 shrink-0,被 flex 父容器压缩。spec-panel.tsx 等 28 处待修复。
// 跳过方法(紧急,本守门挂载时已知 28 个现存命中):HUSKY_SKIP_BUTTON_WRAP_CHECK=1 git commit ...
// 检测目标:扫描 apps/ + packages/ui-react/src/ 全量 .tsx/.ts/.jsx/.js,
//      命中 4 条 AND 规则(<button> + h-4~h-8 + 极小字号 + 中文 label 缺 shrink-0 AND 缺 whitespace-nowrap)即报。
// 性能:web + ui-react 全量扫描 ~3.5s,放在 pre-commit 末尾不影响前置检查流。
// 实现细节:脚本无 --exit 1 参数,只有 --strict 模式命中 exit 1;pre-commit 用 try/catch
//      接住 --strict 的 exit 1,转为 warn(不阻塞 commit),1 周后(2026-08-04)评估升级 strict 阻塞。
if (!TOOL_ONLY && process.env.HUSKY_SKIP_BUTTON_WRAP_CHECK !== '1') {
  try {
    execSync('node scripts/check-shrinkable-text-button.mjs --strict', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
    console.log('  ✅ button 文字换行守门通过(0 命中)')
  } catch {
    console.warn('  ⚠️  button 文字换行守门发现命中(warn-only,不阻塞 commit;1 周后升级 strict)')
    console.warn('     修复方法:给 button className 补 shrink-0 + whitespace-nowrap')
    console.warn('     详细清单已打印在上方,紧急跳过:HUSKY_SKIP_BUTTON_WRAP_CHECK=1')
  }
} else {
  console.log(`⏭  button 文字换行守门(${skipCause('HUSKY_SKIP_BUTTON_WRAP_CHECK')}, 跳过)`)
}

// 🚫 分割线守门(2026-12-06 立,blocking;根因:此前只有手动/guardian,pre-commit 未挂,
// 所以 `<hr>`、单边 border、1-4px 盒子线仍能随提交进库。把门放到每次提交的索引面前,
// 新增违规当场阻止;存量棘轮与结构豁免仍由脚本自己的 `--staged` 口径处理。
// 跳过方法(紧急):HUSKY_SKIP_NO_DIVIDER=1 git commit ...
if (process.env.HUSKY_SKIP_NO_DIVIDER !== '1') {
  if (
    !run(
      '🧪 分割线守门自检(判据本身先过, 2026-12-06)...',
      'node scripts/check-no-divider.mjs --self-test',
    )
  ) {
    console.error('❌ 分割线守门自检失败,提交已阻止')
    console.error('   修复:先修 scripts/check-no-divider.mjs 的判据/接线,再提交')
    console.error('   紧急跳过:HUSKY_SKIP_NO_DIVIDER=1 git commit ...')
    process.exit(1)
  }
  if (
    !run(
      '🚫 分割线守门(端内禁止 <hr>/divide/单边 border/1-4px 盒子线, 2026-12-06 接入 pre-commit)...',
      'node scripts/check-no-divider.mjs --staged',
    )
  ) {
    console.error('❌ 分割线守门失败,提交已阻止')
    console.error('   修复:改用 space-y-* / 背景对比 / 段落间距;不要用 <hr>、divide-*、单边 border')
    console.error('   结构豁免:容器完整边框、引用块左条、时间线、进度条、tab 选中下划线、拖拽手柄')
    console.error('   自检: node scripts/check-no-divider.mjs --self-test')
    console.error('   紧急跳过:HUSKY_SKIP_NO_DIVIDER=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(`⏭  分割线守门(${skipCause('HUSKY_SKIP_NO_DIVIDER')}, 跳过)`)
}

// 🦶 SiteFooter 守门(2026-07-30 立,blocking 防 v10/v11 回退)
// 背景:SiteFooter v10(拉高放宽 + 放大 icon/QR/ICP)+ v11(国际/国产模型分组)涉及
//      7 个关键 class(py-2 md:py-3 / h-7 w-7 / h-16 w-16 / h-5 w-5 ICP / lg:grid-cols-5 /
//      5 分组 / INTERNATIONAL_MODELS+CHINESE_MODELS 拆分),改完已两次被其他 agent
//      commit 部分回退,本守门在每次 commit 时跑,确保关键 class + 5 语言 i18n key 完整。
// 跳过方法(紧急):HUSKY_SKIP_FOOTER_GUARD=1 git commit ...
// 性能:仅读 5 个 i18n 文件 + SiteFooter.tsx + footer-data.ts,~300ms 跑完。
// 判定面(2026-09-28 收口):批外 blocking,旧形态把这 7 份输入按**磁盘**读 —— 5 个 web 语言包
//   是全仓并发写入最热的面之一,别人一次未暂存的 footer 键改动就钉红无关提交(§12e/§12f)。
//   `--staged` ⇒ 7 份输入同一次 cat-file --batch 取自索引 blob;面上取不到 ⇒ exit 2「未判定」。
// 阻断条件:1) SiteFooter 关键 class 缺失;2) ECOSYSTEM_GROUPS 不是 5 分组;
//         3) 5 语言 footer 命名空间任一 key 缺失或为空。
if (!TOOL_ONLY && process.env.HUSKY_SKIP_FOOTER_GUARD !== '1') {
  if (
    !run(
      '🦶 SiteFooter 守门(防 v10/v11 回退, 5 语言 i18n + 关键 class, 2026-07-30 立;判定面=索引 blob)...',
      'node scripts/check-site-footer.mjs --staged',
    )
  ) {
    console.error(
      '❌ SiteFooter 守门失败,提交已阻止(防 v10/v11 关键 class / 5 分组 / i18n key 被回退)',
    )
    console.error('   修复方法:检查 SiteFooter.tsx / footer-data.ts / 5 语言 footer 命名空间')
    console.error('   紧急跳过:HUSKY_SKIP_FOOTER_GUARD=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(`⏭  SiteFooter 守门(${skipCause('HUSKY_SKIP_FOOTER_GUARD')}, 跳过)`)
}

// 🚪 createPortal 定位守门(2026-09-07 立,blocking)
// 背景:同日实修 4 处同型根因——createPortal popover 容器挂 style={{top,left}}
//      但缺 position:fixed,portal 到 body 后 top/left 静默失效
//      ("弹层位置漂移/点击没反应")。规则早已写入 AGENTS.md 但无守门,
//      本脚本把文档规则升级为强制门禁。
// 跳过方法(紧急):HUSKY_SKIP_PORTAL_GUARD=1 git commit ...
if (!TOOL_ONLY && process.env.HUSKY_SKIP_PORTAL_GUARD !== '1') {
  if (
    !run(
      '🚪 createPortal 定位守门(portal 容器必显式 position:fixed, 2026-09-07 立)...',
      'node scripts/check-portal-fixed.mjs --staged',
    )
  ) {
    console.error('❌ createPortal 定位守门失败,提交已阻止')
    console.error('   修复:portal 容器 style 加 position: "fixed"(或 className 加 fixed 类)')
    console.error('   紧急跳过:HUSKY_SKIP_PORTAL_GUARD=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(`⏭  createPortal 定位守门(${skipCause('HUSKY_SKIP_PORTAL_GUARD')}, 跳过)`)
}

// 📏 Button 高度/宽度覆盖守门(2026-09-07 立,blocking;2026-10-22 起三面取材)
// 本地保留这一格索引面直调,且**不受 TOOL_ONLY 专项档跳过**:单门只读暂存文件(<1s),
// 工具/文档提交的索引里没有 tsx ⇒ 0 候选直接绿,不拖慢那 27 道元门。全量档由
// guardian-runner id 235(HEAD 面)承担 —— CI 自动触发启用前,这是它唯一的本地自动执行点。
// 跳过方法(紧急):HUSKY_SKIP_BUTTON_HEIGHT_GUARD=1 git commit ...
if (process.env.HUSKY_SKIP_BUTTON_HEIGHT_GUARD !== '1') {
  if (
    !run(
      '📏 Button 高度/宽度覆盖守门(必须走 size 档位, 2026-09-07 立)...',
      'node scripts/check-button-height.mjs --staged',
    )
  ) {
    console.error('❌ Button 高度/宽度覆盖守门失败,提交已阻止')
    console.error('   修复方法:改用 size 档位(见脚本输出);新高度先在 button.tsx size 表立档')
    console.error('   紧急跳过:HUSKY_SKIP_BUTTON_HEIGHT_GUARD=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(`⏭  Button 高度/宽度覆盖守门(${skipCause('HUSKY_SKIP_BUTTON_HEIGHT_GUARD')}, 跳过)`)
}

// 🔖 徽章文字垂直居中守门(2026-12-15 立,blocking)
// 背景:模型行徽章用 `py-0.5 + leading-tight` 时,flex 只居中行盒,中文字形墨迹
//      比行盒中心高约 1px;放大字号后用户连续两次报「文字偏上」。根因不是某个页面,
//      而是徽章几何长期靠各组件手写。本门禁止横排小徽章出现非 none 行高,并禁止
//      `leading-tight` 旧几何;正确出口是 <Badge size="md"> 或 h-* + leading-none + pt-px。
// 本地只读暂存 tsx(<1s),工具/文档提交 0 候选直接绿,不受 TOOL_ONLY 跳过影响。
// 跳过方法(紧急):HUSKY_SKIP_BADGE_VERTICAL_CENTER=1 git commit ...
if (process.env.HUSKY_SKIP_BADGE_VERTICAL_CENTER !== '1') {
  if (
    !run(
      '🔖 徽章文字垂直居中守门(flex 徽章禁止非 none 行高, 2026-12-15 立)...',
      'node scripts/check-badge-vertical-center.mjs --staged',
    )
  ) {
    console.error('❌ 徽章文字垂直居中守门失败,提交已阻止')
    console.error('   修复:模型行/菜单行徽章改用 <Badge size="md">;')
    console.error('        或 h-* + items-center + justify-center + leading-none + pt-px。')
    console.error('   自检: node scripts/check-badge-vertical-center.mjs --self-test')
    console.error('   紧急跳过:HUSKY_SKIP_BADGE_VERTICAL_CENTER=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(`⏭  徽章文字垂直居中守门(${skipCause('HUSKY_SKIP_BADGE_VERTICAL_CENTER')}, 跳过)`)
}

// ✂️ 中文截断文字顶部裁切守门(2026-12-31 李总定规,blocking,无应急跳过变量)
// 背景:侧栏「全部功能/我的公司/AI应用/社区」文字顶部被裁平。根因是 leading-none 把行高
//      压成 1(小于中文字形自然行盒),再叠加 truncate/overflow-hidden/line-clamp 后,
//      overflow 隐藏直接裁掉字顶。不是单组件问题,因此做全产品面源码硬门:
//      R1 同元素、R2 祖先继承、R3 类名常量(含跨文件)一律拦截;固定高度且无截断文字的
//      徽章/图标仍允许 leading-none。判据与回归测试共用 scripts/lib/text-glyph-clip-scan.mjs。
// 索引面判(与本次提交内容一致);全量由默认 HEAD 档与 web-prebuild 承担。
if (
  !run(
    '✂️ 中文截断文字顶部裁切守门(截断链路禁 leading-none, 2026-12-31 立)...',
    'node scripts/check-text-glyph-clip.mjs --staged',
  )
) {
  console.error('❌ 中文截断文字顶部裁切守门失败,提交已阻止')
  console.error('   修复:移除截断元素及其祖先/共享基类上的 leading-none,让 text-* 自带行高生效')
  console.error('   自检:node scripts/check-text-glyph-clip.mjs --self-test')
  process.exit(1)
}

// 📐 控件长宽比守门(2026-12-31 李总定规,blocking,无应急跳过变量)
// 背景:页签/分段/宫格按钮只限定高度档仍会出现 123×32 这类矮胖按钮;统一要求
//      「上下窄、左右宽」、宽度不设上限,按钮/页签最小高宽比 1:2.5(宽÷高≤2.5),
//      整行通栏 CTA 与输入框例外。判据与回归测试共用 scripts/check-control-aspect.mjs。
// 索引面判(与本次提交内容一致,存量违规只拦新增/扩大);全量由 guardian 365 与
// web-prebuild / push-gate-check 接收端承担。工具/文档提交 0 候选直接绿。
if (
  !run(
    '📐 控件长宽比守门(按钮/页签最小高宽比 1:2.5, 2026-12-31 李总定规)...',
    'node scripts/check-control-aspect.mjs --staged',
  )
) {
  console.error('❌ 控件长宽比守门失败,提交已阻止')
  console.error('   修复:按钮/页签改用 size 档位或加高 min-h-*,多列网格减列/加宽容器;')
  console.error('         整行通栏 CTA/输入框例外;规范 docs/UI_GUIDELINES.md §16')
  console.error('   自检:node scripts/check-control-aspect.mjs --self-test')
  console.error('   本门无跳过变量,修完再提交')
  process.exit(1)
}

// 🧭 AI 面板底栏不换行不变量守门(2027-01-01 李总「彻底根治 杜绝再发生」,blocking,无跳过变量)
// 立因:底栏修复被另一条线用旧快照整文件写回 apps/web/app/globals.css 冲成 flex-wrap:wrap,
//      线上与桌面端复发「模型选择栏那行篡位」。整文件重写对"丢了几条规则"是盲的,所以按索引面
//      终态逐条核对:.ai-input-toolbar-right/.ai-input-toolbar-actions 必须 nowrap,唯一可压缩项
//      = 模型触发钮(:has(.model-selector-text) flex-shrink:1),固定锚点 flex-shrink:0。
// 判据单源:scripts/lib/toolbar-nowrap-guard.mjs;推送中继与生产构建前同源复核。
if (
  !run(
    '🧭 AI 面板底栏不换行不变量守门(模型选择栏那行禁止换行, 2027-01-01 立)...',
    'node scripts/check-toolbar-nowrap.mjs --staged',
  )
) {
  console.error('❌ AI 面板底栏不换行不变量守门失败,提交已阻止')
  console.error(
    '   修复:以最新 HEAD 的 apps/web/app/globals.css 为底,保留 .ai-input-toolbar-right /',
  )
  console.error(
    '         .ai-input-toolbar-actions 的 flex-wrap:nowrap 与 :has(.model-selector-text) flex-shrink:1;',
  )
  console.error('         勿把改前的旧底稿整文件写回')
  console.error('   自检:node scripts/check-toolbar-nowrap.mjs --self-test')
  process.exit(1)
}

// 🔲 面板族网格列数守门(2026-12-15 立,blocking)
// 背景:模型中心族常驻右侧工作区面板(实测 ≈320–480px),但网格列数长期按视口断点写。
//      视口 1280 被断点判成「很宽」⇒ 440px 面板里排 3~4 列 ⇒ 每列 130px,
//      「官方价/实付价/输出价」竖排单字、「模型总数」截成「模…」、6 张资讯卡标题全断。
// 本地只读扫 3 个目录(<1s),与提交内容无关也绿。
// 跳过方法(紧急):HUSKY_SKIP_PANEL_GRID_WIDTH=1 git commit ...
if (process.env.HUSKY_SKIP_PANEL_GRID_WIDTH !== '1') {
  if (
    !run(
      '🔲 面板族网格列数守门(按容器宽度而非视口, 2026-12-15 立)...',
      'node scripts/check-panel-grid-width.mjs',
    )
  ) {
    console.error('❌ 面板族网格列数守门失败,提交已阻止')
    console.error(
      '   修复:grid-cols-[repeat(auto-fit,minmax(min(100%,Npx),1fr))];卡片 260、统计与资讯 150',
    )
    console.error('   自检:node scripts/check-panel-grid-width.mjs --self-test --list')
    console.error('   紧急跳过:HUSKY_SKIP_PANEL_GRID_WIDTH=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(`⏭  面板族网格列数守门(${skipCause('HUSKY_SKIP_PANEL_GRID_WIDTH')}, 跳过)`)
}

// 🏷  模型行展示名单一源守门(2026-12-15 立,blocking)
// 背景:选择器曾把上游代号(dmodel/kmodel_latest)、路由档位(auto/balanced-model)、
//      平台前缀(sn-glm-5-3)原样甩给用户。单测钉不住「有人把调用改回 m.id」,这里判结构。
// 本地只读 3 个文件(<1s)。
// 跳过方法(紧急):HUSKY_SKIP_MODEL_ROW_DISPLAY_NAME=1 git commit ...
if (process.env.HUSKY_SKIP_MODEL_ROW_DISPLAY_NAME !== '1') {
  if (
    !run(
      '🏷  模型行展示名单一源守门(代号/档位必须走中文标签, 2026-12-15 立)...',
      'node scripts/check-model-row-display-name.mjs',
    )
  ) {
    console.error('❌ 模型行展示名单一源守门失败,提交已阻止')
    console.error(
      '   修复:展示名必须走 modelRowLabelOf / internalCodenameLabelOf / routeModeLabelOf,并传 provider',
    )
    console.error('   自检:node scripts/check-model-row-display-name.mjs --self-test')
    console.error('   紧急跳过:HUSKY_SKIP_MODEL_ROW_DISPLAY_NAME=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(`⏭  模型行展示名单一源守门(${skipCause('HUSKY_SKIP_MODEL_ROW_DISPLAY_NAME')}, 跳过)`)
}

// 🧭 toggle 图标语义守门(2026-11-21 立,blocking)
// 背景:常驻开关(aria-pressed + 高亮)的真值态画了"解除型"图标(PinOff/EyeOff…),
//      视觉上与开启态正好相反 —— 用户实报「桌面端窗口置顶按钮逻辑正好相反」。
//      面板已改为状态式,并抽了唯一实现 <PinToggleIcon>;本门守住不再写反。
//      判据窄到"按不住"可机械判定的三条件(menu 项/带文字/关闭态族全部不判)。
// 本地只读暂存 tsx(<1s),工具/文档提交 0 候选直接绿,不受 TOOL_ONLY 跳过影响。
// 跳过方法(紧急):HUSKY_SKIP_TOGGLE_ICON_SEMANTICS=1 git commit ...
if (process.env.HUSKY_SKIP_TOGGLE_ICON_SEMANTICS !== '1') {
  if (
    !run(
      '🧭 toggle 图标语义守门(常驻开关必须画状态, 2026-11-21 立)...',
      'node scripts/check-toggle-icon-semantics.mjs --staged',
    )
  ) {
    console.error('❌ toggle 图标语义守门失败,提交已阻止')
    console.error('   修复:真值支改用开启态图标({pressed ? <Pin/> : <PinOff/>}),')
    console.error(
      '        或复用 @/components/common/pin-toggle-icon 的 <PinToggleIcon pressed={...}/>',
    )
    console.error('   不提供行内豁免:旧 toggle-icon-exempt 标记出现即判红')
    console.error('   自检: node scripts/check-toggle-icon-semantics.mjs --self-test')
    console.error('   紧急跳过:HUSKY_SKIP_TOGGLE_ICON_SEMANTICS=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(`⏭  toggle 图标语义守门(${skipCause('HUSKY_SKIP_TOGGLE_ICON_SEMANTICS')}, 跳过)`)
}

// 🔑 凭据前缀一致性守门(2026-09-13 立,blocking)
// 背景:IHUI 对外 API 的 Bearer 只能用公开标识 `ihui_xxx`;`sk_xxx`(secret)只走 X-Api-Secret 头。
//      2026-09-13 生产实测确认 `Bearer sk_...` 必 401,而当时 8 个 UI 页面/文档把 Bearer 写成
//      `sk-xxx`,新用户照抄文档接入必然失败。本守门防止回潮。
// 跳过方法(紧急):HUSKY_SKIP_CREDENTIAL_PREFIX_GUARD=1 git commit ...
if (!TOOL_ONLY && process.env.HUSKY_SKIP_CREDENTIAL_PREFIX_GUARD !== '1') {
  if (
    !run(
      '🔑 凭据前缀一致性守门(Bearer 只能用 ihui_xxx, 2026-09-13 立)...',
      'node scripts/check-api-credential-prefix.mjs --staged',
    )
  ) {
    console.error('❌ 凭据前缀一致性守门失败,提交已阻止')
    console.error('   修复:Authorization: Bearer 一律 ihui_xxx;sk_xxx 仅用于 X-Api-Secret')
    console.error('   权威说明:docs/developer/getting-started/authentication.md')
    console.error('   紧急跳过:HUSKY_SKIP_CREDENTIAL_PREFIX_GUARD=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(`⏭  凭据前缀一致性守门(${skipCause('HUSKY_SKIP_CREDENTIAL_PREFIX_GUARD')}, 跳过)`)
}

// 🐧 PowerShell 版本声明守门(2026-09-15 立,blocking)
// 背景:项目内 .ps1 必须首行 `#requires -Version 7`,强制 pwsh 7+,
//      弃用 EOL 的 Windows PowerShell 5.1(编码/解析已知 bug)。
//      全仓已于 2026-09-15 清零(隔离归档已排除);staged 模式守住新增/修改。
// 跳过方法(紧急):HUSKY_SKIP_PWSH_VERSION_GUARD=1 git commit ...
if (process.env.HUSKY_SKIP_PWSH_VERSION_GUARD !== '1') {
  if (
    !run(
      '🐧 PowerShell 版本声明守门(.ps1 必须 #requires -Version 7)...',
      'node scripts/check-pwsh-version.mjs --staged',
    )
  ) {
    console.error('❌ PowerShell 版本声明守门失败,提交已阻止')
    console.error('   修复:每个 .ps1 首行加 #requires -Version 7')
    console.error('   紧急跳过:HUSKY_SKIP_PWSH_VERSION_GUARD=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(`⏭  PowerShell 版本声明守门(${skipCause('HUSKY_SKIP_PWSH_VERSION_GUARD')}, 跳过)`)
}

// 🔌 Agent Engine 协议 parity 守门(2026-09-18 立,blocking)
// 背景:P2-③ JSON-RPC 编排引擎的方法名/通知名/错误码同时存在于三处 —— 引擎 handler 表
//      (apps/ai-service/app/services/agent_engine.py)+ TS 编程编排层(packages/sdk/src/
//      agent-engine.ts)+ Python 编程编排层(packages/sdk/python/ihui_ai/agent_engine.py)。
//      单边改名会让第三方调用方到运行时才炸,故三方静态对齐后才允许提交。
// 跳过方法(紧急):HUSKY_SKIP_AGENT_ENGINE_PARITY=1 git commit ...
if (!TOOL_ONLY && process.env.HUSKY_SKIP_AGENT_ENGINE_PARITY !== '1') {
  if (
    !run(
      '🔌 Agent Engine 协议 parity 守门(引擎 handler 表 ↔ TS ↔ Python)...',
      'node scripts/check-agent-engine-parity.mjs --quiet --staged',
    )
  ) {
    console.error('❌ Agent Engine 协议 parity 守门失败,提交已阻止')
    console.error('   修复:三方同步改动 engine handler 表 / TS 常量 / Python 常量')
    console.error('   紧急跳过:HUSKY_SKIP_AGENT_ENGINE_PARITY=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(
    `⏭  Agent Engine 协议 parity 守门(${skipCause('HUSKY_SKIP_AGENT_ENGINE_PARITY')}, 跳过)`,
  )
}

// 🔧 工具注册表完整性守门(2026-09-26 立,blocking;V3 #49)
// 背景:ai-service 的 fs 类工具有两个相交但不等的**可达面** —— 本地注册面
//      (mcp_server._TOOL_HANDLERS)与浏览器委托面(apps/web workspace-tool-executor.ts,
//      仅当请求带 workspace_context 时可用)。`apply_patch` / `create_file` /
//      `delete_file` / `move_file` 只在后者存在,桌面端/本地工作区下调它们会走到
//      _mcp.call_tool 拿到模糊的「未知工具」,模型只能原地重试到迭代打满。
//      切面(_DELEGATE_ONLY_TOOLS / _TOOL_ALIASES / _FS_DEPENDENT_TOOLS)任何一侧
//      单边改名前 llm.py 与三个事实源必须对得上,否则漂移在提交时即被拦下。
// 跳过方法(紧急):HUSKY_SKIP_TOOL_REGISTRY_INTEGRITY=1 git commit ...
if (!TOOL_ONLY && process.env.HUSKY_SKIP_TOOL_REGISTRY_INTEGRITY !== '1') {
  if (
    !run(
      '🔧 工具注册表完整性守门(工具可达面 ↔ 本地注册表 ↔ 前端委托实现)...',
      'node scripts/check-tool-registry-integrity.mjs --quiet --staged',
    )
  ) {
    console.error('❌ 工具注册表完整性守门失败,提交已阻止')
    console.error('   修复:三面对齐 —— llm.py 的 _FS_DEPENDENT_TOOLS / _DELEGATE_ONLY_TOOLS /')
    console.error(
      '        _TOOL_ALIASES ↔ mcp_server._TOOL_HANDLERS ↔ workspace-tool-executor.ts 的 case',
    )
    console.error('   自检: node scripts/check-tool-registry-integrity.mjs --self-test')
    console.error('   紧急跳过:HUSKY_SKIP_TOOL_REGISTRY_INTEGRITY=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(`⏭  工具注册表完整性守门(${skipCause('HUSKY_SKIP_TOOL_REGISTRY_INTEGRITY')}, 跳过)`)
}

// 📋 能力矩阵对账守门(2026-09-26 立,blocking;V3 #57)
// 背景:ai-service 存在 76 个 feature env(开关/灰度/门控三类),散落各处且多数默认关
//      ——之前没人能一句话说清「生产上哪些能力是关的」。capability_matrix.py 是台账
//      单一事实源;本门断言代码库新增的默认关 env 必须登记进台账(漏登即红),
//      防止「移植完成但线上从不跑」的能力再次无感堆积。
// 跳过方法(紧急):HUSKY_SKIP_CAPABILITY_MATRIX=1 git commit ...
// 判定面(2026-09-28 收口):批外 blocking,旧形态把 apps/ai-service/app 下全部 .py 按**磁盘**读
//   ⇒ 别人一个未暂存、还没登记进台账的默认关 env 就把无关提交钉红(§12e/§12f)。
//   `--staged` ⇒ 清单与内容同面同轮取自索引 blob;取不到 ⇒ exit 2「未判定」,不回退磁盘。
if (!TOOL_ONLY && process.env.HUSKY_SKIP_CAPABILITY_MATRIX !== '1') {
  if (
    !run(
      '📋 能力矩阵对账守门(默认关 env 必须登记台账;判定面=索引 blob)...',
      'node scripts/check-capability-matrix.mjs --quiet --staged',
    )
  ) {
    console.error('❌ 能力矩阵对账守门失败,提交已阻止')
    console.error(
      '   修复:在 apps/ai-service/app/core/capability_matrix.py 补登记(含 category/reason),',
    )
    console.error('   或该 env 本不该默认关 —— 改默认值前先查有没有灰度体系与钉住它的测试')
    console.error('   紧急跳过:HUSKY_SKIP_CAPABILITY_MATRIX=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(`⏭  能力矩阵对账守门(${skipCause('HUSKY_SKIP_CAPABILITY_MATRIX')}, 跳过)`)
}

// 🖥️ 桌面端事件链路接线守门(2026-09-22 立,blocking)
// 背景:用户反馈"托盘右键菜单『切换主题』/『打开设置』点击没任何反应"。根因是三层事件链
//      的第 3 层断裂 —— Rust emit → use-desktop.ts 转 CustomEvent → **无任何 addEventListener
//      消费方**,dispatch 成功但零副作用;Rust 侧 `let _ = window.emit(...)` 又吞掉返回值,
//      日志查不到,只能肉眼 diff 三层源码。同类问题还命中了系统级快捷键 Ctrl+Shift+S。
//      本守门把「Rust emit ⊆ 桥接 listen ⊆ 桥接 case ⊆ 前端消费方」升级为强制门禁,
//      任一层断裂即阻断,防止"点了没反应"再次静默上线。
// 跳过方法(紧急):HUSKY_SKIP_DESKTOP_EVENT_WIRING=1 git commit ...
if (!TOOL_ONLY && process.env.HUSKY_SKIP_DESKTOP_EVENT_WIRING !== '1') {
  if (
    !run(
      '🖥️ 桌面端事件链路接线守门(Rust emit → 桥接 → 前端消费方, 2026-09-22 立)...',
      // 必须带 --staged:本门不走 guardian-runner,拿不到它统一追加的面旗。
      // 不带时它判的是 HEAD blob ⇒ 提交链上审的是**上一提交态**,本次刚改的接线看不见。
      'node scripts/check-desktop-event-wiring.mjs --staged',
    )
  ) {
    console.error('❌ 桌面端事件链路接线守门失败,提交已阻止')
    console.error(
      '   修复:补齐缺失的一层接线 —— 最常见是 CustomEvent 派发了但没有 addEventListener 消费方',
    )
    console.error('   紧急跳过:HUSKY_SKIP_DESKTOP_EVENT_WIRING=1 git commit ...')
    process.exit(1)
  }
} else {
  console.log(`⏭  桌面端事件链路接线守门(${skipCause('HUSKY_SKIP_DESKTOP_EVENT_WIRING')}, 跳过)`)
}

// 0z. 终局字节闸(2026-11-22 立)──────────────────────────────────────────
// 0d 跑在钩子最前,而中间各段(派生 token 块、README 数字、生成物同步)可能**再次 git add**;
// 只在最前判会漏掉"钩子自己刚收进来的大文件"。这里在退出前再量一次索引,失败即阻止提交。
if (!process.env.HUSKY_SKIP_FILE_SIZE) {
  try {
    execSync('node scripts/check-file-size.mjs --staged', {
      stdio: 'inherit',
      cwd: process.cwd(),
      windowsHide: true,
    })
  } catch {
    console.error(
      '❌ Pre-commit 终局字节守门失败:钩子运行期间又有 >2MB 新增/单批 >50MB 进了索引。' +
        '把生成物移出暂存面,或按 .gitignore/Release 资产处置后重试。',
    )
    process.exit(1)
  }
}

console.log('✅ Pre-commit 检查通过')
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
