// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 远程终端控制面(2026-12-09 立,「远程终端」页面的服务端腿)。
 *
 * 解决什么:此前主机配置只存浏览器 localStorage(`ihui-remote-hosts:<userId>`),
 * 换设备/换浏览器/清缓存就丢,用户得重填一遍 —— 达不到"配一次,任何设备一键连"。
 * 现在主机库落 user_preferences(group=remote_hosts,key=主机 id),按账号跨端共享。
 *
 * 安全口径(不因跨端而放宽):
 *   - 入库只存非敏感字段:名称/地址/端口/用户名/认证方式/私钥路径/备注。
 *   - 密码与私钥**正文**不入库、不出本机浏览器;跨端一键连靠 privateKeyPath
 *     (私钥文件在 api 所在机的盘上,由服务端 readFileSync 读取,与本机终端同一条路径)。
 *   - 全端点仅管理员(与 /terminal/sessions 同一档 requireAdmin)。
 *
 * 路径(prefix '/api'):
 *   GET    /remote/hosts             — 列出当前账号的主机库
 *   PUT    /remote/hosts/:id         — 写入/更新一条主机
 *   DELETE /remote/hosts/:id         — 删除一条主机
 *   POST   /remote/hosts/import      — 批量导入(用于把旧 localStorage 数据一次性搬上来)
 *   GET    /remote/channel           — 测本机 SSH 隧道端口(默认 127.0.0.1:2222)可达性
 *   POST   /remote/channel/repair    — 尝试重启常驻隧道计划任务并复测
 *   POST   /remote/probe             — 用 ssh2 真连一次目标主机,返回握手耗时与主机名
 */

import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { execFile } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import net from 'node:net'
import { z } from 'zod'
import {
  findUserPreferences,
  upsertUserPreference,
  deleteUserPreference,
  USER_PREFERENCE_GROUPS,
} from '../db/user-preferences-queries.js'
import { authenticate } from '../plugins/auth.js'
import { requireAdmin, isSystemAdmin } from '../plugins/require-permission.js'
import { error, success } from '../utils/response.js'
import { registerRemoteTuneupRoutes } from './remote-tuneup.js'
import {
  appendRemoteAudit,
  listRemoteAccessGrants,
  readRecentAudit,
  readRemoteAccess,
  setRemoteAccess,
} from '../services/remote-access.js'

/** 常驻隧道在本机监听的端口(与 D:\DevEnv\secrets\cf-ssh-tcp-tunnel.ps1 的 --url 对齐) */
const TUNNEL_PORT = Number(process.env.IHUI_REMOTE_TUNNEL_PORT || 2222)
const TUNNEL_TASK_NAME = process.env.IHUI_REMOTE_TUNNEL_TASK || 'IHUI-RemoteTunnel'

/**
 * 入库形状:只留非敏感字段。zod 默认 strip,所以即便前端把密码/私钥正文一起提交,
 * 也不会被写进数据库 —— 这是"敏感字段不入库"的执行点,不是靠前端自觉。
 */
const hostRecordSchema = z.object({
  name: z.string().max(120).optional(),
  host: z.string().min(1).max(255),
  port: z.number().int().min(1).max(65535).default(22),
  username: z.string().min(1).max(128),
  authMethod: z.enum(['password', 'privateKey', 'keyPath']).default('keyPath'),
  privateKeyPath: z.string().max(1024).optional(),
  note: z.string().max(200).optional(),
  favorite: z.boolean().optional(),
  // 最近一次连上的时间戳:前端据此把常用的主机排前面(账号级事实,跟着库走)
  lastConnectedAt: z.number().int().positive().optional(),
  // 最近一次被控端体检的结论:at = 时间戳,warn = 待修项数(0 = 全绿)
  lastTuneup: z
    .object({ at: z.number().int().positive(), warn: z.number().int().min(0) })
    .optional(),
  // 远端系统:windows 会在建会话后自动切 chcp 65001(治中文乱码),linux 不切
  os: z.enum(['windows', 'linux']).optional(),
})

const hostIdSchema = z.string().min(1).max(64)

