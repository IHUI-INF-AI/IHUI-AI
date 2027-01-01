// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 品牌告警邮件派发器 — 部署失败等运维事件的「智汇通报」邮件统一出口。
 *
 * 背景:
 * - 2026-09-21:GitHub workflow 失败分支补发品牌邮件,替代平台默认纯文本通知。
 * - 2026-09-24:本机 NSSM 部署环(ihui-deploy.ps1)原先在 PowerShell 里手拼纯文本 SMTP/Resend,
 *   用户收到的部署失败邮件永远没有样式;现升级为通用告警派发器,PowerShell 只传参调用,
 *   品牌版式收敛回 email-templates 单一真相源(CI 与本机双端同一「智汇通报」)。
 *
 * 设计约束(不得回退):
 * - 只 import email-templates(纯模板、零副作用),绝不 import email-service —— 后者连带
 *   db/redis,而部署失败时数据库本身可能就是坏的,通知路径不得依赖它。
 * - 不带 --strict 时恒 exit 0:CI 语义(通知失败不改变 job 结果);本机部署环显式加 --strict。
 * - 任何输出不得回显密钥值(§5d);收件人一律脱敏后打印。
 * - env-file 只补齐缺失的进程环境变量,绝不覆盖已有值。
 *
 * 用法见 --help。
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { isFlagValueToken } from './script-args.js'
import {
  appendFileSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { createHash, randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import nodemailer, { type Transporter } from 'nodemailer'
import {
  escapeHtml,
  renderSystemAlertEmail,
  brandResendFrom,
  defaultAlertTitle,
  groupRecipientsByLocale,
  resolveBrandSmtpFrom,
  type MailLocale,
  type MailRecipientGroup,
} from '../src/services/email-templates.js'
import { finalizeEmailHtml, missingInlineImageAssets } from '../src/services/email-assets.js'
import type { InlineImageAttachment } from '../src/services/email-assets.js'
import { sanitizeAlertMessage } from '../src/utils/alert-text.js'
// 带值旗标取值口径(G-322):紧邻 token 必须非空且不以 `-` 开头。本地副本与
// scripts/lib/flag-value.mjs 的 isFlagValueToken 逐字同源 —— apps/api→repo-tooling 被
// config/architecture-policy.yaml 禁止(D1/D2/D3),消依赖优先;语义变更须两处同改。

type Severity = 'info' | 'warning' | 'critical'
const SEVERITIES: readonly Severity[] = ['info', 'warning', 'critical']

/**
 * 最后一道"只记账不寄信"闸(2026-12-01 立)。
 * 这些标题不是"真实故障/安全事件":号池摘除是调度器自动处置,SLO 预算低是容量趋势,
 * 证据链外锚是周期性审计心跳,通道自测是人工探测。任何调用方(旧脚本、手工命令、
 * 未来新增的桥接)只要把这几类标题送进来,都在这里被拦下,不再发一封。
 * 真正的故障标题(部署失败、端点持续 4 轮不应答、服务/安全事件)不受影响。
 */
const LOG_ONLY_TITLE_RE =
  /(号池保活摘除|SloApiAvailabilityBudgetLow|SloAiServiceAvailabilityBudgetLow|证据链外锚|通道自测)/i

/**
 * 缺省来源**必须是中性**。2026-11-30 二次收口:原值是 `github-actions/blue-green-deploy`,
 * 一旦调用方漏传 `--source`,safeAlertTitle 会把"部署失败"当成合法来源放行 —— 这正是
 * 假"部署失败"的最后一条暗道。改中性后,漏传来源的告警只会得到"系统告警",不会冒充部署。
 */
const DEFAULT_SOURCE = 'ihui/unknown-alert-source'
/**
 * 发件人显示名统一为「智汇AI」(2026-11-10 机主定案)。
 * 此前这里是「智汇AI官方」,而 SMTP 侧 .env 写「智汇AI」、CI secrets 里又可能是别的形态 ⇒
 * 收件箱同时出现三种显示名。显示名现由 email-templates 的 BRAND_MAIL_DISPLAY_NAME 单点决定,
 * 本常量只保留"默认发件地址"这一层语义(仍可被 RESEND_FROM 覆盖地址段,显示名不可覆盖)。
 *
 * 值本身也由 brandResendFrom 生成,而不是手写整串:否则这里就成了全仓**唯一**一处
 * 绕过品牌函数直接产出 From 的位置(空 RESEND_FROM 时走它),改品牌名时必漏。
 */
const DEFAULT_RESEND_FROM = brandResendFrom('lizong@aizhs.top')
const RESEND_ENDPOINT = 'https://api.resend.com/emails'
/** Resend 网络瞬时错误:总尝试 3 次(首次 + 2 次重试),退避 400ms/1200ms,单次 15s 超时。 */
const RESEND_FETCH_MAX_ATTEMPTS = 3
const RESEND_FETCH_RETRY_DELAYS_MS = [400, 1200] as const
const RESEND_FETCH_TIMEOUT_MS = 15_000
const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms))

/**
 * --probe --probe-deliver 的自测信文案(双语)。
 *
 * 独立于 ALERT_COPY:探针不是告警,正文是"这条通道验过没有"的技术说明,
 * 与告警正文的措辞无关。但仍按收件人语言分流 —— 海外运维同样不该收到中文自测信。
 */
const PROBE_COPY: Record<MailLocale, { title: string; message: string }> = {
  zh: {
    title: '告警邮件通道活性自测(不是故障)',
    message:
      '本信由 apps/api/scripts/notify-deploy-failure.ts 的 --probe --probe-deliver 发出,' +
      '用于确证"运维到人"这条唯一通道端到端可用。收到它说明通道正常,无需任何处置。',
  },
  en: {
    title: 'Mail channel liveness self-test (not an incident)',
    message:
      'This message is sent by apps/api/scripts/notify-deploy-failure.ts with --probe --probe-deliver ' +
      'to prove that the last-hop-to-human mail channel works end to end. ' +
      'Receiving it means the channel is healthy and no action is required.',
  },
}
/**
 * 处置标记(2026-11-02):stdout 上的一行机器可读令牌。
 * 「被 --alert-id 窗口压住」与「真投递」的退出码同为 0(退出码不能改:bridge / monitor /
 * credential-health 三条调用方共用本出口),调用方只能靠这两个值区分它们。
 */
const DISPOSITION_DELIVERED = '__DISPOSITION__=delivered'
const DISPOSITION_SUPPRESSED = '__DISPOSITION__=suppressed'
/**
 * 出口层「同一 alertId 正在投递」的跨进程占位(2026-11-02)。
 * guardian 层的窗口去重是 read→decide→send→write,两个轮次可以同时读到"没寄过"再各寄一封;
 * 只有 O_CREAT|O_EXCL 能让"谁先占位"变成原子事实。TTL 10 分钟兜住崩溃残留。
 * 占位只覆盖同一个 alertId,不同告警互不串行 —— 全局 SMTP 不做串行化。
 */
const ALERT_CLAIM_TTL_MS = 10 * 60 * 1000
const ALERT_CLAIM_MAX_ATTEMPTS = 4

/** env-file 只允许补齐这些键:通知链路所需的最小集,避免把整份 .env 灌进进程 */
const ENV_FILL_KEYS: readonly string[] = [
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'SMTP_FROM',
  'RESEND_API_KEY',
  'RESEND_FROM',
  'ALERT_EMAIL_TO',
]

interface EnvLike {
  [key: string]: string | undefined
}

interface CliArgs {
  to?: string
  title?: string
  severity?: string
  source?: string
  environment?: string
  stage?: string
  trigger?: string
  runUrl?: string
  messageFile?: string
  message?: string
  envFile?: string
  alertId?: string
  dedupeHours?: string
  plain: boolean
  forceAlert: boolean
  strict: boolean
  dryRun: boolean
  /** 通道活性探针:默认**零投递**(只做连接 + 认证握手,不发一封信、不占收件人)。 */
  probe: boolean
  /** 配合 --probe:确证到端要真发一封(唯一会真占收件人的档,调用方自己承担频次)。 */
  probeDeliver: boolean
  /**
   * 配合 --probe 的**单通道档**(2026-11-21 立):只验一条通道,另一条连结论都不出。
   * 存在的理由:分流的常态是"SMTP 在就先用 SMTP",于是 `--probe-deliver` 永远只落到主通道,
   * 备用通道(Resend)那条腿**结构上永远验不到** —— 想验它只能让主通道临时不可用,
   * 而那等于改生产配置。单通道档让"验备用通道"变成一条明写参数的普通操作。
   */
  probeChannel: 'smtp' | 'resend' | null
  help: boolean
}

const HELP_TEXT = [
  '用法: node apps/api/node_modules/tsx/dist/cli.mjs apps/api/scripts/notify-deploy-failure.ts [flags]',
  '',
  '  --to <a@x.com,b@y.com>     收件人,逗号分隔。优先级: 本参数 > process.env.ALERT_EMAIL_TO > env-file 里的 ALERT_EMAIL_TO',
  '  --title <text>             邮件标题,默认 `部署失败 — <environment>`',
  '  --severity <info|warning|critical>  默认 critical;白名单外的值按 warning 处理',
  '  --source <text>            来源标识,默认 `github-actions/blue-green-deploy`(CI 传 blue-green-deploy,本机传 ihui-deployloop)',
  '  --environment <text>       默认 production',
  '  --stage <text>             CI 用,拼进 message',
  '  --trigger <text>           CI 用,拼进 message',
  '  --run-url <url>            CI 用,拼进 message',
  '  --message-file <path>      从 UTF-8 文件读取 message(优先级最高;调用方多行中文走文件,避免命令行参数编码被截)',
  '  --message <text>           直接给 message(优先级低于 --message-file,高于 stage 拼装)',
  '  --plain                    不渲染品牌模板,正文就是纯 message(供调用方的降级通道用);subject 不加 [SEVERITY] 前缀',
  '  --env-file <path>          默认 apps/api/.env;只补齐缺失的进程环境变量,绝不覆盖已有值',
  '  --strict                   任一通道失败或未配置 → exit 1;不带此参数恒 exit 0(CI 语义不能变)',
  '  --alert-id <稳定标识>      同一标识在窗口内只寄一封(默认窗口 4 小时)。标识必须由生产者自己给、',
  '                             且与"这件事是不是同一件"同义 —— 禁止把计数/时间戳/被挡文件数拼进去,',
  '                             那等于每轮换一次身份、去重结构上永不命中(2026-09-27 实测连寄 17 封)。',
  '                             不传本参数 = 不去重,行为与既有调用逐字相同。',
  '  --dedupe-hours <n>         配合 --alert-id 用,窗口小时数;0 = 关闭去重。默认 4。',
  '  --force-alert              即使同标识在窗口内已寄过也照寄(升级/复发确认用),不改窗口状态以外的行为。',
  '  --dry-run                  渲染并打印通道判定/收件人脱敏/subject/html 字节数,不发任何网络请求',
  '  --probe                    通道活性探针:对 SMTP 做**连接 + 认证握手**后立即断开 —— 零投递,',
  '                             不发信、不占收件人、不进任何告警台账。回答的是"通道此刻可用吗",',
  '                             而 --dry-run 只回答"配置齐不齐"(齐备的密码过期/端口被封照样寄不出去)。',
  '                             退出码:0=至少一条通道确证可用 / 1=确证失败 / 2=无法判定(没有一条被确证过,',
  '                             含"配置缺失"与"Resend 无零投递出口"两种,二者都不得被读成"通道坏了")。',
  '  --probe-deliver            配合 --probe:真发一封"通道活性自测(不是故障)"到告警收件人,',
  '                             走同一品牌模板与同一去重身份(默认 4h 窗),用于验收 Resend 那一腿。',
  '  --probe-channel <smtp|resend>  配合 --probe:只验被点名的那一条通道(另一条连结论都不出)。',
  '                             不写它时按分流的常态先 SMTP 再 Resend ⇒ 备用通道永远落不到 ——',
  '                             要验备用腿就显式点名它,不必临时改生产配置。',
  '  --help                     打印本用法',
].join('\n')

