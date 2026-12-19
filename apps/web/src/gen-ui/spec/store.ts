// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * spec 的配置库读写（纯逻辑，零网络）
 *
 * 存储口径与 home-schema 完全一致：走 system_configs 表，
 * key = `admin_page_spec.<specId>`，type = json，category = general，isPublic = false。
 * 这样能直接复用 /admin/configs 的增删改查与权限，不需要新建表。
 *
 * 适配器注入：生产用 store-web.ts 的 apiOrThrow 实现，单测用内存假体。
 */

import { errorMessage } from '@ihui/shared/utils/error-messages'
import { pickItems } from './compile'
import type { CrudSpec } from './schema'
import { validateSpec } from './validate'

export const PAGE_SPEC_KEY_PREFIX = 'admin_page_spec.'
export const PAGE_SPEC_DRAFT_SUFFIX = '_draft'
/** 版本历史独立前缀，不能复用 admin_page_spec.，否则会被管理台当成一个页面列出来 */
export const PAGE_SPEC_HISTORY_KEY_PREFIX = 'admin_page_spec_history.'
/** 当前生产版的来源记录独立前缀，避免混进页面列表 */
export const PAGE_SPEC_META_KEY_PREFIX = 'admin_page_spec_meta.'
export const PAGE_SPEC_HISTORY_LIMIT = 20

/** published=线上生效；draft=待发布草稿（与 home_schema / home_schema_draft 同构） */
export type SpecVariant = 'published' | 'draft'

/** 被覆盖的历史版本由哪类动作写入：publish=普通发布；rollback=回滚把当时的生产版归档 */
export type PageSpecHistoryAction = 'publish' | 'rollback'

/** spec 是哪种动作产出的：手动编辑 / AI 生成 / AI 修订 / 回滚 */
export type PageSpecSource = 'manual' | 'ai-generate' | 'ai-revise' | 'rollback'

/** 当前生产版或历史版本的来源元数据；旧版本未记录时为 null */
export interface PageSpecMeta {
  source: PageSpecSource
  actor: string
  at: string
  model?: string | null
  instruction?: string | null
  note?: string | null
  /** 回滚目标版本号；普通发布为 null */
  baseVersion?: number | null
}

export interface PageSpecMetaInput {
  source: PageSpecSource
  actor?: string
  model?: string | null
  instruction?: string | null
  note?: string | null
  baseVersion?: number | null
}

export interface PageSpecHistoryEntry {
  /** 单调递增，只用于排序/展示；不承诺跨页面唯一 */
  version: number
  savedAt: string
  action: PageSpecHistoryAction
  spec: CrudSpec
  /** 该历史版本在成为生产版时的来源；旧数据没有记录则为 undefined */
  meta?: PageSpecMeta
}

export interface PageSpecHistoryState {
  entries: PageSpecHistoryEntry[]
  errors: string[]
}

export interface ConfigRow {
  id: string
  key: string
  value: string
  type?: string
  category?: string
  isPublic?: boolean
  description?: string
  updatedAt?: string
}

export interface SpecStoreAdapter {
  list(): Promise<unknown>
  create(body: Record<string, unknown>): Promise<unknown>
  update(id: string, body: Record<string, unknown>): Promise<unknown>
  remove(id: string): Promise<unknown>
}

export interface LoadedPageSpec {
  /** 校验通过后的 spec；未配置或校验失败为 null */
  spec: CrudSpec | null
  row: ConfigRow | null
  /** found=false 表示库里没有这条配置（走代码里的 fallback） */
  found: boolean
  errors: string[]
}

export function pageSpecKey(id: string, variant: SpecVariant = 'published'): string {
  const suffix = variant === 'draft' ? PAGE_SPEC_DRAFT_SUFFIX : ''
  return `${PAGE_SPEC_KEY_PREFIX}${id}${suffix}`
}