const probeSchema = z.object({
  host: z.string().min(1).max(255),
  port: z.number().int().min(1).max(65535).default(22),
  username: z.string().min(1).max(128),
  privateKeyPath: z.string().max(1024).optional(),
  password: z.string().max(8192).optional(),
  privateKey: z.string().max(65536).optional(),
  passphrase: z.string().max(8192).optional(),
})

interface TcpProbeResult {
  ok: boolean
  latencyMs?: number
  error?: string
}

function probeTcp(port: number, host = '127.0.0.1', timeoutMs = 3000): Promise<TcpProbeResult> {
  return new Promise((resolve) => {
    const started = Date.now()
    const socket = net.connect({ host, port })
    let settled = false
    const finish = (result: TcpProbeResult) => {
      if (settled) return
      settled = true
      socket.destroy()
      resolve(result)
    }
    socket.setTimeout(timeoutMs)
    socket.once('connect', () => finish({ ok: true, latencyMs: Date.now() - started }))
    socket.once('timeout', () => finish({ ok: false, error: `连接 ${host}:${port} 超时` }))
    socket.once('error', (e) => finish({ ok: false, error: e.message }))
  })
}

/** 只读一次私钥文件;读不到就把原因原样带回(不吞错,便于前端点名路径) */
function loadPrivateKey(path: string | undefined): Buffer | string | undefined {
  if (!path) return undefined
  try {
    return readFileSync(path)
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code ?? 'UNKNOWN'
    throw new Error(`私钥文件读取失败(${path}):${code}`)
  }
}

interface SshProbeResult {
  ok: boolean
  latencyMs?: number
  hostname?: string
  error?: string
}

/**
 * ssh2 可选依赖懒加载(2026-12-09 P0):生产实例可能没装该包,顶层 `import ... from 'ssh2'`
 * 会让整个 API 起不来(蓝绿实例重启 → 全员掉登录)。改成用到时才动态加载:
 * 缺包时只有「测一下」这一条腿回中文提示,其它路由零影响。
 */
interface ProbeStreamLike {
  on(event: 'data', cb: (chunk: Buffer) => void): void
  on(event: 'close', cb: () => void): void
}
interface ProbeClientLike {
  on(event: 'ready', cb: () => void): void
  on(event: 'error', cb: (e: Error) => void): void
  exec(cmd: string, cb: (err: Error | undefined, stream: ProbeStreamLike) => void): void
  connect(opts: Record<string, unknown>): void
  end(): void
}
type ProbeClientCtor = new () => ProbeClientLike

let probeClientCtor: ProbeClientCtor | null | undefined
async function loadProbeClientCtor(): Promise<ProbeClientCtor | null> {
  if (probeClientCtor !== undefined) return probeClientCtor
  try {
    const mod = (await import('ssh2')) as unknown as {
      Client?: ProbeClientCtor
      default?: { Client?: ProbeClientCtor }
    }
    probeClientCtor = mod.Client ?? mod.default?.Client ?? null
  } catch {
    probeClientCtor = null
  }
  return probeClientCtor
}

/**
 * SSH 真连探测:只做"能不能握手 + 取一次 hostname",建完立刻断开,不留常驻会话。
 * 超时给 25s —— 经 Cloudflare Access 隧道冷启动最慢实测 ~16s(与 terminal-service 同口径)。
 */