/**
 * 值标志一律吞掉下一个 argv 项作为值(即便为空串):
 * `--to ''` 必须表达"显式置空收件人"(压过 env),而不是"没传"回落到 env —
 * 否则带 --strict 的空收件人演练会意外命中真实告警邮箱。
 */
/**
 * 带值旗标的取值出口(G-322):紧邻 token 必须存在且不是另一枚旗标。
 * 空串在本文件是**合法值**(`--to ''` = 显式置空收件人,压过 env,见头注与测试钉死),
 * 单源 isFlagValueToken 对空串判 invalid,故此处仅对空串显式放行 —— 域校验留给调用方
 * 是单源的既定分工;其余两型(其后没有任何参数 / 值被紧邻旗标顶掉,如 `--to --strict`)
 * 旧写法 `argv[++i] ?? ''` 会把旗标吞成值并顺带丢掉那枚旗标,必须点名 exit 2。
 */
function takeOptValue(argv: readonly string[], i: number, flag: string): string {
  const tok = argv[i + 1]
  if (tok === '') return tok
  if (!isFlagValueToken(tok)) {
    process.stderr.write(
      `${flag} 需要一个参数 —— 紧邻的 token 实得:${tok === undefined ? '(其后没有任何参数)' : JSON.stringify(tok)}(不得吞掉相邻旗标)\n`,
    )
    process.exit(2)
  }
  return tok
}

function parseCliArgs(argv: readonly string[]): CliArgs {
  const args: CliArgs = {
    plain: false,
    strict: false,
    forceAlert: false,
    dryRun: false,
    probe: false,
    probeDeliver: false,
    probeChannel: null,
    help: false,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    switch (token) {
      case '--plain':
        args.plain = true
        break
      case '--strict':
        args.strict = true
        break
      case '--dry-run':
        args.dryRun = true
        break
      case '--probe':
        args.probe = true
        break
      case '--probe-deliver':
        args.probeDeliver = true
        break
      case '--probe-channel': {
        const v = String(takeOptValue(argv, i, '--probe-channel') || '')
          .trim()
          .toLowerCase()
        if (v !== 'smtp' && v !== 'resend') {
          process.stderr.write(`--probe-channel 只接受 smtp / resend,实得 "${v}"(不猜,直接退 2)\n`)
          process.exit(2)
        }
        args.probeChannel = v
        i += 1
        break
      }
      case '--help':
      case '-h':
        args.help = true
        break
      case '--to':
        args.to = takeOptValue(argv, i, '--to')
        i += 1
        break
      case '--subject':
        // 兼容别名(2026-11-30):多个安全哨兵历史上传的是 --subject,而解析器只认
        // --title;未知旗标被静默丢弃后,它们全部落回默认标题「部署失败 — production」。
        // 这是假「部署失败」邮件的根因。别名保留,避免再出现同形事故。
        args.title = takeOptValue(argv, i, '--subject')
        i += 1
        break
      case '--title':
        args.title = takeOptValue(argv, i, '--title')
        i += 1
        break
      case '--severity':
        args.severity = takeOptValue(argv, i, '--severity')
        i += 1
        break
      case '--source':
        args.source = takeOptValue(argv, i, '--source')
        i += 1
        break
      case '--environment':
        args.environment = takeOptValue(argv, i, '--environment')
        i += 1
        break
      case '--stage':
        args.stage = takeOptValue(argv, i, '--stage')
        i += 1
        break
      case '--trigger':
        args.trigger = takeOptValue(argv, i, '--trigger')
        i += 1
        break
      case '--run-url':
        args.runUrl = takeOptValue(argv, i, '--run-url')
        i += 1
        break
      case '--message-file':
        args.messageFile = takeOptValue(argv, i, '--message-file')
        i += 1
        break
      case '--message':
        args.message = takeOptValue(argv, i, '--message')
        i += 1
        break
      case '--env-file':
        args.envFile = takeOptValue(argv, i, '--env-file')
        i += 1
        break
      case '--alert-id':
        args.alertId = takeOptValue(argv, i, '--alert-id')
        i += 1
        break
      case '--dedupe-hours':
        args.dedupeHours = takeOptValue(argv, i, '--dedupe-hours')
        i += 1
        break
      case '--force-alert':
        args.forceAlert = true
        break
      default:
        // 静默丢弃未知旗标会把「传错参数名」伪装成「默认部署失败」——2026-11-30 的
        // 假「部署失败」邮件就是这么来的。不改退出码(兼容既有调用),但必须留痕。
        if (String(argv[i] ?? '').startsWith('--')) {
          process.stderr.write(`未知参数 ${String(argv[i])} 已忽略(检查调用方旗标拼写)\n`)
        }
        break
    }
  }
  return args
}

function normalizeSeverity(raw: string | undefined): Severity {
  if (raw === undefined) return 'critical'
  return (SEVERITIES as readonly string[]).includes(raw) ? (raw as Severity) : 'warning'
}

/**
 * 非部署来源绝不允许出现「部署失败」标题(2026-11-30 立)。
 *
 * 默认标题是「部署失败 — production」,调用方漏传/拼错标题时,安全哨兵的邮件就会
 * 冒充部署失败 —— 这是 2026-11-30 假警报风暴的直接成因。这里按来源兜底:
 * 只有 source 明确属于部署链时才保留「部署失败」字样,其余一律降成中性「系统告警」。
 */
function safeAlertTitle(
  title: string,
  source: string,
  environment: string,
  locale: MailLocale,
): string {
  const looksDeployFailed = /部署失败|deploy\s*failed/i.test(title)
  const fromDeployChain =
    /(^|[\/_.-])(deploy|deployloop|deploy-loop|compose-deploy|prod-bundle-compose|compose)([\/_.-]|$)/i.test(
      source,
    )
  if (!looksDeployFailed || fromDeployChain) return title
  return locale === 'en' ? `System alert — ${environment}` : `系统告警 — ${environment}`
}

/** 极简 dotenv 解析(不引第三方):KEY=VALUE 一行一个,容忍 export 前缀、引号包裹、CRLF */
function parseDotenv(text: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line === '' || line.startsWith('#')) continue
    const body = line.startsWith('export ') ? line.slice('export '.length).trim() : line
    const eq = body.indexOf('=')
    if (eq <= 0) continue
    const key = body.slice(0, eq).trim()
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue
    let value = body.slice(eq + 1).trim()
    if (
      value.length >= 2 &&
      ((value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1)
    }
    out[key] = value
  }
  return out
}

/**
 * 只补缺失项,绝不覆盖进程已有值。CI 未配置的 secret 会以空串注入(SMTP_HOST=""),
 * 空串按"缺失"处理,否则 env-file 补齐通道在 CI 语义下形同虚设。
 */
function fillMissingEnv(
  env: EnvLike,
  fileVars: Readonly<Record<string, string>>,
  keys: readonly string[] = ENV_FILL_KEYS,
): EnvLike {
  const out: Record<string, string | undefined> = { ...env }
  for (const key of keys) {
    const current = out[key]
    if ((current === undefined || current.trim() === '') && fileVars[key] !== undefined) {
      out[key] = fileVars[key]
    }
  }
  return out
}