/** 把 /api/admin/configs 的响应（数组或 {list}）归一化成行 */
export function normalizeConfigRows(payload: unknown): ConfigRow[] {
  return pickItems(payload).flatMap((raw) => {
    if (!raw || typeof raw !== 'object') return []
    const key = raw['key']
    const value = raw['value']
    if (typeof key !== 'string' || typeof value !== 'string') return []
    return [
      {
        id: String(raw['id'] ?? ''),
        key,
        value,
        type: typeof raw['type'] === 'string' ? raw['type'] : undefined,
        category: typeof raw['category'] === 'string' ? raw['category'] : undefined,
        isPublic: raw['isPublic'] === true,
        description: typeof raw['description'] === 'string' ? raw['description'] : undefined,
        updatedAt: typeof raw['updatedAt'] === 'string' ? raw['updatedAt'] : undefined,
      },
    ]
  })
}

export async function listPageSpecRows(adapter: SpecStoreAdapter): Promise<ConfigRow[]> {
  const rows = normalizeConfigRows(await adapter.list())
  return rows.filter((row) => row.key.startsWith(PAGE_SPEC_KEY_PREFIX))
}

export async function loadPageSpec(
  id: string,
  adapter: SpecStoreAdapter,
  variant: SpecVariant = 'published',
): Promise<LoadedPageSpec> {
  const rows = await listPageSpecRows(adapter)
  const row = rows.find((item) => item.key === pageSpecKey(id, variant)) ?? null
  if (!row) return { spec: null, row: null, found: false, errors: [] }

  let parsed: unknown
  try {
    parsed = JSON.parse(row.value)
  } catch {
    return { spec: null, row, found: true, errors: [`${row.key} 的 value 不是合法 JSON`] }
  }

  const result = validateSpec(parsed)
  if (!result.ok || !result.spec) {
    return {
      spec: null,
      row,
      found: true,
      errors: result.errors.length > 0 ? result.errors : ['spec 校验未通过'],
    }
  }
  return { spec: result.spec, row, found: true, errors: [] }
}

export interface SaveResult {
  key: string
  rowId: string
  created: boolean
}

/** 保存前先校验：非法 spec 一律不落库（fail-closed） */
export async function savePageSpec(
  id: string,
  spec: unknown,
  adapter: SpecStoreAdapter,
  variant: SpecVariant = 'published',
): Promise<SaveResult> {
  const result = validateSpec(spec)
  if (!result.ok || !result.spec) {
    throw new Error(`spec 未通过校验，拒绝保存：${result.errors.slice(0, 5).join('；')}`)
  }

  const key = pageSpecKey(id, variant)
  const body = {
    key,
    value: JSON.stringify(result.spec),
    type: 'json',
    category: 'general',
    isPublic: false,
    description: `gen-ui page spec: ${id}`,
  }

  const rows = await listPageSpecRows(adapter)
  const existing = rows.find((row) => row.key === key)
  if (existing) {
    await adapter.update(existing.id, body)
    return { key, rowId: existing.id, created: false }
  }
  const response = (await adapter.create(body)) as { id?: string } | null
  return { key, rowId: String(response?.id ?? ''), created: true }
}

export async function removePageSpec(id: string, adapter: SpecStoreAdapter): Promise<boolean> {
  const rows = await listPageSpecRows(adapter)
  const existing = rows.find((row) => row.key === pageSpecKey(id))
  if (!existing) return false
  await adapter.remove(existing.id)
  return true
}

export interface LoadedWithFallback {
  spec: CrudSpec | null
  /** draft=命中了草稿；published=命中生产；none=都没命中 */
  source: 'draft' | 'published' | 'none'
  errors: string[]
}

/**
 * 带草稿回退的读取：
 *  - preferDraft=true（预览态）：先读草稿，草稿不存在或校验不过 → 回退生产；
 *  - preferDraft=false（正常态）：只读生产。
 */
