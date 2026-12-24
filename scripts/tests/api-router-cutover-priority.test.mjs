// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const ROUTER = path.join(ROOT, 'deploy', 'win', 'ihui-api-router.mjs')

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer()
    s.on('error', reject)
    s.listen(0, '127.0.0.1', () => {
      const port = s.address().port
      s.close(() => resolve(port))
    })
  })
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)) }

async function waitFor(fn, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try { const v = await fn(); if (v) return v } catch {}
    await sleep(50)
  }
  throw new Error('waitFor timeout')
}

function request(port, urlPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port, path: urlPath, headers, timeout: 5000 }, (res) => {
      let body = ''
      res.setEncoding('utf8')
      res.on('data', (c) => { body += c })
      res.on('end', () => resolve({ status: res.statusCode, body }))
    })
    req.on('timeout', () => req.destroy(new Error('timeout')))
    req.on('error', reject)
  })
}

function postRequest(port, urlPath, body = '') {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port, path: urlPath, method: 'POST', headers: { 'content-type': 'text/plain', 'content-length': Buffer.byteLength(body) }, timeout: 5000 },
      (res) => {
        let out = ''
        res.setEncoding('utf8')
        res.on('data', (c) => { out += c })
        res.on('end', () => resolve({ status: res.statusCode, body: out }))
      },
    )
    req.on('timeout', () => req.destroy(new Error('timeout')))
    req.on('error', reject)
    req.end(body)
  })
}