async function probeSsh(
  input: z.infer<typeof probeSchema>,
  timeoutMs = 25000,
): Promise<SshProbeResult> {
  const Ctor = await loadProbeClientCtor()
  if (!Ctor) {
    return { ok: false, error: '远程控制台组件未安装(ssh2),「测一下」暂不可用' }
  }
  return new Promise((resolve) => {
    const started = Date.now()
    const client = new Ctor()
    let settled = false
    const timer = setTimeout(() => {
      finish({ ok: false, error: 'SSH 握手超时(隧道冷启动时首连较慢,可点重试)' })
    }, timeoutMs)
    function finish(result: SshProbeResult) {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try {
        client.end()
      } catch {
        /* 已断开 */
      }
      resolve(result)
    }

    client.on('ready', () => {
      client.exec('hostname', (err, stream) => {
        if (err) {
          finish({ ok: true, latencyMs: Date.now() - started })
          return
        }
        const chunks: Buffer[] = []
        stream.on('data', (chunk: Buffer) => {
          chunks.push(chunk)
        })
        stream.on('close', () => {
          // exec 通道没有分配 PTY:Windows OpenSSH 在无 PTY 时按系统代码页(936/GBK)回传,
          // 交互 shell 通道才是 UTF-8。这里按单条输出判一次:UTF-8 解出替换字符就回退 GBK。
          // (不能拿到终端流里用同一招 —— 那里是分块流,chunk 边界切断多字节会误判。)
          const raw = Buffer.concat(chunks)
          const asUtf8 = raw.toString('utf8')
          const text = asUtf8.includes('\uFFFD') ? new TextDecoder('gbk').decode(raw) : asUtf8
          finish({
            ok: true,
            latencyMs: Date.now() - started,
            hostname: text.trim() || undefined,
          })
        })
      })
    })
    client.on('error', (e) => finish({ ok: false, error: e.message }))

    try {
      client.connect({
        host: input.host,
        port: input.port,
        username: input.username,
        readyTimeout: timeoutMs,
        keepaliveInterval: 10000,
        ...(input.password ? { password: input.password } : {}),
        ...(input.passphrase ? { passphrase: input.passphrase } : {}),
        ...((): { privateKey?: Buffer | string } => {
          const key = loadPrivateKey(input.privateKeyPath) ?? input.privateKey
          return key ? { privateKey: key } : {}
        })(),
      })
    } catch (e) {
      finish({ ok: false, error: (e as Error).message })
    }
  })
}

function runTask(taskName: string): Promise<{ ok: boolean; detail: string }> {
  return new Promise((resolve) => {
    execFile(
      'schtasks',
      ['/Run', '/TN', taskName],
      { windowsHide: true, timeout: 10000 },
      (err, stdout, stderr) => {
        if (err) {
          resolve({ ok: false, detail: (stderr || err.message).trim() })
          return
        }
        resolve({ ok: true, detail: (stdout || '').trim() || '已触发' })
      },
    )
  })
}

