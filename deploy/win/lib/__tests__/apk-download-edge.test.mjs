// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  buildApkHeaders,
  cacheableApkFileName,
  cacheableDownloadAsset,
  createApkBufferCache,
  isDirectDownloadPath,
  parseRangeHeader,
  parseReleasePointer,
  prewarmLatestMobileDownloads,
  serveEdgeApkDownload,
} from '../apk-download-edge.mjs'

function fakeRes() {
  return {
    status: null,
    headers: null,
    body: null,
    ended: false,
    writeHead(status, headers) {
      this.status = status
      this.headers = headers
    },
    end(body) {
      this.body = body
      this.ended = true
    },
  }
}

test('下载路径分流：只接管 downloads 与旧别名，路径穿越一律拒绝', () => {
  assert.equal(isDirectDownloadPath('/downloads/mobile/ihui-ai-1.34.3-103403000.apk'), true)
  assert.equal(isDirectDownloadPath('/remote-images/download/ihui-ai-latest.apk?x=1'), true)
  assert.equal(isDirectDownloadPath('/api/app-version/latest?platform=android'), false)
  // 2026-12-22:历史公开地址 /apk/ihui-ai-latest.apk 归并到下载腿(其它 /apk/* 不接管)
  assert.equal(isDirectDownloadPath('/apk/ihui-ai-latest.apk?x=1'), true)
  assert.equal(isDirectDownloadPath('/apk/other.apk'), false)
  assert.equal(isDirectDownloadPath('/downloads/../api/secret'), false)
  assert.equal(isDirectDownloadPath('/downloads/mobile/..%2fsecret'), false)
  assert.equal(isDirectDownloadPath('https://fast.aizhs.top/downloads/mobile/a.apk'), false)
})

test('缓存文件名白名单：版本化 APK/IPA 可缓存，越界/多级路径拒绝', () => {
  assert.equal(
    cacheableApkFileName('/downloads/mobile/ihui-ai-1.34.3-103403000.apk'),
    'ihui-ai-1.34.3-103403000.apk',
  )
  assert.equal(
    cacheableApkFileName('/remote-images/download/ihui-ai-latest.apk'),
    'ihui-ai-latest.apk',
  )
  assert.equal(cacheableApkFileName('/apk/ihui-ai-latest.apk'), 'ihui-ai-latest.apk')
  assert.equal(cacheableApkFileName('/apk/ihui-ai-latest.apk.txt'), null)
  assert.equal(cacheableApkFileName('/downloads/mobile/other.apk'), null)
  assert.equal(cacheableApkFileName('/downloads/mobile/ihui-ai-1.0.apk/../x'), null)
  assert.equal(cacheableApkFileName('/downloads/mobile/sub/ihui-ai-1.0.apk'), null)
  assert.equal(cacheableApkFileName('/downloads/mobile/ihui-ai-1.0.apk.txt'), null)
  assert.equal(cacheableApkFileName('/downloads/extension/IHUI-AI-Extension-chrome-v1.38.4.zip'), null)
})

test('扩展包资产白名单：只接管版本化 Chrome 扩展 ZIP', () => {
  assert.deepEqual(
    cacheableDownloadAsset('/downloads/extension/IHUI-AI-Extension-chrome-v1.38.4.zip'),
    { dir: 'extension', name: 'IHUI-AI-Extension-chrome-v1.38.4.zip' },
  )
  assert.equal(cacheableDownloadAsset('/downloads/extension/other.zip'), null)
  assert.equal(cacheableDownloadAsset('/downloads/extension/IHUI-AI-Extension-chrome-v1.38.4.zip/x'), null)
  assert.equal(cacheableDownloadAsset('/downloads/manifest.json'), null)
})

test('Range 解析：常规/开尾/后缀/截断/越界与多段全部有确定口径', () => {
  assert.equal(parseRangeHeader(undefined, 1000), null)
  assert.deepEqual(parseRangeHeader('bytes=0-99', 1000), { status: 206, start: 0, end: 99 })
  assert.deepEqual(parseRangeHeader('bytes=900-', 1000), { status: 206, start: 900, end: 999 })
  assert.deepEqual(parseRangeHeader('bytes=-100', 1000), { status: 206, start: 900, end: 999 })
  assert.deepEqual(parseRangeHeader('bytes=0-5000', 1000), { status: 206, start: 0, end: 999 })
  assert.deepEqual(parseRangeHeader('bytes=1000-', 1000), { invalid: true })
  assert.deepEqual(parseRangeHeader('bytes=0-1,5-6', 1000), { invalid: true })
  assert.deepEqual(parseRangeHeader('bytes=-0', 1000), { invalid: true })
  assert.deepEqual(parseRangeHeader('bytes=-', 1000), { invalid: true })
})

