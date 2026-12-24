// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 切流预热闸门回归锁：prewarm 有失败项时绝不放行，完成且 fail=0 才允许退出 0。
// 2026-12-25 博客正文缺失曾造成 144 条预热失败，旧逻辑 processed 跑满就放行，会把坏构建切给用户。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SCRIPT = join(ROOT, 'deploy/win/edge-inactive-prewarm-wait.mjs')

function startMock(state) {
  return new Promise((resolve, reject) => {
    const server = http.createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify(state))
    })
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }))
  })
}

function runWait(port, timeoutMs = 8000) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [
      SCRIPT,
      '--color', 'blue',
      '--sha', 'testsha123456',
      '--edge-url', `http://127.0.0.1:${port}`,
      '--timeout', '15',
      '--missing-grace-sec', '5',
    ], { stdio: ['ignore', 'pipe', 'pipe'] })
    let output = ''
    child.stdout.on('data', (chunk) => { output += chunk })
    child.stderr.on('data', (chunk) => { output += chunk })
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs)
    child.on('exit', (code) => {
      clearTimeout(timer)
      resolve({ code, output })
    })
  })
}

test('回归锁：预热全部完成且 fail=0 才放行切流', async () => {
  const { server, port } = await startMock({
    color: 'blue',
    sha: 'testsha123456',
    startedAt: Date.now(),
    total: 20,
    processed: 20,
    ok: 20,
    fail: 0,
    completed: true,
    stopped: false,
    staged: 15,
    prepared: 25,
  })
  try {
    const { code, output } = await runWait(port)
    assert.equal(code, 0, output)
    assert.ok(output.includes('ready target=blue:testsha123'), '成功日志必须记录目标构建与失败数')
    assert.ok(output.includes('fail=0'), '成功日志必须明确 fail=0')
  } finally {
    server.close()
  }
})

test('回归锁：预热中途停止或未完成时阻断切流', async () => {
  const { server, port } = await startMock({
    color: 'blue',
    sha: 'testsha123456',
    startedAt: Date.now(),
    total: 20,
    processed: 12,
    ok: 12,
    fail: 0,
    completed: false,
    stopped: true,
    staged: 10,
    prepared: 15,
  })
  try {
    const { code, output } = await runWait(port)
    assert.equal(code, 1, output)
    assert.ok(output.includes('stopped-incomplete'), '必须输出阻断原因')
  } finally {
    server.close()
  }
})

test('回归锁：闸门判据源码必须同时要求 fail === 0', () => {
  const source = readFileSync(SCRIPT, 'utf8')
  assert.ok(source.includes('&& fail === 0'), 'fullyDone 必须要求 fail === 0')
  assert.ok(source.includes('state.stopped !== true'), 'fullyDone 必须排除已停止状态')
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
