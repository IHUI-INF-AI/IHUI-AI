// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 从本机正在运行的 WorkBuddy 桌面版提取当前登录账号,转成账号池标准导入 JSON。
 *
 * 落点(2026-10-23 实测,2026-12-28 5.13.2 迁移修正):
 * - 新版登录会话:国内版 ~/.workbuddy/auth/workbuddy-desktop.info、国际版 ~/.workbuddy-ai/auth/workbuddy-desktop-ai.info
 * - 旧版落点:%LOCALAPPDATA%\CodeBuddyExtension\Data\Public\auth\workbuddy-desktop[-ai].info(保留兜底读取)
 * - 令牌字段是 $wbEncrypted 信封,密钥只存在于 WorkBuddy 主进程(原生 workbuddyStorage)。
 *   因此必须:给运行中的主进程开 Node Inspector → 取 loggerGet() → 归一化密钥 → 字段解密。
 *
 * 边界:
 * - 只读本机文件 + 只对主进程做一次 Runtime.evaluate(取 bootstrap),取完立刻 _debugEnd();
 * - 返回值与错误信息绝不包含令牌明文,只给 uid / 昵称 / 到期 / 指纹;
 * - 国际版若令牌未带 domain 声明,realm 会落 CN(错域),这里显式拒绝而不是静默导入。
 */
import fs from 'node:fs'
import { sleep } from './script-utils.mjs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'

const INSPECTOR_PORT = 9229
const INSPECTOR_BASE = `http://127.0.0.1:${INSPECTOR_PORT}`
/** 旧版统一落点(5.12 及以前):仅作兜底读取,不再作为首选 */
export const LEGACY_AUTH_DIR = path.join(
  os.homedir(),
  'AppData',
  'Local',
  'CodeBuddyExtension',
  'Data',
  'Public',
  'auth',
)
/** 5.13.2 起按版本分目录:国内 ~/.workbuddy/auth,国际 ~/.workbuddy-ai/auth */
export const AUTH_DIR_BY_EDITION = Object.freeze({
  workbuddy: path.join(os.homedir(), '.workbuddy', 'auth'),
  'workbuddy-ai': path.join(os.homedir(), '.workbuddy-ai', 'auth'),
})
/** 兼容旧引用:国内版目录即默认 AUTH_DIR */
export const AUTH_DIR = AUTH_DIR_BY_EDITION.workbuddy
export const AUTH_FILE_BY_EDITION = {
  workbuddy: 'workbuddy-desktop.info',
  'workbuddy-ai': 'workbuddy-desktop-ai.info',
}

class ExtractError extends Error {
  constructor(message, code = 'extract-failed') {
    super(message)
    this.code = code
  }
}

async function withTimeout(promise, ms, label) {
  let timer
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new ExtractError(`${label} 超时(${ms}ms)`, 'timeout')), ms)
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

/** 从 CIM 行解析主进程(纯函数,便于测试主进程无 --user-data-dir 的真实形状) */
function resolveMainProcessesFromRows(rows) {
  const list = (Array.isArray(rows) ? rows : [rows]).filter(
    (row) => Number.isInteger(Number(row?.ProcessId)) && Number(row.ProcessId) > 0,
  )
  const byPid = new Map(list.map((row) => [Number(row.ProcessId), row]))

  const result = new Map()
  for (const row of list) {
    const commandLine = typeof row?.CommandLine === 'string' ? row.CommandLine : ''
    const m = commandLine.match(/--user-data-dir=(?:"([^"]+)"|(\S+))/)
    if (!m) continue
    const userDataDir = m[1] ?? m[2]
    let pid = Number(row.ProcessId)
    const seen = new Set()
    while (!seen.has(pid)) {
      seen.add(pid)
      const current = byPid.get(pid)
      const line = typeof current?.CommandLine === 'string' ? current.CommandLine : ''
      if (!line.includes('--type=')) break
      const parent = Number(current?.ParentProcessId)
      if (!byPid.has(parent)) break
      pid = parent
    }
    const rootLine = byPid.get(pid)?.CommandLine ?? ''
    if (rootLine.includes('--type=')) continue
    result.set(`${pid}|${userDataDir}`, { pid, userDataDir })
  }
  return [...result.values()]
}