function splitRecipients(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

/** 收件人三级优先级:显式 --to(即便空串) > 进程 env(含 env-file 补齐后) 的 ALERT_EMAIL_TO */
function resolveTo(explicit: string | undefined, effectiveEnv: EnvLike): string[] {
  return splitRecipients(explicit !== undefined ? explicit : (effectiveEnv.ALERT_EMAIL_TO ?? ''))
}

function maskEmail(email: string): string {
  const at = email.indexOf('@')
  if (at <= 0) return '***'
  return `${email.slice(0, Math.min(2, at))}***${email.slice(at)}`
}

function maskEmails(list: readonly string[]): string[] {
  return list.map(maskEmail)
}

interface MessageParts {
  fileContent?: string
  message?: string
  stage?: string
  trigger?: string
  runUrl?: string
}

/**
 * message 优先级:--message-file 内容 > --message > stage/trigger/run-url 拼装(后者含固定影响说明)
 *
 * ⚠️ 三条来源**一律过闸门**:本脚本是 §5e 规定的运维到人唯一发信出口,而它的调用方
 * 递进来的多是自由文本 —— `check-credential-health.mjs` 把各检查项 `detail`(含自家接口
 * 响应体前 60 字符、GitHub run 字段、git 异常原文)拼成 message,`ihui-deploy.ps1` 递
 * `$_` 异常文本,alert-bridge 递 Alertmanager 的 `annotations.description`。
 * 闸门只放在 `pushAlert` 那个进程内出口上，**盖不到这条脚本通道**，所以在这里再收一道；
 * 函数是幂等的(已净文本二次处理逐字不变)，与调用方自己先归一化不冲突。
 */
function composeMessage(parts: MessageParts): string {
  if (parts.fileContent !== undefined) return sanitizeAlertMessage(parts.fileContent)
  if (parts.message !== undefined) return sanitizeAlertMessage(parts.message)
  return sanitizeAlertMessage(
    [
      parts.stage ? `失败阶段:${parts.stage}` : '',
      parts.trigger ? `触发人:${parts.trigger}` : '',
      parts.runUrl ? `构建日志:${parts.runUrl}` : '',
      '影响:该次部署未生效,线上仍由原环境承载流量,请尽快排查修复后重新部署。',
    ]
      .filter(Boolean)
      .join('\n'),
  )
}

/**
 * SMTP 通道 From 构造:显示名**恒为品牌名**,地址段必须等于登录账号。
 *
 * 两条约束叠在一起:
 * - 经 smtp.qq.com 中继时 From 邮箱段必须等于登录账号,否则被 550 拒 ⇒ 地址段取 SMTP_FROM
 *   里的地址,但它与 SMTP_USER 不一致时回落到 SMTP_USER;
 * - 显示名不接受配置覆盖(2026-11-10):此前 `SMTP_FROM` 里的显示名会被整串采用,而它在
 *   .env / CI secrets / 代码默认里各有一份 ⇒ 同一个品牌在收件箱里长出三种名字。
 *
 * 判据本体已上移到 email-templates 的 `resolveBrandSmtpFrom`(2026-11-10 二次收敛):事务邮件
 * 出口与中继余额通知各自也拼 From,三条腿各写一份必然漂移,故这里只保留参数适配。
 */
function resolveSmtpFrom(smtpFrom: string | undefined, smtpUser: string): string {
  return resolveBrandSmtpFrom(smtpFrom, smtpUser)
}

/** Resend 通道 From:同一品牌显示名,地址段沿用配置(缺省用内置地址)。 */
function resolveResendFrom(effectiveEnv: EnvLike): string {
  const configured = (effectiveEnv.RESEND_FROM ?? '').trim()
  return configured === '' ? DEFAULT_RESEND_FROM : brandResendFrom(configured)
}

interface ChannelPlan {
  smtp: { available: boolean; missing: string[] }
  resend: { available: boolean; missing: string[] }
}

function planChannels(input: {
  host: string
  user: string
  pass: string
  toCount: number
  resendKey: string
}): ChannelPlan {
  const smtpMissing: string[] = []
  if (!input.host) smtpMissing.push('SMTP_HOST')
  if (!input.user) smtpMissing.push('SMTP_USER')
  if (!input.pass) smtpMissing.push('SMTP_PASS')
  const resendMissing: string[] = []
  if (!input.resendKey) resendMissing.push('RESEND_API_KEY')
  if (input.toCount === 0) {
    smtpMissing.push('ALERT_EMAIL_TO/--to')
    resendMissing.push('ALERT_EMAIL_TO/--to')
  }
  return {
    smtp: { available: smtpMissing.length === 0, missing: smtpMissing },
    resend: { available: resendMissing.length === 0, missing: resendMissing },
  }
}

interface AlertRenderInput {
  severity: Severity
  source: string
  title: string
  message: string
  plain: boolean
  time: string
  /** 收件人语言:zh = 中文(国内邮箱),en = 英文(海外邮箱)。缺省 zh(主语言)。 */
  locale?: MailLocale
}

function renderAlertEmail(input: AlertRenderInput): RenderedMail {
  if (input.plain) {
    const html = `<div style="font-family:'HarmonyOS Sans SC UI','HarmonyOS Sans SC','PingFang SC','Microsoft YaHei',sans-serif;font-size:15px;">${escapeHtml(input.message).split(/\r?\n/).join('<br>')}</div>`
    // 纯文本降级档不引用任何 cid ⇒ 附件必须为空。挂上去就是给收件人塞两个多余的下载附件。
    return { subject: input.title, html, text: input.message, attachments: [], downgraded: [] }
  }
  const r = renderSystemAlertEmail({
    severity: input.severity,
    source: input.source,
    time: input.time,
    title: input.title,
    message: input.message,
    locale: input.locale ?? 'zh',
  })
  // 内嵌图片落位:Logo/二维码随正文一起到达收件端,才不受"远程图片拦截"影响
  const prepared = finalizeEmailHtml(r.html)
  return {
    subject: r.subject,
    html: prepared.html,
    text: r.text,
    attachments: prepared.attachments,
    downgraded: prepared.downgraded,
  }
}

/**
 * 按收件人域名分组:国内主流邮箱 → zh,其余 → en。
 *
 * 判据本体已上移到 email-templates 的 `groupRecipientsByLocale`(2026-11-10 二次收敛):
 * 运行期告警通知服务(ops-watch / relay 规则 / 威胁告警)同样要按收件人语言分流,
 * 两处各写一份必然在改域名表时漂开。本地只保留类型别名与转出,便于脚本测试直接 import。
 */
type RecipientGroup = MailRecipientGroup

interface MailPayload {
  from: string
  to: string
  subject: string
  html: string
  text: string
  attachments: InlineImageAttachment[]
}

interface SmtpSendOpts {
  host: string
  port: number
  secure: boolean
  user: string
  pass: string
}

type SmtpSendFn = (opts: SmtpSendOpts, mail: MailPayload) => Promise<void>

/**
 * 零投递的通道活性核验:只做连接 + 认证握手,不进入 MAIL FROM/RCPT/DATA。
 * 与 SmtpSendFn 分开是因为它们的**后果**不同 —— 一个会占收件人,一个不会。
 */
type SmtpVerifyFn = (opts: SmtpSendOpts) => Promise<void>

interface FetchResponseLike {
  ok: boolean
  status: number
  text: () => Promise<string>
}

interface FetchInitLike {
  method: 'POST'
  headers: Record<string, string>
  body: string
  /** 单次请求超时(AbortSignal.timeout);测试替身可忽略 */
  signal?: AbortSignal
}

type FetchLike = (url: string, init: FetchInitLike) => Promise<FetchResponseLike>

interface SendConfig {
  to: string[]
  smtp: {
    host: string
    port: number
    user: string
    pass: string
    from: string
    available: boolean
    missing: string[]
  }
  resend: { apiKey: string; from: string; available: boolean; missing: string[] }
}

interface RenderedMail {
  subject: string
  html: string
  text: string
  /** 内嵌图片附件;纯文本降级档恒为空(HTML 里没有 cid,挂了就成多余的下载附件) */
  attachments: InlineImageAttachment[]
  /** 资产缺席、已退回公网外链的 cid;空 = 两图都以内嵌形式送出 */
  downgraded: string[]
}

interface DispatchResult {
  ok: boolean
  channel: 'smtp' | 'resend' | null
  reasons: string[]
}

/**
 * 传输顺序:SMTP(齐备即首选)→ 不可用或抛错则回落 Resend。
 * Resend 是 REST 直连,不 import packages/ 的运行时服务(那条路带 DB 审计)。
 */
async function dispatchMail(
  cfg: SendConfig,
  mail: RenderedMail,
  deps: { sendSmtp: SmtpSendFn; fetchResend: FetchLike; sleep?: (ms: number) => Promise<void> },
  only: 'smtp' | 'resend' | null = null,
): Promise<DispatchResult> {
  const reasons: string[] = []
  // 归一化一次:本脚本是 CLI 入口,mail 也可能由尚未跟进新契约的调用方构造。
  // 缺 attachments 只能是"没图",绝不能变成 TypeError 把最后一条到人通道打死(§5e)。
  const images: InlineImageAttachment[] = mail.attachments ?? []
  if (cfg.smtp.available && only !== 'resend') {
    try {
      await deps.sendSmtp(
        {
          host: cfg.smtp.host,
          port: cfg.smtp.port,
          secure: cfg.smtp.port === 465,
          user: cfg.smtp.user,
          pass: cfg.smtp.pass,
        },
        {
          from: cfg.smtp.from,
          to: cfg.to.join(','),
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
          // InlineImageAttachment 的字段名(cid/filename/content/contentType)
          // 与 nodemailer 的附件契约逐字同形 ⇒ 直接透传,不做二次映射
          attachments: images,
        },
      )
      return { ok: true, channel: 'smtp', reasons }
    } catch (e) {
      reasons.push(`SMTP 发送失败,回落 Resend: ${errorMessage(e)}`)
    }
  } else {
    reasons.push(`SMTP 通道不可用(缺 ${cfg.smtp.missing.join('、')})`)
  }
  if (cfg.resend.available && only !== 'smtp') {
    // 2026-12-26 两次告警投递因 `Resend 请求失败: fetch failed` 丢失(链路本身完好:
    // 域名 verified、密钥只读接口 200)。网络级瞬时错误必须重试,不能让单次抖动
    // 直接把唯一到人通道判死;HTTP 非 2xx 是确定性拒绝,不重试。
    // 每次尝试带独立超时(与 email-service 的 10s 口径同源),退避 400ms/1200ms。
    for (let attempt = 1; attempt <= RESEND_FETCH_MAX_ATTEMPTS; attempt++) {
      try {
        const res = await deps.fetchResend(RESEND_ENDPOINT, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.resend.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: cfg.resend.from,
            to: [...cfg.to],
            subject: mail.subject,
            html: mail.html,
            text: mail.text,
            // Resend 的内嵌图:content 是 base64 文本,content_id 对应 src="cid:..."
            // (与 nodemailer 的 cid 同义异名)。空数组不带这个键,免得无谓触发附件校验。
            ...(images.length > 0
              ? {
                  attachments: images.map((a) => ({
                    filename: a.filename,
                    content: a.content.toString('base64'),
                    content_id: a.cid,
                    content_type: a.contentType,
                  })),
                }
              : {}),
          }),
          signal: AbortSignal.timeout(RESEND_FETCH_TIMEOUT_MS),
        })
        if (res.ok) return { ok: true, channel: 'resend', reasons }
        const body = await res.text().catch(() => '')
        reasons.push(`Resend HTTP ${res.status}${body ? `: ${body.slice(0, 200)}` : ''}`)
        break
      } catch (e) {
        if (attempt < RESEND_FETCH_MAX_ATTEMPTS) {
          await (deps.sleep ?? defaultSleep)(RESEND_FETCH_RETRY_DELAYS_MS[attempt - 1] ?? 0)
          continue
        }
        reasons.push(`Resend 请求失败: ${errorMessage(e)}(已尝试 ${attempt} 次)`)
      }
    }
  } else {
    reasons.push(`Resend 通道不可用(缺 ${cfg.resend.missing.join('、')})`)
  }
  return { ok: false, channel: null, reasons }
}

interface RunDeps {
  readTextFile: (p: string) => string
  sendSmtp: SmtpSendFn
  fetchResend: FetchLike
  now: () => string
  /** 去重窗口判定用的机器时刻;与 now()(邮件正文里的中文时间)分开,测试可各自注入。
   *  可选:既有调用方(CI 的 runCore 直调、各测试夹具)不传即按 Date.now() —— 本参数不得
   *  变成"所有旧 caller 都必须改"的破坏性签名。 */
  nowMs?: () => number
  /** 只写状态文件;失败不改变发送结论(告警链路不得因记账失败而少寄一封)。同上可选。 */
  writeStateFile?: (p: string, text: string) => void
  /** 出口占位落点(目录)。默认与去重状态同目录;测试注入临时目录,避免碰生产 state。 */
  alertClaimDir?: string
  /** --probe 的零投递握手出口。可选:只有探针档会用到,不传即按 defaultVerifySmtp。 */
  verifySmtp?: SmtpVerifyFn
}

