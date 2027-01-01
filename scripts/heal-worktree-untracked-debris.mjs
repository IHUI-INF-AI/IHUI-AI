// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * scripts/heal-worktree-untracked-debris.mjs —— 「git 已删、磁盘残留」的未跟踪文件自愈清扫（2027-01-01 立）。
 *
 * 立因（当天实测）：本机多席落地走 commit-tree / 旁路推进 HEAD，不 checkout 工作树；一次删文件的
 * 提交落地后，磁盘上那份旧文件留成了未跟踪残留。它不挡 git merge，却会被「扫工作树」的构建守门
 * （如 check-no-glass）当成现行源码命中 ⇒ 整轮 build-fail（2027-01-01 17:24 因此挂过：三个早已
 * 从 git 删除的 miniapp 组件文件残留在盘上）。
 *
 * 判据（三条同时成立才判残留，任一不成立一律不碰）：
 *   ① 该路径现在是未跟踪文件（git ls-files --others --exclude-standard）；
 *   ② 该路径在历史里被删除过（git log --diff-filter=D）；
 *   ③ 磁盘这份的内容 sha（git blob 口径）==「删除它的那一枚提交的父版本」的 blob。
 *      ⇒ 内容零独有信息（随时 git show <del>^:<path> 可取回），删的是旧版本尸体，不是谁的在飞编辑。
 *   注：「删过但内容变了」的不碰（那可能有人在写或重新放了新内容）。
 *
 * 用法：
 *   node scripts/heal-worktree-untracked-debris.mjs                 # 只报告（有残留 ⇒ exit 1）
 *   node scripts/heal-worktree-untracked-debris.mjs --apply         # 删除残留
 *   node scripts/heal-worktree-untracked-debris.mjs --apply --dry-run   # dry-run 优先（不删）
 *   node scripts/heal-worktree-untracked-debris.mjs --json          # 机器可读输出
 *   node scripts/heal-worktree-untracked-debris.mjs --repo <dir>    # 指定仓库目录（默认 cwd）
 * 退出码：0 = 无残留 / 清理成功；1 = 只报告档发现残留；2 = 未判定（git 命令失败）。
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const argv = process.argv.slice(2)
const has = (name) => argv.includes(name)
const valOf = (name) => {
  const i = argv.indexOf(name)
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : ''
}
const JSON_OUT = has('--json')
const APPLY = has('--apply') && !has('--dry-run')

function git(args, opts = {}) {
  return execFileSync('git', ['-c', 'core.quotepath=false', ...args], {
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 1 << 28,
    ...opts,
  })
}

let root = ''
try {
  const base = valOf('--repo') || process.cwd()
  root = git(['-C', base, 'rev-parse', '--show-toplevel']).trim()
} catch (e) {
  console.error('未判定：取不到仓库根（git rev-parse --show-toplevel 失败）：' + (e && e.message ? e.message : e))
  process.exit(2)
}
if (!root) {
  console.error('未判定：仓库根为空')
  process.exit(2)
}

let untracked = []
let deletedLog = ''
try {
  untracked = git(['-C', root, 'ls-files', '--others', '--exclude-standard']).split(/\r?\n/).filter(Boolean)
  deletedLog = git(['-C', root, 'log', '--diff-filter=D', '--name-only', '--format='])
} catch (e) {
  console.error('未判定：git 枚举失败：' + (e && e.message ? e.message : e))
  process.exit(2)
}

const deletedSet = new Set(deletedLog.split(/\r?\n/).map((s) => s.trim()).filter(Boolean))
const candidates = untracked.filter((f) => deletedSet.has(f))

function blobShaOfFile(abs) {
  const buf = fs.readFileSync(abs)
  return crypto.createHash('sha1').update(Buffer.concat([Buffer.from('blob ' + buf.length + '\0'), buf])).digest('hex')
}

const debris = []
for (const rel of candidates) {
  const abs = path.join(root, ...rel.split('/'))
  let st
  try { st = fs.lstatSync(abs) } catch { continue }
  if (!st.isFile() || st.isSymbolicLink()) continue
  let delCommit = ''
  try {
    delCommit = git(['-C', root, 'log', '--diff-filter=D', '--format=%H', '-1', '--', rel]).trim()
  } catch { continue }
  if (!delCommit) continue
  let oldBlob = ''
  try { oldBlob = git(['-C', root, 'rev-parse', delCommit + '^:' + rel]).trim() } catch { continue }
  if (!/^[0-9a-f]{40}$/.test(oldBlob)) continue
  let curSha = ''
  try { curSha = blobShaOfFile(abs) } catch { continue }
  if (curSha === oldBlob) debris.push({ path: rel, deletedBy: delCommit.slice(0, 10), blob: oldBlob.slice(0, 10) })
}

const removed = []
const failed = []
if (APPLY) {
  for (const d of debris) {
    const abs = path.join(root, ...d.path.split('/'))
    try { fs.unlinkSync(abs); removed.push(d.path) } catch (e) { failed.push(d.path + ' :: ' + (e && e.message ? e.message : e)) }
  }
}

if (JSON_OUT) {
  console.log(JSON.stringify({ root, untracked: untracked.length, candidates: candidates.length, debris: debris.length, applied: APPLY, removed, failed }, null, 2))
} else {
  console.log('heal-worktree-untracked-debris: 未跟踪 ' + untracked.length + ' 个，其中历史删过 ' + candidates.length + ' 个，残留 ' + debris.length + ' 个' + (APPLY ? '（--apply）' : '（只报告）'))
  for (const d of debris) console.log('  DEBRIS ' + d.path + '  (deletedBy=' + d.deletedBy + ', blob=' + d.blob + ')')
  if (APPLY) {
    if (removed.length) console.log('  已删除 ' + removed.length + ' 个残留')
    for (const f of failed) console.log('  WARN 删除失败 ' + f)
  }
}

if (failed.length) process.exit(1)
if (!APPLY && debris.length) process.exit(1)
process.exit(0)