export async function loadPageSpecWithFallback(
  id: string,
  adapter: SpecStoreAdapter,
  options: { preferDraft?: boolean } = {},
): Promise<LoadedWithFallback> {
  if (options.preferDraft) {
    const draft = await loadPageSpec(id, adapter, 'draft')
    if (draft.spec) return { spec: draft.spec, source: 'draft', errors: [] }
    const published = await loadPageSpec(id, adapter, 'published')
    if (published.spec) {
      return {
        spec: published.spec,
        source: 'published',
        errors: draft.errors.length > 0 ? draft.errors : [],
      }
    }
    return {
      spec: null,
      source: 'none',
      errors: draft.errors.length > 0 ? draft.errors : published.errors,
    }
  }

  const published = await loadPageSpec(id, adapter, 'published')
  return {
    spec: published.spec,
    source: published.spec ? 'published' : 'none',
    errors: published.errors,
  }
}

export interface PublishResult extends SaveResult {
  published: true
  /** 本次发布写入的来源记录；未传 meta 时为 undefined */
  meta?: PageSpecMeta
  /** 来源记录写入失败不阻断发布，但必须把错误带回界面 */
  metaError?: string
}

/** 历史版本存单独的 configs key；不会进 listPageSpecRows / summarizeSpecs */
export function pageSpecHistoryKey(id: string): string {
  return `${PAGE_SPEC_HISTORY_KEY_PREFIX}${id}`
}

/** 当前生产版的来源记录 key；同样不会进页面列表 */
export function pageSpecMetaKey(id: string): string {
  return `${PAGE_SPEC_META_KEY_PREFIX}${id}`
}

const PAGE_SPEC_SOURCES: readonly PageSpecSource[] = [
  'manual',
  'ai-generate',
  'ai-revise',
  'rollback',
]

/**
 * 解析来源记录。字段缺失按“未记录”降级，不因一条旧数据/坏数据阻断整个发布或历史展示。
 */
export function normalizePageSpecMeta(raw: unknown): PageSpecMeta | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const source = PAGE_SPEC_SOURCES.includes(item['source'] as PageSpecSource)
    ? (item['source'] as PageSpecSource)
    : 'manual'
  const actor = typeof item['actor'] === 'string' ? item['actor'].trim() : ''
  const at = typeof item['at'] === 'string' ? item['at'] : ''
  const text = (value: unknown): string | null =>
    typeof value === 'string' && value.trim() ? value.trim() : null
  const version = Number(item['baseVersion'])
  return {
    source,
    actor: actor || '未记录',
    at,
    model: text(item['model']),
    instruction: text(item['instruction']),
    note: text(item['note']),
    baseVersion: Number.isFinite(version) && version > 0 ? version : null,
  }
}

/** 读当前生产版的来源；配置不存在、JSON 坏了或不认识都返回 null */
export async function loadPageSpecMeta(
  id: string,
  adapter: SpecStoreAdapter,
): Promise<PageSpecMeta | null> {
  const rows = normalizeConfigRows(await adapter.list())
  const row = rows.find((item) => item.key === pageSpecMetaKey(id))
  if (!row) return null
  try {
    return normalizePageSpecMeta(JSON.parse(row.value))
  } catch {
    return null
  }
}

export async function savePageSpecMeta(
  id: string,
  meta: PageSpecMeta,
  adapter: SpecStoreAdapter,
): Promise<void> {
  const key = pageSpecMetaKey(id)
  const body = {
    key,
    value: JSON.stringify(meta),
    type: 'json',
    category: 'general',
    isPublic: false,
    description: `gen-ui page spec meta: ${id}`,
  }
  const rows = normalizeConfigRows(await adapter.list())
  const existing = rows.find((item) => item.key === key)
  if (existing) {
    await adapter.update(existing.id, body)
    return
  }
  await adapter.create(body)
}

