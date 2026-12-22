// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * 网关侧 Agent 配置文件生成（2026-12-22，第 256 批，对标 Magpie POST /v1/magpie/agent-config）。
 *
 * 单一真相源：真正写配置的形状复用既有 scripts/relay-agent-config.mjs（与桌面/本机 Agent
 * 配置同一套生成器），在临时 HOME 跑 apply 后读回生成文件并做「不落 Key」后处理：
 * - codex：env_key + model_catalog_url，去掉 [auth] api_key；
 * - claude-code：去掉 env.ANTHROPIC_API_KEY，改 apiKeyHelper 跨平台读环境变量；
 * - opencode：Key 替成 {env:NAME}；
 * - dsh：apiKeyEnv 指到调用者给的变量名。
 * 不写服务器本机任何 Agent 目录，所有临时文件用完即删。
 */
import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isRecord } from '@ihui/shared/utils/record-guard'

export const REMOTE_AGENT_IDS = ['codex', 'claude-code', 'opencode', 'dsh'] as const
export type RemoteAgentId = (typeof REMOTE_AGENT_IDS)[number]

export interface AgentConfigFile {
  path: string
  content: string
  mode: string
}

export interface AgentConfigFilesResult {
  agent: RemoteAgentId
  model: string
  files: AgentConfigFile[]
  notes: string[]
}

export interface BuildAgentConfigFilesInput {
  agent: RemoteAgentId
  gateway: string
  keyEnv: string
  model: string
}

export class AgentConfigRequestError extends Error {
  readonly statusCode: number
  constructor(message: string, statusCode = 400) {
    super(message)
    this.name = 'AgentConfigRequestError'
    this.statusCode = statusCode
  }
}

const CLI_AGENT: Record<RemoteAgentId, string> = {
  codex: 'codex',
  'claude-code': 'claude-code',
  opencode: 'opencode',
  dsh: 'deepseek-harness',
}

const HOME_REL_PATH: Record<RemoteAgentId, string> = {
  codex: '.codex/config.toml',
  'claude-code': '.claude/settings.json',
  opencode: '.config/opencode/opencode.json',
  dsh: '.dsh/settings.yaml',
}

const ENV_NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/

function resolveCliPath(): string {
  const here = dirname(fileURLToPath(import.meta.url))
  const fromEnv = process.env['IHUI_AGENT_CONFIG_CLI']
  const candidates = [
    ...(fromEnv ? [fromEnv] : []),
    join(process.cwd(), 'scripts', 'relay-agent-config.mjs'),
    resolve(process.cwd(), '../../scripts/relay-agent-config.mjs'),
    resolve(here, '../../../../scripts/relay-agent-config.mjs'),
    resolve(here, '../../../../../scripts/relay-agent-config.mjs'),
  ]
  const found = candidates.find((p) => p && existsSync(p))
  if (!found) throw new AgentConfigRequestError('找不到 scripts/relay-agent-config.mjs', 500)
  return found
}

export function normalizeGatewayUrl(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) throw new AgentConfigRequestError('缺少 gateway')
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    throw new AgentConfigRequestError('gateway 不是合法 URL')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new AgentConfigRequestError('gateway 只支持 http/https')
  }
  if (url.search || url.hash) throw new AgentConfigRequestError('gateway 不能带查询串或片段')
  let pathname = url.pathname.replace(/\/+$/, '')
  if (pathname.endsWith('/v1')) pathname = pathname.slice(0, -3)
  return `${url.origin}${pathname}`
}

export function normalizeKeyEnv(raw: unknown): string {
  const name = typeof raw === 'string' ? raw.trim() : ''
  if (!name || !ENV_NAME_RE.test(name)) {
    throw new AgentConfigRequestError('key_env 必须是合法环境变量名')
  }
  return name
}