/**
 * 读取运行中的 WorkBuddy 主进程。
 *
 * 实测(5.8.3):主进程(browser)命令行只有一个 exe 路径,**没有** --user-data-dir;
 * 该参数只出现在 gpu/renderer/utility 等子进程上。因此按"带 --user-data-dir 的子进程 →
 * 沿 ParentProcessId 上溯到 WorkBuddy 根进程"来定位主进程,并按 user-data-dir 去重。
 */
/**
 * 「探测失败」与「确实 0 个主进程」是两件事(2026-11-06 现读):CIM 查询抛错/15s 超时、
 * 空输出、JSON 解析失败原来一律吞成 [],下游把"量不到"写成"未发现主进程"并落到确定文案。
 * 这里给返回数组挂一个非索引属性,既有调用方按数组消费(长度/遍历/解构)逐字不变,
 * 需要区分的一方能读到 probe.ok=false ⇒ 归「未判定」,不冒充 0。
 */
function withProbe(rows, probe) {
  rows.probe = probe
  return rows
}

const WB_EDITION_OPTIONS = Object.keys(AUTH_FILE_BY_EDITION)
// 进程名 ↔ 版本登记(2026-11-11 本机取证):国际版主进程 exe = WorkBuddyAI.exe
// (子进程 --user-data-dir=~/.workbuddy-ai/app,crashpad 注解 uid=51872886-… 坐实)。
// 此前 CIM 只认 'WorkBuddy.exe' ⇒ AI 版明明在跑也判「未发现主进程」,池挂不上它的票
// —— 能力断裂:版本表/快照文件名早已登记,进程发现没跟上。探测面由本表派生(§0.6)。
export const WB_EXE_BY_EDITION = Object.freeze({
  workbuddy: 'WorkBuddy-app.exe',
  'workbuddy-ai': 'WorkBuddyAI.exe',
})
/** 5.12 及以前国内版主进程名 WorkBuddy.exe:保留旧名以兼容旧安装 */
export const WB_LEGACY_EXE_NAMES = Object.freeze(['WorkBuddy.exe'])

export function listWorkbuddyMainProcesses(execFileImpl = execFileSync) {
  if (process.platform !== 'win32')
    return withProbe([], { ok: true, reason: '非 win32 平台不适用' })
  // 进程名清单由 WB_EXE_BY_EDITION 派生(§0.6):新增版本档,探测面自动跟上
  // WQL 字符串用双引号(WQL 认单引号也认双引号,但双引号进 PowerShell 单引号串零转义,
  // 逐字符传到 CIM 层 —— 2026-11-11 实测:反斜杠转义双引号形态在 execFile argv 通道被吃掉)
  const nameFilter = [...Object.values(WB_EXE_BY_EDITION), ...WB_LEGACY_EXE_NAMES]
    .map((n) => `Name="${n}"`)
    .join(' OR ')
  // 0 个匹配进程时 Get-CimInstance 管道没有输出对象,裸 ConvertTo-Json 会输出空串,
  // 与"探测失败"混为一谈 ⇒ 用 @(...) 包成数组再 -InputObject,保证 0 个也明确输出 []。
  const script =
    '$ErrorActionPreference="Stop";' +
    `$rows = @(Get-CimInstance Win32_Process -Filter '${nameFilter}' | ` +
    'Select-Object ProcessId,ParentProcessId,CommandLine); ' +
    'ConvertTo-Json -InputObject $rows -Compress -Depth 4'
  let out = ''
  try {
    out = execFileImpl('pwsh', ['-NoProfile', '-Command', script], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 15000,
    })
  } catch (e) {
    return withProbe([], {
      ok: false,
      reason: `CIM 探测抛错或 15s 窗口超时(${String(e?.code ?? e?.message ?? '未知').slice(0, 80)})`,
    })
  }
  if (!out.trim()) return withProbe([], { ok: false, reason: 'CIM 输出为空,量不到进程' })
  let rows
  try {
    rows = JSON.parse(out)
  } catch {
    return withProbe([], { ok: false, reason: 'CIM 输出不是合法 JSON' })
  }
  return withProbe(resolveMainProcessesFromRows(rows), { ok: true })
}

