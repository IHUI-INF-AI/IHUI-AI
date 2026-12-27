// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 443 入口转发器 ihui-edge-front.mjs 的行为回归：纯 TCP 透传、死源自动切活源、主源恢复自动回切。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import net from 'node:net'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createEdgeFront, parseHostPort, parseHostPortList } from '../../deploy/win/ihui-edge-front.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function startEcho(tag = 'x') {
  return new Promise((resolve) => {
    const server = net.createServer((sock) => {
      sock.setNoDelay(true)
      let first = true
      sock.on('data', (chunk) => {
        // 只给每个连接的首包加前缀：透传要求字节零改动（含分片到达时）
        sock.write(first ? Buffer.concat([Buffer.from(`${tag}:`), chunk]) : chunk)
        first = false
      })
      sock.on('error', () => {})
    })
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }))
  })
}

async function deadPort() {
  const s = net.createServer()
  await new Promise((r) => s.listen(0, '127.0.0.1', r))
  const port = s.address().port
  await new Promise((r) => s.close(r))
  return port
}

function roundTrip(port, payload, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const sock = net.connect({ host: '127.0.0.1', port })
    const chunks = []
    const timer = setTimeout(() => { sock.destroy(); reject(new Error('roundTrip timeout')) }, timeoutMs)
    sock.on('connect', () => sock.write(payload))
    sock.on('data', (d) => {
      chunks.push(d)
      const got = Buffer.concat(chunks)
      if (got.length >= payload.length + 2) {
        clearTimeout(timer)
        sock.destroy()
        resolve(got)
      }
    })
    sock.on('error', (err) => { clearTimeout(timer); reject(err) })
    sock.on('close', () => { clearTimeout(timer); resolve(Buffer.concat(chunks)) })
  })
}

test('回归锁：本机加速器已迁到 1443，守望/部署脚本不再把 443 当作它的监听判据', () => {
  const watch = readFileSync(join(ROOT, 'deploy/win/edge-bundle-watch.mjs'), 'utf8')
  assert.ok(watch.includes('serviceName === LOCAL_EDGE_SERVICE') && watch.includes("port: LOCAL_EDGE_PORT, host: '127.0.0.1', timeoutMs: 10000"), '守望应按服务分别探测各自监听端口')
  assert.ok(watch.includes('serviceName === FRONT_EDGE_SERVICE') && watch.includes("port: FRONT_EDGE_PORT, host: '127.0.0.1', timeoutMs: 10000"), '转发器应探测 443 真正监听')
  assert.ok(watch.includes('port: PUBLIC_EDGE_PORT, host: PUBLIC_EDGE_PROBE_HOST, timeoutMs: 30000'), '备源要等 8443 真正监听（恢复快照约 14s）')
  assert.ok(watch.includes('waitPortListening(probe.port, probe.timeoutMs, probe.host)'), '重启后必须等端口就绪才返回')
  assert.ok(watch.includes('if (target.service === LOCAL_EDGE_SERVICE && !backupReady)'), '备源没就绪时不得重启主源')
  assert.ok(watch.includes('let backupReady = false') && watch.includes("backupReady = await probeEdgeHealth('IHUI-PUBLIC-EDGE')"), '备源就绪标记默认必须为未就绪，且版本已对齐时也要实测 /api/health 才可放行主源')
  assert.ok(watch.includes('backupReady = restart.code === 0'), '备源重启结果要写回就绪标记')
  assert.ok(watch.includes('async function waitEdgeHealthy') && watch.includes("path: '/api/health'") && watch.includes('if (await waitEdgeHealthy(serviceName, probe.timeoutMs)) return last'), '重启后不仅等端口，还必须等 /api/health=200 才算就绪')
  assert.ok(watch.includes('port ${probe.port} listening but /api/health not 200 after restart'), '端口已起但 HTTP 未恢复必须按未就绪处理，阻止继续重启主源')
  assert.ok(watch.includes('EDGE CODE CHANGING') && watch.includes('EDGE_STABLE_MS') && watch.includes('hashBeforeRestart !== current'), '边缘脚本哈希变化时必须先等稳定并在每次重启前复核，避免并发提交导致反复重启两源')
  assert.ok(watch.includes("isDeployInProgress() && target.service !== 'IHUI-PUBLIC-EDGE'"), '部署进行中也必须允许备源公网边缘停摆自愈，避免主源滚动更新时失去兜底')
  assert.ok(watch.includes('const PUBLIC_EDGE_PROBE_HOST =') && watch.includes("'192.168.1.37'"), '备源探测应指向公网边缘监听地址')
  assert.ok(!watch.includes('waitPortListening(443'), '守望不应再探测 443（那是常驻转发器的端口）')
  const deploy = readFileSync(join(ROOT, 'deploy/win/ihui-deploy.ps1'), 'utf8')
  assert.ok(deploy.includes('$leSvcPort = 1443'))
  assert.ok(deploy.includes("$edgeFrontSvcName = 'IHUI-EDGE-FRONT'"))
  const installer = readFileSync(join(ROOT, 'deploy/win/install-edge-front.ps1'), 'utf8')
  assert.ok(installer.includes('IHUI_EDGE_FRONT_LISTEN=127.0.0.1:443,::1:443'))
  assert.ok(installer.includes('AppPriority HIGH_PRIORITY_CLASS'), '入口转发器服务必须设 HIGH 优先级，满负载时优先响应')
  const localIns = readFileSync(join(ROOT, 'deploy/win/install-local-edge.ps1'), 'utf8')
  assert.ok(localIns.includes('AppPriority HIGH_PRIORITY_CLASS'), '主源本机边缘服务必须设 HIGH 优先级')
  const pubIns = readFileSync(join(ROOT, 'deploy/win/install-public-edge.ps1'), 'utf8')
  assert.ok(pubIns.includes('AppPriority HIGH_PRIORITY_CLASS'), '备源公网边缘服务必须设 HIGH 优先级')
})

