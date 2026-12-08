#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 守门 339 · wip 快照整批并入 main 的覆盖检测（2026-12-08 立）
 *
 * 背景：远端保存着 `salvage/<线>-wip-<日期>` 一类快照分支（如
 * `origin/salvage/main-wip-20261202`）。它们是**旧 main 的整份快照**，与当前 main
 * 的 merge-base 往往落后数千个提交（main-wip-20261202 现读：分叉点落后 2407 个提交，
 * 快照侧只有 15 个提交 / 95 个文件改动）。把快照的文件整批 `cp` 或
 * `git checkout <wip> -- .` 落到 main，git 不会报冲突：内容"合法"、索引与工作树
 * 两面都看不出异常 —— 但凡是 main 侧自分叉点以来也改过的文件，都会被快照的旧
 * 内容**静默覆盖**，新版本丢失且无任何痕迹。
 *
 * 判据（三方比较，只读 blob sha，不读正文）：
 *   base = merge-base(HEAD, <wip>)
 *   wip  = <wip> 分支上该文件的 blob
 *   main = HEAD 上该文件的 blob
 *   仅当 **wip 侧改了它（wip != base）且 main 侧也改了它（main != base）**
 *   ⇒ 双翼都动过 ⇒ 整批覆盖有损，红并点名该文件。
 *   main 侧已删除（main 无该路径）而 wip 改过 ⇒ 会被整批**复活**，同样红。
 *   两侧改成完全相同的内容（wip == main != base）不算 —— 覆盖了也没有损失。
 *   wip 侧是删除（wip 无该路径）不算 —— 那是移除，不是"用旧内容盖新"。
 *
 * 为什么必须现读三方而不是只看看快照分支自己的 diff：快照分支的 diff 只能证明
 * "快照相对它那代 main 改了什么"，证明不了"当前 main 之后有没有人动过同一批
 * 文件"。后者只有 merge-base 三面比较能看见。
 *
 * 用法：
 *   node scripts/check-wip-snapshot-merge.mjs                 # 自动发现全部
 *                                                             # refs/remotes/*salvage*wip* 与 refs/heads/*salvage*wip*
 *   node scripts/check-wip-snapshot-merge.mjs --branch <ref>  # 只判一个分支
 *   node scripts/check-wip-snapshot-merge.mjs --json          # 机器可读
 *   node scripts/check-wip-snapshot-merge.mjs --self-test     # 临时假仓库正反对照
 *
 * 退出码：0 = 无覆盖风险（或没有可判的快照分支）；1 = 双翼冲突/复活路径 >0（红）；
 *        2 = 未判定（merge-base 取不到、git 不可用等，§0.3 不记绿也不冒红）。
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function git(args, cwd, { allowFail = false } = {}) {
  try {
    return execFileSync(process.env.GIT_BIN || 'git', ['-c', 'safe.directory=*', '-C', cwd, ...args], {
      encoding: 'utf8',
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 64 * 1024 * 1024,
    }).trim()
  } catch (e) {
    if (allowFail) return null
    throw e
  }
}

function treeMap(ref, cwd) {
  const out = git(['ls-tree', '-r', '--full-tree', ref], cwd, { allowFail: true })
  if (out === null) return null
  const map = new Map()
  for (const line of out.split('\n')) {
    if (!line) continue
    const tab = line.indexOf('\t')
    if (tab < 0) continue
    const meta = line.slice(0, tab).split(' ')
    if (meta.length < 3 || meta[1] !== 'blob') continue
    map.set(line.slice(tab + 1), meta[2])
  }
  return map
}

