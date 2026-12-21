// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 门禁/运维脚本通用小函数(唯一出口)。
 * 只放跨脚本逐字重复、无语义分歧的基础原语;业务判据留在各自脚本。
 */

import { execFileSync } from 'node:child_process'
import { createHash, createHmac, randomBytes } from 'node:crypto'
import { appendFileSync, existsSync, lstatSync, mkdirSync, readFileSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

/** 任意值转字符串并去首尾空白(null/undefined 视为空串)。 */
export function asTrimmedText(v) {
  return (typeof v === 'string' ? v : v === null || v === undefined ? '' : String(v)).trim()
}

/** 仅接受字符串并去首尾空白(非字符串一律空串;凭据提取/文本归一化共用)。 */
export function asStringTrimmed(v) {
  return typeof v === 'string' ? v.trim() : ''
}

/** 判空值(null / undefined 二元)。 */
export function isNilValue(v) {
  return v === null || v === undefined
}

/** 规范化 ISO 时间串:无效或非字符串一律空串,有效保持原串不改写时区。 */
export function asIsoString(v) {
  const s = asStringTrimmed(v)
  if (!s) return ''
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? '' : s
}

/** 构造状态台账追加器:写入前确保目录存在,一行一条 JSON。 */
export function makeLedgerAppender(stateDir, ledgerPath) {
  return (row) => {
    mkdirSync(stateDir, { recursive: true })
    appendFileSync(ledgerPath, `${JSON.stringify(row)}\n`, 'utf8')
  }
}

/** 静默删除目录(仅用于锁目录自释等可忽略失败场景)。 */
export function removeDirQuiet(dir) {
  try {
    rmSync(dir, { recursive: true, force: true })
  } catch {
    /* 忽略 */
  }
}

/** CLI 用法错误出口:逐行打到 stderr 后以 exit 2 退出。 */
export function exitWithErrorLines(lines) {
  for (const line of lines) console.error(line)
  process.exit(2)
}

/** 取子进程输出(stdout + stderr 合并去首尾空白)。 */
export function combinedOutput(r) {
  return ((r.stdout ?? '') + '\n' + (r.stderr ?? '')).toString().trim()
}

/** 当前 UTC 日期(YYYY-MM-DD)。 */
export function todayIsoDate() {
  return new Date().toISOString().slice(0, 10)
}

/** 按取材面生成 git 对象规格:暂存面读索引条目,其余读 HEAD blob。 */
export function gitFaceSpec(face, rel) {
  return face === 'staged' ? `:${rel}` : `HEAD:${rel}`
}

/** 有限数值透传,其余一律 null(配置/统计读数共用)。 */
export function finiteNumberOrNull(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

/** 构造进程内唯一 nonce 生成器(pid + 时间 + 序号 + 随机字节)。 */
export function makeNonceGenerator() {
  let nonceSeq = 0
  return () => {
    nonceSeq += 1
    return `${process.pid}-${Date.now().toString(36)}-${nonceSeq}-${randomBytes(4).toString('hex')}`
  }
}

/** 同步退避:非正数直接返回;执行环境不支持 Atomics.wait 时静默跳过,不阻断主流程。 */
export function sleepSync(ms) {
  const wait = Number(ms)
  if (!(wait > 0)) return
  try {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, wait)
  } catch {
    /* 退避失败不阻断重试语义 */
  }
}

/** 字符下标 → 1 起始行号(越界下标按文本长度截断)。 */
export function lineNumberAt(text, index) {
  const src = String(text ?? '')
  const upto = Math.max(0, Math.min(Number(index) || 0, src.length))
  let line = 1
  for (let i = 0; i < upto; i += 1) if (src.charCodeAt(i) === 10) line += 1
  return line
}

/** 每行起始字符下标表(首项恒为 0),供按行切分/定位复用。 */
export function lineStartsOf(text) {
  const starts = [0]
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1)
  return starts
}

/** 兼容既有脚本命名:lineAt 与 lineNumberAt 同尺(字符下标 → 1 起始行号)。 */
export const lineAt = lineNumberAt

