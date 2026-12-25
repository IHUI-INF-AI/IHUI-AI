#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * legacy-uuid-v4.cjs — miniprogram-ci 历史依赖兼容垫片。
 * 1) request@2.88 仍 require("uuid/v4")，Node 22 下 uuid@11 不再导出 ./v4，映射为 crypto.randomUUID()。
 * 2) 若 Babel helper-compilation-targets 解析到 lru-cache@11 对象，回退其 LRUCache 构造函数。
 * 3) miniprogram-ci 2.1.31 的压缩任务按 terser 4 的同步 API 编写，terser 5 的 minify 返回 Promise，
 *    导致 doBabelTask 返回的 code 为 undefined；这里把 doCompress 改成正确 await terser 5。
 * 4) 微信上传/预览接口白名单按 IPv4 配置，而本机 TUN 代理下系统 DNS 返回 fake-ip，
 *    代理内核重解析会优先走 IPv6 导致 -10008 invalid ip；这里对微信域名用公网 DoH
 *    取真实 A 记录并把真实 IPv4 交给 Node，让 TUN 只走 IPv4 出口。
 * 子进程经 NODE_OPTIONS --require 预加载本垫片；主进程由 upload-miniapp.mjs 导入。
 */
const Module = require('node:module')
const { randomUUID } = require('node:crypto')
const { sep } = require('node:path')

const dns = require('node:dns')
const net = require('node:net')
const { lookup: nativeLookup } = dns
dns.setDefaultResultOrder('ipv4first')
if (typeof net.setDefaultAutoSelectFamily === 'function') net.setDefaultAutoSelectFamily(false)
const isWeChatHost = (host) => typeof host === 'string' && /(^|\.)(servicewechat\.com|weixin\.qq\.com|qq\.com)$/i.test(host)
const wechatIPv4Cache = new Map()
const WECHAT_DOH_TTL_MS = 5 * 60 * 1000
function resolveWechatRealIPv4(hostname) {
  const key = String(hostname).toLowerCase()
  const now = Date.now()
  const cached = wechatIPv4Cache.get(key)
  if (cached && cached.expires > now) return cached.promise
  const promise = fetch(`https://dns.alidns.com/resolve?name=${encodeURIComponent(key)}&type=A`, {
    headers: { accept: 'application/dns-json' },
    signal: AbortSignal.timeout(8000),
  })
    .then((res) => (res.ok ? res.json() : { Answer: [] }))
    .then((json) => [
      ...new Set(
        (json.Answer || [])
          .filter((a) => a.type === 1 && /^\d{1,3}(?:\.\d{1,3}){3}$/.test(String(a.data)))
          .map((a) => String(a.data)),
      ),
    ])
    .catch(() => [])
  wechatIPv4Cache.set(key, { promise, hasResult: false, expires: now + 30 * 1000 })
  promise.then((ips) => {
    if (ips.length) wechatIPv4Cache.set(key, { promise, hasResult: true, expires: now + WECHAT_DOH_TTL_MS })
  })
  return promise
}
const ipv4Lookup = function ihuiWeChatIPv4Lookup(hostname, options, callback) {
  if (typeof options === 'function') { callback = options; options = {} }
  const opts = typeof options === 'number' ? { family: options } : { ...(options || {}) }
  if (isWeChatHost(hostname)) {
    resolveWechatRealIPv4(hostname).then((ips) => {
      if (!ips.length) {
        nativeLookup.call(dns, hostname, { ...opts, family: 4 }, callback)
        return
      }
      const list = ips.map((address) => ({ address, family: 4 }))
      if (opts.all) callback(null, list)
      else callback(null, list[0].address, 4)
    }, () => nativeLookup.call(dns, hostname, { ...opts, family: 4 }, callback))
    return
  }
  return nativeLookup.call(dns, hostname, opts, callback)
}
const origSocketConnect = net.Socket.prototype.connect
net.Socket.prototype.connect = function ihuiWeChatIPv4Connect(...args) {
  const first = args[0]
  if (first && typeof first === 'object') {
    const host = first.host || first.hostname
    if (isWeChatHost(host)) {
      args[0] = { ...first, family: 4, autoSelectFamily: false, lookup: ipv4Lookup }
    }
  }
  return origSocketConnect.apply(this, args)
}
for (const modName of ['node:http', 'node:https']) {
  const mod = require(modName)
  const origRequest = mod.request
  mod.request = function ihuiWeChatIPv4Request(...args) {
    let options = args[0]
    let host = ''
    if (typeof options === 'string' || options instanceof URL) {
      try { host = new URL(String(options)).hostname } catch {}
    } else if (options && typeof options === 'object') {
      host = options.hostname || options.host || ''
    }
    if (isWeChatHost(String(host).split(':')[0])) {
      if (typeof options === 'string' || options instanceof URL) {
        args[1] = { ...(args[1] && typeof args[1] === 'object' ? args[1] : {}), family: 4, autoSelectFamily: false, lookup: ipv4Lookup }
      } else if (options && typeof options === 'object') {
        args[0] = { ...options, family: 4, autoSelectFamily: false, lookup: ipv4Lookup }
      }
    }
    return origRequest.apply(this, args)
  }
}

const origLoad = Module._load
Module._load = function loadWithLegacyUuidV4(request, parent, isMain) {
  if (request === 'uuid/v4') return () => randomUUID()
  if (
    request === 'lru-cache' &&
    parent &&
    String(parent.filename || '').includes('@babel' + sep + 'helper-compilation-targets')
  ) {
    const loaded = origLoad.apply(this, arguments)
    if (typeof loaded !== 'function' && loaded && typeof loaded.LRUCache === 'function') return loaded.LRUCache
    return loaded
  }
  if (String(request).replace(/\\/g, '/').endsWith('script_task/minify_script_task')) {
    const loaded = origLoad.apply(this, arguments)
    if (loaded && typeof loaded.doCompress === 'function' && !loaded.doCompress.__ihuiAwaitTerser) {
      const parentRequire = Module.createRequire(parent && parent.filename ? parent.filename : __filename)
      const asyncDoCompress = async function ihuiDoCompress(projectPath, input) {
        const { code, map } = input || {}
        const sourceMap = map
          ? { includeSources: true, content: typeof map === 'string' ? JSON.parse(map) : map, filename: projectPath }
          : { includeSources: true, content: undefined, filename: projectPath }
        const terser = parentRequire('terser')
        const result = await terser.minify(code, {
          toplevel: true,
          compress: { drop_console: false, drop_debugger: false },
          sourceMap,
        })
        if (result && result.error) throw result.error
        return { code: result && result.code, map: result && result.map }
      }
      asyncDoCompress.__ihuiAwaitTerser = true
      loaded.doCompress = asyncDoCompress
    }
    return loaded
  }
  return origLoad.call(this, request, parent, isMain)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
