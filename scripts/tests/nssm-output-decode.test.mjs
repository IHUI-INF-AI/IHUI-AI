// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// 守门:nssm 输出解码与重试(scripts/lib/nssm-path.mjs 的 decodeNssmOutput / runNssm)。
//
// 立因(2027-01-02):nssm 2.24 win64 的 `get <svc> AppEnvironmentExtra` 走管道时输出 UTF-16LE,
// 按 utf8 直读会得到夹 NUL 的乱码键名 — service-drift 因此从 2026-12-16 起 2600+ 轮把
// 「关键防线开关缺失」误报成 breach;同一命令还实测约 1/4 概率以 0xC0000005 崩溃。
// 判据要钉住三件事:UTF-16LE 能解、utf8 不乱改、偶发失败会重试。
import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { decodeNssmOutput, runNssm } from '../lib/nssm-path.mjs'

test('decodeNssmOutput: UTF-16LE(无 BOM,夹 NUL)输出必须还原成正常键名', () => {
  const src = 'IHUI_EDGE_SECRET_MODE=enforce\r\r\nIHUI_EDGE_SECRET=abc\r\n'
  const buf = Buffer.from(src, 'utf16le')
  assert.equal(decodeNssmOutput(buf), src)
})

test('decodeNssmOutput: 普通 utf8 输出原样返回(不误判成 UTF-16)', () => {
  const src = 'Start = SERVICE_AUTO_START\r\nAppExit Default = Restart\r\n'
  assert.equal(decodeNssmOutput(Buffer.from(src, 'utf8')), src)
})

test('decodeNssmOutput: 带 UTF-16LE BOM 时剥掉 BOM', () => {
  const src = 'IHUI_WAF_MODE=enforce'
  const buf = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(src, 'utf16le')])
  assert.equal(decodeNssmOutput(buf), src)
})

test('runNssm: 子进程输出 UTF-16LE 时能解回原文', () => {
  const out = runNssm(
    ['-e', 'process.stdout.write(Buffer.from("A=1\\r\\n","utf16le"))'],
    { nssmPath: process.execPath, timeoutMs: 15_000, attempts: 1 },
  )
  assert.equal(out.replace(/\r?\n$/, ''), 'A=1')
})

test('runNssm: 子进程偶发非零退出(模拟 nssm 0xC0000005)时自动重试直到成功', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-runNssm-'))
  const counter = join(dir, 'count.txt')
  try {
    const script =
      'const fs=require("fs");const f=process.argv[1];' +
      'const n=fs.existsSync(f)?Number(fs.readFileSync(f,"utf8")):0;' +
      'fs.writeFileSync(f,String(n+1));' +
      'if(n<2)process.exit(3221225477);' +
      'process.stdout.write("OK=1")'
    const out = runNssm(['-e', script, counter], { nssmPath: process.execPath, attempts: 4 })
    assert.equal(out, 'OK=1')
    assert.equal(Number(readFileSync(counter, 'utf8')), 3)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('runNssm: 每次都失败才抛出(不静默返回空串)', () => {
  assert.throws(() =>
    runNssm(['-e', 'process.exit(3221225477)'], { nssmPath: process.execPath, attempts: 2, timeoutMs: 15_000 }),
  )
})
