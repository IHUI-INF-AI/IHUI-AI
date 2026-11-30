#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * check-host-port-equivalence.mjs — 小程序端口等价层只读门禁。
 *
 * 校验 `scripts/data/host-port-equivalence.json`：
 * 1. 每条 entry 的键集合恰为 {port, rnImpl, miniappImpl, semantics, evidence}；
 * 2. `port` 能映射回 packages/types/src/app-host-ports.ts 里真实声明的端口类型
 *    （onNavigate→OnNavigate / onToast→OnToast / onAudio→AudioPort …）；
 * 3. 两端实现文件真实存在（相对仓库根）；
 * 4. semantics / evidence 非空；
 * 5. 必覆盖 onNavigate / onToast / onAudio；types 里若新增未登记的 Port 类型也判红；
 * 6. 每个已映射端口类型必须有归宿：真实实现（ports）或显式 capability-off（reserved）；
 *    reserved 条目必须 status=capability-off 且 reason/evidence 非空，不能与真实实现重复。
 *
 * 只读：不写盘、不改树。缺项 exit 1。
 *
 * 用法：
 *   node scripts/check-host-port-equivalence.mjs
 *   node scripts/check-host-port-equivalence.mjs --json
 *   node scripts/check-host-port-equivalence.mjs --gate
 *   node scripts/check-host-port-equivalence.mjs --table <path> --root <dir>
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
export const REPO = resolve(HERE, '..')
export const DEFAULT_TABLE = join(REPO, 'scripts', 'data', 'host-port-equivalence.json')
const TYPES_FILE = join(REPO, 'packages', 'types', 'src', 'app-host-ports.ts')

const ENTRY_KEYS = ['port', 'rnImpl', 'miniappImpl', 'semantics', 'evidence']
/** 显式 capability-off 的保留端口条目：类型与运行时键已声明，但当前没有真实消费/实现。 */
const RESERVED_KEYS = ['port', 'type', 'status', 'reason', 'evidence']
const RESERVED_STATUS = 'capability-off'

/** port 运行时键 → types 包里的端口类型声明名 */
export const PORT_TYPE_DECLARATIONS = {
  onNavigate: 'OnNavigate',
  onToast: 'OnToast',
  onAudio: 'AudioPort',
  onSession: 'SessionPort',
  onKv: 'KvPort',
  onAsyncKv: 'AsyncKvPort',
  onMedia: 'MediaPort',
  onUi: 'UiPort',
  onList: 'ListPort',
}

/** 本表至少覆盖的端口面（任务硬要求）。 */
export const REQUIRED_PORTS = ['onNavigate', 'onToast', 'onAudio']

function issue(code, detail) {
  return { code, detail }
}

function readTypesSource(typesPath = TYPES_FILE) {
  if (!existsSync(typesPath)) return null
  return readFileSync(typesPath, 'utf8')
}

function declaredPortTypes(typesSource) {
  if (!typesSource) return new Set()
  const names = new Set()
  const pattern = /export\s+(?:interface|type)\s+([A-Za-z0-9_$]+)/g
  let match
  while ((match = pattern.exec(typesSource))) {
    const name = match[1]
    if (/^On[A-Z]/.test(name) || /Port$/.test(name)) names.add(name)
  }
  return names
}

function entryKeySetOk(entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false
  const keys = Object.keys(entry).sort()
  if (keys.length !== ENTRY_KEYS.length) return false
  return keys.every((key, index) => key === [...ENTRY_KEYS].sort()[index])
}

/**
 * @param {{ tablePath?: string, root?: string, typesPath?: string }} [options]
 */
