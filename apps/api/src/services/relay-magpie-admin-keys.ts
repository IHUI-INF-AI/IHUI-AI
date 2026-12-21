// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‌​​​​‌‍‍​‌​​‌​​​‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌​​​‌​​‍‌​‌‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌‌‍‍‍‌‌‌​​‍​‌‌‌​​​‍‌‌​‌‌‌​‍‌‍‌​‌‌​‌‍‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌‌‍‌​‌‌‌​‌‍‌​⁠
import { eq } from 'drizzle-orm'
import { aiModelConfig, aiRelayKeyPool } from '@ihui/database'
import { db } from '../db/index.js'
import { decryptJSON, encryptJSON, type EncryptedPayload } from '../utils/crypto.js'
import { MagpieAdminError } from './relay-magpie-admin-auth.js'
import {
  keyExtra,
  maskKeyValue,
  reloadProvidersState,
  requireProviderContext,
  toJsonRecord,
  updateDefaultKeyMeta,
  type JsonRecord,
  type ProviderSnapshot,
} from './relay-magpie-admin-providers.js'

type KeyPoolRow = typeof aiRelayKeyPool.$inferSelect

function providerRefOf(body: JsonRecord): string {
  return String(body.id ?? body.provider ?? body.providerCode ?? '').trim()
}

function requireProviderRef(body: JsonRecord): string {
  const id = providerRefOf(body)
  if (!id) throw new MagpieAdminError('缺少供应商 id', 400, 'provider_id_required')
  return id
}

function keyRefOf(body: JsonRecord): string {
  return String(body.ref ?? body.keyId ?? body.key ?? body.account ?? '').trim()
}

function encryptStored(plain: string): string {
  return JSON.stringify(encryptJSON(plain))
}

function decryptStored(raw: string | null): string | null {
  if (!raw) return null
  try {
    const payload = JSON.parse(raw) as EncryptedPayload
    const value = decryptJSON(payload)
    return typeof value === 'string' ? value : String(value)
  } catch {
    return null
  }
}

async function sweepExpiredOffs(snap: ProviderSnapshot): Promise<void> {
  for (const row of snap.keys) {
    const meta = keyExtra(row)
    const until = typeof meta.offUntil === 'string' ? Date.parse(meta.offUntil) : NaN
    if (Number.isFinite(until) && until <= Date.now()) {
      const next = { ...meta }
      delete next.offUntil
      await db
        .update(aiRelayKeyPool)
        .set({
          isEnabled: true,
          tempUnschedulable: false,
          extraMetadata: next,
          updatedAt: new Date(),
        })
        .where(eq(aiRelayKeyPool.id, row.id))
    }
  }
}

function findPoolKey(snap: ProviderSnapshot, ref: string): KeyPoolRow {
  if (!ref) throw new MagpieAdminError('缺少 Key 标识', 400, 'key_ref_required')
  const row = snap.keys.find(
    (k) => k.id === ref || k.name === ref || k.keyPrefix === ref || k.id.startsWith(ref),
  )
  if (!row) throw new MagpieAdminError(`找不到 Key：${ref}`, 404, 'key_not_found')
  return row
}

function isDefaultRef(ref: string): boolean {
  return ref === 'default' || ref === 'config' || ref === 'primary' || ref === ''
}

function requireConfig(snap: ProviderSnapshot) {
  if (!snap.config)
    throw new MagpieAdminError('该供应商没有 API 配置', 400, 'provider_config_missing')
  return snap.config
}

async function stateFor(providerId: string, extras: JsonRecord = {}): Promise<JsonRecord> {
  const state = await reloadProvidersState()
  return {
    ...state,
    provider: state.providers.find((p) => p.id === providerId),
    ...extras,
  }
}

async function addKey(
  snap: ProviderSnapshot,
  plain: string,
  name: string,
  protocol: string,
  weight: number,
): Promise<string> {
  const trimmed = plain.trim()
  if (!trimmed) throw new MagpieAdminError('缺少 Key', 400, 'key_required')
  const existing = new Set<string>()
  if (snap.config?.apiKeyEnc) {
    const own = decryptStored(snap.config.apiKeyEnc)
    if (own) existing.add(own)
  }
  for (const row of snap.keys) {
    const own = decryptStored(row.apiKeyEnc)
    if (own) existing.add(own)
  }
  if (existing.has(trimmed)) {
    throw new MagpieAdminError('该供应商已存在相同的 Key', 409, 'key_exists')
  }
  const maxPriority = snap.keys.reduce((max, k) => Math.max(max, k.priority), -1)
  const meta: JsonRecord = {}
  if (protocol) meta.protocol = protocol
  const inserted = await db
    .insert(aiRelayKeyPool)
    .values({
      providerCode: snap.code,
      name: name.trim() || `Key ${snap.keys.length + 1}`,
      apiKeyEnc: encryptStored(trimmed),
      keyPrefix: maskKeyValue(trimmed),
      priority: maxPriority + 1,
      weight: Math.max(1, Math.min(100, weight || 1)),
      isEnabled: true,
      extraMetadata: meta,
    })
    .returning({ id: aiRelayKeyPool.id })
  return inserted[0]!.id
}

