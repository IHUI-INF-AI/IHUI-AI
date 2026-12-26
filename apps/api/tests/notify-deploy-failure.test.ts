// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * notify-deploy-failure 品牌告警派发器单测。
 *
 * 铁律:全部走注入的假实现 —— 测试不得真发邮件、不得连库、不得碰网络。
 * §22c/§22d:通过 __test__ 导出直接消费源函数,禁止复制镜像实现。
 */

import { describe, it, expect } from 'vitest'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { __test__ as t } from '../scripts/notify-deploy-failure.js'

interface SmtpCall {
  opts: { host: string; port: number; secure: boolean; user: string; pass: string }
  mail: { from: string; to: string; subject: string; html: string; text: string }
}

interface FetchCall {
  url: string
  init: { method: 'POST'; headers: Record<string, string>; body: string }
}

interface FetchResponseLike {
  ok: boolean
  status: number
  text: () => Promise<string>
}

interface FakeDeps {
  readTextFile: (p: string) => string
  sendSmtp: (o: SmtpCall['opts'], mail: SmtpCall['mail']) => Promise<void>
  fetchResend: (url: string, init: FetchCall['init']) => Promise<FetchResponseLike>
  now: () => string
  nowMs: () => number
  writeStateFile: (p: string, text: string) => void
  /** 出口占位落点:测试一律用临时目录,不得碰仓库 .ihui-agent/state(生产状态面)。 */
  alertClaimDir: string
}

function makeDeps(
  opts: {
    files?: Record<string, string>
    smtpError?: Error
    resendResponse?: { ok: boolean; status: number; body?: string }
    nowMs?: number
    writeError?: Error
  } = {},
): {
  deps: FakeDeps
  smtpCalls: SmtpCall[]
  fetchCalls: FetchCall[]
  writes: Array<{ p: string; text: string }>
} {
  const smtpCalls: SmtpCall[] = []
  const fetchCalls: FetchCall[] = []
  const writes: Array<{ p: string; text: string }> = []
  const deps: FakeDeps = {
    readTextFile: (p) => {
      const c = opts.files?.[p]
      if (c === undefined) throw new Error(`ENOENT: no such file ${p}`)
      return c
    },
    sendSmtp: async (o, mail) => {
      smtpCalls.push({ opts: o, mail })
      if (opts.smtpError) throw opts.smtpError
    },
    fetchResend: async (url, init) => {
      fetchCalls.push({ url, init })
      const ok = opts.resendResponse?.ok ?? true
      const status = opts.resendResponse?.status ?? 200
      const body = opts.resendResponse?.body ?? ''
      return { ok, status, text: async () => body }
    },
    now: () => '2026-09-24 10:00:00',
    nowMs: () => opts.nowMs ?? Date.parse('2026-09-27T06:00:00Z'),
    writeStateFile: (p, text) => {
      if (opts.writeError) throw opts.writeError
      writes.push({ p, text })
    },
    alertClaimDir: mkdtempSync(join(tmpdir(), 'ihui-notify-claim-')),
  }
  return { deps, smtpCalls, fetchCalls, writes }
}

/** 断言"调用确实发生了"并收窄 noUncheckedIndexedAccess 的 undefined */
function must<T>(v: T | undefined, what: string): T {
  if (v === undefined) throw new Error(`${what} 不存在(预期调用未发生)`)
  return v
}

const SMTP_ENV: Record<string, string> = {
  SMTP_HOST: 'smtp.qq.com',
  SMTP_PORT: '465',
  SMTP_USER: 'ihui@qq.com',
  SMTP_PASS: 'auth-code-1',
  ALERT_EMAIL_TO: 'ops@example.com',
}

function fullSmtpCfg(over?: { smtpAvailable?: boolean; smtpMissing?: string[] }) {
  return {
    to: ['a@x.com', 'b@y.com'],
    smtp: {
      host: 'h',
      port: 465,
      user: 'u',
      pass: 'p',
      from: '"智汇AI" <u>',
      available: over?.smtpAvailable ?? true,
      missing: over?.smtpMissing ?? [],
    },
    resend: { apiKey: 'key', from: '智汇AI <IHUI-AI@aizhs.top>', available: true, missing: [] },
  }
}

const MAIL = { subject: 'S', html: '<html>H</html>', text: 'T', attachments: [], downgraded: [] }

describe('parseCliArgs', () => {
  it('解析全部值参数与布尔开关', () => {
    const a = t.parseCliArgs([
      '--to',
      'x@y.z',
      '--title',
      'T',
      '--severity',
      'warning',
      '--source',
      'ihui-deployloop',
      '--environment',
      'staging',
      '--stage',
      's',
      '--trigger',
      'u',
      '--run-url',
      'https://r',
      '--message-file',
      '/tmp/m.txt',
      '--message',
      'mm',
      '--env-file',
      '/tmp/e.env',
      '--plain',
      '--strict',
      '--dry-run',
    ])
    expect(a.to).toBe('x@y.z')
    expect(a.title).toBe('T')
    expect(a.severity).toBe('warning')
    expect(a.source).toBe('ihui-deployloop')
    expect(a.environment).toBe('staging')
    expect(a.stage).toBe('s')
    expect(a.trigger).toBe('u')
    expect(a.runUrl).toBe('https://r')
    expect(a.messageFile).toBe('/tmp/m.txt')
    expect(a.message).toBe('mm')
    expect(a.envFile).toBe('/tmp/e.env')
    expect(a.plain).toBe(true)
    expect(a.strict).toBe(true)
    expect(a.dryRun).toBe(true)
    expect(a.help).toBe(false)
  })

  it('--subject 作为 --title 兼容别名,不再静默落回「部署失败」默认标题', () => {
    const a = t.parseCliArgs(['--subject', '[IHUI 调度] breach — 2 条失效', '--message', 'm'])
    expect(a.title).toBe('[IHUI 调度] breach — 2 条失效')
  })

  it('非部署来源即使标题写成部署失败，也必须降成中性系统告警', () => {
    expect(
      t.safeAlertTitle('部署失败 — production', 'ihui/scheduler-health', 'production', 'zh'),
    ).toBe('系统告警 — production')
    expect(t.safeAlertTitle('部署失败 — production', 'ihui-deployloop', 'production', 'zh')).toBe(
      '部署失败 — production',
    )
    expect(
      t.safeAlertTitle('部署失败 — production', 'prod-bundle-compose', 'production', 'zh'),
    ).toBe('部署失败 — production')
    expect(
      t.safeAlertTitle('部署失败 — production', 'ihui/unknown-alert-source', 'production', 'zh'),
    ).toBe('系统告警 — production')
    expect(
      t.safeAlertTitle('[IHUI 配置面] breach', 'ihui/service-baseline', 'production', 'zh'),
    ).toBe('[IHUI 配置面] breach')
  })

  it('--to 传空串必须记为"显式置空"(压过 env),不是"没传"', () => {
    const a = t.parseCliArgs(['--to', ''])
    expect('to' in a).toBe(true)
    expect(a.to).toBe('')
    expect(t.resolveTo(a.to, { ALERT_EMAIL_TO: 'ops@x.com' })).toEqual([])
  })

  it('--help 与 -h 等价;未知参数被忽略不抛错', () => {
    expect(t.parseCliArgs(['--help']).help).toBe(true)
    expect(t.parseCliArgs(['-h']).help).toBe(true)
    const a = t.parseCliArgs(['--bogus', 'value'])
    expect(a.to).toBeUndefined()
    expect(a.plain).toBe(false)
  })
})

