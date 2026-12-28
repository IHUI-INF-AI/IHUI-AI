// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「对外版本号 → 内部安装序号」唯一换算(scripts/app-version-code.mjs)的镜像测试。
 *
 * 2026-12-16 李总定档「对内对外也都只有一个版本」:对外是 app-version.json 的两点三段
 * (如 1.33.4),对内是同一串按位换算出来的安装序号(103304000)。本测试钉死三件事:
 *   ① 换算式本身:已知值、单调性、天花板、非法形态拒绝;
 *   ② 真源同源:app-version.json 的当前版本换算结果 = app.config.js 导出的 VERSION_CODE_FLOOR
 *      (两处各有一份实现——app.config.js 必须内联才能被守门 201 单独求值——逐值对账防漂移);
 *   ③ CLI:无参打印 app-version.json 的换算号、--of 指定版本、--json 形态。
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import * as nodeFs from 'node:fs'
import * as nodePath from 'node:path'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import vm from 'node:vm'

import {
  ROOT,
  VERSION_CODE_CEILING,
  readAppVersion,
  versionToCode,
} from '../app-version-code.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const SCRIPTS_DIR = resolve(HERE, '..')
const SCRIPT = join(SCRIPTS_DIR, 'app-version-code.mjs')

function runCli(args) {
  return execFileSync(process.execPath, [SCRIPT, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 30_000,
  }).trim()
}

test('versionToCode:已知值逐位换算(1.33.4 → 103304000)', () => {
  assert.equal(versionToCode('1.33.4'), 103304000)
  assert.equal(versionToCode('1.33.5'), 103305000)
  assert.equal(versionToCode('1.34.0'), 103400000)
  assert.equal(versionToCode('1.33.9'), 103309000)
  assert.equal(versionToCode('2.0.0'), 200000000)
  assert.equal(versionToCode('1.0.0'), 100000000)
  assert.equal(versionToCode('21.0.0'), 2100000000) // 刚好顶到天花板仍合法
  assert.equal(versionToCode('v1.33.4'), 103304000) // 容忍前缀 v
  assert.equal(versionToCode(' 1.33.4 '), 103304000) // 容忍首尾空白
})

test('versionToCode:严格单调,且高于历史遗留最大号(26160178 / 30000256)', () => {
  assert.ok(versionToCode('1.33.4') > 30000256)
  assert.ok(versionToCode('1.33.4') > 26160178)
  const chain = ['1.28.6', '1.28.7', '1.29.0', '1.33.3', '1.33.4', '1.33.5', '1.34.0', '2.0.0']
  for (let i = 1; i < chain.length; i++) {
    assert.ok(
      versionToCode(chain[i]) > versionToCode(chain[i - 1]),
      `${chain[i]} 换算号应大于 ${chain[i - 1]}`,
    )
  }
})

test('versionToCode:非法形态与超天花板一律抛错(不接受任何第二套号)', () => {
  for (const bad of ['1.33', '1.33.40', '1.33.4.1', '1.3334.4', '', 'abc', null, undefined, '1.33.x']) {
    assert.throws(() => versionToCode(bad), `应拒绝 ${JSON.stringify(bad)}`)
  }
  assert.ok(versionToCode('21.0.0') <= VERSION_CODE_CEILING)
  assert.throws(() => versionToCode('22.0.0'), /天花板/)
  assert.throws(() => versionToCode('99.0.0'), /天花板/)
})

/**
 * 以 CJS 形式独立求值 apps/mobile-rn/app.config.js(与守门 201 的 evaluateFace 同法:
 * 拷进 scratch 当 .cjs 求值,避免被 package.json 的 type=module 误判成 ESM)。
 * 这里用 vm 沙箱 + 只喂它顶层真正会 require 的三个模块(package.json / node:fs / node:path)。
 */
function loadAppConfigExports() {
  const dir = join(ROOT, 'apps/mobile-rn')
  const src = readFileSync(join(dir, 'app.config.js'), 'utf8')
  const mod = { exports: {} }
  const sandbox = {
    module: mod,
    exports: mod.exports,
    __dirname: dir,
    __filename: join(dir, 'app.config.js'),
    process,
    console,
    require: (id) => {
      if (id === './package.json') return JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
      if (id === 'node:fs' || id === 'fs') return nodeFs
      if (id === 'node:path' || id === 'path') return nodePath
      throw new Error(`app.config.js 顶层出现未预期 require('${id}')`)
    },
  }
  vm.runInNewContext(src, sandbox, { filename: 'app.config.cjs' })
  return mod.exports
}

test('versionToCode:真源同源 —— app-version.json 当前版本换算号 === app.config.js 导出的 VERSION_CODE_FLOOR', () => {
  const version = readAppVersion()
  assert.match(version, /^\d{1,2}\.\d{1,3}\.\d$/, '对外版本号须为两点三段、末位个位数')
  const code = versionToCode(version)
  const appConfig = loadAppConfigExports()
  assert.equal(appConfig.VERSION_CODE_FLOOR, code, 'app.config.js 的 VERSION_CODE_FLOOR 必须与换算同值')
  assert.equal(appConfig.VERSION_CODE_CEILING, VERSION_CODE_CEILING, '天花板两处同值')
  assert.ok(Number.isInteger(code) && code > 0)
})

test('CLI:无参打印真源换算号;--of 与 --json 形态正确', () => {
  const current = readAppVersion()
  const code = versionToCode(current)
  assert.equal(runCli([]), String(code))
  assert.equal(runCli(['--of', '1.33.4']), '103304000')
  assert.deepEqual(JSON.parse(runCli(['--json'])), { version: current, code })
  // 非法版本:exit 2 且 stderr 点名拒绝
  let failed = null
  try {
    execFileSync(process.execPath, [SCRIPT, '--of', '1.33.44'], {
      cwd: ROOT,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 30_000,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  } catch (e) {
    failed = e
  }
  assert.ok(failed, '非法版本号应非零退出')
  assert.equal(failed.status, 2)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
