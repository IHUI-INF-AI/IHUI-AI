// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * /api/admin/relay/agent-config Agent 网关接入管理（2026-12-20 立，对标 Magpie Web 管理页）。
 *
 * 单一口径：所有读写都转调 scripts/relay-agent-config.mjs 同一套 CLI（手术式写盘、自动备份、
 * Profiles、撤销接入全部复用），本文件不重复实现任何配置逻辑；Key 只出现在请求体/子进程参数，
 * 不回显到日志或响应（CLI 输出只给掩码）。
 */
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { success, error } from '../../utils/response.js'
import { requireAdmin } from '../../plugins/require-permission.js'

const execFileAsync = promisify(execFile)
const HERE = dirname(fileURLToPath(import.meta.url))

function resolveCliPath(): string {
  const candidates = [
    join(process.cwd(), 'scripts', 'relay-agent-config.mjs'),
    resolve(HERE, '../../../../../scripts/relay-agent-config.mjs'),
    resolve(HERE, '../../../../scripts/relay-agent-config.mjs'),
    resolve(HERE, '../../../../../../scripts/relay-agent-config.mjs'),
  ]
  const found = candidates.find((p) => existsSync(p))
  if (!found) throw new Error('找不到 scripts/relay-agent-config.mjs')
  return found
}

async function runCli(args: string[], timeoutMs = 60000): Promise<string> {
  const cli = resolveCliPath()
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

function parseJsonOutput(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    throw new Error('CLI 输出不是合法 JSON')
  }
}

function isHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw)
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}

const AGENT_RE = /^[a-z0-9-]{1,64}$/
const PROFILE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/

const MODEL_FLAG_ALIAS: Record<string, string> = {
  'claude-code': 'claude',
  'gemini-cli': 'gemini',
  'kimi-cli': 'kimi',
  'qwen-code': 'qwen',
}

const applyBodySchema = z.object({
  agent: z.string().trim().regex(AGENT_RE, 'Agent id 不合法'),
  base: z.string().trim().max(500).optional(),
  key: z.string().max(500).optional(),
  model: z.string().trim().max(200).optional(),
  opus: z.string().max(200).optional(),
  sonnet: z.string().max(200).optional(),
  haiku: z.string().max(200).optional(),
  fast: z.boolean().optional(),
  dryRun: z.boolean().optional(),
})

const unapplyBodySchema = z.object({
  agent: z.string().trim().regex(AGENT_RE, 'Agent id 不合法'),
  dryRun: z.boolean().optional(),
})

const profileUseBodySchema = z.object({
  name: z.string().trim().regex(PROFILE_RE, 'Profile 名不合法'),
  agent: z.string().trim().regex(AGENT_RE, 'Agent id 不合法').optional(),
  dryRun: z.boolean().optional(),
})

const profileSaveBodySchema = z.object({
  name: z.string().trim().regex(PROFILE_RE, 'Profile 名不合法'),
  base: z.string().trim().max(500),
  key: z.string().max(500).optional(),
  model: z.string().trim().max(200).optional(),
  models: z
    .record(z.string().trim().regex(AGENT_RE, 'Agent id 不合法'), z.string().trim().max(200))
    .optional(),
  opus: z.string().max(200).optional(),
  sonnet: z.string().max(200).optional(),
  haiku: z.string().max(200).optional(),
  fast: z.boolean().optional(),
})

const profileNameBodySchema = z.object({
  name: z.string().trim().regex(PROFILE_RE, 'Profile 名不合法'),
})

function cliError(
  reply: { status: (code: number) => { send: (body: unknown) => unknown } },
  e: unknown,
) {
  const message = e instanceof Error ? e.message : String(e)
  return reply.status(400).send(error(400, message))
}

const relayAgentConfigRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  // 1. 全部 Agent 状态 + Profiles（一次拿全，页面首屏只打一个接口）
  server.get('/admin/relay/agent-config/status', async (_request, reply) => {
    try {
      const status = parseJsonOutput(await runCli(['status', '--json'])) as {
        home?: string
        agents?: unknown[]
      }
      const profileOut = parseJsonOutput(await runCli(['profile', 'list', '--json'])) as {
        profiles?: unknown[]
      }
      return reply.send(
        success({
          home: status.home ?? '',
          list: Array.isArray(status.agents) ? status.agents : [],
          profiles: Array.isArray(profileOut.profiles) ? profileOut.profiles : [],
        }),
      )
    } catch (e) {
      return cliError(reply, e)
    }
  })

  // 2. Profiles 列表
  server.get('/admin/relay/agent-config/profiles', async (_request, reply) => {
    try {
      const out = parseJsonOutput(await runCli(['profile', 'list', '--json'])) as {
        profiles?: unknown[]
      }
      return reply.send(success({ list: Array.isArray(out.profiles) ? out.profiles : [] }))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  // 3. 写入指定 Agent（单家或 all）
  server.post('/admin/relay/agent-config/apply', async (request, reply) => {
    const b = applyBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    const d = b.data
    const base = d.base?.trim()
    if (base && !isHttpUrl(base))
      return reply.status(400).send(error(400, '网关地址必须是 http/https URL'))
    if (
      !base &&
      !d.key &&
      !d.model &&
      d.opus === undefined &&
      d.sonnet === undefined &&
      d.haiku === undefined &&
      d.fast === undefined
    ) {
      return reply.status(400).send(error(400, '至少提供一个要写入的字段'))
    }
    const args = ['apply', d.agent]
    if (base) args.push('--base', base)
    if (d.key) args.push('--key', d.key)
    if (d.model) args.push('--model', d.model)
    if (d.opus !== undefined) args.push('--opus', d.opus)
    if (d.sonnet !== undefined) args.push('--sonnet', d.sonnet)
    if (d.haiku !== undefined) args.push('--haiku', d.haiku)
    if (d.fast === true) args.push('--fast')
    if (d.fast === false) args.push('--no-fast')
    if (d.dryRun) args.push('--dry-run')
    args.push('--json')
    try {
      const out = parseJsonOutput(await runCli(args))
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  // 4. 撤销指定 Agent 接入（恢复首次接入前快照）
  server.post('/admin/relay/agent-config/unapply', async (request, reply) => {
    const b = unapplyBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    const args = ['unapply', b.data.agent]
    if (b.data.dryRun) args.push('--dry-run')
    args.push('--json')
    try {
      const out = parseJsonOutput(await runCli(args))
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  // 5. 切换 Profile
  server.post('/admin/relay/agent-config/profile-use', async (request, reply) => {
    const b = profileUseBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    const args = ['profile', 'use', b.data.name]
    if (b.data.agent) args.push('--agent', b.data.agent)
    if (b.data.dryRun) args.push('--dry-run')
    args.push('--json')
    try {
      const out = parseJsonOutput(await runCli(args))
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  // 6. 保存 Profile
  server.post('/admin/relay/agent-config/profile-save', async (request, reply) => {
    const b = profileSaveBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    const d = b.data
    if (!isHttpUrl(d.base))
      return reply.status(400).send(error(400, '网关地址必须是 http/https URL'))
    const args = ['profile', 'save', d.name, '--base', d.base]
    if (d.key) args.push('--key', d.key)
    if (d.model) args.push('--model', d.model)
    for (const [agent, model] of Object.entries(d.models ?? {})) {
      if (!model) continue
      args.push(`--model-${MODEL_FLAG_ALIAS[agent] ?? agent}`, model)
    }
    if (d.opus !== undefined) args.push('--opus', d.opus)
    if (d.sonnet !== undefined) args.push('--sonnet', d.sonnet)
    if (d.haiku !== undefined) args.push('--haiku', d.haiku)
    if (d.fast === true) args.push('--fast')
    if (d.fast === false) args.push('--no-fast')
    args.push('--json')
    try {
      const out = parseJsonOutput(await runCli(args))
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  // 7. 删除 Profile
  server.post('/admin/relay/agent-config/profile-delete', async (request, reply) => {
    const b = profileNameBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    try {
      await runCli(['profile', 'delete', b.data.name])
      return reply.send(success({ name: b.data.name, deleted: true }))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  // 8. Coding Agent CLI 版本检测（对标 Magpie Agents kept current）
  server.get('/admin/relay/agent-config/cli', async (_request, reply) => {
    try {
      const out = parseJsonOutput(await runCli(['cli', 'list', '--json'], 120000)) as {
        agents?: unknown[]
      }
      return reply.send(success({ list: Array.isArray(out.agents) ? out.agents : [] }))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  // 9. 正在运行的 CLI 更新（Web 轮询最后一行输出与耗时）
  server.get('/admin/relay/agent-config/cli/running', async (_request, reply) => {
    try {
      const out = parseJsonOutput(await runCli(['cli', 'running', '--json'], 15000)) as {
        runs?: Record<string, unknown>
      }
      return reply.send(success({ runs: out.runs && typeof out.runs === 'object' ? out.runs : {} }))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  // 10. 更新单个 Agent CLI（按原安装方式执行并复核版本，最长 11 分钟）
  server.post('/admin/relay/agent-config/cli/:id/update', async (request, reply) => {
    const params = request.params as { id?: string }
    const id = String(params.id || '').trim()
    if (!AGENT_RE.test(id)) return reply.status(400).send(error(400, 'Agent id 不合法'))
    try {
      const out = parseJsonOutput(await runCli(['cli', 'update', id, '--json'], 660000))
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })
}

export default relayAgentConfigRoutes
