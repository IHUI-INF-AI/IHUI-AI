/**
 * 制品 db 能力访问规则编译器（2026-12-24 第 437 批，对标 upstream-caps.go + internal/artifact/db.go）。
 *
 * capabilities.db.rules 声明每个路径前缀允许读写的最低访问等级（view < interact < admin < owner），
 * 支持 {self} 段代表当前查看者自己的子空间。默认规则：所有进入者可读（view）、interact 可写，
 * data/users/<自己的 id> 归自己所有（读 view、写 interact，其他用户的子树关闭）。
 * 本模块只负责规则解析/校验/判定，不读写存储，供发版校验、artifact_data 的 as_level 模拟与分享页复用。
 */

export const ARTIFACT_DB_MAX_RULES = 64
export const ARTIFACT_DB_MAX_SEGMENTS = 16
export const ARTIFACT_DB_MAX_SEG_BYTES = 200

export type ArtifactDbLevelName = 'view' | 'interact' | 'admin' | 'owner'
type DbRuleLevelName = ArtifactDbLevelName | 'self'

export interface ArtifactDbRule {
  path: string
  read?: string
  write?: string
}

export interface ArtifactDbConfig {
  rules: ArtifactDbRule[]
}

export interface ArtifactDbViewer {
  id: string
  level: ArtifactDbLevelName
  agent?: boolean
}

const LEVELS: Record<DbRuleLevelName, number> = {
  view: 0,
  interact: 1,
  admin: 2,
  owner: 3,
  self: 4,
}
const LEVEL_UNSET = -1

export const ARTIFACT_DB_CONFIG_HELP =
  'it is {} or {"rules": [{"path": "votes", "read": "view", "write": "owner"}]}, where read and write are levels: view, interact, admin, owner or self'

export function parseArtifactDbLevel(raw: string): ArtifactDbLevelName | null {
  switch (raw.trim().toLowerCase()) {
    case 'view':
      return 'view'
    case 'interact':
      return 'interact'
    case 'admin':
      return 'admin'
    case 'owner':
      return 'owner'
    default:
      return null
  }
}

function splitRulePath(p: string): string[] {
  const clean = p.replace(/^\/+|\/+$/g, '')
  return clean ? clean.split('/') : []
}

function checkRuleSegment(seg: string): string | null {
  if (!seg) return 'a path has no empty segment'
  if (seg === '.' || seg === '..') return `${JSON.stringify(seg)} can't be a segment`
  if (Buffer.byteLength(seg, 'utf8') > ARTIFACT_DB_MAX_SEG_BYTES) {
    return `a segment is at most ${ARTIFACT_DB_MAX_SEG_BYTES} bytes`
  }
  for (const ch of seg) {
    if (!/[a-zA-Z0-9_\-\.~:@+]/.test(ch)) {
      return `segment ${JSON.stringify(seg)}: segments use letters, digits and _ - . ~ : @ + only`
    }
  }
  return null
}

function isRuleLevelName(s: string): s is DbRuleLevelName {
  return Object.prototype.hasOwnProperty.call(LEVELS, s)
}

/**
 * 解析并校验 capabilities.db。校验规则与上游 ParseDBConfig 相同，
 * 不合法时抛出普通 Error（调用方包装成 bad_capabilities 或工具错误）。
 */
