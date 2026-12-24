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
 * 4) 微信上传接口优先走 IPv6，而公众平台白名单按 IPv4 配置；对微信域名强制 IPv4。
 * 子进程经 NODE_OPTIONS --require 预加载本垫片；主进程由 upload-miniapp.mjs 内同名逻辑处理。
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
const ipv4Lookup = function ihuiWeChatIPv4Lookup(hostname, options, callback) {
  if (typeof options === 'function') { callback = options; options = {} }
  if (isWeChatHost(hostname)) options = { ...(options || {}), family: 4 }
  return nativeLookup.call(this, hostname, options, callback)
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