export function validateHostPortEquivalence(options = {}) {
  const root = options.root ?? REPO
  const tablePath = options.tablePath ?? DEFAULT_TABLE
  const typesPath = options.typesPath ?? join(root, 'packages', 'types', 'src', 'app-host-ports.ts')
  const issues = []

  if (!existsSync(tablePath)) {
    return {
      ok: false,
      entries: 0,
      issues: [issue('table-missing', `等价表不存在：${tablePath}`)],
      portKeys: [],
      declaredTypes: [],
    }
  }

  let table
  try {
    table = JSON.parse(readFileSync(tablePath, 'utf8'))
  } catch (error) {
    return {
      ok: false,
      entries: 0,
      issues: [issue('table-invalid-json', `${tablePath}: ${String(error.message ?? error)}`)],
      portKeys: [],
      declaredTypes: [],
    }
  }

  if (!table || typeof table !== 'object' || !Array.isArray(table.ports)) {
    return {
      ok: false,
      entries: 0,
      issues: [issue('table-shape', '顶层必须是对象且包含 ports 数组')],
      portKeys: [],
      declaredTypes: [],
    }
  }

  const typesSource = readTypesSource(typesPath)
  const declared = declaredPortTypes(typesSource)
  const declaredForReport = [...declared].sort()
  const mappedTypes = new Set(Object.values(PORT_TYPE_DECLARATIONS))

  if (!typesSource) {
    issues.push(issue('types-missing', `端口类型源不存在：${typesPath}`))
  } else {
    for (const typeName of declared) {
      if (!mappedTypes.has(typeName)) {
        issues.push(
          issue(
            'unmapped-port-type',
            `types 声明了 ${typeName}，但 check-host-port-equivalence 未登记其运行时键（键集合已漂移）`,
          ),
        )
      }
    }
    for (const typeName of mappedTypes) {
      if (!declared.has(typeName)) {
        issues.push(
          issue('port-type-missing', `映射里的 ${typeName} 在 app-host-ports.ts 中未声明`),
        )
      }
    }
  }

  if (table.reserved !== undefined && !Array.isArray(table.reserved)) {
    issues.push(issue('table-shape', 'reserved 必须是数组'))
  }
  const entries = table.ports
  const reservedEntries = Array.isArray(table.reserved) ? table.reserved : []
  const portKeys = new Set()
  const reservedPortKeys = new Set()

  entries.forEach((entry, index) => {
    const label = `ports[${index}]`
    if (!entryKeySetOk(entry)) {
      issues.push(
        issue(
          'entry-shape',
          `${label} 键集合必须恰为 ${ENTRY_KEYS.join(' / ')}（实际：${entry && typeof entry === 'object' ? Object.keys(entry).join(' / ') : String(entry)}）`,
        ),
      )
      return
    }

    const { port, rnImpl, miniappImpl, semantics, evidence } = entry
    portKeys.add(port)

    const typeName = PORT_TYPE_DECLARATIONS[port]
    if (!typeName) {
      issues.push(issue('unknown-port', `${label}.port=${port} 不是 app-host-ports.ts 的端口键`))
    } else if (!declared.has(typeName)) {
      issues.push(
        issue('port-type-missing', `${label}.port=${port} 映射到 ${typeName}，但该类型未声明`),
      )
    }

    if (typeof semantics !== 'string' || !semantics.trim()) {
      issues.push(issue('empty-semantics', `${label}.semantics 不能为空`))
    }
    if (typeof evidence !== 'string' || !evidence.trim()) {
      issues.push(issue('empty-evidence', `${label}.evidence 不能为空`))
    }

    for (const [field, rel] of [
      ['rnImpl', rnImpl],
      ['miniappImpl', miniappImpl],
    ]) {
      if (typeof rel !== 'string' || !rel.trim()) {
        issues.push(issue('missing-impl', `${label}.${field} 不能为空`))
        continue
      }
      if (!existsSync(join(root, rel))) {
        issues.push(issue('missing-impl', `${label}.${field} 文件不存在：${rel}`))
      }
    }
  })

  reservedEntries.forEach((entry, index) => {
    const label = `reserved[${index}]`
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      issues.push(issue('reserved-shape', `${label} 必须是对象`))
      return
    }
    const keys = Object.keys(entry).sort()
    const expected = [...RESERVED_KEYS].sort()
    if (keys.length !== expected.length || !keys.every((key, i) => key === expected[i])) {
      issues.push(
        issue(
          'reserved-shape',
          `${label} 键集合必须恰为 ${RESERVED_KEYS.join(' / ')}（实际：${keys.join(' / ')}）`,
        ),
      )
      return
    }

    const { port, type, status, reason, evidence } = entry
    if (typeof port !== 'string' || !port.trim()) {
      issues.push(issue('reserved-shape', `${label}.port 不能为空`))
      return
    }
    reservedPortKeys.add(port)

    if (portKeys.has(port)) {
      issues.push(
        issue('reserved-port-implemented', `${label}.port=${port} 已有真实实现条目，不能再标 capability-off`),
      )
    }
    const mappedType = PORT_TYPE_DECLARATIONS[port]
    if (!mappedType) {
      issues.push(issue('unknown-reserved-port', `${label}.port=${port} 不是 app-host-ports.ts 的端口键`))
    } else if (type !== mappedType) {
      issues.push(
        issue('reserved-type-mismatch', `${label}.type=${type} 与映射 ${mappedType} 不一致`),
      )
    }
    if (status !== RESERVED_STATUS) {
      issues.push(
        issue('invalid-reserved-status', `${label}.status 必须为 ${RESERVED_STATUS}（实际：${status}）`),
      )
    }
    if (typeof reason !== 'string' || !reason.trim()) {
      issues.push(issue('empty-reason', `${label}.reason 不能为空`))
    }
    if (typeof evidence !== 'string' || !evidence.trim()) {
      issues.push(issue('empty-evidence', `${label}.evidence 不能为空`))
    }
  })

  // 每个已映射的端口类型都必须有归宿：要么真实实现（ports），要么显式 capability-off（reserved）。
  // 不允许"类型声明了腿、表里既没实现也没标缺"的悬空状态。
  for (const [port, typeName] of Object.entries(PORT_TYPE_DECLARATIONS)) {
    if (!portKeys.has(port) && !reservedPortKeys.has(port)) {
      issues.push(
        issue(
          'uncovered-port-type',
          `${typeName}（${port}）既没有真实实现条目，也没有 capability-off 保留条目`,
        ),
      )
    }
  }

  for (const port of REQUIRED_PORTS) {
    if (!portKeys.has(port)) {
      issues.push(issue('missing-port-coverage', `等价表缺少必覆盖端口：${port}`))
    }
  }

  return {
    ok: issues.length === 0,
    entries: entries.length,
    reserved: reservedEntries.length,
    issues,
    portKeys: [...portKeys].sort(),
    reservedPortKeys: [...reservedPortKeys].sort(),
    declaredTypes: declaredForReport,
  }
}