/** 读历史并逐条重校验；坏条目跳过、错误带回界面，不让一条脏数据毁掉整个历史 */
export async function loadPageSpecHistory(
  id: string,
  adapter: SpecStoreAdapter,
): Promise<PageSpecHistoryState> {
  const rows = normalizeConfigRows(await adapter.list())
  const row = rows.find((item) => item.key === pageSpecHistoryKey(id))
  if (!row) return { entries: [], errors: [] }

  let parsed: unknown
  try {
    parsed = JSON.parse(row.value)
  } catch {
    return { entries: [], errors: [`${row.key} 的 value 不是合法 JSON`] }
  }
  if (!Array.isArray(parsed)) {
    return { entries: [], errors: [`${row.key} 不是历史数组`] }
  }

  const entries: PageSpecHistoryEntry[] = []
  const errors: string[] = []
  parsed.forEach((raw, index) => {
    if (!raw || typeof raw !== 'object') {
      errors.push(`第 ${index + 1} 条历史不是对象`)
      return
    }
    const item = raw as Record<string, unknown>
    const result = validateSpec(item['spec'])
    if (!result.ok || !result.spec) {
      errors.push(`第 ${index + 1} 条历史 spec 校验失败`)
      return
    }
    const version = Number(item['version'])
    const meta = normalizePageSpecMeta(item['meta'])
    entries.push({
      version: Number.isFinite(version) && version > 0 ? version : index + 1,
      savedAt: typeof item['savedAt'] === 'string' ? item['savedAt'] : '',
      action: item['action'] === 'rollback' ? 'rollback' : 'publish',
      spec: result.spec,
      ...(meta ? { meta } : {}),
    })
  })

  entries.sort((a, b) => b.version - a.version)
  return { entries, errors }
}

async function writePageSpecHistory(
  id: string,
  entries: PageSpecHistoryEntry[],
  adapter: SpecStoreAdapter,
): Promise<void> {
  const key = pageSpecHistoryKey(id)
  const body = {
    key,
    value: JSON.stringify(entries),
    type: 'json',
    category: 'general',
    isPublic: false,
    description: `gen-ui page spec history: ${id}`,
  }
  const rows = normalizeConfigRows(await adapter.list())
  const existing = rows.find((item) => item.key === key)
  if (existing) {
    await adapter.update(existing.id, body)
    return
  }
  await adapter.create(body)
}

/**
 * 归档一个版本。只在“即将覆盖生产”时调用；同一份 spec 已是最新历史时不重复追加，
 * 避免发布失败重试或同日重复发布把历史刷满。
 */
export async function appendPageSpecHistory(
  id: string,
  spec: unknown,
  adapter: SpecStoreAdapter,
  options: {
    action?: PageSpecHistoryAction
    now?: string
    limit?: number
    meta?: PageSpecMeta | null
  } = {},
): Promise<PageSpecHistoryState> {
  const result = validateSpec(spec)
  if (!result.ok || !result.spec) {
    throw new Error(`历史 spec 未通过校验：${result.errors.slice(0, 5).join('；')}`)
  }

  const current = await loadPageSpecHistory(id, adapter)
  const latest = current.entries[0]
  if (latest && JSON.stringify(latest.spec) === JSON.stringify(result.spec)) {
    return current
  }

  const limit = Math.max(1, options.limit ?? PAGE_SPEC_HISTORY_LIMIT)
  const entry: PageSpecHistoryEntry = {
    version: (latest?.version ?? 0) + 1,
    savedAt: options.now ?? new Date().toISOString(),
    action: options.action ?? 'publish',
    spec: result.spec,
    ...(options.meta ? { meta: options.meta } : {}),
  }
  const entries = [entry, ...current.entries].slice(0, limit)
  await writePageSpecHistory(id, entries, adapter)
  return { entries, errors: current.errors }
}

export interface PublishPageSpecOptions {
  historyAction?: PageSpecHistoryAction
  now?: string
  /** 本次发布的来源（谁、AI/手动、模型、指令）；不传则不写来源记录 */
  meta?: PageSpecMetaInput
}