interface RunOutcome {
  help: boolean
  dryRun: boolean
  strict: boolean
  sent: boolean
  /** 因同标识窗口内已寄而压下:不是失败、不是未配置,退出码恒 0 且必须打印原因 */
  suppressed: boolean
  dedupeWhy: string
  channel: 'smtp' | 'resend' | null
  subject: string
  htmlBytes: number
  toMasked: string[]
  smtp: { available: boolean; missing: string[]; from: string }
  resend: { available: boolean; missing: string[]; from: string }
  reasons: string[]
  warnings: string[]
  htmlHasDispatchBanner: boolean
  /**
   * 本次投递按语言分成几批(zh=国内、en=海外)。dry-run 用它回答"这封信会分几封发" ——
   * 混合收件人是唯一会多发一封的场景,不打印出来就没人知道。
   */
  localeGroups?: { locale: MailLocale; count: number }[]
  /** --probe 档才有;缺省 = 本次不是探针(既有调用方与测试夹具一字不改) */
  probe?: ProbeReport
  /** 已真实发信时交给 AI 总管自动处置的上下文；演练/压制/只记账/探针不转交 */
  alertForward?: {
    title: string
    message: string
    severity: Severity
    source: string
    alertId: string
  }
}

/** 默认 env-file 从脚本自身位置推导(§15 禁硬编码盘符):apps/api/scripts → apps/api/.env */
function defaultEnvFilePath(): string {
  return resolve(dirname(fileURLToPath(import.meta.url)), '..', '.env')
}

function stripBom(text: string): string {
  // PowerShell 5.1 写出的 UTF-8 带 BOM,不去掉会在邮件正文首行冒出乱码
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
}

/* ------------------------------------------------------------------ *
 * 按「告警标识」去重(2026-09-27 立)
 *
 * 为什么在这一层做,而不是各生产者各做一遍:到人通道只有一个出口,而"这件事是否
 * 同一件"的判据一旦有第二份就必然漂移 —— 本仓同一夜已两次实录:部署环的 PowerShell
 * 侧把**整条文案**当签名,而文案里嵌了逐轮 +1 的计数,于是 4h 去重结构上永不命中,
 * 04:29 起每 ~80 秒一封、连续 17 封到人;另一头 cron 巡检会话每次都是新上下文,
 * 票面那句"同一状态 4 小时内只报一次"没有任何持久载体 ⇒ 同一件事每小时复寄。
 *
 * 两条设计约束(不可回退):
 * - **失效方向只能是"多寄一封",绝不能是"吞掉一封"**。状态文件缺失/损坏/时间戳在
 *   未来 ⇒ 一律照寄并打印原因。告警静默的代价远大于重复。
 * - 标识由生产者显式给,且必须与"同一件事"同义。不传 ⇒ 完全不去重 ⇒ 既有调用方
 *   (CI / 部署环 / 守护)行为逐字不变,本参数不可能替别人关掉告警。
 * ------------------------------------------------------------------ */

/** 4 小时 —— 与 §5e 拍板的"同一条告警按身份去重、无总量封顶"口径同值 */
const DEFAULT_DEDUPE_HOURS = 4
const HOUR_MS = 3_600_000

interface DedupeEntry {
  /** 只存时刻,**刻意不存标题/正文摘要**:状态文件会留在盘上,而告警文案可能带路径、账号、
   *  主机名这类不该二次落盘的东西,去重判定只需要 id + 时间。 */
  ts: number
  /**
   * 本键写入时「本次调用」的判定窗口毫秒数(可选:旧状态文件没有此字段)。
   * 为什么必须带:全仓生产者共用同一份 notify-dedupe-state.json,而各自 --dedupe-hours 不同
   * (默认 4h / relay-account-keepalive 24h / …)。pruneDedupeState 若按「本次调用窗口」逐出
   * 所有键,一次 4h 调用就会删掉 24h 生产者仍在 8h~48h 窗口内的键 ⇒ 跨生产者窗口互相踩、
   * 去重静默失效、每轮照寄。窗口记在键自己身上,逐出时各按各的窗口算,互不干扰。
   * 可选 = 兼容旧键(无 winMs)⇒ pruneDedupeState 回退到本次 windowMs,行为向后兼容。
   */
  winMs?: number
}
type DedupeState = Record<string, DedupeEntry>

interface DedupeProbe {
  alertId: string | undefined
  force: boolean
  windowMs: number
  nowMs: number
  prevMs: number | null
}

interface DedupeDecision {
  action: 'send' | 'suppress'
  why: string
  hoursSince: number | null
}

/** 纯函数:所有分支都只吃构造好的数,不碰文件也不碰时钟 ⇒ 每一支都能被单测点名 */
function decideDedupe(p: DedupeProbe): DedupeDecision {
  const id = (p.alertId ?? '').trim()
  if (id === '')
    return { action: 'send', why: '未给 --alert-id,按既有行为不去重', hoursSince: null }
  if (p.force) return { action: 'send', why: '--force-alert 显式放行', hoursSince: null }
  if (p.windowMs <= 0)
    return { action: 'send', why: '去重窗口已关闭(--dedupe-hours 0)', hoursSince: null }
  if (p.prevMs === null) return { action: 'send', why: `标识 ${id} 首次出现`, hoursSince: null }
  const elapsed = p.nowMs - p.prevMs
  if (elapsed < 0) {
    // 时间戳在本次之后 = 机器时钟回拨过 / 状态文件来自更快的另一台机。宁可重寄。
    return { action: 'send', why: '状态时间戳晚于本次(时钟回拨?),按未寄处理', hoursSince: null }
  }
  const hoursSince = Math.round((elapsed / HOUR_MS) * 10) / 10
  if (elapsed < p.windowMs) {
    return {
      action: 'suppress',
      why: `标识 ${id} 已在 ${hoursSince}h 前寄出(窗口 ${Math.round(p.windowMs / HOUR_MS)}h),本轮未寄`,
      hoursSince,
    }
  }
  return { action: 'send', why: `标识 ${id} 距上次已 ${hoursSince}h,超过窗口`, hoursSince }
}

/**
 * 逐出老条目:**每个键按它自己写入时的窗口** ×2 判定,免得状态文件只增不减。
 * 为什么不能按「本次调用窗口」一刀切:状态文件被所有生产者共用,一次 4h 调用若把全部键
 * 都按 4h×2=8h 逐出,会删掉 24h 生产者仍在窗口内(8h~48h)的键 ⇒ 它下一轮又变"首次出现"
 * ⇒ 去重静默失效、每轮照寄。键自带 winMs 时各按各的窗口;旧键无 winMs 回退本次 windowMs
 * (向后兼容),既不误删别人,也不改变历史行为。判据(decideDedupe)仍只看本次 windowMs,不动。
 */
function pruneDedupeState(state: DedupeState, nowMs: number, windowMs: number): DedupeState {
  const out: DedupeState = {}
  for (const [k, v] of Object.entries(state)) {
    const keepMs = (typeof v?.winMs === 'number' && v.winMs > 0 ? v.winMs : windowMs) * 2
    if (typeof v?.ts === 'number' && nowMs - v.ts <= keepMs) out[k] = v
  }
  return out
}

/** 状态文件与 .env 同层推导(§15 禁硬编码盘符):apps/api/scripts → 仓库根 .ihui-agent/state/。
 *  ⚠️ 层级是实测过的:scripts →(1)apps/api →(2)apps →(3)仓库根。少写一层不会报错,
 *  只会让 readFileSync 恒 ENOENT ⇒ prevMs 恒 null ⇒ **去重静默失效、每轮照寄** ——
 *  与本仓"造好没装车"那一族同型,故由测试里"路径必须以 <根>\.ihui-agent\state\ 结尾且不在 apps 下"钉住。 */
/**
 * 投递台账的落点(§5e-3,2026-10-18 立)。
 *
 * 为什么记在**这个文件**而不是各生产者里:发信到人只有这一个出口(AGENTS §5e,守门 81 硬拦自拼
 * SMTP),而生产者有 20 多处(scripts/、deploy/win/*.ps1、monitoring 桥、CI、ai-service)。
 * 记在出口上,**本机这一路**就不再依赖"每个生产者记得写"了(今天 18 封同一件事之所以
 * "没人看得见",根子就是量的器物只读了其中一个生产者的日志)。两条如实边界,别把这句说成
 * "全世界都有账":① CI 跑在 GitHub 临时 runner 上,行写在那份 checkout 的 .ihui-agent/state/ 里、
 * 随 run 销毁 ⇒ 本机量不到 CI 寄的那几封;② 各生产者**自己窗口压住**的轮次根本走不到这里,
 * 所以 disposition=suppressed 只反映出口这一层的 --alert-id 窗口,不是全链路。
 * 两条都登记在 scripts/data/alert-mail-faces.json 与 AGENTS §5e-3 的补登行里。
 */
function defaultMailSendLedgerPath(): string {
  // 沙箱/演练可把台账指到临时目录(IHUI_MAIL_SEND_LEDGER);默认(生产)落点不变。
  // 不设置 = 与既有行为逐字相同,各调用方(CI / 部署环 / bridge / guardian)无需改动。
  const override = String(process.env.IHUI_MAIL_SEND_LEDGER || '').trim()
  if (override) return resolve(override)
  return resolve(
    dirname(fileURLToPath(import.meta.url)),
    '..',
    '..',
    '..',
    '.ihui-agent',
    'state',
    'mail-send-ledger.jsonl',
  )
}

/** 台账一行(schema 2)。键名全 ASCII;正文、地址原文、env 一律不进。 */
interface MailLedgerRow {
  at: string
  schema: 2
  source: string
  subject: string
  alertId: string
  disposition: 'delivered' | 'suppressed' | 'failed' | 'probe'
  channel: string | null
  to: string
  strict: boolean
  why?: string
}

/**
 * 从一次 runCore 结论 + 调用参数造台账行(纯函数,镜像测试直接钉形状)。
 * 返回 null = 这一趟**没有任何投递动作**(help / dry-run / 零投递探针)⇒ 不写行,
 * 否则一次演练会被发信量数成一封。
 */
function buildMailLedgerRow(
  o: RunOutcome,
  args: ReturnType<typeof parseCliArgs>,
  nowMs: number,
): MailLedgerRow | null {
  if (o.help || o.dryRun) return null
  let disposition: MailLedgerRow['disposition']
  if (o.probe) {
    if (!o.probe.delivered) return null
    disposition = 'probe'
  } else if (o.suppressed) disposition = 'suppressed'
  else if (o.sent) disposition = 'delivered'
  else disposition = 'failed'
  const row: MailLedgerRow = {
    at: new Date(nowMs).toISOString(),
    schema: 2,
    source: args.source || DEFAULT_SOURCE,
    subject: o.subject || '(无 subject)',
    alertId: (args.alertId ?? '').trim(),
    disposition,
    channel: o.channel ?? null,
    to: (o.toMasked ?? []).join(','),
    strict: args.strict,
  }
  if (disposition === 'failed') row.why = (o.reasons ?? []).join(' / ').slice(0, 160)
  else if (disposition === 'suppressed') row.why = o.dedupeWhy ?? ''
  return row
}

