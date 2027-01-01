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
//   node scripts/land-file.mjs --from <untracked 快照> <仓库目标路径> [-m "提交说明"]
//
// --from 立因(2026-12-12 实测):把 answerBody 抽离写完、tsc 跑到一半被并发腿抹掉,
// land-file 随后读到的是旧文件,提交里根本没有那段抽离(commit message 写 1835 行,
// 实际提交 1914 行)。所以允许把内容先写到 **untracked** 暂存路径(untracked 不受
// checkout 影响),由 land-file 从暂存路径取 blob;入库成功后把内容回写到目标路径。
//
// 退出码:0 已入库;1 失败(会打印原因,不半途留残)
import { execFileSync } from 'node:child_process'
import {
  readFileSync,
  writeFileSync,
  renameSync,
  rmSync,
  existsSync,
  statSync,
  mkdirSync,
} from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { acquireSync, releaseSync } from './git-write-lock.mjs'
import { alignSharedIndex } from './lib/bypass-git.mjs'

// 2026-12-15 接线：本脚本最后一步是原子替 refs/heads/main，与 guardian-pacemaker 拉起的
// mainline-sync / git-sync-converge 以及 git-guardian 直接竞争同一把 ref 锁。实测曾出现
// 连续十余次 "unable to update local ref"。入库统一走写锁，拿不到就等（默认 90 秒）。
try {
  acquireSync('land-file', { waitMs: 150_000 })
} catch (e) {
  console.error(`[land-file] ${e.message}`)
  process.exit(2)
}
process.on('exit', () => releaseSync())

const argv = process.argv.slice(2)
const msgIdx = argv.indexOf('-m')
if (msgIdx < 0 || msgIdx === argv.length - 1) {
  console.error(
    '用法: node scripts/land-file.mjs <path>... -m "提交说明"  [--delete] [--from <src> <dest>]',
  )
  process.exit(1)
}
const message = argv[msgIdx + 1]
const del = argv.includes('--delete')
const noGuard = argv.includes('--no-guard')

// ── --from <src> <dest> ────────────────────────────────────────────────────────
const fromPairs = []
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--from') {
    const src = argv[i + 1]
    const dest = argv[i + 2]
    if (!src || !dest) {
      console.error('--from 需要两个参数: <暂存源文件> <仓库目标路径>')
      process.exit(1)
    }
    fromPairs.push([src, dest])
    i += 2
  }
}
const fromSrcPaths = new Set(fromPairs.flat())
const paths = argv.slice(0, msgIdx).filter((a) => a && !a.startsWith('--') && !fromSrcPaths.has(a))
if (!paths.length && !fromPairs.length) {
  console.error('至少给一个路径')
  process.exit(1)
}

const CWD = process.cwd()
const git = (args, input) =>
  execFileSync('git', args, {
    cwd: CWD,
    input,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    windowsHide: true,
    stdio: input === undefined ? ['ignore', 'pipe', 'pipe'] : ['pipe', 'pipe', 'pipe'],
  }).trim()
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

// --from:从 untracked 暂存路径取内容,入库后再回写到仓库目标路径
if (!del) {
  for (const [src, dest] of fromPairs) {
    const srcAbs = resolve(CWD, src)
    const destAbs = resolve(CWD, dest)
    const rel = relative(CWD, destAbs).replace(/\\/g, '/')
    if (rel.startsWith('..')) {
      console.error(`目标路径在仓库外: ${dest}`)
      process.exit(1)
    }
    if (!existsSync(srcAbs)) {
      console.error(`暂存源文件不存在: ${src}`)
      process.exit(1)
    }
    const buf = readFileSync(srcAbs)
    const blob = git(['hash-object', '-w', '--stdin'], buf)
    entries.push({ rel, mode: '100644', blob, writeBack: destAbs, buf })
  }
}

