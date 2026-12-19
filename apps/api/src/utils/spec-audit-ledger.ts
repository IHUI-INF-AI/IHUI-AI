// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成式 UI 审计的本地追加账本（第三十二轮）。
 *
 * 为什么还要文件账本：
 * - configs 里的 events/anchor 都在同一 PostgreSQL，超级用户可以把两边一起删掉，
 *   GET 只能退化成 missing/no_production，无法证明“这里曾经有过事件”；
 * - 每条事件在数据库落库后，再往独立目录追加一行 JSONL，行内带版本、eventHash、
 *   上一行哈希和本行哈希。删数据库记录但没删账本，就能判成 ledger_ahead / orphan；
 * - 账本只是同机独立文件，不是外部 WORM：能删数据库的人如果也能删文件系统，
 *   仍可一起删。它把“单删数据库”提成“必须同时拿到数据库与文件系统”，不冒充不可篡改。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { createHash } from 'node:crypto'
import { appendFile, mkdir, readFile, readdir, rm } from 'node:fs/promises'
import { basename, join } from 'node:path'

export type AuditLedgerStatus = 'ok' | 'missing' | 'corrupt' | 'ahead' | 'behind' | 'mismatch'

export interface AuditLedgerCheck {
  status: AuditLedgerStatus
  entries: number
  latestVersion: number | null
  message: string
}

export interface AuditLedgerOverviewItem {
  specId: string | null
  file: string
  entries: number
  latestVersion: number | null
  latestAt: string | null
  corrupt: boolean
}

interface StoredLedgerEntry {
  seq: number
  at: string
  specId: string
  version: number
  eventHash: string
  prevLedgerHash: string | null
  ledgerHash: string
}

export interface AuditLedgerEventRef {
  version: number
  eventHash: string
}

function ledgerRoot(): string {
  return process.env.GEN_UI_AUDIT_LEDGER_DIR?.trim() || join(process.cwd(), '.audit-ledger')
}

function ledgerFile(specId: string): string {
  // specId 允许冒号，不能直接当 Windows 文件名；用 sha256 前缀避免非法字符和超长路径。
  const digest = createHash('sha256').update(specId).digest('hex').slice(0, 32)
  return join(ledgerRoot(), `${digest}.jsonl`)
}

function entryBody(entry: Omit<StoredLedgerEntry, 'ledgerHash'>): string {
  return JSON.stringify({
    seq: entry.seq,
    at: entry.at,
    specId: entry.specId,
    version: entry.version,
    eventHash: entry.eventHash,
    prevLedgerHash: entry.prevLedgerHash,
  })
}

function hashEntry(entry: Omit<StoredLedgerEntry, 'ledgerHash'>): string {
  return createHash('sha256').update(entryBody(entry)).digest('hex')
}

function isStoredEntry(value: unknown): value is StoredLedgerEntry {
  if (!value || typeof value !== 'object') return false
  const row = value as Record<string, unknown>
  return (
    Number.isInteger(row['seq']) &&
    typeof row['at'] === 'string' &&
    typeof row['specId'] === 'string' &&
    Number.isInteger(row['version']) &&
    typeof row['eventHash'] === 'string' &&
    (row['prevLedgerHash'] === null || typeof row['prevLedgerHash'] === 'string') &&
    typeof row['ledgerHash'] === 'string'
  )
}

function validateLedgerEntries(entries: StoredLedgerEntry[], expectedSpec: string): boolean {
  let previous: string | null = null
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index]!
    if (entry.seq !== index + 1 || entry.specId !== expectedSpec) {
      return false
    }
    if (entry.prevLedgerHash !== previous) {
      return false
    }
    const body = {
      seq: entry.seq,
      at: entry.at,
      specId: entry.specId,
      version: entry.version,
      eventHash: entry.eventHash,
      prevLedgerHash: entry.prevLedgerHash,
    }
    if (hashEntry(body) !== entry.ledgerHash) {
      return false
    }
    previous = entry.ledgerHash
  }
  return true
}

async function readEntries(specId: string): Promise<{
  exists: boolean
  entries: StoredLedgerEntry[]
  corrupt: boolean
}> {
  let raw: string
  try {
    raw = await readFile(ledgerFile(specId), 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return { exists: false, entries: [], corrupt: false }
    }
    throw error
  }

  const entries: StoredLedgerEntry[] = []
  for (const line of raw.split(/\r?\n/)) {
    if (!line.trim()) continue
    let parsed: unknown
    try {
      parsed = JSON.parse(line)
    } catch {
      return { exists: true, entries, corrupt: true }
    }
    if (!isStoredEntry(parsed)) {
      return { exists: true, entries, corrupt: true }
    }
    entries.push(parsed)
  }

  return {
    exists: true,
    entries,
    corrupt: !validateLedgerEntries(entries, specId),
  }
}

