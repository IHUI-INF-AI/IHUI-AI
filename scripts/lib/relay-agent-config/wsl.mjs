#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * WSL 内 Agent 配置委托（2026-12-20 立，对标 Magpie 对 WSL 发行版内 Agent 的接入）。
 *
 * Windows 宿主机加 `--wsl <发行版>` 时，把整条命令交给该 WSL 发行版内的 Node 重新执行
 * 同一个 relay-agent-config.mjs —— 在 Linux HOME 下走同一套 Agent 配置写入/撤销/诊断逻辑，
 * 不复制第二份实现，也不从 Windows 跨 UNC 猜测 Linux 路径。
 */
import { spawnSync } from 'node:child_process'
import path from 'node:path'

const SAFE_DISTRO = /^[A-Za-z0-9._ -]+$/

/** Windows 盘符路径转 WSL 默认挂载路径：C:\a\b → /mnt/c/a/b。 */
export function toWslPath(winPath) {
  const resolved = path.win32.resolve(String(winPath ?? ''))
  const m = /^([A-Za-z]):\\(.*)$/.exec(resolved)
  if (!m) return null
  return `/mnt/${m[1].toLowerCase()}/${m[2].replace(/\\/g, '/')}`
}

/** 从原始 argv 摘出 `--wsl <distro>` 或 `--wsl=<distro>`，返回剩余参数。 */
export function extractWslArg(rawArgv) {
  const argv = Array.isArray(rawArgv) ? [...rawArgv] : []
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--wsl') {
      const distro = typeof argv[i + 1] === 'string' ? argv[i + 1].trim() : ''
      argv.splice(i, 2)
      return { distro, argvWithoutWsl: argv, missing: !distro }
    }
    if (arg.startsWith('--wsl=')) {
      const distro = arg.slice('--wsl='.length).trim()
      argv.splice(i, 1)
      return { distro, argvWithoutWsl: argv, missing: !distro }
    }
  }
  return null
}

export function buildWslForwardArgs(distro, winScriptPath, rawArgv) {
  const extracted = extractWslArg(rawArgv)
  const rest = extracted?.argvWithoutWsl ?? [...(rawArgv ?? [])]
  const linuxScript = toWslPath(winScriptPath)
  if (!linuxScript) throw new Error(`无法把脚本路径转换为 WSL 路径: ${winScriptPath}`)
  return ['-d', distro, '--', 'node', linuxScript, ...rest]
}

/**
 * 在 WSL 内执行同一条命令。默认 stdio inherit（交互/JSON 输出原样透传）。
 * 可注入 spawnImpl / platform 供单测。
 */
export function runInWsl(distro, rawArgv, opts = {}) {
  const platform = opts.platform ?? process.platform
  if (platform !== 'win32') {
    return { ok: false, status: 2, error: '--wsl 仅在 Windows 宿主机上可用' }
  }
  const name = String(distro ?? '').trim()
  if (!name || !SAFE_DISTRO.test(name)) {
    return { ok: false, status: 2, error: '--wsl 需要合法的发行版名（如 Ubuntu / Ubuntu-22.04）' }
  }
  const scriptPath = opts.scriptPath
  let args
  try {
    args = buildWslForwardArgs(name, scriptPath, rawArgv)
  } catch (e) {
    return { ok: false, status: 2, error: e instanceof Error ? e.message : String(e) }
  }
  const spawnImpl = opts.spawnImpl ?? spawnSync
  const result = spawnImpl('wsl.exe', args, { stdio: opts.stdio ?? 'inherit' })
  if (result?.error) {
    const code = result.error.code
    const hint =
      code === 'ENOENT'
        ? '未找到 wsl.exe，请确认已安装并启用 Windows Subsystem for Linux'
        : result.error.message
    return { ok: false, status: 1, error: `无法启动 WSL 命令: ${hint}` }
  }
  const status = typeof result?.status === 'number' ? result.status : 1
  return { ok: status === 0, status }
}