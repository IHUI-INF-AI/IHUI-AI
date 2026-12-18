#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 后台非阻塞 dist 重建:只处理 web 构建/类型检查不消费 dist 的包(shared/auth/ui-react),
// 让它们在净面源码同步后与 next build / 独立 tsc 并行重建并镜像主仓,不再卡在关键路径前。
// 语义与主脚本同步段落保持一致:内容指纹 stamp 命中则复用/镜像,否则原地 pnpm --filter build;
// 净面构建失败 ⇒ 退出码非 0(主脚本在切流前回收并判败);主仓失败 ⇒ 仅记 WARN(与原行为一致)。
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const argv = process.argv.slice(2)
let cfgPath = ''
for (let i = 0; i < argv.length; i++) if (argv[i] === '--config') cfgPath = argv[i + 1] || ''
if (!cfgPath) {
  console.error('usage: ihui-dist-async.mjs --config <json>')
  process.exit(2)
}
const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'))
const { root, wt, pnpm, outLog, packages } = cfg
if (!root || !wt || !pnpm || !outLog || !Array.isArray(packages)) {
  console.error('bad config')
  process.exit(2)
}
mkdirSync(dirname(outLog), { recursive: true })
const log = (msg) => {
  const line = `[${new Date().toTimeString().slice(0, 8)}] ${msg}`
  try { appendFileSync(outLog, line + '\n', 'utf8') } catch {}
  console.log(line)
}
const stampOf = (distDir) => {
  const f = join(distDir, '.ihui-dist-stamp')
  if (!existsSync(f)) return ''
  try { return readFileSync(f, 'utf8').replace(/\r/g, '').trim() } catch { return '' }
}
const setStamp = (distDir, stamp) => {
  if (!stamp || !existsSync(distDir)) return
  try { writeFileSync(join(distDir, '.ihui-dist-stamp'), stamp, 'utf8') } catch (e) { log(`WARN stamp 未落盘(${distDir}): ${e.message}`) }
}
const copyTree = (from, to) => {
  if (!existsSync(from)) return false
  try {
    mkdirSync(dirname(to), { recursive: true })
    const r = spawnSync('robocopy.exe', [from, to, '/MIR', '/R:1', '/W:1', '/NFL', '/NDL', '/NJH', '/NJS', '/NP', '/MT:8'], { encoding: 'utf8', windowsHide: true })
    return (r.status ?? 1) < 8
  } catch { return false }
}
const runBuild = (pkg, cwd) => {
  const sw = Date.now()
  const r = spawnSync(pnpm, ['--filter', pkg, 'run', 'build'], {
    cwd,
    shell: true,
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 64 * 1024 * 1024,
  })
  const sec = ((Date.now() - sw) / 1000).toFixed(1)
  if ((r.status ?? 1) !== 0) {
    log(`构建失败:${pkg} @ ${cwd} exit=${r.status} ${sec}s`)
    const tail = `${r.stdout || ''}\n${r.stderr || ''}`.trim().split(/\r?\n/).slice(-8)
    for (const l of tail) log(`  [err] ${l}`)
    return false
  }
  log(`重建完成:${pkg} (${sec}s)`)
  return true
}

let failed = false
for (const item of packages) {
  const { pkg, rel, stamp } = item
  const mainDist = join(root, rel, 'dist')
  const cleanDist = join(wt, rel, 'dist')
  // 1) 净面 dist:指纹一致直接镜像主仓,否则原地重建
  if (stamp && existsSync(mainDist) && stampOf(mainDist) === stamp) {
    if (copyTree(mainDist, cleanDist)) {
      setStamp(cleanDist, stamp)
      log(`复用主仓 dist:${pkg}`)
    } else {
      log(`镜像到净面失败:${pkg} ⇒ 原地重建`)
      if (!runBuild(pkg, wt)) { failed = true; break }
      if (stamp) setStamp(cleanDist, stamp)
    }
  } else {
    log(`重建 ${pkg} dist ...`)
    if (!runBuild(pkg, wt)) { failed = true; break }
    if (stamp) setStamp(cleanDist, stamp)
  }
  // 2) 主仓 dist:已是同版本则跳过;可由净面镜像则镜像;否则原地重建(失败仅 WARN)
  if (stamp && existsSync(mainDist) && stampOf(mainDist) === stamp) {
    log(`主仓 dist 已是同一版本:${pkg}`)
  } else if (stamp && existsSync(cleanDist) && stampOf(cleanDist) === stamp && copyTree(cleanDist, mainDist)) {
    setStamp(mainDist, stamp)
    log(`主仓 dist 由净面产物镜像:${pkg}`)
  } else {
    log(`主仓重建 ${pkg} dist ...`)
    if (runBuild(pkg, root)) {
      if (stamp && existsSync(mainDist)) setStamp(mainDist, stamp)
    } else {
      log(`WARN 主仓 ${pkg} dist 重建失败,api 可能滞留旧 dist,需人工核查`)
    }
  }
}
try { rmSync(cfgPath, { force: true }) } catch {}
process.exit(failed ? 1 : 0)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