export async function appendAuditLedgerEntry(
  specId: string,
  event: AuditLedgerEventRef,
): Promise<void> {
  const current = await readEntries(specId)
  if (current.corrupt) {
    throw new Error(`audit ledger corrupt for ${specId}`)
  }
  const last = current.entries.at(-1)
  const body: Omit<StoredLedgerEntry, 'ledgerHash'> = {
    seq: (last?.seq ?? 0) + 1,
    at: new Date().toISOString(),
    specId,
    version: event.version,
    eventHash: event.eventHash,
    prevLedgerHash: last?.ledgerHash ?? null,
  }
  const entry: StoredLedgerEntry = { ...body, ledgerHash: hashEntry(body) }
  await mkdir(ledgerRoot(), { recursive: true })
  await appendFile(ledgerFile(specId), `${JSON.stringify(entry)}\n`, {
    encoding: 'utf8',
    mode: 0o600,
  })
}

export async function checkAuditLedger(
  specId: string,
  events: AuditLedgerEventRef[],
): Promise<AuditLedgerCheck> {
  let current: Awaited<ReturnType<typeof readEntries>>
  try {
    current = await readEntries(specId)
  } catch (error) {
    return {
      status: 'missing',
      entries: 0,
      latestVersion: null,
      message: `审计账本不可读：${errorMessage(error)}`,
    }
  }

  if (!current.exists) {
    return events.length === 0
      ? { status: 'ok', entries: 0, latestVersion: null, message: '暂无事件，也暂无账本' }
      : {
          status: 'missing',
          entries: 0,
          latestVersion: null,
          message: '有审计事件但本地账本不存在；只能证明数据库内自洽，不能证明历史未被整段删除',
        }
  }
  if (current.corrupt) {
    return {
      status: 'corrupt',
      entries: current.entries.length,
      latestVersion: current.entries.at(-1)?.version ?? null,
      message: '本地审计账本哈希链损坏，文件可能被改写或截断',
    }
  }

  const latestVersion = current.entries.at(-1)?.version ?? null
  if (events.length === 0 && current.entries.length > 0) {
    return {
      status: 'ahead',
      entries: current.entries.length,
      latestVersion,
      message: `生产页事件为空，但账本仍有 ${current.entries.length} 条记录；数据库事件可能被整段删除`,
    }
  }
  if (current.entries.length !== events.length) {
    return {
      status: current.entries.length > events.length ? 'ahead' : 'behind',
      entries: current.entries.length,
      latestVersion,
      message:
        current.entries.length > events.length
          ? `账本有 ${current.entries.length} 条，数据库只剩 ${events.length} 条；审计可能被截断`
          : `数据库有 ${events.length} 条，账本只有 ${current.entries.length} 条；最近事件可能未落账本`,
    }
  }

  const byVersion = new Map(current.entries.map((entry) => [entry.version, entry]))
  for (const event of events) {
    const entry = byVersion.get(event.version)
    if (!entry || entry.eventHash !== event.eventHash) {
      return {
        status: 'mismatch',
        entries: current.entries.length,
        latestVersion,
        message: `版本 #${event.version} 的事件哈希与账本不一致；事件可能被改写`,
      }
    }
  }

  return {
    status: 'ok',
    entries: current.entries.length,
    latestVersion,
    message: `本地账本与数据库 ${events.length} 条事件一致`,
  }
}

export async function listAuditLedgerOverview(): Promise<AuditLedgerOverviewItem[]> {
  let files: string[]
  try {
    files = (await readdir(ledgerRoot())).filter((file) => file.endsWith('.jsonl'))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }

  const items: AuditLedgerOverviewItem[] = []
  for (const file of files) {
    let raw: string
    try {
      raw = await readFile(join(ledgerRoot(), file), 'utf8')
    } catch {
      items.push({
        specId: null,
        file,
        entries: 0,
        latestVersion: null,
        latestAt: null,
        corrupt: true,
      })
      continue
    }

    const entries: StoredLedgerEntry[] = []
    let corrupt = false
    for (const line of raw.split(/\r?\n/)) {
      if (!line.trim()) continue
      let parsed: unknown
      try {
        parsed = JSON.parse(line)
      } catch {
        corrupt = true
        break
      }
      if (!isStoredEntry(parsed)) {
        corrupt = true
        break
      }
      entries.push(parsed)
    }

    const specId = entries[0]?.specId ?? null
    if (!corrupt && (specId === null || !validateLedgerEntries(entries, specId))) {
      corrupt = true
    }
    const latest = entries.at(-1)
    items.push({
      specId,
      file: basename(file),
      entries: entries.length,
      latestVersion: latest?.version ?? null,
      latestAt: latest?.at ?? null,
      corrupt,
    })
  }
  return items.sort(
    (a, b) => (a.specId ?? '').localeCompare(b.specId ?? '') || a.file.localeCompare(b.file),
  )
}

export function auditLedgerRoot(): string {
  return ledgerRoot()
}

export async function clearAuditLedger(): Promise<void> {
  await rm(ledgerRoot(), { recursive: true, force: true })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
