// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‌​​​​‌‍‍​‌​​‌​​​‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌​​​‌​​‍‌​‌‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌‌‍‍‍‌‌‌​​‍​‌‌‌​​​‍‌‌​‌‌‌​‍‌‍‌​‌‌​‌‍‌‍‍‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌‌‍‌​‌‌‌​‌‍‌​⁠

/**
 * Magpie Management API（`/v1/magpie/admin/*`，2026-12-21）。
 *
 * 覆盖：
 * - 网关 Key 管理：`gateway-keys`、`gateway-keys/models`、`gateway-keys/mcp`、
 *   `gateway-keys/account-windows`、`gateway-keys/{action}`；
 * - 命名账号分组：`account-groups`、`account-groups/{action}`；
 * - 路由组/组合：`routing-groups`、`routing-groups/{id}`、`routing-groups/{action}`。
 *
 * 安全约束见 relay-magpie-admin-auth.ts：网关 Key 管理级别 + 禁浏览器 + 防域名重绑定 +
 * 全响应 `Cache-Control: no-store`；列表永不出 secret。
 */
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import {
  MagpieAdminError,
  assertMagpieAdminRequestAllowed,
  authenticateMagpieAdmin,
  type MagpieAdminCaller,
} from '../services/relay-magpie-admin-auth.js'
import {
  MagpieWarmupError,
  readMagpieWarmupSettings,
  runMagpieDailyWarmup,
  updateMagpieWarmupSettings,
} from '../services/relay-magpie-daily-warmup.js'
import {
  MagpieUpdateVerifyError,
  verifySignedRelease,
  verifyUpdatePush,
} from '../services/relay-magpie-update-verify.js'
import { collectLocalSessionUsage } from '../services/relay-magpie-local-sessions.js'
import { getMagpieLocalSessionPollerStatus } from '../services/relay-magpie-local-session-poller.js'
import {
  addMagpieGatewayKey,
  getMagpieGatewayKey,
  listMagpieGatewayKeys,
  listMagpieKeyMcp,
  listMagpieKeyModels,
  removeMagpieGatewayKey,
  renameMagpieGatewayKey,
  rotateMagpieGatewayKey,
  setMagpieGatewayKeyEnabled,
  setMagpieGatewayKeyLimit,
  setMagpieGatewayKeyListSetting,
  setMagpieGatewayKeyModels,
} from '../services/relay-magpie-gateway-keys.js'
import {
  addMagpieAccountGroup,
  listMagpieAccountGroups,
  removeMagpieAccountGroup,
  renameMagpieAccountGroup,
  setMagpieAccountGroup,
} from '../services/relay-magpie-account-groups.js'
import {
  copyRoutingGroup,
  createRoutingGroup,
  deleteRoutingGroup,
  findRoutingGroupsReferencing,
  isValidRoutingGroupSlug,
  listRoutingGroups,
  parseRoutingGroupModel,
  updateRoutingGroup,
  type CreateRoutingGroupInput,
  type RoutingGroupMemberInput,
  type RoutingGroupWithMembers,
  type UpdateRoutingGroupInput,
} from '../services/relay-routing-group.js'
import {
  readRoutingGroupOrder,
  writeRoutingGroupOrder,
} from '../services/relay-magpie-routing-order.js'
import {
  readRoutingDefaults,
  updateRoutingDefaults,
} from '../services/relay-magpie-routing-defaults.js'
import {
  listFoundRoutingGroups,
  refindAllFoundRoutingGroups,
  refindFoundRoutingGroup,
} from '../services/relay-magpie-found-groups.js'
import {
  handleMagpieProviderAction,
  listMagpieProvidersState,
} from '../services/relay-magpie-admin-providers.js'
import { handleMagpieKeysAction } from '../services/relay-magpie-admin-keys.js'
import {
  cancelMagpieSignIn,
  getMagpieSignInStatus,
  handleMagpieLoginAction,
  listMagpieAccountWindows,
  listMagpieLoginUsage,
  startMagpieSignIn,
  submitMagpieSignInCallback,
} from '../services/relay-magpie-admin-logins.js'

const BASE = '/v1/magpie/admin'

function setNoStore(reply: FastifyReply): void {
  reply.header('Cache-Control', 'no-store')
  reply.header('Pragma', 'no-cache')
}

