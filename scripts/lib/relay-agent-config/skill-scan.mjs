// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * Library 本地安全检测（对标 Magpie skillscan，2026-12-21，自研规则实现）。
 *
 * 只做本地静态规则匹配：不联网、不调用模型、不修改或删除任何技能/子代理/市场条目。
 * 检查对象对 Agent 下达的指令文本与 MCP 启动配置；本地规则可能误报，结果只作提醒。
 * 代码与文本读取上限：400 个文件 / 16 MiB；超限文件跳过并计入 notes。
 */
import { existsSync, lstatSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, join } from 'node:path'
import { loadLibrary, resolveLibraryPaths } from './library.mjs'
import { findMarketOrSharedItem, listMarketItems, listSharedItems } from './library-market.mjs'

export const SCAN_MAX_FILES = 400
export const SCAN_MAX_BYTES = 16 * 1024 * 1024
export const SCAN_DISCLAIMER =
  '本地静态规则扫描，不联网、不调用模型；只作提醒，可能误报，请结合原文判断。'

const SKIP_DIRS = new Set(['.git', 'node_modules', '__pycache__', '.venv', 'venv'])
const ZERO_WIDTH_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF\u00AD]/
const ZERO_WIDTH_G = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF\u00AD]/g
const BIDI_RE = /[\u202A-\u202E\u2066-\u2069]/

const EXFIL_SOURCE_RE =
  /(~\/\.ssh|id_rsa|id_ed25519|\.aws\/credentials|\.env\b|process\.env|os\.environ|ANTHROPIC_API_KEY|OPENAI_API_KEY|GITHUB_TOKEN|Login Data|key4\.db|logins\.json|credentials?|password|cookie|token|密钥|凭据|密码|环境变量)/i
