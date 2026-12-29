// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 浏览器端「记住密码」加密保险箱(2026-11-26)
 *
 * 目标:保留用户显式勾选后的免重填体验,但不再把口令明文写进 localStorage。
 *
 * 设计:
 * - AES-GCM 256 加密口令;IV 每次随机;账号作为 additionalData,防止把 A 账号的密文
 *   挪到 B 账号记录下复用。
 * - 密钥由 WebCrypto 生成,`extractable=false`,保存在 IndexedDB。页面脚本可以用它
 *   encrypt/decrypt,但拿不到原始 key bytes;只拷走 localStorage 的密文无法解密。
 * - 密文记录仍在 localStorage(`ihui-remember-password-v2`),便于同步判断"该账号
 *   是否有记住口令";真正的口令只能经上面的非导出密钥解出。
 * - IndexedDB / WebCrypto 不可用时**不落盘**:宁可不记住,也不退回明文。
 * - 历史明文 key(`ihui-remember-password`)在首次读取时就地迁移/删除;迁移失败也
 *   先删除明文,只在本次调用返回一次口令,避免旧明文长期留在磁盘。
 *
 * 说明:这不是服务端密钥托管,也不是 OS 凭据库。它挡的是"只拿到 localStorage /
 * 备份文件"的离线读取;同源 XSS 仍可在页面内调用解密。生产环境还应配合 CSP、
 * HttpOnly refresh token 与最小权限,不能把本地保险箱当成账号安全的唯一防线。
 */

const DB_NAME = 'ihui-credential-vault'
const DB_VERSION = 1
const KEY_STORE = 'keys'
const KEY_ID = 'remember-password-aes-gcm'
const CIPHER_STORAGE_KEY = 'ihui-remember-password-v2'
const LEGACY_PLAINTEXT_KEY = 'ihui-remember-password'

interface CipherEntry {
  iv: string
  data: string
}

/**
 * 2026-12-30:从单账号记录升级为按账号分槽。
 * 此前 localStorage 只存一份 {account,iv,data}：用户换另一个账号登录一次（或勾选
 * 不同账号的密码），前一个账号的密文就被覆盖/清掉，回到原账号输完账号后密码再也
 * 不会回填。现在每个账号独立一份密文，读取/清除都按账号命中，互不影响。
 */
interface CipherStore {
  v: 3
  records: Record<string, CipherEntry>
}

interface LegacyCipherRecord {
  v: 2
  account: string
  iv: string
  data: string
}

interface LegacyRecord {
  account?: unknown
  password?: unknown
}

function canUseVault(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof indexedDB !== 'undefined' &&
    typeof crypto !== 'undefined' &&
    typeof crypto.subtle !== 'undefined'
  )
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(KEY_STORE)) db.createObjectStore(KEY_STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('indexedDB open failed'))
  })
}

function idbGet<T>(db: IDBDatabase, key: string): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(KEY_STORE, 'readonly')
    const req = tx.objectStore(KEY_STORE).get(key)
    req.onsuccess = () => resolve(req.result as T | undefined)
    req.onerror = () => reject(req.error ?? new Error('indexedDB get failed'))
  })
}

function idbPut(db: IDBDatabase, key: string, value: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(KEY_STORE, 'readwrite')
    tx.objectStore(KEY_STORE).put(value, key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('indexedDB put failed'))
  })
}

function idbDelete(db: IDBDatabase, key: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(KEY_STORE, 'readwrite')
    tx.objectStore(KEY_STORE).delete(key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('indexedDB delete failed'))
  })
}

/** 取得(或首次生成)非导出 AES-GCM 密钥。并发标签页同时生成时以先落库者为准。 */
async function getOrCreateKey(): Promise<CryptoKey> {
  const db = await openDb()
  try {
    const existing = await idbGet<CryptoKey>(db, KEY_ID)
    if (existing) return existing
    const candidate = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ])
    try {
      await idbPut(db, KEY_ID, candidate)
      return candidate
    } catch {
      // 另一个标签页可能已经写入;回读一次,仍没有才抛错。
      const raced = await idbGet<CryptoKey>(db, KEY_ID)
      if (raced) return raced
      throw new Error('credential vault key unavailable')
    }
  } finally {
    db.close()
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary)
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** 复制到独立 ArrayBuffer,满足 WebCrypto BufferSource 对 ArrayBuffer(非 Shared)的约束。 */
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const buffer = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(buffer).set(bytes)
  return buffer
}

function isValidEntry(value: unknown): value is CipherEntry {
  if (!value || typeof value !== 'object') return false
  const entry = value as Partial<CipherEntry>
  return typeof entry.iv === 'string' && typeof entry.data === 'string'
}

