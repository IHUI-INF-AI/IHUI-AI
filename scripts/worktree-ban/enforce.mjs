// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 本项目硬规:零持久 worktree(机主 2026-12-02 定案)。
//
// 用法:
//   node scripts/worktree-ban/enforce.mjs --status                  # 只读盘点,存在违规即 exit 1
//   node scripts/worktree-ban/enforce.mjs --status --size           # 附带每棵树的磁盘占用(慢)
//   node scripts/worktree-ban/enforce.mjs --purge --apply           # 回收违规树(脏树默认拒绝)
//   node scripts/worktree-ban/enforce.mjs --purge --apply --force   # 连脏树一起回收(先打标签保活)
//   node scripts/worktree-ban/enforce.mjs --watch                   # 常驻守望:新树出现即回收(静默)
//   node scripts/worktree-ban/enforce.mjs --json                    # 机读
//
// 判据:
//   ① 唯一合法树 = 仓库主树(<repo>)。
//     本仓 `.git` 是指向 D:/DevEnv/ihui-recover.git 的链接文件,`git worktree list` 的
//     主树路径打印的是这个 gitdir 而不是工作区 —— 2026-12-04 实测:只按 <repo> 比会把
//     主树自己判成「持久 worktree」违规 1 棵,`--purge --apply --force` 会冲着主仓去。
//     故两条都认:工作区根 或 `.git` 链接指向的 gitdir。
//   ② 唯一例外 = 提交链内部的一次性基线检出,落点必须在本仓 <repo>/.DevEnv/Temp 之下
//      (safe-commit / sync-cross-end-cascade 的 gate 归因面,秒级自动 dispose)。
//   ③ 其余一律违规:盘根散落 IHUI-AI-*、C:\IHUI-AI-deploy2、仓内 .worktrees/ 都算。
// 退出码:0=干净 / 1=有违规 / 2=未判定(读不到仓库或 git 失败)
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { existsSync, appendFileSync, mkdirSync, writeFileSync, readFileSync, unlinkSync, readdirSync, statSync, copyFileSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { resolvePowerShell } from '../lib/pwsh-bin.mjs'

const pexec = promisify(execFile)
const HERE = dirname(fileURLToPath(import.meta.url))
// IHUI_WORKTREE_BAN_REPO 仅作验收用的测试缝(自检时指向小仓),生产永远由脚本位置推导
const REPO = process.env.IHUI_WORKTREE_BAN_REPO
  ? resolve(process.env.IHUI_WORKTREE_BAN_REPO)
  : resolve(HERE, '..', '..')
const STATE_DIR = join(REPO, '.ihui-agent', 'state', 'worktree-ban')
const EVENTS = join(STATE_DIR, 'events.jsonl')
const WATCH_LOG = join(STATE_DIR, 'watch.log')
const PIDFILE = join(STATE_DIR, 'watch.pid')
const IS_WIN = process.platform === 'win32'

const argv = process.argv.slice(2)
const has = (f) => argv.includes(f)
const JSON_OUT = has('--json')
const FORCE = has('--force')
const APPLY = has('--apply')

function norm(p) {
  return resolve(p).replace(/[\\/]+$/, '').toLowerCase()
}

// git 解析:守护进程(计划任务/wscript 拉起)的 PATH 可能比交互 shell 窄,
// 2026-12-03 实测过一次"进程起来了却读不到 worktree"(git 解析失败被当成空输出)。
// 这里给一条绝对路径兜底,并把"成功但输出为空"判成失败(空输出绝不是合法结果)。
const GIT_EXE =
  process.env.IHUI_GIT_EXE || (IS_WIN ? 'C:\\Program Files\\Git\\cmd\\git.exe' : 'git')
let gitBin = 'git'

async function git(args, cwd = REPO, timeout = 180000) {
  for (const bin of gitBin === 'git' ? ['git', GIT_EXE] : [gitBin]) {
    try {
      const r = await pexec(bin, args, { cwd, encoding: 'utf8', windowsHide: true, timeout, maxBuffer: 64 * 1024 * 1024 })
      if (bin !== gitBin) gitBin = bin
      return { ok: true, out: (r.stdout || '').trim(), err: (r.stderr || '').trim(), code: 0 }
    } catch (e) {
      if (e && (e.code === 'ENOENT' || /not recognized|找不到/i.test(String(e.message || '')))) continue
      return { ok: false, out: (e.stdout || '').trim(), err: (e.stderr || e.message || '').trim(), code: e.code ?? 1 }
    }
  }
  return { ok: false, out: '', err: 'git 未找到', code: 127 }
}

/** 读出全部 worktree 条目(porcelain 解析);git 读不到 ⇒ null(未判定) */
export async function listWorktrees() {
  const r = await git(['worktree', 'list', '--porcelain'], REPO, 180000)
  // 成功但空输出 = 不可信(git 至少会打印主树),一律按"读不到"处理
  if (!r.ok || !r.out) return null
  return r.out
    .split(/\r?\n\r?\n/)
    .filter(Boolean)
    .map((b) => {
      const w = { path: '', head: '', branch: '', detached: false, locked: false, bare: false }
      for (const l of b.split(/\r?\n/)) {
        if (l.startsWith('worktree ')) w.path = l.slice(9)
        else if (l.startsWith('HEAD ')) w.head = l.slice(5)
        else if (l.startsWith('branch ')) w.branch = l.slice(7).replace(/^refs\/heads\//, '')
        else if (l === 'detached') w.detached = true
        else if (l.startsWith('locked')) w.locked = true
        else if (l === 'bare') w.bare = true
      }
      w.pathWin = IS_WIN ? w.path.replace(/\//g, sep) : w.path
      return w
    })
}

/** 唯一例外根:提交链的临时基线检出 */
function allowedRoots() {
  const roots = [norm(join(REPO, '.DevEnv', 'Temp'))]
  if (process.env.IHUI_WORKTREE_ALLOW_ROOT) roots.push(norm(process.env.IHUI_WORKTREE_ALLOW_ROOT))
  return roots
}

/**
 * `.git` 若是链接文件(gitdir: X),`git worktree list` 会把 X 当成主树路径打印。
 * 这里只读文件不吃 git,免得 classify 变成异步;读不到就返回空串,退回单一判据。
 */
function primaryGitdirLink() {
  try {
    const dot = join(REPO, '.git')
    if (statSync(dot).isDirectory()) return ''
    const m = /^gitdir:\s*(.+)$/im.exec(readFileSync(dot, 'utf8'))
    return m ? norm(resolve(REPO, m[1].trim())) : ''
  } catch {
    return ''
  }
}

const GITDIR_LINK = primaryGitdirLink()

export function classify(w) {
  const p = norm(w.pathWin)
  if (p === norm(REPO)) return { kind: 'main', reason: '仓库主树' }
  if (GITDIR_LINK && p === GITDIR_LINK) {
    return { kind: 'main', reason: '主树 gitdir(.git 为链接文件时 worktree list 打印的路径)' }
  }
  for (const root of allowedRoots()) {
    if (p === root || p.startsWith(root + sep)) {
      return { kind: 'temp-baseline', reason: '.DevEnv/Temp 下的一次性基线检出(提交链唯一例外)' }
    }
  }
  return { kind: 'forbidden', reason: '持久 worktree(本项目一律禁止)' }
}

async function dirtyCount(pathWin) {
  const r = await git(['status', '--porcelain', '--untracked-files=no'], pathWin, 60000)
  if (!r.ok) return { ok: false, n: -1 }
  return { ok: true, n: r.out ? r.out.split(/\r?\n/).filter(Boolean).length : 0 }
}

function dirSizeBytes(p) {
  let total = 0
  const stack = [p]
  while (stack.length) {
    const cur = stack.pop()
    let entries
    try {
      entries = readdirSync(cur, { withFileTypes: true })
    } catch {
      continue
    }
    for (const e of entries) {
      const fp = join(cur, e.name)
      if (e.isSymbolicLink()) continue
      if (e.isDirectory()) stack.push(fp)
      else {
        try {
          total += statSync(fp).size
        } catch {
          /* 占用中/无权限的跳过,只统计可见部分 */
        }
      }
    }
  }
  return total
}

function logEvent(obj) {
  try {
    mkdirSync(STATE_DIR, { recursive: true })
    appendFileSync(EVENTS, JSON.stringify({ ts: new Date().toISOString(), ...obj }) + '\n', 'utf8')
  } catch {
    /* 留痕失败不改判据 */
  }
}

export async function survey({ size = false } = {}) {
  const wts = await listWorktrees()
  if (!wts) return null
  const rows = []
  for (const w of wts) {
    const c = classify(w)
    const d = await dirtyCount(w.pathWin)
    const row = {
      path: w.pathWin,
      branch: w.branch || (w.detached ? '(detached)' : ''),
      head: w.head,
      locked: w.locked,
      kind: c.kind,
      reason: c.reason,
      dirty: d.n,
      dirtyKnown: d.ok,
    }
    if (size) row.sizeBytes = existsSync(w.pathWin) ? dirSizeBytes(w.pathWin) : 0
    rows.push(row)
  }
  // 盘根克隆壳:不是 worktree,但同样是"再复制一份仓库",一并纳入盘点
  const wtPaths = new Set(rows.map((r) => norm(r.path)))
  for (const p of await scanCloneShells(rows)) {
    if (wtPaths.has(norm(p))) continue // 已作为 worktree 报过,不重复计
    const alive = await gitAlive(p)
    const row = {
      path: p,
      branch: '',
      head: '',
      locked: false,
      kind: 'clone-shell',
      reason: alive ? '盘根整仓副本(等同重复克隆)' : '盘根残破副本(.git 已失效)',
      dirty: -1,
      dirtyKnown: false,
      gitAlive: alive,
    }
    if (size) row.sizeBytes = dirSizeBytes(p)
    rows.push(row)
  }
  return rows
}

function fmtGB(bytes) {
  return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB'
}

function printSurvey(rows, { size = false } = {}) {
  const bad = rows.filter((r) => r.kind === 'forbidden')
  const shells = rows.filter((r) => r.kind === 'clone-shell')
  console.log(`仓库: ${REPO}`)
  console.log(`worktree 总数: ${rows.length - shells.length}（合法 ${rows.length - shells.length - bad.length}，违规 ${bad.length}）`)
  for (const r of rows) {
    if (r.kind === 'clone-shell') continue
    const mark = r.kind === 'forbidden' ? '✗' : r.kind === 'main' ? '●' : '✓'
    const parts = [`${mark} ${r.path}`, r.branch, `dirty:${r.dirtyKnown ? r.dirty : '?'}`]
    if (r.locked) parts.push('LOCKED')
    if (size) parts.push(fmtGB(r.sizeBytes || 0))
    console.log('  ' + parts.join('  |  '))
    if (r.kind === 'forbidden') console.log(`      ↳ ${r.reason}`)
  }
  if (shells.length) {
    console.log(`盘根克隆壳: ${shells.length} 个（等同重复克隆，应为 0）`)
    for (const r of shells) {
      const parts = [`✗ ${r.path}`, r.reason]
      if (size) parts.push(fmtGB(r.sizeBytes || 0))
      console.log('  ' + parts.join('  |  '))
    }
  }
  return bad.length + shells.length
}

/* ────────────────────────── 克隆壳检测 ──────────────────────────
 * 守望只管 git worktree list,抓不到"在盘根整仓复制"这种更常见的重复占用。
 * 这里按盘根扫描 IHUI-AI-* 目录,判定它是不是一份仓库副本。
 * 明确不碰:数据库、备份、模型、构建产物、语音工作区等既有归属目录。 */
const CLONE_PREFIX = /^IHUI-AI-/i
const CLONE_SAFE = new Set(
  [
    'C:\\IHUI-AI',
    'C:\\IHUI-PGDATA',
    'D:\\IHUI-PGDATA',
    'D:\\IHUI-PG-RECOVER-20261201',
    'D:\\IHUI-ISO-PGDATA',
    'D:\\IHUI-BACKUPS',
    'D:\\IHUI-AI-models',
    'D:\\IHUI-Work',
    'D:\\IHUI-Build',
    'D:\\ihui-tmp',
    'C:\\IHUI-Build',
    'C:\\IHUI-AI-voice-new',
  ].map((p) => norm(p))
)
const CLONE_ROOTS = ['C:\\', 'D:\\']

/** 盘根的系统/宿主目录:内容判据一律不碰(它们本来就不是谁的仓库副本) */
const CLONE_SYS_NAMES = new Set(
  [
    'windows',
    'program files',
    'program files (x86)',
    'programdata',
    'users',
    'system volume information',
    '$recycle.bin',
    'recovery',
    'perflogs',
    'temp',
    'config.msi',
    'documents and settings',
    'msocache',
    '$windows.~bt',
    '$windows.~ws',
    'devtools',
    'devcaches',
    // 待回收隔离区:已判死刑的仓库副本先 rename 到这里(同卷 rename 是秒级,盘点面立刻干净),
    // 再由低优先级进程慢慢删。只收"已认定是副本、正在删除中"的目录,不是逃逸检测的通道,
    // 因此不进违规清单、也不进自动回收射程。
    '_reclaim',
  ].map((s) => s.toLowerCase())
)

/** 目录是否像一份仓库副本:
 *  - 有 .git(目录或 gitfile) ⇒ 是克隆或 worktree 残片
 *  - 或者顶层 >=2 个仓库标志目录(apps/packages/scripts/sdks/products/protocol) ⇒ 整仓复制(连 .git 一起删过也算)
 *  - 或者像一个 .next 构建产物副本(server+static+package.json) ⇒ 构建缓存副本 */
const CLONE_MARKERS = ['apps', 'packages', 'scripts', 'sdks', 'products', 'protocol']
function looksLikeRepoCopy(p) {
  try {
    if (existsSync(join(p, '.git'))) return true
    let n = 0
    for (const d of CLONE_MARKERS) if (existsSync(join(p, d))) n++
    if (n >= 2) return true
    // .next 构建产物副本:server + static + (types|trace|turbopack|BUILD_ID)
    if (
      existsSync(join(p, 'server')) &&
      existsSync(join(p, 'static')) &&
      ['types', 'trace', 'turbopack', 'BUILD_ID', 'package.json'].some((d) => existsSync(join(p, d)))
    )
      return true
    return false
  } catch {
    return false
  }
}

/** .git 是否还能用(git 认得它) */
async function gitAlive(p) {
  const r = await git(['rev-parse', '--git-dir'], p, 20000)
  return r.ok
}

/** 扫描盘根的克隆壳
 * 2026-12-03 实测补洞:旧判据只看名字里有没有 `IHUI-AI-` 前缀,于是
 * `C:\IE` 这种"整仓骨架副本(110MB/3466 项/packages+products+scripts+sdks 全在,
 * 只是没跟着 .git 一起拷)"完全扫不到。现在改成双判据:
 *   ① 命名命中 `IHUI-AI-*` ⇒ 候选(再用内容确认,避免误伤同名前缀的正当目录);
 *   ② 命名不命中 ⇒ 只要盘根顶层 >=2 个仓库标志目录,且 `.git` 不存在或已失效 ⇒ 也算副本。
 * 系统目录走白名单,绝不去判。
 */
async function scanCloneShells(registeredWts = []) {
  const out = []
  const wts = new Set(
    registeredWts
      .map((w) => (typeof w === 'string' ? w : w && (w.pathWin || w.path) ? String(w.pathWin || w.path) : ''))
      .filter(Boolean)
      .map((p) => norm(p))
  )
  for (const root of CLONE_ROOTS) {
    let entries
    try {
      entries = readdirSync(root, { withFileTypes: true })
    } catch {
      continue
    }
    for (const e of entries) {
      if (!e.isDirectory() || e.isSymbolicLink()) continue
      if (CLONE_SYS_NAMES.has(e.name.toLowerCase())) continue
      const p = join(root, e.name)
      if (CLONE_SAFE.has(norm(p))) continue
      if (wts.has(norm(p))) continue // 已登记 worktree 归 worktree 那条线判,不重复计数
      const named = CLONE_PREFIX.test(e.name)
      let entries2 = []
      try {
        entries2 = readdirSync(p)
      } catch {
        continue
      }
      if (entries2.length === 0) {
        if (named) out.push(p) // 空壳目录:纯垃圾(只收带项目前缀的,盘根空目录不归本项目管)
        continue
      }
      if (!looksLikeRepoCopy(p)) continue
      // 内容判据这一档只收"没有活 .git"的:活 git 是别人正经仓库,不是残壳
      if (!named && (await gitAlive(p))) continue
      out.push(p)
    }
  }
  return out
}

function sanitize(s) {
  return String(s || 'detached')
    .replace(/[^\w.-]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60)
}

/**
 * 深度删除:给"整仓克隆壳"用。
 * 克隆壳里通常带着 node_modules(几十万个小文件),D 盘是机械硬盘,单条 rmdir 的
 * 180s 超时根本删不完 —— 实测 294k 文件要跑几小时。这里改成"多轮长超时 + 改名兜底",
 * 只要还在删就继续,绝不因为超时改判成"删不掉"。
 */
async function deepRemoveDir(p, { rounds = 3, timeoutMs = 30 * 60 * 1000 } = {}) {
  for (let i = 0; i < rounds; i++) {
    if (!existsSync(p)) return true
    try {
      if (IS_WIN) {
        // 扩展长度前缀:Next 构建产物里有超长文件名,裸路径会报 "handle is invalid"
        await pexec('cmd', ['/c', 'rd', '/s', '/q', `\\\\?\\${p}`], { windowsHide: true, timeout: timeoutMs })
        if (existsSync(p)) await pexec('cmd', ['/c', 'rd', '/s', '/q', p], { windowsHide: true, timeout: timeoutMs })
      } else {
        await pexec('rm', ['-rf', p], { windowsHide: true, timeout: timeoutMs })
      }
    } catch {
      /* 超时/占用:下一轮继续 */
    }
  }
  return !existsSync(p)
}

/** 删除目录(异步,避免阻塞守望事件循环;占用中的文件跳过,不因此改判据)
 *  2026-12-03 修:旧版删不净时"改名摘走"(rename 到 <path>.deleted-<ts>)—— 实测这是
 *  磁盘被吃光的隐形原因:改名只是把垃圾藏起来,数据一字节没少,还会攒出 D:\_wt-trash
 *  这种没人再看的目录。现在改为"删不净就原地留着 + 记失败",绝不改名。 */
async function forceRemoveDir(p) {
  const ok = await deepRemoveDir(p, { rounds: 2, timeoutMs: 10 * 60 * 1000 })
  if (!ok) {
    logEvent({ ev: 'remove-failed', path: p, note: '占用或权限拦住,原地保留(不改名、不藏垃圾)' })
  }
  return ok
}

/** 删除前抢救:把未跟踪/未提交的小文件(≤2MB)拷进 state 目录,防并发会话的刚写笔记被一起带走 */
async function salvageSmallFiles(w) {
  const key = norm(w.pathWin).replace(/[\\/:]+/g, '-').slice(0, 60)
  const dir = join(STATE_DIR, 'salvage', key)
  let copied = 0
  let bytes = 0
  const budget = 20 * 1024 * 1024
  const maxFile = 2 * 1024 * 1024
  const st = await git(['status', '--porcelain', '--untracked-files=all'], w.pathWin)
  if (!st.ok) return { copied, bytes }
  for (const line of st.out.split(/\r?\n/)) {
    if (!line || line.startsWith(' D') || line.startsWith('D ')) continue
    const rel = line.slice(3).trim().replace(/^"|"$/g, '')
    if (!rel || rel.includes('->')) continue
    const src = join(w.pathWin, rel)
    try {
      const s = statSync(src)
      if (!s.isFile() || s.size > maxFile) continue
      if (bytes + s.size > budget) break
      const dst = join(dir, rel)
      mkdirSync(dirname(dst), { recursive: true })
      copyFileSync(src, dst)
      copied++
      bytes += s.size
    } catch {
      /* 单个文件跳过不影响判决 */
    }
  }
  return { copied, bytes }
}

/** 回收一棵违规树:先保活独有提交,再删检出,最后 prune */
export async function purgeOne(w, { force = false } = {}) {
  const out = { path: w.pathWin, action: 'skip', ok: false, note: '' }
  if (norm(w.pathWin) === norm(REPO)) {
    out.note = '主树永不删'
    return out
  }
  if (!existsSync(w.pathWin)) {
    await git(['worktree', 'prune'])
    out.action = 'prune'
    out.ok = true
    out.note = '目录已不存在,摘掉注册项'
    return out
  }
  if (w.locked) {
    out.note = 'worktree 被 lock,先人工 unlock'
    return out
  }
  const d = await dirtyCount(w.pathWin)
  if (!d.ok) {
    out.note = 'git status 读不到(目录损坏或被占用)'
    return out
  }
  if (d.n > 0 && !force) {
    out.note = `未提交改动 ${d.n} 项,拒绝自动回收(确认后加 --force)`
    return out
  }

  // 删前抢救:小文件先落到 state 里,大件(node_modules 等)不救 —— 那是要清的东西
  const sv = await salvageSmallFiles(w)
  if (sv.copied) out.salvaged = sv

  // 保活:本次要强删或分支未并入 HEAD ⇒ 先打 lost-commit 标签
  if (w.head) {
    const merged = (await git(['merge-base', '--is-ancestor', w.head, 'HEAD'])).ok
    if (!merged || force) {
      const tag = `lost-commit/${sanitize(w.branch || 'detached')}-${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}`
      const exists = (await git(['tag', '--list', tag])).out
      if (!exists) await git(['tag', tag, w.head])
      out.tag = tag
    }
  }

  const args = force ? ['worktree', 'remove', '--force', '--force', w.pathWin] : ['worktree', 'remove', '--force', w.pathWin]
  const rm = await git(args, REPO, 120000)
  if (!rm.ok) {
    const gone = await forceRemoveDir(w.pathWin)
    await git(['worktree', 'prune'])
    out.ok = gone
    out.action = gone ? 'rm+prune' : 'failed'
    out.note = gone ? `git remove 失败(${(rm.err || '').split('\n')[0] || '未知'}),已强删目录并 prune` : `删除失败:${rm.err}`
    return out
  }
  await git(['worktree', 'prune'])
  out.ok = true
  out.action = 'remove'
  return out
}

export async function purgeAll(rows, { force = false, apply = false } = {}) {
  const targets = rows.filter((r) => r.kind === 'forbidden' || r.kind === 'clone-shell')
  const results = []
  for (const t of targets) {
    if (!apply) {
      results.push({ path: t.path, action: 'dry-run', ok: false, note: `${t.kind}（未加 --apply,不动）` })
      continue
    }
    // 克隆壳不是 worktree:不走 git worktree remove,直接删目录(深度删除,抗超时)
    if (t.kind === 'clone-shell') {
      const gone = await deepRemoveDir(t.path)
      const r = { path: t.path, action: gone ? 'rmdir' : 'failed', ok: gone, note: t.reason || '' }
      results.push(r)
      logEvent({ ev: 'purge-clone-shell', ...r })
      continue
    }
    const r = await purgeOne(t, { force })
    results.push(r)
    logEvent({ ev: 'purge', ...r })
  }
  return results
}

/** 取证:采集当前所有 git 进程的命令行(定位"谁在建 worktree") */
async function captureGitCreators() {
  const ps = [
    '-NoProfile',
    '-NonInteractive',
    '-Command',
    "Get-CimInstance Win32_Process -Filter \"Name='git.exe'\" | Select-Object ProcessId,ParentProcessId,CommandLine | ConvertTo-Json -Compress",
  ]
  const r = await pexec(resolvePowerShell(), ps, { encoding: 'utf8', windowsHide: true, timeout: 20000 }).catch(() => ({ stdout: '' }))
  const raw = (r.stdout || '').trim()
  if (!raw) return []
  let arr
  try {
    arr = JSON.parse(raw)
  } catch {
    return []
  }
  return (Array.isArray(arr) ? arr : [arr])
    .filter((x) => x && x.CommandLine && /worktree/i.test(x.CommandLine))
    .map((x) => ({ pid: x.ProcessId, ppid: x.ParentProcessId, cmd: x.CommandLine }))
}

/** 读 worktree 的 lock 原因(人写的"别动我"理由),取不到返回空串 */
function lockReason(key) {
  try {
    const id = norm(key).split(/[\\/]/).pop()
    const p = join(REPO, '.git', 'worktrees', id, 'locked')
    if (!existsSync(p)) return ''
    return readFileSync(p, 'utf8').trim().replace(/\s+/g, ' ').slice(0, 120)
  } catch {
    return ''
  }
}

/** 树里最近 windowMs 内是否有文件被改动(判断"有人正在干活") */
function recentlyActive(pathWin, windowMs) {
  const cut = Date.now() - windowMs
  const roots = [pathWin]
  let checked = 0
  while (roots.length && checked < 400) {
    const cur = roots.pop()
    let entries
    try {
      entries = readdirSync(cur, { withFileTypes: true })
    } catch {
      continue
    }
    for (const e of entries) {
      if (e.name === 'node_modules' || e.name === '.git') continue
      const fp = join(cur, e.name)
      let st
      try {
        st = statSync(fp)
      } catch {
        continue
      }
      if (st.mtimeMs > cut) return true
      checked++
      if (checked >= 400) return false
      if (e.isDirectory() && !e.isSymbolicLink()) roots.push(fp)
    }
  }
  return false
}

function wlog(line) {
  try {
    mkdirSync(STATE_DIR, { recursive: true })
    appendFileSync(WATCH_LOG, `${new Date().toISOString()} ${line}\n`, 'utf8')
  } catch {
    /* 日志失败不阻断守望 */
  }
}

/**
 * 常驻守望:单实例 + 定时轮询。
 * 不用 fs.watch 的原因(2026-12-02 实测):建树瞬间就冲进去查状态/删树,会和 `git worktree add`
 * 自己的锁互相卡死(`git add` 悬停 2 分钟以上)。轮询 + 静默期(silent window)是安全形态:
 * 新建树先登记,等 settle 期满、锁释放、且工作区干净,才动手删。
 */
async function watchMode() {
  mkdirSync(STATE_DIR, { recursive: true })
  if (existsSync(PIDFILE)) {
    const old = Number(readFileSync(PIDFILE, 'utf8').trim())
    if (old) {
      try {
        process.kill(old, 0)
        console.error(`[worktree-ban] 已有守望进程 pid=${old},本次退出`)
        return
      } catch {
        /* 死 pid,接管 */
      }
    }
  }
  writeFileSync(PIDFILE, String(process.pid), 'utf8')
  wlog(`watch start pid=${process.pid} repo=${REPO}`)

  // 存量树一律登记为"已知":只由人工 --purge 处理,守望绝不代删
  const known = new Set()
  const seen = new Map() // key -> { firstSeen, tries }
  // 2026-12-03 修:实测出现过 `git worktree list` 返回空 → baseline 记成 0 → 所有存量树瞬间
  // 变成"新树"、本来该保护的对象成了回收目标。宁可不跑,也不许在"未判定"的基线上动手。
  const wtAdminDir = join(REPO, '.git', 'worktrees')
  let initial = null
  let tries = 0
  // 取不到可信基线就一直等:退出等于"没人看守",比晚点看守危险得多。
  // 2026-12-03 实测:机械盘被大量删除打满时,`git worktree list` 会超时 ⇒ 旧版直接 exit 2,
  // 守望就静默消失了。现在改成无限重试(每分钟只留一条日志,避免刷屏)。
  while (!initial) {
    tries++
    const got = await listWorktrees()
    const adminCount = existsSync(wtAdminDir) ? readdirSync(wtAdminDir).length : 0
    // 主树恒在 ⇒ 至少要 1 条;登记的每棵 linked 树在 .git/worktrees 下各有一个目录
    if (got && got.length >= 1 && got.length >= adminCount) {
      initial = got
      break
    }
    if (tries === 1 || tries % 12 === 0) {
      wlog(`baseline 未判定(读到 ${got ? got.length : '失败'} 条,登记面 ${adminCount} 条),继续等待`)
    }
    await new Promise((r) => setTimeout(r, 5000))
  }
  for (const w of initial) known.add(norm(w.pathWin))
  wlog(`baseline: ${initial.length} worktrees registered; new ones will be reaped`)

  const SETTLE_MS = Number(process.env.IHUI_WORKTREE_BAN_SETTLE_MS || 20000)
  const POLL_MS = Number(process.env.IHUI_WORKTREE_BAN_POLL_MS || 5000)
  // 活跃窗口:树里近 N 分钟有文件改动 ⇒ 视为"有人在干活",不回收
  const ACTIVE_WINDOW_MS = Number(process.env.IHUI_WORKTREE_BAN_ACTIVE_MS || 30 * 60 * 1000)
  // 克隆壳:闲置多久才允许回收(git 失效的残破副本)
  const CLONE_IDLE_MS = Number(process.env.IHUI_WORKTREE_BAN_CLONE_IDLE_MS || 60 * 60 * 1000)
  // 克隆壳自动回收开关:默认**关**。
  // 2026-12-03 事故:机械盘上一次性删 29.5 万个小文件,把磁盘 I/O 队列打满,
  // Redis 被拖死 → 8802/8803 起不来 → 整机近乎不可用。教训是"自动回收整仓副本"
  // 这种重 I/O 动作不该由常驻守望在后台悄悄做。默认只盘点、只取证、只报警,
  // 真删由人显式放行(IHUI_WORKTREE_BAN_REAP_CLONES=1)或在维护窗口用 --purge 做。
  const REAP_CLONES = process.env.IHUI_WORKTREE_BAN_REAP_CLONES === '1'

  let busy = false
  let busySince = 0
  const tick = async () => {
    if (busy) return
    busy = true
    busySince = Date.now()
    try {
      const rows = await listWorktrees()
      if (!rows) return
      const now = Date.now()
      for (const w of rows) {
        const c = classify(w)
        if (c.kind !== 'forbidden') continue
        const key = norm(w.pathWin)
        if (known.has(key)) {
          // 已知的存量树:仅当目录已消失时摘注册项,绝不删用户现场
          if (!existsSync(w.pathWin)) {
            await git(['worktree', 'prune'])
            known.delete(key)
            wlog(`orphan pruned: ${w.pathWin}`)
          }
          continue
        }
        const s = seen.get(key)
        if (!s) {
          seen.set(key, { firstSeen: now, tries: 0 })
          wlog(`new worktree spotted: ${w.pathWin} (静默期 ${SETTLE_MS}ms)`)
          // 取证:此刻正在跑的 git 进程,就是"建树的人"
          const who = await captureGitCreators()
          if (who.length) {
            wlog(`  取证: ${who.map((x) => `pid${x.pid} ${x.cmd.slice(0, 150)}`).join(' | ')}`)
          }
          logEvent({ ev: 'spotted', path: w.pathWin, creators: who })
          continue
        }
        if (now - s.firstSeen < SETTLE_MS) continue

        // lock = 有人显式写下"别动我"(例如"交付中,禁止自动清理")。
        // 守望绝不越过人工意愿:只报告,永不 unlock、永不删。
        if (w.locked) {
          if (!s.reported) {
            s.reported = true
            const reason = lockReason(key)
            wlog(`LOCKED 不回收(人工显式锁定): ${w.pathWin}${reason ? ` · ${reason}` : ''}`)
            logEvent({ ev: 'locked-skip', path: w.pathWin, note: reason || '人工锁定' })
          }
          continue
        }

        // 活跃保护:最近 ACTIVE_WINDOW_MS 内还有文件改动 ⇒ 有人正在这棵树里干活,
        // 即使没有 lock 也不动它(避免把并发会话的现场清掉)
        if (recentlyActive(w.pathWin, ACTIVE_WINDOW_MS)) {
          if (!s.activeNote) {
            s.activeNote = true
            wlog(`ACTIVE 不回收(近 ${Math.round(ACTIVE_WINDOW_MS / 60000)} 分钟内有改动): ${w.pathWin}`)
            logEvent({ ev: 'active-skip', path: w.pathWin })
          }
          continue
        }

        const r = await purgeOne(w, { force: false })
        wlog(`reap → ${w.pathWin} ${r.action} ${r.ok ? 'OK' : ''} ${r.note || ''}`)
        logEvent({ ev: 'auto-reap', ...r })
        if (r.ok) {
          known.add(key)
          seen.delete(key)
        } else {
          s.tries++
          if (s.tries >= 3) {
            known.add(key)
            seen.delete(key)
            wlog(`回收失败 3 次,交人工: ${w.pathWin} (${r.note})`)
          }
        }
      }
      for (const key of [...seen.keys()]) {
        if (key.startsWith('shell:')) continue
        if (!rows.some((r) => norm(r.pathWin) === key)) seen.delete(key)
      }

      // 盘根克隆壳:新出现即取证留痕;只有"git 已失效 + 闲置超窗"的残破副本才自动回收
      const shellSet = new Set()
      for (const p of await scanCloneShells(rows)) {
        const skey = 'shell:' + norm(p)
        shellSet.add(skey)
        if (known.has(skey)) continue
        const alive = await gitAlive(p)
        const ss = seen.get(skey)
        if (!ss) {
          seen.set(skey, { firstSeen: now, tries: 0 })
          const who = await captureGitCreators()
          wlog(`new clone shell spotted: ${p} (git ${alive ? '有效' : '已失效'})`)
          if (who.length) wlog(`  取证: ${who.map((x) => `pid${x.pid} ${x.cmd.slice(0, 150)}`).join(' | ')}`)
          logEvent({ ev: 'clone-shell-spotted', path: p, gitAlive: alive, creators: who })
          continue
        }
        if (REAP_CLONES && !alive && now - ss.firstSeen > CLONE_IDLE_MS && !recentlyActive(p, CLONE_IDLE_MS)) {
          const gone = await deepRemoveDir(p)
          await git(['worktree', 'prune'])
          wlog(`残破克隆壳回收${gone ? '成功' : '未净'}: ${p}`)
          logEvent({ ev: 'clone-shell-reaped', path: p, gone })
          if (gone) {
            known.add(skey)
            seen.delete(skey)
          }
        }
      }
      for (const skey of [...seen.keys()]) {
        if (skey.startsWith('shell:') && !shellSet.has(skey)) seen.delete(skey)
      }
    } finally {
      busy = false
    }
  }

  const stop = () => {
    try {
      unlinkSync(PIDFILE)
    } catch {}
    wlog('watch stop')
    process.exit(0)
  }
  // 2026-12-03 修:这几个处理器原先挂在第一次 tick 之后 —— tick 里任何一次未捕获异常都会让
  // 进程静默死掉(隐藏窗口里连报错都看不见)。提到 tick 之前,保证"第一次 tick 出错"也留痕。
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
  process.on('uncaughtException', (e) => wlog(`uncaught: ${e.stack || e.message}`))
  process.on('unhandledRejection', (e) => wlog(`unhandled: ${e && (e.stack || e.message || e)}`))

  setInterval(() => {
    // 事件循环被某个 await 拖住超过 100s ⇒ 放弃本轮,下轮重来,避免守望整体停摆
    if (busy && Date.now() - busySince > 100000) {
      wlog(`tick 超时 ${Math.round((Date.now() - busySince) / 1000)}s,强制解锁下一轮`)
      busy = false
    }
    tick()
  }, POLL_MS)
  await tick()

  // 长驻:永不退出
  await new Promise(() => {})
}

async function main() {
  const mode = has('--watch') ? 'watch' : has('--purge') ? 'purge' : 'status'
  if (mode === 'watch') return watchMode()

  const rows = await survey({ size: has('--size') })
  if (!rows) {
    console.error('❌ 未判定:git worktree list 读不到(仓库不可用)')
    return process.exit(2)
  }
  if (JSON_OUT) {
    const bad = rows.filter((r) => r.kind === 'forbidden' || r.kind === 'clone-shell')
    const shells = rows.filter((r) => r.kind === 'clone-shell').length
    console.log(
      JSON.stringify({ repo: REPO, total: rows.length, forbidden: bad.length - shells, cloneShells: shells, rows }, null, 2)
    )
    return process.exit(bad.length ? 1 : 0)
  }
  const bad = printSurvey(rows, { size: has('--size') })

  if (mode === 'purge') {
    const res = await purgeAll(rows, { force: FORCE, apply: APPLY })
    for (const r of res) console.log(`  ${r.ok ? '✔' : '·'} ${r.path} → ${r.action} ${r.note || ''}`)
    if (!APPLY) console.log('提示:加 --apply 才会真删。脏树默认拒绝,确认要删才加 --force。')
  }
  if (bad && !has('--purge')) console.log(`❌ 违规 ${bad} 棵(应为 0)`)
  process.exit(bad ? 1 : 0)
}

// 入口守卫:只有被 node 直接执行才跑 main。本文件落在 scripts/**.mjs 射程内,
// 门194 明令不得顶层裸 main()(被 import 时会连带执行整个盘点流程)。
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