function splitKeys(raw: unknown): string[] {
  const text = String(raw ?? '')
  return text
    .split(/[\r\n,;]+/)
    .map((v) => v.trim())
    .filter(Boolean)
}

async function handleAdd(
  snap: ProviderSnapshot,
  body: JsonRecord,
  imported: boolean,
): Promise<JsonRecord> {
  const protocol = typeof body.protocol === 'string' ? body.protocol.trim() : ''
  const weight = typeof body.weight === 'number' ? body.weight : 1
  if (imported) {
    const keys = splitKeys(body.key ?? body.keys ?? '')
    let added = 0
    let had = 0
    for (let i = 0; i < keys.length; i += 1) {
      try {
        await addKey(
          snap,
          keys[i]!,
          typeof body.name === 'string' && body.name.trim()
            ? `${body.name.trim()} #${added + had + 1}`
            : `Key ${snap.keys.length + added + 1}`,
          protocol,
          weight,
        )
        added += 1
      } catch (err) {
        if (err instanceof MagpieAdminError && err.code === 'key_exists') {
          had += 1
          continue
        }
        throw err
      }
    }
    return stateFor(snap.code, { added, had })
  }
  const plain = String(body.key ?? body.apiKey ?? '').trim()
  if (!plain) throw new MagpieAdminError('缺少 Key', 400, 'key_required')
  await addKey(snap, plain, typeof body.name === 'string' ? body.name : '', protocol, weight)
  return stateFor(snap.code, { added: 1, had: 0 })
}

async function removeKey(snap: ProviderSnapshot, ref: string): Promise<boolean> {
  if (isDefaultRef(ref)) {
    const config = requireConfig(snap)
    if (!config.apiKeyEnc) return false
    await db
      .update(aiModelConfig)
      .set({ apiKeyEnc: null, updatedAt: new Date() })
      .where(eq(aiModelConfig.id, config.id))
    await updateDefaultKeyMeta(config.id, (meta) => {
      delete meta.balanceTokenEnc
      delete meta.accessOnly
    })
    return true
  }
  const row = findPoolKey(snap, ref)
  await db.delete(aiRelayKeyPool).where(eq(aiRelayKeyPool.id, row.id))
  return true
}

async function handleRemove(
  snap: ProviderSnapshot,
  body: JsonRecord,
  many: boolean,
): Promise<JsonRecord> {
  if (many) {
    const raw = Array.isArray(body.refs) ? body.refs : Array.isArray(body.ids) ? body.ids : []
    const refs = raw.map((v) => String(v ?? '').trim()).filter(Boolean)
    let removed = 0
    for (const ref of refs) {
      if (await removeKey(snap, ref)) removed += 1
    }
    return stateFor(snap.code, { removed })
  }
  const ref = isDefaultRef(keyRefOf(body)) ? 'default' : keyRefOf(body)
  const removed = await removeKey(snap, ref)
  return stateFor(snap.code, { removed: removed ? 1 : 0 })
}

async function handleRename(snap: ProviderSnapshot, body: JsonRecord): Promise<JsonRecord> {
  const ref = keyRefOf(body)
  const name = String(body.name ?? '').trim()
  if (!name) throw new MagpieAdminError('缺少名称', 400, 'name_required')
  if (isDefaultRef(ref)) {
    const config = requireConfig(snap)
    await updateDefaultKeyMeta(config.id, (meta) => {
      meta.name = name
    })
    return stateFor(snap.code)
  }
  const row = findPoolKey(snap, ref)
  await db
    .update(aiRelayKeyPool)
    .set({ name, updatedAt: new Date() })
    .where(eq(aiRelayKeyPool.id, row.id))
  return stateFor(snap.code)
}

