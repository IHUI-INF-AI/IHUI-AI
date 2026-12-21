// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie found 路由组发现与重置（2026-12-21 第 175 批，对标 Routing 页面 refind）。
 *
 * 语义：同一模型被两个及以上 Provider 提供时，系统自动发现一个 `auto/<model>` 组合组，
 * 成员为 `<provider>/<model>`。首次 refind 会落库为可编辑路由组（slug 为合法化后的
 * `auto-<model>-<hash>`）；此后若被用户改坏，再次 refind 恢复为发现时的成员与默认策略。
 */
import { createHash } from 'node:crypto'
import {
  createRoutingGroup,
  isValidRoutingGroupSlug,
  listRoutingGroups,
  updateRoutingGroup,
  type RoutingGroupMemberInput,
  type RoutingGroupWithMembers,
} from './relay-routing-group.js'
import { listMagpieProviders, type MagpieProviderView } from './relay-magpie-admin-providers.js'
import { publicModelIdsOf } from './relay-magpie-remote-serving.js'

export interface FoundRoutingGroup {
  id: string
  key: string
  slug: string
  displayName: string
  strategy: 'smart'
  remark: string
  source: 'found'
  members: RoutingGroupMemberInput[]
}

const FOUND_REMARK = '系统按同名模型多供应商自动发现（refind 可恢复默认成员）'

/** 把模型名稳定映射为合法路由组 slug（≤64，带 6 位哈希防碰撞）。 */
export function foundRoutingGroupSlug(model: string): string {
  const hash = createHash('sha1').update(model).digest('hex').slice(0, 6)
  const safe = model
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[^a-z0-9]+/, '')
    .replace(/[-_]{2,}/g, '-')
    .replace(/[-_.]+$/, '')
  const prefix = `auto-${safe || 'model'}`.slice(0, 64 - 7)
  const slug = `${prefix}-${hash}`
  return isValidRoutingGroupSlug(slug) ? slug : `auto-model-${hash}`
}

/** 纯构造：按 Provider 公开模型找出被 ≥2 家同时提供的模型并生成默认成员。 */
export function buildFoundRoutingGroups(
  providers: Pick<MagpieProviderView, 'id' | 'models'>[],
): FoundRoutingGroup[] {
  const byModel = new Map<string, Set<string>>()
  for (const p of providers) {
    if (!p.id) continue
    for (const model of publicModelIdsOf(p as MagpieProviderView)) {
      let set = byModel.get(model)
      if (!set) {
        set = new Set()
        byModel.set(model, set)
      }
      set.add(p.id)
    }
  }
  const out: FoundRoutingGroup[] = []
  for (const [model, providerIds] of [...byModel.entries()].sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    if (providerIds.size < 2) continue
    const members: RoutingGroupMemberInput[] = [...providerIds].sort().map((providerId, index) => ({
      model: `${providerId}/${model}`,
      weight: 1,
      priority: index,
      enabled: true,
    }))
    const key = `auto/${model}`
    out.push({
      id: `found/${key}`,
      key,
      slug: foundRoutingGroupSlug(model),
      displayName: key,
      strategy: 'smart',
      remark: FOUND_REMARK,
      source: 'found',
      members,
    })
  }
  return out
}

/** 按 id / key / slug / displayName / group/<slug> 匹配 found 组。 */
export function findFoundRoutingGroup(
  groups: FoundRoutingGroup[],
  refRaw: string | null | undefined,
): FoundRoutingGroup | undefined {
  const raw = String(refRaw ?? '').trim()
  if (!raw) return undefined
  const normalized = raw
    .replace(/^found\//, '')
    .replace(/^group\//, '')
    .replace(/^routing-group\//, '')
  return groups.find(
    (g) =>
      g.id === raw ||
      g.key === raw ||
      g.key === normalized ||
      g.slug === normalized ||
      g.displayName === normalized ||
      g.id === `found/${normalized}`,
  )
}

async function restoreFoundGroup(found: FoundRoutingGroup): Promise<RoutingGroupWithMembers> {
  const payload = {
    displayName: found.displayName,
    strategy: found.strategy,
    remark: found.remark,
    enabled: true,
    members: found.members,
  }
  const all = await listRoutingGroups()
  const existing = all.find((g) => g.slug === found.slug)
  if (existing) {
    const updated = await updateRoutingGroup(existing.id, payload)
    if (updated) return updated
  }
  try {
    return await createRoutingGroup({ slug: found.slug, ...payload })
  } catch (err) {
    const raced = (await listRoutingGroups()).find((g) => g.slug === found.slug)
    if (raced) {
      const retried = await updateRoutingGroup(raced.id, payload)
      if (retried) return retried
    }
    throw err
  }
}

export interface RefindResult {
  found: FoundRoutingGroup
  group: RoutingGroupWithMembers
  created: boolean
}

/** 把指定 found 组恢复为默认成员与策略；找不到返回 null。 */
export async function refindFoundRoutingGroup(refRaw: string): Promise<RefindResult | null> {
  const providers = await listMagpieProviders()
  const groups = buildFoundRoutingGroups(providers)
  const found = findFoundRoutingGroup(groups, refRaw)
  if (!found) return null
  const before = (await listRoutingGroups()).find((g) => g.slug === found.slug)
  const group = await restoreFoundGroup(found)
  return { found, group, created: !before }
}

/** 重置全部 found 组；body.all=true 时使用。 */
export async function refindAllFoundRoutingGroups(): Promise<RefindResult[]> {
  const providers = await listMagpieProviders()
  const groups = buildFoundRoutingGroups(providers)
  const out: RefindResult[] = []
  for (const found of groups) {
    const before = (await listRoutingGroups()).find((g) => g.slug === found.slug)
    const group = await restoreFoundGroup(found)
    out.push({ found, group, created: !before })
  }
  return out
}

export async function listFoundRoutingGroups(): Promise<FoundRoutingGroup[]> {
  return buildFoundRoutingGroups(await listMagpieProviders())
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
