// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// PITR WAL 守护单测：加密格式与生产 PowerShell 解密器互通、WAL 段名筛选。
// 运行：node --test scripts/tests/pg-wal-guard.test.mjs
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import {
  decryptBuffer,
  decideReceiverAction,
  encryptBuffer,
  expectedEncryptedLength,
  isCompletedWalName,
  isGuardStateFresh,
  parseReceiverPids,
  pollHealthySlot,
} from '../pg-wal-guard.mjs'

test('加密格式：IHUIBAK1 头 + 长度公式 + 往返可解、每次密文不同', () => {
  const keyHex = randomBytes(32).toString('hex')
  const plain = randomBytes(4097)
  const a = encryptBuffer(plain, keyHex)
  const b = encryptBuffer(plain, keyHex)
  assert.equal(a.subarray(0, 8).toString('ascii'), 'IHUIBAK1')
  assert.equal(a.length, expectedEncryptedLength(plain.length))
  assert.equal(expectedEncryptedLength(0), 56)
  assert.equal(expectedEncryptedLength(16), 40 + 16 + 16)
  assert.deepEqual(decryptBuffer(a, keyHex), plain)
  assert.notDeepEqual(a.subarray(8, 40), b.subarray(8, 40), '盐与 IV 必须每次随机')
  assert.throws(() => encryptBuffer(plain, 'not-a-key'), /64 位十六进制/)
})

test('WAL 段名筛选：只认完成段与时间线历史文件，不碰 .partial', () => {
  assert.equal(isCompletedWalName('000000010000000D00000034'), true)
  assert.equal(isCompletedWalName('000000010000000D00000034.partial'), false)
  assert.equal(isCompletedWalName('000000010000000d00000034'), false)
  assert.equal(isCompletedWalName('00000002.history'), true)
  assert.equal(isCompletedWalName('000000010000000D00000034.enc'), false)
  assert.equal(isCompletedWalName('../000000010000000D00000034'), false)
})

test('守护健康状态判据：必须活跃复制槽、无错误且最近 15 分钟内成功过', () => {
  const now = Date.parse('2026-12-21T20:30:00+08:00')
  const fresh = { lastSuccessAt: '2026-12-21T20:25:00+08:00', active: 't', walStatus: 'reserved' }
  assert.equal(isGuardStateFresh(fresh, now), true)
  assert.equal(isGuardStateFresh({ ...fresh, lastSuccessAt: '2026-12-21T20:10:00+08:00' }, now), false, '超过 15 分钟算陈旧')
  assert.equal(isGuardStateFresh({ ...fresh, lastError: '复制槽未激活' }, now), false, '带错误不算健康')
  assert.equal(isGuardStateFresh({ ...fresh, active: 'f' }, now), false, '复制槽不活跃不算健康')
  assert.equal(isGuardStateFresh({ ...fresh, walStatus: 'lost' }, now), false, '复制槽丢失不算健康')
  assert.equal(isGuardStateFresh(null, now), false)
})

test('复制槽健康轮询：接收进程刚拉起尚未激活时等它转 active，超时才抛错', () => {
  let calls = 0
  const seq = [new Error('复制槽 ihui_wal_slot 不健康（active=f, wal_status=reserved）'), new Error('复制槽 ihui_wal_slot 不健康（active=f, wal_status=reserved）'), { active: 't', walStatus: 'reserved' }]
  const got = pollHealthySlot(
    () => {
      const v = seq[calls++]
      if (v instanceof Error) throw v
      return v
    },
    { timeoutMs: 1000, intervalMs: 1, sleepMs: () => {} },
  )
  assert.deepEqual(got, { active: 't', walStatus: 'reserved' })
  assert.equal(calls, 3, '应重试到槽激活为止')
  let t = 0
  assert.throws(
    () =>
      pollHealthySlot(
        () => {
          throw new Error('复制槽 ihui_wal_slot 不健康（active=f, wal_status=reserved）')
        },
        { timeoutMs: 100, intervalMs: 10, sleepMs: (ms) => { t += ms }, now: () => t },
      ),
    /不健康/,
    '超时仍不健康必须抛错，不得吞掉',
  )
})