test('切色后流量优先走新活跃色,且幂等 GET 遇上游 5xx 自动补打备色', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ihui-router-priority-'))
  const stateFile = path.join(tmpDir, 'api-bluegreen.json')
  const bluePort = await freePort()
  const greenPort = await freePort()
  const routerPort = await freePort()
  const hits = { blue: 0, green: 0 }
  let double5xxHits = 0
  const modes = { blue: 200, green: 503 }
  let slowRes = null
  let greenHealthFailOnce = false
  const makeUpstream = (name, port) => http.createServer((req, res) => {
    hits[name] += 1
    if (name === 'green' && req.url === '/cutover-reset') {
      req.socket.destroy()
      return
    }
    if (name === 'green' && req.url === '/slow') {
      slowRes = res
      return
    }
    if (req.url === '/double-502') {
      double5xxHits += 1
      if (double5xxHits <= 2) {
        res.writeHead(502, { 'content-type': 'text/plain' })
        res.end('unavailable')
        return
      }
      res.writeHead(200, { 'content-type': 'text/plain' })
      res.end(name)
      return
    }
    if (req.url === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      res.end(`${name}-html`)
      return
    }
    if (req.url === '/_next/static/chunks/legacy-old.js') {
      if (name === 'blue') {
        res.writeHead(200, { 'content-type': 'application/javascript' })
        res.end('legacy-old-chunk')
      } else {
        res.writeHead(404, { 'content-type': 'text/plain' })
        res.end('not found')
      }
      return
    }
    let status = modes[name]
    if (req.url === '/api/health' && name === 'green' && greenHealthFailOnce) {
      greenHealthFailOnce = false
      status = 503
    }
    res.writeHead(status, { 'content-type': 'text/plain' })
    res.end(status === 200 ? name : 'unavailable')
  })
  const blue = makeUpstream('blue', bluePort).listen(bluePort, '127.0.0.1')
  const green = makeUpstream('green', greenPort).listen(greenPort, '127.0.0.1')
  const writeState = (active) => {
    fs.writeFileSync(`${stateFile}.tmp`, JSON.stringify({ active, blue: bluePort, green: greenPort }))
    fs.renameSync(`${stateFile}.tmp`, stateFile)
  }
  writeState('blue')

  const child = spawn(process.execPath, [ROUTER], {
    cwd: path.join(ROOT, 'deploy', 'win'),
    env: {
      ...process.env,
      IHUI_API_ROUTER_PORT: String(routerPort),
      IHUI_BG_ROUTER_HOST: '127.0.0.1',
      IHUI_BG_UPSTREAM_HOST: '127.0.0.1',
      IHUI_API_BG_STATE: stateFile,
      IHUI_BG_PORT_BLUE: String(bluePort),
      IHUI_BG_PORT_GREEN: String(greenPort),
      IHUI_BG_HEALTH_PATH: '/api/health',
      IHUI_BG_HEALTH_PROBE_INTERVAL_MS: '60000',
      IHUI_BG_HEALTH_PROBE_TIMEOUT_MS: '1000',
      IHUI_EDGE_MODE: 'off',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let childLog = ''
  child.stdout.on('data', (d) => { childLog += d })
  child.stderr.on('data', (d) => { childLog += d })
  try {
    await waitFor(async () => (await request(routerPort, '/__bg/status')).status === 200)
    // 初始状态:blue 活跃且健康,green 尚未健康(503)被探活记为不健康。
    await waitFor(() => hits.blue >= 1 && hits.green >= 1)
    // 新活跃色已恢复,但路由器进程内还留着切色前 green 不健康的旧裁决。
    modes.green = 200
    // 切流后首次探活故意失败一次:连续失败未达 2 次,不得把新活跃色降级回旧色。
    greenHealthFailOnce = true
    writeState('green')
    // 目录 watch 应毫秒级热切,不能再等 1s 轮询兜底。
    const cutoverStartedAt = Date.now()
    await waitFor(async () => {
      const r = await request(routerPort, '/__bg/status')
      return r.status === 200 && r.body.includes('"active":"green"')
    }, 800)
    assert.ok(Date.now() - cutoverStartedAt < 800, `切色热切换耗时过长:${Date.now() - cutoverStartedAt}ms`)
    await sleep(300) // 等切色触发的首次探活(故意失败一次)落定
    const switched = await request(routerPort, '/cutover-check')
    assert.equal(switched.status, 200, childLog)
    assert.equal(switched.body, 'green', `切色后应走新活跃色,实际=${switched.body}`)
    const greenHtml = await request(routerPort, '/', { host: 'www.aizhs.top' })
    assert.equal(greenHtml.body, 'green-html', `新活跃色首页 HTML 应可缓存,实际=${greenHtml.body}`)
    // 老页面懒加载旧构建 chunk 名:新活跃色 404 时应回补打待命旧色,不把 404 甩给用户。
    const legacyChunk = await request(routerPort, '/_next/static/chunks/legacy-old.js')
    assert.equal(legacyChunk.status, 200, `旧 chunk 应回补打旧色,实际=${legacyChunk.status}`)
    assert.equal(legacyChunk.body, 'legacy-old-chunk')
    // 状态文件瞬时损坏/半写不得回退默认 blue,必须保持当前活跃色继续服务。
    fs.writeFileSync(stateFile, '{broken')
    await sleep(200)
    const afterCorrupt = await request(routerPort, '/corrupt-state-check')
    assert.equal(afterCorrupt.status, 200, childLog)
    assert.equal(afterCorrupt.body, 'green', `状态文件损坏后应保持当前活跃色,实际=${afterCorrupt.body}`)

    // 新活跃色偶发 503:幂等 GET 自动补打另一色,用户拿到 200。
    modes.green = 503
    const failedOver = await request(routerPort, '/cutover-503')
    assert.equal(failedOver.status, 200, childLog)
    assert.equal(failedOver.body, 'blue', `活跃色 503 应补打备色,实际=${failedOver.body}`)

    // 新活跃色在切流停机边缘把连接 reset:幂等 GET 同样补打备色,不把 502 甩给用户。
    const resetFailover = await request(routerPort, '/cutover-reset')
    assert.equal(resetFailover.status, 200, childLog)
    assert.equal(resetFailover.body, 'blue', `活跃色连接重置应补打备色,实际=${resetFailover.body}`)

    // 双色同瞬 5xx(滚动重载后连接池短暂抖动)时,幂等 GET 短等后重探活跃色一次,不立刻甩 502。
    modes.green = 200
    modes.blue = 200
    const doubleFailStartedAt = Date.now()
    const doubleFailRecovered = await request(routerPort, '/double-502')
    assert.equal(doubleFailRecovered.status, 200, childLog)
    assert.equal(doubleFailRecovered.body, 'green', `双色瞬时 5xx 后应重探活跃色,实际=${doubleFailRecovered.body}`)
    assert.ok(Date.now() - doubleFailStartedAt >= 200, `双色瞬时 5xx 应经短延迟重探,耗时=${Date.now() - doubleFailStartedAt}ms`)

    // 长流式请求仍在途时,路由器状态必须如实报出该色在途连接数,供排空逻辑等待而不是到点硬切。
    modes.green = 200
    const slowClient = http.get({ host: '127.0.0.1', port: routerPort, path: '/slow', timeout: 5000 })
    slowClient.on('error', () => {})
    await waitFor(() => Boolean(slowRes), 3000)
    const busyStatus = await request(routerPort, '/__bg/status')
    const busyJson = JSON.parse(busyStatus.body)
    assert.ok(Number(busyJson.upstreamActive?.[greenPort] || 0) >= 1, `在途连接未上报:${busyStatus.body}`)
    slowRes.writeHead(200, { 'content-type': 'text/plain' })
    slowRes.end('done')
    await waitFor(async () => {
      const st = JSON.parse((await request(routerPort, '/__bg/status')).body)
      return Number(st.upstreamActive?.[greenPort] || 0) === 0
    }, 3000)
    slowClient.destroy()

    // 滚动重载期间旧 worker 仍在服务:新 worker 的状态接口必须汇总旧 worker 上报的在途数。
    const fakeReport = path.join(tmpDir, 'router-active-99999.json')
    fs.writeFileSync(fakeReport, JSON.stringify({ pid: 99999, ports: { [greenPort]: 2 }, updatedAt: Date.now() }))
    const aggJson = JSON.parse((await request(routerPort, '/__bg/status')).body)
    assert.ok(Number(aggJson.upstreamActive?.[greenPort] || 0) >= 2, `未汇总旧 worker 在途数:${JSON.stringify(aggJson)}`)
    fs.rmSync(fakeReport, { force: true })

    // 活跃色 502/503/504 时 POST 不在同请求重放(避免重复副作用),但必须立即把活跃色降级,
    // 让下一次 POST 直接优先走健康备色,而不是等 10s 探活两轮/30s 看门切流期间持续吃 5xx。
    modes.green = 503
    const firstPost = await postRequest(routerPort, '/active-503-post', 'payload')
    assert.equal(firstPost.status, 503, childLog)
    const secondPost = await postRequest(routerPort, '/active-503-post', 'payload')
    assert.equal(secondPost.status, 200, childLog)
    assert.equal(secondPost.body, 'blue', `活跃色 5xx 后下一次 POST 应直接走备色,实际=${secondPost.body}`)
    modes.green = 200
    // 通过一次切色往返触发立刻探活,让恢复 200 的 green 重新回到活跃优先。
    writeState('blue')
    await waitFor(async () => (await request(routerPort, '/__bg/status')).body.includes('"active":"blue"'), 1500)
    writeState('green')
    await waitFor(async () => (await request(routerPort, '/__bg/status')).body.includes('"active":"green"'), 1500)
    await sleep(250)

    // 非幂等请求遇活跃色连接 reset 同样不重放(避免重复副作用),但立即降级活跃色,
    // 下一次 POST 直接优先走健康备色。
    const firstResetPost = await postRequest(routerPort, '/cutover-reset', 'payload')
    assert.equal(firstResetPost.status, 502, childLog)
    const secondResetPost = await postRequest(routerPort, '/cutover-reset', 'payload')
    assert.equal(secondResetPost.status, 200, childLog)
    assert.equal(secondResetPost.body, 'blue', `活跃色 reset 后下一次 POST 应直接走备色,实际=${secondResetPost.body}`)
    writeState('blue')
    await waitFor(async () => (await request(routerPort, '/__bg/status')).body.includes('"active":"blue"'), 1500)
    writeState('green')
    await waitFor(async () => (await request(routerPort, '/__bg/status')).body.includes('"active":"green"'), 1500)
    await sleep(250)

    // 再切回 blue:旧构建缓存过的 green 首页 HTML 必须立即作废,不得继续吐出带旧 chunk 引用页面。
    modes.blue = 200
    writeState('blue')
    await waitFor(async () => {
      const r = await request(routerPort, '/__bg/status')
      return r.status === 200 && r.body.includes('"active":"blue"')
    }, 1500)
    const blueHtml = await request(routerPort, '/', { host: 'www.aizhs.top' })
    assert.equal(blueHtml.body, 'blue-html', `切色后仍命中旧 HTML 缓存,实际=${blueHtml.body}`)
  } finally {
    child.kill()
    blue.close()
    green.close()
    await sleep(150)
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
