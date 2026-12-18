#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 合并提交闸（pre-merge-commit，2026-12-04 立）
 *
 * 立因（实测，不是推演）：`scripts/git-sync-converge.mjs` 自带 `assertNoSilentRevert` 守门，
 * 但它走 `merge-tree + commit-tree + update-ref`，**不跑任何 git 钩子**；而手工 `git merge`
 * 又完全绕开那道闸。2026-12-04 的 007692cae 就是一枚手工 merge：58 个 web 文件整份退回
 * be66914352，而 post-commit 只报警（`--alarm` 不失败）、pre-push 才硬拦 —— 等推的时候
 * 历史已经脏了，区间模式永久红、整条推送链停摆。
 *
 * 面：pre-merge-commit（git 2.24+）。自动合并成功、创建 merge 提交之前跑，退出非 0 即拒绝。
 *
 * 为什么必须挂在这个面上（2026-12-04 临时仓实测，不是推演）：
 *   git merge 自动合并成功 → 跑 pre-merge-commit + commit-msg，**pre-commit 与 post-commit 一个都不跑**
 *   普通 git commit        → 跑 pre-commit + commit-msg + post-commit
 * 也就是说 `.husky/pre-commit` 那条 486 道门的链、以及 post-commit 里的哨兵报警，
 * 在**所有自动 merge 上都是空转的** —— 007692cae 那种"整份取一边"从入口到报警全程无人值守。
 *
 * 判（两道，都判"结果树 vs 历史"）：
 *   闸一 单文件级旧 blob 回写（门 298 `check-staged-downgrade.mjs`），射程收紧到"本次合并真正改到的路径"
 *        （IHUI_DECLARED_FILES），不拿别席的工作树残渣卡住本次合并。
 *   闸二 成批整份取一边的批量签名（`check-stale-baseline-sentinel.mjs --push-gate`，阈值 10）。
 * 两道都用临时提交（commit-tree，**不动任何 ref、不动索引、不动工作树**）作为被审面，落成悬空对象，
 * gc 自清，不会进任何分支。
 *
 * 失效方向（AGENTS §0.10）：取不到树 / MERGE_HEAD 为空 / commit-tree 失败 / 任一门 exit 2
 * 一律 exit 1 —— 宁可多要一次定向说明，也不多放一次跳门。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const root = (() => {
  // 不依赖 process.cwd():git 目前把钩子 cwd 设在 worktree 根,但那是实现细节。
  // 用 rev-parse 问仓库自己,子目录/裸仓/符号链接三种形态都指得准。
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    windowsHide: true,
    timeout: 30_000,
  })
  const top = (r.stdout || '').trim()
  return r.status === 0 && top ? top : process.cwd()
})()
const gitDir = (() => {
  const r = spawnSync('git', ['rev-parse', '--git-dir'], {
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    windowsHide: true,
    timeout: 30_000,
  })
  const d = (r.stdout || '').trim()
  return d ? (d.startsWith('.') ? join(root, d) : d) : join(root, '.git')
})()

function run(args, input) {
  return spawnSync('git', args, {
    stdio: ['pipe', 'pipe', 'pipe'],
    cwd: root,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 120_000,
    input,
  })
}

function firstLine(e) {
  return String(e || '').trim().split('\n')[0]
}

// 2026-12-04 补:所有"把别处内容整份搬进当前树"的入口,git 留的标记各不相同 ——
// 实测(临时仓,七种场景各造一遍):
//   git merge 冲突后          → MERGE_HEAD + MERGE_MSG
//   git merge --squash 后     → 只有 SQUASH_MSG(MERGE_HEAD 不存在)
//   git cherry-pick 冲突后    → CHERRY_PICK_HEAD + MERGE_MSG
//   git rebase 冲突后         → REBASE_HEAD + rebase-merge/ + MERGE_MSG
//   git am 冲突后             → 只有 rebase-apply/(连 REBASE_HEAD 都没有)
//   git stash pop 冲突后      → 一个标记都没有(结构性无法在此判,交 pre-push 区间哨兵)
//   git revert 成功后         → 无标记
// 只认 MERGE_HEAD 时,后四条入口都是直接 exit 0 放行 —— 那正是本闸要拦的
// "整份取一边",漏在入口识别上而不是判据上。
const isMerge = existsSync(join(gitDir, 'MERGE_HEAD'))
const isCherryPick = existsSync(join(gitDir, 'CHERRY_PICK_HEAD'))
const isSquash = existsSync(join(gitDir, 'SQUASH_MSG'))
const isRebase = existsSync(join(gitDir, 'REBASE_HEAD'))
const isRebaseDir =
  existsSync(join(gitDir, 'rebase-merge')) || existsSync(join(gitDir, 'rebase-apply'))

if (!isMerge && !isCherryPick && !isSquash && !isRebase && !isRebaseDir) process.exit(0)

// revert 上下文与哨兵同口径放行：那本来就是"取历史内容"的语义
if (existsSync(join(gitDir, 'REVERT_HEAD'))) {
  console.log('✅ [pre-merge-commit] revert 上下文,放行')
  process.exit(0)
}

