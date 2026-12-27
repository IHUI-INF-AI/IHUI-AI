#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import test from 'node:test'
import assert from 'node:assert/strict'
import { buildWslForwardArgs, extractWslArg, runInWsl, toWslPath } from '../lib/relay-agent-config/wsl.mjs'

test('toWslPath 把 Windows 盘符路径转成 /mnt/<drive>/...', () => {
  assert.equal(
    toWslPath('C:\\IHUI-AI\\scripts\\relay-agent-config.mjs'),
    '/mnt/c/IHUI-AI/scripts/relay-agent-config.mjs',
  )
  assert.equal(toWslPath('D:/work/agent config.mjs'), '/mnt/d/work/agent config.mjs')
  assert.equal(toWslPath('\\\\server\\share\\x'), null)
})

test('extractWslArg 支持 --wsl <distro> 与 --wsl=<distro> 并保留其余参数', () => {
  assert.deepEqual(extractWslArg(['apply', 'claude-code', '--wsl', 'Ubuntu', '--json']), {
    distro: 'Ubuntu',
    argvWithoutWsl: ['apply', 'claude-code', '--json'],
    missing: false,
  })
  assert.deepEqual(extractWslArg(['status', '--wsl=Ubuntu-22.04']), {
    distro: 'Ubuntu-22.04',
    argvWithoutWsl: ['status'],
    missing: false,
  })
  assert.equal(extractWslArg(['status']), null)
  assert.equal(extractWslArg(['status', '--wsl']).missing, true)
})

test('buildWslForwardArgs 生成 wsl.exe 参数并保留 -- 后的 Agent 参数', () => {
  const args = buildWslForwardArgs('Ubuntu', 'C:\\IHUI-AI\\scripts\\relay-agent-config.mjs', [
    'launch',
    'claude-code',
    '--base',
    'https://aizhs.top',
    '--wsl',
    'Ubuntu',
    '--',
    '--resume',
  ])
  assert.deepEqual(args, [
    '-d',
    'Ubuntu',
    '--',
    'node',
    '/mnt/c/IHUI-AI/scripts/relay-agent-config.mjs',
    'launch',
    'claude-code',
    '--base',
    'https://aizhs.top',
    '--',
    '--resume',
  ])
})

test('runInWsl 校验平台/发行版名并透传 spawn 结果与错误', () => {
  const linux = runInWsl('Ubuntu', ['status'], { platform: 'linux', scriptPath: 'C:\\x.mjs' })
  assert.equal(linux.ok, false)
  assert.equal(linux.status, 2)

  const bad = runInWsl('Ubuntu; rm -rf /', ['status'], {
    platform: 'win32',
    scriptPath: 'C:\\x.mjs',
    spawnImpl: () => {
      throw new Error('should not spawn')
    },
  })
  assert.equal(bad.ok, false)
  assert.match(bad.error, /合法/)

  let captured
  const ok = runInWsl('Ubuntu', ['status', '--wsl', 'Ubuntu', '--json'], {
    platform: 'win32',
    scriptPath: 'C:\\IHUI-AI\\scripts\\relay-agent-config.mjs',
    spawnImpl: (bin, args, opts) => {
      captured = { bin, args, opts }
      return { status: 0 }
    },
  })
  assert.equal(ok.ok, true)
  assert.equal(captured.bin, 'wsl.exe')
  assert.deepEqual(captured.args.slice(0, 5), [
    '-d',
    'Ubuntu',
    '--',
    'node',
    '/mnt/c/IHUI-AI/scripts/relay-agent-config.mjs',
  ])
  assert.deepEqual(captured.args.slice(5), ['status', '--json'])
  assert.equal(captured.opts.stdio, 'inherit')

  const missing = runInWsl('Ubuntu', ['status'], {
    platform: 'win32',
    scriptPath: 'C:\\x.mjs',
    spawnImpl: () => ({ error: { code: 'ENOENT', message: 'not found' } }),
  })
  assert.equal(missing.ok, false)
  assert.match(missing.error, /未找到 wsl\.exe/)
})