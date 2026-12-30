#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 切流前置闸等待器：向公网边缘内部端口查询本进程内存中的真实预热进度，
// 只有目标色/目标 SHA 的全部任务 processed 跑满、completed=true、未 stopped，且确实暂存/预水合了页面时才放行。
// 不信任磁盘状态文件（并发测试/其他进程可能误写），失败/提前停止/超时/接口不可达一律 rc!=0 阻止冷切流。
import http from 'node:http'

function arg(name, fallback = '') {
  const idx = process.argv.indexOf(name)
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback
}
const color = arg('--color', '').trim()
const sha = arg('--sha', '').trim()
const edgeBase = arg('--edge-url', process.env.IHUI_EDGE_INTERNAL_URL || 'http://127.0.0.1:8445').replace(/\/+$/, '')
const timeoutSec = Math.max(10, Number(arg('--timeout', '1800')) || 1800)
const missingGraceSec = Math.max(5, Number(arg('--missing-grace-sec', '60')) || 60)
const processStartedAt = Date.now()
let startedAt = processStartedAt
let lastLog = 0
let sawMatchingState = false
let doneStableSince = 0
let lastWarmStartedAt = 0

function log(line) {
  console.log(`[EDGE-PREWARM-WAIT] ${new Date().toISOString()} ${line}`)
}
function fetchStatus() {
  return new Promise((resolve) => {
    const req = http.get(`${edgeBase}/__edge/prewarm-status`, { timeout: 2000 }, (res) => {
      let body = ''
      res.setEncoding('utf8')
      res.on('data', (chunk) => { if (body.length < 65536) body += chunk })
      res.on('end', () => {
        try { resolve(res.statusCode === 200 ? JSON.parse(body) : null) } catch { resolve(null) }
      })
      res.on('error', () => resolve(null))
    })
    req.on('timeout', () => { req.destroy(); resolve(null) })
    req.on('error', () => resolve(null))
  })
}

while (true) {
  let elapsed = (Date.now() - startedAt) / 1000
  const totalElapsed = (Date.now() - processStartedAt) / 1000
  const state = await fetchStatus()
  const matches = Boolean(state && state.color === color && state.sha === sha)
  if (matches) {
    const warmStartedAt = Number(state.startedAt || 0)
    if (warmStartedAt > 0 && lastWarmStartedAt > 0 && Math.abs(warmStartedAt - lastWarmStartedAt) > 5000) {
      // 公网边缘进程重启会重新开始预热：同一等待门内重置计时继续等，避免一次 NSSM 重启就把本轮切流误判超时。
      startedAt = Date.now()
      elapsed = 0
      doneStableSince = 0
      log(`warm restarted target=${color}:${sha.slice(0, 10)} elapsed-total=${totalElapsed.toFixed(1)}s -> continue waiting`)
    }
    if (warmStartedAt > 0) lastWarmStartedAt = warmStartedAt
    if (!sawMatchingState) {
      sawMatchingState = true
      log(`waiting target=${color}:${sha.slice(0, 10)} progress=${state.ok || 0}/${state.total || '?'}`)
    }
    const total = Number(state.total || 0)
    const processed = Number(state.processed || 0)
    const ok = Number(state.ok || 0)
    const fail = Number(state.fail || 0)
    const produced = Number(state.staged || 0) + Number(state.prepared || 0)
    // 任一页面预热失败都不放行切流；但 completed=true 后失败名单已定型，等待不会自愈，
    // 必须快速 exit 1 让部署环进入失败重试，不能把整轮部署白挂到 30 分钟超时。
    if (state.completed === true && state.stopped !== true && total > 0 && processed >= total && fail > 0) {
      log(`failed target=${color}:${sha.slice(0, 10)} ok=${ok}/${total} fail=${fail} staged=${state.staged || 0} prepared=${state.prepared || 0} cost=${elapsed.toFixed(1)}s -> block cutover`)
      process.exit(1)
    }
    // 任一页面预热失败都不放行切流：2026-12-25 博客正文缺失导致 144 条路由 SSR 报错，
    // 旧闸只看 processed 跑满就放行，会把带错版本切给用户。fail>0 一律等修复或超时阻断。
    const fullyDone = state.completed === true && state.stopped !== true
      && total > 0 && processed >= total && ok + fail >= total && produced > 0
      && fail === 0
    if (fullyDone) {
      if (!doneStableSince) doneStableSince = Date.now()
      if (Date.now() - doneStableSince >= 2000) {
        log(`ready target=${color}:${sha.slice(0, 10)} ok=${ok}/${total} fail=${fail} staged=${state.staged || 0} prepared=${state.prepared || 0} cost=${elapsed.toFixed(1)}s`)
        process.exit(0)
      }
    } else {
      doneStableSince = 0
    }
    if (state.stopped === true) {
      log(`stopped-incomplete target=${color}:${sha.slice(0, 10)} ok=${ok}/${total} processed=${processed}/${total} fail=${fail} cost=${elapsed.toFixed(1)}s -> block cutover`)
      process.exit(1)
    }
    if (elapsed - lastLog >= 10) {
      lastLog = elapsed
      log(`progress target=${color}:${sha.slice(0, 10)} ${ok}/${total} processed=${processed} fail=${fail} produced=${produced}`)
    }
  } else if (!sawMatchingState && elapsed >= missingGraceSec) {
    log(`no live matching warm state from ${edgeBase} for target=${color}:${sha.slice(0, 10)} after ${elapsed.toFixed(1)}s -> block cutover`)
    process.exit(1)
  }
  if (elapsed >= timeoutSec || totalElapsed >= timeoutSec * 2) {
    log(`timeout after ${totalElapsed.toFixed(1)}s target=${color}:${sha.slice(0, 10)} -> block cutover`)
    process.exit(1)
  }
  await new Promise((r) => setTimeout(r, 1000))
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
