// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 被控端体检与一键优化(2026-12-09 从 remote-console.ts 拆出)。
 *
 * 拆出的理由:remote-console 839 行过了单文件 800 行守门;体检这套东西与"主机库/通道"
 * 没有共享状态,只有一处共用(loadPrivateKey),所以独立成文件后职责更清楚:
 *   - 这一层只做"连过去、读设置、翻成人话、可选地改三项用户级设置";
 *   - 系统级项(长路径/时间服务/sshd 保活)只报告,绝不自动改。
 *
 * 路径(prefix '/api',均带 requireAdmin):
 *   POST /remote/tuneup        — 体检:只读,不改
 *   POST /remote/tuneup/apply  — 一键优化:只动 编码/提示符/快速编辑
 */

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { readFileSync } from 'node:fs'
import { z } from 'zod'
import { error, success } from '../utils/response.js'

/**
 * ssh2 可选依赖懒加载(2026-12-09 P0):顶层 `import ... from 'ssh2'` 会让**未装该包**的
 * 生产实例整进程起不来(蓝 8842 反复重启 → router 转发到死实例 → /api/auth/refresh 超时
 * → 全员掉登录)。改成用到时才动态加载:缺包时只有远程体检这一条腿回中文 501,其余路由零影响。
 */
interface TuneupStreamLike {
  on(event: 'data', cb: (chunk: Buffer) => void): void
  on(event: 'close', cb: () => void): void
}
interface TuneupClientLike {
  on(event: 'ready', cb: () => void): void
  on(event: 'error', cb: (e: Error) => void): void
  exec(cmd: string, cb: (err: Error | undefined, stream: TuneupStreamLike) => void): void
  connect(opts: Record<string, unknown>): void
  end(): void
}
type TuneupClientCtor = new () => TuneupClientLike

let tuneupClientCtor: TuneupClientCtor | null | undefined
async function loadTuneupClientCtor(): Promise<TuneupClientCtor | null> {
  if (tuneupClientCtor !== undefined) return tuneupClientCtor
  try {
    const mod = (await import('ssh2')) as unknown as {
      Client?: TuneupClientCtor
      default?: { Client?: TuneupClientCtor }
    }
    tuneupClientCtor = mod.Client ?? mod.default?.Client ?? null
  } catch {
    tuneupClientCtor = null
  }
  return tuneupClientCtor
}

type RequireAccess = (request: FastifyRequest, reply: FastifyReply) => Promise<void>

/** 与 /remote/probe 同一套参数(主机/端口/用户名 + 三种认证之一) */
const tuneupSchema = z.object({
  host: z.string().min(1).max(255),
  port: z.number().int().min(1).max(65535).default(22),
  username: z.string().min(1).max(128),
  privateKeyPath: z.string().max(1024).optional(),
  password: z.string().max(8192).optional(),
  privateKey: z.string().max(65536).optional(),
  passphrase: z.string().max(8192).optional(),
})

type TuneupInput = z.infer<typeof tuneupSchema>

/** 私钥路径 → 内容;读不到要说清是哪一条路径(服务端盘上的路径,不是浏览器里的) */
function loadPrivateKey(path: string | undefined): Buffer | string | undefined {
  if (!path) return undefined
  try {
    return readFileSync(path)
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code ?? 'UNKNOWN'
    throw new Error(`私钥文件读取失败(${path}):${code}`)
  }
}

/**
 * 在远端执行一条命令并取回 stdout。
 *
 * 为什么不用交互 PTY:体检是一次性动作,exec 通道拿到的是一条完整输出,不用处理分块边界;
 * 编码按 probeSsh 同一口径 —— Windows OpenSSH 的 exec 通道回系统代码页(936/GBK),
 * 先按 UTF-8 试,出现替换字符再回退 GBK。
 *
 * 脚本一律走 `powershell -EncodedCommand`(UTF-16LE base64),避免引号/中文在远端 cmd 里被拆坏。
 */