/** 进程是否存活:非法 pid 判死;本进程判活;EPERM 说明存在但无权发信号,判活。 */
export function isPidAlive(pid) {
  const n = Number(pid)
  if (!Number.isInteger(n) || n <= 0) return false
  if (n === process.pid) return true
  try {
    process.kill(n, 0)
    return true
  } catch (e) {
    return e?.code === 'EPERM'
  }
}

/** 计算 sha256 十六进制摘要(字符串按 UTF-8,Buffer 原样)。 */
export function sha256Hex(data) {
  return createHash('sha256').update(data).digest('hex')
}

/** 断言为真,否则抛出带说明的错误。 */
export function assertOk(cond, msg) {
  if (!cond) throw new Error(msg || '断言不成立')
}

/** 在指定仓库根下捕获 git 输出（显式接管 stdio、隐藏窗口，不 trim）。 */
export function gitText(args, cwd) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  })
}

/** kebab → Pascal:bottom-action-bar ⇒ BottomActionBar(小程序壳命名口径)。 */
export function pascalOf(kebab) {
  return kebab
    .split('-')
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join('')
}

/** 异步延时(毫秒):发现/巡检脚本轮询退避共用。 */
export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** 计算 sha1 十六进制摘要(字符串按 UTF-8,Buffer 原样)。 */
export function sha1Hex(data) {
  return createHash('sha1').update(data).digest('hex')
}

/** 字符串 SHA-1 前缀(默认 12 位;指纹/短标识共用)。 */
export function sha1Prefix(value, length = 12) {
  return sha1Hex(String(value)).slice(0, length)
}

/** 向标准输出写一行并自动换行。 */
export function writeStdoutLine(line) {
  process.stdout.write(`${line}\n`)
}

/** 构造异常首行提取器:取 message 首行并截断到指定长度。 */
export function makeErrorFirstLine(max = 200) {
  return (e) => String(e?.message ?? e ?? '').split(/\r?\n/)[0].slice(0, max)
}

/** 四舍五入到两位小数。 */
export function round2(n) {
  return Math.round(n * 100) / 100
}

/** 包裹单引号字面量(SQL/PowerShell 单引号双写口径)。 */
export function quoteSingleLiteral(value) {
  return `'${String(value).replace(/'/g, "''")}'`
}

/** 读取文件并计算 sha256 十六进制摘要。 */
export function sha256FileHex(filePath) {
  return sha256Hex(readFileSync(filePath))
}

/** 加载仓库内 apps/web 的 @playwright/test;调用时才动态 import,不拖慢普通脚本。 */
export function loadWorkspacePlaywright(root) {
  const p = join(root, 'apps/web/node_modules/@playwright/test/index.mjs')
  return import(pathToFileURL(p).href)
}

/** 路径存在且为目录(statSync 失败按不存在处理)。 */
export function isDirectoryPath(p) {
  try {
    return statSync(p).isDirectory()
  } catch {
    return false
  }
}

/** 路径存在且为普通文件(statSync 失败按不存在处理)。 */
export function isFilePath(p) {
  try {
    return statSync(p).isFile()
  } catch {
    return false
  }
}

/** 有限数判定(NaN / Infinity / 非 number 均为 false)。 */
export function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value)
}

/** 含可见内容的字符串判定(空白串不算)。 */
export function hasText(value) {
  return typeof value === 'string' && value.trim() !== ''
}

/** 非空字符串判定(不裁剪;空白串也算有长度)。 */
export function isFilledString(value) {
  return typeof value === 'string' && value.length > 0
}

/** 顺序敏感的字符串数组逐项相等判定。 */
export function sameStringArray(a, b) {
  return a.length === b.length && a.every((x, i) => x === b[i])
}

/** 安全包裹 PostgreSQL 标识符(双引号翻倍)。 */
export function quotePgIdent(name) {
  return `"${String(name).replace(/"/g, '""')}"`
}

/** 字节数转 GiB 文本(保留两位小数)。 */
export function formatGiB(bytes) {
  return (bytes / 1024 / 1024 / 1024).toFixed(2) + ' GB'
}

/** 路径是否为符号链接/junction(lstat 失败按否处理)。 */
export function isSymlinkPath(p) {
  try {
    return lstatSync(p).isSymbolicLink()
  } catch {
    return false
  }
}

