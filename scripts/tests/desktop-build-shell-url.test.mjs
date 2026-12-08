// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 壳窗口地址的构建期硬闸 + 强制写入的反证用例（2026-12-08 立）。
 *
 * 立因：tauri.conf.json 的 windows[0].url 被并行会话基于旧工作区整体覆盖了三次
 * （82ec07dd8、60252406a、一次 merge 收敛），每次都改回 http://127.0.0.1:8801/。
 * 一旦漏掉，产物就是"加载本机服务"的壳：本机没起服务 ⇒ 退离线页（用户观感顶不出来），
 * 且 api_base 取窗口 origin ⇒ 跨域拿不到登录态（capability 401 / ws_ticket 404）。
 * 所以判据挂在构建入口上，并在产物侧强制改写，不依赖"某次提交写对了文件"。
 */
import assert from 'node:assert/strict'
import { readFileSync, rmSync } from 'node:fs'
import { dirname } from 'node:path'
import test from 'node:test'

import { __test__, shellWindowUrlProblem } from '../desktop-build.mjs'

const { writeShellSiteConfig, SHELL_SITE_URL } = __test__

test('生产档:仓库当前事实源必须是线上站点', () => {
  assert.ok(shellWindowUrlProblem([], false) === null)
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

test('构建期强制写入线上地址:产物不依赖仓库文件写对', () => {
  const slot = `test-shell-site-${process.pid}-${Date.now()}`
  const file = writeShellSiteConfig(slot)
  const conf = JSON.parse(readFileSync(file, 'utf8'))
  assert.equal(conf.app.windows[0].url, SHELL_SITE_URL)
  assert.equal(SHELL_SITE_URL, 'https://www.aizhs.top/')
  // --config 传的是完整配置，其它窗口属性必须原样保留（否则会丢标题/尺寸）
  assert.ok(conf.app.windows[0].title, '窗口标题不能被覆盖丢掉')
  assert.ok(conf.app.windows[0].width > 0, '窗口尺寸不能被覆盖丢掉')
  rmSync(dirname(file), { recursive: true, force: true })
})
