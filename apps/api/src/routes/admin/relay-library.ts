// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /api/admin/relay/library Agent Library 管理（2026-12-21，对标 Magpie Library）。
 *
 * 单一口径：全部读写转调 scripts/relay-library-cli.mjs 同一套实现（手术式写盘、备份、冲突保护、
 * 仅撤销自己写入的内容）；接口只回掩码后的敏感环境变量/请求头。
 */
import { execFile } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { success, error } from '../../utils/response.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import { runLibrarySkillAutoUpdate } from '../../jobs/relay-library-skill-autoupdate.js'
import { stopAllMcpHubConnections } from '../../services/relay-mcp-hub.js'
import { resolveRelayLibraryCliPath } from '../../services/relay-library-paths.js'

const execFileAsync = promisify(execFile)

async function runCli(args: string[], timeoutMs = 60000): Promise<unknown> {
  const cli = resolveRelayLibraryCliPath()
  try {
    const { stdout } = await execFileAsync(process.execPath, [cli, ...args], {
      cwd: dirname(dirname(cli)),
      env: process.env,
      timeout: timeoutMs,
      maxBuffer: 16 * 1024 * 1024,
      windowsHide: true,
    })
    try {
      return JSON.parse(stdout)
    } catch {
      throw new Error('CLI 输出不是合法 JSON')
    }
  } catch (e) {
    const err = e as { stderr?: string; stdout?: string; message?: string }
    const message = String(err.stderr || err.stdout || err.message || '执行失败').trim()
    throw new Error(message.replace(/^错误:\s*/, '').slice(0, 800))
  }
}