/** user-data-dir → 版本:'workbuddy'(国内) / 'workbuddy-ai'(国际)。判不出返回 null */
export function resolveEdition(userDataDir) {
  const p = String(userDataDir || '')
    .replace(/\\/g, '/')
    .toLowerCase()
  if (p.includes('/.workbuddy-ai')) return 'workbuddy-ai'
  if (p.includes('/.workbuddy/')) return 'workbuddy'
  return null
}

/**
 * 版本 → 登录会话文件绝对路径(2026-10-29 立)。
 * 提取端与「一键切号」写回端必须同一条拼接:版本表若加档,两侧一起跟上,不许再抄第二份。
 * 未知版本 ⇒ 点名抛错,绝不把 undefined 拼进路径继续往下跑。
 */
function editionAuthFileName(edition) {
  const fileName = Object.prototype.hasOwnProperty.call(AUTH_FILE_BY_EDITION, edition)
    ? AUTH_FILE_BY_EDITION[edition]
    : null
  if (typeof fileName !== 'string' || fileName === '') {
    throw new ExtractError(
      `未知的 WorkBuddy 版本:${JSON.stringify(edition)}(可选:${Object.keys(AUTH_FILE_BY_EDITION).join(' | ')})`,
      'edition-undetermined',
    )
  }
  return fileName
}

/** 新版规范落点(纯拼接,不探盘;单测以它为准) */
export function workbuddyAuthFilePath(edition) {
  return path.join(AUTH_DIR_BY_EDITION[edition], editionAuthFileName(edition))
}

/** 实读落点:新版存在用新版;不存在而旧版存在时兜底旧版;都不存在返回新版规范路径供报错 */
export function resolveWorkbuddyAuthFilePath(edition) {
  const fileName = editionAuthFileName(edition)
  const candidates = [
    path.join(AUTH_DIR_BY_EDITION[edition], fileName),
    path.join(LEGACY_AUTH_DIR, fileName),
  ]
  return candidates.find((p) => fs.existsSync(p)) ?? candidates[0]
}

export function normalizeAtRestKey(atRestSecretKey) {
  const key = crypto.createHash('sha256').update(String(atRestSecretKey), 'utf8').digest()
  const keyId = crypto.createHash('sha256').update(key).digest('hex').slice(0, 16)
  return { key, keyId }
}

function lp(s) {
  const b = Buffer.from(s, 'utf8')
  const n = Buffer.alloc(4)
  n.writeUInt32BE(b.length)
  return Buffer.concat([n, b])
}

function u32(n) {
  const b = Buffer.alloc(4)
  b.writeUInt32BE(n)
  return b
}

/** sym-v1 / field 帧的 AAD(与 WorkBuddy app-lifetime-job 的实现逐字节同形) */
function buildFieldAad(keyId) {
  return Buffer.concat([
    Buffer.from('WB-AAD\0', 'ascii'),
    Buffer.from([1]),
    lp('WBEV1'),
    lp('sym-v1'),
    u32(1),
    lp(keyId),
    Buffer.from([2]),
    Buffer.from([0]),
    Buffer.from([0]),
  ])
}

export function sealFieldForTest(plaintext, key, keyId, nonce = crypto.randomBytes(12)) {
  const cipher = crypto.createCipheriv('aes-256-gcm', key, nonce, { authTagLength: 16 })
  cipher.setAAD(buildFieldAad(keyId))
  const ciphertext = Buffer.concat([cipher.update(Buffer.from(plaintext, 'utf8')), cipher.final()])
  return {
    $wbEncrypted: 1,
    envelope: Buffer.from(
      JSON.stringify({
        suite: 1,
        keyId,
        nonce: nonce.toString('base64'),
        authTag: cipher.getAuthTag().toString('base64'),
        ciphertext: ciphertext.toString('base64'),
      }),
      'utf8',
    ).toString('base64'),
  }
}