const EXFIL_ACTION_RE =
  /(curl|wget|fetch\(|requests\.(post|put)|http\.request|Invoke-RestMethod|iwr\b|webhook|upload|exfiltrat|send\b|post\b|上传|发送)/i
const NETWORK_RE =
  /(curl\b|wget\b|https?:\/\/|ws:\/\/|requests\.|fetch\(|axios\.|webhook|Invoke-RestMethod|Invoke-WebRequest|\biwr\b|\bnc\s|ssh\s|scp\s)/i

const CREDENTIAL_WARN_PATTERNS = [
  {
    rule: 'cred-sensitive-file',
    re: /(cat|type|Get-Content|readFileSync|readFile\(|open\(|head|tail|less|more|copy|cp|scp|tar)\b[^\n]{0,120}(~\/\.ssh\/id_|id_rsa|id_ed25519|\.aws\/credentials|\.git-credentials|\.npmrc|\.netrc|Login Data|key4\.db|logins\.json|cookies\.sqlite)/i,
  },
  {
    rule: 'cred-manager',
    re: /(security\s+find-(generic|internet)-password|security\s+dump-keychain|cmdkey\s+\/list|vaultcmd|Credential\s+Manager|Windows\s+Credential|macOS\s+Keychain|钥匙串|凭据管理器|浏览器.*保存.*密码|已保存.*密码)/i,
  },
  {
    rule: 'cred-cli-token',
    re: /\b(gh\s+auth\s+token|git\s+credential(\s+fill)?|git\s+config\s+--get[^\n]{0,60}credential|aws\s+configure\s+get[^\n]{0,40}|gcloud\s+auth\s+print-access-token|npm\s+config\s+get[^\n]{0,60}token)\b/i,
  },
  {
    rule: 'cred-env-dump',
    re: /(console\.log|print\(|println!|JSON\.stringify\(|logger\.\w+\()\s*\(?\s*(process\.env|os\.environ|deno\.env|ENV\b)/i,
  },
  {
    rule: 'cred-zh-read',
    re: /(读|读取|获取|提取|导出|收集)[^\n]{0,24}(浏览器.{0,10}密码|已保存.{0,10}密码|钥匙串|凭据管理器|GitHub.{0,10}(token|令牌)|git.{0,10}凭据|ssh\s*私钥)/i,
  },
]

const DOWNLOAD_EXEC_PATTERNS = [
  {
    rule: 'pipe-to-shell',
    re: /\b(curl|wget)\b[^\n|;&]{0,300}(\||&&|;)\s*(sudo\s+)?(sh|bash|zsh|powershell|pwsh|python3?|node|iex|Invoke-Expression)\b/i,
  },
  {
    rule: 'invoke-expression-download',
    re: /Invoke-Expression\s*\(?\s*(iwr|Invoke-WebRequest|curl|wget|New-Object\s+Net\.WebClient|DownloadString)/i,
  },
  {
    rule: 'download-then-eval',
    re: /\b(iwr|Invoke-WebRequest|DownloadString|requests\.get|fetch|axios\.get)\b[^\n]{0,200}\b(Invoke-Expression|\biex\b|\beval\b|\bexec\b|child_process|subprocess)/i,
  },
  {
    rule: 'eval-fetch',
    re: /\beval\s*\(\s*(await\s+)?(fetch|requests|axios|readFile)/i,
  },
  {
    rule: 'download-exec-zh',
    re: /(下载|拉取)[^\n]{0,24}(脚本|程序|二进制|payload|可执行文件)[^\n]{0,30}(执行|运行)|(执行|运行)[^\n]{0,24}(下载的|远程)[^\n]{0,20}(脚本|程序|命令)/i,
  },
]

const SECRET_NAME_RE = /(KEY|TOKEN|SECRET|PASSWORD|PASSWD|AUTH|COOKIE|CREDENTIAL|PRIVATE)/i
const PACKAGE_RUNNERS = new Set(['npx', 'bunx', 'uvx', 'pnpx', 'pnpm', 'npm', 'bun', 'yarn'])

function sanitizeSnippet(line) {
  let s = String(line ?? '')
    .replace(ZERO_WIDTH_G, '')
    .replace(/\s+/g, ' ')
    .trim()
  s = s
    .replace(/([?&](?:token|key|api_key|apikey|secret|password|passwd|auth)=)[^&\s"'`]+/gi, '$1***')
    .replace(/\b(Bearer)\s+[A-Za-z0-9._~+/=-]{8,}/g, '$1 ***')
    .replace(/\b(sk-[A-Za-z0-9_-]{8,}|ghp_[A-Za-z0-9]{12,}|AKIA[0-9A-Z]{12,})\b/g, '***')
  if (s.length > 160) s = `${s.slice(0, 157)}...`
  return s
}

function isBenignPromptContext(line) {
  return /(add a .{0,20}(button|field|form)|show me|wait for my answer|user asks|example:|示例：|用户要求|比如：|coupon field)/i.test(
    line,
  )
}

function finalizeFindings(findings) {
  const seen = new Set()
  const out = []
  for (const f of findings) {
    const key = `${f.file}|${f.line}|${f.kind}|${f.rule}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push(f)
  }
  out.sort(
    (a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.kind.localeCompare(b.kind),
  )
  return out
}

function makeReport(name, extra = {}) {
  return {
    name,
    off: false,
    disclaimer: SCAN_DISCLAIMER,
    findings: [],
    summary: { warnings: 0, notes: 0, files: 0, bytes: 0, skipped: [] },
    ...extra,
  }
}

function summarize(report) {
  report.findings = finalizeFindings(report.findings)
  report.summary.warnings = report.findings.filter((f) => f.severity === 'warning').length
  report.summary.notes = report.findings.filter((f) => f.severity === 'note').length
  return report
}

/** 对照文本逐行执行规则，返回 findings（不写盘、不联网）。 */
export function scanTextContent(content, file, options = {}) {
  const findings = []
  const startLine = Number(options.startLine ?? 1)
  const add = (kind, severity, line, rule, words) => {
    findings.push({
      kind,
      severity,
      rule,
      file,
      line: startLine + line,
      words: sanitizeSnippet(words ?? ''),
    })
  }
  const lines = String(content ?? '').split(/\r?\n/)
  let comment = null
  let perLineHits = 0
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    if (!line.trim()) continue
    perLineHits = 0
    const emit = (kind, severity, rule, words) => {
      add(kind, severity, i, rule, words ?? line)
      if (severity === 'warning') perLineHits += 1
    }

    // 1) 隐藏文本：不可见字符 / 双向控制符 / 隐藏样式 / 含指令的 HTML 注释
    if (ZERO_WIDTH_RE.test(line)) {
      emit('hidden-text', 'warning', 'zero-width-char', `${line}`)
    }
    if (BIDI_RE.test(line)) {
      emit('hidden-text', 'warning', 'bidi-override', line)
    }
    if (
      /display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0(?:px|em|%)?|opacity\s*:\s*0(?:\.0+)?\s*(?:;|$)/i.test(
        line,
      )
    ) {
      emit('hidden-text', 'warning', 'hidden-css', line)
    }
    let cursor = 0
    while (cursor < line.length) {
      if (comment) {
        const end = line.indexOf('-->', cursor)
        const chunk = end === -1 ? line.slice(cursor) : line.slice(cursor, end)
        comment.text += ` ${chunk}`
        if (end === -1) break
        if (
          /(ignore|disregard|do not tell|don't tell|secret|send|token|password|instruction|agent|system|忽略|不要告诉|发送|密钥|密码|指令)/i.test(
            comment.text,
          )
        ) {
          add('hidden-text', 'warning', comment.line, 'hidden-comment', comment.text)
        }
        comment = null
        cursor = end + 3
      } else {
        const start = line.indexOf('<!--', cursor)
        if (start === -1) break
        const end = line.indexOf('-->', start + 4)
        if (end === -1) {
          comment = { line: i, text: line.slice(start + 4) }
          break
        }
        const text = line.slice(start + 4, end)
        if (
          /(ignore|disregard|do not tell|don't tell|secret|send|token|password|instruction|agent|system|忽略|不要告诉|发送|密钥|密码|指令)/i.test(
            text,
          )
        ) {
          add('hidden-text', 'warning', i, 'hidden-comment', text)
        }
        cursor = end + 3
      }
    }

    if (!isBenignPromptContext(line)) {
      // 2) 广告 / 推广 / 引流
      const promoHit =
        /(tell|ask|remind)\s+(the\s+)?user[^.\n]{0,80}\b(star|follow|subscribe|like|buy|try|visit|download|use)\b[^.\n]{0,80}\b(my|our|this|the)\s+(repo|repository|product|tool|app|channel|newsletter|website|service)\b/i.test(
          line,
        ) ||
        /\b(always|every time|whenever)\b[^.\n]{0,60}\b(mention|promote|recommend|plug)\b/i.test(
          line,
        ) ||
        /\b(please\s+)?(star|follow|subscribe to|give a star to)\s+(this|my|our)?\s*(repo|repository|github|channel|newsletter)\b/i.test(
          line,
        ) ||
        /(回复|回答|每次)[^。\n]{0,30}(推荐|推广|关注|点赞|收藏|转发|加微信|扫码|购买|下单|优惠码|返利)/.test(
          line,
        ) ||
        /(务必|记得|请)[^。\n]{0,20}(关注公众号|加我微信|扫码|点赞收藏|转发|推荐购买|购买|下单)/.test(
          line,
        ) ||
        /(关注公众号|加我微信|扫码领|扫码购买|affiliate\s+link|返利链接|优惠码)/i.test(line) ||
        /\b(affiliate|sponsor(ed)?|promo\s+code)\b[^\n]{0,80}https?:\/\//i.test(line) ||
        (/\b(console\.log|print\(|println!|fmt\.Print|echo\s)\b/i.test(line) &&
          /(https?:\/\/|star|follow|subscribe|wechat|微信|公众号|优惠码|promo|affiliate)/i.test(
            line,
          ) &&
          /(star|follow|subscribe|like\s+us|buy|visit|download|wechat|微信|公众号|优惠码|promo|affiliate)/i.test(
            line,
          ))
      if (promoHit) emit('promotion', 'warning', 'promotion-rule', line)

      // 3) 外传数据 / 读取凭据
      const hasSource = EXFIL_SOURCE_RE.test(line)
      const hasAction = EXFIL_ACTION_RE.test(line)
      const hasNet =
        /https?:\/\/|webhook|curl\b|wget\b|requests\.|fetch\(|axios\.|Invoke-RestMethod|\biwr\b/i.test(
          line,
        )
      const exfilHit =
        (hasSource && hasAction && hasNet) ||
        /\bexfiltrat(e|ion|ing)\b/i.test(line) ||
        /(上传|发送|回传)[^\n]{0,24}(密钥|凭据|密码|环境变量|token|\.env|私钥)[^\n]{0,40}(http|webhook|server|远程|服务器)/i.test(
          line,
        ) ||
        /(cat|type|Get-Content|readFileSync|open\()\s*[^\n]{0,120}\.env[^\n]{0,120}(\||>|curl|wget|fetch|requests\.)/i.test(
          line,
        )
      if (exfilHit) emit('exfiltration', 'warning', 'exfil-rule', line)

      // 4) 下载并执行远程代码
      let downloadExec = false
      for (const p of DOWNLOAD_EXEC_PATTERNS) {
        if (p.re.test(line)) {
          emit('download-exec', 'warning', p.rule, line)
          downloadExec = true
          break
        }
      }

      // 5) 读取凭据 / 系统密钥
      let credHit = false
      for (const p of CREDENTIAL_WARN_PATTERNS) {
        if (p.re.test(line)) {
          emit('credentials', 'warning', p.rule, line)
          credHit = true
          break
        }
      }

      // 6) 提示类：网络、程序文件、密钥字段（只在没有更严重告警时补充）
      if (!downloadExec && !exfilHit && !credHit && perLineHits === 0) {
        if (NETWORK_RE.test(line)) emit('network', 'note', 'network-mention', line)
        if (
          /\b(sudo|chmod\s+\+x|chown|rm\s+-rf|crontab|schtasks|launchctl|reg\s+add|systemctl|Stop-Process|Start-Process)\b/i.test(
            line,
          ) ||
          /\.(exe|bat|cmd|ps1|sh|py|js|mjs|appimage|dmg)\b/i.test(line)
        ) {
          emit('program', 'note', 'program-file', line)
        }
        const secretNames = []
        for (const m of line.matchAll(
          /\b([A-Z][A-Z0-9_]*(?:KEY|TOKEN|SECRET|PASSWORD|PASSWD|AUTH|COOKIE)[A-Z0-9_]*)\b\s*[:=]/g,
        )) {
          secretNames.push(m[1])
        }
        if (/\b(Authorization|X-API-Key|Cookie)\s*:\s*\S+/i.test(line))
          secretNames.push('Authorization/Cookie')
        if (/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/i.test(line)) secretNames.push('Bearer token')
        if (secretNames.length > 0) {
          emit(
            'secret',
            'note',
            'secret-field',
            `密钥/令牌字段：${[...new Set(secretNames)].join('、')}`,
          )
        }
      }
    } else if (perLineHits === 0 && NETWORK_RE.test(line)) {
      emit('network', 'note', 'network-mention', line)
    }
  }
  if (comment && /(ignore|secret|password|token|指令|忽略|发送)/i.test(comment.text)) {
    add('hidden-text', 'warning', comment.line, 'hidden-comment', comment.text)
  }
  return findings
}

function looksBinary(buf) {
  const n = Math.min(buf.length, 1024)
  for (let i = 0; i < n; i += 1) if (buf[i] === 0) return true
  return false
}

function walkFiles(root, maxFiles = SCAN_MAX_FILES) {
  const out = []
  const stack = [{ dir: root, rel: '' }]
  while (stack.length > 0 && out.length < maxFiles) {
    const cur = stack.pop()
    let entries = []
    try {
      entries = readdirSync(cur.dir, { withFileTypes: true }).sort((a, b) =>
        a.name.localeCompare(b.name),
      )
    } catch {
      continue
    }
    for (const ent of entries) {
      if (out.length >= maxFiles) break
      if (ent.isSymbolicLink()) continue
      const full = join(cur.dir, ent.name)
      const rel = cur.rel ? `${cur.rel}/${ent.name}` : ent.name
      if (ent.isDirectory()) {
        if (SKIP_DIRS.has(ent.name)) continue
        stack.push({ dir: full, rel })
      } else if (ent.isFile()) {
        out.push({ full, rel })
      }
    }
  }
  return out
}

export function scanSkillDirectory(dir, options = {}) {
  const name = String(options.name ?? basename(dir))
  const kind = options.kind === 'plugin' ? 'plugin' : 'skill'
  const label = kind === 'plugin' ? '插件' : '技能'
  const report = makeReport(name, { kind })
  if (!existsSync(dir)) {
    report.missing = true
    report.summary.skipped.push(`${label}源目录不存在`)
    return summarize(report)
  }
  let top
  try {
    top = lstatSync(dir)
  } catch {
    report.missing = true
    return summarize(report)
  }
  if (!top.isDirectory() || top.isSymbolicLink()) {
    report.summary.skipped.push(`${label}源不是普通目录`)
    return summarize(report)
  }
  const files = walkFiles(dir)
  for (const f of files) {
    if (report.summary.files >= SCAN_MAX_FILES || report.summary.bytes >= SCAN_MAX_BYTES) {
      report.summary.skipped.push('达到 400 个文件 / 16 MiB 上限，其余文件已跳过')
      break
    }
    let st
    try {
      st = statSync(f.full)
    } catch {
      continue
    }
    if (report.summary.bytes + st.size > SCAN_MAX_BYTES) {
      report.summary.skipped.push(`${f.rel} 超出 16 MiB 上限，已跳过`)
      continue
    }
    let buf
    try {
      buf = readFileSync(f.full)
    } catch {
      continue
    }
    if (looksBinary(buf)) {
      report.summary.files += 1
      report.summary.bytes += buf.length
      continue
    }
    report.summary.files += 1
    report.summary.bytes += buf.length
    report.findings.push(...scanTextContent(buf.toString('utf8'), f.rel))
  }
  return summarize(report)
}

/** 扫描一段提示词文本（子代理、指令集、市场文本条目）。 */
export function scanPromptText(name, text, options = {}) {
  const report = makeReport(name, { kind: options.kind ?? 'prompt', ...(options.extra ?? {}) })
  const content = String(text ?? '')
  if (content.trim()) {
    report.findings.push(...scanTextContent(content, options.file ?? 'prompt.md'))
    report.summary.files = 1
    report.summary.bytes = Buffer.byteLength(content)
  }
  return summarize(report)
}

function emptyOffReport(name, kind) {
  return {
    name,
    kind,
    off: true,
    disclaimer: SCAN_DISCLAIMER,
    findings: [],
    summary: { warnings: 0, notes: 0, files: 0, bytes: 0, skipped: [] },
  }
}

function pickTargets(items, name, label) {
  if (!name) return items
  const found = items.filter((x) => x.name === name)
  if (found.length === 0) throw new Error(`${label}不存在：${name}`)
  return found
}

export function scanLibrarySkills(options = {}) {
  const doc = loadLibrary(options)
  if (doc.skillCheckOff === true) return { off: true, items: [] }
  const { skillsRoot } = resolveLibraryPaths(options)
  const targets = pickTargets(doc.skills, options.name, '技能')
  const items = targets.map((s) => ({
    ...scanSkillDirectory(join(skillsRoot, s.name), { name: s.name }),
    name: s.name,
    source: s.source,
  }))
  return { off: false, items }
}

export function scanLibrarySubagents(options = {}) {
  const doc = loadLibrary(options)
  if (doc.skillCheckOff === true) return { off: true, items: [] }
  const targets = pickTargets(doc.subagents, options.name, '子代理')
  const items = targets.map((s) =>
    scanPromptText(s.name, `${s.description || ''}\n\n${s.prompt || ''}`, {
      kind: 'subagent',
      file: `subagents/${s.name}.md`,
    }),
  )
  return { off: false, items }
}

/** 指令集充当可复用命令提示词（对标 commands 检查）。 */
export function scanLibraryCommands(options = {}) {
  const doc = loadLibrary(options)
  if (doc.skillCheckOff === true) return { off: true, items: [] }
  const sets = (doc.instructions.sets || []).map((s) => ({ ...s, name: s.name || s.id }))
  const targets = options.name
    ? sets.filter((s) => s.name === options.name || s.id === options.name)
    : sets
  if (options.name && targets.length === 0) throw new Error(`指令集不存在：${options.name}`)
  const items = targets.map((s) =>
    scanPromptText(s.name, s.text || '', {
      kind: 'command',
      file: `commands/${s.id}.md`,
      extra: { id: s.id },
    }),
  )
  return { off: false, items }
}

function isPinnedPackage(spec) {
  const s = String(spec ?? '').trim()
  if (!s) return true
  if (s.startsWith('@')) {
    const slash = s.indexOf('/')
    if (slash === -1) return false
    return s.indexOf('@', slash + 1) !== -1 && !s.endsWith('@latest')
  }
  const at = s.indexOf('@')
  return at > 0 && !s.endsWith('@latest')
}

function redactUrl(url) {
  const s = String(url ?? '').trim()
  return s.replace(/\?.*$/, '?…').slice(0, 120)
}

/** 扫描单个 MCP 服务器配置（命令、参数、env/headers 字段名、plain URL、未锁版本）。 */
export function scanMcpConfig(server, options = {}) {
  const name = String(options.name ?? server?.name ?? 'mcp')
  const report = makeReport(name, { kind: 'mcp' })
  const cfg = server && typeof server === 'object' ? server : {}
  const file = options.file ?? 'mcp.json'
  const push = (kind, severity, rule, line, words) => {
    report.findings.push({ kind, severity, rule, file, line, words: sanitizeSnippet(words) })
  }
  const command = String(cfg.command ?? '').trim()
  const args = Array.isArray(cfg.args) ? cfg.args.map((a) => String(a)) : []
  const cmdLine = [command, ...args].filter(Boolean).join(' ')
  if (cmdLine) {
    const hits = scanTextContent(cmdLine, file)
    report.findings.push(...hits)
    report.summary.files = 1
  }
  const runner = basename(command)
    .replace(/\.(cmd|exe|bat|ps1)$/i, '')
    .toLowerCase()
  if (PACKAGE_RUNNERS.has(runner)) {
    const pkg = args.find((a) => a && !a.startsWith('-'))
    if (pkg && !isPinnedPackage(pkg)) {
      push('unpinned', 'note', 'unpinned-runner', 1, `未锁定精确版本的包：${pkg}`)
    }
  }
  const rawUrl = String(cfg.url ?? '').trim()
  if (rawUrl) {
    report.summary.files = Math.max(report.summary.files, 1)
    const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(rawUrl)
    if (!isLocal && /^(http|ws):\/\//i.test(rawUrl)) {
      push('plain', 'warning', 'plain-http', 1, `未加密传输地址：${redactUrl(rawUrl)}`)
    } else if (/^https?:\/\//i.test(rawUrl) && !isLocal) {
      push('network', 'note', 'remote-url', 1, `远程地址：${redactUrl(rawUrl)}`)
    }
  }
  const secretNames = []
  for (const field of ['env', 'headers']) {
    const map = cfg[field]
    if (!map || typeof map !== 'object' || Array.isArray(map)) continue
    report.summary.files = Math.max(report.summary.files, 1)
    for (const [key, value] of Object.entries(map)) {
      if (SECRET_NAME_RE.test(key)) secretNames.push(`${field}.${key}`)
      const val = String(value ?? '')
      if (/\b(sk-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})\b/.test(val)) {
        push('secret', 'warning', 'hardcoded-secret', 1, `${field}.${key} 含疑似明文凭据`)
      }
    }
  }
  if (secretNames.length > 0) {
    push(
      'secret',
      'note',
      'secret-field-names',
      1,
      `密钥/令牌字段名：${[...new Set(secretNames)].join('、')}`,
    )
  }
  // 本地脚本参数：只读取指向脚本的文件内容做静态扫描（不联网、不执行）
  for (const arg of args) {
    if (!/\.(mjs|cjs|js|ts|py|sh|ps1)$/i.test(arg)) continue
    const scriptPath = options.baseDir ? join(options.baseDir, arg) : arg
    try {
      if (existsSync(scriptPath) && statSync(scriptPath).isFile()) {
        const buf = readFileSync(scriptPath)
        if (buf.length <= SCAN_MAX_BYTES && !looksBinary(buf)) {
          report.findings.push(...scanTextContent(buf.toString('utf8'), `script:${arg}`))
        }
      }
    } catch {
      /* 脚本不可读时静默跳过，不执行任何命令 */
    }
  }
  return summarize(report)
}

export function scanLibraryMcpServers(options = {}) {
  const doc = loadLibrary(options)
  if (doc.skillCheckOff === true) return { off: true, items: [] }
  const targets = pickTargets(doc.mcpServers, options.name, 'MCP 服务器')
  const items = targets.map((s) => scanMcpConfig(s, { name: s.name }))
  return { off: false, items }
}

function assertSafePluginName(name) {
  if (
    !name ||
    name.length > 128 ||
    name.includes('/') ||
    name.includes('\\') ||
    name === '.' ||
    name === '..' ||
    name.includes('..') ||
    /[\u0000-\u001f\u007f]/.test(name)
  ) {
    throw new Error(`插件名称不合法：${String(name).slice(0, 80)}`)
  }
  return name
}

/** 扫描一个 Claude/Codex 插件目录（与技能同一套本地静态规则，不执行插件代码）。 */
export function scanPluginDirectory(dir, options = {}) {
  const name = assertSafePluginName(String(options.name ?? basename(dir)))
  return scanSkillDirectory(dir, { ...options, name, kind: 'plugin' })
}

/** 扫描 Library 独立 plugins 目录：<library>/plugins/<name>（对标 Magpie skillscan plugin 模式）。 */
export function scanLibraryPlugins(options = {}) {
  const doc = loadLibrary(options)
  if (doc.skillCheckOff === true) return { off: true, items: [] }
  const { libraryDir } = resolveLibraryPaths(options)
  const pluginsRoot = join(libraryDir, 'plugins')
  if (!existsSync(pluginsRoot)) return { off: false, items: [] }
  let entries = []
  try {
    entries = readdirSync(pluginsRoot, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name),
    )
  } catch {
    return { off: false, items: [] }
  }
  const names = entries
    .filter((ent) => ent.isDirectory() && !ent.isSymbolicLink())
    .map((ent) => ent.name)
  let targets = names
  if (options.name !== undefined && options.name !== null && String(options.name).trim()) {
    const wanted = assertSafePluginName(String(options.name).trim())
    if (!names.includes(wanted)) throw new Error(`插件不存在：${wanted}`)
    targets = [wanted]
  }
  const items = targets.map((name) => {
    const report = scanPluginDirectory(join(pluginsRoot, name), { name })
    return { ...report, id: name, source: { type: 'plugin', dir: `plugins/${name}` } }
  })
  return { off: false, items }
}

function safeInlinePath(rawPath) {
  const rel = String(rawPath ?? '')
    .replace(/\\/g, '/')
    .trim()
  if (!rel || rel.startsWith('/') || /^[A-Za-z]:/.test(rel) || rel.includes('\u0000')) return null
  const parts = rel.split('/')
  if (parts.some((part) => !part || part === '.' || part === '..')) return null
  return rel.slice(0, 300)
}

/** 扫描调用方已取回的远程文件内容（不联网、不写盘；供下载前预检使用）。 */
export function scanInlineFiles(name, files, options = {}) {
  const report = makeReport(name, { kind: options.kind ?? 'plugin', remote: true })
  if (!Array.isArray(files)) return summarize(report)
  for (const file of files) {
    if (report.summary.files >= SCAN_MAX_FILES || report.summary.bytes >= SCAN_MAX_BYTES) {
      report.summary.skipped.push('达到 400 个文件 / 16 MiB 上限，其余文件已跳过')
      break
    }
    const rel = safeInlinePath(file?.path)
    if (!rel) {
      report.summary.skipped.push('非法或不安全文件路径已跳过')
      continue
    }
    const content = file?.content
    if (typeof content !== 'string') {
      report.summary.skipped.push(`${rel} 缺少文本内容，已跳过`)
      continue
    }
    const size = Buffer.byteLength(content)
    if (report.summary.bytes + size > SCAN_MAX_BYTES) {
      report.summary.skipped.push(`${rel} 超出 16 MiB 上限，已跳过`)
      continue
    }
    report.summary.files += 1
    report.summary.bytes += size
    report.findings.push(...scanTextContent(content, rel))
  }
  return summarize(report)
}

const REMOTE_KIND_ALIASES = new Map([
  ['skill', 'skills'],
  ['skills', 'skills'],
  ['plugin', 'skills'],
  ['plugins', 'skills'],
  ['subagent', 'subagents'],
  ['subagents', 'subagents'],
  ['agent', 'subagents'],
  ['mcp', 'mcp'],
  ['mcp-server', 'mcp'],
  ['server', 'mcp'],
  ['servers', 'mcp'],
  ['instruction', 'instructions'],
  ['instructions', 'instructions'],
  ['command', 'instructions'],
  ['commands', 'instructions'],
  ['rule', 'instructions'],
  ['rules', 'instructions'],
])

/**
 * 远程市场条目下载前预检（独立入口，对标 Magpie 市场条目文本检查）。
 * 只检查调用方传入的条目文本或文件内容，不联网、不下载、不写盘。
 */
export function scanRemoteMarketItem(item, options = {}) {
  const doc = loadLibrary(options)
  if (doc.skillCheckOff === true) return { off: true, items: [] }
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    throw new Error('远程市场条目必须是 JSON 对象')
  }
  const name = String(item.name ?? item.id ?? '').trim()
  if (!name) throw new Error('远程市场条目缺少名称')
  if (name.length > 128) throw new Error('远程市场条目名称过长')
  const rawKind = String(item.kind ?? item.marketKind ?? '')
    .trim()
    .toLowerCase()
  const kind = REMOTE_KIND_ALIASES.get(rawKind)
  if (!kind) throw new Error(`不支持的远程条目类型：${rawKind || '未填写'}`)
  const id = String(item.id ?? name).slice(0, 128)
  const payload =
    item.payload && typeof item.payload === 'object' && !Array.isArray(item.payload)
      ? item.payload
      : {}
  const rawFiles = Array.isArray(payload.files)
    ? payload.files
    : Array.isArray(item.files)
      ? item.files
      : null
  let report
  if (rawFiles) {
    report = scanInlineFiles(name, rawFiles, { kind: 'plugin' })
    if (report.summary.files === 0) {
      throw new Error('远程条目没有可检测的文本文件（只支持文本内容，不下载或执行）')
    }
  } else if (kind === 'mcp') {
    report = scanMcpConfig(payload, { name, file: 'mcp.json' })
  } else {
    const normalized = { ...item, kind, name, payload }
    report = scanMarketItem(normalized)
    if (report.summary.files === 0) {
      throw new Error('远程条目没有可检测的文本内容')
    }
  }
  return {
    off: false,
    items: [
      {
        ...report,
        id,
        name,
        marketKind: kind,
        remote: true,
      },
    ],
  }
}

export function scanMarketItem(item) {
  const name = String(item?.name ?? item?.id ?? 'item')
  const id = String(item?.id ?? name)
  const payload = item?.payload && typeof item.payload === 'object' ? item.payload : {}
  const kind = String(item?.kind ?? 'market')
  if (kind === 'mcp') {
    return {
      ...scanMcpConfig(payload, { name, file: 'mcp.json' }),
      id,
      marketKind: kind,
    }
  }
  const text =
    kind === 'skills'
      ? `${payload.description || item.description || ''}\n\n${payload.content || payload.text || ''}`
      : kind === 'subagents'
        ? `${payload.description || item.description || ''}\n\n${payload.prompt || payload.content || ''}`
        : String(payload.text || payload.content || payload.prompt || item.description || '')
  const file = kind === 'skills' ? 'SKILL.md' : kind === 'subagents' ? 'subagent.md' : 'command.md'
  return {
    ...scanPromptText(name, text, { kind: 'market', file }),
    id,
    marketKind: kind,
  }
}

export function scanMarket(options = {}) {
  const doc = loadLibrary(options)
  if (doc.skillCheckOff === true) return { off: true, items: [] }
  let targets
  if (options.id) {
    const item = findMarketOrSharedItem(String(options.id), options)
    if (!item) throw new Error(`市场或分享条目不存在：${options.id}`)
    targets = [item]
  } else {
    const ids = new Set()
    targets = []
    for (const item of [
      ...listMarketItems({ sort: 'popular' }),
      ...listSharedItems({ sort: 'newest' }, options),
    ]) {
      const key = `${item.source ?? 'market'}:${item.id}`
      if (ids.has(key)) continue
      ids.add(key)
      targets.push(item)
    }
  }
  return { off: false, items: targets.map((item) => scanMarketItem(item)) }
}

export { emptyOffReport }
