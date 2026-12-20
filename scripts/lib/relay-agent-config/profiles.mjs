// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * Profiles(2026-12-20 立,对标 Magpie「把每个 Agent 的模型配置打包成一个名字,一键整体切换」)。
 *
 * 存储位置:<home>/.ihui-relay/profiles.json(可用 IHUI_RELAY_PROFILES_PATH 覆盖,测试用)。
 * 结构:
 *   { version: 1, active: "name" | null, profiles: { [name]: { gatewayBaseUrl, apiKey, fast, models: { agentId: model } } } }
 *
 * 安全口径:profiles.json 内含 API Key,落盘权限由用户目录保证;任何列表/打印只给掩码。
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { randomBytes } from 'node:crypto'
import {
  AGENT_IDS,
  CLAUDE_TIER_KEYS,
  applyAgentConfig,
  isAgentId,
  maskSecret,
  normalizeClaudeTiers,
  readAgentRawConfig,
  resolveAgentHome,
} from './agents.mjs'

const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/

export function isValidProfileName(name) {
  return typeof name === 'string' && NAME_RE.test(name)
}

export function resolveProfilesPath({ home, env = process.env } = {}) {
  if (env.IHUI_RELAY_PROFILES_PATH) return env.IHUI_RELAY_PROFILES_PATH
  const base = home || resolveAgentHome(env)
  return join(base, '.ihui-relay', 'profiles.json')
}

function emptyStore() {
  return { version: 1, active: null, profiles: {} }
}

export function loadProfileStore({ home, env = process.env } = {}) {
  const path = resolveProfilesPath({ home, env })
  if (!existsSync(path)) return { path, store: emptyStore() }
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8'))
    const store = emptyStore()
    if (parsed && typeof parsed === 'object') {
      store.active = typeof parsed.active === 'string' ? parsed.active : null
      if (parsed.profiles && typeof parsed.profiles === 'object' && !Array.isArray(parsed.profiles)) {
        store.profiles = parsed.profiles
      }
    }
    return { path, store }
  } catch (e) {
    throw new Error(`profiles 文件损坏(${path}): ${e instanceof Error ? e.message : String(e)}`)
  }
}

export function saveProfileStore(store, { home, env = process.env } = {}) {
  const path = resolveProfilesPath({ home, env })
  mkdirSync(dirname(path), { recursive: true })
  const tmp = `${path}.tmp-${process.pid}-${randomBytes(4).toString('hex')}`
  try {
    writeFileSync(tmp, `${JSON.stringify(store, null, 2)}\n`, 'utf8')
    renameSync(tmp, path)
  } catch (e) {
    try {
      rmSync(tmp, { force: true })
    } catch {
      /* 清理失败不掩盖原始错误 */
    }
    throw e
  }
  return path
}

function sanitizeProfile(name, profile, active) {
  return {
    name,
    active: active === name,
    gatewayBaseUrl: profile.gatewayBaseUrl ?? null,
    apiKeyMasked: maskSecret(profile.apiKey),
    fast: profile.fast === true,
    models: profile.models && typeof profile.models === 'object' ? profile.models : {},
    tiers: profile.tiers && typeof profile.tiers === 'object' ? profile.tiers : {},
    updatedAt: profile.updatedAt ?? null,
  }
}

export function listProfiles(opts = {}) {
  const { store } = loadProfileStore(opts)
  return Object.keys(store.profiles)
    .sort()
    .map((name) => sanitizeProfile(name, store.profiles[name], store.active))
}

/**
 * 新建或更新 profile。patch: { gatewayBaseUrl?, apiKey?, fast?, models?: { [agent]: model }, tiers?: { opus?, sonnet?, haiku? } }
 * models / tiers 做浅合并(只覆盖传入的键);tiers 传空串表示清空该档;apiKey 不传则保留旧值。
 */
