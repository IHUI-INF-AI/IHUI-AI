import http from 'node:http'
import zlib from 'node:zlib'
import crypto from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const PORT = Number(process.env.IHUI_ACTIVE_PORT || 8852)
const OUT_DIR = process.env.OUT_DIR || 'C:/DevEnv/ihui-prod/deploy/win/_r12_cssbuild_out'
const FONT_MANIFEST = process.env.FONT_MANIFEST || 'C:/DevEnv/ihui-prod/deploy/win/public-edge/fonts/manifest.json'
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

function stylesheetLinks(html) {
  const out = []
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0]
    if (!/\brel=["']?stylesheet/i.test(tag)) continue
    const href = /\bhref=["']([^"']+)["']/i.exec(tag)?.[1]
    if (href && /^\/_next\/static\/css\/[^"']+\.css$/.test(href) && !out.includes(href)) out.push(href)
  }
  return out
}
function isLegacyFontOnlyCss(css) {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@font-face\{[^}]*\}/g, '').trim()
  if (stripped) return false
  const families = [...css.matchAll(/font-family:\s*([^;]+);/g)].map((m) => m[1].trim().replace(/^["']|["']$/g, ''))
  return families.length > 0 && families.every((f) => f === 'HarmonyOS Sans SC')
}
function brotliQ11(buf) {
  return zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buf.length } })
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true })
  const fontManifest = JSON.parse(readFileSync(FONT_MANIFEST, 'utf8'))
  const linksByRoute = new Map()
  const builtRoutes = []
  for (const route of ROUTES) {
    const res = await request(route, { cookie: 'locale=zh-CN', 'accept-language': 'zh-CN,zh;q=0.9', accept: 'text/html,*/*;q=0.8' })
    if (res.status === 404) { console.log(`SKIP ${route} (404)`); continue }
    if (res.status !== 200) throw new Error(`route ${route} status ${res.status}`)
    const html = res.body.toString('utf8')
    const links = stylesheetLinks(html)
    if (!links.length) throw new Error(`route ${route}: no css links`)
    linksByRoute.set(route, links)
    builtRoutes.push(route)
  }
  const cssCache = new Map()
  async function cssBody(href) {
    if (cssCache.has(href)) return cssCache.get(href)
    const res = await request(href, { accept: 'text/css,*/*;q=0.1' })
    if (res.status !== 200) throw new Error(`css ${href} status ${res.status}`)
    cssCache.set(href, res.body)
    return res.body
  }
  for (const links of linksByRoute.values()) for (const h of links) if (!cssCache.has(h)) await cssBody(h)
  const outputs = new Map()
  const bundleByKey = new Map()
  function bundleFor(links) {
    const skipped = links.filter((h) => isLegacyFontOnlyCss(cssCache.get(h).toString('utf8')))
    const kept = links.filter((h) => !skipped.includes(h))
    if (!kept.length) throw new Error('no css kept')
    const key = kept.join('|')
    if (bundleByKey.has(key)) return { bundle: bundleByKey.get(key), skipped }
    const parts = []
    for (const h of kept) { parts.push(cssCache.get(h)); parts.push(Buffer.from('\n')) }
    const base = Buffer.concat(parts)
    const nameMarker = '/* IHUI_PUBLIC_ROUTE_FONT_R8 */'
    const raw = Buffer.concat([base, Buffer.from(`/* IHUI_PUBLIC_FONT_FACE_V1 */\n${fontManifest.style}\n`)])
    const hash = crypto.createHash('sha256').update(raw).digest('hex').slice(0, 12)
    const name = `css-${hash}.css`
    if (!outputs.has(name)) outputs.set(name, { raw, br: brotliQ11(raw), gz: zlib.gzipSync(raw, { level: 9 }), baseLen: base.length })
    bundleByKey.set(key, name)
    return { bundle: name, skipped }
  }
  const routeMeta = {}
  for (const route of builtRoutes) {
    const links = linksByRoute.get(route)
    const { bundle, skipped } = bundleFor(links)
    routeMeta[route] = { links, skipped, bundle }
  }
  const manifest = { version: 1, builtAt: new Date().toISOString(), routes: routeMeta }
  for (const [name, data] of outputs) {
    writeFileSync(join(OUT_DIR, name), data.raw)
    writeFileSync(join(OUT_DIR, name + '.br'), data.br)
    writeFileSync(join(OUT_DIR, name + '.gz'), data.gz)
  }
  writeFileSync(join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2))
  for (const [name, data] of outputs) console.log(JSON.stringify({ bundle: name, raw: data.raw.length, br: data.br.length, gz: data.gz.length, base: data.baseLen }))
  for (const [route, m] of Object.entries(routeMeta)) console.log(`ROUTE ${route.padEnd(28)} links=${m.links.length} skipped=${m.skipped.length} bundle=${m.bundle} firstLink=${m.links[0]}`)
}
main().catch((e) => { console.error(e); process.exit(1) })