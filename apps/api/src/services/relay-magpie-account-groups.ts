// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‌​​​​‌‍‍​‌​​‌​​​‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌​​​‌​​‍‌​‌‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌‌‍‍‍‌‌‌​​‍​‌‌‌​​​‍‌‌​‌‌‌​‍‌‍‌​‌‌​‌‍‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌‌‍‌​‌‌‌​‌‍‌​⁠

/**
 * Magpie Management API「Account groups」存储（2026-12-21，对标 Magpie /admin/account-groups）。
 *
 * 落盘位置：`IHUI_MAGPIE_ADMIN_DIR`（默认 `~/.ihui-relay/magpie-admin`）下的
 * `account-groups.json`，与网关运行配置分开，只保存命名分组（名称 → 账号引用列表）。
 * 账号引用是各账号池行 id 或名称，客户端据此挑选账号；本服务不保存凭据。
 */
import { promises as fs } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { MagpieAdminError } from './relay-magpie-admin-auth.js'

export interface MagpieAccountGroup {
  name: string
  accounts: string[]
  createdAt: string
  updatedAt: string
}

interface StoreFile {
  version: 1
  groups: Record<string, { accounts: string[]; createdAt: string; updatedAt: string }>
}

const GROUP_NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} _.-]{0,63}$/u

export function magpieAdminDir(): string {
  const override = process.env.IHUI_MAGPIE_ADMIN_DIR?.trim()
  return override || path.join(homedir(), '.ihui-relay', 'magpie-admin')
}

function storePath(): string {
  return path.join(magpieAdminDir(), 'account-groups.json')
}

function emptyStore(): StoreFile {
  return { version: 1, groups: {} }
}

async function readStore(): Promise<StoreFile> {
  try {
    const raw = await fs.readFile(storePath(), 'utf8')
    const parsed = JSON.parse(raw) as Partial<StoreFile>
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.groups !== 'object' ||
      !parsed.groups
    ) {
      return emptyStore()
    }
    return { version: 1, groups: parsed.groups }
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code
    if (code === 'ENOENT') return emptyStore()
    if (err instanceof SyntaxError) {
      throw new MagpieAdminError(
        '账号分组存储文件损坏，无法解析',
        500,
        'account_groups_store_corrupt',
      )
    }
    throw err
  }
}

async function writeStore(store: StoreFile): Promise<void> {
  const dir = magpieAdminDir()
  await fs.mkdir(dir, { recursive: true })
  const target = storePath()
  const temp = `${target}.${process.pid}.${Date.now()}.tmp`
  await fs.writeFile(temp, `${JSON.stringify(store, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 })
  await fs.rename(temp, target)
}

export function normalizeAccountGroupName(raw: unknown): string {
  const name = String(raw ?? '')
    .trim()
    .replace(/^@+/, '')
  if (!name) throw new MagpieAdminError('分组名称不能为空', 400, 'invalid_group_name')
  if (!GROUP_NAME_RE.test(name)) {
    throw new MagpieAdminError(
      '分组名称只允许中英文、数字、空格、下划线、点与连字符',
      400,
      'invalid_group_name',
    )
  }
  return name
}

export function normalizeAccountList(raw: unknown): string[] {
  let list: unknown = raw
  if (typeof raw === 'string') list = raw.split(/[\s,]+/)
  if (!Array.isArray(list)) {
    throw new MagpieAdminError('accounts 必须是账号列表', 400, 'invalid_accounts')
  }
  const out: string[] = []
  const seen = new Set<string>()
  for (const item of list) {
    const id = String(item ?? '').trim()
    if (!id) continue
    if (id.length > 200) {
      throw new MagpieAdminError('账号引用过长', 400, 'invalid_accounts')
    }
    if (!seen.has(id)) {
      seen.add(id)
      out.push(id)
    }
  }
  if (out.length === 0) throw new MagpieAdminError('至少需要一个账号', 400, 'invalid_accounts')
  if (out.length > 500) throw new MagpieAdminError('单组最多 500 个账号', 400, 'invalid_accounts')
  return out
}

function toPublic(
  name: string,
  entry: { accounts: string[]; createdAt: string; updatedAt: string },
): MagpieAccountGroup {
  return {
    name,
    accounts: entry.accounts.slice(),
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  }
}

export async function listMagpieAccountGroups(): Promise<MagpieAccountGroup[]> {
  const store = await readStore()
  return Object.entries(store.groups)
    .map(([name, entry]) => toPublic(name, entry))
    .sort((a, b) => a.name.localeCompare(b.name))
}

export async function addMagpieAccountGroup(input: {
  name: unknown
  accounts: unknown
}): Promise<MagpieAccountGroup> {
  const name = normalizeAccountGroupName(input.name)
  const accounts = normalizeAccountList(input.accounts)
  const store = await readStore()
  if (store.groups[name]) {
    throw new MagpieAdminError(`分组「${name}」已存在`, 409, 'account_group_exists')
  }
  const now = new Date().toISOString()
  store.groups[name] = { accounts, createdAt: now, updatedAt: now }
  await writeStore(store)
  return toPublic(name, store.groups[name])
}

export async function setMagpieAccountGroup(input: {
  name: unknown
  accounts: unknown
}): Promise<MagpieAccountGroup> {
  const name = normalizeAccountGroupName(input.name)
  const accounts = normalizeAccountList(input.accounts)
  const store = await readStore()
  const now = new Date().toISOString()
  const existing = store.groups[name]
  store.groups[name] = {
    accounts,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  }
  await writeStore(store)
  return toPublic(name, store.groups[name])
}

export async function removeMagpieAccountGroup(
  rawName: unknown,
): Promise<{ name: string; removed: true }> {
  const name = normalizeAccountGroupName(rawName)
  const store = await readStore()
  if (!store.groups[name]) {
    throw new MagpieAdminError(`分组「${name}」不存在`, 404, 'account_group_not_found')
  }
  delete store.groups[name]
  await writeStore(store)
  return { name, removed: true }
}

export async function renameMagpieAccountGroup(input: {
  from: unknown
  to: unknown
}): Promise<MagpieAccountGroup> {
  const from = normalizeAccountGroupName(input.from)
  const to = normalizeAccountGroupName(input.to)
  if (from === to) {
    const groups = await listMagpieAccountGroups()
    const found = groups.find((g) => g.name === from)
    if (!found) throw new MagpieAdminError(`分组「${from}」不存在`, 404, 'account_group_not_found')
    return found
  }
  const store = await readStore()
  const existing = store.groups[from]
  if (!existing) throw new MagpieAdminError(`分组「${from}」不存在`, 404, 'account_group_not_found')
  if (store.groups[to])
    throw new MagpieAdminError(`分组「${to}」已存在`, 409, 'account_group_exists')
  const now = new Date().toISOString()
  store.groups[to] = { accounts: existing.accounts, createdAt: existing.createdAt, updatedAt: now }
  delete store.groups[from]
  await writeStore(store)
  return toPublic(to, store.groups[to])
}