const treeRes = run(['write-tree'])
const tree = (treeRes.stdout || '').trim()
if (treeRes.status !== 0 || !/^[0-9a-f]{40}$/.test(tree)) {
  console.error('❌ [pre-merge-commit] write-tree 取不到合并树 ⇒ 未判定,拒绝本次 merge')
  if (treeRes.stderr) console.error(firstLine(treeRes.stderr))
  process.exit(1)
}

// only merge 才有额外 parent;cherry-pick / squash 的结果都是单 parent(HEAD)的普通提交,
// 多塞一个 parent 会把普通提交变成 merge 提交,判据面就从"这次改动"漂成"两树之并"。
let extraParents = []
if (isMerge) {
  extraParents = readFileSync(join(gitDir, 'MERGE_HEAD'), 'utf8')
    .trim()
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
  if (!extraParents.length) {
    console.error('❌ [pre-merge-commit] MERGE_HEAD 为空 ⇒ 未判定,拒绝本次 merge')
    process.exit(1)
  }
}

const mk = run(
  ['commit-tree', tree, '-p', 'HEAD', ...extraParents.flatMap((p) => ['-p', p])],
  'pre-merge-commit probe (dangling, not on any ref)\n',
)
const tmp = (mk.stdout || '').trim()
if (mk.status !== 0 || !/^[0-9a-f]{40}$/.test(tmp)) {
  console.error('❌ [pre-merge-commit] commit-tree 造不出临时提交 ⇒ 未判定,拒绝本次 merge')
  if (mk.stderr) console.error(firstLine(mk.stderr))
  process.exit(1)
}

const SENTINEL = join(root, 'scripts', 'check-stale-baseline-sentinel.mjs')
const DOWNGRADE = join(root, 'scripts', 'check-staged-downgrade.mjs')
for (const [label, p] of [
  ['check-stale-baseline-sentinel.mjs', SENTINEL],
  ['check-staged-downgrade.mjs', DOWNGRADE],
]) {
  // 没有判据脚本 = 没判过,不是"判过且干净"。给可读的原因,不要抛 Node 崩溃栈。
  if (!existsSync(p)) {
    console.error(`❌ [pre-merge-commit] 找不到判据脚本 scripts/${label}`)
    console.error('   ⇒ 未判定,拒绝本次合并。请先确认 scripts/ 目录完整(不要在裸仓/裁剪树里合并)。')
    process.exit(1)
  }
}

function runGate(scriptPath, args, extraEnv) {
  return spawnSync(process.execPath, [scriptPath, ...args], {
    cwd: root,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 300_000,
    env: extraEnv ? { ...process.env, ...extraEnv } : process.env,
  })
}

// 闸一:单文件级「旧 blob 回写」(门 298)。运行面必须是本票声明集 —— 共享工作树里
// 别席的未提交残渣不该卡住本次合并(那正是 §12e 的"与本次无关的红门")。
// 声明集 = 本次合并真正改动到的路径,由临时提交与 HEAD 现算。
const changedRes = run(['diff-tree', '-r', '--name-only', '-z', 'HEAD', tmp])
if (changedRes.status !== 0) {
  console.error('❌ [pre-merge-commit] 取不到本次合并改动的文件清单 ⇒ 未判定,拒绝本次 merge')
  if (changedRes.stderr) console.error(firstLine(changedRes.stderr))
  process.exit(1)
}
const changed = (changedRes.stdout || '').split('\0').filter(Boolean)
if (changed.length) {
  const dg = runGate(DOWNGRADE, [], { IHUI_DECLARED_FILES: changed.join('\n') })
  if (dg.stdout) process.stdout.write(dg.stdout)
  if (dg.stderr) process.stderr.write(dg.stderr)
  if (dg.status === 1) {
    console.error('❌ [pre-merge-commit] 本次合并把上述文件整份退回旧版 —— merge 已拒绝')
    console.error('   出路:按 HEAD 面回植后重新合并;确属有意回退 ⇒ 走 git revert,或在提交信息写 intentional-revert:')
    process.exit(1)
  }
  if (dg.status !== 0) {
    console.error(`❌ [pre-merge-commit] 单文件回退门未判定(exit ${dg.status ?? 'null'}) ⇒ 拒绝本次 merge`)
    process.exit(1)
  }
}

// 闸二:成批「整份取一边」的批量签名(哨兵 push-gate 阈值 10)
const probe = runGate(SENTINEL, ['--commit', tmp, '--push-gate'])
if (probe.stdout) process.stdout.write(probe.stdout)
if (probe.stderr) process.stderr.write(probe.stderr)

if (probe.status === 0) {
  console.log('✅ [pre-merge-commit] 合并面零回退(单文件门 + 批量哨兵双绿),放行')
  process.exit(0)
}
if (probe.status === 1) {
  console.error('❌ [pre-merge-commit] 本次合并会把成批文件整份退回旧版 —— merge 已拒绝')
  console.error('   出路:① 按 HEAD 面回植后重新合并;② 确属有意回退 ⇒ 走 git revert,或在提交信息写 intentional-revert:')
  process.exit(1)
}
console.error(`❌ [pre-merge-commit] 哨兵未判定(exit ${probe.status ?? 'null'}) ⇒ 拒绝本次 merge`)
process.exit(1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