async function sshExec(
  input: TuneupInput,
  command: string,
  timeoutMs = 20000,
): Promise<{ ok: boolean; stdout: string; error?: string }> {
  const Ctor = await loadTuneupClientCtor()
  if (!Ctor) {
    return { ok: false, stdout: '', error: '远程控制台组件未安装(ssh2),该能力暂不可用' }
  }
  return new Promise((resolve) => {
    const client = new Ctor()
    let settled = false
    const timer = setTimeout(
      () => finish({ ok: false, stdout: '', error: '远端命令超时' }),
      timeoutMs,
    )
    function finish(result: { ok: boolean; stdout: string; error?: string }) {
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
      client.exec(command, (err, stream) => {
        if (err) {
          finish({ ok: false, stdout: '', error: err.message })
          return
        }
        const chunks: Buffer[] = []
        stream.on('data', (chunk: Buffer) => chunks.push(chunk))
        stream.on('close', () => {
          const raw = Buffer.concat(chunks)
          const asUtf8 = raw.toString('utf8')
          const text = asUtf8.includes('\uFFFD') ? new TextDecoder('gbk').decode(raw) : asUtf8
          finish({ ok: true, stdout: text })
        })
      })
    })
    client.on('error', (e) => finish({ ok: false, stdout: '', error: e.message }))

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
      finish({ ok: false, stdout: '', error: (e as Error).message })
    }
  })
}

/** 把一段 PowerShell 脚本编成 -EncodedCommand 可用的字符串(UTF-16LE base64) */
function encodePowerShell(script: string): string {
  return Buffer.from(script, 'utf16le').toString('base64')
}

/**
 * 被控端体检脚本:全是只读读取,不改任何配置。
 * 输出一行压缩 JSON,字段名用短的英文键(减少中文跨编码风险)。
 */
