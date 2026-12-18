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
import { readFileSync, writeFileSync, renameSync, rmSync, existsSync, statSync, mkdirSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { acquireSync, releaseSync } from './git-write-lock.mjs'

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
  console.error('用法: node scripts/land-file.mjs <path>... -m "提交说明"  [--delete] [--from <src> <dest>]')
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
const paths = argv
  .slice(0, msgIdx)
  .filter((a) => a && !a.startsWith('--') && !fromSrcPaths.has(a))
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
      console.error('⚠ --no-guard:本次入库跳过 UI 单源/根目录守门(审计可见)')
    }
    // 2026-12-18 立(实证):locale 整文件写入会把并发腿刚补的键静默带回旧版本 —— 当日
    // models.contact.* 与 ai.pane.diffHunk.* 共 15 键因此消失,端上直接回显键名。
    // 同日又发生第二次:某腿合并时把 git 冲突标记(`=======` / `>>>>>>> fdd4cfc…`)
    // 连同内容提交,5 个 web 包 JSON 全部不可解析 ⇒ 前端取文案失败、界面整批回显键名。
    // 原先这里"只告警不拦",事后证明告警在并发噪声里等于没看见 —— 现在改为**硬拦截**:
    //   ① 冲突标记 / 解析失败  → 直接拒(生产白屏级,没有任何"正当"理由)
    //   ② 相对 HEAD 丢键       → 直接拒(正当删键走台账,或提交说明写 [i18n-删键放行])
    // 拦的是"内容会被改坏的那一次入库",不是禁止改语言包。
    {
      const LOCALE_RE = /^packages\/i18n\/messages\/[^/]+\/[^/]+\.json$/
      const flattenKeys = (o, prefix = '') => {
        const out = []
        for (const k of Object.keys(o)) {
          const v = o[k]
          const np = prefix ? `${prefix}.${k}` : k
          if (v && typeof v === 'object' && !Array.isArray(v)) out.push(...flattenKeys(v, np))
          else out.push(np)
        }
        return out
      }
      const declared = new Set()
      try {
        const ledger = JSON.parse(readFileSync(join(CWD, 'scripts/data/i18n-key-removals.json'), 'utf8'))
        for (const r of ledger.removals ?? []) for (const k of r.keys ?? []) declared.add(`${r.file}:${k}`)
      } catch {
        /* 台账缺失不阻断,退化为全部拦下由提交说明放行 */
      }
      const allowRemoval = /\[i18n-删键放行\]/.test(String(message ?? ''))
      const blocking = []
      for (const e of entries) {
        if (!e.blob || !LOCALE_RE.test(e.rel)) continue
        let nextText
        try {
          nextText = git(['cat-file', '-p', e.blob])
        } catch {
          blocking.push(`${e.rel}:取不到本次入库的内容`)
          continue
        }
        const marks = (String(nextText).match(/^(?:<{7}|={7}|>{7})/gm) ?? []).length
        if (marks) {
          blocking.push(`${e.rel}:含 ${marks} 处 git 冲突标记(=======/>>>>>>>),JSON 必然不可解析`)
          continue
        }
        let nextKeys
        try {
          nextKeys = new Set(flattenKeys(JSON.parse(nextText)))
        } catch (err) {
          blocking.push(`${e.rel}:JSON 解析失败 —— ${String((err && err.message) || err).split('\n')[0]}`)
          continue
        }
        let parentKeys
        try {
          parentKeys = new Set(flattenKeys(JSON.parse(git(['show', `HEAD:${e.rel}`]))))
        } catch {
          continue // 父版本身不可解析:无从比对,语法已过关就放行(否则旧坏包永远修不掉)
        }
        const lost = [...parentKeys].filter((k) => !nextKeys.has(k) && !declared.has(`${e.rel}:${k}`))
        if (lost.length === 0) continue
        if (allowRemoval) {
          console.warn(
            `⚠ ${e.rel} 按提交说明 [i18n-删键放行] 入库,少 ${lost.length} 键:${lost.slice(0, 8).join(', ')}${lost.length > 8 ? ' …' : ''}`,
          )
          continue
        }
        blocking.push(
          `${e.rel}:相对 HEAD 将少 ${lost.length} 键(台账未声明):${lost.slice(0, 8).join(', ')}${lost.length > 8 ? ' …' : ''}`,
        )
      }
      if (blocking.length) {
        console.error('❌ 语言包写回守卫拦截入库(2026-12-18 立):')
        for (const line of blocking) console.error(`   · ${line}`)
        console.error('   修法:')
        console.error('     ① 冲突标记 / 解析失败 → node scripts/i18n-pack-repair.mjs --write（按标记合并两侧,不取一侧覆盖）')
        console.error('     ② 将少键 → 先 git show HEAD:<file> 取最新内容再增量改,别拿旧副本整文件覆盖')
        console.error('     ③ 确属正当删键 → 在 scripts/data/i18n-key-removals.json 声明;或在提交说明写 [i18n-删键放行]')
        process.exit(1)
      }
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
    // 入库成功后把 --from 的内容回写工作树:并发腿可能已把目标文件抹成旧版,
    // 不回写就会出现「HEAD 是对的、工作树是旧的」这种两把尺子。
    if (ok) {
      for (const e of entries) {
        if (!e.writeBack || !e.buf) continue
        try {
          writeFileSync(e.writeBack, e.buf)
        } catch (err) {
          console.error(`回写失败(不影响入库): ${e.rel} ${String(err.message ?? err).slice(0, 120)}`)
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
        if (rt0 && /^[0-9a-f]{40}$/.test(rt0) && rt0 !== commit) {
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
              console.error(`远端已前进(${rt.slice(0, 10)}),本地对齐后重试本轮`)
              continue
            } catch (e2) {
              console.error(`本地对齐失败(继续走本提交): ${String(e2.message ?? e2).slice(0, 120)}`)
            }
          }
        }
        console.error(`推送未成(本地入库仍有效): ${String(pushed.out).split('\n').filter(Boolean).slice(-2).join(' ')}`)
      } else {
        const tipOut = tryGit(['ls-remote', remote, 'refs/heads/main'])
        const tip = tipOut.ok ? tipOut.out.split(/\s+/)[0] : ''
        console.log(`  ↑ 已推送 ${remote}/main @ ${commit.slice(0, 10)}${tip === commit ? '(回读一致)' : `(回读 ${tip.slice(0, 10) || '?'})`}`)
      }
      // AGENTS「双远端逐 sha 同源」：origin 落地成功后顺带把 gitee 也快进推一次；
      // gitee 若与主线分叉则留给 git-push-converge 合并，不在这里强推、更不阻断 origin 落地。
      if (pushed.ok && process.env.IHUI_LAND_NO_GITEE !== '1') {
        const gp = tryGit(['push', 'gitee', `${commit}:refs/heads/main`, '--no-verify'])
        if (gp.ok) console.log('  ↑ 已推送 gitee/main')
        else console.error(`gitee 待收敛（不影响 origin 落地）: ${String(gp.out).split('\n').filter(Boolean).slice(-1).join(' ')}`)
      }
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
