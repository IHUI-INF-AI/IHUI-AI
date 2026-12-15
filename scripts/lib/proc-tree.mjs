/** 子进程树终止 —— 单一真相源(2026-12-15,§0.6)。 */
import { spawnSync } from 'node:child_process'

/** 终止子进程及其整棵子进程树(Windows 走 taskkill /T /F,其余 SIGKILL)。 */
export function killChildTree(child) {
  if (!child || !child.pid) return
  try {
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
      })
    } else {
      child.kill('SIGKILL')
    }
  } catch {
    try {
      child.kill('SIGKILL')
    } catch {
      /* 已退出 */
    }
  }
}