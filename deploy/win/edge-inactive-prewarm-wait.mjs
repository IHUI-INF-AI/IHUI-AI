#!/usr/bin/env node
// 切流前置闸等待器：等边缘把目标色全部路由预热并暂存/预水合完成后再放行蓝绿切流，
// 避免切流后首批访客访问未预热路由时吃新进程冷 SSR 的秒级延迟。
// 只有“processed 跑满 total 且 completed=true 且未 stopped”才算就绪；失败/提前停止/超时一律 rc!=0 阻止切流。
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
function arg(name, fallback = '') {
  const idx = process.argv.indexOf(name)
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback
}
const color = arg('--color', '').trim()
const sha = arg('--sha', '').trim()
const stateFile = arg('--state-file', resolve(HERE, '..', 'run', 'edge-inactive-prewarm.json'))
const timeoutSec = Math.max(10, Number(arg('--timeout', '1800')) || 1800)
const missingGraceSec = Math.max(5, Number(arg('--missing-grace-sec', '45')) || 45)
const startedAt = Date.now()
let lastLog = 0
let sawMatchingState = false

function log(line) {
  console.log(`[EDGE-PREWARM-WAIT] ${new Date().toISOString()} ${line}`)
}

while (true) {
  const elapsed = (Date.now() - startedAt) / 1000
  let state = null
  try { state = JSON.parse(readFileSync(stateFile, 'utf8')) } catch {}
  const matches = Boolean(
    state && state.color === color && state.sha === sha,
  )
  if (matches) {
    if (!sawMatchingState) {
      sawMatchingState = true
      log(`waiting target=${color}:${sha.slice(0, 10)} progress=${state.ok || 0}/${state.total || '?'}`)
    }
    const total = Number(state.total || 0)
    const processed = Number(state.processed || 0)
    const ok = Number(state.ok || 0)
    const fail = Number(state.fail || 0)
    const fullyDone = state.completed === true && state.stopped !== true && total > 0 && processed >= total && ok + fail >= total
    if (fullyDone) {
      log(`ready target=${color}:${sha.slice(0, 10)} ok=${ok}/${total} fail=${fail} staged=${state.staged || 0} prepared=${state.prepared || 0} cost=${elapsed.toFixed(1)}s`)
      process.exit(0)
    }
    if (state.stopped === true) {
      log(`stopped-incomplete target=${color}:${sha.slice(0, 10)} ok=${ok}/${total} processed=${processed}/${total} fail=${fail} cost=${elapsed.toFixed(1)}s -> block cutover`)
      process.exit(1)
    }
    if (elapsed - lastLog >= 10) {
      lastLog = elapsed
      log(`progress target=${color}:${sha.slice(0, 10)} ${ok}/${total} processed=${processed} fail=${fail}`)
    }
  } else if (!sawMatchingState && elapsed >= missingGraceSec) {
    log(`no matching warm state for target=${color}:${sha.slice(0, 10)} after ${elapsed.toFixed(1)}s -> block cutover`)
    process.exit(1)
  }
  if (elapsed >= timeoutSec) {
    log(`timeout after ${elapsed.toFixed(1)}s target=${color}:${sha.slice(0, 10)} -> block cutover`)
    process.exit(1)
  }
  await new Promise((r) => setTimeout(r, 1000))
}
