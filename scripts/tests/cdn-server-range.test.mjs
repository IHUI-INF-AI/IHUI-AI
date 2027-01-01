// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


/**
 * H-1 镜像测试:deploy/cdn-server.js 的 Range 流式读取(2026-12-17 立)。
 *
 * 现场:1.34.1 -> 1.34.2 应用内更新走 CDN 的 Range 探针时,旧实现把 70MB 整包 readFile
 * 进内存,既不认 Range(没有 206/Content-Range)也不流式,多路下载退化成整包重下。
 * 这里起一个真实子进程 CDN(临时 root + 临时端口),用真实 HTTP 请求钉住:
 *   全量 200 / 单段 206 / 后缀 206 / 开区间 206 / 越界 416 / HEAD 206 空体 / 不认 Range 416。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { createServer } from 'node:net'
import { request as httpRequest } from 'node:http'
import { inflateSync } from 'node:zlib'

const HERE = dirname(fileURLToPath(import.meta.url))
const CDN = resolve(HERE, '..', '..', 'deploy', 'cdn-server.js')
const BODY = Buffer.alloc(4096)
for (let i = 0; i < BODY.length; i += 1) BODY[i] = i % 251

function freePort() {
  return new Promise((resolvePort, reject) => {
    const srv = createServer()
    srv.once('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address()
      srv.close((err) => (err ? reject(err) : resolvePort(port)))
    })
  })
}

async function startCdn() {
  const root = mkdtempSync(join(tmpdir(), 'ihui-cdn-range-'))
  const target = join(root, 'downloads', 'mobile', 'range-test.apk')
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, BODY)
  writeFileSync(join(root, 'downloads', 'mobile', '中文包.apk'), BODY)
  const port = await freePort()
  const child = spawn(
    process.execPath,
    [CDN, '--root', root, '--host', '127.0.0.1', '--http-port', String(port)],
    { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true },
  )
  let logs = ''
  child.stdout.on('data', (d) => (logs += String(d)))
  child.stderr.on('data', (d) => (logs += String(d)))
  const deadline = Date.now() + 8000
  while (!logs.includes(`监听 127.0.0.1:${port}`)) {
    if (child.exitCode !== null) throw new Error(`cdn 提前退出: ${logs}`)
    if (Date.now() > deadline) {
      child.kill()
      throw new Error(`cdn 启动超时: ${logs}`)
    }
    await new Promise((r) => setTimeout(r, 50))
  }
  return {
    base: `http://127.0.0.1:${port}/downloads/mobile/range-test.apk`,
    cnBase: `http://127.0.0.1:${port}/downloads/mobile/${encodeURIComponent('中文包.apk')}`,
    port,
    stop: () => {
      child.kill()
      try {
        rmSync(root, { recursive: true, force: true })
      } catch {
        /* 临时目录清理失败不影响判据 */
      }
    },
  }
}

test('CDN Range:全量 200 且声明 Accept-Ranges / Content-Length 真值', async (t) => {
  const cdn = await startCdn()
  t.after(cdn.stop)
  const res = await fetch(cdn.base)
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('accept-ranges'), 'bytes')
  assert.equal(res.headers.get('content-length'), String(BODY.length))
  const got = Buffer.from(await res.arrayBuffer())
  assert.ok(got.equals(BODY), '全量响应必须逐字节等于源文件')
})

test('CDN Range:单段 bytes=100-199 返回 206 + 正确 Content-Range 与切片', async (t) => {
  const cdn = await startCdn()
  t.after(cdn.stop)
  const res = await fetch(cdn.base, { headers: { Range: 'bytes=100-199' } })
  assert.equal(res.status, 206)
  assert.equal(res.headers.get('content-range'), `bytes 100-199/${BODY.length}`)
  assert.equal(res.headers.get('content-length'), '100')
  const got = Buffer.from(await res.arrayBuffer())
  assert.ok(got.equals(BODY.subarray(100, 200)), '206 响应必须是请求的那一段字节')
})

test('CDN Range:后缀 bytes=-50 与开区间 bytes=4000- 都按 206 结算', async (t) => {
  const cdn = await startCdn()
  t.after(cdn.stop)
  const tail = await fetch(cdn.base, { headers: { Range: 'bytes=-50' } })
  assert.equal(tail.status, 206)
  assert.equal(tail.headers.get('content-range'), `bytes ${BODY.length - 50}-${BODY.length - 1}/${BODY.length}`)
  assert.ok(Buffer.from(await tail.arrayBuffer()).equals(BODY.subarray(BODY.length - 50)))

  const open = await fetch(cdn.base, { headers: { Range: 'bytes=4000-' } })
  assert.equal(open.status, 206)
  assert.equal(open.headers.get('content-range'), `bytes 4000-${BODY.length - 1}/${BODY.length}`)
  assert.ok(Buffer.from(await open.arrayBuffer()).equals(BODY.subarray(4000)))
})

test('CDN Range:bytes=0-0 返回 1 字节 206;越界 bytes=999999- 必须 416 + bytes */size', async (t) => {
  const cdn = await startCdn()
  t.after(cdn.stop)
  const one = await fetch(cdn.base, { headers: { Range: 'bytes=0-0' } })
  assert.equal(one.status, 206)
  assert.equal(one.headers.get('content-range'), `bytes 0-0/${BODY.length}`)
  assert.equal((await one.arrayBuffer()).byteLength, 1)

  const bad = await fetch(cdn.base, { headers: { Range: 'bytes=999999-' } })
  assert.equal(bad.status, 416)
  assert.equal(bad.headers.get('content-range'), `bytes */${BODY.length}`)
  await bad.arrayBuffer()
})

