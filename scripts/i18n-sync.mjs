#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * i18n-sync：在现有 5 语种 JSON 语言包之上做增量同步编排。
 *
 * 职责（不新建 TM 数据层、不改运行时/调用点）：
 *   1. 读源文哈希账本，识别新增 / 源文变更 / 缺失 / 中文占位；
 *   2. 先从现有语言包构建的复用索引里复用唯一译文（同源多译文冲突不复用）；
 *   3. 剩余项可走本机 admin 账号池 `/v1`（用 JWT_SECRET 签短期内部服务票 + X-Ihui-Account-Pool-Only，零付费）
 *      或保留给 agent；只配普通转发 key 时不带 pool-only 头，按普通 relay 鉴权；
 *   4. --apply 时复用现有 scripts/i18n-apply.mjs 写锁 + --check-first 对账写入；
 *   5. 成功后重建账本；--prune 清理 zh-CN 已删除的孤儿键。
 *
 * 退出码：0 完成；1 仍有待译/写入失败；2 用法或目标端错误。
 */
import fs from 'node:fs'
import path from 'node:path'
import { createHmac, randomUUID } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { atomicWriteFileSync } from './lib/atomic-write.mjs'
import { acquireI18nWriteLock } from './lib/i18n-write-lock.mjs'
import {
  TARGET_LANGS,
  ledgerTargetView,
  loadLedger,
  saveLedger,
  setLedgerTarget,
} from './lib/i18n-source-ledger.mjs'
import {
  TARGET_DIRS,
  buildReuseIndex,
  loadAllMessages,
  placeholderSignature,
} from './lib/i18n-reuse-index.mjs'
import {
  VALID_TARGETS,
  applyReuseToPending,
  buildLedgerKeys,
  collectPending,
  isUntranslated,
  listAvailableTargets,
  loadTargetMessages,
  matchPrefix,
  mergeLedgerKeysForKeys,
  pruneOrphanKeys,
  scopeLedgerKeys,
  validateTranslation,
} from './lib/i18n-sync-core.mjs'
import { getNestedValue } from './lib/i18n-tree.mjs'
import { collectIcuErrorsForValues } from './check-i18n-icu-syntax.mjs'
import {
  GLOSSARY_REL,
  buildGlossaryPromptBlock,
  loadGlossary,
  validateGlossaryTranslation,
} from './lib/i18n-glossary.mjs'
import { partitionAutoSafeItems, summarizeAutoSafeSkipped } from './lib/i18n-auto-safe.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SYNC_LOCK_REL = '.ihui-agent/state/i18n-sync.lock'

const C = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  reset: '\x1b[0m',
}

function usage() {
  return [
    '用法: node scripts/i18n-sync.mjs [选项]',
    '',
    '  --target=<端>        web / extension / miniapp-taro / shared / mobile-rn / cli / api / all（默认 web）',
    '  --apply              实际写入语言包（默认只分析并刷新临时清单，不改语言包）',
    '  --baseline           只重建源文哈希账本；与 --apply 连用才落盘（默认不译、不改语言包）',
    '  --prune              与 --apply 连用：清理目标语言包里 zh-CN 已不存在的孤儿键',
    '  --provider=<模式>     agent（默认，只生成待译清单）/ pool（本机 admin 账号池）/ auto（先 pool，失败留给 agent）',
    '  --auto-safe          低风险自动补译：高危业务域/结构化/复杂花括号只列清单不写盘；低风险按完整 key 原子写入并预检 ICU/术语',
    '  --input=<文件>       读取 agent/人工已填好的 translations JSON 再应用',
    '  --namespace=<前缀>   只处理某个 key 前缀（如 settingLanguage）',
    '  --limit=<数量>       账号池每语种本轮最多送译条数（默认 40）',
    '  --out=<目录>         临时清单输出目录（默认 .ihui-agent/tmp/i18n-sync）',
    '  --json               以 JSON 输出摘要',
    '  --root=<目录>        指定仓库根（测试用，默认脚本所在仓库）',
    '  --help               显示本帮助',
  ].join('\n')
}