/** 发布 = 把草稿整体拷到生产 key（发布前再校验一次，草稿被改坏也发不出去） */
export async function publishPageSpec(
  id: string,
  adapter: SpecStoreAdapter,
  options: PublishPageSpecOptions = {},
): Promise<PublishResult> {
  const draft = await loadPageSpec(id, adapter, 'draft')
  if (!draft.spec) {
    throw new Error(`草稿不存在或校验未通过：${draft.errors.join('；') || '未找到草稿'}`)
  }

  // 覆盖前先把当前生产版写进历史；写历史失败就不发布，避免“新版本生效但旧版丢失”。
  const existing = await loadPageSpec(id, adapter, 'published')
  const existingMeta = await loadPageSpecMeta(id, adapter)
  if (existing.spec && JSON.stringify(existing.spec) !== JSON.stringify(draft.spec)) {
    await appendPageSpecHistory(id, existing.spec, adapter, {
      action: options.historyAction ?? 'publish',
      now: options.now,
      meta: existingMeta,
    })
  }

  const saved = await savePageSpec(id, draft.spec, adapter, 'published')

  let meta: PageSpecMeta | undefined
  let metaError: string | undefined
  if (options.meta) {
    meta = {
      source: options.meta.source,
      actor: options.meta.actor?.trim() || '未记录',
      at: options.now ?? new Date().toISOString(),
      model: options.meta.model ?? null,
      instruction: options.meta.instruction ?? null,
      note: options.meta.note ?? null,
      baseVersion: options.meta.baseVersion ?? null,
    }
    // 来源记录是附加审计信息：写失败不回滚生产，但要把错误带给调用方。
    try {
      await savePageSpecMeta(id, meta, adapter)
    } catch (error) {
      metaError = errorMessage(error)
    }
  }

  return {
    ...saved,
    published: true,
    ...(meta ? { meta } : {}),
    ...(metaError ? { metaError } : {}),
  }
}

/** 回滚：目标历史版本先存草稿，再走正常发布；当前生产版会由 publishPageSpec 自动归档 */
export async function rollbackPageSpec(
  id: string,
  spec: unknown,
  adapter: SpecStoreAdapter,
  options: { now?: string; meta?: PageSpecMetaInput } = {},
): Promise<PublishResult> {
  const result = validateSpec(spec)
  if (!result.ok || !result.spec) {
    throw new Error(`回滚目标 spec 未通过校验：${result.errors.slice(0, 5).join('；')}`)
  }
  await savePageSpec(id, result.spec, adapter, 'draft')
  return publishPageSpec(id, adapter, {
    historyAction: 'rollback',
    now: options.now,
    meta: options.meta,
  })
}

/** 丢弃草稿，不动生产 */
export async function discardPageSpecDraft(
  id: string,
  adapter: SpecStoreAdapter,
): Promise<boolean> {
  const rows = await listPageSpecRows(adapter)
  const existing = rows.find((row) => row.key === pageSpecKey(id, 'draft'))
  if (!existing) return false
  await adapter.remove(existing.id)
  return true
}

/** 列出库里已发布的页面 spec（供 /admin/gen-ui 控制台展示；草稿单列一行） */
export function summarizeSpecs(
  rows: ConfigRow[],
): Array<{ id: string; variant: SpecVariant; sizeBytes: number; updatedAt?: string }> {
  return rows.map((row) => {
    const raw = row.key.slice(PAGE_SPEC_KEY_PREFIX.length)
    const isDraft = raw.endsWith(PAGE_SPEC_DRAFT_SUFFIX)
    return {
      id: isDraft ? raw.slice(0, -PAGE_SPEC_DRAFT_SUFFIX.length) : raw,
      variant: isDraft ? ('draft' as const) : ('published' as const),
      sizeBytes: row.value.length,
      updatedAt: row.updatedAt,
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