test('CDN Range:HEAD + Range 只回头不回体,长度仍按所请求分段', async (t) => {
  const cdn = await startCdn()
  t.after(cdn.stop)
  const res = await fetch(cdn.base, { method: 'HEAD', headers: { Range: 'bytes=0-9' } })
  assert.equal(res.status, 206)
  assert.equal(res.headers.get('content-length'), '10')
  assert.equal(res.headers.get('content-range'), `bytes 0-9/${BODY.length}`)
  assert.equal((await res.arrayBuffer()).byteLength, 0)
})

test('CDN 健壮性:畸形百分号编码与 %00 路径回 400,进程绝不能被外部请求打死', async (t) => {
  const cdn = await startCdn()
  t.after(cdn.stop)
  const port = new URL(cdn.base).port
  const rawStatus = (path) =>
    new Promise((resolveStatus, reject) => {
      const req = httpRequest({ host: '127.0.0.1', port, path, method: 'GET' }, (res) => {
        res.resume()
        res.on('end', () => resolveStatus(res.statusCode))
      })
      req.on('error', reject)
      req.end()
    })
  assert.equal(await rawStatus('/%E0%A4%A'), 400, '非法 UTF-8 百分号编码必须回 400')
  assert.equal(await rawStatus('/%00'), 400, '含 NUL 的路径必须回 400')
  assert.equal(await rawStatus('/..%5c..%5cWindows%5cwin.ini'), 403, '反斜杠编码的路径穿越必须回 403')
  assert.equal(await rawStatus('/%2e%2e%5c%2e%2e%5cWindows%5cwin.ini'), 403, '编码点号+反斜杠穿越必须回 403')
  assert.equal(await rawStatus('/%E4%B8%AD%E6%96%87%E7%BC%BA%E5%9B%BE.png'), 404, '不存在的中文路径必须回 404 且不能因响应头非法字符崩进程')
  assert.equal(await rawStatus('/a%0d%0aX-Test:1.png'), 400, '含 CRLF 控制字符的路径必须回 400(不得借 X-Missing-Path 崩进程)')
  const longMissing = '/' + 'a'.repeat(3000) + '.png'
  assert.equal(await rawStatus(longMissing), 404, '超长缺失路径必须回 404(响应头安全的截断)')
  const alive = await fetch(cdn.base)
  assert.equal(alive.status, 200, '畸形请求后服务必须仍存活可用')
  assert.equal((await alive.arrayBuffer()).byteLength, BODY.length)
})

test('CDN 占位图缓存有上限:源码必须限制 placeholderCache 大小', () => {
  const src = readFileSync(CDN, 'utf8')
  assert.match(src, /const PLACEHOLDER_CACHE_MAX = 256/, '占位图缓存必须有上限(防随机路径 OOM)')
  assert.match(src, /placeholderCache\.size >= PLACEHOLDER_CACHE_MAX/, '占位图缓存未执行上限淘汰')
})

test('CDN 占位图:?placeholder=1 必须返回结构合法、可解压的 RGBA PNG(不是坏图)', async (t) => {
  const cdn = await startCdn()
  t.after(cdn.stop)
  const res = await fetch(`http://127.0.0.1:${cdn.port}/remote-images/nope.png?placeholder=1`)
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('x-placeholder'), 'missing-image')
  assert.equal(res.headers.get('content-type'), 'image/png')
  const png = Buffer.from(await res.arrayBuffer())
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 'PNG 签名不对')
  const chunks = []
  let off = 8
  while (off + 12 <= png.length) {
    const len = png.readUInt32BE(off)
    const type = png.toString('ascii', off + 4, off + 8)
    chunks.push({ type, data: png.subarray(off + 8, off + 8 + len) })
    off += 12 + len
  }
  assert.equal(off, png.length, 'PNG chunk 长度必须自洽(不能像旧实现把 length 算错)')
  const ihdr = chunks.find((c) => c.type === 'IHDR')
  assert.ok(ihdr, '缺 IHDR')
  assert.equal(ihdr.data.readUInt32BE(0), 64)
  assert.equal(ihdr.data.readUInt32BE(4), 64)
  assert.equal(ihdr.data[8], 8, 'bit depth 应为 8')
  assert.equal(ihdr.data[9], 6, 'colorType 必须为 6(RGBA),与 4 字节/像素扫描线一致')
  const idat = Buffer.concat(chunks.filter((c) => c.type === 'IDAT').map((c) => c.data))
  const raw = inflateSync(idat)
  const stride = 1 + 64 * 4
  assert.equal(raw.length, 64 * stride, '解压后扫描线长度不符')
  for (let y = 0; y < 64; y += 1) assert.equal(raw[y * stride], 0, `第 ${y} 行缺 filter 字节`)
  const text = chunks.find((c) => c.type === 'tEXt')
  assert.ok(text, '缺 tEXt 标注')
  assert.ok(text.data.toString('latin1').startsWith('Missing\0'), 'tEXt 必须为 keyword + NUL + text 形态')
})

test('CDN 下载头:中文文件名 APK 必须正常 200 且 Content-Disposition 为可打印 ASCII', async (t) => {
  const cdn = await startCdn()
  t.after(cdn.stop)
  const res = await fetch(cdn.cnBase)
  assert.equal(res.status, 200)
  const cd = res.headers.get('content-disposition') || ''
  assert.match(cd, /^attachment; filename="[\x20-\x7e]+"$/, `Content-Disposition 含非法头字符: ${cd}`)
  assert.ok(Buffer.from(await res.arrayBuffer()).equals(BODY))
  const alive = await fetch(cdn.base)
  assert.equal(alive.status, 200, '中文文件名请求后服务必须仍存活')
})
