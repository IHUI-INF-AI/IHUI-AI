/**
 * Agent 配置 CLI 调用单点（2026-12-22 第 263 批）。
 *
 * 管理路由（/api/admin/relay/agent-config/*）与设置 MCP（/mcp/magpie/settings）共用同一套
 * 子进程调用与 JSON 解析，不重复实现 CLI 定位、超时、buffer 上限与错误截断。
 */
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const HERE = dirname(fileURLToPath(import.meta.url))

function findCliUpward(start: string): string | null {
  let current = resolve(start)
  for (let depth = 0; depth < 10; depth += 1) {
    const candidate = join(current, 'scripts', 'relay-agent-config.mjs')
    if (existsSync(candidate)) return candidate
    const parent = dirname(current)
    if (parent === current) break
    current = parent
  }
  return null
}

export function resolveRelayAgentConfigCliPath(): string {
  const found = findCliUpward(HERE) ?? findCliUpward(process.cwd())
  if (found) return found
  throw new Error('找不到 scripts/relay-agent-config.mjs')
}

export async function runRelayAgentConfigCli(args: string[], timeoutMs = 60000): Promise<string> {
  const cli = resolveRelayAgentConfigCliPath()
  try {
    const { stdout } = await execFileAsync(process.execPath, [cli, ...args], {
      cwd: dirname(dirname(cli)),
      env: process.env,
      timeout: timeoutMs,
      maxBuffer: 16 * 1024 * 1024,
      windowsHide: true,
    })
    return stdout
  } catch (e) {
    const err = e as { stderr?: string; stdout?: string; message?: string }
    const message = String(err.stderr || err.stdout || err.message || '执行失败').trim()
    throw new Error(message.slice(0, 800))
  }
}

export function parseRelayAgentConfigJson(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    throw new Error('CLI 输出不是合法 JSON')
  }
}