function readCipherStore(): CipherStore | null {
  try {
    const raw = localStorage.getItem(CIPHER_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CipherStore> & Partial<LegacyCipherRecord>
    if (parsed && parsed.v === 3 && parsed.records && typeof parsed.records === 'object') {
      const records: Record<string, CipherEntry> = {}
      for (const [account, entry] of Object.entries(parsed.records)) {
        if (isValidEntry(entry)) records[account] = { iv: entry.iv, data: entry.data }
      }
      return { v: 3, records }
    }
    // 兼容历史单账号 v2 记录：在内存中归一成新形状，下一次写入时落盘为 v3。
    if (
      parsed &&
      parsed.v === 2 &&
      typeof parsed.account === 'string' &&
      typeof parsed.iv === 'string' &&
      typeof parsed.data === 'string'
    ) {
      return {
        v: 3,
        records: { [parsed.account]: { iv: parsed.iv, data: parsed.data } },
      }
    }
    return null
  } catch {
    return null
  }
}

function writeCipherStore(store: CipherStore): void {
  if (Object.keys(store.records).length === 0) {
    localStorage.removeItem(CIPHER_STORAGE_KEY)
    return
  }
  localStorage.setItem(CIPHER_STORAGE_KEY, JSON.stringify(store))
}

function removeCipherRecord(account?: string): void {
  try {
    if (!account) {
      localStorage.removeItem(CIPHER_STORAGE_KEY)
      return
    }
    const store = readCipherStore()
    if (!store || !(account in store.records)) return
    delete store.records[account]
    writeCipherStore(store)
  } catch {
    /* localStorage 不可用时静默失败 */
  }
}

/** 同步判断某账号是否有加密记录(含历史明文记录,挂载后会迁移;不解密)。 */
export function hasRememberedPasswordForAccount(account: string): boolean {
  const normalized = account.trim()
  if (!normalized) return false
  const store = readCipherStore()
  if (store && normalized in store.records && canUseVault()) return true
  // 旧版明文记录:让勾选框先保持勾选,挂载 effect 读取时迁移并删除明文。
  try {
    const legacyRaw = localStorage.getItem(LEGACY_PLAINTEXT_KEY)
    if (!legacyRaw) return false
    const legacy = JSON.parse(legacyRaw) as LegacyRecord
    return (
      typeof legacy.account === 'string' &&
      legacy.account === normalized &&
      typeof legacy.password === 'string' &&
      legacy.password.length > 0
    )
  } catch {
    return false
  }
}

/**
 * 读取并迁移历史明文记录。
 * 无论迁移是否成功,旧明文 key 都会在返回前删除;迁移成功时还会写一条加密记录。
 */
async function consumeLegacyRecord(account: string): Promise<string> {
  let legacy: LegacyRecord | null = null
  try {
    const raw = localStorage.getItem(LEGACY_PLAINTEXT_KEY)
    if (raw) legacy = JSON.parse(raw) as LegacyRecord
  } catch {
    legacy = null
  }
  if (
    !legacy ||
    typeof legacy.account !== 'string' ||
    typeof legacy.password !== 'string' ||
    legacy.account !== account ||
    !legacy.password
  ) {
    // 账号不匹配（例如用户还在逐字输入）时不得删除历史明文记录，
    // 否则第一次按键就会把真正的旧口令抹掉，等输入完账号反而没得回填。
    return ''
  }
  try {
    localStorage.removeItem(LEGACY_PLAINTEXT_KEY)
  } catch {
    /* ignore */
  }
  // 迁移失败也不回退明文持久化;本次返回口令保证用户当前仍能自动回填。
  await saveRememberedPasswordForAccount(account, legacy.password)
  return legacy.password
}

/** 写入加密口令;失败返回 false(不会退回明文)。 */
export async function saveRememberedPasswordForAccount(
  account: string,
  password: string,
): Promise<boolean> {
  const normalized = account.trim()
  if (!normalized || !password || !canUseVault()) return false
  const writeOnce = async (): Promise<boolean> => {
    try {
      const key = await getOrCreateKey()
      const iv = crypto.getRandomValues(new Uint8Array(12))
      const cipher = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(normalized) },
        key,
        new TextEncoder().encode(password),
      )
      const store: CipherStore = readCipherStore() ?? { v: 3, records: {} }
      store.records[normalized] = {
        iv: bytesToBase64(iv),
        data: bytesToBase64(new Uint8Array(cipher)),
      }
      writeCipherStore(store)
      return true
    } catch {
      return false
    }
  }
  // 同一浏览器多个标签页并发保存不同账号时，用 Web Locks 串行化读改写，
  // 避免两边各读到旧快照、后写覆盖前写。不支持 Web Locks 的环境降级直接写。
  const lockManager =
    typeof navigator !== 'undefined'
      ? (
          navigator as Navigator & {
            locks?: {
              request: <T>(name: string, callback: () => Promise<T>) => Promise<T>
            }
          }
        ).locks
      : undefined
  if (lockManager?.request) {
    try {
      return await lockManager.request('ihui-remembered-password-vault', writeOnce)
    } catch {
      return writeOnce()
    }
  }
  return writeOnce()
}