export function upsertProfile(name, patch = {}, opts = {}) {
  if (!isValidProfileName(name)) {
    throw new Error('profile 名只能是小写/大写字母、数字、点、下划线和连字符,长度 1-32')
  }
  const { store } = loadProfileStore(opts)
  const prev = store.profiles[name] ?? {}
  const models = { ...(prev.models ?? {}) }
  for (const [agent, model] of Object.entries(patch.models ?? {})) {
    if (model === undefined || model === null || model === '') continue
    if (!isAgentId(agent)) throw new Error(`未知的 Agent: ${agent}`)
    models[agent] = String(model)
  }
  const tiers = { ...(prev.tiers ?? {}) }
  for (const key of CLAUDE_TIER_KEYS) {
    const v = patch.tiers?.[key]
    if (typeof v !== 'string') continue
    const trimmed = v.trim()
    if (trimmed) tiers[key] = trimmed
    else delete tiers[key]
  }
  const next = {
    ...prev,
    ...(patch.gatewayBaseUrl ? { gatewayBaseUrl: String(patch.gatewayBaseUrl).replace(/\/+$/, '') } : {}),
    ...(patch.apiKey ? { apiKey: String(patch.apiKey) } : {}),
    ...(typeof patch.fast === 'boolean' ? { fast: patch.fast } : {}),
    models,
    ...(Object.keys(tiers).length > 0 ? { tiers } : {}),
    updatedAt: new Date().toISOString(),
  }
  if (Object.keys(tiers).length === 0) delete next.tiers
  store.profiles[name] = next
  saveProfileStore(store, opts)
  return sanitizeProfile(name, next, store.active)
}

/** 从 Agent 配置里的 baseUrl 还原 Profile 用的网关根地址(去掉各 Agent 自己拼的后缀)。 */
export function gatewayRootFromAgent(agentId, baseUrl) {
  if (!baseUrl) return undefined
  let url = String(baseUrl).trim().replace(/\/+$/, '')
  if (agentId === 'claude-code') url = url.replace(/\/v1\/anthropic$/, '')
  else if (
    agentId === 'codex' ||
    agentId === 'opencode' ||
    agentId === 'qwen-code' ||
    agentId === 'kimi-cli' ||
    agentId === 'crush' ||
    agentId === 'aider' ||
    agentId === 'zed' ||
    agentId === 'goose' ||
    agentId === 'cline' ||
    agentId === 'copilot-cli' ||
    agentId === 'hermes' ||
    agentId === 'zcode' ||
    agentId === 'kimi-code' ||
    agentId === 'codebuddy' ||
    agentId === 'workbuddy' ||
    agentId === 'workbuddy-ai' ||
    agentId === 'command-code' ||
    agentId === 'droid' ||
    agentId === 'pi' ||
    agentId === 'minimax-code' ||
    agentId === 'deepseek-harness' ||
    agentId === 'qoder' ||
    agentId === 'qoder-cn' ||
    agentId === 'continue' ||
    agentId === 'grok-build' ||
    agentId === 'vscode-chat' ||
    agentId === 'vscode-insiders' ||
    agentId === 'vscodium-chat' ||
    agentId === 'mistral-vibe' ||
    agentId === 'openclaw' ||
    agentId === 'mimocode' ||
    agentId === 'deveco' ||
    agentId === 'stepcode' ||
    agentId === 'mothx' ||
    agentId === 'penguin-harness' ||
    agentId === 'omo' ||
    agentId === 'prime-agent' ||
    agentId === 'mu' ||
    agentId === 'feynman' ||
    agentId === 'jcode' ||
    agentId === 'kigi' ||
    agentId === 'bub' ||
    agentId === 'oi' ||
    agentId === 'fx' ||
    agentId === 'omp' ||
    agentId === 'nanobot' ||
    agentId === 'paimon' ||
    agentId === 'empryo' ||
    agentId === 'zoo-code' ||
    agentId === 'muse' ||
    agentId === 'ante' ||
    agentId === 'atomcode' ||
    agentId === 'craft-agents' ||
    agentId === 'openbot' ||
    agentId === 'morph' ||
    agentId === 'openpencil' ||
    agentId === 'astrbot' ||
    agentId === 'snow' ||
    agentId === 'grok-app' ||
    agentId === 'miniq' ||
    agentId === 'cc-haha' ||
    agentId === 'copilot-jetbrains' ||
    agentId === 'reasonix' ||
    agentId === 'tuanjie-cowork' ||
    agentId === 'juggler' ||
    agentId === 'open-code-review' ||
    agentId === 'qwenpaw' ||
    agentId === 'raycast' ||
    agentId === 'openhanako' ||
    agentId === 'liveagent' ||
    agentId === 'deeptutor' ||
    agentId === 't3-code' ||
    agentId === 'openmausbot' ||
    agentId === 'air' ||
    agentId === 'air-ide' ||
    agentId === 'cline-cli' ||
    agentId === 'pencil' ||
    agentId === 'paseo' ||
    agentId === 'kiro-crew' ||
    agentId === 'openchamber' ||
    agentId === 'wox' ||
    agentId === 'copilot-app' ||
    agentId === 'orca' ||
    agentId === 'agy' ||
    agentId === 'infinitary' ||
    agentId === 'cherrystudio' ||
    agentId === 'aionui' ||
    agentId === 'cindy' ||
    agentId === 'lody' ||
    agentId === 'newmax' ||
    agentId === 'devin' ||
    agentId === 'obsidian' ||
    agentId === 'claude-science' ||
    agentId === 'dim' ||
    agentId === 'cursor-local' ||
    agentId === 'pi-desktop' ||
    agentId === 'claude-desktop' ||
    agentId === 'alma' ||
    agentId === 'nowledgemem' ||
    agentId === 'kun' ||
    agentId === 'avibe' ||
    agentId === 'dsh-desktop' ||
    agentId === 'dsbot' ||
    agentId === 'aside' ||
    agentId === 'shelley' ||
    agentId === 'popagent' ||
    agentId === 'tinycast'
  ) {
    url = url.replace(/\/v1$/, '')
  }
  return url || undefined
}

