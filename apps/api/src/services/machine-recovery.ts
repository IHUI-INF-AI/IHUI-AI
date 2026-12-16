// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { execFile } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

/** 仓库根：apps/api/src/services → 上溯 4 层 */
export const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..',
  '..',
)

export interface MachineInspectItem {
  name: string
  status: 'ready' | 'missing-file' | 'no-ref' | string
  registered: boolean | null
  missing: string[]
}

export interface MachineInspectReport {
  summary: {
    generatedAt?: string
    repoRoot?: string
    devenvRoot?: string
    manifest?: string
    services?: {
      total?: number
      ready?: number
      missingFile?: number
      noRef?: number
      readyNotRegistered?: number
    }
    tasks?: {
      total?: number
      ready?: number
      missingFile?: number
      noRef?: number
      readyNotRegistered?: number
    }
    apply?: {
      enabled?: boolean
      force?: boolean
      mapError?: string
      counts?: Record<string, number>
    }
  }
  services?: MachineInspectItem[]
  tasks?: MachineInspectItem[]
  install?: unknown[]
}

export interface MachineInspectResult {
  ok: boolean
  report?: MachineInspectReport
  error?: string
  shell?: string
}

/**
 * 以只读方式执行 deploy/machine/install-machine.ps1 -Json（吃清单自检结果）。
 * 纯巡检：不传 -Apply，不改本机任何文件；超时/缺 PowerShell/JSON 坏掉一律如实返回未判定。
 */
export async function runMachineInspect(
  opts: { timeoutMs?: number; scriptPath?: string } = {},
): Promise<MachineInspectResult> {
  const timeoutMs = opts.timeoutMs ?? 30000
  const scriptPath =
    opts.scriptPath ?? path.join(REPO_ROOT, 'deploy', 'machine', 'install-machine.ps1')
  const candidates =
    process.env.IHUI_PWSH && process.env.IHUI_PWSH.trim()
      ? [process.env.IHUI_PWSH.trim()]
      : process.platform === 'win32'
        ? ['pwsh', 'powershell']
        : ['pwsh']
  let lastError = ''
  for (const shell of candidates) {
    try {
      const { stdout } = await execFileAsync(
        shell,
        ['-NoProfile', '-NonInteractive', '-File', scriptPath, '-Json'],
        {
          cwd: REPO_ROOT,
          timeout: timeoutMs,
          maxBuffer: 8 * 1024 * 1024,
          windowsHide: true,
          env: { ...process.env, IHUI_OUTPUT_ENCODING: 'utf8' },
        },
      )
      const text = String(stdout ?? '')
        .replace(/^\uFEFF/, '')
        .trim()
      if (!text) {
        lastError = `${shell} 未输出 JSON`
        continue
      }
      const report = JSON.parse(text) as MachineInspectReport
      if (!report || typeof report !== 'object' || !report.summary) {
        lastError = `${shell} 返回 JSON 缺 summary`
        continue
      }
      return { ok: true, report, shell }
    } catch (err) {
      const e = err as NodeJS.ErrnoException & {
        killed?: boolean
        signal?: string
        stderr?: string
      }
      if (e.code === 'ENOENT') {
        lastError = `未找到 ${shell}`
        continue
      }
      if (e.killed || e.signal === 'SIGTERM') {
        return { ok: false, shell, error: `巡检脚本超时（>${Math.round(timeoutMs / 1000)} 秒）` }
      }
      const stderr = String(e.stderr ?? '')
        .trim()
        .slice(0, 400)
      lastError = stderr || e.message || String(err)
      // 脚本自身可能 exit 2（清单缺失等）并带说明
      if (stderr) return { ok: false, shell, error: stderr }
      continue
    }
  }
  return { ok: false, error: lastError || '巡检脚本执行失败（未判定）' }
}
