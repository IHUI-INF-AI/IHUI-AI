#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// IHUI 本机边缘加速器：把本机对 https://www.aizhs.top 的访问收敛到 127.0.0.1:443，
// 再回源到同机生产 Web 路由 127.0.0.1:8801，绕开公网 Cloudflare 跨境链路。
//
// 只在本机 hosts 把 www.aizhs.top 指向 127.0.0.1 / ::1 时生效；外网用户不受影响。
// 证书由 deploy/win/local-edge 下的本机根证书签发，只加入本机“受信任的根证书颁发机构”。
// 上游仍是同一套生产 Next 路由，Cookie 域、登录态、Service Worker 作用域全部保持 www.aizhs.top 不变。

import http from 'node:http'
import http2 from 'node:http2'
import https from 'node:https'
import net from 'node:net'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const EDGE_DIR = process.env.IHUI_LOCAL_EDGE_DIR || join(HERE, 'local-edge')
const UPSTREAM_HOST = '127.0.0.1'
const UPSTREAM_PORT = Number(process.env.IHUI_LOCAL_EDGE_UPSTREAM_PORT || 8801)
// 2026-12-14 立：WebSocket 必须直接交给 API，不能走 Web。
// 桌面端原生桥要 `wss://www.aizhs.top/ws/notifications`；本机边缘原来把**所有**路径都
// 转给 8801(Next)，而 Next 的 rewrite 不处理 upgrade，握手被回 404，于是桥接在上线后
// 从未注册成功（日志只有「WS 升级被拒 HTTP 404」）。这里按前缀把 /ws/* 直连 API。
const API_PORT = Number(process.env.IHUI_LOCAL_EDGE_API_PORT || 8802)
const LISTEN_HOST_V4 = process.env.IHUI_LOCAL_EDGE_HOST_V4 || '127.0.0.1'
const LISTEN_HOST_V6 = process.env.IHUI_LOCAL_EDGE_HOST_V6 || '::1'
const LISTEN_PORT = Number(process.env.IHUI_LOCAL_EDGE_PORT || 443)
const USE_H2 = process.env.IHUI_LOCAL_EDGE_H2 !== '0'
const HOST = process.env.IHUI_LOCAL_EDGE_HOST || 'www.aizhs.top'
const CERT_PEM = process.env.IHUI_LOCAL_EDGE_CERT_PEM || ''
const KEY_PEM = process.env.IHUI_LOCAL_EDGE_KEY_PEM || ''

function loadTls() {
  if (CERT_PEM && KEY_PEM) {
    return { cert: readFileSync(CERT_PEM), key: readFileSync(KEY_PEM) }
  }
  const pfx = readFileSync(join(EDGE_DIR, 'local-edge.pfx'))
  const passphrase = readFileSync(join(EDGE_DIR, 'local-edge.pfx.pass'), 'utf8').trim()
  return { pfx, passphrase }
}

function requestHost(req) {
  const raw = String(req.headers[':authority'] || req.headers.host || '').trim().toLowerCase()
  const host = raw.startsWith('[') ? raw : raw.split(':')[0]
  return host === 'www.aizhs.top' || host === 'fast.aizhs.top' ? host : HOST
}

/** 按路径挑上游端口：`/ws/*` 直连 API（WebSocket 不能被 Web 的 rewrite 处理），其余仍走 Web。 */
function upstreamPortFor(url) {
  const path = String(url || '')
  return path.startsWith('/ws/') || path === '/ws' ? API_PORT : UPSTREAM_PORT
}

function upstreamHeaders(req, opts = {}) {
  const headers = { ...req.headers }
  for (const key of Object.keys(headers)) { if (key.startsWith(':')) delete headers[key] }
  const host = requestHost(req)
  headers.host = host
  headers['x-forwarded-host'] = host
  headers['x-forwarded-proto'] = 'https'
  // 本机边缘标记:上游 Web 路由器据此跳过「www -> fast:8443」的 301。
  // 家宽 NAT 无 hairpin,本机若被 301 到 fast:8443 会直接打不开;公网访问不带此头,照常提速。
  if (HOST === 'www.aizhs.top') headers['x-ihui-local-edge'] = '1'
  headers['x-real-ip'] = req.socket.remoteAddress || '127.0.0.1'
  headers['x-forwarded-for'] = req.socket.remoteAddress || '127.0.0.1'
  // 2026-12-14：upgrade 请求**必须**保留 Connection/Upgrade，否则上游只当普通 GET，
  // WS 路由匹配不到，直接 404（这也是桥接握手一直失败的第二处原因）。
  for (const key of HOP_BY_HOP) {
    if (opts.forUpgrade && (key === 'connection' || key === 'upgrade')) continue
    delete headers[key]
  }
  return headers
}

