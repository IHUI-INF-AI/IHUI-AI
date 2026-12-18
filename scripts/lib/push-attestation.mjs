#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 推送门结果凭证:让"同一棵树只跑一次 5 分钟门"成为可判定的事实,而不是口头信任。
//
// 立因(2026-12-11):多席并发下每次 push 都要串行跑一遍完整 push 门(实测 5~20 分钟),
// 远端在这段时间持续前移 ⇒ 门跑完必然 non-FF;等锁又要等满 stale 期 ⇒ 整个仓的落地面
// 长期停摆(本席连续 12 轮收敛作废、8 枚 push 挂死 5~19 分钟)。凭证把"跑门"与"落远端"
// 解耦:推送腿先对有提交的树跑门,把结论写进本地凭证;钩子看到同一棵树的成功凭证就跳过重跑。
//
// 信任边界:凭证落在 .ihui-agent/state(被 .gitignore 全目录忽略),只有本地写者能写;
// 判据是 git 的树对象哈希,同一棵树 = 同一份内容,不存在"内容变了凭证还对得上"。
// 用法:
//   node scripts/lib/push-attestation.mjs check [--ref <rev>] [--max-age <秒>] [--json]
//   node scripts/lib/push-attestation.mjs write --rc <0|n> --log <路径> [--ref <rev>]
// 退出码:check 命中 0 / 未命中 1 / 输入异常 2
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '../..')
export const ATTESTATION_PATH = resolve(ROOT, '.ihui-agent/state/push-gate-attestation.json')
const DEFAULT_MAX_AGE_SEC = 1800

function git(args) {
  return execFileSync('git', args, {
    windowsHide: true,
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
}

function argValue(argv, name) {
  const i = argv.indexOf(name)
  return i >= 0 ? argv[i + 1] : undefined
}

function readAttestation() {
  if (!existsSync(ATTESTATION_PATH)) return null
  try {
    return JSON.parse(readFileSync(ATTESTATION_PATH, 'utf8'))
  } catch {
    return null
  }
}

/** 对某棵树跑过门且结论为通过、且未超龄 ⇒ 命中。 */
export function checkAttestation({ ref = 'HEAD', maxAgeSec = DEFAULT_MAX_AGE_SEC } = {}) {
  const att = readAttestation()
  if (!att) return { hit: false, reason: '无凭证文件' }
  let tree
  try {
    tree = git(['rev-parse', `${ref}^{tree}`])
  } catch (e) {
    return { hit: false, reason: `取不到 ${ref} 的树:${String(e.message).slice(0, 120)}` }
  }
  const ageSec = (Date.now() - Date.parse(att.at || 0)) / 1000
  if (!Number.isFinite(ageSec)) return { hit: false, reason: '凭证时间不可解析' }
  if (ageSec > maxAgeSec) return { hit: false, reason: `凭证超龄 ${Math.round(ageSec)}s > ${maxAgeSec}s` }
  if (att.rc !== 0) return { hit: false, reason: `凭证结论是失败 rc=${att.rc}` }
  if (att.tree !== tree) return { hit: false, reason: `树不一致 凭证 ${String(att.tree).slice(0, 10)} ≠ 当前 ${tree.slice(0, 10)}` }
  return { hit: true, tree, head: att.head, at: att.at, ageSec: Math.round(ageSec) }
}

function main() {
  const argv = process.argv.slice(2)
  const cmd = argv[0]
  if (cmd === 'check') {
    const res = checkAttestation({
      ref: argValue(argv, '--ref') || 'HEAD',
      maxAgeSec: Number(argValue(argv, '--max-age') || DEFAULT_MAX_AGE_SEC),
    })
    if (argv.includes('--json')) {
      console.log(JSON.stringify(res, null, 2))
    } else if (!res.hit) {
      console.error(`推送门凭证未命中:${res.reason}`)
    }
    process.exit(res.hit ? 0 : 1)
  }
  if (cmd === 'write') {
    const rc = Number(argValue(argv, '--rc'))
    if (!Number.isFinite(rc)) {
      console.error('write 需要 --rc <0|n>')
      process.exit(2)
    }
    const ref = argValue(argv, '--ref') || 'HEAD'
    const logPath = argValue(argv, '--log') || ''
    let tail = ''
    if (logPath && existsSync(logPath)) {
      try {
        tail = readFileSync(logPath, 'utf8').split(/\r?\n/).slice(-12).join('\n')
      } catch {
        tail = ''
      }
    }
    const payload = {
      at: new Date().toISOString(),
      tree: git(['rev-parse', `${ref}^{tree}`]),
      head: git(['rev-parse', ref]),
      rc,
      log: logPath,
      logTail: tail.slice(0, 4000),
    }
    mkdirSync(dirname(ATTESTATION_PATH), { recursive: true })
    writeFileSync(ATTESTATION_PATH, JSON.stringify(payload, null, 2) + '\n')
    console.log(`已写凭证:tree=${payload.tree.slice(0, 10)} rc=${rc}`)
    process.exit(0)
  }
  console.error('用法:check [--ref <rev>] [--max-age <秒>] [--json] | write --rc <0|n> --log <路径> [--ref <rev>]')
  process.exit(2)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
