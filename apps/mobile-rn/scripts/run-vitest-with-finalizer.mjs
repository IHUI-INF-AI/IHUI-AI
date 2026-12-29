// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * mobile-rn 全量 vitest 的收尾闸。
 *
 * 2026-12-04 实测:62 个文件 / 458 条用例全部通过后,vitest 进程仍不退出,
 * 一直挂到 30 分钟 job timeout(日志已见 "Test Files 62 passed" 后无任何输出)。
 * 这里不改断言、不跳用例:仍跑同一份 `vitest run`,只把"测试已全部通过但进程不收尾"
 * 与"测试真失败"分开判 —— 前者按 JSON 报告确认 0 失败后终止整个进程组并退 0,
 * 后者保留原始失败退出码。
 *
 * 用法: node scripts/run-vitest-with-finalizer.mjs [vitest args...]
 */
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const RESULT = join(tmpdir(), `ihui-mobile-rn-vitest-${process.pid}.json`)
const IS_WIN = process.platform === 'win32'

rmSync(RESULT, { force: true })

const args = [
  'run',
  ...process.argv.slice(2),
  '--reporter=dot',
  '--reporter=json',
  `--outputFile=${RESULT}`,
]

const require = createRequire(import.meta.url)
const vitestPkgPath = require.resolve('vitest/package.json')
const vitestPkg = JSON.parse(readFileSync(vitestPkgPath, 'utf8'))
const vitestBin = resolve(dirname(vitestPkgPath), vitestPkg.bin?.vitest ?? './vitest.mjs')
if (!existsSync(vitestBin)) {
  console.error(`[finalizer] 找不到 vitest 入口: ${vitestBin}`)
  process.exit(1)
}

const child = spawn(process.execPath, [vitestBin, ...args], {
  stdio: 'inherit',
  detached: !IS_WIN,
  windowsHide: true,
  env: process.env,
})

let finished = false
let result = null

function killTree() {
  if (!child.pid) return
  if (IS_WIN) {
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
    return
  }
  try {
    process.kill(-child.pid, 'SIGKILL')
  } catch {
    try {
      child.kill('SIGKILL')
    } catch {
      /* 已退出 */
    }
  }
}

function readResult() {
  if (!existsSync(RESULT)) return null
  try {
    return JSON.parse(readFileSync(RESULT, 'utf8'))
  } catch {
    return null
  }
}

const started = Date.now()
const guard = setInterval(() => {
  const parsed = readResult()
  if (!parsed || !parsed.numTotalTests) {
    // 15 分钟还没有任何完整报告 ⇒ 不是"跑完不收尾",按失败处理,避免 job 被拖死。
    if (Date.now() - started > 15 * 60 * 1000) {
      clearInterval(guard)
      console.error('[finalizer] 15 分钟内未产出完整测试报告,强制终止')
      killTree()
      setTimeout(() => process.exit(1), 2000)
    }
    return
  }
  result = parsed
  const passed =
    parsed.success === true &&
    (parsed.numFailedTests ?? 0) === 0 &&
    (parsed.numFailedTestSuites ?? 0) === 0
  if (passed) {
    clearInterval(guard)
    console.info('[finalizer] 测试已全部通过;收尾进程未退出,5 秒后终止进程组')
    setTimeout(() => {
      killTree()
      setTimeout(() => process.exit(0), 1500)
    }, 5000)
  } else {
    clearInterval(guard)
    console.info('[finalizer] 测试存在失败;保留失败结论并终止挂起进程')
    setTimeout(() => {
      killTree()
      setTimeout(() => process.exit(1), 1500)
    }, 5000)
  }
}, 1000)

child.on('exit', (code, signal) => {
  if (finished) return
  finished = true
  clearInterval(guard)
  if (!result) result = readResult()
  const passed =
    !!result &&
    result.success === true &&
    (result.numFailedTests ?? 0) === 0 &&
    (result.numFailedTestSuites ?? 0) === 0
  if (code === 0) process.exit(0)
  process.exit(passed ? 0 : (code ?? (signal ? 1 : 0)))
})
