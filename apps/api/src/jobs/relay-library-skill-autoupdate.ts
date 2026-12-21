// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Library 技能自动更新后台轮询（对标 Magpie autoUpdateSkills，2026-12-21）。
 *
 * - 网关启动约 2 分钟后首次检查，之后每小时轮询一次；
 * - 仅当 Library 文档 `autoUpdateSkills === true` 且距上次检查 ≥12 小时才真正执行；
 * - 真正执行 = 调 `relay-library-cli.mjs skill update-all --json`（本地已修改的技能会被跳过）；
 * - 状态落 <libraryDir>/auto-update-state.json，进程内互斥防重入。
 */
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const HERE = dirname(fileURLToPath(import.meta.url))
const CHECK_INTERVAL_MS = 60 * 60 * 1000
const MIN_GAP_MS = 12 * 60 * 60 * 1000
const FIRST_DELAY_MS = 2 * 60 * 1000

let running = false
let started = false

function libraryConfigPath(): string {
  if (process.env.RELAY_LIBRARY_CONFIG) return process.env.RELAY_LIBRARY_CONFIG
  if (process.env.RELAY_LIBRARY_DIR) return join(process.env.RELAY_LIBRARY_DIR, 'library.json')
  return join(homedir(), '.ihui-relay', 'library', 'library.json')
}

function stateFilePath(): string {
  return join(dirname(libraryConfigPath()), 'auto-update-state.json')
}

function resolveCliPath(): string {
  const candidates = [
    join(process.cwd(), 'scripts', 'relay-library-cli.mjs'),
    resolve(HERE, '../../../../scripts/relay-library-cli.mjs'),
  ]
  return candidates.find((p) => existsSync(p)) ?? candidates[0]!
}

function readAutoUpdateEnabled(): boolean {
  const file = libraryConfigPath()
  if (!existsSync(file)) return false
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>
    return raw.autoUpdateSkills === true
  } catch {
    return false
  }
}

function readLastRunAt(): number {
  try {
    const raw = JSON.parse(readFileSync(stateFilePath(), 'utf8')) as { lastRunAt?: string }
    return raw.lastRunAt ? Date.parse(raw.lastRunAt) || 0 : 0
  } catch {
    return 0
  }
}

function writeLastRunAt(iso: string): void {
  const file = stateFilePath()
  try {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, `${JSON.stringify({ lastRunAt: iso }, null, 2)}\n`, 'utf8')
  } catch {
    /* 状态写失败不阻断主流程 */
  }
}

export interface AutoUpdateResult {
  ran: boolean
  reason?: string
  updated?: string[]
  skipped?: unknown[]
  errors?: unknown[]
}

/** 立即执行一次检查：仅当 autoUpdateSkills 开启且距上次 ≥12h（或 force=true）才跑。 */
export async function runLibrarySkillAutoUpdate(force = false): Promise<AutoUpdateResult> {
  if (running) return { ran: false, reason: 'running' }
  if (!readAutoUpdateEnabled()) return { ran: false, reason: 'disabled' }
  const now = Date.now()
  if (!force && now - readLastRunAt() < MIN_GAP_MS) {
    return { ran: false, reason: 'cooldown' }
  }
  running = true
  try {
    const cli = resolveCliPath()
    const { stdout } = await execFileAsync(
      process.execPath,
      [cli, 'skill', 'update-all', '--json'],
      {
        cwd: dirname(dirname(cli)),
        env: process.env,
        timeout: 180_000,
        maxBuffer: 8 * 1024 * 1024,
        windowsHide: true,
      },
    )
    writeLastRunAt(new Date(now).toISOString())
    const parsed = JSON.parse(stdout) as {
      updated?: string[]
      skipped?: unknown[]
      errors?: unknown[]
    }
    return {
      ran: true,
      updated: Array.isArray(parsed.updated) ? parsed.updated : [],
      skipped: Array.isArray(parsed.skipped) ? parsed.skipped : [],
      errors: Array.isArray(parsed.errors) ? parsed.errors : [],
    }
  } catch (e) {
    writeLastRunAt(new Date(now).toISOString())
    return { ran: false, reason: e instanceof Error ? e.message : String(e) }
  } finally {
    running = false
  }
}

/** 网关启动时调用一次：2 分钟后首检，之后每小时轮询（定时器 unref，不阻止进程退出）。 */
export function startRelayLibraryAutoUpdate(): void {
  if (started) return
  started = true
  const first = setTimeout(() => {
    void runLibrarySkillAutoUpdate().catch(() => {})
  }, FIRST_DELAY_MS)
  first.unref()
  const timer = setInterval(() => {
    void runLibrarySkillAutoUpdate().catch(() => {})
  }, CHECK_INTERVAL_MS)
  timer.unref()
}
