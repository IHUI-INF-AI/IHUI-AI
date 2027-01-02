/**
 * Artifacts 安装为应用（PWA，2026-12-23 第 305 批）。
 *
 * 对标上游 internal/artifact/app.go：`/a/<id>/` 为应用范围与起点，
 * 仅最新版目录提供 web manifest、192/512 图标与 Service Worker；
 * 图标用内置 5×7 点阵字形与最小 PNG 编码器生成，不引入第三方图形依赖。
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'
import { ensureStaticHtmlControlsStyleTag } from '@ihui/shared/design/static-html-controls'

// 离线兜底页无法访问站内字体:内嵌项目完整官方 HarmonyOS Sans SC Regular 字库（29063 码位、20902 汉字），零外网也显示项目字体，不再使用字符子集。
const OFFLINE_FONT_B64 = readFileSync(
  fileURLToPath(new URL('../assets/fonts/HarmonyOS_SansSC_Regular.gb2312-l12.woff2', import.meta.url)),
).toString('base64')

const ARTIFACT_PWA_ICON_SIZES = [192, 512] as const

const PALETTE = [
  '#4C6EF5',
  '#5E81AC',
  '#0F766E',
  '#B45309',
  '#9D4EDD',
  '#BE123C',
  '#1D4ED8',
  '#475569',
]

const FONT: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
}

export function artifactAppName(title: string, id: string): { name: string; shortName: string } {
  const clean = title.trim()
  const name = clean || id
  const shortName = Array.from(name).slice(0, 24).join('')
  return { name, shortName }
}

function artifactAppColor(id: string): string {
  const digest = createHash('sha256').update(id).digest()
  return PALETTE[digest[0]! % PALETTE.length]!
}

export function artifactAppManifest(title: string, id: string): Record<string, unknown> {
  const { name, shortName } = artifactAppName(title, id)
  const color = artifactAppColor(id)
  return {
    id: `/a/${id}/`,
    name,
    short_name: shortName,
    description: '',
    start_url: `/a/${id}/`,
    scope: `/a/${id}/`,
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: color,
    icons: ARTIFACT_PWA_ICON_SIZES.map((size) => ({
      src: `/a/${id}/_api/app-icon-${size}.png`,
      sizes: `${size}x${size}`,
      type: 'image/png',
      purpose: 'any',
    })),
  }
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]!
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return (c ^ 0xffffffff) >>> 0
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const name = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])), 0)
  return Buffer.concat([len, name, data, crc])
}

function encodePng(width: number, height: number, rgba: Buffer): Buffer {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

function hexRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function artifactAppIconPng(title: string, id: string, size: number): Buffer {
  if (size !== 192 && size !== 512) throw new Error('unsupported icon size')
  const [r, g, b] = hexRgb(artifactAppColor(id))
  const pixels = Buffer.alloc(size * size * 4)
  const set = (x: number, y: number, red: number, green: number, blue: number, alpha = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    const i = (y * size + x) * 4
    pixels[i] = red
    pixels[i + 1] = green
    pixels[i + 2] = blue
    pixels[i + 3] = alpha
  }
  const radius = Math.round(size * 0.22)
  const s = size - 1
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = Math.max(radius - x, 0, x - (s - radius))
      const dy = Math.max(radius - y, 0, y - (s - radius))
      if (dx * dx + dy * dy <= radius * radius) set(x, y, r, g, b)
    }
  }
  const first = Array.from(title.trim())[0]?.toUpperCase() ?? ''
  const glyph = FONT[first]
  if (glyph) {
    const cell = Math.max(1, Math.floor(size * 0.095))
    const ox = Math.floor((size - cell * 5) / 2)
    const oy = Math.floor((size - cell * 7) / 2)
    for (let row = 0; row < 7; row++) {
      const bits = glyph[row]!
      for (let col = 0; col < 5; col++) {
        if (bits[col] !== '1') continue
        for (let yy = 0; yy < cell; yy++) {
          for (let xx = 0; xx < cell; xx++) {
            set(ox + col * cell + xx, oy + row * cell + yy, 255, 255, 255)
          }
        }
      }
    }
  } else {
    // 中文或其它无点阵字形的标题：白色文档图标
    const left = Math.round(size * 0.34)
    const right = Math.round(size * 0.66)
    const top = Math.round(size * 0.22)
    const bottom = Math.round(size * 0.78)
    const thick = Math.max(2, Math.round(size * 0.035))
    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const edge = x < left + thick || x > right - thick || y < top + thick || y > bottom - thick
        if (edge) set(x, y, 255, 255, 255)
      }
    }
    const lineH = Math.max(2, Math.round(size * 0.035))
    for (let i = 0; i < 3; i++) {
      const ly = Math.round(size * (0.38 + i * 0.11))
      const lx1 = Math.round(size * (0.41 + (i === 2 ? 0.07 : 0)))
      const lx2 = Math.round(size * 0.59)
      for (let y = ly; y < ly + lineH; y++) {
        for (let x = lx1; x <= lx2; x++) set(x, y, 255, 255, 255)
      }
    }
  }
  return encodePng(size, size, pixels)
}

export function artifactAppWorkerJs(id: string, title: string): string {
  const safeId = id
  const safeTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const offline = ensureStaticHtmlControlsStyleTag(
    [
      '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      `<title>${safeTitle || safeId}</title>`,
      `<style>@font-face{font-family:'HarmonyOS Sans SC';src:url(data:font/woff2;base64,${OFFLINE_FONT_B64}) format('woff2');font-weight:400;font-style:normal;font-display:swap}html{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.6 'HarmonyOS Sans SC','PingFang SC','Microsoft YaHei',sans-serif}main{text-align:center;padding:24px}h1{font-weight:400}</style>`,
      '</head><body><main><h1>暂时连不上 Magpie</h1><p>这个应用需要本机的 Magpie 在运行，3 秒后会自动重试。</p></main>',
      '<script>setTimeout(function(){location.reload()},3000)</script></body></html>',
    ].join(''),
  )
  const escaped = offline.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n')
  return `/* Magpie artifact app worker ${safeId} */
self.addEventListener('install',function(){self.skipWaiting()});
self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim())});
var OFFLINE='${escaped}';
self.addEventListener('fetch',function(e){
  if(e.request.mode!=='navigate')return;
  // 仅真正离线时接管导航；在线导航直接走浏览器网络，避免内置浏览器里 Service Worker 的 fetch 失败把正常页面误判成离线。
  if(!self.navigator||self.navigator.onLine!==false)return;
  e.respondWith(new Response(OFFLINE,{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}));
});
`
}

export function injectArtifactPwaHead(html: string, id: string, pinned: boolean): string {
  const icon = `/a/${id}/_api/app-icon-192.png`
  const manifest = `/a/${id}/_api/app.webmanifest`
  const tags = [
    `<link rel="icon" type="image/png" sizes="192x192" href="${icon}">`,
    pinned ? '' : `<link rel="manifest" href="${manifest}">`,
    pinned
      ? ''
      : `<script>try{if('serviceWorker' in navigator){navigator.serviceWorker.register('/a/${id}/_api/app-sw.js',{scope:'/a/${id}/'});}}catch(e){}</script>`,
  ].join('')
  const withControls = ensureStaticHtmlControlsStyleTag(html)
  if (/<\/head>/i.test(withControls)) return withControls.replace(/<\/head>/i, `${tags}</head>`)
  if (/<head\b[^>]*>/i.test(withControls)) {
    return withControls.replace(/<head\b[^>]*>/i, (m) => `${m}${tags}`)
  }
  return `${tags}${withControls}`
}
