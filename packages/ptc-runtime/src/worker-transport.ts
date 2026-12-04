// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * PTC worker 启动通道。
 *
 * 默认仍用 `fork` + IPC；OS 沙箱模式下由 AppContainer helper 启动，
 * 控制帧改走 stdin/stderr 的逐行 JSON，因为 AppContainer 低完整性进程
 * 拿不到父进程 IPC 命名管道的访问权。协议层只在这里分叉，worker 源码
 * 用 `IHUI_PTC_TRANSPORT=stdio` 选择对应读写路径。
 */
import { fork, spawn, type ChildProcess } from 'node:child_process'

export interface WorkerChannel {
  readonly child: ChildProcess
  send(message: object): void
  onMessage(handler: (message: unknown) => void): void
  onLog(handler: (text: string) => void): void
  onStderr(handler: (text: string) => void): void
  isConnected(): boolean
}

export interface WorkerLaunchOptions {
  workerPath: string
  cwd: string
  env: NodeJS.ProcessEnv
  executablePath: string
  execArgv: string[]
  detached: boolean
  sandbox?: {
    helperPath: string
    profileName: string
  }
}

export function spawnWorker(options: WorkerLaunchOptions): WorkerChannel {
  if (options.sandbox === undefined) {
    const child = fork(options.workerPath, [], {
      cwd: options.cwd,
      env: options.env,
      execPath: options.executablePath,
      execArgv: options.execArgv,
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
      serialization: 'json',
      detached: options.detached,
    })
    return {
      child,
      send(message) {
        if (!child.connected) return
        try {
          child.send(message)
        } catch {
          // 由 exit/error 路径结算。
        }
      },
      onMessage(handler) {
        child.on('message', handler)
      },
      onLog(handler) {
        child.stdout?.on('data', (chunk: Buffer | string) => handler(String(chunk)))
      },
      onStderr(handler) {
        child.stderr?.on('data', (chunk: Buffer | string) => handler(String(chunk)))
      },
      isConnected() {
        return child.connected
      },
    }
  }

  const helperArgs = [
    '--name',
    options.sandbox.profileName,
    '--exe',
    options.executablePath,
    '--cwd',
    options.cwd,
    ...options.execArgv.flatMap((arg) => ['--arg', arg]),
    '--arg',
    options.workerPath,
  ]
  const child = spawn(options.sandbox.helperPath, helperArgs, {
    cwd: options.cwd,
    env: { ...options.env, IHUI_PTC_TRANSPORT: 'stdio' },
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
    detached: false,
  })
  let frameBuffer = ''
  let messageHandler: ((message: unknown) => void) | undefined
  let stderrHandler: ((text: string) => void) | undefined
  const pendingMessages: unknown[] = []
  const pendingStderr: string[] = []
  child.stderr?.on('data', (chunk: Buffer | string) => {
    frameBuffer += String(chunk)
    let newline = frameBuffer.indexOf('\n')
    while (newline >= 0) {
      const line = frameBuffer.slice(0, newline).replace(/\r$/, '')
      frameBuffer = frameBuffer.slice(newline + 1)
      if (line.trim() !== '' && line.trimStart().startsWith('{')) {
        try {
          const parsed: unknown = JSON.parse(line)
          if (messageHandler !== undefined) messageHandler(parsed)
          else pendingMessages.push(parsed)
        } catch {
          // 非 JSON 行按诊断处理。
        }
      } else if (line.trim() !== '') {
        if (stderrHandler !== undefined) stderrHandler(line + '\n')
        else pendingStderr.push(line + '\n')
      }
      newline = frameBuffer.indexOf('\n')
    }
  })
  return {
    child,
    send(message) {
      if (child.stdin === null || child.stdin.destroyed === true) return
      try {
        child.stdin.write(JSON.stringify(message) + '\n')
      } catch {
        // 由 exit/error 路径结算。
      }
    },
    onMessage(handler) {
      messageHandler = handler
      for (const message of pendingMessages.splice(0)) handler(message)
    },
    onLog(handler) {
      child.stdout?.on('data', (chunk: Buffer | string) => handler(String(chunk)))
    },
    onStderr(handler) {
      stderrHandler = handler
      for (const text of pendingStderr.splice(0)) handler(text)
    },
    isConnected() {
      return child.stdin !== null && child.stdin.destroyed !== true && child.stdin.writable
    },
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