function parseArgs(argv) {
  const out = {
    target: 'web',
    apply: false,
    baseline: false,
    prune: false,
    provider: 'agent',
    input: null,
    namespace: '',
    limit: 40,
    out: null,
    json: false,
    root: ROOT,
    autoSafe: false,
    help: false,
  }
  const errors = []
  const needValue = (i, flag, inline) => {
    if (inline !== undefined && inline !== '') return { value: inline, next: i }
    const next = argv[i + 1]
    if (next === undefined || next === '' || next.startsWith('-')) {
      errors.push(`${flag} 缺值`)
      return { value: null, next: i }
    }
    return { value: next, next: i + 1 }
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    const eq = arg.indexOf('=')
    const flag = arg.startsWith('--') ? (eq >= 0 ? arg.slice(0, eq) : arg) : arg
    const inline = arg.startsWith('--') && eq >= 0 ? arg.slice(eq + 1) : undefined
    switch (flag) {
      case '--help':
      case '-h':
        out.help = true
        break
      case '--apply':
        out.apply = true
        break
      case '--baseline':
        out.baseline = true
        break
      case '--prune':
        out.prune = true
        break
      case '--json':
        out.json = true
        break
      case '--auto-safe':
        out.autoSafe = true
        break
      case '--target': {
        const r = needValue(i, '--target', inline)
        i = r.next
        if (r.value) out.target = r.value
        break
      }
      case '--provider': {
        const r = needValue(i, '--provider', inline)
        i = r.next
        if (r.value) out.provider = r.value
        break
      }
      case '--input': {
        const r = needValue(i, '--input', inline)
        i = r.next
        if (r.value) out.input = r.value
        break
      }
      case '--namespace': {
        const r = needValue(i, '--namespace', inline)
        i = r.next
        if (r.value) out.namespace = r.value
        break
      }
      case '--limit': {
        const r = needValue(i, '--limit', inline)
        i = r.next
        if (r.value) {
          const n = Number(r.value)
          if (!Number.isInteger(n) || n < 0)
            errors.push(`--limit 需要非负整数，实得 ${JSON.stringify(r.value)}`)
          else out.limit = n
        }
        break
      }
      case '--out': {
        const r = needValue(i, '--out', inline)
        i = r.next
        if (r.value) out.out = r.value
        break
      }
      case '--root': {
        const r = needValue(i, '--root', inline)
        i = r.next
        if (r.value) out.root = path.resolve(r.value)
        break
      }
      default:
        errors.push(`未识别参数 ${arg}`)
    }
  }
  if (!['agent', 'pool', 'auto'].includes(out.provider)) {
    errors.push(`--provider 只支持 agent / pool / auto，实得 ${JSON.stringify(out.provider)}`)
  }
  if (out.prune && !out.apply) {
    errors.push('--prune 必须与 --apply 连用（避免只预览却误以为已清理）')
  }
  if (out.autoSafe && out.prune) {
    errors.push('--auto-safe 暂不与 --prune 连用（自动模式只做低风险补译，不自动清理孤儿键）')
  }
  if (out.autoSafe && out.baseline) {
    errors.push('--auto-safe 是补译模式，不能与 --baseline 连用')
  }
  return { args: out, errors }
}

function writeJson(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  atomicWriteFileSync(file, JSON.stringify(obj, null, 2) + '\n', { encoding: 'utf8' })
}

function payloadDir(root, customOut) {
  return customOut
    ? path.resolve(root, customOut)
    : path.join(root, '.ihui-agent', 'tmp', 'i18n-sync')
}

function targetPaths(root, customOut, target) {
  const dir = path.join(payloadDir(root, customOut), target)
  return {
    dir,
    pendingFile: path.join(dir, 'pending.json'),
    translationsFile: path.join(dir, 'translations.json'),
  }
}

function parseJsonTranslationsFile(filePath) {
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'))
  const translations =
    raw?.translations && typeof raw.translations === 'object' ? raw.translations : raw
  if (!translations || typeof translations !== 'object' || Array.isArray(translations)) {
    throw new Error('translations 文件需要是 { translations: { lang: { key: value } } } 结构')
  }
  return { raw, translations }
}

function resolveInputPath(root, input) {
  return path.isAbsolute(input) ? input : path.resolve(root, input)
}

/**
 * 读取本机 JWT_SECRET（只读脚本侧）：优先进程环境，其次 apps/api/.env。
 * 用于给「只走运营号池」的请求签 60 秒内部服务票（与 apps/ai-service/app/core/internal_ticket.py
 * 及反侧 apps/api/src/plugins/internal-service-ticket.ts 同一契约）。
 */