/** 从候选绝对路径中取第一个在位者;全不在位时回退末位候选(供 PATH 缺失场景)。 */
export function pickExistingPath(candidates) {
  return candidates.find((p) => existsSync(p)) ?? candidates[candidates.length - 1]
}

/** 机械路径归一:统一正斜杠并去尾分隔符(不裁剪、不改大小写)。 */
export function normalizeSlashPath(p) {
  return String(p).replace(/\\/g, '/').replace(/\/+$/, '')
}

/** 机械路径归一并转小写(Windows 比较口径)。 */
export function normalizePathLower(p) {
  return normalizeSlashPath(p).toLowerCase()
}

/** 非负整数判定(含 0;小数/负数/NaN/字符串均否)。 */
export function isNonNegativeInteger(value) {
  return Number.isInteger(value) && value >= 0
}

/** 正整数判定(不含 0;小数/负数/NaN/字符串均否)。 */
export function isPositiveInteger(value) {
  return Number.isInteger(value) && value > 0
}

/** 按 Unicode 码点计长(emoji 算一字,不按 UTF-16 码元劈开)。 */
export function unicodeLength(text) {
  return [...String(text ?? '')].length
}

/** 子进程/异常输出压成单行(优先 stderr,最多 200 字符)。 */
export function oneLineOfError(e) {
  return String(e?.stderr ?? e?.message ?? e).split(/\r?\n/)[0].slice(0, 200)
}

/** 异常消息取首行;无内容回退「(无输出)」。 */
export function firstLineOfMessage(e) {
  return String(e?.message ?? e ?? '').split('\n')[0] || '(无输出)'
}

/** posix 路径取父目录(无斜杠返回空串)。 */
export function posixDirname(p) {
  const i = p.lastIndexOf('/')
  return i < 0 ? '' : p.slice(0, i)
}

/** PascalCase / camelCase 转 kebab-case。 */
export function pascalToKebabCase(s) {
  return s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
}

/** 是否 Web 端或浏览器扩展端源码路径(前端原生渲染判据共用口径)。 */
export function isWebOrExtensionPath(p) {
  return p.startsWith('apps/web/') || p.startsWith('apps/extension/')
}

/** 对象转 JSON 后做 base64url 编码(JWT 段等场景)。 */
export function base64UrlJson(o) {
  return Buffer.from(JSON.stringify(o)).toString('base64url')
}

/** 字符串按 UTF-16LE 字节转 base64。 */
export function base64Utf16Le(s) {
  return Buffer.from(s, 'utf16le').toString('base64')
}

/** 把 JSON 字符串字面量内容解回真实文本;解不动则原样返回。 */
export function decodeJsonStringOrRaw(raw) {
  try {
    return JSON.parse(`"${raw}"`)
  } catch {
    return raw
  }
}

/** 文件 mtime(毫秒);stat 失败返回 null。 */
export function mtimeMsOrNull(file) {
  try {
    return statSync(file).mtimeMs
  } catch {
    return null
  }
}