/** 写一行台账。写不进**不改变发信结果**,但必须把原因交回调用方报名 —— 静默丢账就是又一格安静。 */
function recordMailAttempt(
  o: RunOutcome,
  argv: readonly string[],
  nowMs: number,
  file: string = defaultMailSendLedgerPath(),
): string | null {
  try {
    const row = buildMailLedgerRow(o, parseCliArgs(argv), nowMs)
    if (!row) return null
    mkdirSync(dirname(file), { recursive: true })
    appendFileSync(file, `${JSON.stringify(row)}\n`, 'utf8')
    return null
  } catch (e) {
    return `投递台账写入失败(不影响本次发信,但发信量会少这一条): ${errorMessage(e)}`
  }
}

function defaultDedupeStatePath(): string {
  return resolve(
    dirname(fileURLToPath(import.meta.url)),
    '..',
    '..',
    '..',
    '.ihui-agent',
    'state',
    'notify-dedupe-state.json',
  )
}

/**
 * 从**追加型发信台账**回读同一 alertId 的最近一次成功投递时刻(2026-12-13 立)。
 *
 * 为什么不能只信 notify-dedupe-state.json:它是「整文件读-改-写」,而同一时刻有
 * relay-keepalive 等多个生产者各写各的键,后写者拿的是自己开始时的旧快照 ⇒ 会把
 * 别人刚写进去的 ts 覆盖回去。实测 scheduler-health-breach 的键停在
 * 2026-12-12T00:44Z,但台账里 24h 有 37 封 delivered —— 状态文件 mtime 一直在动,
 * 键却一直是旧的,于是每 10 分钟重寄一封。
 *
 * 台账是 append-only,不会被别的生产者覆盖;这里只读最后 8000 行,倒序找同
 * alertId 的 delivered 行。读不到/坏了就返回 null,交回原有状态判定(宁可重寄,
 * 绝不因为读账失败而吞信)。
 */
function lastDeliveredMsFromLedger(
  alertId: string,
  file: string = defaultMailSendLedgerPath(),
): number | null {
  const id = alertId.trim()
  if (!id) return null
  try {
    const lines = readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean)
    for (let i = lines.length - 1; i >= Math.max(0, lines.length - 8000); i -= 1) {
      let row: Partial<MailLedgerRow>
      const line = lines[i]
      // noUncheckedIndexedAccess 下 lines[i] 是 string | undefined;
      // 上面的 for 已把 i 限在 [0, len-1] 内,这里只是让类型看得见同一件事。
      if (line === undefined) continue
      try {
        row = JSON.parse(line) as Partial<MailLedgerRow>
      } catch {
        continue
      }
      if (row.alertId !== id || row.disposition !== 'delivered') continue
      const ms = Date.parse(String(row.at ?? ''))
      if (Number.isFinite(ms)) return ms
    }
    return null
  } catch {
    return null
  }
}

/** 占位落点:与去重状态同目录;alertId 可能含任意字符 ⇒ 安全化 + 8 位哈希防碰撞。 */
function alertClaimPath(alertId: string, baseDir?: string): string {
  const safe =
    alertId
      .replace(/[^A-Za-z0-9._-]+/g, '_')
      .replace(/^\.+/, '_')
      .slice(0, 48) || 'id'
  const tag = createHash('sha256').update(alertId).digest('hex').slice(0, 8)
  return resolve(baseDir ?? dirname(defaultDedupeStatePath()), `notify-claim-${safe}-${tag}.lock`)
}

function isPidAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return (e as NodeJS.ErrnoException)?.code === 'EPERM'
  }
}

interface AlertClaimSnapshot {
  pid: number
  token: string
  mtimeMs: number
}

function readAlertClaimSnapshot(p: string): AlertClaimSnapshot | null {
  try {
    const text = readFileSync(p, 'utf8')
    const pid = Number(/^pid=(\d+)$/m.exec(text)?.[1] ?? 0)
    const token = /^token=(.+)$/m.exec(text)?.[1]?.trim() ?? ''
    let mtimeMs = 0
    try {
      mtimeMs = statSync(p).mtimeMs
    } catch {
      /* 内容读到了却 stat 不到:按最旧处理,由 TTL 兜底 */
    }
    return { pid, token, mtimeMs }
  } catch {
    return null
  }
}

/**
 * 按 alertId 原子占位。成功返回 release();失败返回 why(调用方按 suppressed 处理,不寄)。
 * 死 pid / 超 TTL 的残留走唯一墓碑名再 unlink,两个回收者不会互删对方刚建的新占位。
 * 锁面故障(非 EEXIST)退回 fail-open:邮件投递优先于去重,但会把退化原因带进 warnings。
 */
function claimAlertId(
  alertId: string,
  nowMs: number,
  baseDir?: string,
): { ok: true; release: () => void; degraded?: string } | { ok: false; why: string } {
  let p: string
  try {
    p = alertClaimPath(alertId, baseDir)
    mkdirSync(dirname(p), { recursive: true })
  } catch (e) {
    return {
      ok: true,
      release: () => {},
      degraded: `alertId 占位不可用(${errorMessage(e)})⇒ 本轮退回仅窗口去重`,
    }
  }
  const token = `${process.pid}-${nowMs.toString(36)}-${randomBytes(4).toString('hex')}`
  for (let attempt = 0; attempt < ALERT_CLAIM_MAX_ATTEMPTS; attempt += 1) {
    let fd: number | null = null
    try {
      fd = openSync(p, 'wx')
      writeFileSync(
        fd,
        `pid=${process.pid}\ntoken=${token}\nat=${new Date(nowMs).toISOString()}\n`,
        'utf8',
      )
      closeSync(fd)
      fd = null
      return {
        ok: true,
        release: () => {
          try {
            const lines = readFileSync(p, 'utf8').split(/\r?\n/)
            if (!lines.includes(`pid=${process.pid}`) || !lines.includes(`token=${token}`)) return
            unlinkSync(p)
          } catch {
            /* 已不在 / 已易主 ⇒ 放手,绝不删别人的占位 */
          }
        },
      }
    } catch (e) {
      if (fd !== null) {
        try {
          closeSync(fd)
        } catch {
          /* 关不掉也要删自己刚建的那份 */
        }
        try {
          unlinkSync(p)
        } catch {
          /* 已被别人回收 ⇒ 交给下一轮 */
        }
      }
      const code = (e as NodeJS.ErrnoException)?.code
      if (code !== 'EEXIST') {
        return {
          ok: true,
          release: () => {},
          degraded: `alertId 占位不可用(${code})⇒ 本轮退回仅窗口去重`,
        }
      }
      const snap = readAlertClaimSnapshot(p)
      if (snap && snap.pid === 0 && nowMs - snap.mtimeMs < ALERT_CLAIM_TTL_MS) {
        return { ok: false, why: '同一 alertId 的占位正在初始化(pid 尚未落盘)⇒ 本轮不寄' }
      }
      if (
        snap &&
        snap.pid > 0 &&
        isPidAlive(snap.pid) &&
        nowMs - snap.mtimeMs < ALERT_CLAIM_TTL_MS
      ) {
        return {
          ok: false,
          why: `同一 alertId 正由另一场派发投递(pid=${snap.pid},占位 ${Math.round((nowMs - snap.mtimeMs) / 1000)}s)⇒ 本轮不寄`,
        }
      }
      const tomb = `${p}.dead.${process.pid}.${nowMs.toString(36)}.${randomBytes(4).toString('hex')}`
      try {
        renameSync(p, tomb)
        const moved = readAlertClaimSnapshot(tomb)
        if (!moved || (snap && (moved.token !== snap.token || moved.pid !== snap.pid))) {
          if (!existsSync(p)) renameSync(tomb, p)
          continue
        }
        unlinkSync(tomb)
      } catch {
        continue
      }
    }
  }
  return {
    ok: false,
    why: `同一 alertId 的占位连续竞态(${ALERT_CLAIM_MAX_ATTEMPTS} 次)⇒ 本轮不寄,交下一轮`,
  }
}

/** 解析不出 = 空状态,但必须把原因带回调用方打印(不得静默当成"没寄过") */
function parseDedupeState(text: string): { state: DedupeState; problem: string | null } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (e) {
    return {
      state: {},
      problem: `状态文件不是合法 JSON(${errorMessage(e)}),本轮按未寄出处理(宁可重寄)`,
    }
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return { state: {}, problem: '状态文件顶层不是对象,本轮按未寄出处理(宁可重寄)' }
  }
  const state: DedupeState = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const e = v as Partial<DedupeEntry> | null
    if (e && typeof e.ts === 'number' && Number.isFinite(e.ts)) {
      // 必须把键自带的 winMs 一起带回:否则重读后 pruneDedupeState 看不到别的生产者的窗口,
      // 又会把所有键按「本次窗口」逐出 ⇒ 跨生产者窗口互相踩的老问题原样复发(写盘带 winMs
      // 就等于白写)。旧键没有 winMs(可选字段)就保持不带,逐出时回退到本次 windowMs。
      const entry: DedupeEntry = { ts: e.ts }
      if (typeof e.winMs === 'number' && Number.isFinite(e.winMs) && e.winMs > 0) {
        entry.winMs = e.winMs
      }
      state[k] = entry
    }
  }
  return { state, problem: null }
}

function resolveWindowMs(raw: string | undefined): number {
  if (raw === undefined) return DEFAULT_DEDUPE_HOURS * HOUR_MS
  const n = Number.parseFloat(raw)
  if (!Number.isFinite(n) || n < 0) return DEFAULT_DEDUPE_HOURS * HOUR_MS
  return Math.floor(n * HOUR_MS)
}

interface ResolvedChannels {
  effective: EnvLike
  to: string[]
  cfg: SendConfig
}

/**
 * 通道配置解析的**唯一**出口:env-file 补齐 → 收件人优先级 → planChannels → SendConfig。
 *
 * 为什么要抽出来:`--probe` 与正式发信必须读同一份配置、走同一套优先级、同一条
 * "空串按缺失处理"的规矩。两处各解析一遍必然漂开,而漂开的表现不是报错 ——
 * 是"探针绿而真发信红"(或反过来),两种都比没有探针更坏(AGENTS §5e「失败必须响」)。
 *
 * `warnings` 由调用方传入并就地追加,不返回新数组:让"读不到 env-file"这类告警
 * 仍按调用方的顺序出现在同一条输出流里(既有 --message-file 告警就是这个位置)。
 */