test('parseHostPort：支持 IPv4、::1 与 [::1] 写法，坏输入返回 null', () => {
  assert.deepEqual(parseHostPort('127.0.0.1:443'), { host: '127.0.0.1', port: 443 })
  assert.deepEqual(parseHostPort('::1:443'), { host: '::1', port: 443 })
  assert.deepEqual(parseHostPort('[::1]:443'), { host: '::1', port: 443 })
  assert.deepEqual(parseHostPortList('127.0.0.1:443, ::1:443'), [
    { host: '127.0.0.1', port: 443 },
    { host: '::1', port: 443 },
  ])
  assert.equal(parseHostPort(''), null)
  assert.equal(parseHostPort('127.0.0.1'), null)
  assert.equal(parseHostPort('127.0.0.1:0'), null)
  assert.equal(parseHostPort(':443'), null)
})

test('主源挂掉时自动切到备源；主源恢复后自动切回（纯字节透传，含建连瞬间写入的大包）', async () => {
  const primary = await startEcho('P')
  const secondary = await startEcho('S')
  const front = createEdgeFront({
    listen: [{ host: '127.0.0.1', port: 0 }],
    backends: [
      { host: '127.0.0.1', port: primary.port },
      { host: '127.0.0.1', port: secondary.port },
    ],
    failCooldownMs: 120,
    connectTimeoutMs: 800,
    log: () => {},
  })
  await front.start()
  const port = front.addresses().find((a) => a.host === '127.0.0.1').port
  try {
    const big = Buffer.alloc(64 * 1024, 0x5a)
    const r1 = await roundTrip(port, big)
    assert.equal(r1.subarray(0, 2).toString(), 'P:')
    assert.equal(r1.subarray(2).length, big.length)

    // 停掉主源（模拟 IHUI-LOCAL-EDGE 重启）→ 连接在暂避期后走备源
    await new Promise((r) => primary.server.close(r))
    await sleep(150)
    const r2 = await roundTrip(port, Buffer.from('hello'))
    assert.equal(r2.toString(), 'S:hello')

    // 主源恢复（仍在暂避期内先失败一次、随后自动回切）
    const revived = await new Promise((resolve) => {
      const server = net.createServer((sock) => {
        let first = true
        sock.on('data', (chunk) => {
          sock.write(first ? Buffer.concat([Buffer.from('P2:'), chunk]) : chunk)
          first = false
        })
        sock.on('error', () => {})
      })
      server.listen(primary.port, '127.0.0.1', () => resolve(server))
    })
    try {
      await sleep(150)
      const r3 = await roundTrip(port, Buffer.from('again'))
      assert.equal(r3.toString(), 'P2:again')
    } finally {
      await new Promise((r) => revived.close(r))
    }
  } finally {
    front.close()
    await new Promise((r) => secondary.server.close(r))
  }
})

function startSilent() {
  return new Promise((resolve) => {
    const server = net.createServer((sock) => {
      sock.on('data', () => {})
      sock.on('error', () => {})
    })
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }))
  })
}