/** 去除 ANSI 控制序列(含颜色与终端控制码)。 */
export function stripAnsiCodes(s) {
  return String(s ?? '').replace(/\u001b\[[0-9;]*[A-Za-z]/g, '')
}

/** 数组/可迭代键列表 → Map<键, 出现次数>(空值按空集合处理)。 */
export function countMapOf(keys) {
  const m = new Map()
  for (const k of keys || []) m.set(k, (m.get(k) || 0) + 1)
  return m
}

/** 构造「相对仓库根读取文本;读不到返回 null」读取器。 */
export function makeRootTextReader(root) {
  return (p) => {
    try {
      return readFileSync(join(root, p), 'utf8')
    } catch {
      return null
    }
  }
}

/** 从候选键中找第一个已存在于 Map 的键;都不在返回 null。 */
export function pickExistingKey(map, candidates) {
  for (const c of candidates) if (map.has(c)) return c
  return null
}

/** Windows 大小写不敏感口径的归一化路径相等判定。 */
export function sameNormalizedPath(a, b) {
  return normalizeSlashPath(a).toLowerCase() === normalizeSlashPath(b).toLowerCase()
}

/** 从下标 i 起跳过空白字符,返回新的下标。 */
export function skipWhitespace(text, i) {
  while (i < text.length && /\s/.test(text[i])) i += 1
  return i
}

/** 绝对路径相对 root 的 POSIX 相对路径。 */
export function relativePosix(root, absPath) {
  return relative(root, absPath).split(sep).join('/')
}

/** 固定 root 的 POSIX 相对路径转换器。 */
export function makePosixRelTo(root) {
  return (absPath) => relativePosix(root, absPath)
}

/** 全角空格右补齐到指定显示宽度(按码点计长)。 */
export function padRightVisual(s, width = 46) {
  return s + '　'.repeat(Math.max(0, width - [...s].length))
}

/** 构造「距今 h 小时的 ISO 时间戳」函数(闭包固定 now)。 */
export function makeHoursAgoIso(now) {
  return (h) => new Date(now - h * 3600_000).toISOString()
}

/** 只把反斜杠替换为 POSIX 斜杠(不裁剪、不改大小写)。 */
export function toPosixPath(p) {
  return String(p).replace(/\\/g, '/')
}

/** 宽松字符串化并去首尾空白。 */
export function trimmedString(value) {
  return String(value ?? '').trim()
}

/** 统一换行为 LF。 */
export function toLfText(value) {
  return String(value).replace(/\r\n/g, '\n')
}

/** 构造按 keyFn 统计对象频次的计数函数(返回普通对象)。 */
export function makeCountByKey(keyFn) {
  return (items) => {
    const m = {}
    for (const item of items) {
      const k = keyFn(item)
      m[k] = (m[k] || 0) + 1
    }
    return m
  }
}

/** 反斜杠归一为 POSIX 分隔符并去掉 `./` 前缀(不裁剪、不改大小写)。 */
export function normalizeDotSlashPath(p) {
  return String(p).replace(/\\/g, '/').replace(/^\.\//, '')
}

/** 仓库相对路径归一:首尾裁剪 + 反斜杠归一 + 去掉 `./` 前缀。 */
export function normalizeRepoRelativePath(p) {
  return normalizeDotSlashPath(String(p ?? '').trim())
}

/** 相对仓库的目录/路径归一:去 `./` 前缀、反斜杠转正斜杠并去掉尾部分隔符。 */
export function normalizeRelDirPath(p) {
  return normalizeSlashPath(normalizeDotSlashPath(p))
}

/** 台账条目路径归一:在基础归一路上再去掉前导 `/`。 */
export function normalizeRepoEntryPath(p) {
  return normalizeDotSlashPath(p).replace(/^\//, '')
}

/** 构造按 row.state 统计行数的计数函数。 */
export function makeStateCounter(rows) {
  return (s) => rows.filter((r) => r.state === s).length
}

/** 是否命中测试文件路径行(tests / __tests__ / e2e / *.test.* / *.spec.*)。 */
export function isTestSourcePathLine(l) {
  return /(^|\/)(tests?|__tests__|e2e)(\/|$)/.test(l) || /\.(test|spec)\./.test(l)
}

/** HMAC-SHA256 摘要(Buffer,调用方自行编码十六进制/Base64)。 */
export function hmacSha256Digest(key, message) {
  return createHmac('sha256', key).update(message, 'utf8').digest()
}

/** 把 require.resolve 的结果转成 file:// URL(供动态 import 使用)。 */
export function resolveModuleUrl(requireApi, spec) {
  return pathToFileURL(requireApi.resolve(spec)).href
}

/** 从键值对列表里按正则取第一个命中键的值(无命中返回 null)。 */
export function pickPairValue(pairs, re) {
  return (pairs.find((p) => re.test(p.k)) ?? {}).v ?? null
}

/** 打印带 ❌ 前缀的错误信息并以指定退出码结束进程。 */
export function failWithCross(msg, code = 1) {
  console.error(`❌ ${msg}`)
  process.exit(code)
}

/** 构造统一分节标题渲染器(带 ANSI 颜色对象 C)。 */
export function makeSectionHeader(C) {
  return (label) => `\n${C.cyan}${C.bold}── ${label} ──${C.reset}`
}

/** 从参数数组里取 `--flag` 的下一个值(无该旗标返回 undefined)。 */
export function getFlagValue(argv, flag) {
  const i = argv.indexOf(flag)
  return i >= 0 ? argv[i + 1] : undefined
}

/** 读 UTF-8 文本文件(读不到直接抛出,由调用方决定是否兜底)。 */
export function readUtf8File(file) {
  return readFileSync(file, 'utf8')
}

/** 构造「相对 root 读取 UTF-8 文本;失败直接抛出」读取器。 */
export function makeRootUtf8Reader(root) {
  return (rel) => readFileSync(join(root, rel), 'utf8')
}

/** 读取 JSON 文件;读不到或解析失败返回 null。 */
export function readJsonFileOrNull(file) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

/** 构造非静默模式才打印的 log 函数。 */
export function makeQuietLogger({ jsonMode = false, quietMode = false } = {}) {
  return (...a) => {
    if (!jsonMode && !quietMode) console.log(...a)
  }
}

/** 构造终端着色函数(非 TTY 时退化为纯字符串)。 */
export function makeColorizer(C, isTTY) {
  return (color, s) => (isTTY ? `${C[color]}${s}${C.reset}` : String(s))
}

/** 构造选项错误记录器(只记第一条错误)。 */
export function makeOptionErrorSetter(options) {
  return (msg) => {
    if (!options.error) options.error = msg
  }
}

/** dry-run 派发器自报至少一条告警通道可用。 */
export function isDryRunChannelReady(stdout) {
  return /通道判定 (?:SMTP|Resend): 可用/.test(String(stdout ?? ''))
}

/** TypeScript AST 节点所在行号(1 基)。 */
export function tsNodeLine(sf, node) {
  return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
}

/** 统一执行 git pack-refs(忽略失败)。 */
export function packAllRefs(gitFn) {
  gitFn(['pack-refs', '--all', '--prune'], true)
}

/** 构造自检行收集器:逐条把 {name, ok, got} 推入 rows。 */
export function makeCheckRowPusher(rows) {
  return (name, cond, got) => rows.push({ name, ok: cond === true, got: String(got) })
}

/** 写文本文件并自动创建父目录。 */
export function writeTextAt(dir, rel, text) {
  const abs = join(dir, rel)
  mkdirSync(dirname(abs), { recursive: true })
  writeFileSync(abs, String(text), 'utf8')
  return abs
}

/** 构造文本文件写入器。 */
export function makeTextFileWriter() {
  return (dir, rel, text) => writeTextAt(dir, rel, text)
}

/** 解密并解析行上的 secretsEnc JSON;缺字段或解析失败返回 null。 */
export function parseEncryptedSecrets(row, decryptField) {
  const enc = row?.secretsEnc
  if (!enc) return null
  try {
    return JSON.parse(decryptField(enc))
  } catch {
    return null
  }
}

/** 构造 Prometheus 指标样例大屏 JSON(门自检夹具)。 */
export function makePromMetricSample(name) {
  const expr = `sum(rate(${name}{job="ai-service"}[5m]))`
  return { panels: [{ targets: [{ expr }] }] }
}

/** 构造判据违规行收集器。 */
export function makeViolationPusher(violations) {
  return (rule, file, line, detail) => {
    const row = { rule, file, line, detail }
    violations.push(row)
  }
}

/** 构造根目录下的 node 同步执行器(自检脚本共用)。 */
export function makeQaRunner(root, spawnSyncFn) {
  return (a, t = 90000) => spawnSyncFn('node', a, { windowsHide: true, encoding: 'utf8', cwd: root, timeout: t })
}

/** 构造取值参数读取器(缺值写入 opts.error 并返回空串)。 */
export function makeOptionValueTaker(argv, state, arg, opts) {
  return () => {
    const value = argv[state.i + 1]
    if (value === undefined) {
      opts.error = `${arg} 缺少取值`
      return ''
    }
    state.i += 1
    return value
  }
}

/** 构造必填选项值读取器(缺值或撞下一开关直接抛错)。 */
export function makeMissingOptionValueTaker(argv, state, arg) {
  return () => {
    const value = argv[++state.i]
    if (value === undefined || value.startsWith('--')) throw new Error(`${arg} 缺参数`)
    return value
  }
}

/** 安静删除单个文件(不存在或失败不抛出)。 */
export function removeFileQuiet(file) {
  try {
    unlinkSync(file)
  } catch {
    /* 文件已不存在 */
  }
}

/** 统一失败结果对象(仅 ok/why 两字段)。 */
export function failResult(why) {
  return { ok: false, why }
}

/** 生成「名称 + 布尔」二元用例记录器(返回 push 结果)。 */
export function makeNamedCheckPusher(rows) {
  return (name, cond) => rows.push([name, !!cond])
}

/** 打印「未判定」原因(守门脚本统一出口)。 */
export function printUndetermined(why) {
  console.error(`❌ 未判定:${why}`)
}

/** 取一行文本的前导空白长度(缩进层级)。 */
export function leadingIndent(s) {
  return (s || '').match(/^\s*/)[0].length
}

/** 取 ISO 时间字符串的日期段(前 10 位)。 */
export function isoDayKey(iso) {
  return String(iso ?? '').slice(0, 10)
}

/** 取标识前 12 位用于展示。 */
export function shortIdPrefix(s) {
  return String(s ?? '').slice(0, 12)
}

/** 打印带缩进的说明行。 */
export function printIndentedLine(line) {
  console.log(`   ${line}`)
}

/** 把 git 函数绑定到指定仓库目录(生成 -C repo 调用器)。 */
export function bindRepoGit(gitFn, repo) {
  return (args) => gitFn(['-C', repo, ...args])
}

/** 按给定优先序排序(不在序内的排最后，同档按本地化字典序)。 */
export function sortByOrder(values, order) {
  return [...values].sort((a, b) => {
    const ia = order.indexOf(a)
    const ib = order.indexOf(b)
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
    return a.localeCompare(b)
  })
}

/** 构造按给定优先序排序的比较器。 */
export function makeOrderSorter(order) {
  return (values) => sortByOrder(values, order)
}

/** 构造绑定仓库目录与固定选项的 git 调用器(可选 input)。 */
export function makeGitRunner(gitFn, root, opts = {}) {
  return (args, input) => gitFn(args, root, input === undefined ? opts : { ...opts, input })
}

/** 构造按 verdict 字段过滤行的判定器。 */
export function makeVerdictFilter(rows) {
  return (verdict) => rows.filter((r) => r.verdict === verdict)
}

/** 构造三态检查结果项。 */
export function makeJudgementItem(id, state, detail) {
  return { id, state, detail }
}


/** 构造命令行旗标检查器：传入 argv 数组，返回是否含指定旗标的判定函数。 */
export function makeArgHas(argv) {
  return (flag) => argv.includes(flag)
}

/** 构造仓库根路径拼接器：把相对路径片段拼到 root 下。 */
export function makeRootJoiner(root) {
  return (...parts) => join(root, ...parts)
}

/** 读取命令行旗标后的字符串值（缺省为空串，两端空白归一化）。 */
export function argOfValue(argv, name) {
  const i = argv.indexOf(name)
  return i >= 0 ? String(argv[i + 1] || '').trim() : ''
}

/** 锁目录统一 meta.json 路径。 */
export function lockMetaFile(dir) {
  return join(dir, 'meta.json')
}

/** 生成「名称 + 执行函数」自检用例登记器（复用 selftest-registrant 单一实现）。 */
export { makeThunkCasePusher as makeCheckCasePusher } from './selftest-registrant.mjs'

/** 当前时间的 ISO 字符串单源。 */
export function nowIso() {
  return new Date().toISOString()
}

/** 构造同步 git 执行器（统一缓冲上限、无窗口与 stdio 配置）。 */
export function makeGitSyncRunner(root) {
  return (args) => execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 1 << 26,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

/** 计算文件 sha256；读不到返回 null。 */
export function sha256FileOrNull(abs) {
  try {
    return createHash('sha256').update(readFileSync(abs)).digest('hex')
  } catch {
    return null
  }
}

/** 自检断言器：通过打勾，失败计数并打叉。 */
export function makeSelfTestAsserter() {
  let failedCount = 0
  const assert = (cond, msg) => {
    if (cond) console.log(`[self-test]   ✅ ${msg}`)
    else {
      failedCount += 1
      console.error(`[self-test]   ❌ ${msg}`)
    }
  }
  return { assert, failedCount: () => failedCount }
}