const TUNEUP_SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
$o = [ordered]@{}
$o.computer = $env:COMPUTERNAME
$o.user = $env:USERNAME
$o.ps = $PSVersionTable.PSVersion.ToString()
$o.codepage = [Console]::OutputEncoding.CodePage
$o.autorun = (Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Command Processor' -Name AutoRun).AutoRun
$o.prompt = [Environment]::GetEnvironmentVariable('PROMPT','User')
$o.quickEdit = (Get-ItemProperty 'HKCU:\\Console' -Name QuickEdit).QuickEdit
$o.longPaths = (Get-ItemProperty 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\FileSystem' -Name LongPathsEnabled).LongPathsEnabled
$o.timeService = [string](Get-Service w32time).Status
$o.psReadline = [string]((Get-Module PSReadLine -ListAvailable | Select-Object -First 1).Version)
$o.freeC = [math]::Round(((Get-PSDrive C).Free / 1GB),1)
$o.freeD = [math]::Round(((Get-PSDrive D).Free / 1GB),1)
$o.pendingReboot = Test-Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\WindowsUpdate\\Auto Update\\RebootRequired'
$o | ConvertTo-Json -Compress
`.trim()

/**
 * 一键优化脚本:只动三项「只影响交互体验、可随时改回」的用户级设置。
 * 系统级(长路径/时间服务/sshd 保活)一律不动 —— 那需要管理员+重启,不该由一次点击代劳。
 */
const TUNEUP_APPLY_SCRIPT = `
$ErrorActionPreference = 'Stop'
$done = @()
$ck = 'HKCU:\\Software\\Microsoft\\Command Processor'
if (-not (Test-Path $ck)) { New-Item -Path $ck -Force | Out-Null }
Set-ItemProperty -Path $ck -Name AutoRun -Value 'chcp 65001>nul'
$done += 'autorun'
[Environment]::SetEnvironmentVariable('PROMPT','$P$G','User')
$done += 'prompt'
Set-ItemProperty -Path 'HKCU:\\Console' -Name QuickEdit -Value 0 -Type DWord
$done += 'quickedit'
$done -join ','
`.trim()

interface TuneupItem {
  id: string
  label: string
  level: 'ok' | 'warn' | 'bad'
  detail: string
  /** 是否在「一键优化」覆盖范围内(只有低风险三项可自动改) */
  fixable?: boolean
}

interface TuneupRaw {
  computer?: string
  user?: string
  ps?: string
  codepage?: number | string
  autorun?: string
  prompt?: string
  quickEdit?: number | string
  longPaths?: number | string
  timeService?: string
  psReadline?: string
  freeC?: number | string
  freeD?: number | string
  pendingReboot?: boolean
}

/** 把远端原始字段翻成可读的检查项(判定口径写在这里,前端只负责画) */
function buildTuneupItems(raw: TuneupRaw): TuneupItem[] {
  const num = (v: unknown) => {
    const n = Number(v)
    return Number.isFinite(n) ? n : undefined
  }
  const items: TuneupItem[] = []

  const cp = num(raw.codepage)
  items.push({
    id: 'codepage',
    label: '控制台编码',
    level: cp === 65001 ? 'ok' : 'warn',
    detail:
      cp === 65001
        ? 'UTF-8(65001),中文不会乱码'
        : `当前 ${cp ?? '未知'},中文会乱码;一键优化会给 cmd 加 UTF-8 启动项`,
    fixable: true,
  })

  const prompt = String(raw.prompt ?? '').trim()
  items.push({
    id: 'prompt',
    label: '命令提示符',
    level: prompt === '$P$G' ? 'ok' : 'warn',
    detail:
      prompt === '$P$G'
        ? '纯路径提示符,不会有方块'
        : `当前「${prompt || '(未设置)'}」含主机名,中文在 OEM 编码里会显示成方块`,
    fixable: true,
  })

  const qe = num(raw.quickEdit)
  items.push({
    id: 'quickedit',
    label: '快速编辑模式',
    level: qe === 0 ? 'ok' : 'warn',
    detail:
      qe === 0 ? '已关闭,鼠标选中不会暂停输出' : '开着,远程操作时误点鼠标会让正在跑的命令卡住',
    fixable: true,
  })

  const ps = String(raw.ps ?? '')
  const psMajor = Number(ps.split('.')[0])
  items.push({
    id: 'powershell',
    label: 'PowerShell',
    level: psMajor >= 5 ? 'ok' : 'bad',
    detail: psMajor >= 5 ? `版本 ${ps}` : `版本 ${ps || '未知'} 偏低,很多命令不兼容`,
  })

  const lp = num(raw.longPaths)
  items.push({
    id: 'longpaths',
    label: '长路径支持',
    level: lp === 1 ? 'ok' : 'warn',
    detail:
      lp === 1
        ? '已开启,深层目录/长文件名不会报路径过长'
        : '未开启,深层目录里的构建/解压可能失败(系统级设置,需要管理员+重启,不自动改)',
  })

  const ts = String(raw.timeService ?? '').trim()
  // Get-Service 的枚举在 ConvertTo-Json 里可能落成数字(4 = Running),两种形态都认
  const tsRunning = ts === 'Running' || ts === '4'
  items.push({
    id: 'timeservice',
    label: '时间服务',
    level: tsRunning ? 'ok' : 'warn',
    detail: tsRunning
      ? 'Windows 时间同步在跑'
      : `当前 ${ts || '未知'},构建签名/证书校验可能报时间错误`,
  })

  const pr = String(raw.psReadline ?? '').trim()
  items.push({
    id: 'psreadline',
    label: '历史与补全',
    level: pr ? 'ok' : 'warn',
    detail: pr
      ? `PSReadLine ${pr},方向键历史与 Tab 补全可用`
      : '没有 PSReadLine,命令行没有历史与补全',
  })

  for (const [id, label, v] of [
    ['freeC', 'C 盘余量', raw.freeC],
    ['freeD', 'D 盘余量', raw.freeD],
  ] as const) {
    const gb = num(v)
    if (gb === undefined) continue
    items.push({
      id,
      label,
      level: gb >= 10 ? 'ok' : gb >= 3 ? 'warn' : 'bad',
      detail: `剩余 ${gb} GB${gb < 10 ? '(低于 10 GB,构建/日志写入可能失败)' : ''}`,
    })
  }

  if (raw.pendingReboot) {
    items.push({
      id: 'pendingReboot',
      label: '待重启',
      level: 'warn',
      detail: '系统有待重启的更新,部分设置要重启后才生效',
    })
  }

  return items
}

/** 把 ssh2 的英文报错翻成能照做的下一步(体检/优化两条腿共用) */
function humanizeSshError(msg?: string): string {
  const m = (msg ?? '').trim()
  if (!m) return '连接失败,原因未知'
  if (/ECONNREFUSED/i.test(m))
    return '隧道端口没在监听:先点「通道」旁的修复,或确认本机 2222 有隧道任务'
  if (/All configured authentication methods failed|authentication/i.test(m))
    return '认证失败:私钥对不上或用户名错'
  if (/Timed out|timeout|ETIMEDOUT/i.test(m)) return '连接超时:隧道冷启动时首连较慢,稍等再试一次'
  if (/ENOENT/i.test(m)) return '私钥文件不存在:检查主机记录里的私钥路径'
  if (/getaddrinfo|ENOTFOUND/i.test(m)) return '主机地址解析失败:检查主机栏填的地址'
  return `被控端命令执行失败:${m}`
}

/** 体检与优化的共用前置:参数校验 + 认证信息必须至少有一项 */
function readTuneupInput(body: unknown, reply: FastifyReply): TuneupInput | null {
  const parsed = tuneupSchema.safeParse(body)
  if (!parsed.success) {
    void reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数不合法'))
    return null
  }
  if (!parsed.data.password && !parsed.data.privateKey && !parsed.data.privateKeyPath) {
    void reply.status(400).send(error(400, '缺少认证凭证:密码 / 私钥 / 私钥路径至少一项'))
    return null
  }
  return parsed.data
}

/** 把两条路由接到既有 server 上(复用 remote-console 里的 requireAccess,鉴权口径同一档) */
export function registerRemoteTuneupRoutes(
  server: FastifyInstance,
  requireAccess: RequireAccess,
): void {
  // POST /remote/tuneup — 被控端体检:只读取设置,不改任何东西
  server.post('/remote/tuneup', async (request, reply) => {
    await requireAccess(request, reply)
    if (!request.userId) return

    const input = readTuneupInput(request.body, reply)
    if (!input) return

    const run = await sshExec(
      input,
      `powershell -NoProfile -EncodedCommand ${encodePowerShell(TUNEUP_SCRIPT)}`,
    )
    if (!run.ok) {
      return reply.status(502).send(error(502, humanizeSshError(run.error)))
    }
    let raw: TuneupRaw
    try {
      raw = JSON.parse(run.stdout.trim().replace(/^\uFEFF/, '')) as TuneupRaw
    } catch {
      // 非 Windows 主机没有这套注册表口径,给明确结论而不是丢一个空数组
      return reply
        .status(502)
        .send(error(502, '被控端不是 Windows 或 PowerShell 不可用,体检只覆盖 Windows 主机'))
    }
    return reply.send(
      success({
        hostname: String(raw.computer ?? ''),
        user: String(raw.user ?? ''),
        items: buildTuneupItems(raw),
        raw,
      }),
    )
  })

  // POST /remote/tuneup/apply — 一键优化:只动编码/提示符/快速编辑三项用户级设置
  server.post('/remote/tuneup/apply', async (request, reply) => {
    await requireAccess(request, reply)
    if (!request.userId) return

    const input = readTuneupInput(request.body, reply)
    if (!input) return

    const run = await sshExec(
      input,
      `powershell -NoProfile -EncodedCommand ${encodePowerShell(TUNEUP_APPLY_SCRIPT)}`,
    )
    if (!run.ok) {
      return reply.status(502).send(error(502, humanizeSshError(run.error)))
    }
    const applied = run.stdout
      .trim()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    return reply.send(success({ applied }))
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