function resolveChannels(
  args: CliArgs,
  env: EnvLike,
  readTextFile: (p: string) => string,
  warnings: string[],
): ResolvedChannels {
  let fileVars: Record<string, string> = {}
  const envFilePath = args.envFile || defaultEnvFilePath()
  try {
    fileVars = parseDotenv(readTextFile(envFilePath))
  } catch (e) {
    // 默认路径缺失是常态(干净 checkout / CI 只有进程 env),不值得噪音;显式传了却读不到必须说
    if (args.envFile !== undefined) {
      warnings.push(`--env-file 读取失败,仅用进程环境变量: ${errorMessage(e)}`)
    }
  }
  const effective = fillMissingEnv(env, fileVars)
  const to = resolveTo(args.to, effective)
  const host = (effective.SMTP_HOST ?? '').trim()
  const user = (effective.SMTP_USER ?? '').trim()
  // pass 不 trim:授权码/口令可能含首尾空白
  const pass = effective.SMTP_PASS ?? ''
  const port = Number.parseInt(effective.SMTP_PORT ?? '', 10) || 465
  const resendKey = (effective.RESEND_API_KEY ?? '').trim()
  const plan = planChannels({ host, user, pass, toCount: to.length, resendKey })
  return {
    effective,
    to,
    cfg: {
      to,
      smtp: {
        host,
        port,
        user,
        pass,
        from: resolveSmtpFrom(effective.SMTP_FROM, user),
        available: plan.smtp.available,
        missing: plan.smtp.missing,
      },
      resend: {
        apiKey: resendKey,
        from: resolveResendFrom(effective),
        available: plan.resend.available,
        missing: plan.resend.missing,
      },
    },
  }
}

type ProbeVerdict = 'ok' | 'fail' | 'unconfigured' | 'undetermined'

interface ChannelProbe {
  channel: 'smtp' | 'resend'
  verdict: ProbeVerdict
  why: string
}

interface ProbeReport {
  /** 只有 --probe-deliver 才会真投递;默认档恒 false(零投递) */
  delivered: boolean
  channels: ChannelProbe[]
  /** 0=至少一条确证可用 / 1=有确证失败 / 2=一条都没确证过(未判定,不得读成"通道坏了") */
  rc: 0 | 1 | 2
}

/**
 * 报错原文里可能带着账号与授权码(nodemailer 的 535 行会回显登录名),而本脚本的
 * 输出会进部署日志与告警台账 —— 一律先遮再打印(§5d「任何输出不得回显密钥值」)。
 */
function redactSecrets(text: string, secrets: readonly string[]): string {
  let out = text
  for (const s of secrets) {
    if (s.length >= 3) out = out.split(s).join('***')
  }
  return out
}

/**
 * 通道活性探针。**默认零投递**:SMTP 走连接 + 认证握手后立刻断开,Resend 则如实报
 * "未判定"—— 它是 REST 直发,没有不发消息就能核验的出口,而把"没判"写成"判过了"
 * 是本仓最高频的失效型,所以这一格宁可空着。
 *
 * 它回答的是"通道此刻可用吗";--dry-run 回答的是"配置齐不齐"。齐备的授权码过期、
 * 端口被封、域名被拒,三者都会在 --dry-run 上绿而实际寄不出 —— 而唯一会暴露它们的
 * 时刻,恰好是一次真故障发生、正需要那封信的时候。
 */
async function probeChannels(
  cfg: SendConfig,
  deps: { verifySmtp: SmtpVerifyFn; fetchResend: FetchLike; sendSmtp: SmtpSendFn },
  opts: { deliver: boolean; probeMails: readonly RenderedMail[]; only?: 'smtp' | 'resend' | null },
): Promise<ProbeReport> {
  const channels: ChannelProbe[] = []
  const only = opts.only ?? null
  // 单通道档:没被点名的那条通道**连结论都不出**(不是记 undetermined)——
  // 那样 report.rc 只反映被验的那一条,不会被"另一条本来就验不了"拉成未判定。
  const judgeSmtp = only !== 'resend'
  const judgeResend = only !== 'smtp'

  if (judgeSmtp) {
    if (!cfg.smtp.available) {
      channels.push({
        channel: 'smtp',
        verdict: 'unconfigured',
        why: `缺 ${cfg.smtp.missing.join('、')}(未判定,不是"坏了")`,
      })
    } else {
      try {
        await deps.verifySmtp({
          host: cfg.smtp.host,
          port: cfg.smtp.port,
          secure: cfg.smtp.port === 465,
          user: cfg.smtp.user,
          pass: cfg.smtp.pass,
        })
        channels.push({
          channel: 'smtp',
          verdict: 'ok',
          why: `握手与认证通过(${cfg.smtp.host}:${cfg.smtp.port})`,
        })
      } catch (e) {
        channels.push({
          channel: 'smtp',
          verdict: 'fail',
          why: redactSecrets(errorMessage(e), [cfg.smtp.pass, cfg.smtp.user]),
        })
      }
    }
  }

  if (judgeResend) {
    if (!cfg.resend.available) {
      channels.push({
        channel: 'resend',
        verdict: 'unconfigured',
        why: `缺 ${cfg.resend.missing.join('、')}(未判定,不是"坏了")`,
      })
    } else if (!opts.deliver) {
      channels.push({
        channel: 'resend',
        verdict: 'undetermined',
        why: '该通道没有零投递的核验出口 —— 要确证需 --probe-deliver 真发一封(或 --probe-channel resend 单验这一腿)',
      })
    }
  }

  let delivered = false
  if (opts.deliver) {
    /**
     * 逐语言各发一封(与告警主链路同一分流口径)。
     *
     * 原先固定渲染一封中文探针发给全部收件人 —— 配了海外运维时,他会收到一封
     * 看不懂的中文自测信,和"报警邮件本地化"是同一个洞。任一组投递成功即证明
     * 通道端到端可用(探针的目的是验通道,不是验某一封信)。
     */
    for (const probeMail of opts.probeMails) {
      const r = await dispatchMail(
        cfg,
        probeMail,
        {
          sendSmtp: deps.sendSmtp,
          fetchResend: deps.fetchResend,
        },
        only,
      )
      delivered = delivered || r.ok
      if (r.channel) {
        const prev = channels.findIndex((c) => c.channel === r.channel)
        const why = r.ok ? '真投递成功(--probe-deliver)' : r.reasons.join(' / ') || '投递失败'
        const v: ProbeVerdict = r.ok ? 'ok' : 'fail'
        if (prev >= 0) channels[prev] = { channel: r.channel, verdict: v, why }
        else channels.push({ channel: r.channel, verdict: v, why })
      }
    }
  }

  const rc: 0 | 1 | 2 = delivered
    ? 0
    : opts.deliver
      ? 1
      : channels.some((c) => c.verdict === 'ok')
        ? 0
        : channels.some((c) => c.verdict === 'fail')
          ? 1
          : 2
  return { delivered, channels, rc }
}