export function formatReport(result) {
  const lines = []
  if (result.ok) {
    lines.push(
      `[host-port-equivalence] ✅ entries=${result.entries} reserved=${result.reserved ?? 0} ports=${result.portKeys.join(',')} capability-off=${result.reservedPortKeys.join(',') || '(none)'}`,
    )
    return lines.join('\n')
  }
  lines.push(
    `[host-port-equivalence] ❌ entries=${result.entries} reserved=${result.reserved ?? 0} issues=${result.issues.length} ports=${result.portKeys.join(',') || '(none)'}`,
  )
  for (const item of result.issues) {
    lines.push(`  - ${item.code}: ${item.detail}`)
  }
  return lines.join('\n')
}

export const SUMMARY = { REQUIRED_PORTS, ENTRY_KEYS, RESERVED_KEYS, RESERVED_STATUS }

export const __test__ = {
  validateHostPortEquivalence,
  SUMMARY,
}

function parseArgs(argv) {
  const options = { json: false, gate: false, tablePath: undefined, root: undefined }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--json') options.json = true
    else if (arg === '--gate') options.gate = true
    else if (arg === '--table') options.tablePath = argv[++i]
    else if (arg === '--root') options.root = argv[++i]
  }
  return options
}

const isMain =
  process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))

if (isMain) {
  const options = parseArgs(process.argv.slice(2))
  const result = validateHostPortEquivalence({
    tablePath: options.tablePath ? resolve(options.tablePath) : DEFAULT_TABLE,
    root: options.root ? resolve(options.root) : REPO,
  })

  if (options.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
  } else if (options.gate) {
    process.stdout.write(
      result.ok
        ? `[host-port-equivalence] ✅ entries=${result.entries} reserved=${result.reserved ?? 0} issues=0\n`
        : `[host-port-equivalence] ❌ entries=${result.entries} reserved=${result.reserved ?? 0} issues=${result.issues.length}\n`,
    )
    if (!result.ok) {
      for (const item of result.issues) process.stderr.write(`  - ${item.code}: ${item.detail}\n`)
    }
  } else {
    process.stdout.write(`${formatReport(result)}\n`)
  }

  process.exit(result.ok ? 0 : 1)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
