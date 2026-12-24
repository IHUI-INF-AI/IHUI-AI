#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。

/**
 * legacy-uuid-v4.cjs — 给 miniprogram-ci 的历史依赖 request@2.88 补 uuid/v4 子路径。
 * Node 22 下 uuid@11 不再导出 ./v4；子进程经 NODE_OPTIONS --require 预加载本垫片，
 * 把 require("uuid/v4") 映射到 Node 内置 crypto.randomUUID（等价 UUID v4 字符串）。
 */
const Module = require('node:module')
const { randomUUID } = require('node:crypto')
const origLoad = Module._load
Module._load = function loadWithLegacyUuidV4(request, parent, isMain) {
  if (request === 'uuid/v4') return () => randomUUID()
  return origLoad.call(this, request, parent, isMain)
}
