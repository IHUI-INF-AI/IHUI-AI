// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /v1/magpie/admin/library/* — Library 专用 API（对标 Magpie 2026-12-21）。
 *
 * 鉴权：只接受 Library 专用 API Key（`ihui_lib_<id>_<secret>`）；管理 JWT、普通网关
 * API Key、分享 Key 一律 403。响应只包含 instructions 或 skills，绝不返回 MCP servers /
 * 密钥 / 子代理 / 技能文件内容。
 */
import { execFile } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'

const execFileAsync = promisify(execFile)
const HERE = dirname(fileURLToPath(import.meta.url))
const LIB_KEY_PREFIX = 'ihui_lib_'

function resolveCliPath(): string {
  const candidates = [
    join(process.cwd(), 'scripts', 'relay-library-cli.mjs'),
    resolve(HERE, '../../../../../scripts/relay-library-cli.mjs'),
    resolve(HERE, '../../../../scripts/relay-library-cli.mjs'),
    resolve(HERE, '../../../../../../scripts/relay-library-cli.mjs'),
  ]
  const found = candidates.find((p) => existsSync(p))
  if (!found) throw new Error('找不到 scripts/relay-library-cli.mjs')
  return found
}

async function runCli(args: string[], timeoutMs = 60000): Promise<unknown> {
  const cli = resolveCliPath()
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

async function runWithJsonInput<T>(baseArgs: string[], payload: unknown): Promise<T> {
  const dir = mkdtempSync(join(tmpdir(), 'ihui-library-v1-'))
  const file = join(dir, 'input.json')
  try {
    writeFileSync(file, JSON.stringify(payload), { encoding: 'utf8', mode: 0o600 })
    return (await runCli([...baseArgs, '--input', file, '--json'])) as T
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function credentialOf(request: FastifyRequest): string | null {
  const auth = request.headers.authorization
  if (auth && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim()
    if (token) return token
  }
  const xKey = request.headers['x-api-key']
  return typeof xKey === 'string' && xKey ? xKey : null
}

function isLoopback(ip: string): boolean {
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1'
}

interface LibraryKeyInfo {
  valid: boolean
  id?: string
  label?: string
  scope?: 'local' | 'any'
}

interface StatusLike {
  instructions: { shared: string; sets: unknown[] }
  skills: Array<Record<string, unknown>>
  autoUpdateSkills: boolean
}

const INSTRUCTION_SET_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/
const instructionSaveSchema = z
  .object({
    shared: z.string().max(1_000_000).optional(),
    sets: z
      .array(
        z
          .object({
            id: z.string().trim().regex(INSTRUCTION_SET_PATTERN),
            name: z.string().max(80).optional(),
            text: z.string().max(500_000),
            enabled: z.boolean().optional(),
            agents: z.array(z.string()).max(10).optional(),
          })
          .strict(),
      )
      .max(100)
      .optional(),
  })
  .strict()
  .refine((v) => v.shared !== undefined || v.sets !== undefined, '至少提供 shared 或 sets')

function publicSkills(status: StatusLike) {
  return status.skills.map((s) => ({
    name: s.name,
    description: s.description,
    source: s.source,
    enabled: s.enabled,
    agents: s.agents,
    installedAt: s.installedAt,
    ...(s.updatedAt ? { updatedAt: s.updatedAt } : {}),
    ...(s.commit ? { commit: s.commit } : {}),
    ...(s.hash ? { hash: s.hash } : {}),
  }))
}

async function loadStatus(): Promise<StatusLike> {
  return (await runCli(['status', '--json'])) as StatusLike
}

async function verifyLibraryKey(request: FastifyRequest, reply: FastifyReply): Promise<boolean> {
  const cred = credentialOf(request)
  if (!cred || !cred.startsWith(LIB_KEY_PREFIX)) {
    void reply.status(403).send({ error: '该接口只允许 Library 专用 API Key 访问' })
    return false
  }
  try {
    const info = await runWithJsonInput<LibraryKeyInfo>(['library-key', 'verify'], {
      credential: cred,
    })
    if (!info.valid) {
      void reply.status(403).send({ error: 'Library 专用 API Key 无效或已删除' })
      return false
    }
    if (info.scope === 'local' && !isLoopback(request.ip)) {
      void reply.status(403).send({ error: '该 Library Key 限定仅本机使用（scope=local）' })
      return false
    }
    return true
  } catch (e) {
    void reply.status(403).send({ error: e instanceof Error ? e.message : '鉴权失败' })
    return false
  }
}

const v1MagpieLibraryRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('onRequest', async (request) => {
    request.skipResponseSanitization = true
  })
  server.addHook('preHandler', async (request, reply) => {
    const ok = await verifyLibraryKey(request, reply)
    if (!ok) return reply
  })

  server.get('/v1/magpie/admin/library/instructions', async (_request, reply) => {
    try {
      const status = await loadStatus()
      return reply.send({ instructions: status.instructions })
    } catch (e) {
      return reply.status(400).send({ error: e instanceof Error ? e.message : String(e) })
    }
  })

  server.post('/v1/magpie/admin/library/instructions/save', async (request, reply) => {
    const b = instructionSaveSchema.safeParse(request.body ?? {})
    if (!b.success) {
      return reply.status(400).send({ error: b.error.issues[0]?.message ?? '参数错误' })
    }
    try {
      const out = await runWithJsonInput<{ instructions: unknown }>(['instructions', 'set'], b.data)
      return reply.send({ instructions: out.instructions })
    } catch (e) {
      return reply.status(400).send({ error: e instanceof Error ? e.message : String(e) })
    }
  })

  server.get('/v1/magpie/admin/library/skills', async (_request, reply) => {
    try {
      const status = await loadStatus()
      return reply.send({
        skills: publicSkills(status),
        autoUpdateSkills: status.autoUpdateSkills === true,
      })
    } catch (e) {
      return reply.status(400).send({ error: e instanceof Error ? e.message : String(e) })
    }
  })

  server.post<{ Params: { action: string } }>(
    '/v1/magpie/admin/library/skills/:action',
    async (request, reply) => {
      const action = String(request.params.action ?? '').trim()
      const body = (request.body && typeof request.body === 'object' ? request.body : {}) as Record<
        string,
        unknown
      >
      try {
        if (action === 'install') {
          const source = String(body.source ?? '').trim()
          if (!source) return reply.status(400).send({ error: '缺少 source' })
          const okSource =
            /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(source) || /^https:\/\//.test(source)
          if (!okSource) {
            return reply
              .status(400)
              .send({ error: '技能来源只接受 GitHub owner/repo 或 https 地址' })
          }
          const args = ['skill', 'install', source]
          if (typeof body.name === 'string' && body.name.trim()) {
            args.push('--name', body.name.trim())
          }
          args.push('--json')
          await runCli(args, 120_000)
        } else if (action === 'update') {
          const name = String(body.name ?? '').trim()
          if (!name) return reply.status(400).send({ error: '缺少技能名称 name' })
          await runCli(['skill', 'refresh', name, '--json'], 120_000)
        } else if (action === 'update-all') {
          await runCli(['skill', 'update-all', '--json'], 180_000)
        } else if (action === 'remove') {
          const name = String(body.name ?? '').trim()
          if (!name) return reply.status(400).send({ error: '缺少技能名称 name' })
          await runCli(['skill', 'remove', name, '--json'])
        } else if (action === 'auto-update') {
          if (typeof body.on !== 'boolean') {
            return reply.status(400).send({ error: 'auto-update 需要布尔值 on' })
          }
          await runCli(['skill', 'auto-update', '--on', String(body.on), '--json'])
        } else {
          return reply.status(404).send({ error: `未知技能操作：${action}` })
        }
        const status = await loadStatus()
        return reply.send({
          skills: publicSkills(status),
          autoUpdateSkills: status.autoUpdateSkills === true,
        })
      } catch (e) {
        return reply.status(400).send({ error: e instanceof Error ? e.message : String(e) })
      }
    },
  )
}

export default v1MagpieLibraryRoutes
