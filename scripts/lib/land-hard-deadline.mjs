#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * land-hard-deadline.mjs — 给 object-space-land 装一枚总墙钟看门狗（2026-12-04 立）
 *
 * 立因是实测两次，不是推演：
 *   2026-12-04 11:29 pid 19196 与 12:10 pid 20896 两枚 `node scripts/object-space-land.mjs`
 *   都出现"提交已完成或已持锁，但进程永久不退出、CPU 停在 1-3 秒不增长、锁不释放"。
 *   两次都是人工确认 CPU 不涨后 taskkill /F /T 才收场。
 *
 * 机理：land 的判据调用链是 execFileSync + timeout，而 Windows 上 Node 的 timeout
 * 只 TerminateProcess 直接子进程，杀不掉孙子；孙子仍持有 stdout/stderr 管道写端
 * ⇒ 父进程永远读不到 EOF ⇒ 永久阻塞。同步阻塞期间事件循环停摆，setTimeout 根本不跑，
 * 只有 **独立线程** 里的计时器还能到点 —— 这就是本文件用 worker_threads 而不是 setTimeout 的原因。
 *
 * 到点动作：Windows 走 `taskkill /F /T /PID <主进程>`（整棵树）；POSIX 走 process.kill 自己。
 * 然后主进程以 exit 3 结束 —— 宁可报"超过总墙钟"，也不留一枚占着锁的僵尸。
 *
 * 失效方向（AGENTS §0.10 / §0.3）：worker 起不来 ⇒ 照常跑，只把原因交回调用方，
 * 不因为装不上看门狗就拒绝落地；那是"没装成"，不是"判过且干净"。
 */
import { Worker } from 'node:worker_threads'

/** 默认总墙钟：45 分钟。低于 30 分钟会误伤并发门档，高于 1 小时等于没装。 */
export const DEFAULT_DEADLINE_MS = 45 * 60 * 1000

/**
 * 装一枚总墙钟。
 * @param {{ms?:number, exitCode?:number, label?:string}} opts
 * @returns {{armed:boolean, ms?:number, why?:string}}
 */
export function armHardDeadline(opts = {}) {
  const ms = Number(opts.ms ?? process.env.IHUI_LAND_HARD_DEADLINE_MS ?? DEFAULT_DEADLINE_MS)
  if (!Number.isFinite(ms) || ms <= 0) {
    return { armed: false, why: 'IHUI_LAND_HARD_DEADLINE_MS 非正数 ⇒ 不装' }
  }
  const exitCode = Number.isFinite(Number(opts.exitCode)) ? Number(opts.exitCode) : 3
  const label = String(opts.label ?? 'land')
  const pid = process.pid

  // worker 与主进程同 pid：worker_threads 共享一个进程，process.pid 就是主进程 pid。
  // taskkill /T 会连带本进程的所有子进程一起收掉，管道写端随之关闭。
  const src = `
const { execFileSync } = require('node:child_process')
const label = ${JSON.stringify(label)}
const exitCode = ${exitCode}
setTimeout(() => {
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/F', '/T', '/PID', String(${pid})], { stdio: 'ignore', windowsHide: true })
    } else {
      try { process.kill(${-pid}, 'SIGKILL') } catch { try { process.kill(${pid}, 'SIGKILL') } catch {} }
    }
  } catch {}
}, ${ms})
`

  try {
    const w = new Worker(src, { eval: true })
    // unref：主流程正常结束时看门狗不得拖住退出
    w.unref()
    return { armed: true, ms }
  } catch (e) {
    return { armed: false, why: String(e?.message ?? e).split('\n')[0] }
  }
}
