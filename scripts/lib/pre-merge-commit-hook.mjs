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
 * 冲突未解决时 git 根本不会走到这里（那一步由 pre-commit 那 486 道门管）。
 *
 * 判：索引树 + 两个 parent 造一枚临时提交（commit-tree，**不动任何 ref、不动索引、不动工作树**），
 * 交给 `check-stale-baseline-sentinel.mjs --commit <tmp> --push-gate`。临时提交落成悬空对象，
 * gc 自清，不会进任何分支。
 *
 * 失效方向（AGENTS §0.10）：取不到树 / MERGE_HEAD 为空 / commit-tree 失败 / 哨兵 exit 2
 * 一律 exit 1 —— 宁可多要一次定向说明，也不多放一次跳门。
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const root = process.cwd()
const gitDir = join(root, '.git')

function run(args, input) {
  return spawnSync('git', args, {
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

// 不是 merge 上下文 ⇒ 无事可做（正常 commit 走 pre-commit 那一整条链）
if (!existsSync(join(gitDir, 'MERGE_HEAD'))) process.exit(0)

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

const parents = readFileSync(join(gitDir, 'MERGE_HEAD'), 'utf8')
  .trim()
  .split('\n')
  .map((s) => s.trim())
  .filter(Boolean)
if (!parents.length) {
  console.error('❌ [pre-merge-commit] MERGE_HEAD 为空 ⇒ 未判定,拒绝本次 merge')
  process.exit(1)
}

const mk = run(
  ['commit-tree', tree, '-p', 'HEAD', ...parents.flatMap((p) => ['-p', p])],
  'pre-merge-commit probe (dangling, not on any ref)\n',
)
const tmp = (mk.stdout || '').trim()
if (mk.status !== 0 || !/^[0-9a-f]{40}$/.test(tmp)) {
  console.error('❌ [pre-merge-commit] commit-tree 造不出临时提交 ⇒ 未判定,拒绝本次 merge')
  if (mk.stderr) console.error(firstLine(mk.stderr))
  process.exit(1)
}

const probe = spawnSync(
  process.execPath,
  ['scripts/check-stale-baseline-sentinel.mjs', '--commit', tmp, '--push-gate'],
  { cwd: root, encoding: 'utf8', windowsHide: true, timeout: 300_000 },
)
if (probe.stdout) process.stdout.write(probe.stdout)
if (probe.stderr) process.stderr.write(probe.stderr)

if (probe.status === 0) {
  console.log('✅ [pre-merge-commit] 合并面零整份回退,放行')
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
