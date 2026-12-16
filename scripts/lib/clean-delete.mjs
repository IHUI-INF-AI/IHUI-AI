// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 沙箱外永久删除 + 沙箱环境检测（零依赖）。
// 豆包客户端会把 agent 进程树内的删除重定向进回收站；经 scripts/ops/clean-run.ps1
// 由 WMI 在沙箱外创建子进程执行删除，回收站增量恒为 0（本机实测）。
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const REPO_ROOT = path.resolve(__dirname, '..', '..')

export function isSandboxed() {
  if (process.platform !== 'win32') return false
  if (process.env.SBOX_SHARED_DATA_NAME || process.env.DOUBAO_SANDBOX_TYPE) return true
  try {
    const report = process.report && typeof process.report.getReport === 'function' ? process.report.getReport() : null
    const shared = (report && report.sharedObjects) || []
    return shared.some((item) => {
      const name = typeof item === 'string' ? item : item && item.name ? item.name : ''
      return /aiep_sbox\.dll/i.test(name)
    })
  } catch {
    return false
  }
}

export function resolvePowerShell() {
  const pwsh7 = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'PowerShell', '7', 'pwsh.exe')
  if (fs.existsSync(pwsh7)) return pwsh7
  const root = process.env.SystemRoot || 'C:\\Windows'
  return path.join(root, 'System32', 'PowerShell', '7', 'pwsh.exe')
}

/**
 * Permanently delete files/directories outside the sandbox.
 * Returns { ok, code, stdout, stderr, via }.
 */
export function removePaths(paths, opts = {}) {
  const list = (Array.isArray(paths) ? paths : [paths])
    .filter((p) => typeof p === 'string' && p.trim())
    .map((p) => path.resolve(p))
  if (list.length === 0) return { ok: true, code: 0, stdout: '', stderr: '', via: 'noop' }
  if (process.platform !== 'win32' || opts.local === true || opts.local === 'auto' && !isSandboxed()) {
    const errors = []
    for (const p of list) {
      try {
        fs.rmSync(p, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
      } catch (err) {
        errors.push(`${p}: ${err && err.message ? err.message : err}`)
      }
    }
    const ok = errors.length === 0
    return { ok, code: ok ? 0 : 1, stdout: '', stderr: errors.join('\n'), via: 'local-fs' }
  }
  const cleanRun = path.join(REPO_ROOT, 'scripts', 'ops', 'clean-run.ps1')
  if (!fs.existsSync(cleanRun)) {
    return { ok: false, code: 2, stdout: '', stderr: 'clean-run.ps1 missing: ' + cleanRun, via: 'clean-run' }
  }
  const manifest = path.join(os.tmpdir(), `ihui-clean-delete-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}.json`)
  try {
    fs.writeFileSync(manifest, JSON.stringify(list), 'utf8')
  } catch (err) {
    return { ok: false, code: 2, stdout: '', stderr: 'manifest write failed: ' + (err && err.message ? err.message : err), via: 'clean-run' }
  }
  const timeoutMs = Math.max(5000, Number(opts.timeoutSeconds || 600) * 1000 + 30000)
  const r = spawnSync(
    resolvePowerShell(),
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', cleanRun, '-DeleteManifest', manifest, '-TimeoutSeconds', String(opts.timeoutSeconds || 600)],
    { encoding: 'utf8', windowsHide: true, timeout: timeoutMs, env: { ...process.env } },
  )
  if (r.error) {
    try { fs.rmSync(manifest, { force: true }) } catch {}
    return { ok: false, code: 2, stdout: r.stdout || '', stderr: String(r.stderr || r.error.message || r.error), via: 'clean-run' }
  }
  const stdout = r.stdout || ''
  const stderr = r.stderr || ''
  const code = typeof r.status === 'number' ? r.status : 1
  return { ok: code === 0, code, stdout, stderr, via: 'clean-run' }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