function jsonPretty(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`
}

function replaceSentinelDeep(value: unknown, sentinel: string, replacement: string): unknown {
  if (typeof value === 'string') return value === sentinel ? replacement : value
  if (Array.isArray(value))
    return value.map((item) => replaceSentinelDeep(item, sentinel, replacement))
  if (isRecord(value)) {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value))
      out[k] = replaceSentinelDeep(v, sentinel, replacement)
    return out
  }
  return value
}

/** 纯函数：把生成器产出的带哨兵 Key 的配置改成只引用环境变量的形态。 */
export function finalizeAgentConfigFile(
  agent: RemoteAgentId,
  rawContent: string,
  sentinel: string,
  opts: { gateway: string; keyEnv: string },
): string {
  const { gateway, keyEnv } = opts
  if (agent === 'codex') {
    let content = rawContent.replace(/\n?\[auth\]\napi_key\s*=\s*"[^"]*"\s*/g, '\n')
    content = content.replace(/env_key\s*=\s*"[^"]*"/, `env_key = "${keyEnv}"`)
    if (!content.includes('model_catalog_url')) {
      content = content.replace(
        /(model_provider\s*=\s*"[^"]*"\n)/,
        `$1model_catalog_url = "${gateway}/v1/codex/models"\n`,
      )
    }
    if (content.includes(sentinel))
      throw new AgentConfigRequestError('codex 配置后处理未清除临时 Key', 500)
    return content
  }
  if (agent === 'claude-code') {
    const parsed = JSON.parse(rawContent) as unknown
    if (!isRecord(parsed)) throw new AgentConfigRequestError('claude-code 配置生成结果异常', 500)
    const env = isRecord(parsed['env']) ? { ...parsed['env'] } : {}
    delete env['ANTHROPIC_API_KEY']
    delete env['ANTHROPIC_AUTH_TOKEN']
    parsed['env'] = env
    const helper = `node -e "process.stdout.write(process.env.${keyEnv}||'')" `
    parsed['apiKeyHelper'] = helper.trim()
    if (sentinel && rawContent.includes(sentinel)) {
      // env 中已移除哨兵 Key，其余字段不应携带 Key。
      const check = JSON.stringify(parsed)
      if (check.includes(sentinel))
        throw new AgentConfigRequestError('claude-code 配置后处理未清除临时 Key', 500)
    }
    return jsonPretty(parsed)
  }
  if (agent === 'opencode') {
    const parsed = JSON.parse(rawContent) as unknown
    if (!isRecord(parsed)) throw new AgentConfigRequestError('opencode 配置生成结果异常', 500)
    const replaced = replaceSentinelDeep(parsed, sentinel, `{env:${keyEnv}}`)
    if (JSON.stringify(replaced).includes(sentinel)) {
      throw new AgentConfigRequestError('opencode 配置后处理未清除临时 Key', 500)
    }
    return jsonPretty(replaced)
  }
  let content = rawContent
  content = content.replace(/apiKeyEnv:\s*"[^"]*"/, `apiKeyEnv: "${keyEnv}"`)
  if (content.includes(sentinel))
    throw new AgentConfigRequestError('dsh 配置后处理未清除临时 Key', 500)
  return content
}

export function buildAgentConfigFiles(input: BuildAgentConfigFilesInput): AgentConfigFilesResult {
  if (!REMOTE_AGENT_IDS.includes(input.agent)) {
    throw new AgentConfigRequestError('不支持的 Agent', 422)
  }
  const gateway = normalizeGatewayUrl(input.gateway)
  const keyEnv = normalizeKeyEnv(input.keyEnv)
  const model = input.model.trim()
  if (!model) throw new AgentConfigRequestError('缺少 model')
  const cliPath = resolveCliPath()
  const sentinel = `IHUI_SENTINEL_${randomUUID().replace(/-/g, '')}`
  const tempHome = mkdtempSync(join(tmpdir(), 'ihui-agent-config-'))
  try {
    const env: NodeJS.ProcessEnv = { ...process.env, HOME: tempHome, USERPROFILE: tempHome }
    const parsedHome = resolve(tempHome)
    env['HOMEDRIVE'] = parsedHome.slice(0, 2)
    env['HOMEPATH'] = parsedHome.slice(2)
    const run = spawnSync(
      process.execPath,
      [
        cliPath,
        'apply',
        CLI_AGENT[input.agent],
        '--base',
        gateway,
        '--key',
        sentinel,
        '--model',
        model,
        '--json',
      ],
      { env, encoding: 'utf8', windowsHide: true, timeout: 20_000, maxBuffer: 8 * 1024 * 1024 },
    )
    if (run.error)
      throw new AgentConfigRequestError(`配置生成器启动失败: ${run.error.message}`, 500)
    if (run.status !== 0) {
      const detail = (run.stderr || run.stdout || '').trim().slice(0, 300)
      throw new AgentConfigRequestError(`配置生成器失败: ${detail || `exit ${run.status}`}`, 500)
    }
    const relPath = HOME_REL_PATH[input.agent]
    const absPath = join(tempHome, relPath)
    if (!existsSync(absPath)) {
      throw new AgentConfigRequestError(`配置生成器未产出 ${relPath}`, 500)
    }
    const raw = readFileSync(absPath, 'utf8').replace(/\r\n/g, '\n')
    const content = finalizeAgentConfigFile(input.agent, raw, sentinel, { gateway, keyEnv })
    return {
      agent: input.agent,
      model,
      files: [{ path: relPath, content, mode: '0644' }],
      notes: [
        '配置只引用环境变量，不包含网关 Key 明文；先在远端机器设置该环境变量。',
        '把文件合并到对应 Agent 的 HOME 目录后重启正在运行的 Agent 生效。',
      ],
    }
  } finally {
    rmSync(tempHome, { recursive: true, force: true })
  }
}
