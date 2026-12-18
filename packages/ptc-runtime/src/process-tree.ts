// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { execFile, type ChildProcess } from 'node:child_process'
import { readFileSync } from 'node:fs'
import type { WindowsJobGuard } from './job-guard.js'

/**
 * 终止一个 worker 及其后代进程。
 *
 * Windows 优先使用 Job Object(`KILL_ON_JOB_CLOSE`):内核按 Job 成员关系
 * 终止所有后代,连程序主动 `detached` 或 worker 先 `process.exit` 留下的
 * 孙进程也覆盖。Job 分配失败才回退 `taskkill /T /F`。
 * POSIX 用 worker 的独立进程组(`detached` 启动)负 PID 终止;两处都保留
 * `child.kill('SIGKILL')` 兜底,避免平台命令缺失时退化成“只杀直接子进程”。
 *
 * Windows 的 taskkill 自身也可能因为进程状态卡住,所以这里不能用 spawnSync
 * 永久阻塞 runtime 的事件循环;改为异步 execFile 加 500ms 超时,超时后走
 * child.kill 兜底。Job Object 是终止隔离,不是 OS 内核沙箱:它不限制程序
 * 读写、网络或资源使用,只保证宿主收尾时树不残留。
 */
/**
 * Linux 上程序可以自己 `detached: true` 新建会话/进程组,此时负 PID 只能
 * 覆盖 worker 自己的组,盖不到孙进程。先按 /proc/<pid>/task/<pid>/children
 * 自根向下收集整棵后代树,再逐 PID 杀,保证 detached 孙进程也不残留。
 */
function collectPosixDescendants(rootPid: number): number[] {
  if (process.platform !== 'linux') return []
  const descendants: number[] = []
  const stack = [rootPid]
  while (stack.length > 0) {
    const current = stack.pop() as number
    try {
      const children = readFileSync(
        `/proc/${current}/task/${current}/children`,
        'utf8',
      ).trim()
      if (children === '') continue
      for (const token of children.split(/\s+/)) {
        const pid = Number(token)
        if (!Number.isInteger(pid) || pid <= 0) continue
        descendants.push(pid)
        stack.push(pid)
      }
    } catch {
      // 进程已退出或 /proc 不可读;继续处理其余分支。
    }
  }
  return descendants
}

export async function killProcessTree(
  child: ChildProcess,
  guard?: WindowsJobGuard,
): Promise<void> {
  const pid = child.pid
  if (pid === undefined) return

  if (process.platform === 'win32' && guard !== undefined) {
    // 看守进程持有带 KILL_ON_JOB_CLOSE 的 Job;杀看守即关 Job,内核一并
    // 终止 worker 与全部后代(含 detached/worker 先退的孙进程)。分配失败
    // 时 terminate 返回 false,下面回退 taskkill,不把“没分配”说成“已清理”。
    const wasAssigned = await guard.terminate()
    if (wasAssigned) return
  }

  if (process.platform === 'win32') {
    const taskkillOk = await new Promise<boolean>((resolve) => {
      execFile(
        'taskkill',
        ['/pid', String(pid), '/T', '/F'],
        {
          windowsHide: true,
          timeout: 500,
          killSignal: 'SIGKILL',
        },
        (error) => resolve(error === null),
      )
    })
    if (taskkillOk) return
  } else {
    // 先收集后代树再杀:父进程一死,detached 孙进程会被 reparent 到 init,
    // 之后再按 PPID 找就找不到了。
    const descendants = collectPosixDescendants(pid)
    let groupKilled = false
    try {
      process.kill(-pid, 'SIGKILL')
      groupKilled = true
    } catch {
      // 进程组不存在(worker 已提前退出),继续逐个杀后代。
    }
    for (const descendantPid of descendants.reverse()) {
      try {
        process.kill(descendantPid, 'SIGKILL')
      } catch {
        // 该后代已先退出。
      }
    }
    if (groupKilled) return
  }

  try {
    child.kill('SIGKILL')
  } catch {
    // 已经退出。
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