describe('normalizeSeverity', () => {
  it('白名单原样;缺省 critical;白名单外一律 warning', () => {
    expect(t.normalizeSeverity(undefined)).toBe('critical')
    expect(t.normalizeSeverity('info')).toBe('info')
    expect(t.normalizeSeverity('warning')).toBe('warning')
    expect(t.normalizeSeverity('critical')).toBe('critical')
    expect(t.normalizeSeverity('emergency')).toBe('warning')
    expect(t.normalizeSeverity('')).toBe('warning')
  })
})

describe('parseDotenv', () => {
  it('KEY=VALUE / export 前缀 / 引号剥离 / 注释与非法行跳过 / CRLF', () => {
    const map = t.parseDotenv(
      '# comment\r\nKEY=VALUE\nexport SPACE="a b"\nEMPTY=\nQUOTED=\'sq\'\nbad-key=x\nNOEQUALS\nA=b=c\n',
    )
    expect(map).toEqual({ KEY: 'VALUE', SPACE: 'a b', EMPTY: '', QUOTED: 'sq', A: 'b=c' })
  })
})

describe('fillMissingEnv', () => {
  it('绝不覆盖进程已有值;缺失才补;非白名单键不得从文件渗入', () => {
    const merged = t.fillMissingEnv(
      { SMTP_HOST: 'proc.host', DATABASE_URL: 'keep' },
      {
        SMTP_HOST: 'file.host',
        SMTP_USER: 'file.user',
        ALERT_EMAIL_TO: 'file@x.com',
        DATABASE_URL: 'leak',
      },
    )
    expect(merged.SMTP_HOST).toBe('proc.host')
    expect(merged.SMTP_USER).toBe('file.user')
    expect(merged.ALERT_EMAIL_TO).toBe('file@x.com')
    expect(merged.DATABASE_URL).toBe('keep')
  })

  it('CI 未配置 secret 注入空串 → 按缺失处理被 env-file 补齐', () => {
    const merged = t.fillMissingEnv({ SMTP_HOST: '  ' }, { SMTP_HOST: 'file.host' })
    expect(merged.SMTP_HOST).toBe('file.host')
  })
})

describe('resolveTo', () => {
  it('三级优先级:显式 --to > 进程 env > env-file 补齐后的 env(同一 env 面)', () => {
    expect(t.resolveTo('a@x.com, b@y.com ', {})).toEqual(['a@x.com', 'b@y.com'])
    expect(t.resolveTo(undefined, { ALERT_EMAIL_TO: 'ops@x.com,o2@y.com' })).toEqual([
      'ops@x.com',
      'o2@y.com',
    ])
    expect(t.resolveTo(undefined, {})).toEqual([])
  })
})

describe('maskEmail', () => {
  it('本地段只留前 2 字符;无 @ 全遮', () => {
    expect(t.maskEmail('502319984@qq.com')).toBe('50***@qq.com')
    expect(t.maskEmail('ab@x.com')).toBe('ab***@x.com')
    expect(t.maskEmail('nope')).toBe('***')
  })
})

describe('composeMessage', () => {
  it('--message-file > --message > stage 拼装', () => {
    expect(t.composeMessage({ fileContent: 'A', message: 'B', stage: 's' })).toBe('A')
    expect(t.composeMessage({ fileContent: '', message: 'B' })).toBe('')
    expect(t.composeMessage({ message: 'B', stage: 's' })).toBe('B')
  })

  it('stage 拼装保留固定影响说明,省略缺失项', () => {
    const asm = t.composeMessage({ stage: 'job=deploy', runUrl: 'https://r' })
    expect(asm).toContain('失败阶段:job=deploy')
    expect(asm).toContain('构建日志:https://r')
    expect(asm).not.toContain('触发人')
    expect(asm).toContain('影响:该次部署未生效,线上仍由原环境承载流量,请尽快排查修复后重新部署。')
  })
})

describe('resolveSmtpFrom', () => {
  it('SMTP_FROM 未设 → "智汇AI" <SMTP_USER>', () => {
    expect(t.resolveSmtpFrom(undefined, 'bot@qq.com')).toBe('"智汇AI" <bot@qq.com>')
    expect(t.resolveSmtpFrom('   ', 'bot@qq.com')).toBe('"智汇AI" <bot@qq.com>')
  })

  it('<...> 地址段大小写不敏感匹配登录账号 → 地址保留、显示名恒为品牌名', () => {
    // 2026-11-10:显示名不再允许被配置覆盖 —— 它正是收件箱里三种名字的漂移源
    expect(t.resolveSmtpFrom('"自定义" <Bot@QQ.com>', 'bot@qq.com')).toBe('"智汇AI" <Bot@QQ.com>')
  })

  it('裸地址(无显示名可保留)→ 仍走默认带显示名构造,中继同样安全', () => {
    expect(t.resolveSmtpFrom('bot@qq.com', 'bot@qq.com')).toBe('"智汇AI" <bot@qq.com>')
    expect(t.resolveSmtpFrom('<bot@qq.com>', 'bot@qq.com')).toBe('"智汇AI" <bot@qq.com>')
  })

  it('邮箱段不匹配 → 回落登录账号(防 smtp.qq.com 550)', () => {
    expect(t.resolveSmtpFrom('"其他" <other@qq.com>', 'bot@qq.com')).toBe('"智汇AI" <bot@qq.com>')
  })

  it('机主实际配置形态:智汇AI <502319984@qq.com> → 显示名与地址双双稳定', () => {
    expect(t.resolveSmtpFrom('智汇AI <502319984@qq.com>', '502319984@qq.com')).toBe(
      '"智汇AI" <502319984@qq.com>',
    )
  })
})

describe('resolveResendFrom', () => {
  it('地址段沿用配置,显示名恒为「智汇AI」;缺省用 aizhs.top 已验证域', () => {
    expect(t.resolveResendFrom({ RESEND_FROM: 'X <x@aizhs.top>' })).toBe('智汇AI <x@aizhs.top>')
    expect(t.resolveResendFrom({ RESEND_FROM: '智汇AI官方 <noreply@aizhs.top>' })).toBe(
      '智汇AI <noreply@aizhs.top>',
    )
    expect(t.resolveResendFrom({})).toBe('智汇AI <lizong@aizhs.top>')
  })
})

