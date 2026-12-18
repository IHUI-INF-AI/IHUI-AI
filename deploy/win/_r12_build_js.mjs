import http from 'node:http'
import zlib from 'node:zlib'
import crypto from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const PORT = Number(process.env.IHUI_ACTIVE_PORT || 8852)
const OUT_DIR = process.env.OUT_DIR || 'C:/DevEnv/ihui-prod/deploy/win/_r12_jsbuild/out'
const ROUTES = [
  '/', '/pricing', '/plugins', '/agents', '/artifacts', '/community', '/about',
  '/self-media/automation', '/company', '/news', '/ecosystem', '/all',
  '/vip/enterprise', '/vip', '/vip/details', '/vip/license', '/vip/referral',
  '/vip/refund', '/agreement', '/agreement/user-agreement', '/agreement/privacy-policy',
  '/models-pricing', '/login',
]

function request(path, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port: PORT, path, headers: { host: 'fast.aizhs.top', 'accept-encoding': 'identity', ...headers } }, (res) => {
      const chunks = []
      res.on('data', (d) => chunks.push(d))
      res.on('end', () => {
        let buf = Buffer.concat(chunks)
        if (res.headers['content-encoding'] === 'br') buf = zlib.brotliDecompressSync(buf)
        else if (res.headers['content-encoding'] === 'gzip') buf = zlib.gunzipSync(buf)
        resolve({ status: res.statusCode, headers: res.headers, body: buf })
      })
    })
    req.on('error', reject)
    req.setTimeout(30000, () => req.destroy(new Error('timeout ' + path)))
  })
}

function externalChunkScripts(html) {
  const urls = []
  const re = /<script\b([^>]*)><\/script>/gi
  let m
  while ((m = re.exec(html))) {
    const attrs = m[1] || ''
    if (/\bnoModule\b/i.test(attrs)) continue
    const src = /\bsrc="([^"]+)"/.exec(attrs)?.[1]
    if (src && /^\/_next\/static\/chunks\/.+\.js$/.test(src)) urls.push(src)
  }
  return urls
}

function wrapChunk(src) {
  return Buffer.concat([Buffer.from(';(function(){\n'), src, Buffer.from('\n}).call(self);\n')])
}
function brotliQ11(buf) {
  return zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buf.length } })
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true })
  const htmlByRoute = new Map()
  const scriptsByRoute = new Map()
  const builtRoutes = []
  for (const route of ROUTES) {
    const res = await request(route, { cookie: 'locale=zh-CN', 'accept-language': 'zh-CN,zh;q=0.9', accept: 'text/html,application/xhtml+xml,*/*;q=0.8' })
    if (res.status === 404) { console.log(`SKIP ${route} (404)`); continue }
    if (res.status !== 200) throw new Error(`route ${route} status ${res.status}`)
    const html = res.body.toString('utf8')
    const scripts = externalChunkScripts(html)
    if (!scripts.length) throw new Error(`route ${route}: no scripts`)
    htmlByRoute.set(route, html)
    scriptsByRoute.set(route, scripts)
    builtRoutes.push(route)
  }
  const sets = builtRoutes.map((r) => new Set(scriptsByRoute.get(r)))
  const coreSet = new Set([...sets[0]].filter((url) => sets.every((s) => s.has(url))))
  if (coreSet.size < 20) throw new Error(`shared core too small: ${coreSet.size}`)
  const core = []
  for (const route of builtRoutes) for (const url of scriptsByRoute.get(route)) if (coreSet.has(url) && !core.includes(url)) core.push(url)
  const chunkCache = new Map()
  async function rawChunk(url) {
    if (chunkCache.has(url)) return chunkCache.get(url)
    const res = await request(url, { accept: '*/*' })
    if (res.status !== 200) throw new Error(`chunk ${url} status ${res.status}`)
    chunkCache.set(url, res.body)
    return res.body
  }
  for (const url of [...core, ...builtRoutes.flatMap((r) => scriptsByRoute.get(r))]) if (!chunkCache.has(url)) await rawChunk(url)
  const outputs = new Map()
  function makeBundle(prefix, urls) {
    const raw = Buffer.concat(urls.map((url) => wrapChunk(chunkCache.get(url))))
    const hash = crypto.createHash('sha256').update(raw).digest('hex').slice(0, 12)
    const name = `${prefix}-${hash}.js`
    if (!outputs.has(name)) outputs.set(name, { raw, br: brotliQ11(raw), gz: zlib.gzipSync(raw, { level: 9 }) })
    return name
  }
  const coreName = makeBundle('core', core)
  const routeMeta = {}
  for (const route of builtRoutes) {
    const extras = scriptsByRoute.get(route).filter((url) => !coreSet.has(url))
    const extraName = extras.length ? makeBundle('route', extras) : null
    routeMeta[route] = { extra: extraName, extraChunks: extras }
  }
  const manifest = { version: 1, builtAt: new Date().toISOString(), core: coreName, coreChunks: core, routes: routeMeta }
  for (const [name, data] of outputs) {
    writeFileSync(join(OUT_DIR, name), data.raw)
    writeFileSync(join(OUT_DIR, name + '.br'), data.br)
    writeFileSync(join(OUT_DIR, name + '.gz'), data.gz)
  }
  writeFileSync(join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 1))
  let brTotal = 0
  for (const data of outputs.values()) brTotal += data.br.length
  console.log(JSON.stringify({ ok: true, port: PORT, routes: builtRoutes.length, coreChunks: core.length, bundles: outputs.size, core: { name: coreName, raw: outputs.get(coreName).raw.length, br: outputs.get(coreName).br.length }, totalBr: brTotal, manifestBytes: Buffer.byteLength(JSON.stringify(manifest)) }, null, 2))
  for (const route of builtRoutes) {
    const m = routeMeta[route]
    console.log(`ROUTE ${route.padEnd(24)} scripts=${scriptsByRoute.get(route).length} extras=${m.extraChunks.length} extra=${m.extra}`)
  }
}
main().catch((e) => { console.error(e); process.exit(1) })