test('响应头：206 带 Content-Range 与精确长度，200 不带', () => {
  const full = buildApkHeaders('ihui-ai-1.apk', 1000, { status: 200, start: 0, end: 999 })
  assert.equal(full['Content-Length'], '1000')
  assert.equal(full['Content-Type'], 'application/vnd.android.package-archive')
  assert.equal(full['Content-Range'], undefined)
  assert.equal(full['Accept-Ranges'], 'bytes')
  const part = buildApkHeaders('ihui-ai-1.apk', 1000, { status: 206, start: 100, end: 199 })
  assert.equal(part['Content-Length'], '100')
  assert.equal(part['Content-Range'], 'bytes 100-199/1000')
})

test('latest 指针：只认 https 且 .apk/.ipa', () => {
  assert.deepEqual(
    parseReleasePointer(
      '{"url":"https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-1.34.3.apk","version":"1.34.3","versionCode":"103403000"}',
    ),
    {
      url: 'https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-1.34.3.apk',
      version: '1.34.3',
      versionCode: '103403000',
    },
  )
  assert.equal(parseReleasePointer('{"url":"http://fast.aizhs.top/x.apk"}'), null)
  assert.equal(parseReleasePointer('{"url":"https://fast.aizhs.top/x.html"}'), null)
  assert.equal(parseReleasePointer('not-json'), null)
})

