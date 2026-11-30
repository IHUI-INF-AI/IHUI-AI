// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 浏览器端「记住密码」保险箱 —— **2026-11-30 起停用,只保留"清除"能力**。
 *
 * 历史:这里曾用 AES-GCM 加密口令、把非导出密钥放在 IndexedDB,用来避免口令明文落
 * localStorage。停用理由:密钥与密文在同一浏览器里,页面脚本(任何一次同源 XSS、
 * 被投毒的第三方依赖)都能调用同一套 decrypt 拿到明文 —— 它挡住的只是"离线拷走
 * localStorage",挡不住真正会读账号的东西。而它换来的能力(免重填口令)已由
 * refresh token 静默续期覆盖,口令在换到 token 之后没有留在本地的理由。
 *
 * 现在保留本模块的唯一目的:把存量密文、历史明文 key 与那把密钥**清干净**,
 * 让从旧版本升级上来的浏览器不再留一份可解回的口令。
 */

const DB_NAME = 'ihui-credential-vault'
const DB_VERSION = 1
const KEY_STORE = 'keys'
const KEY_ID = 'remember-password-aes-gcm'
const CIPHER_STORAGE_KEY = 'ihui-remember-password-v2'
const LEGACY_PLAINTEXT_KEY = 'ihui-remember-password'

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

function idbDelete(db: IDBDatabase, key: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(KEY_STORE, 'readwrite')
    tx.objectStore(KEY_STORE).delete(key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('indexedDB delete failed'))
  })
}

function removeCipherRecord(): void {
  try {
    localStorage.removeItem(CIPHER_STORAGE_KEY)
  } catch {
    /* localStorage 不可用时静默失败 */
  }
}

/**
 * 清除本端所有口令痕迹:localStorage 密文、历史明文 key、IndexedDB 里的非导出密钥。
 *
 * 密钥必须一起删 —— 只删密文会把一把"能解任何旧备份"的钥匙留在浏览器里。
 * 任何一步失败都不抛:调用点在启动链与登录页,不能因为"清不干净"阻断登录。
 */
export async function purgeRememberedPasswordVault(): Promise<void> {
  removeCipherRecord()
  try {
    localStorage.removeItem(LEGACY_PLAINTEXT_KEY)
  } catch {
    /* localStorage 不可用时静默失败 */
  }
  if (!canUseVault()) return
  try {
    const db = await openDb()
    try {
      await idbDelete(db, KEY_ID)
    } finally {
      db.close()
    }
  } catch {
    /* IndexedDB 不可用 / 删键失败:密文已不在,密钥下次打开也解不出任何东西 */
    return
  }
}

/** 兼容旧调用点:清除口令记录(不删账号历史)。 */
export function clearRememberedPassword(): void {
  void purgeRememberedPasswordVault()
}

/**
 * 2026-11-30 起**恒为 false**:口令零留存,本地不再保存任何可解回的口令。
 * 保留函数只为兼容既有调用点(勾选框默认态);调用时会顺手清掉存量密文与明文。
 */
export function hasRememberedPasswordForAccount(_account: string): boolean {
  void purgeRememberedPasswordVault()
  return false
}

/**
 * 2026-11-30 起**恒为 false**,与 hasRememberedPasswordForAccount 同一策略。
 * 零留存之后"本端有没有存过口令"这个问题已经没有真值可答:能答的只有"我保证现在没有"。
 * 所以这里不读存储,直接清一遍存量密文/明文/密钥再答否 —— 调用点(登录页提示、设置页开关)
 * 拿到的是确定性结论,而不是一个可能过期的布尔。
 */
export function hasAnyRememberedPassword(): boolean {
  void purgeRememberedPasswordVault()
  return false
}

/** 写入口令 —— 2026-11-30 起**不再写入**,只清存量并返回失败(不退回明文)。 */
export async function saveRememberedPasswordForAccount(
  _account: string,
  _password: string,
): Promise<boolean> {
  await purgeRememberedPasswordVault()
  return false
}

/** 读回口令 —— 2026-11-30 起**恒为空串**,并清掉存量密文。 */
export async function getRememberedPasswordForAccount(_account: string): Promise<string> {
  await purgeRememberedPasswordVault()
  return ''
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