function sendError(reply: FastifyReply, err: unknown): FastifyReply {
  setNoStore(reply)
  if (err instanceof MagpieAdminError) {
    return reply.code(err.statusCode).send({ error: err.message, code: err.code })
  }
  const message = err instanceof Error ? err.message : String(err)
  const pgCode = (err as { code?: string } | null)?.code
  if (message.startsWith('INVALID_SLUG')) {
    return reply.code(400).send({ error: '路由组标识不合法', code: 'invalid_routing_group_slug' })
  }
  if (message.startsWith('SLUG_IN_USE') || pgCode === '23505') {
    return reply.code(409).send({ error: '路由组标识已被占用', code: 'routing_group_exists' })
  }
  if (message.startsWith('ROUTING_GROUP_SELF_REFERENCE')) {
    return reply
      .code(400)
      .send({ error: '路由组不能引用自身', code: 'routing_group_self_reference' })
  }
  if (message.startsWith('ROUTING_GROUP_CYCLE')) {
    return reply.code(400).send({ error: '路由组嵌套形成环', code: 'routing_group_cycle' })
  }
  if (message.startsWith('ROUTING_GROUP_TOO_DEEP')) {
    return reply.code(400).send({ error: '路由组嵌套层级过深', code: 'routing_group_too_deep' })
  }
  if (message.startsWith('ROUTING_GROUP_MIXED_MODELS')) {
    return reply.code(400).send({
      error: '决策模型与对话模型不能混在同一路由组',
      code: 'routing_group_mixed_models',
    })
  }
  if (message.startsWith('ROUTING_GROUP_DECISION_RESTRICTED:')) {
    const feature = message.slice('ROUTING_GROUP_DECISION_RESTRICTED:'.length)
    return reply.code(400).send({
      error: '只含决策模型的路由组不支持规则、判断模型或非 order 策略',
      code: 'routing_group_decision_restricted',
      feature,
    })
  }
  if (message.startsWith('ROUTING_GROUP_IN_USE:')) {
    const refs = message.slice('ROUTING_GROUP_IN_USE:'.length)
    return reply.code(409).send({
      error: `路由组正被其它组合引用：${refs}`,
      code: 'routing_group_in_use',
      referencedBy: refs.split(',').filter(Boolean),
    })
  }
  return reply.code(500).send({ error: '服务器内部错误', code: 'internal_error' })
}

function bodyOf(request: FastifyRequest): Record<string, unknown> {
  return (request.body && typeof request.body === 'object' ? request.body : {}) as Record<
    string,
    unknown
  >
}

function slugifyLoose(raw: unknown): string {
  const text = String(raw ?? '')
    .trim()
    .replace(/^group\//, '')
    .toLowerCase()
  if (isValidRoutingGroupSlug(text)) return text
  return text
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[^a-z0-9]+/, '')
    .replace(/-+$/g, '')
    .slice(0, 64)
}

function normalizeMembers(raw: unknown): RoutingGroupMemberInput[] | undefined {
  if (raw === undefined) return undefined
  if (!Array.isArray(raw)) {
    throw new MagpieAdminError('members 必须是数组', 400, 'invalid_members')
  }
  const out: RoutingGroupMemberInput[] = []
  for (const item of raw) {
    if (typeof item === 'string') {
      const model = item.trim()
      if (model) out.push({ model })
      continue
    }
    if (!item || typeof item !== 'object') continue
    const obj = item as Record<string, unknown>
    const model = String(obj.model ?? obj.name ?? obj.value ?? '').trim()
    if (!model) continue
    const entry: RoutingGroupMemberInput = { model }
    if (obj.weight !== undefined) entry.weight = Number(obj.weight)
    if (obj.priority !== undefined) entry.priority = Number(obj.priority)
    if (obj.enabled !== undefined) entry.enabled = Boolean(obj.enabled)
    out.push(entry)
  }
  return out
}

function normalizeStrategyAlias(raw: unknown): string | undefined {
  if (raw === undefined || raw === null) return undefined
  const value = String(raw).trim().toLowerCase()
  if (!value) return undefined
  const aliases: Record<string, string> = {
    first: 'manual',
    manual: 'manual',
    cheapest: 'cheap',
    fastest: 'fast',
    least_used: 'usage',
    leastused: 'usage',
    round_robin: 'rotate',
    roundrobin: 'rotate',
  }
  return aliases[value] ?? value
}

function serializeRoutingGroup(group: RoutingGroupWithMembers) {
  const combo = group.members.some((m) => parseRoutingGroupModel(m.model) !== null)
  return {
    ...group,
    name: group.slug,
    label: group.displayName ?? group.slug,
    combo,
    kind: combo ? 'combo' : 'group',
    members: group.members.map((m) => ({
      ...m,
      model: m.model,
      member: m.model,
      weight: m.weight,
      priority: m.priority,
    })),
  }
}