function agentModelFromRaw(agentId, model) {
  if (!model) return undefined
  if ((agentId === 'opencode' || agentId === 'mimocode' || agentId === 'deveco' || agentId === 'oi') && model.startsWith('ihui/')) {
    return model.slice('ihui/'.length)
  }
  if (agentId === 'bub' && model.startsWith('ihui:')) {
    return model.slice('ihui:'.length)
  }
  return model
}

/** 新增 profile 改名(保持 active 标记跟随):old 不存在 / new 非法或已存在时抛错。 */
export function renameProfile(oldName, newName, opts = {}) {
  if (!isValidProfileName(newName)) {
    throw new Error('profile 名只能是小写/大写字母、数字、点、下划线和连字符,长度 1-32')
  }
  const { store } = loadProfileStore(opts)
  if (!store.profiles[oldName]) throw new Error(`profile 不存在: ${oldName}`)
  if (oldName === newName) return sanitizeProfile(newName, store.profiles[newName], store.active)
  if (store.profiles[newName]) throw new Error(`profile 已存在: ${newName}`)
  store.profiles[newName] = store.profiles[oldName]
  delete store.profiles[oldName]
  if (store.active === oldName) store.active = newName
  saveProfileStore(store, opts)
  return sanitizeProfile(newName, store.profiles[newName], store.active)
}

/**
 * 把本机已有 Agent 配置导入成 Profile(2026-12-20,对标 Magpie「Import CC Switch / Claude Code / Codex」):
 * fromAgent 为空时按 AGENT_IDS 顺序合并全部已配置的 Agent;指定时只读该 Agent。
 * 返回 { profile(已脱敏), sources, errors, dryRun } —— 绝不回显原始 Key。
 */