async function runCore(argv: readonly string[], env: EnvLike, deps: RunDeps): Promise<RunOutcome> {
  const args = parseCliArgs(argv)
  const warnings: string[] = []
  if (args.help) {
    return {
      help: true,
      dryRun: false,
      strict: args.strict,
      sent: false,
      suppressed: false,
      dedupeWhy: '',
      channel: null,
      subject: '',
      htmlBytes: 0,
      toMasked: [],
      smtp: { available: false, missing: [], from: '' },
      resend: { available: false, missing: [], from: '' },
      reasons: [],
      warnings,
      htmlHasDispatchBanner: false,
    }
  }

  // 通道配置的唯一解析点(与 --probe 共用同一份):见 resolveChannels 的头注。
  const { to, cfg } = resolveChannels(args, env, deps.readTextFile, warnings)

  const severity = normalizeSeverity(args.severity)
  const environment = args.environment || 'production'
  const source = args.source || DEFAULT_SOURCE
  /* 2026-12-01 最后一道标题闸:不依赖调用方是否记得过滤,也不依赖 alert-bridge 是否加载新代码。 */
  const titleForPolicy = args.title ?? defaultAlertTitle(environment, 'zh')
  if (LOG_ONLY_TITLE_RE.test(titleForPolicy)) {
    return {
      help: false,
      dryRun: args.dryRun,
      strict: args.strict,
      sent: false,
      suppressed: true,
      dedupeWhy: '标题属于只记账类(号池摘除/SLO 预算/外锚/通道自测),策略禁止寄信',
      channel: null,
      subject: titleForPolicy,
      htmlBytes: 0,
      toMasked: [],
      smtp: { available: false, missing: [], from: '' },
      resend: { available: false, missing: [], from: '' },
      reasons: ['log-only-title'],
      warnings,
      htmlHasDispatchBanner: false,
    }
  }
  /**
   * 缺省标题**不在这里定**。它是可见文案的一部分,必须与级别前缀同语言——
   * 否则英文收件人会收到 `[CRITICAL] 部署失败 — production`(半中半英)。
   * 逐组渲染时按该组 locale 取 defaultAlertTitle();显式 --title 优先。
   */

  let fileContent: string | undefined
  if (args.messageFile !== undefined) {
    try {
      fileContent = stripBom(deps.readTextFile(args.messageFile))
    } catch (e) {
      warnings.push(`--message-file 读取失败,回落其他消息来源: ${errorMessage(e)}`)
    }
  }
  const message = composeMessage({
    fileContent,
    message: args.message,
    stage: args.stage,
    trigger: args.trigger,
    runUrl: args.runUrl,
  })
  /**
   * 收件人按语言分组(2026-11-10):国内邮箱收中文、海外邮箱收英文,各一封。
   *
   * 空收件人也要有"一组空组",否则 --dry-run 连一封都渲染不出来、连 subject 都看不到 ——
   * 而演练恰恰是配置错时唯一能看的地方。真空收件人的拦截由 planChannels 负责。
   */
  const groups = groupRecipientsByLocale(to)
  if (groups.length === 0) groups.push({ locale: 'zh', to: [] })

  const time = deps.now()
  const renderedByLocale = new Map<MailLocale, RenderedMail>()
  for (const g of groups) {
    renderedByLocale.set(
      g.locale,
      renderAlertEmail({
        severity,
        source,
        title: safeAlertTitle(
          args.title ?? defaultAlertTitle(environment, g.locale),
          source,
          environment,
          g.locale,
        ),
        message,
        plain: args.plain,
        time,
        locale: g.locale,
      }),
    )
  }
  // 主语言 = 第一组(zh 优先):RunOutcome.subject / htmlBytes / 台账都取它
  const primaryGroup = groups[0] as RecipientGroup
  const rendered = renderedByLocale.get(primaryGroup.locale) as RenderedMail
  // 内嵌图缺席必须响:这条链路上唯一能暴露它的时刻,就是有人已经看不到 Logo 了
  if (rendered.downgraded.length > 0) {
    warnings.push(
      `邮件内嵌图片缺席,已退回公网外链(cid=${rendered.downgraded.join(',')};` +
        `缺席文件=${missingInlineImageAssets().join(',') || '未知'})`,
    )
  }

  const base: Omit<RunOutcome, 'sent' | 'channel' | 'reasons' | 'suppressed' | 'dedupeWhy'> = {
    help: false,
    dryRun: args.dryRun,
    strict: args.strict,
    subject: rendered.subject,
    htmlBytes: Buffer.byteLength(rendered.html, 'utf8'),
    toMasked: maskEmails(to),
    smtp: { available: cfg.smtp.available, missing: cfg.smtp.missing, from: cfg.smtp.from },
    resend: { available: cfg.resend.available, missing: cfg.resend.missing, from: cfg.resend.from },
    warnings,
    // 判据 = 品牌刊头(语言无关)。旧判据找 'MECHANICAL',而中文版式里没有这个词 ——
    // 不改就会把一封正常的品牌邮件在 dry-run 里报成"未命中横幅"。
    htmlHasDispatchBanner: rendered.html.includes('IHUI-CORE'),
    localeGroups: groups.map((g) => ({ locale: g.locale, count: g.to.length })),
    alertForward: {
      title: safeAlertTitle(
        args.title ?? defaultAlertTitle(environment, 'zh'),
        source,
        environment,
        'zh',
      ),
      message: sanitizeAlertMessage(message),
      severity,
      source,
      alertId: (args.alertId ?? '').trim(),
    },
  }

  /**
   * --probe 分支:在**任何去重读盘与告警发信之前**返回。
   * 探针不查也不写去重状态 —— 它的身份不是"某条告警",而是"通道今天验过没有";
   * 把它接进同一本台账会让一次探针成功把真告警的窗口顶掉(= 吞掉一封,禁令在头注)。
   */
  if (args.probe) {
    const report = await probeChannels(
      cfg,
      {
        verifySmtp: deps.verifySmtp ?? defaultVerifySmtp,
        sendSmtp: deps.sendSmtp,
        fetchResend: deps.fetchResend,
      },
      {
        deliver: args.probeDeliver,
        only: args.probeChannel,
        probeMails: groups.map((g) =>
          renderAlertEmail({
            severity: 'info',
            source: args.source || 'mail-channel-probe',
            title: PROBE_COPY[g.locale].title,
            message: PROBE_COPY[g.locale].message,
            plain: args.plain,
            time,
            locale: g.locale,
          }),
        ),
      },
    )
    const okChannel = report.channels.find((c) => c.verdict === 'ok')?.channel ?? null
    return {
      ...base,
      probe: report,
      sent: report.rc === 0,
      suppressed: false,
      dedupeWhy: '',
      channel: okChannel,
      reasons: report.channels.map((c) => `${c.channel}=${c.verdict}:${c.why}`),
    }
  }

  // 判定顺序有意在通道探测之后、真正发信之前:读状态是本地动作,不因 SMTP/Resend
  // 坏掉而跳过;而压下(压下发信)必须在任何网络请求之前发生。
  const windowMs = resolveWindowMs(args.dedupeHours)
  const alertId = (args.alertId ?? '').trim()
  const nowMs = (deps.nowMs ?? (() => Date.now()))()
  const writeState = deps.writeStateFile ?? defaultWriteStateFile
  const statePath = defaultDedupeStatePath()
  let prevMs: number | null = null
  let state: DedupeState = {}
  // 状态**总是**先读(只要给了标识):--force-alert 只允许绕过"要不要发"的判定,
  // 不允许让这一次写盘把别的标识条目整块抹掉(那等于替别人清零窗口)。
  if (alertId !== '' && !args.dryRun) {
    try {
      const parsed = parseDedupeState(deps.readTextFile(statePath))
      state = parsed.state
      if (parsed.problem) warnings.push(parsed.problem)
      prevMs = state[alertId]?.ts ?? null
      const ledgerMs = lastDeliveredMsFromLedger(alertId)
      if (ledgerMs !== null && (prevMs === null || ledgerMs > prevMs)) prevMs = ledgerMs
    } catch {
      // 文件不存在 = 这台机第一次走这条路,正常态,不记警告也不报错
      state = {}
      prevMs = null
    }
  }
  const decision = decideDedupe({
    alertId: args.alertId,
    force: args.forceAlert,
    windowMs,
    nowMs,
    prevMs,
  })

  if (args.dryRun) {
    const channel: 'smtp' | 'resend' | null = cfg.smtp.available
      ? 'smtp'
      : cfg.resend.available
        ? 'resend'
        : null
    return {
      ...base,
      sent: false,
      suppressed: false,
      dedupeWhy: alertId === '' ? '未给 --alert-id' : `标识 ${alertId}(dry-run 不查状态、不写状态)`,
      channel,
      reasons: [],
    }
  }
  if (decision.action === 'suppress') {
    // 不发消息、不写状态(状态保持在那一刻,窗口不因压下而顺延)、退出码 0
    return {
      ...base,
      sent: false,
      suppressed: true,
      dedupeWhy: decision.why,
      channel: null,
      reasons: [],
    }
  }
  // 占位在发送前:两个进程都可能刚读到"没寄过",但只有一个能创建这个文件(2026-11-02)。
  // 拿不到 ⇒ 按 suppressed 处理(不是失败:同一 alertId 的另一场正在投递),但 why 必须点名。
  const claim = alertId === '' ? null : claimAlertId(alertId, nowMs, deps.alertClaimDir)
  if (claim && !claim.ok) {
    return {
      ...base,
      sent: false,
      suppressed: true,
      dedupeWhy: claim.why,
      channel: null,
      reasons: [],
    }
  }
  if (claim?.degraded) warnings.push(claim.degraded)
  try {
    // 拿到占位后重读一次状态:先读 → 占位之间可能已经有人寄完并释放了占位。
    if (alertId !== '') {
      try {
        const again = parseDedupeState(deps.readTextFile(statePath))
        state = again.state
        let rePrev = state[alertId]?.ts ?? null
        const ledgerAgain = lastDeliveredMsFromLedger(alertId)
        if (ledgerAgain !== null && (rePrev === null || ledgerAgain > rePrev)) rePrev = ledgerAgain
        const recheck = decideDedupe({
          alertId,
          force: args.forceAlert,
          windowMs,
          nowMs,
          prevMs: rePrev,
        })
        if (recheck.action === 'suppress') {
          return {
            ...base,
            sent: false,
            suppressed: true,
            dedupeWhy: recheck.why,
            channel: null,
            reasons: [],
          }
        }
      } catch {
        /* 文件仍不存在 ⇒ 沿用首读的空状态 */
      }
    }
    // 逐语言组投递:每组一封、每组只发给该语言的收件人。
    // 合并口径:任一组成即 sent=true(告警已到人);但**全部成功才记账** —— 只成功一半时
    // 下一轮仍要能重试那半边,而"多寄一封"永远优于"吞掉一封"(头注的失效方向铁律)。
    let anyOk = false
    let allOk = true
    let firstChannel: 'smtp' | 'resend' | null = null
    const reasons: string[] = []
    for (const g of groups) {
      // 空组也要走一次:通道未配置时 dispatchMail 会逐个点名缺哪个键(ALERT_EMAIL_TO 等),
      // 那几条 reasons 正是"为什么没寄出去"的唯一答案,跳过它等于把原因藏起来。
      const mail = renderedByLocale.get(g.locale) as RenderedMail
      const r = await dispatchMail({ ...cfg, to: g.to }, mail, {
        sendSmtp: deps.sendSmtp,
        fetchResend: deps.fetchResend,
      })
      if (r.ok) {
        anyOk = true
        if (firstChannel === null) firstChannel = r.channel
      } else {
        allOk = false
      }
      // 无论成败都收:成功也可能带"SMTP 失败已回落 Resend"这行说明,
      // 它正是运维判断"通道是否带病工作"的唯一线索,丢掉等于把半故障藏起来。
      for (const why of r.reasons) reasons.push(groups.length > 1 ? `[${g.locale}] ${why}` : why)
    }
    if (allOk && alertId !== '') {
      // 只在真送达后记账:投递失败必须让下一轮重试,否则一次网络抖动换来 4 小时静默
      // 本次 alertId 的 value 带 winMs(=本次窗口):状态文件全仓共用,pruneDedupeState 逐出时
      // 各按各键自己的窗口算,别的生产者(如 24h)才不会被本次 4h 调用误删 ⇒ 去重不互相踩。
      try {
        const next = pruneDedupeState(
          { ...state, [alertId]: { ts: nowMs, winMs: windowMs } },
          nowMs,
          windowMs,
        )
        writeState(statePath, JSON.stringify(next, null, 1))
      } catch (e) {
        warnings.push(`去重状态写入失败(不影响本次发送,但下一轮可能重寄): ${errorMessage(e)}`)
      }
    }
    return {
      ...base,
      sent: anyOk,
      suppressed: false,
      dedupeWhy: decision.why,
      channel: firstChannel,
      reasons,
    }
  } finally {
    claim?.release()
  }
}

/** --strict 才允许非零退出;dry-run/help 只渲染不发送,恒 0 */
function computeExitCode(o: {
  strict: boolean
  sent: boolean
  dryRun: boolean
  help: boolean
}): 0 | 1 {
  return o.strict && !o.sent && !o.dryRun && !o.help ? 1 : 0
}

/**
 * SMTP 传输构造的**唯一**一份。发信与探针必须走同一个连接参数集 —— 两处各写一遍,
 * 迟早出现"探针连上了而真发信连不上"(或反过来),而那种分叉的唯一成因就是参数漂移。
 */
function makeSmtpTransport(opts: SmtpSendOpts): Transporter {
  // `family` 是 nodemailer 9 透给 net.connect 的运行时旋钮,@types/nodemailer@8 没登记它
  // (类型面落后运行时一大版本)。经具名变量 spread 进去,而不是把整包选项 as any。
  const runtimeOnly: { family: 4 } = { family: 4 }
  return nodemailer.createTransport({
    host: opts.host,
    port: opts.port,
    secure: opts.secure,
    auth: opts.pass ? { user: opts.user, pass: opts.pass } : undefined,
    // 2026-10-01 实测:本机到 smtp.qq.com 的 IPv6(2408:8756::/32,587 端口)ENETUNREACH,
    // autoSelectFamily 拿到 AAAA 就先撞死在 v6 上 ⇒ 告警整链静默失败(备份失败无人知晓)。
    // 强制 v4;若未来某台机 v4 不通 v6 通,再把这一格改成环境可配,而不是两头猜。
    ...runtimeOnly,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 10_000,
  })
}

const defaultSendSmtp: SmtpSendFn = async (opts, mail) => {
  const transporter = makeSmtpTransport(opts)
  try {
    await transporter.sendMail(mail)
  } finally {
    transporter.close()
  }
}

/**
 * 零投递的活性核验:握手 + 认证,然后断开。verify() 走完 EHLO/AUTH 全过程,
 * 因此授权码过期、端口被封、账号被拒都在这一格里现形,而**一封信都不产生**。
 */
const defaultVerifySmtp: SmtpVerifyFn = async (opts) => {
  const transporter = makeSmtpTransport(opts)
  try {
    await transporter.verify()
  } finally {
    transporter.close()
  }
}

