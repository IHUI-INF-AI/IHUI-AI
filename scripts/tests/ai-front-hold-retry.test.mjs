import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import net from 'node:net'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const repo = path.resolve(import.meta.dirname, '../..')
const mod = await import(pathToFileURL(path.join(repo, 'deploy/win/ihui-ai-front.mjs')).href)
const { createAiFront } = mod

function listen(server) {
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)))
}
function close(server) {
  return new Promise((resolve) => { try { server.close(() => resolve()) } catch { resolve() } })
}
function httpGet(port, timeout = 3000) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port, path: '/', timeout }, (res) => {
      let body = ''
      res.on('data', (c) => { body += c })
      res.on('end', () => resolve({ status: res.statusCode, body }))
    })
    req.on('timeout', () => req.destroy(new Error('timeout')))
    req.on('error', reject)
  })
}
function makeBackend(body) {
  return http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/plain' }); res.end(body) })
}

test('ai-front 直接把请求转发到在线后端', async () => {
  const backend = makeBackend('ok')
  const backendPort = await listen(backend)
  const front = createAiFront({ listen: [{ host: '127.0.0.1', port: 0 }], backend: { host: '127.0.0.1', port: backendPort }, log: () => {} })
  await front.start()
  try {
    const port = front.addresses()[0].port
    const r = await httpGet(port)
    assert.equal(r.status, 200)
    assert.equal(r.body, 'ok')
    assert.equal(front.stats().failedConnections, 0)
  } finally {
    front.close()
    await close(backend)
  }
})

test('ai-front 在后端重启窗口内排队等待并释放，不丢请求', async () => {
  const probe = net.createServer()
  const backendPort = await listen(probe)
  await close(probe)
  const front = createAiFront({
    listen: [{ host: '127.0.0.1', port: 0 }],
    backend: { host: '127.0.0.1', port: backendPort },
    retryWindowMs: 5000,
    retryDelayMs: 50,
    connectTimeoutMs: 300,
    log: () => {},
  })
  await front.start()
  const port = front.addresses()[0].port
  const pending = httpGet(port, 5000)
  // 先让代理经历若干次后端拒绝并进入排队，再起后端模拟重启完成。
  await new Promise((r) => setTimeout(r, 350))
  assert.ok(front.stats().heldConnections >= 1, '应进入排队等待')
  const backend = makeBackend('recovered')
  try {
    // 后端在代理排队之后才恢复监听（与 NSSM 重启 AI 服务的真实窗口一致）。
    await new Promise((resolve, reject) => {
      try { backend.listen(backendPort, '127.0.0.1', resolve) } catch (e) { reject(e) }
    })
    const r = await pending
    assert.equal(r.status, 200)
    assert.equal(r.body, 'recovered')
    assert.equal(front.stats().failedConnections, 0)
  } finally {
    front.close()
    await close(backend)
  }
})

test('ai-front 排队超时会关闭连接并记失败', async () => {
  const probe = net.createServer()
  const backendPort = await listen(probe)
  await close(probe)
  const front = createAiFront({
    listen: [{ host: '127.0.0.1', port: 0 }],
    backend: { host: '127.0.0.1', port: backendPort },
    retryWindowMs: 300,
    retryDelayMs: 50,
    connectTimeoutMs: 200,
    log: () => {},
  })
  await front.start()
  try {
    const port = front.addresses()[0].port
    await assert.rejects(() => httpGet(port, 2500))
    assert.ok(front.stats().failedConnections >= 1)
  } finally {
    front.close()
  }
})