export function importProfileFromLocalAgents(name, { fromAgent, home, env = process.env, dryRun = false } = {}) {
  if (!isValidProfileName(name)) {
    throw new Error('profile 名只能是小写/大写字母、数字、点、下划线和连字符,长度 1-32')
  }
  const agents = fromAgent ? [fromAgent] : AGENT_IDS
  for (const agent of agents) {
    if (!isAgentId(agent)) throw new Error(`未知的 Agent: ${agent}`)
  }
  const raws = agents.map((agent) => readAgentRawConfig(agent, { home, env }))
  const errors = raws
    .filter((r) => r.exists && r.error)
    .map((r) => ({ agent: r.agent, error: r.error }))
  const usable = raws.filter((r) => r.exists && !r.error)
  if (usable.length === 0) {
    throw new Error(
      fromAgent
        ? `没找到可导入的 ${fromAgent} 配置(文件不存在或解析失败)`
        : '没找到任何已配置的 Agent 配置(先 apply 写入一个,或用 --from 指定来源)',
    )
  }
  let gatewayBaseUrl
  let apiKey
  let fast
  let tiers
  const models = {}
  const sources = []
  for (const r of usable) {
    const root = gatewayRootFromAgent(r.agent, r.baseUrl)
    const model = agentModelFromRaw(r.agent, r.model)
    if (!root && !model && !r.apiKey) continue
    sources.push(r.agent)
    if (!gatewayBaseUrl && root) gatewayBaseUrl = root
    if (!apiKey && r.apiKey) apiKey = r.apiKey
    if (r.fast === true) fast = true
    if (model) models[r.agent] = model
    if (r.agent === 'claude-code') {
      const t = normalizeClaudeTiers(r.tiers)
      if (t) tiers = t
    }
  }
  if (sources.length === 0) throw new Error('已有配置文件里没有可导入的网关地址 / Key / 模型')
  if (dryRun) {
    return {
      profile: {
        name,
        active: false,
        gatewayBaseUrl: gatewayBaseUrl ?? null,
        apiKeyMasked: maskSecret(apiKey),
        fast: fast === true,
        models,
        tiers: tiers ?? {},
        updatedAt: null,
      },
      sources,
      errors,
      dryRun: true,
    }
  }
  const profile = upsertProfile(name, { gatewayBaseUrl, apiKey, fast, models, tiers }, { home, env })
  return { profile, sources, errors, dryRun: false }
}

export function deleteProfile(name, opts = {}) {
  const { store } = loadProfileStore(opts)
  if (!store.profiles[name]) return { deleted: false, name }
  delete store.profiles[name]
  if (store.active === name) store.active = null
  saveProfileStore(store, opts)
  return { deleted: true, name }
}

export function getProfile(name, opts = {}) {
  const { store } = loadProfileStore(opts)
  const profile = store.profiles[name]
  if (!profile) return null
  return sanitizeProfile(name, profile, store.active)
}

/**
 * 一键切换:把 profile 里的网关地址/Key/模型写进所有(或指定)Agent 的配置文件。
 * 返回每个 Agent 的改动结果;dryRun 时不落盘也不改 active。
 */
export function useProfile(name, { home, env = process.env, dryRun = false, onlyAgent } = {}) {
  const base = home || resolveAgentHome(env)
  const { store } = loadProfileStore({ home: base, env })
  const profile = store.profiles[name]
  if (!profile) throw new Error(`profile 不存在: ${name}`)
  if (onlyAgent && !isAgentId(onlyAgent)) throw new Error(`未知的 Agent: ${onlyAgent}`)
  const targets = onlyAgent ? [onlyAgent] : AGENT_IDS
  const results = []
  for (const agent of targets) {
    const model = profile.models?.[agent]
    const res = applyAgentConfig(agent, {
      gatewayBaseUrl: profile.gatewayBaseUrl,
      apiKey: profile.apiKey,
      model: model || undefined,
      fast: typeof profile.fast === 'boolean' ? profile.fast : undefined,
      tiers: agent === 'claude-code' ? profile.tiers : undefined,
      home: base,
      env,
      dryRun,
    })
    results.push(res)
  }
  if (!dryRun) {
    store.active = name
    saveProfileStore(store, { home: base, env })
  }
  return { name, active: dryRun ? store.active : name, dryRun, results }
}