export function parseArtifactDbConfig(raw: unknown): ArtifactDbConfig {
  let source: Record<string, unknown> = {}
  if (raw !== undefined && raw !== null) {
    if (typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error(ARTIFACT_DB_CONFIG_HELP)
    }
    source = raw as Record<string, unknown>
  }
  const rawRules = source.rules
  if (rawRules !== undefined && rawRules !== null && !Array.isArray(rawRules)) {
    throw new Error(ARTIFACT_DB_CONFIG_HELP)
  }
  const list = Array.isArray(rawRules) ? rawRules : []
  if (list.length > ARTIFACT_DB_MAX_RULES) {
    throw new Error(`${list.length} rules; the most is ${ARTIFACT_DB_MAX_RULES}`)
  }
  const rules: ArtifactDbRule[] = []
  for (const [index, item] of list.entries()) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new Error(ARTIFACT_DB_CONFIG_HELP)
    }
    const r = item as Record<string, unknown>
    if (typeof r.path !== 'string' || (r.read !== undefined && typeof r.read !== 'string')) {
      throw new Error(ARTIFACT_DB_CONFIG_HELP)
    }
    if (r.write !== undefined && typeof r.write !== 'string') {
      throw new Error(ARTIFACT_DB_CONFIG_HELP)
    }
    const rule: ArtifactDbRule = {
      path: r.path,
      ...(r.read !== undefined ? { read: r.read } : {}),
      ...(r.write !== undefined ? { write: r.write } : {}),
    }
    const segs = splitRulePath(rule.path)
    for (const [j, seg] of segs.entries()) {
      if (seg === '{self}') {
        if (j !== segs.length - 1 || j === 0) {
          throw new Error(`rule ${index}: {self} is the last segment of a path below a prefix`)
        }
        continue
      }
      const bad = checkRuleSegment(seg)
      if (bad) throw new Error(`rule ${index}: ${bad}`)
    }
    if (segs.length > ARTIFACT_DB_MAX_SEGMENTS) {
      throw new Error(`rule ${index}: a path has at most ${ARTIFACT_DB_MAX_SEGMENTS} segments`)
    }
    rules.push(rule)
  }
  const seen = new Set<string>()
  const selfPrefix = new Set<string>()
  for (const [index, r] of rules.entries()) {
    const segs = splitRulePath(r.path)
    const key = segs.join('/')
    if (seen.has(key)) {
      throw new Error(`rule ${index}: a second rule for ${JSON.stringify(r.path)}`)
    }
    seen.add(key)
    if (segs.length > 0 && segs[segs.length - 1] === '{self}') {
      selfPrefix.add(segs.slice(0, -1).join('/'))
    }
    for (const l of [r.read, r.write]) {
      if (l !== undefined && l !== '' && !isRuleLevelName(l)) {
        throw new Error(
          `rule ${index}: ${JSON.stringify(l)} isn't a level; they are view, interact, admin, owner and self`,
        )
      }
    }
  }
  for (const [index, r] of rules.entries()) {
    const segs = splitRulePath(r.path)
    const key = segs.join('/')
    const self = segs.length > 0 && segs[segs.length - 1] === '{self}'
    const usesSelf = r.read === 'self' || r.write === 'self'
    if (usesSelf && (self || !selfPrefix.has(key))) {
      throw new Error(`rule ${index}: self goes only on the rule at the prefix of a {self} rule`)
    }
    if (r.read === 'self' && r.write !== 'self') {
      throw new Error(`rule ${index}: read self is valid only with write self`)
    }
    if (
      selfPrefix.has(key) &&
      (r.read === undefined || r.read === '' || r.write === undefined || r.write === '')
    ) {
      throw new Error(`rule ${index}: the rule at a {self} rule's prefix sets both read and write`)
    }
    const rl = r.read ? LEVELS[r.read as DbRuleLevelName] : undefined
    const wl = r.write ? LEVELS[r.write as DbRuleLevelName] : undefined
    if (rl !== undefined && wl !== undefined && wl < rl) {
      throw new Error(`rule ${index}: writing implies reading, so write is never below read`)
    }
  }
  return { rules }
}

interface CompiledRule {
  segs: string[]
  read: number
  write: number
  self: boolean
}

export interface ArtifactDbRuleSet {
  can(viewer: ArtifactDbViewer, segs: string[], write: boolean): boolean
}

function compileArtifactDbRules(config: ArtifactDbConfig): ArtifactDbRuleSet {
  const rules: CompiledRule[] = []
  const declared = new Set<string>()
  for (const r of config.rules) {
    const segs = splitRulePath(r.path)
    const read = r.read ? LEVELS[r.read as DbRuleLevelName] : LEVEL_UNSET
    const write = r.write ? LEVELS[r.write as DbRuleLevelName] : LEVEL_UNSET
    rules.push({
      segs,
      read,
      write,
      self: segs.length > 0 && segs[segs.length - 1] === '{self}',
    })
    declared.add(segs.join('/'))
  }
  if (!declared.has('data/users')) {
    rules.push({ segs: ['data', 'users'], read: LEVELS.self, write: LEVELS.self, self: false })
  }
  if (!declared.has('data/users/{self}')) {
    rules.push({
      segs: ['data', 'users', '{self}'],
      read: LEVEL_UNSET,
      write: LEVEL_UNSET,
      self: true,
    })
  }
  // 浅层在前、深层覆盖；同长度保持声明顺序（与上游稳定排序一致）
  rules.sort((a, b) => a.segs.length - b.segs.length)

  const levelsOf = (segs: string[], id: string): { read: number; write: number } => {
    let read = LEVELS.view
    let write = LEVELS.interact
    const above = new Map<string, { read: number; write: number }>()
    for (const r of rules) {
      if (r.segs.length > segs.length) continue
      let match = true
      for (const [i, s] of r.segs.entries()) {
        if (s === '{self}') {
          if (!id || segs[i] !== id) match = false
          break
        }
        if (segs[i] !== s) {
          match = false
          break
        }
      }
      if (!match) continue
      if (r.self) {
        const prefix = r.segs.slice(0, -1).join('/')
        const base = above.get(prefix) ?? { read, write }
        const sr = r.read === LEVEL_UNSET ? base.read : r.read
        const sw = r.write === LEVEL_UNSET ? base.write : r.write
        read = Math.min(read, sr)
        write = Math.min(write, sw)
        continue
      }
      above.set(r.segs.join('/'), { read, write })
      if (r.read !== LEVEL_UNSET) read = r.read
      if (r.write !== LEVEL_UNSET) write = r.write
      if (write < read) write = read
    }
    return { read, write }
  }

  return {
    can(viewer: ArtifactDbViewer, segs: string[], write: boolean): boolean {
      if (viewer.agent) return true
      const level = LEVELS[viewer.level]
      const { read, write: w } = levelsOf(segs, viewer.id)
      const need = write ? w : read
      return need !== LEVELS.self && level >= need
    },
  }
}

export function compileArtifactDbRuleSet(raw: unknown): ArtifactDbRuleSet {
  return compileArtifactDbRules(parseArtifactDbConfig(raw))
}
