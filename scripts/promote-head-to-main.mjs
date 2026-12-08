#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * promote-head-to-main.mjs —— 把「HEAD 所在分支的提交」推进 refs/heads/main(2026-12-08 立)
 *
 * ## 治什么(现读实测,不是假想)
 *
 * 本机主仓 D:\IHUI-AI 的工作区自 2026-12-07 22:53 起停在隔离分支
 * `wip/local-dirty-20261207-225357`,而整条自治环的落点是 main:
 *
 *   1. `auto-evolve` 用 `isolated-git.mjs` 落账 —— 该器明写「仍由 git 原生 git commit 落地」,
 *      即提交进 **HEAD 所在分支**(wip),不进 main;
 *   2. `git-push-guard.mjs` L289 `git symbolic-ref --short HEAD` → L1193 `git push origin <branch>`,
 *      推的是 **origin wip/...**,main 一动不动;
 *   3. `git-sync-converge.mjs` 拿 `--branch main` 时直接报
 *      「目标分支定夺失败(--branch main 与 HEAD 所在分支 wip/... 不一致 —— 本器只推进 HEAD 所在支)」
 *      然后**零副作用退出**,连合并都不做;
 *   4. `push-dual.mjs`(2026-12-08 已修判据)只核对 main/origin/gitee 三方 —— 三方本来一致,
 *      于是报 `same-sha` 通过。
 *
 * 四条全对不上 ⇒ 自治环每轮「整环成功」,却一个提交都没进 main、没上过线。
 * 这就是「大量工作没做」的物理机制。
 *
 * ## 怎么治
 *
 * 只做一件事:在不触碰工作区的前提下,把 HEAD 的提交推进 refs/heads/main。
 *   - HEAD == main            → aligned,什么也不做
 *   - main 是 HEAD 的祖先      → fast-forward(update-ref main ← HEAD,带 CAS)
 *   - HEAD 是 main 的祖先      → head-behind(head 没有新东西,什么也不做)
 *   - 双向都不是祖先(分叉)      → `git merge-tree --write-tree HEAD main` 索引层建树
 *                                → `git commit-tree` 造合并提交
 *                                → `update-ref refs/heads/main <new> <old>`(CAS)
 *
 * **绝不碰工作区、绝不碰共享索引**:merge-tree/commit-tree 都在对象层完成,
 * update-ref 只动 ref。工作区里那些未入仓的在飞改动一个字节都不会被读成写面。
 * 冲突时 **fail-closed**:merge-tree 非 0 就 exit 1,不落任何 ref。
 *
 * ## 用法
 *   node scripts/promote-head-to-main.mjs [--dry-run] [--json] [--self-test]
 *   exit 0 = 已推进/无需推进    exit 1 = 冲突或 CAS 失败(什么都没改,可转人工)
 *   exit 2 = 未判定(git 读不到)
 */
import { execFileSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ARGS = process.argv.slice(2)
const DRY = ARGS.includes('--dry-run')
const JSON_OUT = ARGS.includes('--json')
const SELF_TEST = ARGS.includes('--self-test')

function git(args, { allowFail = false, timeoutMs = 300_000 } = {}) {
  try {
    const r = execFileSync('git', args, {
      cwd: ROOT,
      encoding: 'utf8',
      windowsHide: true,
      timeout: timeoutMs,
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    return { status: 0, stdout: String(r ?? '').trim(), stderr: '' }
  } catch (e) {
    const status = typeof e?.status === 'number' ? e.status : 1
    const stdout = String(e?.stdout ?? '').trim()
    const stderr = String(e?.stderr ?? e?.message ?? '').trim()
    if (!allowFail) return { status, stdout, stderr }
    return { status, stdout, stderr }
  }
}

function revParse(ref) {
  const r = git(['rev-parse', '--verify', ref], { allowFail: true })
  const sha = r.stdout.trim()
  return r.status === 0 && /^[0-9a-f]{40}$/.test(sha) ? sha : null
}

function isAncestor(maybeAncestor, descendant) {
  const r = git(['merge-base', '--is-ancestor', maybeAncestor, descendant], { allowFail: true })
  return r.status === 0
}

function short(sha) {
  return sha ? sha.slice(0, 12) : 'null'
}

function say(rec) {
  if (JSON_OUT) {
    process.stdout.write(`${JSON.stringify(rec, null, 2)}\n`)
  } else {
    for (const [k, v] of Object.entries(rec)) process.stdout.write(`  ${k} = ${v}\n`)
  }
}

/** 纯判据:给结论不给模糊地带。被 --self-test 锁住。 */
export function decidePromote({ head, main, mainIsAncestor, headIsAncestor }) {
  if (!head || !main) return 'undetermined'
  if (head === main) return 'aligned'
  if (mainIsAncestor) return 'fast-forward' // main 是 HEAD 祖先 ⇒ main 可直推到 HEAD
  if (headIsAncestor) return 'head-behind' // HEAD 是 main 祖先 ⇒ HEAD 无新提交
  return 'merge' // 分叉 ⇒ 索引层合并
}

function mainFlow() {
  const head = revParse('HEAD')
  const main = revParse('refs/heads/main')
  if (!head || !main) {
    say({ ok: false, code: 'undetermined', head: short(head), main: short(main) })
    return 2
  }

  const decision = decidePromote({
    head,
    main,
    mainIsAncestor: isAncestor(main, head),
    headIsAncestor: isAncestor(head, main),
  })

  if (decision === 'undetermined') {
    say({ ok: false, code: 'undetermined', head: short(head), main: short(main) })
    return 2
  }
  if (decision === 'aligned' || decision === 'head-behind') {
    say({ ok: true, code: decision, head: short(head), main: short(main), action: 'none' })
    return 0
  }

  if (decision === 'fast-forward') {
    if (DRY) {
      say({ ok: true, code: 'fast-forward', dryRun: true, from: short(main), to: short(head) })
      return 0
    }
    const r = git(['update-ref', 'refs/heads/main', head, main], { allowFail: true })
    if (r.status !== 0) {
      say({ ok: false, code: 'cas-failed', from: short(main), to: short(head), detail: r.stderr.slice(0, 400) })
      return 1
    }
    say({ ok: true, code: 'fast-forward', from: short(main), to: short(head) })
    return 0
  }

  // 分叉:索引层合并。冲突即停,绝不落 ref。
  const mt = git(['merge-tree', '--write-tree', 'HEAD', 'refs/heads/main'], { allowFail: true })
  if (mt.status !== 0) {
    say({
      ok: false,
      code: 'conflict',
      head: short(head),
      main: short(main),
      detail: `${mt.stdout}\n${mt.stderr}`.trim().slice(0, 800),
      note: 'merge-tree 判冲突 ⇒ fail-closed,未改动任何 ref/工作区文件',
    })
    return 1
  }
  const tree = mt.stdout.split('\n')[0].trim()
  if (!/^[0-9a-f]{40,64}$/.test(tree)) {
    say({ ok: false, code: 'merge-tree-unparsed', detail: mt.stdout.slice(0, 400) })
    return 1
  }

  if (DRY) {
    say({ ok: true, code: 'merge', dryRun: true, from: short(main), head: short(head), tree: tree.slice(0, 12) })
    return 0
  }

  const msg =
    `merge(autonomy): 把 ${short(head)} 的自治提交并入 main(索引层合并,不触碰工作区)\n\n` +
    `由 promote-head-to-main.mjs 生成。HEAD 当时不在 main 分支(工作区停在 wip 隔离分支),\n` +
    `而 isolated-git.mjs 的提交语义恒为 HEAD 所在支,故先索引层并入 main 再由推送门推送。`
  const ct = git(['commit-tree', tree, '-p', 'HEAD', '-p', 'refs/heads/main', '-m', msg], { allowFail: true })
  const commit = ct.stdout.trim()
  if (ct.status !== 0 || !/^[0-9a-f]{40,64}$/.test(commit)) {
    say({ ok: false, code: 'commit-tree-failed', detail: ct.stderr.slice(0, 400) })
    return 1
  }

  const up = git(['update-ref', 'refs/heads/main', commit, main], { allowFail: true })
  if (up.status !== 0) {
    say({ ok: false, code: 'cas-failed', detail: up.stderr.slice(0, 400), commit: short(commit) })
    return 1
  }
  say({ ok: true, code: 'merge', from: short(main), head: short(head), to: short(commit) })
  return 0
}

function selfTest() {
  const cases = [
    [{ head: 'a', main: 'a', mainIsAncestor: false, headIsAncestor: false }, 'aligned'],
    [{ head: 'a', main: null, mainIsAncestor: false, headIsAncestor: false }, 'undetermined'],
    [{ head: 'a', main: 'b', mainIsAncestor: true, headIsAncestor: false }, 'fast-forward'],
    [{ head: 'a', main: 'b', mainIsAncestor: false, headIsAncestor: true }, 'head-behind'],
    [{ head: 'a', main: 'b', mainIsAncestor: false, headIsAncestor: false }, 'merge'],
  ]
  let pass = 0
  let fail = 0
  for (const [input, expect] of cases) {
    const got = decidePromote(input)
    if (got === expect) {
      pass += 1
      console.log(`  ok   decidePromote(${JSON.stringify(input)}) = ${got}`)
    } else {
      fail += 1
      console.log(`  FAIL decidePromote(${JSON.stringify(input)}) = ${got}，期望 ${expect}`)
    }
  }
  console.log(`\n  promote self-test: ${pass} 通过 / ${fail} 失败`)
  return fail === 0 ? 0 : 1
}

if (SELF_TEST) {
  process.exit(selfTest())
} else {
  process.exit(mainFlow())
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