describe('planChannels', () => {
  it('齐备 → 双通道可用', () => {
    const p = t.planChannels({ host: 'h', user: 'u', pass: 'p', toCount: 1, resendKey: 'k' })
    expect(p.smtp).toEqual({ available: true, missing: [] })
    expect(p.resend.available).toBe(true)
  })

  it('逐项点名缺失;无收件人时两通道同时不可用', () => {
    const p = t.planChannels({ host: 'h', user: 'u', pass: '', toCount: 1, resendKey: '' })
    expect(p.smtp.available).toBe(false)
    expect(p.smtp.missing).toEqual(['SMTP_PASS'])
    expect(p.resend.missing).toEqual(['RESEND_API_KEY'])
    const noTo = t.planChannels({ host: 'h', user: 'u', pass: 'p', toCount: 0, resendKey: 'k' })
    expect(noTo.smtp.available).toBe(false)
    expect(noTo.resend.available).toBe(false)
    expect(noTo.smtp.missing).toContain('ALERT_EMAIL_TO/--to')
    expect(noTo.resend.missing).toContain('ALERT_EMAIL_TO/--to')
  })
})

describe('renderAlertEmail', () => {
  it('品牌通道(缺省中文):subject 带 [严重] 前缀,html 命中品牌刊头且逐行渲染', () => {
    const r = t.renderAlertEmail({
      severity: 'critical',
      source: 'ihui-deployloop',
      title: '部署失败 — production',
      message: '第一行\n第二行',
      plain: false,
      time: '2026-09-24 10:00:00',
    })
    expect(r.subject).toBe('[严重] 部署失败 — production')
    expect(r.html).toContain('IHUI-CORE')
    expect(r.html).toContain('严重级别')
    expect(r.html).toContain('第一行')
    expect(r.html).toContain('第二行')
    expect(r.text).toContain('第一行')
  })

  it('海外收件人(locale=en)拿英文版面', () => {
    const r = t.renderAlertEmail({
      severity: 'critical',
      source: 'ihui-deployloop',
      title: 'deploy failed',
      message: 'boom',
      plain: false,
      time: '2026-09-24 10:00:00',
      locale: 'en',
    })
    expect(r.subject).toBe('[CRITICAL] deploy failed')
    expect(r.html).toContain('SEVERITY')
  })

  it('info 徽章为 [提示]', () => {
    const r = t.renderAlertEmail({
      severity: 'info',
      source: 's',
      title: 'T',
      message: 'm',
      plain: false,
      time: 't',
    })
    expect(r.subject).toBe('[提示] T')
  })

  it('--plain:subject 不加前缀,正文就是 message,无品牌版式', () => {
    const r = t.renderAlertEmail({
      severity: 'critical',
      source: 's',
      title: '部署失败 — production',
      message: '第一行\n第二行',
      plain: true,
      time: 't',
    })
    expect(r.subject).toBe('部署失败 — production')
    expect(r.text).toBe('第一行\n第二行')
    expect(r.html).toContain('第一行')
    expect(r.html).toContain('<br>')
    expect(r.html).not.toContain('MECHANICAL')
  })
})

describe('dispatchMail', () => {
  it('SMTP 成功即返回,不再走 Resend', async () => {
    const { deps, smtpCalls, fetchCalls } = makeDeps()
    const res = await t.dispatchMail(fullSmtpCfg(), MAIL, {
      sendSmtp: deps.sendSmtp,
      fetchResend: deps.fetchResend,
    })
    expect(res).toEqual({ ok: true, channel: 'smtp', reasons: [] })
    expect(smtpCalls).toHaveLength(1)
    expect(fetchCalls).toHaveLength(0)
    expect(must(smtpCalls[0], 'smtpCalls[0]').opts.secure).toBe(true)
    expect(must(smtpCalls[0], 'smtpCalls[0]').mail.to).toBe('a@x.com,b@y.com')
    expect(must(smtpCalls[0], 'smtpCalls[0]').mail.html).toBe('<html>H</html>')
  })

  it('587 端口 secure=false', async () => {
    const { deps, smtpCalls } = makeDeps()
    const cfg = fullSmtpCfg()
    cfg.smtp.port = 587
    await t.dispatchMail(cfg, MAIL, {
      sendSmtp: deps.sendSmtp,
      fetchResend: deps.fetchResend,
    })
    expect(must(smtpCalls[0], 'smtpCalls[0]').opts.secure).toBe(false)
  })

  it('SMTP 抛错 → 回落 Resend;payload 必须同时含 html+text,带 Authorization: Bearer', async () => {
    const { deps, fetchCalls } = makeDeps({ smtpError: new Error('boom') })
    const res = await t.dispatchMail(fullSmtpCfg(), MAIL, {
      sendSmtp: deps.sendSmtp,
      fetchResend: deps.fetchResend,
    })
    expect(res.ok).toBe(true)
    expect(res.channel).toBe('resend')
    expect(res.reasons[0]).toContain('SMTP 发送失败,回落 Resend')
    expect(res.reasons[0]).toContain('boom')
    expect(fetchCalls).toHaveLength(1)
    expect(must(fetchCalls[0], 'fetchCalls[0]').url).toBe('https://api.resend.com/emails')
    expect(must(fetchCalls[0], 'fetchCalls[0]').init.headers.Authorization).toBe('Bearer key')
    const body = JSON.parse(must(fetchCalls[0], 'fetchCalls[0]').init.body)
    expect(body.html).toBe('<html>H</html>')
    expect(body.text).toBe('T')
    expect(body.to).toEqual(['a@x.com', 'b@y.com'])
    expect(body.from).toBe('智汇AI <IHUI-AI@aizhs.top>')
  })

  it('SMTP 未配置直接跳过(不尝试),走 Resend', async () => {
    const { deps, smtpCalls, fetchCalls } = makeDeps()
    const cfg = fullSmtpCfg({ smtpAvailable: false, smtpMissing: ['SMTP_PASS'] })
    const res = await t.dispatchMail(cfg, MAIL, {
      sendSmtp: deps.sendSmtp,
      fetchResend: deps.fetchResend,
    })
    expect(smtpCalls).toHaveLength(0)
    expect(fetchCalls).toHaveLength(1)
    expect(res.channel).toBe('resend')
    expect(res.reasons[0]).toContain('缺 SMTP_PASS')
  })

  it('Resend HTTP 非 2xx → 失败并带状态码', async () => {
    const { deps } = makeDeps({
      smtpError: new Error('conn reset'),
      resendResponse: { ok: false, status: 422, body: 'invalid' },
    })
    const res = await t.dispatchMail(fullSmtpCfg(), MAIL, {
      sendSmtp: deps.sendSmtp,
      fetchResend: deps.fetchResend,
    })
    expect(res.ok).toBe(false)
    expect(res.reasons.join('\n')).toContain('Resend HTTP 422')
    expect(res.reasons.join('\n')).toContain('conn reset')
  })

  it('Resend 网络瞬时失败(fetch failed)→ 自动重试成功,不丢告警', async () => {
    const { deps } = makeDeps()
    let calls = 0
    const sleeps: number[] = []
    const res = await t.dispatchMail(
      fullSmtpCfg({ smtpAvailable: false, smtpMissing: ['SMTP_HOST'] }),
      MAIL,
      {
        sendSmtp: deps.sendSmtp,
        fetchResend: async () => {
          calls += 1
          if (calls === 1) throw new TypeError('fetch failed')
          return { ok: true, status: 200, text: async () => '' }
        },
        sleep: async (ms) => {
          sleeps.push(ms)
        },
      },
    )
    expect(res.ok).toBe(true)
    expect(res.channel).toBe('resend')
    expect(calls).toBe(2)
    expect(sleeps).toEqual([400])
  })

  it('Resend 连续三次 fetch failed → 失败并点名尝试次数', async () => {
    const { deps } = makeDeps()
    let calls = 0
    const sleeps: number[] = []
    const res = await t.dispatchMail(
      fullSmtpCfg({ smtpAvailable: false, smtpMissing: ['SMTP_HOST'] }),
      MAIL,
      {
        sendSmtp: deps.sendSmtp,
        fetchResend: async () => {
          calls += 1
          throw new TypeError('fetch failed')
        },
        sleep: async (ms) => {
          sleeps.push(ms)
        },
      },
    )
    expect(res.ok).toBe(false)
    expect(calls).toBe(3)
    expect(sleeps).toEqual([400, 1200])
    expect(res.reasons.join('\n')).toContain('Resend 请求失败: fetch failed')
    expect(res.reasons.join('\n')).toContain('已尝试 3 次')
  })

  it('Resend HTTP 非 2xx 属确定性拒绝 → 不重试(只请求 1 次)', async () => {
    const { deps, fetchCalls } = makeDeps({
      resendResponse: { ok: false, status: 422, body: 'invalid' },
    })
    const res = await t.dispatchMail(
      fullSmtpCfg({ smtpAvailable: false, smtpMissing: ['SMTP_HOST'] }),
      MAIL,
      { sendSmtp: deps.sendSmtp, fetchResend: deps.fetchResend },
    )
    expect(res.ok).toBe(false)
    expect(fetchCalls).toHaveLength(1)
    expect(res.reasons.join('\n')).toContain('Resend HTTP 422')
  })

  it('双通道都不可用 → 各自点名缺失', async () => {
    const { deps, smtpCalls, fetchCalls } = makeDeps()
    const cfg = {
      ...fullSmtpCfg({ smtpAvailable: false, smtpMissing: ['SMTP_HOST'] }),
      resend: { apiKey: '', from: 'f', available: false, missing: ['RESEND_API_KEY'] },
    }
    const res = await t.dispatchMail(cfg, MAIL, {
      sendSmtp: deps.sendSmtp,
      fetchResend: deps.fetchResend,
    })
    expect(res).toEqual({ ok: false, channel: null, reasons: expect.any(Array) })
    expect(smtpCalls).toHaveLength(0)
    expect(fetchCalls).toHaveLength(0)
    expect(res.reasons.join('\n')).toContain('缺 SMTP_HOST')
    expect(res.reasons.join('\n')).toContain('缺 RESEND_API_KEY')
  })
})

