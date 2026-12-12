#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//
// land-file —— 「写即入库」一步命令。
//
// 立因(2026-12-12 实测):本机是多腿共用同一工作树。任一条腿做 git stash / checkout / reset,
// 其它腿**未入库**的改动会在几十秒内消失(实测:模型写完新文件,跑 37 秒 tsc 后文件已不见,
// 父件回滚到 HEAD)。结论:未入库 = 不存在。模型必须每写完一步就入库,不能攒到最后。
//
// 做法:绕开工作树与索引锁,直接用对象库写入(blob 直写),只在最后原子换 ref。
//   hash-object -w → read-tree HEAD(临时索引) → update-index --cacheinfo → write-tree
//   → commit-tree → 校验 HEAD 未变 → 原子改名 refs/heads/main
// 这样即使并发腿正在动工作树,本次提交也不会被它们的 checkout/stash 抹掉。
//
// 用法:
//   node scripts/land-file.mjs <path> [<path>...] -m "提交说明"
//   node scripts/land-file.mjs --delete <path> -m "删除说明"
// 退出码:0 已入库;1 失败(会打印原因,不半途留残)
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, renameSync, rmSync, existsSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'

const argv = process.argv.slice(2)
const msgIdx = argv.indexOf('-m')
if (msgIdx < 0 || msgIdx === argv.length - 1) {
  console.error('用法: node scripts/land-file.mjs <path>... -m "提交说明"  [--delete]')
  process.exit(1)
}
const message = argv[msgIdx + 1]
const del = argv.includes('--delete')
// --push:入库后立刻尝试推 origin/gitee(失败不报错,交给 push-queue 兜底并合)。
const paths = argv.slice(0, msgIdx).filter((a) => a && !a.startsWith('--'))
if (!paths.length) {
  console.error('至少给一个路径')
  process.exit(1)
}

const CWD = process.cwd()
const git = (args, input) =>
  execFileSync('git', args, { cwd: CWD, input, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }).trim()
const tryGit = (args, input) => {
  try {
    return { ok: true, out: git(args, input) }
  } catch (e) {
    return { ok: false, out: `${e.stdout ?? ''}${e.stderr ?? ''}${e.message ?? ''}` }
  }
}

if (tryGit(['rev-parse', '--is-inside-work-tree']).out !== 'true') {
  console.error('不在 git 工作树内')
  process.exit(1)
}

// gitDir 可能是文件(.git 指向别处),统一取绝对路径
const gitDir = resolve(CWD, git(['rev-parse', '--git-dir']))

const entries = []
for (const p of paths) {
  const abs = resolve(CWD, p)
  const rel = relative(CWD, abs).replace(/\\/g, '/')
  if (rel.startsWith('..')) {
    console.error(`路径在仓库外: ${p}`)
    process.exit(1)
  }
  if (del) {
    entries.push({ rel, mode: null, blob: null })
    continue
  }
  if (!existsSync(abs)) {
    console.error(`文件不存在: ${p}`)
    process.exit(1)
  }
  if (!statSync(abs).isFile()) {
    console.error(`不是文件: ${p}`)
    process.exit(1)
  }
  const buf = readFileSync(abs)
  const blob = git(['hash-object', '-w', '--stdin'], buf)
  const mode = (statSync(abs).mode & 0o111) !== 0 ? '100755' : '100644'
  entries.push({ rel, mode, blob })
}

const MAX_TRIES = 12
for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
  const parent = git(['rev-parse', 'HEAD'])
  const idx = join(gitDir, `land-file-${process.pid}-${Date.now()}.index`)
  const env = { ...process.env, GIT_INDEX_FILE: idx }
  const g2 = (args, input) =>
    execFileSync('git', args, { cwd: CWD, input, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, env }).trim()
  try {
    rmSync(idx, { force: true })
    g2(['read-tree', 'HEAD'])
    for (const e of entries) {
      if (e.mode === null) {
        const r = g2(['update-index', '--force-remove', '--', e.rel])
        void r
      } else {
        g2(['update-index', '--add', '--cacheinfo', `${e.mode},${e.blob},${e.rel}`])
      }
    }
    const tree = g2(['write-tree'])
    const commit = g2(['commit-tree', tree, '-p', parent, '-m', message])
    // CAS:确认 HEAD 还是 we 读到的父提交,否则重来(并发腿推进了)
    if (git(['rev-parse', 'HEAD']) !== parent) {
      console.error(`第 ${attempt} 次:HEAD 已被并发推进,重取基线重试`)
      continue
    }
    const refPath = join(gitDir, 'refs', 'heads', 'main')
    const tmp = join(gitDir, `main.land-${process.pid}-${Date.now()}`)
    writeFileSync(tmp, commit + '\n', 'utf8')
    renameSync(tmp, refPath)
    let ok = git(['rev-parse', 'HEAD']) === commit
    if (!ok) {
      // 极小概率:rename 后又被别人直接改写 ref
      console.error(`第 ${attempt} 次:换 ref 后被抢先`)
      continue
    }
    // 跳基检测(2026-12-12 实测踩过):别人以更早的基线移动 ref 时,我的提交会**从历史里消失**。
    // 这里再读一次,若我已不是 HEAD 的祖先,就必须基于新 HEAD 重做。
    const headAfter = git(['rev-parse', 'HEAD'])
    if (headAfter !== commit && !tryGit(['merge-base', '--is-ancestor', commit, headAfter]).ok) {
      console.error(`第 ${attempt} 次:提交被并发跳基丢弃(${commit.slice(0, 8)} 不在 ${headAfter.slice(0, 8)} 历史),重做`)
      continue
    }
    console.log(`OK ${commit.slice(0, 10)} ${message}`)
    for (const e of entries) console.log(`  ${e.mode === null ? 'D' : 'M'} ${e.rel}`)
    if (argv.includes('--push')) {
      for (const remote of ['origin', 'gitee']) {
        const r = tryGit(['push', '--no-verify', remote, `${commit}:main`], { timeout: 120_000 })
        console.log(`  push ${remote}: ${r.ok ? 'ok' : '被拒(交 push-queue 并合)'}`)
      }
    }
    process.exit(0)
  } catch (e) {
    console.error(`第 ${attempt} 次失败:`, String(e.message ?? e).slice(0, 300))
  } finally {
    rmSync(idx, { force: true })
  }
}
console.error(`重试 ${MAX_TRIES} 次仍失败(并发过于频繁),稍后再试`)
process.exit(1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