test('主源TCP可连但首字节假死时在超时内切到备源，并完整重放客户端首包（含大包）', async () => {
  const hung = await startSilent()
  const secondary = await startEcho('S')
  const front = createEdgeFront({
    listen: [{ host: '127.0.0.1', port: 0 }],
    backends: [
      { host: '127.0.0.1', port: hung.port },
      { host: '127.0.0.1', port: secondary.port },
    ],
    connectTimeoutMs: 500,
    firstByteTimeoutMs: 250,
    failCooldownMs: 300,
    log: () => {},
  })
  await front.start()
  const port = front.addresses().find((a) => a.host === '127.0.0.1').port
  try {
    const big = Buffer.alloc(64 * 1024, 0x6b)
    const started = Date.now()
    const r = await roundTrip(port, big, 4000)
    assert.equal(r.subarray(0, 2).toString(), 'S:')
    assert.equal(r.subarray(2).length, big.length, '首包必须完整重放，不能丢字节或重复写入')
    assert.ok(Date.now() - started < 2000, '首字节假死应在超时内切到备源并返回，而不是挂到看门重启')
    assert.equal(front.stats().lastGood, 1, '首字节假死的主源不能记为可用，应直接切到备源')
  } finally {
    front.close()
    await new Promise((r) => hung.server.close(r))
    await new Promise((r) => secondary.server.close(r))
  }
})

test('备源不可达时慢主源仍可胜出：首字节超时只并行竞速，不把慢误判成死', async () => {
  const slowPrimary = await new Promise((resolve) => {
    const server = net.createServer((sock) => {
      sock.once('data', (chunk) => {
        setTimeout(() => { try { sock.write(Buffer.concat([Buffer.from('P:'), chunk])) } catch {} }, 450)
      })
      sock.on('error', () => {})
    })
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }))
  })
  const dead = await deadPort()
  const front = createEdgeFront({
    listen: [{ host: '127.0.0.1', port: 0 }],
    backends: [
      { host: '127.0.0.1', port: slowPrimary.port },
      { host: '127.0.0.1', port: dead },
    ],
    connectTimeoutMs: 500,
    firstByteTimeoutMs: 150,
    failCooldownMs: 300,
    log: () => {},
  })
  await front.start()
  const port = front.addresses().find((a) => a.host === '127.0.0.1').port
  try {
    const r = await roundTrip(port, Buffer.from('slow'), 3000)
    assert.equal(r.toString(), 'P:slow', '备源连不上时，超过首字节阈值的慢主源仍应正常完成响应')
    assert.equal(front.stats().lastGood, 0, '真正返回响应的慢主源应被记为可用，不能因超时就提前判死')
  } finally {
    front.close()
    await new Promise((r) => slowPrimary.server.close(r))
  }
})

test('主源不可达时首条连接直接走备源；所有源都不可达时连接被快速关闭（不悬挂）', async () => {
  const d1 = await deadPort()
  const d2 = await deadPort()
  const secondary = await startEcho('B')
  const front = createEdgeFront({
    listen: [{ host: '127.0.0.1', port: 0 }],
    backends: [
      { host: '127.0.0.1', port: d1 },
      { host: '127.0.0.1', port: secondary.port },
    ],
    failCooldownMs: 500,
    connectTimeoutMs: 500,
    log: () => {},
  })
  await front.start()
  const port = front.addresses().find((a) => a.host === '127.0.0.1').port
  try {
    const r = await roundTrip(port, Buffer.from('ok'))
    assert.equal(r.toString(), 'B:ok')

    const dead = createEdgeFront({
      listen: [{ host: '127.0.0.1', port: 0 }],
      backends: [
        { host: '127.0.0.1', port: d1 },
        { host: '127.0.0.1', port: d2 },
      ],
      connectTimeoutMs: 300,
      log: () => {},
    })
    await dead.start()
    const deadFrontPort = dead.addresses().find((a) => a.host === '127.0.0.1').port
    const started = Date.now()
    const got = await new Promise((resolve) => {
      const sock = net.connect({ host: '127.0.0.1', port: deadFrontPort })
      sock.on('connect', () => sock.write('x'))
      sock.on('error', () => resolve('closed'))
      sock.on('close', () => resolve('closed'))
      sock.on('data', () => resolve('unexpected-data'))
    })
    assert.equal(got, 'closed')
    assert.ok(Date.now() - started < 2000, '所有源不可用时应快速关闭连接')
    assert.equal(dead.stats().failedConnections, 1)
    dead.close()
  } finally {
    front.close()
    await new Promise((r) => secondary.server.close(r))
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