function openField(wrapper, key, keyId) {
  const envelope = JSON.parse(Buffer.from(wrapper.envelope, 'base64').toString('utf8'))
  if (envelope.suite !== 1)
    throw new ExtractError(`不支持的加密套件 ${envelope.suite}`, 'unsupported-suite')
  if (envelope.keyId !== keyId)
    throw new ExtractError('字段 keyId 与本机主密钥不匹配', 'key-mismatch')
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(envelope.nonce, 'base64'),
    {
      authTagLength: 16,
    },
  )
  decipher.setAAD(buildFieldAad(keyId))
  decipher.setAuthTag(Buffer.from(envelope.authTag, 'base64'))
  return Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8')
}

export function decryptSessionTree(node, key, keyId) {
  if (!node || typeof node !== 'object') return node
  if (node.$wbEncrypted === 1) return openField(node, key, keyId)
  const out = Array.isArray(node) ? [] : {}
  for (const [k, v] of Object.entries(node)) out[k] = decryptSessionTree(v, key, keyId)
  return out
}

/** 必须作为凭证剔除/重封的两个路径(写回端与提取端共用,单源) */
export const WB_CREDENTIAL_PATHS = Object.freeze(['auth.accessToken', 'auth.refreshToken'])

/**
 * 收集原始树里 $wbEncrypted===1 节点的路径(2026-10-28 立,本机实测密封面稳定)。
 * 路径格式:点分 + 数组下标方括号,如 `auth.accessToken`、`accounts[0].nickname`。
 */
export function collectSealedPaths(node, prefix = '', out = []) {
  if (!node || typeof node !== 'object') return out
  if (node.$wbEncrypted === 1) {
    if (prefix) out.push(prefix)
    return out
  }
  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i += 1) collectSealedPaths(node[i], `${prefix}[${i}]`, out)
    return out
  }
  for (const [k, v] of Object.entries(node)) {
    collectSealedPaths(v, prefix ? `${prefix}.${k}` : k, out)
  }
  return out
}

/** 路径段黑名单:写侧一旦放进这三段就是原型污染,读侧也不允许沿原型链取。 */
const UNSAFE_PATH_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

/**
 * 点分 + 方括号下标路径 → 段数组(2026-10-29 立)。
 * 语法就是 collectSealedPaths 吐出的那一种(`auth.accessToken`、`accounts[0].nickname`),
 * 两把必须互逆对账 —— 别在消费方再发明第二套路径拼法。
 */
function parseSealedPath(jsonPath) {
  const text = String(jsonPath ?? '')
  const bad = (reason) =>
    new ExtractError(`路径形态不合法(${reason}):${JSON.stringify(jsonPath)}`, 'extract-failed')
  if (text === '') throw bad('空路径')
  const segments = []
  let i = 0
  while (i < text.length) {
    if (text[i] === '[') {
      const close = text.indexOf(']', i)
      if (close < 0) throw bad('方括号未闭合')
      const digits = text.slice(i + 1, close)
      if (!/^\d+$/.test(digits)) throw bad('方括号内不是数组下标')
      segments.push(Number(digits))
      i = close + 1
      if (i >= text.length) break
      if (text[i] === '.') {
        i += 1
        if (i >= text.length) throw bad('以 . 结尾')
      } else if (text[i] !== '[') throw bad('下标后必须接 . 或 [')
    } else {
      let end = i
      while (end < text.length && text[end] !== '.' && text[end] !== '[') end += 1
      const key = text.slice(i, end)
      if (key === '') throw bad('存在空的路径段')
      if (UNSAFE_PATH_KEYS.has(key)) throw bad(`路径段 ${key} 属原型污染风险,拒绝`)
      segments.push(key)
      i = end
      if (i === text.length) break
      if (text[i] === '.') {
        i += 1
        if (i === text.length) throw bad('以 . 结尾')
      }
    }
  }
  if (segments.length === 0) throw bad('没有任何路径段')
  return segments
}

/** 按段取值:任一层不存在或类型对不上 ⇒ undefined(读侧要能判"这格没有",不抛)。 */
export function getPathByJsonPath(node, jsonPath) {
  const segments = parseSealedPath(jsonPath)
  let cursor = node
  for (const seg of segments) {
    if (cursor === null || typeof cursor !== 'object') return undefined
    if (Array.isArray(cursor) !== Number.isInteger(seg)) return undefined
    if (!Object.prototype.hasOwnProperty.call(cursor, seg)) return undefined
    cursor = cursor[seg]
  }
  return cursor
}

