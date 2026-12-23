#!/usr/bin/env node
// 切流前置闸等待器：等边缘把目标色全部路由预热并暂存原始 HTML 后再放行蓝绿切流，
// 避免切流后首批访客访问未预热路由时吃新进程冷 SSR 的秒级延迟。
// 预热失败/超时只告警不阻断部署，防止预热异常把正常发布卡死。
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
const missingGraceSec = Math.max(5, Number(arg('--missing-grace-sec', '25')) || 25)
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
    if (state.completed) {
      log(`ready target=${color}:${sha.slice(0, 10)} ok=${state.ok || 0}/${state.total || '?'} staged=${state.staged || 0} cost=${elapsed.toFixed(1)}s`)
      process.exit(0)
    }
    if (state.stopped) {
      log(`stopped target=${color}:${sha.slice(0, 10)} ok=${state.ok || 0}/${state.total || '?'} cost=${elapsed.toFixed(1)}s`)
      process.exit(0)
    }
    if (elapsed - lastLog >= 10) {
      lastLog = elapsed
      log(`progress target=${color}:${sha.slice(0, 10)} ${state.ok || 0}/${state.total || '?'} fail=${state.fail || 0}`)
    }
  } else if (!sawMatchingState && elapsed >= missingGraceSec) {
    log(`no matching warm state for target=${color}:${sha.slice(0, 10)} after ${elapsed.toFixed(1)}s; continue deploy`)
    process.exit(0)
  }
  if (elapsed >= timeoutSec) {
    log(`timeout after ${elapsed.toFixed(1)}s target=${color}:${sha.slice(0, 10)}; continue deploy`)
    process.exit(0)
  }
  await new Promise((r) => setTimeout(r, 1000))
}