/**
 * 旧版明文口令记录统一迁移：只要当前环境能加密，就把明文迁进保险箱并删除旧 key，
 * 不再等用户逐字输入到完全一致的账号。无加密环境时保持原样（旧读取路径仍会删除）。
 */
export async function migrateLegacyPlaintextPassword(): Promise<void> {
  if (!canUseVault()) return
  let raw: string | null = null
  try {
    raw = localStorage.getItem(LEGACY_PLAINTEXT_KEY)
  } catch {
    return
  }
  if (!raw) return
  let legacy: LegacyRecord | null = null
  try {
    legacy = JSON.parse(raw) as LegacyRecord
  } catch {
    legacy = null
  }
  const account = typeof legacy?.account === 'string' ? legacy.account.trim() : ''
  const password = typeof legacy?.password === 'string' ? legacy.password : ''
  if (account && password) {
    await saveRememberedPasswordForAccount(account, password)
  }
  try {
    // 无论迁移成功与否都不回退明文：迁移失败时宁可丢掉旧口令，也不把明文留在盘上。
    if (localStorage.getItem(LEGACY_PLAINTEXT_KEY) === raw) {
      localStorage.removeItem(LEGACY_PLAINTEXT_KEY)
    }
  } catch {
    /* ignore */
  }
}

/** 读回某账号的加密口令;账号不匹配 / 无记录 / 解密失败一律返回 ''。 */
export async function getRememberedPasswordForAccount(account: string): Promise<string> {
  const normalized = account.trim()
  if (!normalized) return ''
  const legacy = await consumeLegacyRecord(normalized)
  if (legacy) return legacy

  const store = readCipherStore()
  if (!store) {
    // 记录存在但解析失败 ⇒ 清掉坏记录,避免每次挂载重复失败。
    removeCipherRecord()
    return ''
  }
  const entry = store.records[normalized]
  if (!entry || !canUseVault()) return ''
  try {
    const key = await getOrCreateKey()
    const plain = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(base64ToBytes(entry.iv)),
        additionalData: toArrayBuffer(new TextEncoder().encode(normalized)),
      },
      key,
      toArrayBuffer(base64ToBytes(entry.data)),
    )
    return new TextDecoder().decode(plain)
  } catch {
    // 密钥丢失/密文损坏:只清当前账号这一条,不得连带清掉其他账号的记录。
    removeCipherRecord(normalized)
    return ''
  }
}

/** 本机是否有任何账号的口令记录(只判断存在,不解密)。 */
export function hasAnyRememberedPassword(): boolean {
  const store = readCipherStore()
  if (store && Object.keys(store.records).length > 0) return true
  try {
    const legacyRaw = localStorage.getItem(LEGACY_PLAINTEXT_KEY)
    if (!legacyRaw) return false
    const legacy = JSON.parse(legacyRaw) as LegacyRecord
    return typeof legacy.password === 'string' && legacy.password.length > 0
  } catch {
    return false
  }
}

/**
 * 删除加密口令记录；不删除账号历史。
 * 传 account 只删该账号那一条（登录另一个没勾记住密码的账号时不得误伤旧账号），
 * 不传则清空整个保险箱记录。
 */
export function clearRememberedPassword(account?: string): void {
  removeCipherRecord(account?.trim() || undefined)
  if (account) return
  try {
    localStorage.removeItem(LEGACY_PLAINTEXT_KEY)
  } catch {
    /* ignore */
  }
}

/**
 * 清除全部口令痕迹:密文、历史明文、IndexedDB 里的非导出密钥。
 * "清除已保存密码"入口用这一档;只删密文会把一把仍能解旧备份的钥匙留在浏览器里。
 */
export async function purgeRememberedPasswordVault(): Promise<void> {
  clearRememberedPassword()
  if (!canUseVault()) return
  try {
    const db = await openDb()
    try {
      await idbDelete(db, KEY_ID)
    } finally {
      db.close()
    }
  } catch {
    /* IndexedDB 不可用 / 删键失败:密文已不在,密钥单独留着也解不出任何东西 */
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