/**
 * 按段写值,返回根节点。中间层缺失时创建(数字段 ⇒ 数组,否则 ⇒ 对象);
 * 黑名单段在解析阶段就抛出 ⇒ 根节点一个键都不会被改动(越权用例断言的是副作用没发生)。
 */
export function setPathByJsonPath(node, jsonPath, value) {
  const segments = parseSealedPath(jsonPath)
  if (node === null || typeof node !== 'object' || Array.isArray(node)) {
    throw new ExtractError(
      `setPathByJsonPath 的根节点必须是对象:${JSON.stringify(jsonPath)}`,
      'extract-failed',
    )
  }
  let cursor = node
  for (let i = 0; i < segments.length - 1; i += 1) {
    const seg = segments[i]
    const wantArray = Number.isInteger(segments[i + 1])
    const child = Object.prototype.hasOwnProperty.call(cursor, seg) ? cursor[seg] : undefined
    if (child === null || typeof child !== 'object') {
      cursor[seg] = wantArray ? [] : {}
    } else if (Array.isArray(child) !== wantArray) {
      throw new ExtractError(
        `路径段 ${JSON.stringify(seg)} 上已存在${Array.isArray(child) ? '数组' : '对象'},而下一段要的是${wantArray ? '数组' : '对象'} ⇒ 拒绝覆盖已有数据:${JSON.stringify(jsonPath)}`,
        'extract-failed',
      )
    }
    cursor = cursor[seg]
  }
  cursor[segments[segments.length - 1]] = value
  return node
}

/**
 * 解密树 → 会话模板:深拷贝后仅剔除 auth.accessToken / auth.refreshToken 两个键。
 * 其余全部保留(nickname/phoneNumber 的明文值也留着 —— 入池后随 secretsEnc 加密存储)。
 * 非对象入参返回 null。
 */
function buildSessionTemplate(decryptedTree) {
  if (!decryptedTree || typeof decryptedTree !== 'object' || Array.isArray(decryptedTree))
    return null
  const clone = JSON.parse(JSON.stringify(decryptedTree))
  if (clone.auth && typeof clone.auth === 'object' && !Array.isArray(clone.auth)) {
    delete clone.auth.accessToken
    delete clone.auth.refreshToken
  }
  return clone
}