function targetRefOf(body: Record<string, unknown>): string {
  const raw = body.from ?? body.groupId ?? body.id ?? body.group ?? body.slug ?? body.name
  const text = String(raw ?? '').trim()
  if (!text) throw new MagpieAdminError('缺少路由组 id', 400, 'routing_group_id_required')
  return text.replace(/^group\//, '')
}

function findGroup(
  all: RoutingGroupWithMembers[],
  ref: string,
): RoutingGroupWithMembers | undefined {
  return all.find((g) => g.id === ref || g.slug === ref)
}

function buildCreateInput(body: Record<string, unknown>): CreateRoutingGroupInput {
  const rawName = body.name ?? body.slug ?? body.id
  if (rawName === undefined || rawName === null || String(rawName).trim() === '') {
    throw new MagpieAdminError('缺少路由组名称', 400, 'invalid_routing_group_slug')
  }
  const slug = slugifyLoose(body.slug ?? body.id ?? body.name)
  if (!isValidRoutingGroupSlug(slug)) {
    throw new MagpieAdminError(
      '路由组标识只允许小写字母、数字、点、下划线、连字符',
      400,
      'invalid_routing_group_slug',
    )
  }
  const nameText = String(body.name ?? '').trim()
  const displayNameRaw = body.displayName ?? body.label
  const displayName =
    displayNameRaw !== undefined
      ? String(displayNameRaw).trim() || null
      : nameText && nameText !== slug
        ? nameText
        : null
  const input: CreateRoutingGroupInput = {
    slug,
    displayName,
    strategy: normalizeStrategyAlias(body.strategy),
    remark: body.remark !== undefined ? String(body.remark) : undefined,
    members: normalizeMembers(body.members),
    stays: body.stays !== undefined ? String(body.stays) : undefined,
    classifier: body.classifier !== undefined ? (body.classifier as string | null) : undefined,
    classifyPrompt:
      body.classifyPrompt !== undefined ? (body.classifyPrompt as string | null) : undefined,
    classifyImage: body.classifyImage !== undefined ? Boolean(body.classifyImage) : undefined,
    classifyTimeout: body.classifyTimeout !== undefined ? Number(body.classifyTimeout) : undefined,
    rules: body.rules,
  }
  return input
}

function buildUpdatePatch(
  body: Record<string, unknown>,
  existing: RoutingGroupWithMembers,
  renaming: boolean,
): UpdateRoutingGroupInput {
  const patch: UpdateRoutingGroupInput = {}
  if (body.displayName !== undefined || body.label !== undefined) {
    const v = body.displayName ?? body.label
    patch.displayName = v === null ? null : String(v).trim() || null
  } else if (body.name !== undefined && !renaming) {
    patch.displayName = String(body.name ?? '').trim() || null
  }
  if (body.strategy !== undefined) patch.strategy = normalizeStrategyAlias(body.strategy)
  if (body.enabled !== undefined) patch.enabled = Boolean(body.enabled)
  if (body.remark !== undefined) patch.remark = body.remark === null ? null : String(body.remark)
  if (body.stays !== undefined) patch.stays = String(body.stays)
  if (body.classifier !== undefined) patch.classifier = body.classifier as string | null
  if (body.classifyPrompt !== undefined) patch.classifyPrompt = body.classifyPrompt as string | null
  if (body.classifyImage !== undefined) patch.classifyImage = Boolean(body.classifyImage)
  if (body.classifyTimeout !== undefined) patch.classifyTimeout = Number(body.classifyTimeout)
  if (body.rules !== undefined) patch.rules = body.rules
  if (body.members !== undefined) patch.members = normalizeMembers(body.members)
  const newSlugRaw = renaming ? (body.id ?? body.slug ?? body.newId ?? body.name) : body.slug
  if (newSlugRaw !== undefined && newSlugRaw !== null && String(newSlugRaw).trim()) {
    const next = slugifyLoose(newSlugRaw)
    if (next !== existing.slug) patch.slug = next
  }
  return patch
}

async function handleGatewayKeysAction(
  caller: MagpieAdminCaller,
  action: string,
  body: Record<string, unknown>,
) {
  switch (action) {
    case 'add-key':
      return addMagpieGatewayKey(caller, body)
    case 'rename-key':
      return renameMagpieGatewayKey(caller, body)
    case 'rotate-key':
      return rotateMagpieGatewayKey(caller, body)
    case 'limit-key':
      return setMagpieGatewayKeyLimit(caller, body)
    case 'models-key':
      return setMagpieGatewayKeyModels(caller, body)
    case 'accounts-key':
      return setMagpieGatewayKeyListSetting(caller, body, 'accounts')
    case 'mcp-key':
      return setMagpieGatewayKeyListSetting(caller, body, 'mcp')
    case 'access-key':
      return setMagpieGatewayKeyListSetting(caller, body, 'access')
    case 'kinds-key':
      return setMagpieGatewayKeyListSetting(caller, body, 'kinds')
    case 'on-key':
      return setMagpieGatewayKeyEnabled(caller, body, true)
    case 'off-key':
      return setMagpieGatewayKeyEnabled(caller, body, false)
    case 'remove-key':
      return removeMagpieGatewayKey(caller, body)
    case 'show':
    case 'get':
      return getMagpieGatewayKey(caller, body.id)
    default:
      throw new MagpieAdminError('未知的网关 Key 操作', 404, 'not_found')
  }
}

async function handleAccountGroupsAction(action: string, body: Record<string, unknown>) {
  switch (action) {
    case 'add':
      return addMagpieAccountGroup({ name: body.name, accounts: body.accounts })
    case 'set':
      return setMagpieAccountGroup({ name: body.name, accounts: body.accounts })
    case 'remove':
    case 'delete':
      return removeMagpieAccountGroup(body.name)
    case 'rename':
      return renameMagpieAccountGroup({ from: body.from ?? body.name, to: body.to ?? body.newName })
    default:
      throw new MagpieAdminError('未知的账号分组操作', 404, 'not_found')
  }
}

function templateOf(group: RoutingGroupWithMembers) {
  return {
    slug: group.slug,
    name: group.slug,
    displayName: group.displayName,
    strategy: group.strategy,
    stays: group.stays,
    classifier: group.classifier,
    classifyPrompt: group.classifyPrompt,
    classifyImage: group.classifyImage,
    classifyTimeout: group.classifyTimeout,
    rules: group.rules,
    remark: group.remark,
    members: group.members.map((m) => ({
      model: m.model,
      weight: m.weight,
      priority: m.priority,
      enabled: m.enabled,
    })),
  }
}

async function importRoutingTemplate(
  body: Record<string, unknown>,
): Promise<RoutingGroupWithMembers> {
  let tpl: Record<string, unknown>
  if (body.code !== undefined) {
    try {
      tpl = JSON.parse(Buffer.from(String(body.code), 'base64url').toString('utf8')) as Record<
        string,
        unknown
      >
    } catch {
      throw new MagpieAdminError('导入码无法解析', 400, 'invalid_import_code')
    }
  } else if (body.template && typeof body.template === 'object') {
    tpl = body.template as Record<string, unknown>
  } else {
    tpl = body
  }
  const createBody: Record<string, unknown> = {
    ...tpl,
    slug: body.slug ?? body.id ?? tpl.slug ?? tpl.name,
    name: body.name ?? tpl.name ?? tpl.displayName ?? tpl.slug,
  }
  return createRoutingGroup(buildCreateInput(createBody))
}

async function handleRoutingGroupsAction(action: string, body: Record<string, unknown>) {
  switch (action) {
    case 'save': {
      const all = await listRoutingGroups()
      const existing = body.id ? findGroup(all, String(body.id).replace(/^group\//, '')) : undefined
      if (existing) {
        const patch = buildUpdatePatch(body, existing, false)
        const updated = await updateRoutingGroup(existing.id, patch)
        if (!updated) throw new MagpieAdminError('路由组不存在', 404, 'routing_group_not_found')
        return serializeRoutingGroup(updated)
      }
      const bySlug = body.slug
        ? all.find((g) => g.slug === slugifyLoose(body.slug))
        : body.name
          ? all.find((g) => g.slug === slugifyLoose(body.name))
          : undefined
      if (bySlug) {
        const updated = await updateRoutingGroup(bySlug.id, buildUpdatePatch(body, bySlug, false))
        if (!updated) throw new MagpieAdminError('路由组不存在', 404, 'routing_group_not_found')
        return serializeRoutingGroup(updated)
      }
      return serializeRoutingGroup(await createRoutingGroup(buildCreateInput(body)))
    }
    case 'delete': {
      const rawIds = Array.isArray(body.ids)
        ? body.ids
        : body.id !== undefined
          ? [body.id]
          : body.slug !== undefined
            ? [body.slug]
            : []
      const refs = rawIds
        .map((v) =>
          String(v ?? '')
            .trim()
            .replace(/^group\//, ''),
        )
        .filter(Boolean)
      if (refs.length === 0)
        throw new MagpieAdminError('缺少要删除的路由组 id', 400, 'routing_group_id_required')
      const all = await listRoutingGroups()
      const targets = refs
        .map((ref) => findGroup(all, ref))
        .filter((g): g is RoutingGroupWithMembers => Boolean(g))
      if (targets.length === 0)
        throw new MagpieAdminError('路由组不存在', 404, 'routing_group_not_found')
      for (const target of targets) {
        const refsBy = await findRoutingGroupsReferencing(target.slug)
        if (refsBy.length > 0) {
          throw new MagpieAdminError(
            `路由组 ${target.slug} 正被引用：${refsBy.map((g) => g.slug).join(',')}`,
            409,
            'routing_group_in_use',
          )
        }
      }
      for (const target of targets) await deleteRoutingGroup(target.id)
      return {
        removed: targets.length,
        ids: targets.map((t) => t.id),
        slugs: targets.map((t) => t.slug),
      }
    }
    case 'copy': {
      const all = await listRoutingGroups()
      const ref = targetRefOf({ id: body.from ?? body.id, group: body.group })
      const source = findGroup(all, ref)
      if (!source) throw new MagpieAdminError('源路由组不存在', 404, 'routing_group_not_found')
      const toRaw = body.to ?? body.newId ?? body.slug
      if (!toRaw) throw new MagpieAdminError('缺少新路由组标识', 400, 'invalid_routing_group_slug')
      const to = slugifyLoose(toRaw)
      const copied = await copyRoutingGroup(
        source.slug,
        to,
        body.displayName !== undefined
          ? String(body.displayName)
          : body.toName !== undefined
            ? String(body.toName)
            : undefined,
      )
      if (!copied) throw new MagpieAdminError('源路由组不存在', 404, 'routing_group_not_found')
      return serializeRoutingGroup(copied)
    }
    case 'switch': {
      const all = await listRoutingGroups()
      const target = findGroup(all, targetRefOf(body))
      if (!target) throw new MagpieAdminError('路由组不存在', 404, 'routing_group_not_found')
      const nextEnabled =
        body.enabled !== undefined
          ? Boolean(body.enabled)
          : body.on !== undefined
            ? Boolean(body.on)
            : !target.enabled
      const updated = await updateRoutingGroup(target.id, { enabled: nextEnabled })
      if (!updated) throw new MagpieAdminError('路由组不存在', 404, 'routing_group_not_found')
      return serializeRoutingGroup(updated)
    }
    case 'arrange': {
      const raw = body.ids ?? body.order ?? body.groups ?? []
      if (!Array.isArray(raw)) throw new MagpieAdminError('ids 必须是数组', 400, 'invalid_arrange')
      const order = await writeRoutingGroupOrder(raw.map((v) => String(v ?? '').trim()))
      return { order }
    }
    case 'pick': {
      const all = await listRoutingGroups()
      const target = findGroup(all, targetRefOf(body))
      if (!target) throw new MagpieAdminError('路由组不存在', 404, 'routing_group_not_found')
      const wanted = String(body.member ?? body.model ?? '').trim()
      if (!wanted) throw new MagpieAdminError('缺少要选中的成员', 400, 'invalid_pick')
      const index = target.members.findIndex((m) => m.model === wanted)
      if (index < 0) throw new MagpieAdminError('该路由组没有这个成员', 400, 'invalid_pick')
      const reordered = [
        target.members[index]!,
        ...target.members.filter((_, i) => i !== index),
      ].map((m, i) => ({ model: m.model, weight: m.weight, priority: i, enabled: m.enabled }))
      const updated = await updateRoutingGroup(target.id, { members: reordered })
      if (!updated) throw new MagpieAdminError('路由组不存在', 404, 'routing_group_not_found')
      return serializeRoutingGroup(updated)
    }
    case 'defaults':
      return { defaults: await updateRoutingDefaults(body) }
    case 'template': {
      const all = await listRoutingGroups()
      const target = findGroup(all, targetRefOf(body))
      if (!target) throw new MagpieAdminError('路由组不存在', 404, 'routing_group_not_found')
      return { template: templateOf(target) }
    }
    case 'share': {
      const all = await listRoutingGroups()
      const target = findGroup(all, targetRefOf(body))
      if (!target) throw new MagpieAdminError('路由组不存在', 404, 'routing_group_not_found')
      const template = templateOf(target)
      const code = Buffer.from(JSON.stringify(template), 'utf8').toString('base64url')
      return { template, code }
    }
    case 'import':
      return serializeRoutingGroup(await importRoutingTemplate(body))
    case 'show': {
      const all = await listRoutingGroups()
      const target = findGroup(all, targetRefOf(body))
      if (!target) throw new MagpieAdminError('路由组不存在', 404, 'routing_group_not_found')
      return serializeRoutingGroup(target)
    }
    case 'refind': {
      if (body.all === true) {
        const results = await refindAllFoundRoutingGroups()
        return {
          restored: results.length,
          created: results.filter((r) => r.created).length,
          groups: results.map((r) => serializeRoutingGroup(r.group)),
          found: results.map((r) => r.found),
        }
      }
      const ref = targetRefOf(body)
      if (!ref) {
        throw new MagpieAdminError('缺少要重置的 found 路由组', 400, 'invalid_routing_group_ref')
      }
      const result = await refindFoundRoutingGroup(ref)
      if (!result) {
        throw new MagpieAdminError(
          '没有匹配的 found 路由组（同名模型需被至少两个供应商同时提供）',
          404,
          'routing_group_found_unavailable',
        )
      }
      return {
        ...serializeRoutingGroup(result.group),
        found: result.found,
        created: result.created,
      }
    }
    default:
      throw new MagpieAdminError('未知的路由组操作', 404, 'not_found')
  }
}

export const v1MagpieAdminRoutes: FastifyPluginAsync = async (app) => {
  const preAdmin = async (request: FastifyRequest, reply: FastifyReply) => {
    setNoStore(reply)
    try {
      assertMagpieAdminRequestAllowed(request)
      const caller = await authenticateMagpieAdmin(request)
      ;(request as FastifyRequest & { magpieAdmin?: MagpieAdminCaller }).magpieAdmin = caller
    } catch (err) {
      if (err instanceof MagpieAdminError) {
        return reply.code(err.statusCode).send({ error: err.message, code: err.code })
      }
      throw err
    }
  }

  app.get(`${BASE}/providers`, { preHandler: preAdmin }, async (request, reply) => {
    try {
      request.skipResponseSanitization = true
      return await listMagpieProvidersState()
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.post(`${BASE}/provider/:action`, { preHandler: preAdmin }, async (request, reply) => {
    const action = String((request.params as { action?: string }).action ?? '')
    try {
      request.skipResponseSanitization = true
      return await handleMagpieProviderAction(action, bodyOf(request))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.post(`${BASE}/keys/:action`, { preHandler: preAdmin }, async (request, reply) => {
    const action = String((request.params as { action?: string }).action ?? '')
    try {
      request.skipResponseSanitization = true
      return await handleMagpieKeysAction(action, bodyOf(request))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.get(`${BASE}/login/usage`, { preHandler: preAdmin }, async (request, reply) => {
    try {
      request.skipResponseSanitization = true
      const query = (request.query ?? {}) as { agent?: string }
      return await listMagpieLoginUsage(String(query.agent ?? '').trim())
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.post(`${BASE}/login/:action`, { preHandler: preAdmin }, async (request, reply) => {
    const action = String((request.params as { action?: string }).action ?? '')
    try {
      request.skipResponseSanitization = true
      return await handleMagpieLoginAction(action, bodyOf(request))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.post(`${BASE}/signin`, { preHandler: preAdmin }, async (request, reply) => {
    try {
      const caller = (request as FastifyRequest & { magpieAdmin: MagpieAdminCaller }).magpieAdmin
      const session = await startMagpieSignIn(bodyOf(request), caller.userId)
      setNoStore(reply)
      return session
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.get(`${BASE}/signin/:id`, { preHandler: preAdmin }, async (request, reply) => {
    try {
      const caller = (request as FastifyRequest & { magpieAdmin: MagpieAdminCaller }).magpieAdmin
      const id = String((request.params as { id?: string }).id ?? '')
      const session = await getMagpieSignInStatus(id, caller.userId)
      setNoStore(reply)
      return session
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.post(`${BASE}/signin/:id/cancel`, { preHandler: preAdmin }, async (request, reply) => {
    try {
      const caller = (request as FastifyRequest & { magpieAdmin: MagpieAdminCaller }).magpieAdmin
      const id = String((request.params as { id?: string }).id ?? '')
      cancelMagpieSignIn(id, caller.userId)
      setNoStore(reply)
      return reply.code(204).send()
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.post(`${BASE}/signin/:id/callback`, { preHandler: preAdmin }, async (request, reply) => {
    try {
      const caller = (request as FastifyRequest & { magpieAdmin: MagpieAdminCaller }).magpieAdmin
      const id = String((request.params as { id?: string }).id ?? '')
      await submitMagpieSignInCallback(id, bodyOf(request), caller.userId)
      setNoStore(reply)
      return reply.code(204).send()
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.get(`${BASE}/gateway-keys`, { preHandler: preAdmin }, async (request, reply) => {
    const caller = (request as FastifyRequest & { magpieAdmin: MagpieAdminCaller }).magpieAdmin
    try {
      const keys = await listMagpieGatewayKeys(caller)
      return { keys, gatewayKeys: keys }
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.get(`${BASE}/gateway-keys/models`, { preHandler: preAdmin }, async (_request, reply) => {
    try {
      const models = await listMagpieKeyModels()
      return { models }
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.get(`${BASE}/gateway-keys/mcp`, { preHandler: preAdmin }, async (_request, reply) => {
    try {
      return await listMagpieKeyMcp()
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.get(
    `${BASE}/gateway-keys/account-windows`,
    { preHandler: preAdmin },
    async (_request, reply) => {
      try {
        return await listMagpieAccountWindows()
      } catch (err) {
        return sendError(reply, err)
      }
    },
  )

  app.post(`${BASE}/gateway-keys/:action`, { preHandler: preAdmin }, async (request, reply) => {
    const caller = (request as FastifyRequest & { magpieAdmin: MagpieAdminCaller }).magpieAdmin
    const action = String((request.params as { action?: string }).action ?? '')
    try {
      // 仅新增/轮换的一次性应答含明文组合凭据，需跳过全局响应脱敏（credential 命中敏感键）
      if (action === 'add-key' || action === 'rotate-key') request.skipResponseSanitization = true
      return await handleGatewayKeysAction(caller, action, bodyOf(request))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.get(`${BASE}/account-groups`, { preHandler: preAdmin }, async (_request, reply) => {
    try {
      const groups = await listMagpieAccountGroups()
      return { groups }
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.post(`${BASE}/account-groups/:action`, { preHandler: preAdmin }, async (request, reply) => {
    const action = String((request.params as { action?: string }).action ?? '')
    try {
      return await handleAccountGroupsAction(action, bodyOf(request))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.get(`${BASE}/routing-groups`, { preHandler: preAdmin }, async (_request, reply) => {
    try {
      const [groups, order, defaults, foundGroups] = await Promise.all([
        listRoutingGroups(),
        readRoutingGroupOrder(),
        readRoutingDefaults(),
        listFoundRoutingGroups().catch(() => []),
      ])
      const rank = new Map(order.map((id, i) => [id, i]))
      const sorted = groups.slice().sort((a, b) => {
        const ra = rank.get(a.id) ?? Number.MAX_SAFE_INTEGER
        const rb = rank.get(b.id) ?? Number.MAX_SAFE_INTEGER
        if (ra !== rb) return ra - rb
        return a.slug.localeCompare(b.slug)
      })
      const serialized = sorted.map(serializeRoutingGroup)
      return {
        groups: serialized,
        combos: serialized.filter((g) => g.combo),
        routingGroups: serialized,
        foundGroups,
        defaults,
      }
    } catch (err) {
      return sendError(reply, err)
    }
  })

  const getOneRoutingGroup = async (rawRef: string, reply: FastifyReply) => {
    try {
      const raw = rawRef.replace(/^group\//, '')
      const groups = await listRoutingGroups()
      const found = findGroup(groups, raw)
      if (!found)
        return reply.code(404).send({ error: '路由组不存在', code: 'routing_group_not_found' })
      return serializeRoutingGroup(found)
    } catch (err) {
      return sendError(reply, err)
    }
  }

  app.get(`${BASE}/routing-groups/group/:slug`, { preHandler: preAdmin }, async (request, reply) =>
    getOneRoutingGroup(String((request.params as { slug?: string }).slug ?? ''), reply),
  )

  app.get(`${BASE}/routing-groups/:id`, { preHandler: preAdmin }, async (request, reply) =>
    getOneRoutingGroup(String((request.params as { id?: string }).id ?? ''), reply),
  )

  app.post(`${BASE}/routing-groups/create`, { preHandler: preAdmin }, async (request, reply) => {
    try {
      const body = bodyOf(request)
      const input = buildCreateInput(body)
      const all = await listRoutingGroups()
      if (all.some((g) => g.slug === input.slug)) {
        return reply.code(409).send({ error: '路由组标识已被占用', code: 'routing_group_exists' })
      }
      return serializeRoutingGroup(await createRoutingGroup(input))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.post(`${BASE}/routing-groups/update`, { preHandler: preAdmin }, async (request, reply) => {
    try {
      const body = bodyOf(request)
      const all = await listRoutingGroups()
      const fromRef =
        body.from !== undefined ? String(body.from).replace(/^group\//, '') : undefined
      const targetRef = fromRef ?? String(body.id ?? '').replace(/^group\//, '')
      if (!targetRef) throw new MagpieAdminError('缺少路由组 id', 400, 'routing_group_id_required')
      const existing = findGroup(all, targetRef)
      if (!existing) throw new MagpieAdminError('路由组不存在', 404, 'routing_group_not_found')
      const patch = buildUpdatePatch(body, existing, Boolean(fromRef))
      const updated = await updateRoutingGroup(existing.id, patch)
      if (!updated) throw new MagpieAdminError('路由组不存在', 404, 'routing_group_not_found')
      return serializeRoutingGroup(updated)
    } catch (err) {
      return sendError(reply, err)
    }
  })

  app.post(`${BASE}/routing-groups/:action`, { preHandler: preAdmin }, async (request, reply) => {
    const action = String((request.params as { action?: string }).action ?? '')
    try {
      return await handleRoutingGroupsAction(action, bodyOf(request))
    } catch (err) {
      return sendError(reply, err)
    }
  })

  // Magpie Daily warm-up（第 194 批）：查看/修改每日预热设置，或立即执行一次。
  app.get(`${BASE}/warmup`, { preHandler: preAdmin }, async (_request, reply) => {
    setNoStore(reply)
    return readMagpieWarmupSettings()
  })

  app.post(`${BASE}/warmup`, { preHandler: preAdmin }, async (request, reply) => {
    setNoStore(reply)
    const body = bodyOf(request)
    try {
      if (body.runNow === true) {
        const outcome = await runMagpieDailyWarmup({ force: true })
        return { ran: outcome.ran, result: outcome.result ?? null, settings: outcome.settings }
      }
      return updateMagpieWarmupSettings(body)
    } catch (err) {
      if (err instanceof MagpieWarmupError) {
        return reply.code(err.statusCode).send({ error: err.message, code: err.code })
      }
      return sendError(reply, err)
    }
  })

  // Magpie 本地会话用量采集（第 201 批）：扫描本机 Claude Code / Codex / Pi / Oh My Pi /
  // Gemini CLI 会话存储，把新增脱敏用量追加到 direct-usage.jsonl；不返回文件路径与正文。
  app.post(`${BASE}/usage/collect-sessions`, { preHandler: preAdmin }, async (request, reply) => {
    setNoStore(reply)
    const admin = (request as FastifyRequest & { magpieAdmin?: MagpieAdminCaller }).magpieAdmin
    try {
      const result = collectLocalSessionUsage({
        ownerUserId: admin?.userId,
        ownerKeyId: admin?.keyId,
      })
      return {
        scannedFiles: result.scannedFiles,
        parsed: result.parsed,
        added: result.added,
        skipped: result.skipped,
        skippedLines: result.skippedLines,
        byAgent: result.byAgent,
        limited: result.limited,
        unchanged: result.unchanged,
        wrote: Boolean(result.writtenTo),
      }
    } catch (err) {
      return sendError(reply, err)
    }
  })

  // 本地会话用量常驻轮询状态（第 205 批）：只读遥测计数，不返回会话路径/正文。
  app.get(`${BASE}/usage/session-poller`, { preHandler: preAdmin }, async (_request, reply) => {
    setNoStore(reply)
    return getMagpieLocalSessionPollerStatus()
  })

  // Magpie 签名更新包校验（第 197 批）：只验签与核对版本/清单/文件，不下载、不安装。
  app.post(`${BASE}/update/verify-push`, { preHandler: preAdmin }, async (request, reply) => {
    setNoStore(reply)
    const body = bodyOf(request)
    try {
      request.skipResponseSanitization = true
      const input = {
        version: String(body.version ?? '').trim(),
        checksums: String(body.checksums ?? ''),
        signature: String(body.signature ?? ''),
        publicKey: String(body.publicKey ?? process.env.MAGPIE_UPDATE_PUBLIC_KEY ?? '').trim(),
        file: body.file === undefined ? undefined : String(body.file),
        currentVersion: body.currentVersion === undefined ? undefined : String(body.currentVersion),
      }
      if (input.currentVersion !== undefined) {
        return verifyUpdatePush({ ...input, currentVersion: input.currentVersion })
      }
      const verified = verifySignedRelease(input)
      return {
        ok: true,
        version: verified.version,
        files: verified.files,
        entries: verified.entries,
        ...(verified.selected ? { selected: verified.selected } : {}),
      }
    } catch (err) {
      if (err instanceof MagpieUpdateVerifyError) {
        return reply.code(err.statusCode).send({ error: err.message, code: err.code })
      }
      return sendError(reply, err)
    }
  })
}

export default v1MagpieAdminRoutes
