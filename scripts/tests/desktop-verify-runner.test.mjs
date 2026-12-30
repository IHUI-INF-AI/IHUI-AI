// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 桌面端一次性验证子进程硬超时/清进程树单源测试(2026-12-31 立)
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { runWithHardTimeout, spawnOrphanWatchdog, taskkillPath } from '../lib/desktop-verify-runner.mjs'

test('runWithHardTimeout: 到点强制结束并返回 124，不无限等待', async () => {
  const started = Date.now()
  const result = await runWithHardTimeout(
    process.execPath,
    ['-e', 'setTimeout(() => {}, 60000)'],
    { timeoutMs: 400, stdio: 'ignore' },
  )
  const elapsed = Date.now() - started
  assert.equal(result.timedOut, true)
  assert.equal(result.code, 124)
  assert.ok(elapsed < 20_000, `应在超时后很快返回，实际 ${elapsed}ms`)
})

test('runWithHardTimeout: 正常退出透传退出码', async () => {
  const result = await runWithHardTimeout(process.execPath, ['-e', 'process.exit(0)'], {
    timeoutMs: 5000,
    stdio: 'ignore',
  })
  assert.equal(result.timedOut, false)
  assert.equal(result.code, 0)
})

test('runWithHardTimeout: 超时清理不得调用可能阻塞的日志函数(父会话管道失效场景)', async () => {
  const started = Date.now()
  let logCalls = 0
  const result = await runWithHardTimeout(
    process.execPath,
    ['-e', 'setTimeout(() => {}, 60000)'],
    {
      timeoutMs: 400,
      stdio: 'ignore',
      log() {
        logCalls += 1
      },
    },
  )
  const elapsed = Date.now() - started
  assert.equal(result.timedOut, true)
  assert.equal(result.code, 124)
  assert.equal(logCalls, 0, '超时清理路径禁止调用同步日志，避免父会话断开时管道写阻塞')
  assert.ok(elapsed < 20_000, `应在超时后很快返回，实际 ${elapsed}ms`)
})

test('孤儿看门狗: 父脚本被硬杀后必须补刀清理子进程树(防遗留隐藏窗口/孤儿进程)', async () => {
  const dummyParent = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], {
    stdio: 'ignore',
    windowsHide: true,
  })
  const dummyChild = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], {
    stdio: 'ignore',
    windowsHide: true,
  })
  const watchdog = spawnOrphanWatchdog(dummyParent.pid, dummyChild.pid)
  try {
    const childExit = new Promise((resolve) => dummyChild.once('exit', () => resolve(true)))
    await new Promise((r) => setTimeout(r, 300))
    // 只杀父进程本体(模拟父脚本被外部硬杀、来不及跑 cleanup),不杀子进程
    if (process.platform === 'win32') {
      spawnSync(taskkillPath(), ['/PID', String(dummyParent.pid), '/F'], {
        stdio: 'ignore',
        windowsHide: true,
      })
    } else {
      dummyParent.kill('SIGKILL')
    }
    const timedOut = await Promise.race([
      childExit.then(() => false),
      new Promise((r) => setTimeout(() => r(true), 20_000)),
    ])
    assert.equal(timedOut, false, '看门狗必须在父进程消失后 20 秒内清理孤儿进程')
  } finally {
    try {
      dummyChild.kill()
    } catch {}
    try {
      dummyParent.kill()
    } catch {}
    try {
      watchdog?.kill()
    } catch {}
  }
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