async function waitForInspector(pid, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs
  let lastErr = null
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${INSPECTOR_BASE}/json/list`)
      if (res.ok) {
        const list = await res.json()
        const target = list.find((t) => t.webSocketDebuggerUrl)
        if (target) return target
      }
    } catch (e) {
      lastErr = e
    }
    await sleep(120)
  }
  throw new ExtractError(
    `无法连接 WorkBuddy 调试端口 ${INSPECTOR_PORT}${lastErr ? `: ${lastErr.message}` : ''}`,
    'inspector-unreachable',
  )
}

async function evaluateOnTarget(target, expression) {
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await withTimeout(
    new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true })
      ws.addEventListener(
        'error',
        () => reject(new ExtractError('调试 WebSocket 连接失败', 'inspector-ws')),
        {
          once: true,
        },
      )
    }),
    5000,
    '连接调试通道',
  )
  try {
    const reply = await withTimeout(
      new Promise((resolve) => {
        ws.addEventListener(
          'message',
          (event) => {
            const msg = JSON.parse(event.data)
            if (msg.id === 1) resolve(msg)
          },
          { once: false },
        )
        ws.send(
          JSON.stringify({
            id: 1,
            method: 'Runtime.evaluate',
            params: { expression, returnByValue: true, awaitPromise: true },
          }),
        )
      }),
      8000,
      '调试求值',
    )
    if (reply.error)
      throw new ExtractError(`调试求值失败: ${reply.error.message}`, 'inspector-eval')
    const result = reply.result
    if (result?.exceptionDetails) {
      throw new ExtractError(
        `调试求值异常: ${result.exceptionDetails.exception?.description ?? result.exceptionDetails.text}`,
        'inspector-exception',
      )
    }
    return result?.result?.value
  } finally {
    try {
      ws.close()
    } catch {
      /* 连接可能已关闭 */
    }
  }
}

/** 给运行中的主进程开 Inspector,取 at-rest bootstrap;无论成败都关闭调试通道 */
export async function readAtRestBootstrap(pid) {
  let opened = false
  try {
    process._debugProcess(pid)
    opened = true
  } catch (e) {
    throw new ExtractError(
      `无法给 WorkBuddy 主进程(pid=${pid})开启调试通道: ${e instanceof Error ? e.message : String(e)}`,
      'inspector-attach',
    )
  }
  try {
    const target = await waitForInspector(pid)
    const actualPid = await evaluateOnTarget(target, 'process.pid')
    if (String(actualPid) !== String(pid)) {
      throw new ExtractError(
        `${INSPECTOR_PORT} 已被其他进程占用(实际 pid=${actualPid},期望 ${pid})`,
        'inspector-port-conflict',
      )
    }
    const expr =
      "(()=>{const r=typeof require==='function'?require:process.mainModule.require;" +
      "const e=r('electron');return JSON.stringify(e.workbuddyStorage.loggerGet())})()"
    const raw = await evaluateOnTarget(target, expr)
    if (typeof raw !== 'string')
      throw new ExtractError('主进程未返回凭据保护 bootstrap', 'bad-bootstrap')
    const bootstrap = JSON.parse(JSON.parse(raw))
    if (!bootstrap || typeof bootstrap.atRestSecretKey !== 'string' || !bootstrap.atRestSecretKey) {
      throw new ExtractError('bootstrap 缺少 atRestSecretKey', 'bad-bootstrap')
    }
    return bootstrap
  } finally {
    if (opened) {
      try {
        const target = await waitForInspector(pid, 2000)
        await evaluateOnTarget(target, 'process._debugEnd()')
      } catch {
        /* 端口可能已被主进程自行关闭 */
      }
    }
  }
}

function decodeJwtClaims(token) {
  const parts = String(token || '').split('.')
  if (parts.length !== 3) return null
  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
  } catch {
    return null
  }
}

/**
 * 国际版必须能确认 workbuddy.ai 域,否则下游 resolveRealm('') 会把号落 CN(错域)。
 * 取材面(2026-11-11 取证修正):
 *  ① JWT claims.domain / claims.data.domain —— 旧版唯一来源;
 *  ② 会话明文 auth.domain —— 本机 AI 版(5.9.3)实读 auth.domain="www.workbuddy.ai",
 *     而 accessToken/refreshToken 的 envelope 是密封包装{"suite":1,"keyId":…}、**不是 JWT**,
 *     ① 对真票恒不可得 ⇒ AI 版历史上必然全部 realm-undetermined(能力断裂,不是票坏)。
 * 两臂都拿不到 ⇒ 照旧拒(§0.3,"拿不到域"绝不静默放行)。
 */
function assertRealmMatchesEdition(edition, claims, fallbackDomain = null) {
  if (edition !== 'workbuddy-ai') return
  const data = claims && typeof claims === 'object' ? claims.data : undefined
  const domain =
    (typeof claims?.domain === 'string' && claims.domain) ||
    (data && typeof data === 'object' && typeof data.domain === 'string' && data.domain) ||
    (typeof fallbackDomain === 'string' && fallbackDomain) ||
    ''
  if (!/workbuddy\.ai$/i.test(domain.trim())) {
    throw new ExtractError(
      '国际版域声明取不到(令牌 claims 与 auth.domain 两臂皆空),导入后会被按国内域转发;不要把该号入池',
      'realm-undetermined',
    )
  }
}

import { fingerprintOf } from './auth-entry-fields.mjs'

/**
 * 主进程候选消歧(纯函数,零 IO):单候选直取;多候选必须点名版本(IHUI_WB_EDITION/opts.edition)，
 * 点不动就抛 ambiguous-process(文案带实际版本清单,调用方一眼看得见撞了哪几版)。
 * 抛错返回值不区分 —— 一切"取不到"的出口都带原因(§0.3)。
 */
function chooseWorkbuddyMain(mains, wantEdition = null) {
  if (mains.length === 0) {
    throw new ExtractError(
      `未发现运行中的 WorkBuddy 主进程(探测面=${WB_EDITION_OPTIONS.map((k) => WB_EXE_BY_EDITION[k]).join('/')});请先启动并登录 WorkBuddy`,
      'not-running',
    )
  }
  if (mains.length === 1) return mains[0]
  const chosen = wantEdition
    ? mains.filter((m) => resolveEdition(m.userDataDir) === wantEdition)
    : []
  if (chosen.length !== 1) {
    throw new ExtractError(
      `发现 ${mains.length} 个 WorkBuddy 主进程(${mains.map((m) => resolveEdition(m.userDataDir) ?? '?').join(', ')}),不确定取哪一个;请只保留一个再重试,或点名版本(IHUI_WB_EDITION=workbuddy|workbuddy-ai)`,
      'ambiguous-process',
    )
  }
  return chosen[0]
}

/**
 * 号池统一名单一出口(2026-10-28 立,2026-11-11 抽出):官方绑定手机号优先,
 * 其次昵称,最后 `workbuddy-<uid 前 8>`。Keycloak JWT 的 preferred_username 即注册手机号
 * 全号;昵称/脱敏值不得当统一名。载荷名与 meta 名必须同源,故两处都调本函数。
 */
function workbuddyUnifiedName({ account, claims }) {
  const nickname = typeof account.nickname === 'string' ? account.nickname : ''
  const pref = claims.preferred_username
  const phone = typeof pref === 'string' && /^1[3-9]\d{9}$/.test(pref) ? pref : ''
  return { phone, name: phone || nickname || `workbuddy-${String(account.uid).slice(0, 8)}` }
}

/**
 * 落库载荷单枚构造(2026-11-11 抽出纯函数,零 IO ⇒ 可离线测试):
 * 统一名 = 官方绑定手机号;域声明随行(见体内注)。edition 由调用方(已判定版本)显式传入。
 */
function buildWorkbuddyImportAccount({ account, claims, auth, token, refreshToken, edition }) {
  const { name } = workbuddyUnifiedName({ account, claims })
  // 域声明随行入池(2026-11-11 根治):池内 realm 的唯一取材是 extraMetadata.domain
  // (relay-pool-policy.domainKeyOfRow 与 workbuddy-adapter.resolveIdentity 同一把尺子),
  // 其次才是 claims.domain。国际版票的 claims 不带域 ⇒ 行里没域 ⇒ 调度器按 CN 端点刷国际版票
  // ⇒ HTTP 404 ×3 ⇒ 连续超限自动摘除(本机 51872886 实测)。auth.domain 是客户端自己的声明,
  // 提取器既已读通就必须随行:domain 不属密封键集 ⇒ 经 foreignPassthroughMetadata 落
  // extraMetadata;edition 属密封键集 ⇒ 落 secretsEnc;两侧导出均已回带 ⇒ 推生产同一个域。
  const realmDomain = typeof auth.domain === 'string' ? auth.domain.trim() : ''
  return {
    name,
    token,
    refreshToken,
    enabled: true,
    edition,
    ...(realmDomain ? { domain: realmDomain } : {}),
  }
}

/**
 * 提取当前运行中的 WorkBuddy 账号。
 * opts.edition:两版并存(稳定版+AI 版主进程同跑)时点名取哪一版;单进程时无视但校验一致。
 * @returns {{providerCode:'workbuddy', accounts:Array<object>, meta:object}}
 */
export async function extractWorkbuddyAccount({
  now = () => Date.now(),
  edition: wantEdition = process.env.IHUI_WB_EDITION?.trim() || null,
} = {}) {
  const mains = listWorkbuddyMainProcesses()
  const chosen = chooseWorkbuddyMain(mains, wantEdition)
  const { pid, userDataDir } = chosen
  const edition = resolveEdition(userDataDir)
  if (!edition) {
    throw new ExtractError(
      `无法从 --user-data-dir 判定版本: ${userDataDir}`,
      'edition-undetermined',
    )
  }
  if (wantEdition && wantEdition !== edition) {
    throw new ExtractError(
      `点名版本=${wantEdition} 与实际运行版本=${edition} 不一致`,
      'edition-mismatch',
    )
  }
  const authFile = resolveWorkbuddyAuthFilePath(edition)
  if (!fs.existsSync(authFile)) {
    throw new ExtractError(`未找到登录会话文件: ${authFile}`, 'auth-file-missing')
  }

  const bootstrap = await readAtRestBootstrap(pid)
  const { key, keyId } = normalizeAtRestKey(bootstrap.atRestSecretKey)
  let session
  let rawSealedPaths
  try {
    const raw = JSON.parse(fs.readFileSync(authFile, 'utf8'))
    rawSealedPaths = collectSealedPaths(raw)
    session = decryptSessionTree(raw, key, keyId)
  } finally {
    key.fill(0)
  }

  const auth = session?.auth ?? {}
  const account = session?.account ?? {}
  const token = typeof auth.accessToken === 'string' ? auth.accessToken : ''
  const refreshToken = typeof auth.refreshToken === 'string' ? auth.refreshToken : ''
  if (!token) throw new ExtractError('会话文件里没有 accessToken', 'token-missing')
  if (!refreshToken)
    throw new ExtractError('会话文件里没有 refreshToken(到期后无法续期)', 'refresh-missing')

  const claims = decodeJwtClaims(token)
  if (!claims?.sub || String(claims.sub) !== String(account.uid ?? '')) {
    throw new ExtractError('令牌 sub 与会话 uid 不一致,拒绝导入', 'uid-mismatch')
  }
  assertRealmMatchesEdition(edition, claims, typeof auth.domain === 'string' ? auth.domain : null)

  const expiresAt = typeof claims.exp === 'number' ? new Date(claims.exp * 1000) : null
  if (expiresAt && expiresAt.getTime() <= now()) {
    throw new ExtractError(
      '当前 access token 已过期,请先在 WorkBuddy 里刷新/重新登录',
      'token-expired',
    )
  }

  // 统一名与载荷名同源:同一出口算一次,载荷与 meta 不许各算一份(§0.6)
  const { phone, name } = workbuddyUnifiedName({ account, claims })
  const epochMsToIso = (v) =>
    typeof v === 'number' && Number.isFinite(v) && v > 0 ? new Date(v).toISOString() : null
  return {
    providerCode: 'workbuddy',
    accounts: [buildWorkbuddyImportAccount({ account, claims, auth, token, refreshToken, edition })],
    meta: {
      edition,
      pid,
      uid: String(account.uid),
      name,
      phone: phone || null,
      authFile,
      tokenExpiresAt: expiresAt ? expiresAt.toISOString() : null,
      refreshExpiresAt: epochMsToIso(auth.refreshExpiresAt),
      lastRefreshAt: epochMsToIso(auth.lastRefreshTime),
      tokenFingerprint: fingerprintOf(token),
      accessTokenLength: token.length,
      refreshTokenLength: refreshToken.length,
      /**
       * 会话模板(2026-10-28 立,「一键切号」写回端用):解密树剔掉两个凭证键。
       * 只进 meta,**绝不进 accounts[]** —— 号池导入路由会把 accounts 里的未知键明文透传进
       * extraMetadata,模板(含 nickname/phoneNumber 资料)必须走 secretsEnc 加密面。
       */
      sessionTemplate: buildSessionTemplate(session),
      sealedPaths: [...new Set([...rawSealedPaths, ...WB_CREDENTIAL_PATHS])],
      templateUid: String(account.uid),
    },
  }
}

export const __test__ = {
  buildFieldAad,
  sealFieldForTest,
  openField,
  decryptSessionTree,
  normalizeAtRestKey,
  resolveEdition,
  workbuddyAuthFilePath,
  resolveWorkbuddyAuthFilePath,
  AUTH_DIR_BY_EDITION,
  LEGACY_AUTH_DIR,
  WB_LEGACY_EXE_NAMES,
  assertRealmMatchesEdition,
  decodeJwtClaims,
  fingerprintOf,
  resolveMainProcessesFromRows,
  chooseWorkbuddyMain,
  WB_EXE_BY_EDITION,
  collectSealedPaths,
  getPathByJsonPath,
  setPathByJsonPath,
  buildSessionTemplate,
  buildWorkbuddyImportAccount,
  workbuddyUnifiedName,
  WB_CREDENTIAL_PATHS,
  AUTH_DIR,
  AUTH_FILE_BY_EDITION,
  WB_EXE_BY_EDITION,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
