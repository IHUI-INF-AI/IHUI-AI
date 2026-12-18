// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useTranslations } from 'next-intl'
import { fetchApi } from '@/lib/api'

/**
 * 远程主机配置(2026-12-08 立,2026-12-09 升级为服务端持久层)。
 *
 * 存储口径(两层,各管各的):
 *   - 主机骨架(名称/地址/端口/用户名/认证方式/私钥路径/备注)落服务端
 *     `user_preferences.group='remote_hosts'`,按账号跨设备共享 —— 换电脑、换浏览器、
 *     清缓存都还在,这是"配一次,任何设备一键连"的地基。
 *   - 密码与私钥**正文**只留本机浏览器(localStorage `ihui-remote-secrets:<userId>`),
 *     不上服务端、不入库;跨设备连服务器走 privateKeyPath(私钥文件在 api 所在机)。
 *
 * 迁移:首次拉到空库时,把旧版 `ihui-remote-hosts:<userId>` 里的数据一次性导入服务端,
 * 旧键改名留档(不直接删,误迁移还能回看)。
 */
export type RemoteAuthMethod = 'password' | 'privateKey' | 'keyPath'

export interface RemoteHost {
  id: string
  name: string
  host: string
  port: number
  username: string
  authMethod: RemoteAuthMethod
  /** 服务端可读的私钥文件路径(私钥正文不进服务端) */
  privateKeyPath?: string
  /** 备注(给人看的,例如"生产服务器,部署目录 C:\IHUI-AI") */
  note?: string
  favorite?: boolean
  /**
   * 远端系统(默认 windows)。连上后对 windows 主机自动下发 `chcp 65001`,
   * 否则中文 cmd 的提示符/部分输出会按 GBK 显示成乱码。Linux 主机不发送。
   */
  os?: 'windows' | 'linux'
  /**
   * 最近一次连上的时间(毫秒时间戳)。
   *
   * 为什么存服务端:主机一多就需要"常用的排前面",而这个顺序是账号级的事实,
   * 不该绑在某台浏览器上。没有它的老记录一律排后面。
   */
  lastConnectedAt?: number
  /**
   * 最近一次被控端体检的结论(账号级,跟着库走)。
   * warn = 需要处理的项目数;0 表示上次全绿。没有它就是"还没体检过"。
   */
  lastTuneup?: { at: number; warn: number }
  /** 仅本机浏览器持有,不上服务端 */
  password?: string
  privateKey?: string
  passphrase?: string
}