function analyzeBranch(ref, cwd) {
  const base = git(['merge-base', 'HEAD', ref], cwd, { allowFail: true })
  if (!base) {
    return { ref, state: 'unjudged', reason: 'merge-base 取不到（可比历史缺失或 ref 不存在）' }
  }
  const changed = git(['diff', '--name-only', '--no-renames', `${base}..${ref}`], cwd, { allowFail: true })
  if (changed === null) {
    return { ref, base, state: 'unjudged', reason: 'diff 取不到' }
  }
  const names = changed.split('\n').filter(Boolean)
  if (names.length === 0) return { ref, base, state: 'clean', total: 0 }

  const baseMap = treeMap(base, cwd)
  const wipMap = treeMap(ref, cwd)
  const mainMap = treeMap('HEAD', cwd)
  if (!baseMap || !wipMap || !mainMap) {
    return { ref, base, state: 'unjudged', reason: 'ls-tree 取不到（三面之一读全失败）' }
  }

  const conflicts = []
  const resurrect = []
  const identical = []
  let safe = 0
  for (const name of names) {
    const b = baseMap.get(name) ?? null
    const w = wipMap.get(name) ?? null
    const m = mainMap.get(name) ?? null
    if (w === null) continue // wip 侧是删除，不是"用旧内容盖新"
    if (w === b) continue // wip 侧没真改
    if (m === null) {
      resurrect.push(name) // main 已删、快照有 ⇒ 整批会复活
      continue
    }
    if (m === w) {
      identical.push(name) // 两侧改成同值，覆盖无损失
      continue
    }
    if (m === b) {
      safe += 1 // 只有 wip 改，main 未动
      continue
    }
    conflicts.push(name) // 双翼都改
  }
  const red = conflicts.length > 0 || resurrect.length > 0
  return {
    ref,
    base,
    state: red ? 'red' : 'clean',
    total: names.length,
    conflicts,
    resurrect,
    identical,
    safe,
  }
}

function discoverRefs(cwd) {
  const out = git(['for-each-ref', '--format=%(refname)', 'refs/remotes', 'refs/heads'], cwd, { allowFail: true })
  if (out === null) return []
  return out
    .split('\n')
    .filter(Boolean)
    .filter((r) => /salvage[/\-_]*[^/]*wip/i.test(r))
}

function parseArgs(argv) {
  const opts = { branch: null, json: false, selfTest: false }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--branch') opts.branch = argv[++i] || null
    else if (a === '--json') opts.json = true
    else if (a === '--self-test') opts.selfTest = true
  }
  return opts
}

function report(results, json) {
  if (json) {
    process.stdout.write(JSON.stringify({ gate: 339, results }, null, 2) + '\n')
  } else {
    console.log('[339] wip 快照并入覆盖检测（三方比较：merge-base / wip / HEAD）')
  }
  let red = 0
  let unjudged = 0
  for (const r of results) {
    if (r.state === 'unjudged') {
      unjudged += 1
      if (!json) console.log(`  ❓ 未判定 ${r.ref}: ${r.reason}`)
      continue
    }
    if (!json) {
      console.log(
        `  分支 ${r.ref}: base=${r.base.slice(0, 10)}，快照改动 ${r.total} 文件` +
          `（双翼 ${(r.conflicts || []).length} / 复活 ${(r.resurrect || []).length} /` +
          ` 同值 ${(r.identical || []).length} / 单翼安全 ${r.safe || 0}）`,
      )
    }
    if (r.state === 'red') {
      red += 1
      if (!json) {
        for (const p of r.conflicts) console.log(`    ❌ 双翼都改过（整批覆盖会丢 main 侧新版本）：${p}`)
        for (const p of r.resurrect) console.log(`    ⚠️ main 已删除、快照仍有（整批会复活）：${p}`)
      }
    }
  }
  if (!json) {
    if (red > 0) {
      console.log('  ❌ 红 = 存在整批并入会静默覆盖/复活 main 的路径。')
      console.log('     出路：按文件逐条三方合并（git merge / cherry-pick 单文件），禁止 cp 或 checkout 整批。')
    } else if (unjudged > 0) {
      console.log('  ❓ 有分支未判定：取不到输入，按 §0.3 不记绿也不冒红。')
    } else {
      console.log('  ✅ 全部快照分支无整批覆盖风险。')
    }
  }
  if (unjudged > 0 && red === 0) return 2
  return red > 0 ? 1 : 0
}

function tmpRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wip-snapshot-gate-'))
  const run = (args) => git(args, dir)
  run(['init', '-q', '-b', 'main'])
  run(['config', 'user.email', 'gate@local'])
  run(['config', 'user.name', 'gate'])
  return { dir, run }
}

function writeFileOnce(dir, rel, content) {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true })
  fs.writeFileSync(path.join(dir, rel), content, 'utf8')
}