const HOP_BY_HOP = [
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'proxy-connection',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]

/**
 * 上游路由可能同时带 content-length 与 transfer-encoding（Next 的压缩分支实测会这样），
 * 浏览器按 RFC 7230 会直接判协议错误。两者只能留一个；有 chunked 时必须丢掉 length。
 */
function responseHeaders(up) {
  const headers = { ...up.headers }
  for (const key of HOP_BY_HOP) delete headers[key]
  if (headers['transfer-encoding']) delete headers['content-length']
  return headers
}

function handle(req, res) {
  const started = Date.now()
  const upstream = http.request(
    {
      host: UPSTREAM_HOST,
      port: upstreamPortFor(req.url),
      method: req.method,
      path: req.url,
      headers: upstreamHeaders(req),
      timeout: 120000,
    },
    (up) => {
      res.writeHead(up.statusCode || 502, responseHeaders(up))
      up.pipe(res)
      up.on('end', () => {
        if (process.env.IHUI_LOCAL_EDGE_LOG === '1') {
          console.log(`${new Date().toISOString()} ${req.method} ${req.url} ${up.statusCode} ${Date.now() - started}ms`)
        }
      })
    },
  )
  upstream.on('timeout', () => upstream.destroy(new Error('upstream timeout')))
  upstream.on('error', (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
    }
    res.end(`<!doctype html><meta charset="utf-8"><title>本机加速器暂不可用</title><body style="font:15px/1.7 system-ui;padding:32px">本机加速器暂不可用：${String(err.message || err)}</body>`)
  })
  req.pipe(upstream)
  req.on('aborted', () => upstream.destroy())
}

function createServer(host) {
  const tls = { ...loadTls(), minVersion: 'TLSv1.2' }
  const server = USE_H2 ? http2.createSecureServer({ ...tls, allowHTTP1: true }, handle) : https.createServer(tls, handle)
  server.keepAliveTimeout = 65000
  server.headersTimeout = 70000
  server.on('upgrade', (req, socket, head) => {
    const upstream = http.request({
      host: UPSTREAM_HOST,
      port: upstreamPortFor(req.url),
      method: req.method,
      path: req.url,
      headers: upstreamHeaders(req, { forUpgrade: true }),
      timeout: 120000,
    })
    upstream.on('upgrade', (up, upSocket, upHead) => {
      let raw = 'HTTP/1.1 101 Switching Protocols\r\n'
      for (let i = 0; i < up.rawHeaders.length; i += 2) raw += `${up.rawHeaders[i]}: ${up.rawHeaders[i + 1]}\r\n`
      raw += '\r\n'
      socket.write(raw)
      if (upHead && upHead.length) socket.write(upHead)
      upSocket.pipe(socket)
      socket.pipe(upSocket)
      upSocket.on('error', () => socket.destroy())
      socket.on('error', () => upSocket.destroy())
    })
    upstream.on('response', (up) => {
      socket.write(`HTTP/1.1 ${up.statusCode} ${up.statusMessage}\r\n`)
      for (let i = 0; i < up.rawHeaders.length; i += 2) socket.write(`${up.rawHeaders[i]}: ${up.rawHeaders[i + 1]}\r\n`)
      socket.write('\r\n')
      up.pipe(socket)
    })
    upstream.on('error', () => socket.destroy())
    if (head && head.length) upstream.write(head)
    upstream.end()
    socket.on('error', () => upstream.destroy())
  })
  server.on('clientError', (_err, socket) => {
    if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\n\r\n')
    else socket.destroy()
  })
  server.listen(LISTEN_PORT, host, () => console.log(`IHUI edge listening https://${host}:${LISTEN_PORT} -> http://${UPSTREAM_HOST}:${UPSTREAM_PORT}`))
  return server
}

createServer(LISTEN_HOST_V4)
if (LISTEN_HOST_V6 && LISTEN_HOST_V6 !== 'off') createServer(LISTEN_HOST_V6)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