describe('runCore(端到端,零网络)', () => {
  it('--dry-run 不发任何请求,给出通道判定/脱敏收件人/subject/html 字节数', async () => {
    const { deps, smtpCalls, fetchCalls } = makeDeps()
    const o = await t.runCore(['--dry-run', '--message', 'hi'], SMTP_ENV, deps)
    expect(smtpCalls).toHaveLength(0)
    expect(fetchCalls).toHaveLength(0)
    expect(o.dryRun).toBe(true)
    expect(o.sent).toBe(false)
    expect(o.channel).toBe('smtp')
    // 收件人 op***@example.com 属海外 ⇒ 缺省标题也走英文
    expect(o.subject).toBe('[CRITICAL] System alert — production')
    expect(o.htmlBytes).toBeGreaterThan(0)
    expect(o.htmlHasDispatchBanner).toBe(true)
    expect(o.toMasked).toEqual(['op***@example.com'])
    expect(o.toMasked.join()).not.toContain('ops@example.com')
  })

  it('--message-file 优先于 --message;读取失败回落并 warning', async () => {
    const { deps, smtpCalls } = makeDeps({ files: { '/tmp/msg.txt': '文件内容A\nB行' } })
    await t.runCore(['--message-file', '/tmp/msg.txt', '--message', '被忽略'], SMTP_ENV, deps)
    expect(must(smtpCalls[0], 'smtpCalls[0]').mail.text).toContain('文件内容A')
    expect(must(smtpCalls[0], 'smtpCalls[0]').mail.text).not.toContain('被忽略')

    const f2 = makeDeps()
    const o2 = await t.runCore(
      ['--message-file', '/nope.txt', '--message', '回退值'],
      SMTP_ENV,
      f2.deps,
    )
    expect(o2.warnings.join()).toContain('--message-file 读取失败')
    expect(must(f2.smtpCalls[0], 'f2.smtpCalls[0]').mail.text).toContain('回退值')
  })

  it('env-file 只补缺失:进程 SMTP_HOST 不被文件覆盖;ALERT_EMAIL_TO 文件层兜底', async () => {
    const { deps, smtpCalls } = makeDeps({
      files: {
        '/e.env': 'SMTP_HOST=file.host\nSMTP_PASS=file.pass\nALERT_EMAIL_TO=file@x.com\n',
      },
    })
    await t.runCore(
      ['--env-file', '/e.env', '--message', 'm'],
      { SMTP_HOST: 'real.host', SMTP_USER: 'u@x.com' },
      deps,
    )
    expect(smtpCalls).toHaveLength(1)
    expect(must(smtpCalls[0], 'smtpCalls[0]').opts.host).toBe('real.host')
    expect(must(smtpCalls[0], 'smtpCalls[0]').opts.pass).toBe('file.pass')
    expect(must(smtpCalls[0], 'smtpCalls[0]').mail.to).toBe('file@x.com')
  })

  it('ALERT_EMAIL_TO:进程 env 压过 env-file;--to 压过两者', async () => {
    const { deps, smtpCalls } = makeDeps({
      files: { '/e.env': 'ALERT_EMAIL_TO=file@x.com\n' },
    })
    await t.runCore(
      ['--env-file', '/e.env', '--message', 'm'],
      { ...SMTP_ENV, ALERT_EMAIL_TO: 'proc@x.com' },
      deps,
    )
    expect(must(smtpCalls[0], 'smtpCalls[0]').mail.to).toBe('proc@x.com')
    await t.runCore(
      ['--env-file', '/e.env', '--to', 'cli@x.com', '--message', 'm'],
      { ...SMTP_ENV, ALERT_EMAIL_TO: 'proc@x.com' },
      deps,
    )
    expect(must(smtpCalls[1], 'smtpCalls[1]').mail.to).toBe('cli@x.com')
  })

  it('显式 --env-file 读不到 → warning;默认路径缺失 → 静默', async () => {
    const { deps } = makeDeps()
    const o = await t.runCore(['--env-file', '/nope/.env', '--message', 'm'], SMTP_ENV, deps)
    expect(o.warnings.join()).toContain('--env-file 读取失败')
    const o2 = await t.runCore(['--message', 'm'], SMTP_ENV, deps)
    expect(o2.warnings).toEqual([])
  })

  it('混合收件人:国内收中文、海外收英文,分两封;全部成功才落去重账', async () => {
    const { deps, smtpCalls, writes } = makeDeps()
    const o = await t.runCore(
      ['--message', 'm', '--alert-id', 'mixed-locale'],
      { ...SMTP_ENV, ALERT_EMAIL_TO: 'a@qq.com,b@example.com' },
      deps,
    )
    expect(smtpCalls).toHaveLength(2)
    // zh 组在前:国内收件人拿全中文版面
    expect(must(smtpCalls[0], 'smtpCalls[0]').mail.to).toBe('a@qq.com')
    expect(must(smtpCalls[0], 'smtpCalls[0]').mail.subject).toBe('[严重] 系统告警 — production')
    expect(must(smtpCalls[0], 'smtpCalls[0]').mail.html).toContain('严重级别')
    // 海外收件人拿全英文版面(含主题:标题也按语言生成,不再半中半英)
    expect(must(smtpCalls[1], 'smtpCalls[1]').mail.to).toBe('b@example.com')
    expect(must(smtpCalls[1], 'smtpCalls[1]').mail.subject).toBe(
      '[CRITICAL] System alert — production',
    )
    expect(must(smtpCalls[1], 'smtpCalls[1]').mail.html).toContain('SEVERITY')
    expect(o.sent).toBe(true)
    expect(o.localeGroups).toEqual([
      { locale: 'zh', count: 1 },
      { locale: 'en', count: 1 },
    ])
    expect(writes).toHaveLength(1)
  })

  it('缺省标题按语言:海外主题零汉字,国内主题中文', async () => {
    // 端到端守一眼「半中半英」:级别词英文化后,标题必须同步,否则出现
    // `[CRITICAL] 部署失败 — production` 这种最难读的形态。
    const en = makeDeps()
    const oEn = await t.runCore(
      ['--message', 'm'],
      { ...SMTP_ENV, ALERT_EMAIL_TO: 'ops@example.com' },
      en.deps,
    )
    expect(oEn.subject).toBe('[CRITICAL] System alert — production')
    expect(oEn.subject).not.toMatch(/[\u4e00-\u9fa5]/)
    expect(must(en.smtpCalls[0], 'en.smtpCalls[0]').mail.subject).not.toMatch(/[\u4e00-\u9fa5]/)

    const zh = makeDeps()
    const oZh = await t.runCore(
      ['--message', 'm'],
      { ...SMTP_ENV, ALERT_EMAIL_TO: 'ops@qq.com' },
      zh.deps,
    )
    expect(oZh.subject).toBe('[严重] 系统告警 — production')
    expect(must(zh.smtpCalls[0], 'zh.smtpCalls[0]').mail.subject).toBe(
      '[严重] 系统告警 — production',
    )
  })

  it('混合收件人只成功一半 → 不落去重账(下一轮仍要重试那半边)', async () => {
    const { deps: baseDeps, smtpCalls, writes } = makeDeps()
    const deps = {
      ...baseDeps,
      // 中文那批(qq.com)被拒,英文那批正常;两条通道对第一批都失败
      sendSmtp: async (o: SmtpCall['opts'], mail: SmtpCall['mail']) => {
        smtpCalls.push({ opts: o, mail })
        if (mail.to === 'a@qq.com') throw new Error('qq 段拒收')
      },
      fetchResend: async () => ({ ok: false, status: 500, text: async () => 'nope' }),
    }
    const o = await t.runCore(
      ['--message', 'm', '--alert-id', 'half-ok'],
      { ...SMTP_ENV, ALERT_EMAIL_TO: 'a@qq.com,b@example.com' },
      deps,
    )
    expect(smtpCalls).toHaveLength(2)
    expect(o.sent).toBe(true) // 英文那批已到人
    expect(writes).toHaveLength(0) // 但未全成功 ⇒ 不记账,下一轮重试
    expect(o.reasons.join('\n')).toContain('[zh]')
  })

  it('severity 白名单外 → [WARNING];缺省标题按收件人语言生成', async () => {
    const { deps, smtpCalls } = makeDeps()
    // SMTP_ENV 的收件人是 ops@example.com(海外)⇒ 缺省标题走英文,与 [WARNING] 同语言
    const o = await t.runCore(['--severity', 'emergency', '--message', 'm'], SMTP_ENV, deps)
    expect(o.subject).toBe('[WARNING] System alert — production')
    const o2 = await t.runCore(
      [
        '--environment',
        'staging',
        '--title',
        '磁盘告警',
        '--source',
        'ihui-deployloop',
        '--message',
        'm',
      ],
      SMTP_ENV,
      deps,
    )
    expect(o2.subject).toBe('[CRITICAL] 磁盘告警')
    // 该用例收件人是 example.com(海外)⇒ 英文兜底文本的字段名
    expect(must(smtpCalls[1], 'smtpCalls[1]').mail.text).toContain('Source:ihui-deployloop')
  })

  it('--plain 端到端:subject 无前缀,正文即 message', async () => {
    const { deps, smtpCalls } = makeDeps()
    const o = await t.runCore(
      ['--plain', '--title', '裸文本', '--message', '一行\n两行'],
      SMTP_ENV,
      deps,
    )
    expect(o.subject).toBe('裸文本')
    expect(must(smtpCalls[0], 'smtpCalls[0]').mail.text).toBe('一行\n两行')
    expect(must(smtpCalls[0], 'smtpCalls[0]').mail.html).toContain('一行')
    expect(must(smtpCalls[0], 'smtpCalls[0]').mail.html).not.toContain('MECHANICAL')
  })

  it('SMTP 发送抛错 → Resend 回落真实触发(payload 含 html+text + Bearer)', async () => {
    const { deps, fetchCalls } = makeDeps({ smtpError: new Error('connection reset') })
    const o = await t.runCore(
      ['--message', 'm'],
      { ...SMTP_ENV, RESEND_API_KEY: 're_test_key' },
      deps,
    )
    expect(o.sent).toBe(true)
    expect(o.channel).toBe('resend')
    expect(fetchCalls).toHaveLength(1)
    expect(must(fetchCalls[0], 'fetchCalls[0]').init.headers.Authorization).toBe(
      'Bearer re_test_key',
    )
    const body = JSON.parse(must(fetchCalls[0], 'fetchCalls[0]').init.body)
    expect(typeof body.html).toBe('string')
    expect(typeof body.text).toBe('string')
    expect(o.reasons[0]).toContain('connection reset')
    expect(t.computeExitCode(o)).toBe(0)
  })

  it('全通道未配置:--strict 判 1,非 strict 恒 0,reasons 逐项点名', async () => {
    const { deps, smtpCalls, fetchCalls } = makeDeps()
    const o = await t.runCore(['--message', 'm'], {}, deps)
    expect(smtpCalls).toHaveLength(0)
    expect(fetchCalls).toHaveLength(0)
    expect(o.sent).toBe(false)
    expect(o.reasons.join('\n')).toContain('缺 SMTP_HOST')
    expect(o.reasons.join('\n')).toContain('RESEND_API_KEY')
    expect(o.reasons.join('\n')).toContain('ALERT_EMAIL_TO/--to')
    expect(t.computeExitCode({ ...o, strict: true })).toBe(1)
    expect(t.computeExitCode(o)).toBe(0)
  })

  it('computeExitCode:dry-run/help/已发送一律 0', () => {
    expect(t.computeExitCode({ strict: true, sent: false, dryRun: true, help: false })).toBe(0)
    expect(t.computeExitCode({ strict: true, sent: false, dryRun: false, help: true })).toBe(0)
    expect(t.computeExitCode({ strict: true, sent: true, dryRun: false, help: false })).toBe(0)
  })

  it('--help 短路返回', async () => {
    const { deps } = makeDeps()
    const o = await t.runCore(['--help'], {}, deps)
    expect(o.help).toBe(true)
    expect(t.computeExitCode(o)).toBe(0)
  })

  it('stripBom 去 PowerShell BOM;默认 env-file 落在 apps/api/.env', () => {
    expect(t.stripBom('﻿abc')).toBe('abc')
    expect(t.stripBom('abc')).toBe('abc')
    expect(t.defaultEnvFilePath().replace(/\\/g, '/')).toMatch(/apps\/api\/\.env$/)
  })
})