async function handleReplace(snap: ProviderSnapshot, body: JsonRecord): Promise<JsonRecord> {
  const ref = keyRefOf(body)
  const plain = String(body.key ?? body.apiKey ?? '').trim()
  if (!plain) throw new MagpieAdminError('缺少 Key', 400, 'key_required')
  if (isDefaultRef(ref)) {
    const config = requireConfig(snap)
    await db
      .update(aiModelConfig)
      .set({ apiKeyEnc: encryptStored(plain), updatedAt: new Date() })
      .where(eq(aiModelConfig.id, config.id))
    return stateFor(snap.code)
  }
  const row = findPoolKey(snap, ref)
  await db
    .update(aiRelayKeyPool)
    .set({
      apiKeyEnc: encryptStored(plain),
      keyPrefix: maskKeyValue(plain),
      updatedAt: new Date(),
    })
    .where(eq(aiRelayKeyPool.id, row.id))
  return stateFor(snap.code)
}

async function handleOnOff(
  snap: ProviderSnapshot,
  body: JsonRecord,
  on: boolean,
): Promise<JsonRecord> {
  const ref = keyRefOf(body)
  const hours = Number(body.hours ?? 0)
  const offUntil =
    !on && Number.isFinite(hours) && hours > 0
      ? new Date(Date.now() + hours * 3600_000).toISOString()
      : undefined
  if (isDefaultRef(ref)) {
    const config = requireConfig(snap)
    await updateDefaultKeyMeta(config.id, (meta) => {
      if (on) {
        delete meta.offUntil
        delete meta.clear
      } else if (offUntil) {
        meta.offUntil = offUntil
        delete meta.clear
      } else {
        delete meta.offUntil
        meta.clear = true
      }
    })
    return stateFor(snap.code)
  }
  const row = findPoolKey(snap, ref)
  const meta = { ...keyExtra(row) }
  if (on) {
    delete meta.offUntil
  } else if (offUntil) {
    meta.offUntil = offUntil
  } else {
    delete meta.offUntil
  }
  await db
    .update(aiRelayKeyPool)
    .set({
      isEnabled: on,
      tempUnschedulable: false,
      extraMetadata: meta,
      updatedAt: new Date(),
    })
    .where(eq(aiRelayKeyPool.id, row.id))
  return stateFor(snap.code)
}

async function handleUse(snap: ProviderSnapshot, body: JsonRecord): Promise<JsonRecord> {
  const ref = keyRefOf(body)
  if (isDefaultRef(ref)) {
    const config = requireConfig(snap)
    await updateDefaultKeyMeta(config.id, (meta) => {
      meta.weight = Math.max(2, meta.weight ?? 1)
    })
    return stateFor(snap.code)
  }
  const row = findPoolKey(snap, ref)
  const minPriority = snap.keys.reduce((min, k) => Math.min(min, k.priority), Infinity)
  const nextPriority = Number.isFinite(minPriority) ? minPriority - 1 : 0
  await db
    .update(aiRelayKeyPool)
    .set({ priority: nextPriority, updatedAt: new Date() })
    .where(eq(aiRelayKeyPool.id, row.id))
  return stateFor(snap.code)
}

async function handleWeight(snap: ProviderSnapshot, body: JsonRecord): Promise<JsonRecord> {
  const ref = keyRefOf(body)
  const raw = Number(body.weight ?? 1)
  const weight = Number.isFinite(raw) ? Math.max(1, Math.min(100, Math.trunc(raw))) : 1
  if (isDefaultRef(ref)) {
    const config = requireConfig(snap)
    await updateDefaultKeyMeta(config.id, (meta) => {
      meta.weight = weight
    })
    return stateFor(snap.code)
  }
  const row = findPoolKey(snap, ref)
  await db
    .update(aiRelayKeyPool)
    .set({ weight, updatedAt: new Date() })
    .where(eq(aiRelayKeyPool.id, row.id))
  return stateFor(snap.code)
}

async function handleMetaField(
  snap: ProviderSnapshot,
  body: JsonRecord,
  field: 'protocol' | 'plan',
): Promise<JsonRecord> {
  const ref = keyRefOf(body)
  const value = String(body[field] ?? '').trim()
  if (isDefaultRef(ref)) {
    const config = requireConfig(snap)
    await updateDefaultKeyMeta(config.id, (meta) => {
      if (field === 'protocol') meta.protocol = value
      else if (value) meta.plan = value
      else delete meta.plan
    })
    return stateFor(snap.code)
  }
  const row = findPoolKey(snap, ref)
  const meta = { ...keyExtra(row) }
  if (value) meta[field] = value
  else delete meta[field]
  await db
    .update(aiRelayKeyPool)
    .set({ extraMetadata: meta, updatedAt: new Date() })
    .where(eq(aiRelayKeyPool.id, row.id))
  return stateFor(snap.code)
}