function selfTest() {
  const failures = []
  const check = (label, cond) => {
    if (!cond) failures.push(label)
    console.log(`  ${cond ? '✅' : '❌'} ${label}`)
  }
  {
    const { dir, run } = tmpRepo()
    writeFileOnce(dir, 'a.txt', 'v1')
    writeFileOnce(dir, 'b.txt', 'v1')
    writeFileOnce(dir, 'keep.txt', 'v1')
    run(['add', '-A'])
    run(['commit', '-q', '-m', 'base'])
    run(['branch', 'salvage/main-wip-test'])
    // wip 侧：a/b 都改成 v2
    writeFileOnce(dir, 'a.txt', 'v2')
    writeFileOnce(dir, 'b.txt', 'v2')
    run(['checkout', '-q', 'salvage/main-wip-test'])
    run(['add', '-A'])
    run(['commit', '-q', '-m', 'wip changes'])
    // main 侧：a 改成 v9，b 不动
    run(['checkout', '-q', 'main'])
    writeFileOnce(dir, 'a.txt', 'v9')
    run(['add', '-A'])
    run(['commit', '-q', '-m', 'main change a'])
    const r = analyzeBranch('salvage/main-wip-test', dir)
    check('双翼（a.txt）判红并点名', r.state === 'red' && r.conflicts.includes('a.txt'))
    check('单翼（b.txt）不误报', !r.conflicts.includes('b.txt') && r.safe === 1)
    check('未改文件（keep.txt）不在候选', r.total === 2)
    fs.rmSync(dir, { recursive: true, force: true })
  }
  {
    const { dir, run } = tmpRepo()
    writeFileOnce(dir, 'gone.txt', 'v1')
    writeFileOnce(dir, 'same.txt', 'v1')
    run(['add', '-A'])
    run(['commit', '-q', '-m', 'base'])
    run(['branch', 'salvage/line2-wip-test'])
    run(['checkout', '-q', 'salvage/line2-wip-test'])
    writeFileOnce(dir, 'gone.txt', 'v2')
    writeFileOnce(dir, 'same.txt', 'twin')
    run(['add', '-A'])
    run(['commit', '-q', '-m', 'wip2'])
    run(['checkout', '-q', 'main'])
    run(['rm', '-q', 'gone.txt'])
    writeFileOnce(dir, 'same.txt', 'twin')
    run(['add', '-A'])
    run(['commit', '-q', '-m', 'main deletes gone & same twin'])
    const r = analyzeBranch('salvage/line2-wip-test', dir)
    check('复活（main 删、快照有）判红', r.state === 'red' && r.resurrect.includes('gone.txt'))
    check('两侧同值不算冲突', r.conflicts.length === 0 && r.identical.includes('same.txt'))
    fs.rmSync(dir, { recursive: true, force: true })
  }
  {
    const { dir, run } = tmpRepo()
    writeFileOnce(dir, 'x.txt', 'v1')
    run(['add', '-A'])
    run(['commit', '-q', '-m', 'base'])
    run(['branch', 'salvage/line3-wip-test'])
    run(['checkout', '-q', 'salvage/line3-wip-test'])
    writeFileOnce(dir, 'x.txt', 'v2')
    run(['add', '-A'])
    run(['commit', '-q', '-m', 'wip3'])
    run(['checkout', '-q', 'main'])
    const r = analyzeBranch('salvage/line3-wip-test', dir)
    check('main 未动 ⇒ 单翼安全，不冒红', r.state === 'clean' && r.safe === 1)
    fs.rmSync(dir, { recursive: true, force: true })
  }
  if (failures.length) {
    console.error(`\n[self-test] ${failures.length} 例未通过：${failures.join(' / ')}`)
    process.exit(1)
  }
  console.log('\n[self-test] 3 组正反对照全部通过')
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  if (opts.selfTest) {
    selfTest()
    return 0
  }
  const refs = opts.branch ? [opts.branch] : discoverRefs(ROOT)
  if (!refs.length) {
    console.log('[339] 没有可判的快照分支（refs/*salvage*wip* 为空）—— 本门无对象，不记绿也不冒红')
    return 0
  }
  const results = refs.map((r) => analyzeBranch(r, ROOT))
  return report(results, opts.json)
}

process.exitCode = main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