/** 需要把 JSON 交给 CLI 时写 0600 临时文件，用完即删；内容不进命令行参数。 */
async function runWithJsonInput<T>(
  baseArgs: string[],
  payload: unknown,
  timeoutMs = 60000,
): Promise<T> {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-library-api-'))
  const file = join(dir, 'input.json')
  try {
    writeFileSync(file, JSON.stringify(payload), { encoding: 'utf8', mode: 0o600 })
    return (await runCli([...baseArgs, '--input', file, '--json'], timeoutMs)) as T
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const AGENT_IDS = ['claude-code', 'codex', 'gemini-cli', 'opencode', 'qwen-code'] as const
const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/
const agentListSchema = z.array(z.enum(AGENT_IDS)).max(10)

const instructionSetSchema = z
  .object({
    id: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/, '指令集 id 不合法'),
    name: z.string().trim().max(80).optional(),
    text: z.string().max(500_000),
    enabled: z.boolean().optional(),
    agents: agentListSchema.optional(),
  })
  .strict()

const instructionsBodySchema = z
  .object({
    shared: z.string().max(1_000_000).optional(),
    sets: z.array(instructionSetSchema).max(100).optional(),
  })
  .strict()
  .refine((v) => v.shared !== undefined || v.sets !== undefined, '至少提供 shared 或 sets')

const mcpServerSchema = z
  .object({
    name: z.string().trim().regex(NAME_RE, 'MCP 服务器名称不合法'),
    transport: z.enum(['stdio', 'http']).optional(),
    command: z.string().max(2000).optional(),
    args: z.array(z.string().max(2000)).max(100).optional(),
    env: z.record(z.string(), z.string().max(20_000)).optional(),
    url: z.string().max(2000).optional(),
    headers: z.record(z.string(), z.string().max(20_000)).optional(),
    enabled: z.boolean().optional(),
    agents: agentListSchema.optional(),
  })
  .strict()

const replaceMcpBodySchema = z.object({ servers: z.array(mcpServerSchema).max(100) }).strict()
const skillCreateBodySchema = z
  .object({
    name: z.string().trim().regex(NAME_RE, '技能名称不合法'),
    description: z.string().max(500).optional(),
    content: z.string().max(500_000).optional(),
  })
  .strict()
const skillInstallBodySchema = z
  .object({
    source: z.string().trim().min(1).max(1000),
    name: z.string().trim().regex(NAME_RE, '技能名称不合法').optional(),
  })
  .strict()
const skillUpdateBodySchema = z
  .object({
    enabled: z.boolean().optional(),
    agents: agentListSchema.optional(),
    description: z.string().max(500).optional(),
  })
  .strict()
  .refine(
    (v) => v.enabled !== undefined || v.agents !== undefined || v.description !== undefined,
    '没有要更新的字段',
  )
const subagentSchema = z
  .object({
    name: z.string().trim().min(2).max(50),
    description: z.string().max(1000),
    prompt: z.string().max(100_000),
    model: z.string().max(200).optional(),
    effort: z.enum(['low', 'medium', 'high', 'xhigh', 'max']).optional(),
    skills: z.array(z.string().trim().min(1).max(64)).max(100).optional(),
    mcp: z.array(z.string().trim().min(1).max(64)).max(100).optional(),
    enabled: z.boolean().optional(),
    agents: agentListSchema.optional(),
  })
  .strict()
const boolOnBodySchema = z.object({ on: z.boolean() }).strict()
const libraryKeyCreateSchema = z
  .object({
    label: z.string().trim().max(80).optional(),
    scope: z.enum(['local', 'any']).optional(),
  })
  .strict()
const shareAddSchema = z
  .object({
    kind: z.enum(['instructions', 'mcp', 'skills', 'subagents']),
    name: z.string().trim().min(1).max(80),
    description: z.string().max(300).optional(),
    payload: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()
const SHARE_ID_RE = /^[A-Za-z0-9._-]{1,80}$/
const applyBodySchema = z
  .object({
    agents: agentListSchema.optional(),
    dryRun: z.boolean().optional(),
  })
  .strict()

function cliError(
  reply: { status: (code: number) => { send: (body: unknown) => unknown } },
  e: unknown,
) {
  const message = e instanceof Error ? e.message : String(e)
  return reply.status(400).send(error(400, message))
}

const relayLibraryRoutes: FastifyPluginAsync = async (server) => {
  // 响应体已由 redactLibraryDocument 统一把敏感 env/headers 掩码为固定占位符，
  // 必须跳过全局 response-sanitizer，否则它会把 Authorization 等键再次洗成 "***"，
  // 前端回写掩码时就无法识别为占位符，可能覆盖掉真实密钥。
  server.addHook('onRequest', async (request) => {
    request.skipResponseSanitization = true
  })
  server.addHook('preHandler', requireAdmin)

  server.get('/relay/library', async (_request, reply) => {
    try {
      const status = await runCli(['status', '--json'])
      return reply.send(success(status))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.put('/relay/library/instructions', async (request, reply) => {
    const b = instructionsBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    try {
      const out = await runWithJsonInput<{ instructions: unknown }>(['instructions', 'set'], b.data)
      return reply.send(success({ instructions: out.instructions }))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.post('/relay/library/mcp', async (request, reply) => {
    const b = mcpServerSchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    try {
      const out = await runWithJsonInput<{ mcpServers: unknown[] }>(['mcp', 'set'], b.data)
      return reply.send(success({ mcpServers: out.mcpServers }))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.put('/relay/library/mcp', async (request, reply) => {
    const b = replaceMcpBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    try {
      const out = await runWithJsonInput<{ mcpServers: unknown[] }>(['mcp', 'set'], {
        servers: b.data.servers,
      })
      return reply.send(success({ mcpServers: out.mcpServers }))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.delete<{ Params: { name: string } }>(
    '/relay/library/mcp/:name',
    async (request, reply) => {
      const name = String(request.params.name ?? '').trim()
      if (!NAME_RE.test(name)) return reply.status(400).send(error(400, 'MCP 服务器名称不合法'))
      try {
        const out = await runCli(['mcp', 'remove', name, '--json'])
        return reply.send(success(out))
      } catch (e) {
        return cliError(reply, e)
      }
    },
  )

  server.post('/relay/library/skills/check', async (_request, reply) => {
    try {
      const out = await runCli(['skill', 'check', '--json'], 120_000)
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.post('/relay/library/skills/update-all', async (_request, reply) => {
    try {
      const out = await runCli(['skill', 'update-all', '--json'], 180_000)
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.post('/relay/library/skills/auto-update', async (request, reply) => {
    const b = boolOnBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    try {
      const out = await runCli(['skill', 'auto-update', '--on', String(b.data.on), '--json'])
      if (b.data.on) void runLibrarySkillAutoUpdate(true).catch(() => {})
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.post<{ Params: { name: string } }>(
    '/relay/library/skills/:name/refresh',
    async (request, reply) => {
      const name = String(request.params.name ?? '').trim()
      if (!NAME_RE.test(name)) return reply.status(400).send(error(400, '技能名称不合法'))
      try {
        const out = await runCli(['skill', 'refresh', name, '--json'], 120_000)
        return reply.send(success(out))
      } catch (e) {
        return cliError(reply, e)
      }
    },
  )

  server.post('/relay/library/skills', async (request, reply) => {
    const b = skillCreateBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    const dir = mkdtempSync(join(tmpdir(), 'ihui-library-skill-'))
    const file = join(dir, 'SKILL.md')
    try {
      writeFileSync(file, b.data.content ?? '', { encoding: 'utf8', mode: 0o600 })
      const out = await runCli([
        'skill',
        'create',
        '--name',
        b.data.name,
        '--description',
        b.data.description ?? '',
        '--content-file',
        file,
        '--json',
      ])
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  server.post('/relay/library/skills/install', async (request, reply) => {
    const b = skillInstallBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    const args = ['skill', 'install', b.data.source]
    if (b.data.name) args.push('--name', b.data.name)
    args.push('--json')
    try {
      const out = await runCli(args, 90_000)
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.patch<{ Params: { name: string } }>(
    '/relay/library/skills/:name',
    async (request, reply) => {
      const name = String(request.params.name ?? '').trim()
      if (!NAME_RE.test(name)) return reply.status(400).send(error(400, '技能名称不合法'))
      const b = skillUpdateBodySchema.safeParse(request.body ?? {})
      if (!b.success)
        return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
      try {
        const out = await runWithJsonInput<{ skill: unknown }>(['skill', 'update', name], b.data)
        return reply.send(success(out))
      } catch (e) {
        return cliError(reply, e)
      }
    },
  )

  server.delete<{ Params: { name: string } }>(
    '/relay/library/skills/:name',
    async (request, reply) => {
      const name = String(request.params.name ?? '').trim()
      if (!NAME_RE.test(name)) return reply.status(400).send(error(400, '技能名称不合法'))
      try {
        const out = await runCli(['skill', 'remove', name, '--json'])
        return reply.send(success(out))
      } catch (e) {
        return cliError(reply, e)
      }
    },
  )

  server.post('/relay/library/subagents', async (request, reply) => {
    const b = subagentSchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    try {
      const out = await runWithJsonInput<{ subagent: unknown }>(['subagent', 'set'], b.data)
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.delete<{ Params: { name: string } }>(
    '/relay/library/subagents/:name',
    async (request, reply) => {
      const name = String(request.params.name ?? '').trim()
      if (!/^[a-z0-9][a-z0-9-]{0,48}[a-z0-9]$/.test(name)) {
        return reply.status(400).send(error(400, '子代理名称不合法'))
      }
      try {
        const out = await runCli(['subagent', 'remove', name, '--json'])
        return reply.send(success(out))
      } catch (e) {
        return cliError(reply, e)
      }
    },
  )

  server.post('/relay/library/settings/auto-update-skills', async (request, reply) => {
    const b = boolOnBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    try {
      const out = await runCli(['skill', 'auto-update', '--on', String(b.data.on), '--json'])
      if (b.data.on) void runLibrarySkillAutoUpdate(true).catch(() => {})
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.post('/relay/library/settings/mcp-hub', async (request, reply) => {
    const b = boolOnBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    try {
      const out = await runCli(['setting', 'mcp-hub', '--on', String(b.data.on), '--json'])
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.post('/relay/library/settings/mcp-no-track', async (request, reply) => {
    const b = boolOnBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    try {
      const out = await runCli(['setting', 'mcp-notrack', '--on', String(b.data.on), '--json'])
      stopAllMcpHubConnections()
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.post('/relay/library/settings/skill-check', async (request, reply) => {
    const b = boolOnBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    try {
      const out = await runCli(['setting', 'skill-check', '--on', String(b.data.on), '--json'])
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  const checkKinds = new Set(['skills', 'subagents', 'commands', 'servers', 'plugins'])
  server.get<{ Params: { kind: string }; Querystring: { name?: string } }>(
    '/relay/library/check/:kind',
    async (request, reply) => {
      const kind = String(request.params.kind ?? '').trim()
      if (!checkKinds.has(kind)) return reply.status(400).send(error(400, '不支持的检测类型'))
      const name = String(request.query?.name ?? '').trim()
      if (name.length > 128) return reply.status(400).send(error(400, '名称过长'))
      try {
        const args = ['check', kind, ...(name ? ['--name', name] : []), '--json']
        const out = await runCli(args)
        return reply.send(success(out))
      } catch (e) {
        return cliError(reply, e)
      }
    },
  )

  server.post('/relay/library/check/remote-market', async (request, reply) => {
    const raw = request.body ?? {}
    const item =
      raw &&
      typeof raw === 'object' &&
      !Array.isArray(raw) &&
      'item' in raw &&
      raw.item &&
      typeof raw.item === 'object' &&
      !Array.isArray(raw.item)
        ? raw.item
        : raw
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return reply.status(400).send(error(400, '远程市场条目必须是 JSON 对象'))
    }
    const name =
      typeof (item as Record<string, unknown>).name === 'string'
        ? String((item as Record<string, unknown>).name).trim()
        : ''
    const kind =
      typeof (item as Record<string, unknown>).kind === 'string'
        ? String((item as Record<string, unknown>).kind).trim()
        : ''
    if (!name || name.length > 128) {
      return reply.status(400).send(error(400, '远程市场条目缺少合法名称'))
    }
    if (!kind) {
      return reply.status(400).send(error(400, '远程市场条目缺少类型 kind'))
    }
    let serialized = ''
    try {
      serialized = JSON.stringify(item)
    } catch {
      return reply.status(400).send(error(400, '远程市场条目无法序列化'))
    }
    if (serialized.length > 2_000_000) {
      return reply.status(400).send(error(400, '远程市场条目内容过大'))
    }
    try {
      const out = await runWithJsonInput(['check', 'remote-market'], item, 60_000)
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.post('/relay/library/check/market', async (request, reply) => {
    const raw = request.body ?? {}
    const parsed = z
      .object({ id: z.string().trim().min(1).max(128).optional() })
      .strict()
      .safeParse(raw)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    try {
      const args = [
        'check',
        'market',
        ...(parsed.data.id ? ['--id', parsed.data.id] : []),
        '--json',
      ]
      const out = await runCli(args)
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.get('/relay/library/api-keys', async (_request, reply) => {
    try {
      const out = await runCli(['library-key', 'list', '--json'])
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.post('/relay/library/api-keys', async (request, reply) => {
    const b = libraryKeyCreateSchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    try {
      const args = [
        'library-key',
        'create',
        '--label',
        b.data.label ?? '',
        '--scope',
        b.data.scope ?? 'local',
        '--json',
      ]
      const out = await runCli(args)
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.delete<{ Params: { id: string } }>(
    '/relay/library/api-keys/:id',
    async (request, reply) => {
      const id = String(request.params.id ?? '').trim()
      if (!/^[a-f0-9]{8}$/.test(id)) return reply.status(400).send(error(400, 'Key id 不合法'))
      try {
        const out = await runCli(['library-key', 'delete', id, '--json'])
        return reply.send(success(out))
      } catch (e) {
        return cliError(reply, e)
      }
    },
  )

  server.get<{ Querystring: { kind?: string; sort?: string; q?: string } }>(
    '/relay/library/market',
    async (request, reply) => {
      const args = ['market', 'list', '--json']
      if (request.query.kind) args.push('--kind', String(request.query.kind).slice(0, 30))
      if (request.query.sort) args.push('--sort', String(request.query.sort).slice(0, 30))
      if (request.query.q) args.push('--q', String(request.query.q).slice(0, 80))
      try {
        const out = await runCli(args)
        return reply.send(success(out))
      } catch (e) {
        return cliError(reply, e)
      }
    },
  )

  server.post<{ Params: { id: string } }>(
    '/relay/library/market/:id/install',
    async (request, reply) => {
      const id = String(request.params.id ?? '').trim()
      if (!SHARE_ID_RE.test(id)) return reply.status(400).send(error(400, '市场条目 id 不合法'))
      try {
        const out = await runCli(['market', 'install', id, '--json'])
        return reply.send(success(out))
      } catch (e) {
        return cliError(reply, e)
      }
    },
  )

  server.get<{ Querystring: { url?: string; kind?: string; sort?: string; q?: string } }>(
    '/relay/library/market/remote',
    async (request, reply) => {
      const rawUrl = String(request.query.url ?? '').trim()
      let parsedUrl: URL
      try {
        parsedUrl = new URL(rawUrl)
      } catch {
        return reply.status(400).send(error(400, '远程市场地址不是合法 URL'))
      }
      const loopback = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(parsedUrl.hostname)
      if (parsedUrl.username || parsedUrl.password) {
        return reply.status(400).send(error(400, '远程市场地址不能携带账号密码'))
      }
      if (parsedUrl.protocol !== 'https:' && !(parsedUrl.protocol === 'http:' && loopback)) {
        return reply
          .status(400)
          .send(error(400, '远程市场地址必须使用 HTTPS（本机调试可用 http://localhost）'))
      }
      const args = ['market', 'remote-list', '--url', rawUrl.slice(0, 2048), '--json']
      if (request.query.kind) args.push('--kind', String(request.query.kind).slice(0, 30))
      if (request.query.sort) args.push('--sort', String(request.query.sort).slice(0, 30))
      if (request.query.q) args.push('--q', String(request.query.q).slice(0, 80))
      try {
        const out = await runCli(args, 30000)
        return reply.send(success(out))
      } catch (e) {
        return cliError(reply, e)
      }
    },
  )

  server.post('/relay/library/market/remote/install', async (request, reply) => {
    const parsed = z
      .object({
        url: z.string().trim().min(8).max(2048),
        id: z
          .string()
          .trim()
          .regex(/^[a-z0-9][a-z0-9._-]{1,79}$/, '远程市场条目 id 不合法'),
        force: z.boolean().optional(),
      })
      .strict()
      .safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const target = new URL(parsed.data.url)
      const loopback = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(target.hostname)
      if (target.username || target.password) {
        return reply.status(400).send(error(400, '远程市场地址不能携带账号密码'))
      }
      if (target.protocol !== 'https:' && !(target.protocol === 'http:' && loopback)) {
        return reply
          .status(400)
          .send(error(400, '远程市场地址必须使用 HTTPS（本机调试可用 http://localhost）'))
      }
    } catch {
      return reply.status(400).send(error(400, '远程市场地址不是合法 URL'))
    }
    const args = [
      'market',
      'remote-install',
      parsed.data.id,
      '--url',
      parsed.data.url,
      ...(parsed.data.force ? ['--force'] : []),
      '--json',
    ]
    try {
      const out = await runCli(args, 45000)
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.get<{ Querystring: { kind?: string; sort?: string; q?: string } }>(
    '/relay/library/shares',
    async (request, reply) => {
      const args = ['share', 'list', '--json']
      if (request.query.kind) args.push('--kind', String(request.query.kind).slice(0, 30))
      if (request.query.sort) args.push('--sort', String(request.query.sort).slice(0, 30))
      if (request.query.q) args.push('--q', String(request.query.q).slice(0, 80))
      try {
        const out = await runCli(args)
        return reply.send(success(out))
      } catch (e) {
        return cliError(reply, e)
      }
    },
  )

  server.post('/relay/library/shares', async (request, reply) => {
    const b = shareAddSchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    try {
      const out = await runWithJsonInput<{ item: unknown }>(['share', 'add'], b.data)
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.post<{ Params: { id: string } }>(
    '/relay/library/shares/:id/import',
    async (request, reply) => {
      const id = String(request.params.id ?? '').trim()
      if (!SHARE_ID_RE.test(id)) return reply.status(400).send(error(400, '分享条目 id 不合法'))
      try {
        const out = await runCli(['share', 'import', id, '--json'])
        return reply.send(success(out))
      } catch (e) {
        return cliError(reply, e)
      }
    },
  )

  server.post<{ Params: { id: string } }>(
    '/relay/library/shares/:id/like',
    async (request, reply) => {
      const id = String(request.params.id ?? '').trim()
      if (!SHARE_ID_RE.test(id)) return reply.status(400).send(error(400, '分享条目 id 不合法'))
      try {
        const out = await runCli(['share', 'like', id, '--json'])
        return reply.send(success(out))
      } catch (e) {
        return cliError(reply, e)
      }
    },
  )

  server.delete<{ Params: { id: string } }>('/relay/library/shares/:id', async (request, reply) => {
    const id = String(request.params.id ?? '').trim()
    if (!SHARE_ID_RE.test(id)) return reply.status(400).send(error(400, '分享条目 id 不合法'))
    try {
      const out = await runCli(['share', 'delete', id, '--json'])
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.post('/relay/library/apply', async (request, reply) => {
    const b = applyBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    const args = ['apply', ...(b.data.agents ?? [])]
    if (b.data.dryRun) args.push('--dry-run')
    args.push('--json')
    try {
      const out = await runCli(args, 90_000)
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })

  server.post('/relay/library/unapply', async (request, reply) => {
    const b = applyBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    const args = ['unapply', ...(b.data.agents ?? [])]
    if (b.data.dryRun) args.push('--dry-run')
    args.push('--json')
    try {
      const out = await runCli(args, 90_000)
      return reply.send(success(out))
    } catch (e) {
      return cliError(reply, e)
    }
  })
}

export default relayLibraryRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