test('接收进程探针解析与去重判据：查不到进程表不猜着拉、多实例清到只剩 1 个', () => {
  const csv = '\r\n"pg_receivewal.exe","16864","Services","0","3,104 K"\r\n"pg_receivewal.exe","28508","Services","0","3,096 K"\r\n'
  assert.deepEqual(parseReceiverPids(csv), [16864, 28508])
  assert.deepEqual(parseReceiverPids('INFO: No tasks are running which match the specified criteria.\r\n'), [])
  assert.equal(decideReceiverAction({ ok: true, pids: [] }), 'spawn')
  assert.equal(decideReceiverAction({ ok: true, pids: [1] }), 'none')
  assert.equal(decideReceiverAction({ ok: true, pids: [1, 2] }), 'dedupe')
  assert.equal(decideReceiverAction({ ok: false, pids: [] }), 'unknown', 'tasklist 超时/失败不得当成 0 个去再拉一个')
  assert.equal(decideReceiverAction(null), 'unknown')
})

test('Node 加密的 WAL 密文可被 PowerShell 生产解密算法原样解开(跨运行时互通)', { skip: process.platform !== 'win32' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-wal-guard-'))
  try {
    const keyHex = randomBytes(32).toString('hex')
    const plain = randomBytes(65536)
    const packed = encryptBuffer(plain, keyHex)
    const encPath = join(dir, 'wal.enc')
    const outPath = join(dir, 'wal.out')
    writeFileSync(encPath, packed)
    const ps = [
      "$ErrorActionPreference = 'Stop'",
      `$keyHex = '${keyHex}'`,
      'if ($keyHex -notmatch "^[0-9a-fA-F]{64}$") { throw "bad key" }',
      '$key = New-Object byte[] 32',
      'for ($i = 0; $i -lt 32; $i++) { $key[$i] = [Convert]::ToByte($keyHex.Substring($i * 2, 2), 16) }',
      `$in = [System.IO.File]::OpenRead('${encPath.replace(/'/g, "''")}')`,
      `$out = [System.IO.File]::Create('${outPath.replace(/'/g, "''")}')`,
      'try {',
      '  $head = New-Object byte[] 40',
      '  if ($in.Read($head, 0, 40) -ne 40) { throw "short header" }',
      '  if ([System.Text.Encoding]::ASCII.GetString($head, 0, 8) -ne "IHUIBAK1") { throw "bad magic" }',
      '  $salt = New-Object byte[] 16; [Array]::Copy($head, 8, $salt, 0, 16)',
      '  $iv = New-Object byte[] 16; [Array]::Copy($head, 24, $iv, 0, 16)',
      '  $aes = [System.Security.Cryptography.Aes]::Create()',
      '  $kdf = [System.Security.Cryptography.Rfc2898DeriveBytes]::new($key, $salt, 100000, [System.Security.Cryptography.HashAlgorithmName]::SHA256)',
      '  $aes.Key = $kdf.GetBytes(32); $aes.IV = $iv',
      '  $cs = [System.Security.Cryptography.CryptoStream]::new($in, $aes.CreateDecryptor(), [System.Security.Cryptography.CryptoStreamMode]::Read)',
      '  try { $cs.CopyTo($out, 1048576) } finally { $cs.Dispose(); $aes.Dispose() }',
      '} finally { $in.Dispose(); $out.Dispose() }',
      "Write-Output 'DECRYPT_OK'",
    ].join('\n')
    const encoded = Buffer.from(ps, 'utf16le').toString('base64')
    const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 30000,
    })
    assert.equal(r.status, 0, `PowerShell 解密失败：${r.stdout}\n${r.stderr}`)
    assert.match(String(r.stdout), /DECRYPT_OK/)
    const gotHash = createHash('sha256').update(readFileSync(outPath)).digest('hex')
    const wantHash = createHash('sha256').update(plain).digest('hex')
    assert.equal(gotHash, wantHash)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
