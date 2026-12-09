// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 推送内容级核对（2026-12-09 立）。
 *
 * 立因（真实事故）：同一轮里两次出现「sha 相等但关键内容没落在远端」——
 *   ① 我的 ChatScreen 自动发送改动被别的会话在合并时按"取对侧"回退，本地 push 链上 sha 对得上，
 *      但 `git show origin/main:ChatScreen.tsx` 里根本没有 `sendRef.current(pendingAsk)`；
 *   ② 验收截图资产被一笔批量摘除误删，报告引用的证据在远端悬空。
 * 只看 sha 相等不够，必须按「探针表」逐个到远端 ref 上读内容。
 *
 * 用法：
 *   node scripts/verify-push-content.mjs                          # 默认 origin/main
 *   node scripts/verify-push-content.mjs --remote gitee --ref main
 *   node scripts/verify-push-content.mjs --ref HEAD               # 提交后本地自证
 *   node scripts/verify-push-content.mjs --probes <自定义 json>
 * 结论：PUSH-CONTENT state=ok|bad|undetermined checks=<n> failed=<k>（失败逐条点名）
 * 探针表单源：scripts/data/push-content-probes.json（每项 { path, mustExist? , requirePattern?, reason }）
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const DEFAULT_PROBES = 'scripts/data/push-content-probes.json'
const ENTRY_REL = 'scripts/verify-push-content.mjs'

/**
 * 纯函数：按探针表判定（readFile 返回 null 表示该路径在判定面不存在）。
 * @param {{path:string,mustExist?:boolean,requirePattern?:string,reason?:string}[]} probes
 * @param {(p:string)=>string|null} readFile
 */
export function evaluateProbes(probes, readFile) {
  const failed = []
  for (const p of probes) {
    const content = readFile(p.path)
    if (content == null) {
      failed.push({ path: p.path, why: 'missing', reason: p.reason ?? '' })
      continue
    }
    if (p.requirePattern && !content.includes(p.requirePattern)) {
      failed.push({ path: p.path, why: 'no-pattern', pattern: p.requirePattern, reason: p.reason ?? '' })
    }
  }
  return { checks: probes.length, failed }
}

function git(args) {
  // §5b：派生 git 必须显式接管 stdio（门 193），并 windowsHide 防弹窗
  return execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
}

function parseArgs(argv) {
  const out = { remote: 'origin', ref: 'main', probes: DEFAULT_PROBES }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--remote') out.remote = argv[++i] ?? out.remote
    else if (a === '--ref') out.ref = argv[++i] ?? out.ref
    else if (a === '--probes') out.probes = argv[++i] ?? out.probes
  }
  return out
}

/** 解析目标 sha：HEAD 用本地，其余走 ls-remote。拿不到 ⇒ null（未判定）。 */
function resolveSha(remote, ref) {
  if (ref === 'HEAD') {
    try {
      return git(['rev-parse', 'HEAD']).trim()
    } catch {
      return null
    }
  }
  try {
    const line = git(['ls-remote', '--heads', remote, ref]).trim()
    if (!line) return null
    return line.split('\t')[0]
  } catch {
    return null
  }
}

function main() {
  const { remote, ref, probes } = parseArgs(process.argv.slice(2))

  let list
  try {
    list = JSON.parse(fs.readFileSync(path.join(ROOT, probes), 'utf8'))
  } catch (e) {
    console.log(`PUSH-CONTENT state=undetermined reason=probes-read-failed detail=${String(e?.message ?? e).slice(0, 120)}`)
    process.exit(2)
  }
  if (!Array.isArray(list) || list.length === 0) {
    console.log('PUSH-CONTENT state=undetermined reason=probes-empty')
    process.exit(2)
  }

  const sha = resolveSha(remote, ref)
  if (!sha) {
    console.log(`PUSH-CONTENT state=undetermined ref=${remote}/${ref} reason=ref-unresolvable`)
    process.exit(2)
  }

  const readAt = (p) => {
    try {
      return git(['show', `${sha}:${p}`])
    } catch {
      return null
    }
  }

  const { checks, failed } = evaluateProbes(list, readAt)
  const state = failed.length === 0 ? 'ok' : 'bad'
  console.log(
    `PUSH-CONTENT state=${state} ref=${remote}/${ref}@${sha.slice(0, 8)} checks=${checks} failed=${failed.length}`,
  )
  for (const f of failed) {
    const why = f.why === 'missing' ? '内容不存在' : `缺少关键行「${f.pattern}」`
    console.log(`  ❌ ${f.path} → ${why}${f.reason ? `（${f.reason}）` : ''}`)
  }
  process.exit(state === 'ok' ? 0 : 1)
}

const invoked = process.argv[1] ? path.resolve(process.argv[1]) : ''
if (invoked.endsWith(ENTRY_REL) || invoked.endsWith('verify-push-content.mjs')) {
  main()
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