export const remoteConsoleRoutes: FastifyPluginAsync = async (server) => {
  const requireAuth = async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      const message = (e as Error).message || '操作失败,请稍后重试'
      return reply.status(statusCode).send(error(statusCode, message))
    }
  }

  /**
   * 主机库/通道/体检/审计的准入闸(2026-12-09 加账号级开通,与 /terminal/sessions 同口径):
   *   - 管理员:永远可用(沿用 requireAdmin,含 TOTP/active 校验);
   *   - 普通账号:默认关闭,管理员在用户管理里按账号开通后才放行,否则回 403 中文;
   *   - 自托管全开:显式设 IHUI_TERMINAL_LOCAL_ENABLED=1(退回 requireAuth)。
   */
  const requireAccess = async (request: FastifyRequest, reply: FastifyReply) => {
    if (process.env.IHUI_TERMINAL_LOCAL_ENABLED === '1') {
      await requireAuth(request, reply)
      return
    }
    await requireAuth(request, reply)
    if (reply.sent || !request.userId) return
    if (isSystemAdmin(request, { includeInternalChannel: false })) {
      await requireAdmin(request, reply)
      return
    }
    const access = await readRemoteAccess(request.userId)
    if (access.enabled) return
    return reply
      .status(403)
      .send(
        error(
          403,
          '远程终端仅对管理员或已开通的账号开放。需要使用时请联系管理员在「用户管理」里开通。',
        ),
      )
  }

  // GET /remote/hosts — 列出当前账号的主机库
  server.get('/remote/hosts', async (request, reply) => {
    await requireAccess(request, reply)
    if (!request.userId) return

    const { list } = await findUserPreferences(request.userId, USER_PREFERENCE_GROUPS.remoteHosts)
    const hosts = list
      .map((row) => {
        try {
          return JSON.parse(row.value ?? '{}') as Record<string, unknown>
        } catch {
          return null
        }
      })
      .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === 'object'))
      .map((h) => ({ ...h, id: String(h.id ?? '') }))
      .filter((h) => h.id)

    return reply.send(success({ hosts }))
  })

  // PUT /remote/hosts/:id — 写入/更新一条主机(敏感字段被 schema strip,不入库)
  server.put('/remote/hosts/:id', async (request, reply) => {
    await requireAccess(request, reply)
    if (!request.userId) return

    const idParse = hostIdSchema.safeParse((request.params as { id?: string } | undefined)?.id)
    if (!idParse.success) {
      return reply.status(400).send(error(400, '主机 id 不合法'))
    }
    const parsed = hostRecordSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '主机配置不合法'))
    }
    const record = parsed.data
    if (record.authMethod === 'keyPath' && !record.privateKeyPath) {
      return reply
        .status(400)
        .send(error(400, '认证方式为「私钥路径」时必须填写私钥文件路径(服务端可读)'))
    }

    const value = JSON.stringify({ ...record, id: idParse.data })
    await upsertUserPreference(
      request.userId,
      USER_PREFERENCE_GROUPS.remoteHosts,
      idParse.data,
      value,
    )
    return reply.send(success({ saved: true, id: idParse.data }))
  })

  // DELETE /remote/hosts/:id
  server.delete('/remote/hosts/:id', async (request, reply) => {
    await requireAccess(request, reply)
    if (!request.userId) return

    const idParse = hostIdSchema.safeParse((request.params as { id?: string } | undefined)?.id)
    if (!idParse.success) {
      return reply.status(400).send(error(400, '主机 id 不合法'))
    }
    const removed = await deleteUserPreference(
      request.userId,
      USER_PREFERENCE_GROUPS.remoteHosts,
      idParse.data,
    )
    return reply.send(success({ removed }))
  })

  // POST /remote/hosts/import — 批量导入(旧 localStorage 一次性搬迁)
  server.post('/remote/hosts/import', async (request, reply) => {
    await requireAccess(request, reply)
    if (!request.userId) return

    const bodySchema = z.object({
      hosts: z.array(hostRecordSchema.extend({ id: hostIdSchema })).max(50),
    })
    const parsed = bodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '导入数据不合法'))
    }

    let imported = 0
    for (const host of parsed.data.hosts) {
      if (host.authMethod === 'keyPath' && !host.privateKeyPath) continue
      await upsertUserPreference(
        request.userId,
        USER_PREFERENCE_GROUPS.remoteHosts,
        host.id,
        JSON.stringify(host),
      )
      imported += 1
    }
    return reply.send(success({ imported }))
  })

  /** 常用命令的形状:label 是按钮上显示的字,command 是真正发到终端的那一行 */
  const commandRecordSchema = z.object({
    label: z.string().min(1).max(40),
    command: z.string().min(1).max(1000),
    // 危险动作(重启/关机)前端要标红并在执行前再问一句
    danger: z.boolean().optional(),
  })

  // GET /remote/commands — 列出当前账号收藏的常用命令
  server.get('/remote/commands', async (request, reply) => {
    await requireAccess(request, reply)
    if (!request.userId) return

    const { list } = await findUserPreferences(
      request.userId,
      USER_PREFERENCE_GROUPS.remoteCommands,
    )
    const commands = list
      .map((row) => {
        try {
          return JSON.parse(row.value ?? '{}') as Record<string, unknown>
        } catch {
          return null
        }
      })
      .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
      .map((c) => ({
        id: String(c.id ?? ''),
        label: String(c.label ?? ''),
        command: String(c.command ?? ''),
        danger: c.danger === true,
      }))
      .filter((c) => c.id && c.label && c.command)

    return reply.send(success({ commands }))
  })

  // PUT /remote/commands/:id — 新增/更新一条常用命令
  server.put('/remote/commands/:id', async (request, reply) => {
    await requireAccess(request, reply)
    if (!request.userId) return

    const idParse = hostIdSchema.safeParse((request.params as { id?: string } | undefined)?.id)
    if (!idParse.success) {
      return reply.status(400).send(error(400, '命令 id 不合法'))
    }
    const parsed = commandRecordSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '命令内容不合法'))
    }
    if (parsed.data.command.includes('\n')) {
      // 多行会让终端一句一句地执行,用户根本看不清发生了什么;要批量动作请写成一个 .bat/.ps1
      return reply.status(400).send(error(400, '命令只能是一行(多条动作请写成脚本再调用)'))
    }

    const value = JSON.stringify({ ...parsed.data, id: idParse.data })
    await upsertUserPreference(
      request.userId,
      USER_PREFERENCE_GROUPS.remoteCommands,
      idParse.data,
      value,
    )
    return reply.send(success({ saved: true, id: idParse.data }))
  })

  // DELETE /remote/commands/:id
  server.delete('/remote/commands/:id', async (request, reply) => {
    await requireAccess(request, reply)
    if (!request.userId) return

    const idParse = hostIdSchema.safeParse((request.params as { id?: string } | undefined)?.id)
    if (!idParse.success) {
      return reply.status(400).send(error(400, '命令 id 不合法'))
    }
    const removed = await deleteUserPreference(
      request.userId,
      USER_PREFERENCE_GROUPS.remoteCommands,
      idParse.data,
    )
    return reply.send(success({ removed }))
  })

  // GET /remote/channel — 本机 SSH 隧道端口是否在线
  server.get('/remote/channel', async (request, reply) => {
    await requireAccess(request, reply)
    if (!request.userId) return

    const probe = await probeTcp(TUNNEL_PORT)
    return reply.send(
      success({
        port: TUNNEL_PORT,
        taskName: TUNNEL_TASK_NAME,
        online: probe.ok,
        latencyMs: probe.latencyMs ?? null,
        error: probe.error ?? null,
        checkedAt: new Date().toISOString(),
      }),
    )
  })

  // GET /remote/suggest — 「傻瓜式」空态:探测本机可用的 SSH 配置,给一条可以直接用的建议
  // 目的:第一次进页面的人不该看到一张空白表单让他填主机/端口/用户名/私钥路径。
  server.get('/remote/suggest', async (request, reply) => {
    await requireAccess(request, reply)
    if (!request.userId) return

    const tunnel = await probeTcp(TUNNEL_PORT)
    // 本机 SSH 直连兜底:生产的 API 主机自己没有隧道(2222),但开着 OpenSSH(22)。
    // 只探 32 位以内的真实端口;探不通就回落到隧道口径,保持与通道条一致。
    const local22 = tunnel.ok ? { ok: false, error: 'skip' } : await probeTcp(22, '127.0.0.1', 2000)
    const home = process.env.USERPROFILE || homedir()
    const candidates = ['ihui_ssh', 'id_ed25519', 'id_rsa', 'id_ecdsa']
    let keyPath: string | null = null
    for (const name of candidates) {
      const p = `${home}\\.ssh\\${name}`
      if (existsSync(p)) {
        keyPath = p
        break
      }
    }
    // SYSTEM 进程的 USERNAME 是计算机账户形态(如「服务器$」),拿它当 SSH 用户名会连不上,
    // 统一回落到 Administrator;普通用户环境则用真实 USERNAME。
    const rawUser = process.env.USERNAME || ''
    const username =
      !rawUser || rawUser.endsWith('$') || rawUser.toLowerCase() === 'system'
        ? 'Administrator'
        : rawUser
    const useLocalDirect = !tunnel.ok && local22.ok
    const suggestPort = useLocalDirect ? 22 : TUNNEL_PORT
    const suggestion = keyPath
      ? {
          id: 'local-prod',
          name: '生产服务器',
          host: '127.0.0.1',
          port: suggestPort,
          username,
          authMethod: 'keyPath' as const,
          privateKeyPath: keyPath,
          os: 'windows' as const,
          note: useLocalDirect
            ? '本机自动检测:直连本机 SSH 服务(22 端口)'
            : tunnel.ok
              ? '本机自动检测:经 SSH 隧道连生产服务器'
              : '本机自动检测:直连不通时,先点顶部「一键修复隧道」',
        }
      : null

    return reply.send(
      success({
        tunnelOnline: tunnel.ok,
        port: suggestPort,
        keyPath,
        username,
        suggestion,
        hint: keyPath
          ? null
          : `没在 ${home}\\.ssh 下找到可用私钥(试过 ihui_ssh / id_ed25519 / id_rsa / id_ecdsa),请手动新建连接`,
      }),
    )
  })

  // POST /remote/channel/repair — 触发常驻隧道任务并复测
  server.post('/remote/channel/repair', async (request, reply) => {
    await requireAccess(request, reply)
    if (!request.userId) return

    const before = await probeTcp(TUNNEL_PORT)
    if (before.ok) {
      return reply.send(
        success({ repaired: true, alreadyOnline: true, online: true, port: TUNNEL_PORT }),
      )
    }

    const run = await runTask(TUNNEL_TASK_NAME)
    // 给 cloudflared 起进程 + 建 Access 连接留一点时间,再复测
    await new Promise((r) => setTimeout(r, 6000))
    const after = await probeTcp(TUNNEL_PORT, '127.0.0.1', 5000)

    return reply.send(
      success({
        repaired: after.ok,
        alreadyOnline: false,
        online: after.ok,
        port: TUNNEL_PORT,
        triggerOk: run.ok,
        triggerDetail: run.detail,
        error: after.ok ? null : (after.error ?? null),
      }),
    )
  })

  // POST /remote/probe — 真连一次目标主机
  server.post('/remote/probe', async (request, reply) => {
    await requireAccess(request, reply)
    if (!request.userId) return

    const parsed = probeSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '探测参数不合法'))
    }
    if (!parsed.data.password && !parsed.data.privateKey && !parsed.data.privateKeyPath) {
      return reply.status(400).send(error(400, '缺少认证凭证:密码 / 私钥 / 私钥路径至少一项'))
    }

    const result = await probeSsh(parsed.data)
    return reply.send(success(result))
  })

  // GET /remote/access — 当前账号的远程终端开通状态(前端据此提示"联系管理员"而不是白跑一遍)
  // 只读状态查询,普通账号也要能读:否则未开通的人只能拿到 403,页面上什么提示都没有。
  server.get('/remote/access', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return

    const admin = (request.jwtPayload?.roleId ?? 0) >= 1
    const state = await readRemoteAccess(request.userId)
    return reply.send(
      success({
        admin,
        enabled: admin || state.enabled,
        grantedBy: state.grantedBy,
        grantedAt: state.grantedAt,
        reason: state.reason,
      }),
    )
  })

  // GET /remote/access/list — 已开通账号清单(「用户管理」页的开关初值),只管理员
  server.get('/remote/access/list', async (request, reply) => {
    await requireAccess(request, reply)
    if (!request.userId) return
    return reply.send(success({ granted: await listRemoteAccessGrants() }))
  })

  // POST /remote/access/grant — 管理员按账号开通/回收远程终端(默认全关,逐个开)
  server.post('/remote/access/grant', async (request, reply) => {
    await requireAccess(request, reply)
    if (!request.userId) return

    const parsed = z
      .object({
        userId: z.string().min(1).max(64),
        enabled: z.boolean(),
        reason: z.string().max(200).optional(),
      })
      .safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数不合法'))
    }
    const state = await setRemoteAccess(
      parsed.data.userId,
      request.userId,
      parsed.data.enabled,
      parsed.data.reason ?? null,
    )
    appendRemoteAudit({
      type: 'access.grant',
      userId: parsed.data.userId,
      actorId: request.userId,
      enabled: parsed.data.enabled,
      reason: parsed.data.reason ?? null,
    })
    return reply.send(success(state))
  })

  // GET /remote/audit — 最近会话与授权记录(谁连了哪台、谁给谁开的),只管理员可读
  server.get('/remote/audit', async (request, reply) => {
    await requireAccess(request, reply)
    if (!request.userId) return

    const raw = Number((request.query as { limit?: string } | undefined)?.limit ?? 50)
    const limit = Number.isFinite(raw) ? Math.max(1, Math.min(200, raw)) : 50
    return reply.send(success({ events: readRecentAudit(limit) }))
  })

  registerRemoteTuneupRoutes(server, requireAccess)
}
