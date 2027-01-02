// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「Smooth 桌面任务栏」内置桌面工具（桌面端独占）—— Web 侧窄桥。
 *
 * 命令名来自统一注册表 `DESKTOP_COMMANDS`，与 Rust `smooth_tool_*`、native_bridge 清单三处同名。
 * 真正干活的是 Rust 侧 `smooth_tool.rs`：拿随包 `resources/smooth/smooth.exe` 跑上游命令行
 * （`--install` 装到用户目录并启动 / `--quit` 退出并由守护进程还原 Windows 原生任务栏）。
 * 普通浏览器里这些函数不会被调用（卡片本身不渲染）。
 */
import { isTauriRuntime } from './api-base-url'
import { DESKTOP_COMMANDS } from './desktop-commands'

export interface SmoothToolStatus {
  /** Windows 11 且 x64/arm64 才支持 */
  supported: boolean
  /** 不支持时的人话原因 */
  reason: string
  /** 随包 manifest.json 里的目标版本（缺失时为空串） */
  expectedVersion: string
  installed: boolean
  /** 已安装应用注册表 DisplayVersion */
  installedVersion: string
  running: boolean
  processCount: number
  /** 开机自启（HKCU Run 值）是否已写 */
  autostart: boolean
  /** 已安装且在运行（= 一键启用状态） */
  enabled: boolean
  /** 随包 resources/smooth/smooth.exe 是否就位 */
  bundled: boolean
  /** 最近一次操作的结果说明 */
  message: string
}

type TauriInvoke = <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>

async function invokeCmd<T>(cmd: string): Promise<T> {
  if (!isTauriRuntime()) throw new Error('仅桌面端可用')
  const mod = await import('@tauri-apps/api/core')
  return (mod.invoke as TauriInvoke)(cmd) as Promise<T>
}

export function getSmoothToolStatus(): Promise<SmoothToolStatus> {
  return invokeCmd<SmoothToolStatus>(DESKTOP_COMMANDS.smoothToolStatus)
}

export function enableSmoothTool(): Promise<SmoothToolStatus> {
  return invokeCmd<SmoothToolStatus>(DESKTOP_COMMANDS.smoothToolEnable)
}

export function disableSmoothTool(): Promise<SmoothToolStatus> {
  return invokeCmd<SmoothToolStatus>(DESKTOP_COMMANDS.smoothToolDisable)
}

/** 是否处于可一键启用的状态（已安装且在跑 = 已启用） */
export function isSmoothToolOn(status: SmoothToolStatus | null | undefined): boolean {
  return status?.enabled === true || status?.running === true
}
