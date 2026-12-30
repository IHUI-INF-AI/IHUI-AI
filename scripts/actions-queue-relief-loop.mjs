// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 排队疏导常驻循环（2026-12-31 立）。
 *
 * 为什么不用 Windows 计划任务：实测本机用当前交互用户注册的 wscript/pythonw 定时动作
 * 会在 Task Scheduler 里挂住（进程不退出，IgnoreNew 把后续节拍全挡掉）。这里改用
 * run-hidden.py(pythonw) 一次性拉起常驻 node 循环，自身每 4 分钟跑一次疏导脚本，
 * 零控制台窗口、不依赖 Task Scheduler；开机自启由启动文件夹快捷方式承担。
 *
 * 单实例：同目录 actions-queue-relief-loop.json 记录 pid，发现同 pid 还活着就退出。
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..')
const STATE_DIR = join(ROOT, '.ihui-agent', 'state')
const PID_FILE = join(STATE_DIR, 'actions-queue-relief-loop.json')
const LOOP_LOG = join(STATE_DIR, 'actions-queue-relief-loop.log')
const RELIEF_SCRIPT = join(HERE, 'github-actions-queue-relief.mjs')
const INTERVAL_MS = Number(process.env.IHUI_ACTIONS_QUEUE_RELIEF_LOOP_MS || 4 * 60 * 1000)

function loopLog(line) {
  try {
    mkdirSync(STATE_DIR, { recursive: true })
    appendFileSync(LOOP_LOG, `[${new Date().toISOString()}] ${line}\n`, 'utf8')
  } catch {
    /* 状态日志失败不影响循环 */
  }
}

function anotherAlive() {
  try {
    if (!existsSync(PID_FILE)) return false
    const info = JSON.parse(readFileSync(PID_FILE, 'utf8'))
    const pid = Number(info?.pid)
    if (!Number.isInteger(pid) || pid <= 0 || pid === process.pid) return false
    try {
      process.kill(pid, 0)
      return true
    } catch {
      return false
    }
  } catch {
    return false
  }
}

if (anotherAlive()) {
  loopLog(`已有疏导循环在运行(pid 见 ${PID_FILE})⇒ 本轮退出`)
  process.exit(0)
}

mkdirSync(STATE_DIR, { recursive: true })
writeFileSync(PID_FILE, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }), 'utf8')
loopLog(`疏导循环启动 pid=${process.pid} interval=${Math.round(INTERVAL_MS / 1000)}s`)

let stopping = false
function stop(sig) {
  if (stopping) return
  stopping = true
  loopLog(`疏导循环收到 ${sig} ⇒ 退出`)
  process.exit(0)
}
process.on('SIGINT', () => stop('SIGINT'))
process.on('SIGTERM', () => stop('SIGTERM'))

while (!stopping) {
  try {
    execFileSync(process.execPath, [RELIEF_SCRIPT], {
      cwd: ROOT,
      windowsHide: true,
      timeout: 180_000,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, NODE_USE_ENV_PROXY: '1' },
    })
  } catch (e) {
    const tip = String(e?.stderr || e?.message || e).trim().slice(-200)
    loopLog(`本轮疏导退出异常:${tip || 'unknown'}`)
  }
  await new Promise((resolveSleep) => setTimeout(resolveSleep, INTERVAL_MS))
}