describe('decideDedupe(纯函数,七支各有正反)', () => {
  const W = 4 * 3600_000
  const NOW = Date.parse('2026-09-27T06:00:00Z')
  const base = { force: false, windowMs: W, nowMs: NOW, prevMs: null as number | null }

  it('未给标识 ⇒ 发,且不去重(既有调用方行为不变)', () => {
    expect(t.decideDedupe({ ...base, alertId: undefined }).action).toBe('send')
    expect(t.decideDedupe({ ...base, alertId: '   ' }).action).toBe('send')
  })
  it('首次出现 ⇒ 发;窗口内重复 ⇒ 压;刚过窗口 ⇒ 发', () => {
    expect(t.decideDedupe({ ...base, alertId: 'x', prevMs: null }).action).toBe('send')
    const s = t.decideDedupe({ ...base, alertId: 'x', prevMs: NOW - 2 * 3600_000 })
    expect(s.action).toBe('suppress')
    expect(s.hoursSince).toBe(2)
    expect(t.decideDedupe({ ...base, alertId: 'x', prevMs: NOW - W - 1 }).action).toBe('send')
  })
  it('--force-alert 与窗口归零都放行', () => {
    const prev = NOW - 60_000
    expect(t.decideDedupe({ ...base, alertId: 'x', prevMs: prev, force: true }).action).toBe('send')
    expect(t.decideDedupe({ ...base, alertId: 'x', prevMs: prev, windowMs: 0 }).action).toBe('send')
  })
  it('时间戳晚于本次(时钟回拨/异机状态)⇒ 宁可重寄,绝不静默压掉', () => {
    const d = t.decideDedupe({ ...base, alertId: 'x', prevMs: NOW + 10 * W })
    expect(d.action).toBe('send')
    expect(d.why).toContain('回拨')
  })
  it('resolveWindowMs:默认 4h、显式 0 关闭、非法值回默认(不得判成"永久压制")', () => {
    expect(t.resolveWindowMs(undefined)).toBe(W)
    expect(t.resolveWindowMs('0')).toBe(0)
    expect(t.resolveWindowMs('abc')).toBe(W)
    expect(t.resolveWindowMs('-2')).toBe(W)
  })
  it('pruneDedupeState 只逐出 2×窗口之外的条目', () => {
    const state = { a: { ts: NOW }, b: { ts: NOW - W * 3 } }
    expect(Object.keys(t.pruneDedupeState(state, NOW, W))).toEqual(['a'])
  })
  it('parseDedupeState 坏 JSON ⇒ 空状态 + 点名原因(把"没判"写成"没寄过"也要出声)', () => {
    const bad = t.parseDedupeState('{ 这不是 json')
    expect(bad.state).toEqual({})
    expect(bad.problem).toContain('JSON')
    const arr = t.parseDedupeState('[1,2]')
    expect(arr.problem).toContain('顶层不是对象')
    const ok = t.parseDedupeState(JSON.stringify({ a: { ts: 1 }, junk: { ts: 'x' } }))
    expect(ok.problem).toBeNull()
    expect(Object.keys(ok.state)).toEqual(['a'])
  })
})