const MAX_TRIES = 12
for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
  const parent = git(['rev-parse', 'HEAD'])
  const idx = join(gitDir, `land-file-${process.pid}-${Date.now()}.index`)
  const env = { ...process.env, GIT_INDEX_FILE: idx }
  const g2 = (args, input) =>
    execFileSync('git', args, {
      cwd: CWD,
      input,
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      env,
      windowsHide: true,
      stdio: input === undefined ? ['ignore', 'pipe', 'pipe'] : ['pipe', 'pipe', 'pipe'],
    }).trim()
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
    // 2026-12-21 立(李总定规):官网营销页视觉语言红线是**无条件硬门**——land-file 不跑 git 钩子,
    // 此前能力全景彩色极光版就是走这里 `--no-guard` 零守门直接上线的。本门放在 `if (!noGuard)`
    // 之前,即使带 `--no-guard` 也绕不过;且不设应急放行变量(视觉风格调整须先获李总同意并改规则)。
    try {
      execFileSync(process.execPath, ['scripts/check-marketing-visual-language.mjs', '--staged'], {
        cwd: CWD,
        env,
        encoding: 'utf8',
        stdio: 'pipe',
        maxBuffer: 32 * 1024 * 1024,
        windowsHide: true,
      })
    } catch (e) {
      console.error('❌ 官网营销页视觉语言守门拦下本次入库(无条件硬门,--no-guard 不可绕过):')
      console.error(String(e.stdout ?? '').trim() || String(e.message ?? e))
      console.error(String(e.stderr ?? '').trim())
      console.error(
        '处置:把新增的彩色渐变/极光/渐变文字改回语义令牌与品牌黑白语言;风格方向调整须先获李总明确同意。',
      )
      process.exit(1)
    }
    // 2026-12-29 立(李总定规):无限画布视觉语言红线同样是无条件硬门,--no-guard 不可绕过。
    try {
      execFileSync(process.execPath, ['scripts/check-canvas-visual-language.mjs', '--staged'], {
        cwd: CWD,
        env,
        encoding: 'utf8',
        stdio: 'pipe',
        maxBuffer: 32 * 1024 * 1024,
        windowsHide: true,
      })
    } catch (e) {
      console.error('❌ 无限画布视觉语言守门拦下本次入库(无条件硬门,--no-guard 不可绕过):')
      console.error(String(e.stdout ?? '').trim() || String(e.message ?? e))
      console.error(String(e.stderr ?? '').trim())
      console.error(
        '处置:画布组件只用全局语义 token / 全局 CSS 变量,禁止 Tailwind 彩色名调色板与彩色硬编码。',
      )
      process.exit(1)
    }
    // 2026-12-31 立(李总定规「彻底根治中文截断文字顶部裁切」):同为无条件硬门,--no-guard 不可绕过。
    try {
      execFileSync(process.execPath, ['scripts/check-text-glyph-clip.mjs', '--staged'], {
        cwd: CWD,
        env,
        encoding: 'utf8',
        stdio: 'pipe',
        maxBuffer: 32 * 1024 * 1024,
        windowsHide: true,
      })
    } catch (e) {
      console.error('❌ 中文截断文字顶部裁切守门拦下本次入库(无条件硬门,--no-guard 不可绕过):')
      console.error(String(e.stdout ?? '').trim() || String(e.message ?? e))
      console.error(String(e.stderr ?? '').trim())
      console.error(
        '处置:删掉截断链路上的 leading-none,让 text-* 自带行高生效;规范 docs/UI_GUIDELINES.md §4.7。',
      )
      process.exit(1)
    }
    // 2026-12-31 立(李总"所有可能都要堵死"):分割线 + Button 高度档同为无条件硬门,--no-guard 不可绕过。
    for (const [script, label, fix] of [
      [
        'scripts/check-no-divider.mjs',
        '分割线红线',
        '删掉新增的分割线(单边 border-t/b/l/r、divide-y/x、<hr> 等),用间距或背景色对比区分区块',
      ],
      [
        'scripts/check-button-height.mjs',
        'Button 高度档红线',
        '按钮高度/宽度改用 size 档位(xs/sm/default/lg/auto 等),不要在 className 覆盖 h-*/w-*',
      ],
      [
        'scripts/check-control-aspect.mjs',
        '控件长宽比红线',
        '按钮/页签最小高宽比 1:2.5(宽÷高≤2.5,上下窄左右宽),改用 size 档位或加高 min-h-*、多列网格减列;整行通栏 CTA/输入框例外',
      ],
      [
        'scripts/check-rounded-full.mjs',
        '容器圆角红线',
        '容器/按钮/滑块改用规范圆角 rounded-xs/sm/md/lg/xl/2xl,非容器装饰件才可保留圆形;规则见 docs/UI_GUIDELINES.md §3',
      ],
      [
        'scripts/check-toolbar-nowrap.mjs',
        '底栏不换行不变量',
        'AI 面板输入框底栏(模型选择栏那行)必须保持 .ai-input-toolbar-right / .ai-input-toolbar-actions 为 flex-wrap:nowrap 且模型触发钮 :has(.model-selector-text) 为 flex-shrink:1;整文件写回 globals.css 前先取最新 HEAD 快照,勿用旧底稿覆盖',
      ],
    ]) {
      try {
        execFileSync(process.execPath, [script, '--staged'], {
          cwd: CWD,
          env,
          encoding: 'utf8',
          stdio: 'pipe',
          maxBuffer: 32 * 1024 * 1024,
          windowsHide: true,
        })
      } catch (e) {
        console.error(`❌ ${label}守门拦下本次入库(无条件硬门,--no-guard 不可绕过):`)
        console.error(String(e.stdout ?? '').trim() || String(e.message ?? e))
        console.error(String(e.stderr ?? '').trim())
        console.error(`处置:${fix}。`)
        process.exit(1)
      }
    }
    // 2026-12-14 立(实证):commit-tree 不跑 git 钩子 —— 这条「写即入库」的捷径此前是
    // **闸门盲区**。当日两枚实证:①`WebPortalScreen.tsx` 裸 `Linking.openURL` 被并发腿的
    // 陈旧树写回 HEAD,单源守门 R18 判 1 却没人拦;②根目录错拼目录 `.iihui-agent/` 进树后
    // 只在自治代提交那侧被判红。凡走 land-file 的提交都得先过同一批"最便宜的两道"。
    // 口径:只跑与"入库面"直接相关的两道(UI 单源 + 根目录整洁),全量 28 门留给自治代提交;
    // 失败即中止,**不落半成品**;确需紧急绕过用 `--no-guard`(会在 stderr 留一行审计)。
    if (!noGuard) {
      const guards = [
        ['scripts/check-rn-ui-single-source.mjs', 'RN 端 UI 单源'],
        ['scripts/check-root-dir-clean.mjs', '根目录整洁'],
      ]
      for (const [script, label] of guards) {
        try {
          execFileSync(process.execPath, [script, '--staged'], {
            cwd: CWD,
            env,
            encoding: 'utf8',
            stdio: 'pipe',
            maxBuffer: 32 * 1024 * 1024,
            windowsHide: true,
          })
        } catch (e) {
          console.error(`❌ ${label}守门拦下本次入库(${script} --staged):`)
          console.error(String(e.stdout ?? '').trim() || String(e.message ?? e))
          console.error(String(e.stderr ?? '').trim())
          console.error('处置:按上文改到全绿;确属迁移/存量挪位则对齐基线并在提交说明写清意图。')
          process.exit(1)
        }
      }
    } else {
      console.error(
        '⚠ --no-guard:本次入库跳过 UI 单源/根目录守门(官网营销页视觉语言硬门仍已执行,审计可见)',
      )
    }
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
    const ok = git(['rev-parse', 'HEAD']) === commit
    // 2026-12-14 立(实证):同步腿会把本地 main 重置到 origin 线,本次会话前落的一串提交
    // 在历史里已不是 HEAD 祖先(`merge-base --is-ancestor` 返回 1),只剩对象库里的悬空。
    // 故每次入库同时把备份推到同一点 —— 这条 ref 同步腿不碰,是本地唯一
    // 能证明"这枚确实落过"的持久面;之后可从这里 cherry-pick 回去。
    // 2026-12-18:备份必须落在非分支命名空间 refs/ihui-backup/*,禁止再造 refs/heads 旁支。
    if (ok) {
      try {
        const bak = join(gitDir, 'refs', 'ihui-backup', 'autonomy-local')
        const bakTmp = join(gitDir, `autonomy-local.land-${process.pid}-${Date.now()}`)
        mkdirSync(join(gitDir, 'refs', 'ihui-backup'), { recursive: true })
        writeFileSync(bakTmp, commit + '\n', 'utf8')
        renameSync(bakTmp, bak)
      } catch (err) {
        console.error(`备份 ref 未更新(不影响入库): ${String(err.message ?? err).slice(0, 120)}`)
      }
    }
    // 2026-12-20 立(门 327 结构性根治):对象空间提交推进 HEAD 后必须回同步共享主索引。
    // 旧版只改 refs/heads/main,共享索引仍停父提交 blob,相对新 HEAD 就成了"反向 staged",
    // 任何他席不带 pathspec 的普通提交都会把本次交付写回旧版,门 327 每次提交判红。
    // 对齐判据复用 lib/bypass-git 的单一实现:只动"索引==父提交态/缺失"的路径,
    // 他席真暂存过的一律不动并点名;可执行位在对齐后按本次 entries 的 mode 补回。
    if (ok) {
      try {
        const aligned = alignSharedIndex({
          root: CWD,
          paths: entries.map((e) => e.rel),
          parentRef: parent,
        })
        for (const e of entries) {
          if (e.mode === '100755' && aligned.moved.includes(e.rel)) {
            tryGit(['update-index', '--chmod=+x', '--', e.rel])
          }
        }
        if (
          aligned.skipped.length ||
          aligned.undetermined.length ||
          aligned.lockAbandoned ||
          aligned.failed
        ) {
          console.error(
            `共享索引未完全对齐(不影响入库): moved=${aligned.moved.length} already=${aligned.already.length} ` +
              `skipped=${aligned.skipped.length} undetermined=${aligned.undetermined.length} ` +
              `lockAbandoned=${aligned.lockAbandoned} failed=${aligned.failed}`,
          )
        }
      } catch (err) {
        console.error(`共享索引对齐失败(不影响入库): ${String(err.message ?? err).slice(0, 120)}`)
      }
    }
    // 入库成功后把 --from 的内容回写工作树:并发腿可能已把目标文件抹成旧版,
    // 不回写就会出现「HEAD 是对的、工作树是旧的」这种两把尺子。
    if (ok) {
      for (const e of entries) {
        if (!e.writeBack || !e.buf) continue
        try {
          writeFileSync(e.writeBack, e.buf)
        } catch (err) {
          console.error(
            `回写失败(不影响入库): ${e.rel} ${String(err.message ?? err).slice(0, 120)}`,
          )
        }
      }
    }
    // 2026-12-15 立(实证):落地即推送。land-file 原先只建提交不推送,提交会因主线同步把
    // 本地 main 重置到 origin 线而变成悬空孤儿(当日同一处修复被抹掉三次)。这里入库成功后
    // 立即快进推送并回读;推不动(远端已前进)就把本地 main 对齐远端后重试整轮,
    // 绝不留「落地了但没上线」的空档。应急可设 IHUI_LAND_NO_PUSH=1 关闭。
    if (ok && process.env.IHUI_LAND_NO_PUSH !== '1') {
      const remote = process.env.IHUI_LAND_PUSH_REMOTE || 'origin'
      const pushed = tryGit(['push', remote, `${commit}:refs/heads/main`, '--no-verify'])
      if (!pushed.ok) {
        // 远端已前进。必须先把远端那颗提交的对象取回本地,否则把 main 指过去会让 HEAD 无法解包
        // (实测 read-tree HEAD: failed to unpack tree object)。fetch 显式写临时 ref,不碰被幽灵锁
        // 卡住的 refs/remotes/origin/main;确认对象可解引用后才原子替换本地 main,再重试整轮。
        const ls = tryGit(['ls-remote', remote, 'refs/heads/main'])
        const rt0 = ls.ok ? ls.out.split(/\s+/)[0] : ''
        // 只有远端确实前进到本提交之外（rt0 不是本提交祖先）才值得对齐重试。
        // 若 rt0 已在本提交祖先链里（常见于静态门/双远端门拒绝），push 失败与远端无关，
        // 继续"对齐重试"只会把同一内容反复重建 12 轮，白烧几十秒并制造空转。
        const remoteMovedAhead =
          rt0 &&
          /^[0-9a-f]{40}$/.test(rt0) &&
          rt0 !== commit &&
          !tryGit(['merge-base', '--is-ancestor', rt0, commit]).ok
        if (remoteMovedAhead) {
          const tmpRef = `refs/ihui-land/${process.pid}`
          const fetched = tryGit(['fetch', '--no-tags', remote, `refs/heads/main:${tmpRef}`])
          const rt = fetched.ok ? tryGit(['rev-parse', tmpRef]).out : ''
          const haveObj = rt ? tryGit(['cat-file', '-e', `${rt}^{commit}`]).ok : false
          if (haveObj && rt !== commit) {
            try {
              const refP = join(gitDir, 'refs', 'heads', 'main')
              const tmpP = join(gitDir, `main.realign-${process.pid}-${Date.now()}`)
              writeFileSync(tmpP, rt + '\n', 'utf8')
              renameSync(tmpP, refP)
              // 2026-12-20 立:对齐本地 main 到远端时也可能顺带把远端新增/改写的其他路径带进 HEAD;
              // 只重试本轮 entries 不够,那些路径的共享索引仍停旧版,门 327 会当场复发。
              // 这里把「本轮 entries ∪ 远端本次带入的路径」一并按 alignSharedIndex 同一判据对齐。
              try {
                const moved = tryGit(['diff', '--name-only', commit, rt])
                const movedPaths = moved.ok ? moved.out.split(/\r?\n/).filter(Boolean) : []
                const aligned = alignSharedIndex({
                  root: CWD,
                  paths: [...new Set([...entries.map((e) => e.rel), ...movedPaths])],
                  parentRef: commit,
                })
                if (
                  aligned.skipped.length ||
                  aligned.undetermined.length ||
                  aligned.lockAbandoned ||
                  aligned.failed
                ) {
                  console.error(
                    `远端对齐后共享索引未完全对齐(不影响入库): moved=${aligned.moved.length} already=${aligned.already.length} ` +
                      `skipped=${aligned.skipped.length} undetermined=${aligned.undetermined.length}`,
                  )
                }
              } catch (err) {
                console.error(
                  `远端对齐后共享索引对齐失败(不影响入库): ${String(err.message ?? err).slice(0, 120)}`,
                )
              }
              console.error(`远端已前进(${rt.slice(0, 10)}),本地对齐后重试本轮`)
              continue
            } catch (e2) {
              console.error(`本地对齐失败(继续走本提交): ${String(e2.message ?? e2).slice(0, 120)}`)
            }
          }
        }
        console.error(
          `推送未成(本地入库仍有效): ${String(pushed.out).split('\n').filter(Boolean).slice(-2).join(' ')}`,
        )
      } else {
        const tipOut = tryGit(['ls-remote', remote, 'refs/heads/main'])
        const tip = tipOut.ok ? tipOut.out.split(/\s+/)[0] : ''
        console.log(
          `  ↑ 已推送 ${remote}/main @ ${commit.slice(0, 10)}${tip === commit ? '(回读一致)' : `(回读 ${tip.slice(0, 10) || '?'})`}`,
        )
      }
      // origin 推送门已在接收端统一转发 GitHub 主远端；这里禁止再直推第二远端绕过门禁制造分叉。
    }
    console.log(`${ok ? 'OK' : 'FAIL'} ${commit.slice(0, 10)} ${message}`)
    for (const e of entries) console.log(`  ${e.mode === null ? 'D' : 'M'} ${e.rel}`)
    process.exit(ok ? 0 : 1)
  } catch (e) {
    console.error(`第 ${attempt} 次失败:`, String(e.message ?? e).slice(0, 300))
  } finally {
    rmSync(idx, { force: true })
  }
}
console.error(`重试 ${MAX_TRIES} 次仍失败(并发过于频繁),稍后再试`)
process.exit(1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