async function handleBalance(snap: ProviderSnapshot, body: JsonRecord): Promise<JsonRecord> {
  const ref = keyRefOf(body)
  const token = typeof body.token === 'string' ? body.token.trim() : ''
  const user = typeof body.user === 'string' ? body.user.trim() : ''
  const clear = body.clear === true
  if (isDefaultRef(ref)) {
    const config = requireConfig(snap)
    await updateDefaultKeyMeta(config.id, (meta) => {
      if (clear) {
        delete meta.balanceTokenEnc
        delete meta.balanceUser
      } else {
        if (token) meta.balanceTokenEnc = encryptStored(token)
        if (user) meta.balanceUser = user
      }
    })
    return stateFor(snap.code)
  }
  const row = findPoolKey(snap, ref)
  const meta = { ...keyExtra(row) }
  if (clear) {
    delete meta.balanceTokenEnc
    delete meta.balanceUser
  } else {
    if (token) meta.balanceTokenEnc = encryptStored(token)
    if (user) meta.balanceUser = user
  }
  await db
    .update(aiRelayKeyPool)
    .set({ extraMetadata: meta, updatedAt: new Date() })
    .where(eq(aiRelayKeyPool.id, row.id))
  return stateFor(snap.code)
}

async function handleAccessKey(snap: ProviderSnapshot, body: JsonRecord): Promise<JsonRecord> {
  const ref = keyRefOf(body)
  const accessKeyID = typeof body.accessKeyID === 'string' ? body.accessKeyID.trim() : ''
  const secret = typeof body.secret === 'string' ? body.secret.trim() : ''
  const clear = body.clear === true
  if (isDefaultRef(ref)) {
    const config = requireConfig(snap)
    await updateDefaultKeyMeta(config.id, (meta) => {
      if (clear) {
        delete meta.accessKeyID
        delete meta.accessKeySecretEnc
      } else {
        if (accessKeyID) meta.accessKeyID = accessKeyID
        if (secret) meta.accessKeySecretEnc = encryptStored(secret)
      }
    })
    return stateFor(snap.code)
  }
  const row = findPoolKey(snap, ref)
  const meta = { ...keyExtra(row) }
  if (clear) {
    delete meta.accessKeyID
    delete meta.accessKeySecretEnc
  } else {
    if (accessKeyID) meta.accessKeyID = accessKeyID
    if (secret) meta.accessKeySecretEnc = encryptStored(secret)
  }
  await db
    .update(aiRelayKeyPool)
    .set({ extraMetadata: meta, updatedAt: new Date() })
    .where(eq(aiRelayKeyPool.id, row.id))
  return stateFor(snap.code)
}

export async function handleMagpieKeysAction(
  action: string,
  bodyRaw: Record<string, unknown>,
): Promise<JsonRecord> {
  const body = toJsonRecord(bodyRaw)
  const providerId = requireProviderRef(body)
  const snap = await requireProviderContext(providerId)
  await sweepExpiredOffs(snap)
  switch (action) {
    case 'add':
      return handleAdd(snap, body, false)
    case 'import':
      return handleAdd(snap, body, true)
    case 'remove':
      return handleRemove(snap, body, false)
    case 'remove-many':
      return handleRemove(snap, body, true)
    case 'rename':
      return handleRename(snap, body)
    case 'replace':
      return handleReplace(snap, body)
    case 'on':
      return handleOnOff(snap, body, true)
    case 'off':
      return handleOnOff(snap, body, false)
    case 'use':
      return handleUse(snap, body)
    case 'weight':
      return handleWeight(snap, body)
    case 'protocol':
      return handleMetaField(snap, body, 'protocol')
    case 'plan':
      return handleMetaField(snap, body, 'plan')
    case 'balance':
      return handleBalance(snap, body)
    case 'accesskey':
      return handleAccessKey(snap, body)
    default:
      throw new MagpieAdminError(`未知的 Key 操作：${action}`, 404, 'not_found')
  }
}

export async function listProviderKeys(providerId: unknown): Promise<KeyPoolRow[]> {
  const snap = await requireProviderContext(providerId)
  return snap.keys
}