const LEGACY_KEY_PREFIX = 'ihui-remote-hosts:'
const SECRETS_KEY_PREFIX = 'ihui-remote-secrets:'

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `h-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function sanitize(input: unknown): RemoteHost[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const out: RemoteHost[] = []
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue
    const r = raw as Record<string, unknown>
    const host = typeof r.host === 'string' ? r.host.trim() : ''
    const username = typeof r.username === 'string' ? r.username.trim() : ''
    if (!host || !username) continue
    const id = typeof r.id === 'string' && r.id ? r.id : newId()
    if (seen.has(id)) continue
    seen.add(id)
    const portNum = typeof r.port === 'number' ? r.port : Number(r.port)
    out.push({
      id,
      name: typeof r.name === 'string' && r.name.trim() ? r.name.trim() : `${username}@${host}`,
      host,
      port: Number.isFinite(portNum) && portNum >= 1 && portNum <= 65535 ? Math.floor(portNum) : 22,
      username,
      authMethod:
        r.authMethod === 'privateKey'
          ? 'privateKey'
          : r.authMethod === 'keyPath'
            ? 'keyPath'
            : 'password',
      ...(typeof r.privateKeyPath === 'string' && r.privateKeyPath
        ? { privateKeyPath: r.privateKeyPath }
        : {}),
      ...(typeof r.note === 'string' && r.note ? { note: r.note } : {}),
      ...(r.favorite === true ? { favorite: true } : {}),
      ...(typeof r.lastConnectedAt === 'number' && r.lastConnectedAt > 0
        ? { lastConnectedAt: r.lastConnectedAt }
        : {}),
      ...(r.lastTuneup && typeof r.lastTuneup === 'object'
        ? (() => {
            const t = r.lastTuneup as Record<string, unknown>
            const at = typeof t.at === 'number' ? t.at : Number(t.at)
            const warn = typeof t.warn === 'number' ? t.warn : Number(t.warn)
            return Number.isFinite(at) && at > 0 && Number.isFinite(warn)
              ? ({ lastTuneup: { at, warn: Math.max(0, Math.floor(warn)) } } as const)
              : {}
          })()
        : {}),
      ...(r.os === 'linux'
        ? ({ os: 'linux' } as const)
        : r.os === 'windows'
          ? ({ os: 'windows' } as const)
          : {}),
      ...(typeof r.password === 'string' && r.password ? { password: r.password } : {}),
      ...(typeof r.privateKey === 'string' && r.privateKey ? { privateKey: r.privateKey } : {}),
      ...(typeof r.passphrase === 'string' && r.passphrase ? { passphrase: r.passphrase } : {}),
    })
  }
  return out
}

/** 本机敏感字段(密码/私钥正文),按主机 id 索引 */
type LocalSecrets = Record<string, { password?: string; privateKey?: string; passphrase?: string }>

function readSecrets(userId: string | null): LocalSecrets {
  if (!userId || typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(SECRETS_KEY_PREFIX + userId)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    return parsed && typeof parsed === 'object' ? (parsed as LocalSecrets) : {}
  } catch {
    return {}
  }
}

function writeSecrets(userId: string | null, secrets: LocalSecrets): void {
  if (!userId || typeof window === 'undefined') return
  try {
    window.localStorage.setItem(SECRETS_KEY_PREFIX + userId, JSON.stringify(secrets))
  } catch {
    /* 隐私模式/配额满:静默,内存态仍可用 */
  }
}

function pickSecrets(host: RemoteHost): LocalSecrets[string] | null {
  const s: LocalSecrets[string] = {}
  if (host.password) s.password = host.password
  if (host.privateKey) s.privateKey = host.privateKey
  if (host.passphrase) s.passphrase = host.passphrase
  return Object.keys(s).length ? s : null
}

/** 提交给服务端的形状:严格剔除密码/私钥正文 */
function toWire(host: RemoteHost): Record<string, unknown> {
  return {
    id: host.id,
    name: host.name,
    host: host.host,
    port: host.port,
    username: host.username,
    authMethod: host.authMethod,
    ...(host.privateKeyPath ? { privateKeyPath: host.privateKeyPath } : {}),
    ...(host.note ? { note: host.note } : {}),
    ...(host.favorite ? { favorite: true } : {}),
    ...(host.lastConnectedAt ? { lastConnectedAt: host.lastConnectedAt } : {}),
    ...(host.lastTuneup ? { lastTuneup: host.lastTuneup } : {}),
    os: host.os === 'linux' ? 'linux' : 'windows',
  }
}

export interface RemoteHostsApi {
  hosts: RemoteHost[]
  loading: boolean
  error: string | null
  /** 是否真的从服务端读到(用于 UI 上标明"云端同步") */
  serverBacked: boolean
  upsertHost: (host: RemoteHost) => Promise<void>
  removeHost: (id: string) => Promise<void>
  refresh: () => Promise<void>
  createDraft: () => RemoteHost
}

export function useRemoteHosts(userId: string | null): RemoteHostsApi {
  const t = useTranslations('remote')
  const tRef = React.useRef(t)
  tRef.current = t
  const [hosts, setHosts] = React.useState<RemoteHost[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [serverBacked, setServerBacked] = React.useState(false)

  /** 合并本机敏感字段:服务端只存骨架,密码/私钥正文从本机补回 */
  const mergeSecrets = React.useCallback(
    (list: RemoteHost[], secrets: LocalSecrets): RemoteHost[] => {
      return list.map((h) => {
        const s = secrets[h.id]
        if (!s) return h
        return {
          ...h,
          ...(s.password ? { password: s.password } : {}),
          ...(s.privateKey ? { privateKey: s.privateKey } : {}),
          ...(s.passphrase ? { passphrase: s.passphrase } : {}),
        }
      })
    },
    [],
  )

  /** 把旧版本地数据一次性搬到服务端 */
  const migrateLegacy = React.useCallback(async (): Promise<RemoteHost[]> => {
    if (!userId || typeof window === 'undefined') return []
    let raw: string | null = null
    try {
      raw = window.localStorage.getItem(LEGACY_KEY_PREFIX + userId)
    } catch {
      return []
    }
    if (!raw) return []
    const legacy = sanitize(JSON.parse(raw) as unknown)
    if (!legacy.length) return []

    // 敏感字段先在本机留底,再只把骨架送服务端
    const secrets: LocalSecrets = {}
    for (const h of legacy) {
      const s = pickSecrets(h)
      if (s) secrets[h.id] = s
    }
    if (Object.keys(secrets).length) writeSecrets(userId, { ...readSecrets(userId), ...secrets })

    const result = await fetchApi<{ imported: number }>('/remote/hosts/import', {
      method: 'POST',
      body: JSON.stringify({ hosts: legacy.map(toWire) }),
    })
    if (result.success) {
      try {
        window.localStorage.setItem(LEGACY_KEY_PREFIX + userId + ':bak', raw)
        window.localStorage.removeItem(LEGACY_KEY_PREFIX + userId)
      } catch {
        /* 留档失败不影响迁移已完成这个事实 */
      }
    }
    return mergeSecrets(legacy, secrets)
  }, [mergeSecrets, userId])

  const load = React.useCallback(async (): Promise<void> => {
    if (!userId) {
      setHosts([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const result = await fetchApi<{ hosts: RemoteHost[] }>('/remote/hosts')
      if (!result.success) {
        setError(result.error)
        setLoading(false)
        return
      }
      let list = sanitize(result.data.hosts)
      if (list.length === 0) {
        const migrated = await migrateLegacy()
        if (migrated.length) list = migrated
      }
      setServerBacked(true)
      setHosts(mergeSecrets(list, readSecrets(userId)))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [mergeSecrets, migrateLegacy, userId])

  React.useEffect(() => {
    void load()
  }, [load])

  const upsertHost = React.useCallback(
    async (host: RemoteHost): Promise<void> => {
      // 敏感字段先落本机(同步,不丢),骨架再异步上服务端
      if (userId) {
        const secrets = readSecrets(userId)
        const s = pickSecrets(host)
        if (s) secrets[host.id] = s
        else delete secrets[host.id]
        writeSecrets(userId, secrets)
      }
      setHosts((prev) => {
        const idx = prev.findIndex((h) => h.id === host.id)
        return idx >= 0 ? prev.map((h, i) => (i === idx ? host : h)) : [...prev, host]
      })

      const result = await fetchApi(`/remote/hosts/${encodeURIComponent(host.id)}`, {
        method: 'PUT',
        body: JSON.stringify(toWire(host)),
      })
      if (!result.success) {
        setError(tRef.current('cloudSaveFailed', { error: result.error }))
      }
    },
    [userId],
  )

  const removeHost = React.useCallback(
    async (id: string): Promise<void> => {
      if (userId) {
        const secrets = readSecrets(userId)
        delete secrets[id]
        writeSecrets(userId, secrets)
      }
      setHosts((prev) => prev.filter((h) => h.id !== id))
      const result = await fetchApi(`/remote/hosts/${encodeURIComponent(id)}`, { method: 'DELETE' })
      if (!result.success) setError(tRef.current('cloudDeleteFailed', { error: result.error }))
    },
    [userId],
  )

  /** 新建草稿(未保存前只活在表单里) */
  const createDraft = React.useCallback(
    (): RemoteHost => ({
      id: newId(),
      name: '',
      host: '',
      port: 22,
      username: '',
      authMethod: 'keyPath',
      os: 'windows',
    }),
    [],
  )

  return { hosts, loading, error, serverBacked, upsertHost, removeHost, refresh: load, createDraft }
}