describe('告警标识去重端到端(零网络,状态注入)', () => {
  const STATE = t.defaultDedupeStatePath()
  const NOW = Date.parse('2026-09-27T06:00:00Z')
  const argv = ['--alert-id', 'deploy-stalled', '--message', '线上停在旧版']

  it('第一封:发送 + 落状态;第二封同标识:不发网络请求、suppressed、退出码按 0 路径', async () => {
    const a = makeDeps({ nowMs: NOW })
    const o1 = await t.runCore(argv, SMTP_ENV, a.deps)
    expect(o1.sent).toBe(true)
    expect(o1.suppressed).toBe(false)
    expect(a.writes).toHaveLength(1)
    expect(JSON.parse(must(a.writes[0], 'writes[0]').text)['deploy-stalled'].ts).toBe(NOW)

    // 关键判据:第二轮**没被挡之前不允许再拨一次 SMTP** —— 这就是"每小时复寄同一件事"的病根
    const b = makeDeps({ nowMs: NOW + 1800_000, files: { [STATE]: must(a.writes[0], 'w').text } })
    const o2 = await t.runCore(argv, SMTP_ENV, b.deps)
    expect(b.smtpCalls).toHaveLength(0)
    expect(b.fetchCalls).toHaveLength(0)
    expect(o2.suppressed).toBe(true)
    expect(o2.sent).toBe(false)
    expect(o2.dedupeWhy).toContain('未寄')
    expect(b.writes).toHaveLength(0) // 压下不写状态:窗口不因压制而顺延
    expect(t.computeExitCode(o2)).toBe(0)
  })

  it('状态文件必须落在仓库根的 .ihui-agent/state/ 下(路径写歪一层 = 读不到 = 去重静默失效)', () => {
    const p = t.defaultDedupeStatePath().replace(/\\/g, '/')
    // 实测踩过:resolve(dirname,'..','..') 得到 .../apps/.ihui-agent/state/… ⇒ readFileSync 恒 ENOENT,
    // 每轮 prevMs 都是 null,去重结构上从未生效而账面一切正常。
    expect(/\/\.ihui-agent\/state\/notify-dedupe-state\.json$/.test(p)).toBe(true)
    expect(/\/apps\//.test(p)).toBe(false)
    expect(p.length).toBeGreaterThan('/.ihui-agent/state/notify-dedupe-state.json'.length)
  })

  it('不带 --alert-id ⇒ 每轮照发(本参数不得替别人关掉告警)', async () => {
    const a = makeDeps()
    await t.runCore(['--message', 'm'], SMTP_ENV, a.deps)
    await t.runCore(['--message', 'm'], SMTP_ENV, a.deps)
    expect(a.smtpCalls).toHaveLength(2)
    expect(a.writes).toHaveLength(0)
  })

  it('投递失败 ⇒ 不写状态(一次抖动不能换来 4 小时静默)', async () => {
    const a = makeDeps({ smtpError: new Error('socket hang up') })
    const o = await t.runCore(argv, SMTP_ENV, a.deps)
    expect(o.sent).toBe(false)
    expect(a.writes).toHaveLength(0)
  })

  it('状态文件坏了 ⇒ 照寄并 warning 点名,绝不静默按"已寄过"处理', async () => {
    const a = makeDeps({ files: { [STATE]: 'truncated' } })
    const o = await t.runCore(argv, SMTP_ENV, a.deps)
    expect(o.sent).toBe(true)
    expect(o.warnings.join()).toContain('JSON')
  })

  it('--force-alert 绕过去重但仍刷新窗口,且不得把别人的标识抹掉(放行≠清账)', async () => {
    const prev = JSON.stringify({ 'deploy-stalled': { ts: NOW }, 'db-backup-missing': { ts: NOW } })
    const a = makeDeps({ nowMs: NOW + 60_000, files: { [STATE]: prev } })
    const o = await t.runCore([...argv, '--force-alert'], SMTP_ENV, a.deps)
    expect(a.smtpCalls).toHaveLength(1)
    expect(o.suppressed).toBe(false)
    const written = JSON.parse(must(a.writes[0], 'w').text) as Record<string, { ts: number }>
    expect(written['deploy-stalled']!.ts).toBe(NOW + 60_000)
    expect(written['db-backup-missing']!.ts).toBe(NOW)
  })

  it('记账写盘失败 ⇒ 不影响本次发送,但要 warning 说明下一轮可能重寄', async () => {
    const a = makeDeps({ writeError: new Error('EPERM') })
    const o = await t.runCore(argv, SMTP_ENV, a.deps)
    expect(o.sent).toBe(true)
    expect(o.warnings.join()).toContain('下一轮可能重寄')
  })
})

// ── 投递台账(§5e-3,2026-10-18 立)──────────────────────────────────────────
// 立因:发信到人只有这一个出口,而"量的器物"当天只读了其中一个生产者的日志 ⇒ 28 封在它账面上
// 是 MAIL=0。账必须记在出口上,才不会再有"某一路发信没人记账"这一型。
describe('投递台账:每一次发信结论落一行,没有投递动作就不落行', () => {
  const NOW = Date.parse('2026-10-18T15:00:00.000Z')

  it('送达 / 压下 / 失败 / 探针真投递 四态各造一行,disposition 与来源都对', () => {
    const cases: Array<[Record<string, unknown>, string, string]> = [
      [
        { sent: true, channel: 'smtp', subject: 'A', toMasked: ['5***@qq.com'] },
        'delivered',
        'smtp',
      ],
      [
        { sent: false, suppressed: true, subject: 'B', toMasked: [], dedupeWhy: '窗口内已寄过' },
        'suppressed',
        '',
      ],
      [{ sent: false, reasons: ['SMTP 认证失败'], subject: 'C', toMasked: [] }, 'failed', ''],
    ]
    for (const [partial, want, wantChannel] of cases) {
      const o = { help: false, dryRun: false, warnings: [], ...partial } as never
      const row = t.buildMailLedgerRow(
        o,
        t.parseCliArgs(['--source', 'unit-test', '--alert-id', 'x-1']),
        NOW,
      )
      expect(row, JSON.stringify(partial)).not.toBeNull()
      expect(row?.disposition).toBe(want)
      expect(row?.channel ?? '').toBe(wantChannel)
      expect(row?.source).toBe('unit-test')
      expect(row?.alertId).toBe('x-1')
      expect(row?.schema).toBe(2)
    }
    const probe = {
      help: false,
      dryRun: false,
      warnings: [],
      probe: { rc: 0, delivered: true, channels: [] },
      subject: 'P',
      toMasked: ['5***@qq.com'],
    } as never
    expect(t.buildMailLedgerRow(probe, t.parseCliArgs([]), NOW)?.disposition).toBe('probe')
  })

  it('help / dry-run / 零投递探针 ⇒ 不写行(一次演练不得被发信量数成一封)', () => {
    const rows = [
      { help: true, dryRun: false, warnings: [] },
      { help: false, dryRun: true, warnings: [], subject: 'S', toMasked: [] },
      {
        help: false,
        dryRun: false,
        warnings: [],
        probe: { rc: 2, delivered: false, channels: [] },
      },
    ]
    for (const p of rows)
      expect(t.buildMailLedgerRow(p as never, t.parseCliArgs([]), NOW)).toBeNull()
  })

  it('台账行里没有正文、没有地址原文(只有脱敏形态)、没有 env', () => {
    const o = {
      help: false,
      dryRun: false,
      warnings: [],
      sent: true,
      channel: 'resend',
      subject: '【git-guardian】部署停摆',
      toMasked: ['5***@qq.com'],
    } as never
    const json = JSON.stringify(
      t.buildMailLedgerRow(o, t.parseCliArgs(['--message', 'SECRET-BODY']), NOW),
    )
    expect(json).not.toContain('SECRET-BODY')
    expect(json).not.toContain('502319984')
    expect(json).toContain('5***@qq.com')
  })

  it('写不进必须把原因交回来(静默丢账就是又一格安静)', () => {
    // 落点选在"已存在文件之下再开一层目录":mkdirSync 必失败(ENOTDIR/ENOENT),
    // 而这条路不会在任何地方真的创建文件 —— 测试不留夹具,也不污染真台账。
    // 用 node 可执行文件当"文件父路径"再挂子路径:mkdir 必 ENOTDIR/ENOENT,
    // 且在 CI 干净检出与任何平台都成立(不能依赖未入库的 .env 是否在盘上)。
    const bad = `${process.execPath}/nope/mail-send-ledger.jsonl`
    const o = {
      help: false,
      dryRun: false,
      warnings: [],
      sent: true,
      channel: 'smtp',
      subject: 'A',
      toMasked: [],
    } as never
    const why = t.recordMailAttempt(o, ['--source', 'unit-test'], NOW, bad)
    expect(typeof why).toBe('string')
    expect(why ?? '').toContain('投递台账写入失败')
    // 反向:没有投递动作时,即使路径是坏的也不许报名(它压根不该去碰盘)
    const dry = { help: false, dryRun: true, warnings: [] } as never
    expect(t.recordMailAttempt(dry, [], NOW, bad)).toBeNull()
  })
})

// ── 台账落点可覆盖(2026-11-03)────────────────────────────────────────────────
// 立因:沙箱只隔离了 STATE_FILE/log/UNDEL,派发器台账仍写死主仓默认路径 ⇒ 测试探针邮件
// 的 failed 行被记进生产台账。生产默认必须不变;演练/沙箱用 IHUI_MAIL_SEND_LEDGER 改道。
describe('台账落点:生产默认不变,IHUI_MAIL_SEND_LEDGER 可把演练账指到临时文件', () => {
  const sandboxOutcome = {
    help: false,
    dryRun: false,
    warnings: [],
    sent: true,
    channel: 'smtp',
    subject: '沙箱探针(不是生产告警)',
    toMasked: ['ex***@example.invalid'],
  } as never

  it('T4 设置覆盖变量 ⇒ 默认解析与写入都落该文件,而不是主仓默认台账', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ihui-ledger-override-'))
    const target = join(dir, 'mail-send-ledger.jsonl')
    const original = process.env.IHUI_MAIL_SEND_LEDGER
    try {
      process.env.IHUI_MAIL_SEND_LEDGER = target
      expect(t.defaultMailSendLedgerPath()).toBe(resolve(target))
      expect(
        t.recordMailAttempt(sandboxOutcome, ['--source', 'sandbox-probe'], Date.now()),
      ).toBeNull()
      const rows = readFileSync(target, 'utf8').trim().split(/\r?\n/)
      expect(rows).toHaveLength(1)
      expect(JSON.parse(rows[0] as string).disposition).toBe('delivered')
      expect(JSON.parse(rows[0] as string).source).toBe('sandbox-probe')
    } finally {
      if (original === undefined) delete process.env.IHUI_MAIL_SEND_LEDGER
      else process.env.IHUI_MAIL_SEND_LEDGER = original
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('未设置或空白值 ⇒ 仍是主仓 .ihui-agent/state/mail-send-ledger.jsonl(生产默认不变)', () => {
    const original = process.env.IHUI_MAIL_SEND_LEDGER
    try {
      delete process.env.IHUI_MAIL_SEND_LEDGER
      const p = t.defaultMailSendLedgerPath()
      expect(p).toMatch(/[\\/]\.ihui-agent[\\/]state[\\/]mail-send-ledger\.jsonl$/)
      // 层级必须是 仓库根/.ihui-agent/state,不得错落在 apps/api 下
      expect(p).not.toMatch(/[\\/]apps[\\/]api[\\/].*\.ihui-agent/)
      process.env.IHUI_MAIL_SEND_LEDGER = '   '
      expect(t.defaultMailSendLedgerPath()).toBe(p)
    } finally {
      if (original === undefined) delete process.env.IHUI_MAIL_SEND_LEDGER
      else process.env.IHUI_MAIL_SEND_LEDGER = original
    }
  })
})

// ── 已送达告警自动转交 AI 总管（2026-12-26）────────────────────────────────
// 只把真正寄到人邮箱的告警交给总管自动排查；演练、压制、探针、只记账一律不转交。
describe('已送达告警自动转交 AI 总管', () => {
  it('真实发信才带转交上下文；压制/演练/探针不转交', async () => {
    const delivered = await t.runCore(
      [
        '--title',
        '数据库备份失败',
        '--severity',
        'critical',
        '--source',
        'ihui-pg-backup',
        '--alert-id',
        'pg-backup-1',
        '--message',
        '备份任务退出码 1',
      ],
      SMTP_ENV,
      makeDeps().deps,
    )
    expect(delivered.sent).toBe(true)
    expect(delivered.alertForward).toEqual({
      title: '数据库备份失败',
      message: expect.stringContaining('备份任务退出码 1'),
      severity: 'critical',
      source: 'ihui-pg-backup',
      alertId: 'pg-backup-1',
    })
    expect(t.shouldForwardAlertToMaster(delivered)).toBe(true)

    const dry = await t.runCore(
      ['--dry-run', '--title', '数据库备份失败', '--message', 'x'],
      SMTP_ENV,
      makeDeps().deps,
    )
    expect(t.shouldForwardAlertToMaster(dry)).toBe(false)

    const suppressed = await t.runCore(
      ['--title', '号池保活摘除', '--message', 'x'],
      SMTP_ENV,
      makeDeps().deps,
    )
    expect(suppressed.suppressed).toBe(true)
    expect(t.shouldForwardAlertToMaster(suppressed)).toBe(false)

    const probe = { ...delivered, probe: { rc: 0, delivered: true, channels: [] } } as never
    expect(t.shouldForwardAlertToMaster(probe)).toBe(false)
  })

  it('排队只写临时载荷并无窗口后台拉起转交脚本，不改邮件投递结果', async () => {
    const delivered = await t.runCore(
      [
        '--title',
        '备份失败',
        '--alert-id',
        'pg-1',
        '--source',
        'ihui-pg-backup',
        '--message',
        '正文',
      ],
      SMTP_ENV,
      makeDeps().deps,
    )
    const dir = mkdtempSync(join(tmpdir(), 'ihui-master-forward-'))
    const spawnCalls: Array<{ cmd: string; args: string[]; opts: Record<string, unknown> }> = []
    const fakeSpawn = ((cmd: string, args: string[], opts: Record<string, unknown>) => {
      spawnCalls.push({ cmd, args, opts })
      return { on: () => undefined, unref: () => undefined }
    }) as never
    try {
      const file = t.queueMasterAlertForward(delivered, {
        queueDir: dir,
        scriptPath: 'C:/repo/scripts/forward-alert-to-master.mjs',
        spawnImpl: fakeSpawn,
      })
      expect(file).toBeTruthy()
      const payload = JSON.parse(readFileSync(file as string, 'utf8'))
      expect(payload.title).toBe('备份失败')
      expect(payload.alertId).toBe('pg-1')
      expect(payload.source).toBe('ihui-pg-backup')
      expect(payload.severity).toBe('critical')
      expect(payload.message).toContain('正文')
      expect(payload.enqueuedAt).toBeTruthy()
      expect(spawnCalls).toHaveLength(1)
      expect(spawnCalls[0]?.args).toEqual([
        'C:/repo/scripts/forward-alert-to-master.mjs',
        '--payload-file',
        file,
      ])
      expect(spawnCalls[0]?.opts).toMatchObject({
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      })
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
