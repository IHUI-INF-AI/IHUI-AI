#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 公开页 JS 单包「漂移哨兵」：上游 Next 蓝绿重建后 chunk 指纹会整体换新，
// 此时边缘 manifest 里的 app/core 包已对不上，页面会退回「原始 81 个脚本」的未优化形态。
// 本脚本每 10 分钟比对一次「上游首页 HTML 的 chunk 集」与「manifest 里首屏应覆盖的 chunk 集」，
// 只有真的漂移才重建一次单包并重启边缘；无漂移只写一行日志，不占 CPU。
// 零弹窗：由 run-edge-bundle-watch.vbs 以隐藏窗口拉起。

import { stylesheetLinks } from './lib/edge-bundle-shared.mjs'
import http from 'node:http'
import net from 'node:net'
import zlib from 'node:zlib'
import { createHash } from 'node:crypto'
import {
  readFileSync,
  writeFileSync,
  existsSync,
  unlinkSync,
  appendFileSync,
  mkdirSync,
  statSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = join(HERE, '..', '..')
const BUNDLE_DIR = join(HERE, 'public-edge', 'js-bundles')
const MANIFEST = process.env.IHUI_EDGE_WATCH_MANIFEST || join(BUNDLE_DIR, 'manifest.json')
const LOCK = join(BUNDLE_DIR, '.bundle-watch.lock')
const BUILDER = join(HERE, 'build-edge-js-bundles.mjs')
const CSS_DIR = join(HERE, 'public-edge', 'css-bundles')
const CSS_MANIFEST = process.env.IHUI_EDGE_WATCH_CSS_MANIFEST || join(CSS_DIR, 'manifest.json')
const CSS_BUILDER = join(HERE, 'build-edge-css-bundles.mjs')
const ACTIVE_WEB_BG_FILE =
  process.env.IHUI_EDGE_WATCH_WEB_BG_FILE || join(REPO_ROOT, 'deploy', 'run', 'web-bluegreen.json')
const ACTIVE_WEB_DIR = process.env.IHUI_EDGE_WATCH_WEB_DIR || join(REPO_ROOT, 'apps', 'web')
const EDGE_SCRIPT = process.env.IHUI_EDGE_WATCH_EDGE_SCRIPT || join(HERE, 'ihui-local-edge.mjs')
const EDGE_HASH_STATE =
  process.env.IHUI_EDGE_WATCH_EDGE_HASH_STATE || join(HERE, 'public-edge', '.edge-script.sha')
const LOCAL_EDGE_SERVICE = process.env.IHUI_EDGE_WATCH_LOCAL_SERVICE || 'IHUI-LOCAL-EDGE'
const LOCAL_EDGE_HASH_STATE =
  process.env.IHUI_EDGE_WATCH_LOCAL_EDGE_HASH_STATE ||
  join(HERE, 'public-edge', '.local-edge-script.sha')
const DRY_RUN = process.env.IHUI_EDGE_WATCH_DRY_RUN === '1'
const NODE = process.execPath
const BASE = 'http://127.0.0.1:8801'
const HOST = 'fast.aizhs.top'
const ROUTE = '/'
const LOG_DIR = process.env.IHUI_EDGE_WATCH_LOG_DIR || join(HERE, '..', '..', 'logs')
const LOG_FILE = join(LOG_DIR, 'edge-bundle-watch.log')

function log(msg) {
  const line = `${new Date().toISOString()} ${msg}`
  console.log(line)
  try {
    mkdirSync(LOG_DIR, { recursive: true })
    appendFileSync(LOG_FILE, line + '\n', 'utf8')
  } catch {}
}

function request(path) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port: 8801,
        path,
        method: 'GET',
        headers: {
          host: HOST,
          cookie: 'locale=zh-CN',
          'accept-encoding': 'br',
          accept: 'text/html',
        },
      },
      (res) => {
        const chunks = []
        res.on('data', (d) => chunks.push(d))
        res.on('end', () => {
          let buf = Buffer.concat(chunks)
          try {
            if (res.headers['content-encoding'] === 'br') buf = zlib.brotliDecompressSync(buf)
            else if (res.headers['content-encoding'] === 'gzip') buf = zlib.gunzipSync(buf)
          } catch (err) {
            reject(new Error('decompress: ' + err.message))
            return
          }
          resolve({ status: res.statusCode, body: buf.toString('utf8') })
        })
      },
    )
    req.on('error', reject)
    req.setTimeout(15000, () => req.destroy(new Error('timeout')))
    req.end()
  })
}

function chunkScripts(html) {
  const out = []
  const re = /<script\b([^>]*)><\/script>/gi
  let m
  while ((m = re.exec(html))) {
    const attrs = m[1] || ''
    if (/\bnoModule\b/i.test(attrs)) continue
    const src = /\bsrc="([^"]+)"/.exec(attrs)?.[1]
    if (!src) continue
    if (src.startsWith('/__edge/js/')) continue
    if (/^\/_next\/static\/chunks\/.+\.js$/.test(src)) out.push(src)
  }
  return [...new Set(out)].sort()
}