test('内存直出：整包/分片/HEAD/指针/文件替换后重读，全部字节精确', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ihui-apk-edge-'))
  try {
    const dir = join(root, 'downloads', 'mobile')
    await mkdir(dir, { recursive: true })
    const name = 'ihui-ai-1.2.3-100.apk'
    const filePath = join(dir, name)
    const first = Buffer.alloc(2048)
    for (let i = 0; i < first.length; i += 1) first[i] = (i * 31 + 7) & 0xff
    await writeFile(filePath, first)
    const cache = createApkBufferCache({ maxEntries: 2, maxTotalBytes: 1024 * 1024 })

    const req1 = { method: 'GET', url: `/downloads/mobile/${name}`, headers: {} }
    const res1 = fakeRes()
    assert.equal(await serveEdgeApkDownload(req1, res1, { rootDir: root, cache }), true)
    assert.equal(res1.status, 200)
    assert.equal(res1.headers['X-Ihui-Edge-Download'], 'memory')
    assert.equal(res1.headers['Content-Length'], '2048')
    assert.deepEqual(res1.body, first)
    assert.equal(cache.size(), 1)

    const req2 = {
      method: 'GET',
      url: `/downloads/mobile/${name}`,
      headers: { range: 'bytes=100-199' },
    }
    const res2 = fakeRes()
    assert.equal(await serveEdgeApkDownload(req2, res2, { rootDir: root, cache }), true)
    assert.equal(res2.status, 206)
    assert.equal(res2.headers['Content-Range'], 'bytes 100-199/2048')
    assert.deepEqual(res2.body, first.subarray(100, 200))

    const reqHead = { method: 'HEAD', url: `/downloads/mobile/${name}`, headers: {} }
    const resHead = fakeRes()
    assert.equal(await serveEdgeApkDownload(reqHead, resHead, { rootDir: root, cache }), true)
    assert.equal(resHead.status, 200)
    assert.equal(resHead.headers['Content-Length'], '2048')
    assert.equal(resHead.body, undefined)

    const reqBad = {
      method: 'GET',
      url: `/downloads/mobile/${name}`,
      headers: { range: 'bytes=99999-' },
    }
    const resBad = fakeRes()
    assert.equal(await serveEdgeApkDownload(reqBad, resBad, { rootDir: root, cache }), true)
    assert.equal(resBad.status, 416)
    assert.equal(resBad.headers['Content-Range'], 'bytes */2048')

    // 同文件替换为不同长度内容：mtime/size 变化必须重读，绝不返回旧包
    const second = Buffer.from('new-apk-content-0123456789')
    await writeFile(filePath, second)
    const res3 = fakeRes()
    assert.equal(await serveEdgeApkDownload(req1, res3, { rootDir: root, cache }), true)
    assert.deepEqual(res3.body, second)
    assert.equal(res3.headers['Content-Length'], String(second.length))

    await writeFile(
      join(dir, 'ihui-ai-latest.apk.redirect.json'),
      JSON.stringify({
        url: 'https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-1.2.3-100.apk',
        version: '1.2.3',
        versionCode: '100',
      }),
    )
    const reqPtr = { method: 'GET', url: '/downloads/mobile/ihui-ai-latest.apk', headers: {} }
    const resPtr = fakeRes()
    assert.equal(await serveEdgeApkDownload(reqPtr, resPtr, { rootDir: root, cache }), true)
    assert.equal(resPtr.status, 302)
    assert.equal(
      resPtr.headers.Location,
      'https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-1.2.3-100.apk',
    )
    // 2026-12-22:历史公开地址 /apk/ihui-ai-latest.apk 必须走同一指针 302,不再 404
    const reqLegacy = { method: 'GET', url: '/apk/ihui-ai-latest.apk', headers: {} }
    const resLegacy = fakeRes()
    assert.equal(await serveEdgeApkDownload(reqLegacy, resLegacy, { rootDir: root, cache }), true)
    assert.equal(resLegacy.status, 302)
    assert.equal(
      resLegacy.headers.Location,
      'https://fast.aizhs.top:8443/downloads/mobile/ihui-ai-1.2.3-100.apk',
    )

    const reqMissing = {
      method: 'GET',
      url: '/downloads/mobile/ihui-ai-9.9.9-999.apk',
      headers: {},
    }
    assert.equal(await serveEdgeApkDownload(reqMissing, fakeRes(), { rootDir: root, cache }), false)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('扩展包内存直出：Content-Type 与 Range 分片正确', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ihui-ext-edge-'))
  try {
    const dir = join(root, 'downloads', 'extension')
    await mkdir(dir, { recursive: true })
    const name = 'IHUI-AI-Extension-chrome-v1.38.4.zip'
    const buf = Buffer.from('PK\x03\x04-ext-zip-content')
    await writeFile(join(dir, name), buf)
    const cache = createApkBufferCache({ maxEntries: 2, maxTotalBytes: 1024 * 1024 })
    const req = { method: 'GET', url: `/downloads/extension/${name}`, headers: { range: 'bytes=4-9' } }
    const res = fakeRes()
    assert.equal(await serveEdgeApkDownload(req, res, { rootDir: root, cache }), true)
    assert.equal(res.status, 206)
    assert.equal(res.headers['Content-Type'], 'application/zip')
    assert.equal(res.headers['X-Ihui-Edge-Download'], 'memory')
    assert.equal(res.headers['Content-Range'], `bytes 4-9/${buf.length}`)
    assert.deepEqual(res.body, buf.subarray(4, 10))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('latest 安装包预载：按指针预热 APK/IPA 到内存，首个 HEAD 不再触发磁盘读取', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ihui-preload-edge-'))
  try {
    const dir = join(root, 'downloads', 'mobile')
    await mkdir(dir, { recursive: true })
    const apkName = 'ihui-ai-1.38.4-103804000.apk'
    const ipaName = 'ihui-ai-1.34.8-103408000.ipa'
    const apk = Buffer.alloc(4096, 7)
    const ipa = Buffer.alloc(2048, 9)
    await writeFile(join(dir, apkName), apk)
    await writeFile(join(dir, ipaName), ipa)
    await writeFile(
      join(dir, 'ihui-ai-latest.apk.redirect.json'),
      JSON.stringify({ url: `https://fast.aizhs.top:8443/downloads/mobile/${apkName}` }),
    )
    await writeFile(
      join(dir, 'ihui-ai-latest.ipa.redirect.json'),
      JSON.stringify({ url: `https://www.aizhs.top/downloads/mobile/${ipaName}` }),
    )
    const cache = createApkBufferCache({ maxEntries: 3, maxTotalBytes: 1024 * 1024 })
    const loaded = await prewarmLatestMobileDownloads({ rootDir: root, cache })
    assert.deepEqual(loaded.map((x) => x.name).sort(), [apkName, ipaName].sort())
    assert.equal(cache.size(), 2)
    const res = fakeRes()
    assert.equal(
      await serveEdgeApkDownload(
        { method: 'HEAD', url: `/downloads/mobile/${apkName}`, headers: {} },
        res,
        { rootDir: root, cache },
      ),
      true,
    )
    assert.equal(res.status, 200)
    assert.equal(res.headers['Content-Length'], String(apk.length))
    assert.equal(res.headers['X-Ihui-Edge-Download'], 'memory')
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('缓存容量：超过条数/字节上限自动淘汰最旧条目', async () => {
  const cache = createApkBufferCache({
    maxEntries: 2,
    maxTotalBytes: 30,
    readFile: async () => Buffer.alloc(20),
  })
  await cache.get('a', { mtimeMs: 1, size: 20 })
  await cache.get('b', { mtimeMs: 1, size: 20 })
  assert.equal(cache.size(), 1) // 总字节 40 > 30，只保留最新的 1 个
  const hit = await cache.get('b', { mtimeMs: 1, size: 20 })
  assert.equal(hit.length, 20)
  assert.equal(cache.size(), 1)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