export function loadJwtSecret(root = ROOT) {
  const fromEnv = String(process.env.JWT_SECRET ?? '').trim()
  if (fromEnv) return fromEnv
  try {
    const text = fs.readFileSync(path.join(root, 'apps', 'api', '.env'), 'utf8')
    const m = text.match(/^\s*JWT_SECRET\s*=(.*)$/m)
    return m ? m[1].trim().replace(/^['"]|['"]$/g, '') : ''
  } catch {
    return ''
  }
}

/** 签一枚内部服务票（HS256，aud=ihui-internal-service，scope=account-pool-chat，主体 service:ai-service）。 */
export function mintInternalServiceTicket(
  secret,
  { ttlSeconds = 60, nowMs = Date.now(), jti = randomUUID() } = {},
) {
  if (!secret) return ''
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const now = Math.floor(nowMs / 1000)
  const payload = Buffer.from(
    JSON.stringify({
      type: 'internal-service-ticket',
      scope: 'account-pool-chat',
      jti,
      sub: 'service:ai-service',
      aud: 'ihui-internal-service',
      iat: now,
      exp: now + ttlSeconds,
    }),
  ).toString('base64url')
  const sig = createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url')
  return `${header}.${payload}.${sig}`
}

/**
 * 本机 admin 账号池翻译适配器（零付费）。不写任何官方厂商 key，不回落 StepFun。
 * 返回 { translated: { [locale]: { [key]: value } }, failures: [{locale,key,reason}], errors: [] }。
 */
export async function translateWithPool(items, opts = {}) {
  const localeLimit = Number.isInteger(opts.limit) && opts.limit >= 0 ? opts.limit : 40
  const endpointBase = (
    opts.apiBase ||
    process.env.IHUI_I18N_API_BASE ||
    process.env.IHUI_API_BASE_URL ||
    'http://127.0.0.1:8802'
  ).replace(/\/+$/, '')
  const endpoint = /\/v1$/i.test(endpointBase)
    ? `${endpointBase}/chat/completions`
    : `${endpointBase}/v1/chat/completions`
  const model = opts.model || process.env.IHUI_I18N_MODEL || 'raccoon/sn-glm-5-3-flash'
  const fetchImpl = opts.fetchImpl || globalThis.fetch
  const timeoutMs = opts.timeoutMs ?? 60000
  const retries = Number.isInteger(opts.retries) && opts.retries >= 0 ? opts.retries : 2
  const retryDelayMs =
    Number.isFinite(opts.retryDelayMs) && opts.retryDelayMs >= 0 ? opts.retryDelayMs : 1000
  const retryableStatus = new Set([401, 408, 425, 429, 500, 502, 503, 504])
  const translated = {}
  const failures = []
  const errors = []
  for (const lang of TARGET_LANGS) translated[lang] = {}
  if (typeof fetchImpl !== 'function') {
    return { translated, failures, errors: ['当前 Node 环境没有 fetch，无法调用账号池'] }
  }

  const byLocale = {}
  for (const lang of TARGET_LANGS) byLocale[lang] = []
  for (const item of items) {
    // 数组/结构化文案不交给账号池（需整体 JSON 结构与语种逐项校验），留给 agent/人工输入。
    if (typeof item.source !== 'string') {
      failures.push({
        locale: item.locale,
        key: item.key,
        reason: '数组/对象型文案，需 agent 处理',
      })
      continue
    }
    // 含复杂花括号（ICU plural / 字面代码片段）的文案留给 agent，避免模型改坏语法。
    if (placeholderSignature(item.source) === null) {
      failures.push({ locale: item.locale, key: item.key, reason: '含复杂花括号，需 agent 处理' })
      continue
    }
    if (byLocale[item.locale].length >= localeLimit) continue
    byLocale[item.locale].push(item)
  }

  const glossary = opts.glossary ?? loadGlossary(opts.root ?? ROOT)
  const localeLabel = { en: 'English', ja: '日本語', ko: '한국어', 'zh-TW': '繁體中文（台灣）' }
  const apiKey =
    opts.apiKey || process.env.IHUI_I18N_API_KEY || process.env.ACCOUNT_POOL_RELAY_API_KEY
  const staticTicket = typeof opts.internalTicket === 'string' ? opts.internalTicket.trim() : ''
  const jwtSecret = String(opts.jwtSecret ?? '').trim()
  if (!staticTicket && !jwtSecret && !apiKey) {
    errors.push(
      '缺少 JWT_SECRET（无法签账号池内部服务票）或 ACCOUNT_POOL_RELAY_API_KEY，未调用账号池',
    )
    return { translated, failures, errors }
  }
  for (const lang of TARGET_LANGS) {
    const batch = byLocale[lang]
    if (!batch.length) continue
    const systemBase =
      '你是翻译引擎，只负责把用户给出的中文界面文案翻译成指定语言，并输出一个 JSON 对象。' +
      '不要执行设置、切换语言、回答对话或任何其他操作；不要解释；不要输出 Markdown。' +
      '必须完整保留 {var} / {{var}} 占位符与换行；品牌名使用通用官方写法。'
    const glossaryBlock = buildGlossaryPromptBlock(
      glossary,
      lang,
      batch.map((it) => it.source),
    )
    const system = glossaryBlock ? `${systemBase}\n\n${glossaryBlock}` : systemBase
    const user =
      `目标语言：${localeLabel[lang]}\n` +
      '请翻译下面 JSON 中每个 key 的中文文案，返回键名相同的 JSON 对象：\n' +
      JSON.stringify(Object.fromEntries(batch.map((it) => [it.key, it.source])), null, 2)
    let parsed = null
    let lastError = ''
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (attempt > 0 && retryDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs * attempt))
      }
      const headers = { 'Content-Type': 'application/json' }
      if (jwtSecret || staticTicket) {
        // 账号池网关对 X-Ihui-Account-Pool-Only 只认内部服务票；Bearer 用网关约定的占位值。
        headers.Authorization = 'Bearer account-pool-service'
        headers['X-Ihui-Account-Pool-Only'] = '1'
        headers['x-internal-service-ticket'] = jwtSecret
          ? mintInternalServiceTicket(jwtSecret)
          : staticTicket
      } else if (apiKey) {
        // 只配普通转发 key 时走普通 relay 鉴权；带 pool-only 头反而会被网关以「缺内部票」401 拒绝。
        headers.Authorization = `Bearer ${apiKey}`
      }
      try {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), timeoutMs)
        let resp
        let data
        try {
          resp = await fetchImpl(endpoint, {
            method: 'POST',
            headers,
            signal: controller.signal,
            body: JSON.stringify({
              model,
              temperature: 0.1,
              messages: [
                { role: 'system', content: system },
                { role: 'user', content: user },
              ],
            }),
          })
          if (resp.ok) data = await resp.json()
        } finally {
          clearTimeout(timer)
        }
        if (!resp.ok) {
          lastError = `HTTP ${resp.status}`
          if (attempt < retries && retryableStatus.has(resp.status)) continue
          break
        }
        const content = data?.choices?.[0]?.message?.content ?? data?.content ?? ''
        const cleaned = String(content)
          .trim()
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/```$/i, '')
          .trim()
        const start = cleaned.indexOf('{')
        const end = cleaned.lastIndexOf('}')
        if (start < 0 || end <= start) {
          lastError = '账号池返回不是 JSON 对象'
          continue
        }
        try {
          parsed = JSON.parse(cleaned.slice(start, end + 1))
        } catch {
          lastError = '账号池返回不是合法 JSON'
          continue
        }
        if (!parsed || typeof parsed !== 'object') {
          parsed = null
          lastError = '账号池返回不是 JSON 对象'
          continue
        }
        lastError = ''
        break
      } catch (e) {
        lastError = e?.name === 'AbortError' ? '请求超时' : (e?.message ?? String(e))
        if (attempt < retries) continue
        break
      }
    }
    if (!parsed) {
      errors.push(`${lang}: ${lastError || '账号池请求失败'}`)
      continue
    }
    const map =
      parsed?.translations && typeof parsed.translations === 'object' ? parsed.translations : parsed
    for (const item of batch) {
      const value = map?.[item.key]
      const reason =
        validateTranslation(lang, item.source, value) ??
        validateGlossaryTranslation(glossary, lang, item.source, value)
      if (reason) failures.push({ locale: lang, key: item.key, reason })
      else translated[lang][item.key] = value
    }
  }
  return { translated, failures, errors }
}

function normalizeExternalTranslations(rawObj, target) {
  if (rawObj && typeof rawObj === 'object') {
    if (rawObj.target !== undefined && rawObj.target !== target) {
      throw new Error(
        `输入 translations 声明的 target=${JSON.stringify(rawObj.target)} 与本次 --target=${target} 不一致`,
      )
    }
    if (rawObj.messagesDir !== undefined && rawObj.messagesDir !== TARGET_DIRS[target]) {
      throw new Error(
        `输入 translations 声明的 messagesDir=${JSON.stringify(rawObj.messagesDir)} 与目标端目录 ${TARGET_DIRS[target]} 不一致`,
      )
    }
  }
}

async function runTarget({ root, target, args, ledger, reuseIndex, log = console.log }) {
  const loaded = loadTargetMessages(root, target)
  const { messages, dirRel } = loaded
  const prevKeys = ledgerTargetView(ledger, target)
  const pending = collectPending({
    target,
    messages,
    ledgerKeys: prevKeys,
    prefix: args.namespace,
  })

  // ── --baseline：只重建账本，不翻译、不改语言包 ──
  if (args.baseline) {
    const rebuiltKeys = buildLedgerKeys(messages, { previousKeys: prevKeys, acceptCurrent: false })
    const nextKeys = scopeLedgerKeys(prevKeys, rebuiltKeys, args.namespace)
    const oldKeyCount = args.namespace
      ? Object.keys(prevKeys).filter((k) => matchPrefix(k, args.namespace)).length
      : Object.keys(prevKeys).length
    const nextKeyCount = args.namespace
      ? Object.keys(nextKeys).filter((k) => matchPrefix(k, args.namespace)).length
      : Object.keys(nextKeys).length
    const removed = Object.keys(prevKeys).filter(
      (k) => matchPrefix(k, args.namespace) && !(k in nextKeys),
    ).length
    if (args.apply) {
      setLedgerTarget(ledger, target, nextKeys)
      saveLedger(root, ledger)
      log(
        `[i18n-sync] 账本基线已更新：${target}${args.namespace ? `[${args.namespace}]` : ''} 共 ${nextKeyCount} 个源文 key（清理已删除 ${removed} 个，原有 ${oldKeyCount} 个）`,
      )
    } else {
      log(
        `[i18n-sync] 账本基线预览（未加 --apply，未落盘）：${target}${args.namespace ? `[${args.namespace}]` : ''} 共 ${nextKeyCount} 个源文 key（将清理 ${removed} 个）`,
      )
    }
    return {
      target,
      status: 'baseline',
      baseKeyCount: pending.baseKeyCount,
      pendingTotal: pending.stats.total,
      pendingByLocale: pending.stats.byLocale,
      ledgerKeyCount: nextKeyCount,
      ledgerRemoved: removed,
    }
  }

  const glossary = loadGlossary(root)
  let workItems = pending.items
  let autoSafeSkipped = []
  if (args.autoSafe) {
    const partition = partitionAutoSafeItems(pending.items)
    workItems = partition.eligible
    autoSafeSkipped = partition.skipped
  }

  const reuse = applyReuseToPending(workItems, reuseIndex)
  const workItemById = new Map(workItems.map((it) => [`${it.locale}\u0000${it.key}`, it]))
  const reuseViolations = []
  for (const lang of TARGET_LANGS) {
    for (const [key, value] of Object.entries(reuse.reused[lang])) {
      const item = workItemById.get(`${lang}\u0000${key}`)
      const reason = item ? validateGlossaryTranslation(glossary, lang, item.source, value) : null
      if (!reason) continue
      delete reuse.reused[lang][key]
      reuseViolations.push({ locale: lang, key, reason })
      if (item) reuse.unresolved.push(item)
    }
  }
  const reusedCount = TARGET_LANGS.reduce(
    (sum, lang) => sum + Object.keys(reuse.reused[lang]).length,
    0,
  )
  const resolved = {}
  for (const lang of TARGET_LANGS) resolved[lang] = { ...reuse.reused[lang] }
  const poolInfo = { attempted: 0, translated: 0, errors: [], failures: [] }

  let externalTranslations = null
  if (args.input) {
    const inputPath = resolveInputPath(root, args.input)
    const parsed = parseJsonTranslationsFile(inputPath)
    normalizeExternalTranslations(parsed.raw, target)
    externalTranslations = parsed.translations
  }

  const itemKey = (it) => `${it.locale}\u0000${it.key}`
  const resolvedSet = new Set()
  for (const lang of TARGET_LANGS) {
    for (const key of Object.keys(resolved[lang])) resolvedSet.add(`${lang}\u0000${key}`)
  }
  const resolutions = {}
  const validateItemValue = (item, value) =>
    validateTranslation(item.locale, item.source, value) ??
    validateGlossaryTranslation(glossary, item.locale, item.source, value)
  const tryResolve = (item, value, sourceLabel) => {
    const id = itemKey(item)
    if (resolvedSet.has(id)) return
    const reason = validateItemValue(item, value)
    if (reason) {
      resolutions[id] = { status: 'invalid', reason, source: sourceLabel }
      return
    }
    resolved[item.locale][item.key] = value
    resolvedSet.add(id)
    resolutions[id] = { status: 'resolved', source: sourceLabel }
  }

  // 外部输入优先（agent/人工填好的译文可以覆盖复用索引的候选）
  if (externalTranslations) {
    for (const item of workItems) {
      const external = externalTranslations?.[item.locale]?.[item.key]
      if (external === undefined) continue
      const id = itemKey(item)
      const reason = validateItemValue(item, external)
      if (reason) {
        delete resolved[item.locale][item.key]
        resolvedSet.delete(id)
        resolutions[id] = { status: 'invalid', reason, source: 'input' }
      } else {
        resolved[item.locale][item.key] = external
        resolvedSet.add(id)
        resolutions[id] = { status: 'resolved', source: 'input' }
      }
    }
  }

  // 账号池只处理仍没有译文的项
  if (args.provider === 'pool' || args.provider === 'auto') {
    const need = workItems.filter(
      (it) => !resolvedSet.has(itemKey(it)) && !resolutions[itemKey(it)],
    )
    poolInfo.attempted = need.length
    if (need.length > 0) {
      try {
        const result = await translateWithPool(need, {
          limit: args.limit,
          fetchImpl: args.fetchImpl,
          jwtSecret: loadJwtSecret(root),
          glossary,
        })
        poolInfo.errors = result.errors
        poolInfo.failures = result.failures
        for (const item of need) {
          const value = result.translated?.[item.locale]?.[item.key]
          if (value !== undefined) {
            tryResolve(item, value, 'pool')
            if (resolvedSet.has(itemKey(item))) poolInfo.translated++
          }
        }
      } catch (e) {
        poolInfo.errors.push(e?.message ?? String(e))
      }
    }
  }

  const unresolved = workItems.filter((it) => {
    const r = resolutions[itemKey(it)]
    if (r?.status === 'invalid') return true
    return !resolvedSet.has(itemKey(it))
  })

  // 按完整 key 判定就绪：同一 key 的所有待译语种都补齐后才写入，
  // 避免部分语种写盘后账本（key 级源文哈希）与剩余待译语种状态不一致。
  const pendingByKey = new Map()
  for (const it of workItems) {
    if (!pendingByKey.has(it.key)) pendingByKey.set(it.key, [])
    pendingByKey.get(it.key).push(it)
  }
  let readyKeys = new Set()
  if (args.autoSafe) {
    for (const [key, items] of pendingByKey) {
      if (items.every((it) => resolvedSet.has(itemKey(it)))) readyKeys.add(key)
    }
  } else if (unresolved.length === 0) {
    readyKeys = new Set(pendingByKey.keys())
  }
  const readyItems = workItems.filter((it) => readyKeys.has(it.key))
  const deferredItems = workItems.filter((it) => !readyKeys.has(it.key))
  const skippedSummary = summarizeAutoSafeSkipped(autoSafeSkipped)

  const translationsForPayload = {}
  for (const lang of TARGET_LANGS) translationsForPayload[lang] = {}
  if (args.autoSafe) {
    for (const it of readyItems) {
      translationsForPayload[it.locale][it.key] = resolved[it.locale][it.key]
    }
  } else {
    for (const lang of TARGET_LANGS) {
      Object.assign(translationsForPayload[lang], resolved[lang])
    }
  }

  const paths = targetPaths(root, args.out, target)
  const pendingOut = {
    generatedAt: new Date().toISOString(),
    target,
    messagesDir: dirRel,
    baseKeyCount: pending.baseKeyCount,
    stats: pending.stats,
    autoSafe: args.autoSafe
      ? {
          enabled: true,
          eligible: workItems.length,
          ...skippedSummary,
          skipped: Object.fromEntries(
            TARGET_LANGS.map((lang) => [
              lang,
              autoSafeSkipped
                .filter((it) => it.locale === lang)
                .map((it) => ({
                  key: it.key,
                  type: it.type,
                  source: it.source,
                  skipReason: it.skipReason,
                  ...(it.riskToken ? { riskToken: it.riskToken } : {}),
                })),
            ]),
          ),
        }
      : undefined,
    glossary: {
      source: GLOSSARY_REL,
      loaded: Boolean(glossary),
      violations: reuseViolations,
    },
    reused: {
      total: reusedCount,
      byLocale: Object.fromEntries(
        TARGET_LANGS.map((l) => [l, Object.keys(reuse.reused[l]).length]),
      ),
    },
    pool: poolInfo,
    unsupportedKeys: pending.unsupportedKeys,
    unresolved: Object.fromEntries(
      TARGET_LANGS.map((l) => [
        l,
        unresolved
          .filter((it) => it.locale === l)
          .map((it) => {
            const r = resolutions[itemKey(it)]
            return {
              key: it.key,
              type: it.type,
              source: it.source,
              ...(r?.reason ? { invalidReason: r.reason, invalidSource: r.source } : {}),
              ...(it.currentValue !== undefined ? { currentValue: it.currentValue } : {}),
            }
          }),
      ]),
    ),
    unresolvedTotal: unresolved.length,
    instructions: [
      '1. 补全 unresolved 中缺失的 key（可把译文直接写入 translations.json 对应语种对象，或另存文件后用 --input 传入）',
      `2. 运行 node scripts/i18n-sync.mjs --target=${target} --apply --input=<填好的 translations.json>`,
      '3. 如本机 admin 账号池可用，可改用 --provider=pool 或 --provider=auto 自动处理剩余项（零付费，不回落官方 key/StepFun）',
      ...(args.autoSafe
        ? [
            '4. autoSafe.skipped 中的高危业务域/结构化/复杂花括号项不会自动写盘，请人工审校后用 --input 应用',
          ]
        : []),
    ],
  }

  const translationsPayload = {
    target,
    messagesDir: dirRel,
    translatedAt: new Date().toISOString(),
    translatedBy: `i18n-sync(reuse${poolInfo.translated ? '+pool' : ''}${externalTranslations ? '+input' : ''}${args.autoSafe ? '+auto-safe' : ''})`,
    translations: Object.fromEntries(
      TARGET_LANGS.filter((l) => Object.keys(translationsForPayload[l]).length > 0).map((l) => [
        l,
        translationsForPayload[l],
      ]),
    ),
  }
  writeJson(paths.pendingFile, pendingOut)
  if (Object.keys(translationsPayload.translations).length > 0) {
    writeJson(paths.translationsFile, translationsPayload)
  }

  const summary = {
    target,
    status: 'dry-run',
    baseKeyCount: pending.baseKeyCount,
    pendingTotal: pending.stats.total,
    pendingByLocale: pending.stats.byLocale,
    reusedCount,
    poolTranslated: poolInfo.translated,
    unresolvedTotal: unresolved.length,
    unresolvedByLocale: Object.fromEntries(
      TARGET_LANGS.map((l) => [l, unresolved.filter((it) => it.locale === l).length]),
    ),
    ...(args.autoSafe
      ? {
          autoSafe: {
            eligible: workItems.length,
            readyKeys: readyKeys.size,
            readyItems: readyItems.length,
            deferredKeys: new Set(deferredItems.map((it) => it.key)).size,
            ...skippedSummary,
          },
          skippedTotal: autoSafeSkipped.length,
          deferredTotal: deferredItems.length,
        }
      : {}),
    glossaryLoaded: Boolean(glossary),
    glossaryViolations: reuseViolations.length,
    pendingFile: path.relative(root, paths.pendingFile),
    translationsFile: Object.keys(translationsPayload.translations).length
      ? path.relative(root, paths.translationsFile)
      : null,
  }

  if (!args.apply) {
    if (args.autoSafe) {
      summary.status =
        pending.stats.total === 0 ? 'clean' : unresolved.length > 0 ? 'pending' : 'ready'
    } else {
      summary.status =
        unresolved.length > 0 ? 'pending' : pending.stats.total === 0 ? 'clean' : 'ready'
    }
    if (summary.status === 'pending' && poolInfo.errors.length) summary.poolErrors = poolInfo.errors
    return summary
  }

  if (args.autoSafe && pending.stats.total === 0) {
    summary.status = 'clean'
    return summary
  }
  if (!args.autoSafe && unresolved.length > 0) {
    summary.status = 'blocked-pending'
    summary.poolErrors = poolInfo.errors
    return summary
  }
  if (args.autoSafe && readyItems.length === 0) {
    summary.status = unresolved.length > 0 ? 'blocked-pending' : 'review-required'
    if (poolInfo.errors.length) summary.poolErrors = poolInfo.errors
    return summary
  }

  // ── 写入前预检：自动安全模式必须再过一遍术语 + 标准 ICU 解析，失败不写任何语言包 ──
  if (args.autoSafe) {
    for (const item of readyItems) {
      const value = resolved[item.locale]?.[item.key]
      const reason = validateItemValue(item, value)
      if (reason) {
        summary.status = 'failed'
        summary.error = `低风险自动补译预检失败：${item.locale}/${item.key} ${reason}`
        return summary
      }
    }
    try {
      const icuErrors = await collectIcuErrorsForValues({
        target,
        root,
        entries: readyItems.map((item) => ({
          locale: item.locale,
          key: item.key,
          value: resolved[item.locale]?.[item.key],
        })),
      })
      if (icuErrors.length > 0) {
        summary.status = 'failed'
        summary.error = `低风险自动补译 ICU 预检失败：${icuErrors
          .slice(0, 5)
          .map((e) => `${e.id} ${e.message}`)
          .join('；')}`
        summary.icuErrors = icuErrors.slice(0, 20)
        return summary
      }
    } catch (e) {
      summary.status = 'failed'
      summary.error = `低风险自动补译 ICU 预检无法完成：${e?.message ?? e}`
      return summary
    }
  }

  // ── --apply：全部待译项已就绪（或低风险模式 readyKeys 已就绪）才写盘 ──
  const expectedApplyItems = args.autoSafe ? readyItems : pending.items
  if (expectedApplyItems.length > 0) {
    const applyPath = path.join(root, 'scripts', 'i18n-apply.mjs')
    if (!fs.existsSync(applyPath)) {
      return {
        ...summary,
        status: 'failed',
        error: `找不到现有写入器 ${path.relative(root, applyPath)}`,
      }
    }
    const res = spawnSync(
      process.execPath,
      [applyPath, `--target=${target}`, '--input', paths.translationsFile, '--check-first'],
      {
        cwd: root,
        encoding: 'utf8',
        env: {
          ...process.env,
          IHUI_I18N_LOCK_WAIT_MS: process.env.IHUI_I18N_LOCK_WAIT_MS || '120000',
        },
      },
    )
    summary.applyExitCode = res.status ?? 2
    summary.applyStdout = res.stdout ?? ''
    summary.applyStderr = res.stderr ?? ''
    if (res.status !== 0) {
      // i18n-apply 写盘后会校验整端 parity；局部同步或低风险自动模式只写一部分 key 时，
      // 范围外仍存在的缺口会让它退出 1。只要本轮应写项确已落盘，就按成功处理并如实标注。
      const afterApplyMessages =
        res.status === 1 && (args.namespace || args.autoSafe)
          ? (() => {
              try {
                return loadTargetMessages(root, target).messages
              } catch {
                return null
              }
            })()
          : null
      const allExpectedItemsApplied =
        Boolean(afterApplyMessages) &&
        expectedApplyItems.every((it) => {
          const value = getNestedValue(afterApplyMessages[it.locale] ?? {}, it.key)
          return value !== undefined && !isUntranslated(it.locale, value, it.source, it.key)
        })
      if (allExpectedItemsApplied) {
        if (args.autoSafe) summary.applyParityOutsideScope = true
        else summary.applyParityOutsideNamespace = true
        summary.applyNote = args.autoSafe
          ? '低风险补译项已写入；i18n-apply 退出码 1 来自本轮未纳入自动范围的其余待译/跳过项'
          : `命名空间 ${args.namespace} 已写入；i18n-apply 退出码 1 来自命名空间外仍存在的整端 parity 缺口`
      } else {
        summary.status = 'failed'
        summary.error = `i18n-apply 退出码 ${res.status ?? 'unknown'}`
        return summary
      }
    }
    // 写后回读核对：本轮应写项必须全部实际落盘，否则明确失败（不冒充成功）
    try {
      const afterMessages = loadTargetMessages(root, target).messages
      const missingApplied = expectedApplyItems.filter((it) => {
        const value = getNestedValue(afterMessages[it.locale] ?? {}, it.key)
        return value === undefined || isUntranslated(it.locale, value, it.source, it.key)
      })
      if (missingApplied.length > 0) {
        summary.status = 'failed'
        summary.error = `写入后回读仍有 ${missingApplied.length} 项未生效：${missingApplied
          .slice(0, 5)
          .map((it) => `${it.locale}/${it.key}`)
          .join('、')}`
        return summary
      }
    } catch (e) {
      summary.status = 'failed'
      summary.error = `写入后回读失败：${e?.message ?? e}`
      return summary
    }
  }

  let pruneRemoved = {}
  if (args.prune) {
    const lock = acquireI18nWriteLock({ root, owner: `i18n-sync-prune:${target}` })
    if (!lock.ok) {
      summary.status = 'failed'
      summary.error = `未取得语言包写锁，未执行 prune（${lock.why}）`
      return summary
    }
    try {
      const current = loadTargetMessages(root, target)
      pruneRemoved = pruneOrphanKeys(current.messages, { prefix: args.namespace })
      for (const lang of TARGET_LANGS) {
        if (!pruneRemoved[lang]) continue
        const file = path.join(current.dir, `${lang}.json`)
        atomicWriteFileSync(file, JSON.stringify(current.messages[lang], null, 2) + '\n', {
          encoding: 'utf8',
        })
      }
    } finally {
      try {
        lock.release()
      } catch {
        /* 退出清理失败不影响已写结果 */
      }
    }
  }

  // 成功后以当前语言包重建账本（acceptCurrent=true：本轮已把缺失/变化项补齐或确认）。
  // 指定 --namespace 时只回写该命名空间的账本条目；--auto-safe 时只接受本轮完整补齐的 key，
  // 避免把未处理的高危 stale、未完成 key 误标成已同步。
  const latest = loadTargetMessages(root, target)
  const rebuiltKeys = buildLedgerKeys(latest.messages, {
    previousKeys: prevKeys,
    acceptCurrent: true,
  })
  const nextKeys = args.autoSafe
    ? mergeLedgerKeysForKeys(prevKeys, rebuiltKeys, readyKeys)
    : scopeLedgerKeys(prevKeys, rebuiltKeys, args.namespace)
  const removedLedger = args.autoSafe
    ? 0
    : Object.keys(prevKeys).filter((k) => matchPrefix(k, args.namespace) && !(k in nextKeys)).length
  setLedgerTarget(ledger, target, nextKeys)
  saveLedger(root, ledger)
  summary.status = 'applied'
  summary.applied = args.autoSafe ? readyItems.length : pending.stats.total
  if (args.autoSafe) {
    summary.appliedKeys = readyKeys.size
    summary.deferredKeys = new Set(deferredItems.map((it) => it.key)).size
    summary.deferredByReason = {
      unresolved: unresolved.length,
      ...Object.fromEntries(
        Object.entries(skippedSummary.byReason).map(([reason, count]) => [
          `skipped:${reason}`,
          count,
        ]),
      ),
    }
  }
  summary.pruneRemoved = pruneRemoved
  summary.ledgerKeyCount = Object.keys(nextKeys).length
  summary.ledgerRemoved = removedLedger
  return summary
}

function printSummary(summary, asJson) {
  if (asJson) {
    console.log(JSON.stringify(summary, null, 2))
    return
  }
  for (const r of summary.results ?? [summary]) {
    const prefix = `[i18n-sync] ${r.target}`
    if (r.status === 'baseline') {
      console.log(
        `${C.green}${prefix} 账本基线${C.reset}: ${r.ledgerKeyCount} key（清理 ${r.ledgerRemoved}）`,
      )
      continue
    }
    const parts = [
      `状态=${r.status}`,
      `基准=${r.baseKeyCount}`,
      `待处理=${r.pendingTotal ?? 0}`,
      `复用=${r.reusedCount ?? 0}`,
      `账号池=${r.poolTranslated ?? 0}`,
      `未解决=${r.unresolvedTotal ?? 0}`,
    ]
    if (r.autoSafe) {
      parts.push(`安全候选=${r.autoSafe.eligible}`)
      parts.push(`就绪key=${r.autoSafe.readyKeys}`)
      parts.push(`跳过=${r.skippedTotal ?? 0}`)
    }
    if (r.applied) parts.push(`已写入=${r.applied}`)
    if (r.pruneRemoved && Object.keys(r.pruneRemoved).length) {
      parts.push(`清理孤儿=${Object.values(r.pruneRemoved).reduce((a, b) => a + b, 0)}`)
    }
    const color =
      r.status === 'failed' || r.status === 'blocked-pending'
        ? C.red
        : r.status === 'pending'
          ? C.yellow
          : C.green
    console.log(`${color}${prefix} ${parts.join('  ')}${C.reset}`)
    if (r.pendingFile) console.log(`  清单: ${r.pendingFile}`)
    if (r.translationsFile) console.log(`  译文: ${r.translationsFile}`)
    if (r.unresolvedTotal > 0) {
      const detail = Object.entries(r.unresolvedByLocale ?? {})
        .filter(([, n]) => n > 0)
        .map(([l, n]) => `${l}=${n}`)
        .join('  ')
      console.log(`  待译分布: ${detail || '(见清单)'}`)
      if (r.poolErrors?.length)
        console.log(`  ${C.yellow}账号池提示: ${r.poolErrors.join('；')}${C.reset}`)
      if (r.status === 'blocked-pending') {
        console.log(
          `  ${C.yellow}仍有待译项，本次未写入任何语言包；补全后加 --input 或改用 --provider=pool 重跑${C.reset}`,
        )
      }
    }
    if (r.status === 'failed') {
      console.log(`  ${C.red}失败原因: ${r.error || '未知'}${C.reset}`)
      if (r.applyStderr) console.log(r.applyStderr.trim())
    }
    if (r.autoSafe && r.skippedTotal > 0) {
      console.log(
        `  ${C.yellow}跳过自动写盘: ${Object.entries(r.autoSafe.byReason ?? {})
          .map(([reason, n]) => `${reason}=${n}`)
          .join('  ')}（详见 pending.json 的 autoSafe.skipped）${C.reset}`,
      )
    }
    if (r.applyParityOutsideScope && r.applyNote) {
      console.log(`  ${C.yellow}提示: ${r.applyNote}${C.reset}`)
    }
    if (r.status === 'review-required') {
      console.log(`  ${C.yellow}本轮仅有需人工审校项，未自动写盘${C.reset}`)
    }
    if (r.status === 'applied' && r.ledgerKeyCount !== undefined) {
      console.log(`  账本: ${r.ledgerKeyCount} key（清理 ${r.ledgerRemoved}）`)
    }
    if (r.applyParityOutsideNamespace && r.applyNote) {
      console.log(`  ${C.yellow}提示: ${r.applyNote}${C.reset}`)
    }
  }
}

export async function main(argv = process.argv.slice(2)) {
  const { args, errors } = parseArgs(argv)
  if (args.help) {
    console.log(usage())
    return 0
  }
  if (errors.length) {
    for (const e of errors) console.error(`${C.red}❌ [i18n-sync] ${e}${C.reset}`)
    console.error(usage())
    return 2
  }
  const root = args.root
  let targets
  if (args.target === 'all') {
    targets = listAvailableTargets(root)
    if (!targets.length) {
      console.error(
        `${C.red}❌ [i18n-sync] 没有发现任何语言包端（packages/i18n/messages/*）${C.reset}`,
      )
      return 2
    }
  } else {
    if (!VALID_TARGETS.includes(args.target)) {
      console.error(
        `${C.red}❌ [i18n-sync] 未知 --target=${JSON.stringify(args.target)}，可用：${VALID_TARGETS.join(' / ')} / all${C.reset}`,
      )
      return 2
    }
    if (!fs.existsSync(path.join(root, TARGET_DIRS[args.target]))) {
      console.error(
        `${C.red}❌ [i18n-sync] 目标端目录不存在：${TARGET_DIRS[args.target]}${C.reset}`,
      )
      return 2
    }
    targets = [args.target]
  }

  const waitMsRaw = Number(process.env.IHUI_I18N_SYNC_WAIT_MS)
  const lock = acquireI18nWriteLock({
    root,
    owner: `i18n-sync:${args.target}`,
    path: path.join(root, SYNC_LOCK_REL),
    waitMs: Number.isFinite(waitMsRaw) && waitMsRaw >= 0 ? waitMsRaw : 5000,
  })
  if (!lock.ok) {
    console.error(
      `${C.red}❌ [i18n-sync] 另一个 i18n-sync 正在运行，未取得同步锁（${lock.why}），本次未读写任何语言包${C.reset}`,
    )
    return 2
  }
  process.once('exit', () => {
    try {
      lock.release()
    } catch {
      /* 退出清理失败不影响结果 */
    }
  })

  let ledger
  try {
    ledger = loadLedger(root)
  } catch (e) {
    console.error(`${C.red}❌ [i18n-sync] ${e?.message ?? e}${C.reset}`)
    return 2
  }

  let reuseIndex = null
  const results = []
  let exitCode = 0
  try {
    for (const target of targets) {
      if (!reuseIndex) {
        // 默认跨端全量构建复用索引；单端模式也构建全量，最大化复用且冲突判定一致。
        reuseIndex = buildReuseIndex(loadAllMessages(root), { ledger })
      }
      const r = await runTarget({ root, target, args, ledger, reuseIndex })
      results.push(r)
      if (r.status === 'failed' || r.status === 'blocked-pending' || r.status === 'pending')
        exitCode = 1
    }
  } catch (e) {
    console.error(`${C.red}❌ [i18n-sync] ${e?.message ?? e}${C.reset}`)
    return 2
  }

  printSummary({ results }, args.json)
  return exitCode
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main().then((code) => process.exit(code ?? 0))
}

export const __test__ = { parseArgs, targetPaths, resolveInputPath, normalizeExternalTranslations }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
