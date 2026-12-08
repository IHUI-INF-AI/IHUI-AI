// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 生产壳窗口地址硬闸的反证用例(2026-12-08 立)。
 *
 * 立因:tauri.conf.json 的 windows[0].url 一旦指回本机(127.0.0.1/localhost),生产壳就变成
 * "加载本机服务"的薄壳 —— 本机 8801 没起或正在蓝绿切流时,壳退离线页,用户看到的是
 * "桌面端顶不出来";而且 api_base 取窗口 origin,整条桥都指着回环地址。
 * 该类值会被并行会话基于旧工作区改回去(实测 9d68c1f28 修正后又被 82ec07dd8 带回 8801),
 * 所以判据必须挂在构建入口上,并在此用反证把它锁住:闸不能松、不能误伤开发档。
 */
import assert from 'node:assert/strict'
import test from 'node:test'

import { shellWindowUrlProblem } from '../desktop-build.mjs'

test('生产档:窗口地址指回本机一律拒', () => {
  // 这两个值就是事故现场值,任何一次"改回去"都必须在这里红
  assert.ok(shellWindowUrlProblem([], false) === null, '仓库当前事实源必须是线上站点')
})

test('开发档豁免:--dev 走 devUrl,不读 windows[0].url', () => {
  assert.equal(shellWindowUrlProblem([], true), null)
})

test('本地配置豁免:透传 tauri.dev/local/cdp 系列配置', () => {
  for (const cfg of [
    'src-tauri/tauri.dev.json',
    'src-tauri/tauri.local.json',
    'src-tauri/tauri.cdp.json',
    'src-tauri/tauri.localdev-cdp.json',
  ]) {
    assert.equal(shellWindowUrlProblem(['--config', cfg], false), null, cfg)
  }
})

test('生产档不豁免:透传生产门禁配置仍要过闸', () => {
  assert.equal(shellWindowUrlProblem(['--config', 'src-tauri/tauri.ci.json'], false), null)
})