/**
 * 状态落盘的默认档:.ihui-agent/state/ 可能整目录不存在(新机 / 被清理),先建目录再写
 *
 * 为什么要"rename 失败就退化覆盖写":
 * 本机安全软件(sysdiag 过滤驱动)拦截 rename/unlink,只放行对已存在文件的覆盖写。
 * 原来的实现只有 tmp→rename 一条路,一旦 rename 被拦,状态文件就永远停在旧 mtime,
 * 去重窗口形同不存在 —— 表现为同一个 alert-id 每轮都重发(实测 2026-12-12 21:14 起
 * scheduler-health-breach / evidence-audit-breach 每 10 分钟一封)。
 * 所以:先走原子 rename(正常环境仍保原子性);被拦则退回直接覆盖写(火绒放行),
 * 用"宁可读到半份也不要彻底不写"取舍 —— 半份 JSON 由 parseDedupeState 兜底成空状态,
 * 最坏只是少去重一轮,不会像现在这样永久失效。
 */
function defaultWriteStateFile(p: string, text: string): void {
  mkdirSync(dirname(p), { recursive: true })
  const tmp = `${p}.tmp.${process.pid}.${randomBytes(4).toString('hex')}`
  try {
    writeFileSync(tmp, text, 'utf8')
    renameSync(tmp, p)
  } catch {
    // rename 被安全软件拦:退化为覆盖写(对已存在文件 truncate→写,火绒放行)
    writeFileSync(p, text, 'utf8')
  } finally {
    try {
      if (existsSync(tmp)) unlinkSync(tmp)
    } catch {
      /* 临时件残留不影响状态判定 */
    }
  }
}

const defaultRunDeps: RunDeps = {
  readTextFile: (p) => readFileSync(p, 'utf8'),
  sendSmtp: defaultSendSmtp,
  fetchResend: (url, init) => globalThis.fetch(url, init),
  now: () => new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false }),
  nowMs: () => Date.now(),
  writeStateFile: defaultWriteStateFile,
}

async function main(
  argv: readonly string[] = process.argv.slice(2),
  env: EnvLike = process.env,
): Promise<number> {
  try {
    const outcome = await runCore(argv, env, defaultRunDeps)
    // 台账的唯一记录点放在这里,而不是塞进下面每个终态分支:分支会被人增加,而"少记一支"的表现
    // 形式永远是安静(今天 28 封在量算仪账面上是 MAIL=0,就是这么来的)。
    const ledgerProblem = recordMailAttempt(outcome, argv, Date.now())
    if (ledgerProblem) console.error(`[alert-mail] 警告: ${ledgerProblem}`)
    for (const w of outcome.warnings) console.error(`[alert-mail] 警告: ${w}`)
    if (outcome.help) {
      console.log(HELP_TEXT)
      return 0
    }
    if (outcome.probe) {
      const p = outcome.probe
      for (const c of p.channels) console.log(`[probe] ${c.channel}=${c.verdict} ${c.why}`)
      console.log(
        `[probe] 结论:${
          p.rc === 0
            ? '至少一条通道确证可用'
            : p.rc === 1
              ? '有通道确证不可用'
              : '无法判定(没有一条通道被确证过 —— 这不等于"通道坏了")'
        };${p.delivered ? '本次真投递了一封(占收件人)' : '零投递,未占用收件人'}`,
      )
      return p.rc
    }
    if (outcome.dryRun) {
      console.log(
        `[dry-run] 通道判定 SMTP: ${
          outcome.smtp.available
            ? `可用(优先使用,from=${outcome.smtp.from})`
            : `不可用(缺 ${outcome.smtp.missing.join('、')})`
        }`,
      )
      console.log(
        `[dry-run] 通道判定 Resend: ${
          outcome.resend.available
            ? `可用(回落通道,from=${outcome.resend.from})`
            : `不可用(缺 ${outcome.resend.missing.join('、')})`
        }`,
      )
      console.log(`[dry-run] 收件人: ${outcome.toMasked.join(', ') || '(空)'}`)
      console.log(
        `[dry-run] 语言分组: ${
          (outcome.localeGroups ?? [])
            .map((g) => `${g.locale === 'zh' ? '中文' : '英文'}=${g.count}`)
            .join(' ') || '(无收件人)'
        } ⇒ 共 ${(outcome.localeGroups ?? []).filter((g) => g.count > 0).length} 封`,
      )
      console.log(`[dry-run] subject: ${outcome.subject}`)
      console.log(
        `[dry-run] html 字节数: ${outcome.htmlBytes};机械风横幅关键字命中: ${
          outcome.htmlHasDispatchBanner ? 'yes' : 'no'
        }`,
      )
      return 0
    }
    if (outcome.suppressed) {
      // 压下必须喊出来:静默跳过与"发成功了"在日志上长得一样,而前者会让人以为已到人
      console.log(`[alert-mail] 已按标识去重,本轮未寄 —— ${outcome.dedupeWhy}`)
      // 机器可读处置标记(2026-11-02):退出码不能动(bridge/monitor/credential-health 三条
      // 调用方共用这个出口),调用方只能靠 stdout 区分「压住」与「寄出」;不输出它,
      // 守护就会把一次没寄出的尝试记成已寄出,并拿它给族窗口重新起算。
      console.log(DISPOSITION_SUPPRESSED)
      return 0
    }
    if (outcome.sent) {
      console.log(
        `[alert-mail] 已通过 ${outcome.channel} 通道发送告警邮件(收件人 ${outcome.toMasked.length} 个)${
          outcome.dedupeWhy ? `[${outcome.dedupeWhy}]` : ''
        }`,
      )
      console.log(DISPOSITION_DELIVERED)
      maybeForwardAlertToMaster(outcome)
      return computeExitCode(outcome)
    }
    for (const r of outcome.reasons) announceFailure(r)
    return computeExitCode(outcome)
  } catch (e) {
    announceFailure(`脚本异常: ${errorMessage(e)}`)
    return parseCliArgs(argv).strict ? 2 : 0
  }
}

/** 只有确实寄到人邮箱的告警才交给 AI 总管自动处置；探针/演练/压制/只记账不转交。 */
export function shouldForwardAlertToMaster(outcome: RunOutcome): boolean {
  return Boolean(
    outcome.sent &&
    !outcome.help &&
    !outcome.dryRun &&
    !outcome.suppressed &&
    !outcome.probe &&
    outcome.alertForward,
  )
}

function repoRootFromThisScript(): string {
  return resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
}

/**
 * 把已送达告警排入 AI 总管异步入口：写临时载荷 → 无窗口后台拉起
 * scripts/forward-alert-to-master.mjs → 立即返回。任何失败只提示，绝不改变邮件投递结果。
 */
export function queueMasterAlertForward(
  outcome: RunOutcome,
  opts: {
    queueDir?: string
    scriptPath?: string
    spawnImpl?: typeof spawn
    nowMs?: () => number
  } = {},
): string | null {
  const ctx = outcome.alertForward
  if (!ctx) return null
  const dir =
    opts.queueDir ?? resolve(repoRootFromThisScript(), '.ihui-agent', 'tmp', 'master-alert-forward')
  const scriptPath =
    opts.scriptPath ?? resolve(repoRootFromThisScript(), 'scripts', 'forward-alert-to-master.mjs')
  mkdirSync(dir, { recursive: true })
  const file = resolve(
    dir,
    `alert-${opts.nowMs?.() ?? Date.now()}-${randomBytes(4).toString('hex')}.json`,
  )
  writeFileSync(file, JSON.stringify({ ...ctx, enqueuedAt: new Date().toISOString() }), {
    encoding: 'utf8',
    mode: 0o600,
  })
  const spawnImpl = opts.spawnImpl ?? spawn
  const child = spawnImpl(process.execPath, [scriptPath, '--payload-file', file], {
    cwd: repoRootFromThisScript(),
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
  })
  child.on('error', (e: Error) => {
    console.error(`[alert-mail] 转交 AI 总管进程启动失败(邮件已送达): ${errorMessage(e)}`)
  })
  child.unref()
  return file
}

function maybeForwardAlertToMaster(outcome: RunOutcome): void {
  if (!shouldForwardAlertToMaster(outcome)) return
  // CI 的无头构建机没有本机 AI 总管；正式生产机（Windows 服务/部署环/守护）才转交。
  if (process.env.GITHUB_ACTIONS === 'true' || process.env.IHUI_ALERT_FORWARD === '0') return
  try {
    queueMasterAlertForward(outcome)
  } catch (e) {
    console.error(`[alert-mail] 转交 AI 总管排队失败(邮件已送达，不影响发信): ${errorMessage(e)}`)
  }
}

/**
 * 失败必须响,但**CI 的退出码语义不能变**(通知失败不该把一次成功的部署判成失败)。
 * 两头同时成立的做法是 GitHub 注解:`::warning::` 会出现在 job 摘要与日志顶部,
 * 既不改 exit code,也不会让"没寄出去"这件事只留在滚动的 stderr 里没人看。
 * 非 GH Actions 环境(本机部署环)只打 stderr —— 那边本来就显式带 `--strict`,失败即非零。
 */
function announceFailure(reason: string): void {
  console.error(`[alert-mail] ${reason}`)
  if (process.env.GITHUB_ACTIONS !== 'true') return
  console.log(`::warning file=apps/api/scripts/notify-deploy-failure.ts::告警邮件未送达:${reason}`)
}

// §22d:CLI 直跑与测试 import 双形态隔离,import 本模块不得触发任何网络/文件副作用
const isDirectRun =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  void main().then(
    (code) => {
      process.exitCode = code
    },
    (e: unknown) => {
      console.error(`[alert-mail] 未捕获异常: ${errorMessage(e)}`)
      process.exitCode = 2
    },
  )
}

export const __test__ = {
  parseCliArgs,
  normalizeSeverity,
  safeAlertTitle,
  parseDotenv,
  fillMissingEnv,
  splitRecipients,
  resolveTo,
  maskEmail,
  maskEmails,
  composeMessage,
  resolveSmtpFrom,
  resolveResendFrom,
  planChannels,
  groupRecipientsByLocale,
  renderAlertEmail,
  dispatchMail,
  // 探针三件套必须可被测试直接 import(§22c:镜像不得再抄一份判据 —— 包括"怎么算未判定")
  resolveChannels,
  probeChannels,
  redactSecrets,
  runCore,
  computeExitCode,
  shouldForwardAlertToMaster,
  queueMasterAlertForward,
  defaultEnvFilePath,
  defaultDedupeStatePath,
  // 投递台账(§5e-3):形状与"哪一趟不写行"都必须被镜像钉住,不得只在真发信时顺手验证
  defaultMailSendLedgerPath,
  buildMailLedgerRow,
  recordMailAttempt,
  decideDedupe,
  pruneDedupeState,
  parseDedupeState,
  // 出口占位(2026-11-02):同一 alertId 的跨进程互斥,死 pid 回收与 fail-open 降级必须可被直接钉住
  alertClaimPath,
  claimAlertId,
  readAlertClaimSnapshot,
  resolveWindowMs,
  stripBom,
  ENV_FILL_KEYS,
  DEFAULT_SOURCE,
  DEFAULT_RESEND_FROM,
  RESEND_ENDPOINT,
  HELP_TEXT,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
