// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 本机 Agent 配置健康诊断（2026-12-20 立，对标 Magpie 的配置体检能力）。
 * 只读：不写任何文件，不回显完整 Key；所有判断都复用 agents.mjs / profiles.mjs 的同一套读取函数。
 */
import { AGENT_IDS, AGENT_LABELS, maskSecret, readAgentState } from './agents.mjs'
import { gatewayRootFromAgent, loadProfileStore } from './profiles.mjs'
import { fetchGatewayModels } from './gateway.mjs'

function normBase(url) {
  return String(url ?? '')
    .trim()
    .replace(/\/+$/, '')
}

/** OpenCode 配置里的模型带 `ihui/` 前缀，比对前归一，避免误报漂移。 */
function normalizeModel(agent, model) {
  if (!model) return model
  if (agent === 'opencode' && String(model).startsWith('ihui/')) return String(model).slice('ihui/'.length)
  return String(model)
}

/**
 * 诊断本机 Agent 配置与 Profiles 的一致性。
 * 返回 { ok(无 error 级问题), errorCount, warnCount, profilesPath, activeProfile, profilesCount, agents, findings }。
 */
export function diagnoseLocalConfig({ home, env = process.env } = {}) {
  const findings = []
  const add = (level, code, message, extra = {}) => findings.push({ level, code, message, ...extra })

  let storePath = null
  let store = null
  try {
    const loaded = loadProfileStore({ home, env })
    storePath = loaded.path
    store = loaded.store
  } catch (e) {
    add('error', 'profiles-corrupt', `Profiles 文件损坏，无法读取：${e instanceof Error ? e.message : String(e)}`)
  }

  let activeProfile = null
  if (store) {
    if (store.active && !store.profiles[store.active]) {
      add('error', 'active-missing', `当前 active 的 profile「${store.active}」不存在`)
    } else if (store.active) {
      activeProfile = store.profiles[store.active]
    }
    for (const [name, p] of Object.entries(store.profiles)) {
      const base = normBase(p?.gatewayBaseUrl)
      if (!base) add('warn', 'profile-no-base', `profile「${name}」缺少网关地址`, { profile: name })
      else if (!/^https?:\/\/[^/\s]+/i.test(base)) {
        add('error', 'profile-bad-base', `profile「${name}」的网关地址不是 http(s) 地址：${base}`, { profile: name })
      }
      if (!p?.apiKey) add('warn', 'profile-no-key', `profile「${name}」缺少 API Key`, { profile: name })
      const models = p?.models && typeof p.models === 'object' ? p.models : {}
      if (Object.keys(models).length === 0) {
        add('warn', 'profile-no-model', `profile「${name}」还没有为任何 Agent 指定模型`, { profile: name })
      }
      for (const agent of Object.keys(models)) {
        if (!AGENT_IDS.includes(agent)) add('warn', 'profile-unknown-agent', `profile「${name}」含未知 Agent：${agent}`, { profile: name, agent })
      }
    }
  }

  const agents = AGENT_IDS.map((id) => readAgentState(id, { home, env }))
  for (const s of agents) {
    if (s.error) add('error', 'agent-parse-error', `${s.label} 配置解析失败：${s.error}`, { agent: s.agent })
  }

  if (activeProfile && store) {
    const activeName = store.active
    const pBase = normBase(activeProfile.gatewayBaseUrl)
    for (const s of agents) {
      if (!s.exists || s.error) continue
      const root = normBase(gatewayRootFromAgent(s.agent, s.baseUrl))
      if (pBase && root && root !== pBase) {
        add('warn', 'agent-base-drift', `${s.label} 网关地址（${root}）与 active profile「${activeName}」（${pBase}）不一致，可重新 profile use ${activeName}`, { agent: s.agent })
      }
      if (activeProfile.apiKey && s.apiKeyMasked && s.apiKeyMasked !== maskSecret(activeProfile.apiKey)) {
        add('warn', 'agent-key-drift', `${s.label} 的 API Key 与 active profile「${activeName}」不一致，可重新 profile use ${activeName}`, { agent: s.agent })
      }
      const expectModel = activeProfile.models?.[s.agent]
      if (expectModel && s.model && normalizeModel(s.agent, s.model) !== normalizeModel(s.agent, expectModel)) {
        add('warn', 'agent-model-drift', `${s.label} 模型（${normalizeModel(s.agent, s.model)}）与 active profile「${activeName}」（${expectModel}）不一致，可重新 profile use ${activeName}`, { agent: s.agent })
      }
    }
  }

  const errorCount = findings.filter((f) => f.level === 'error').length
  const warnCount = findings.filter((f) => f.level === 'warn').length
  return {
    ok: errorCount === 0,
    errorCount,
    warnCount,
    profilesPath: storePath,
    activeProfile: store?.active ?? null,
    profilesCount: store ? Object.keys(store.profiles).length : 0,
    agents: agents.map((s) => ({
      agent: s.agent,
      label: s.label,
      exists: s.exists,
      path: s.path,
      baseUrl: s.baseUrl,
      model: s.model,
      apiKeyMasked: s.apiKeyMasked,
      error: s.error,
    })),
    findings,
  }
}

/** 把附加发现(在线检查等)合并回诊断报告并重算计数。 */
export function appendFindings(report, extra = []) {
  const findings = [...report.findings, ...extra]
  const errorCount = findings.filter((f) => f.level === 'error').length
  const warnCount = findings.filter((f) => f.level === 'warn').length
  return { ...report, findings, errorCount, warnCount, ok: errorCount === 0 }
}

/**
 * 在线检查(doctor --online)：用当前 active profile 的网关地址 / Key 调 GET /v1/models，
 * 验证网关可达、Key 能通过认证、profile 里给各 Agent 配的模型确实在可用列表里。复用 fetchGatewayModels。
 */
export async function runOnlineChecks({ home, env = process.env } = {}) {
  let store
  try {
    store = loadProfileStore({ home, env }).store
  } catch {
    return [] // Profiles 损坏已由本地诊断报 error，不重复报
  }
  if (!store.active || !store.profiles[store.active]) return []
  const profile = store.profiles[store.active]
  const base = normBase(profile.gatewayBaseUrl)
  if (!base) return []
  let models
  try {
    models = await fetchGatewayModels(base, profile.apiKey)
  } catch (e) {
    const status = e?.status
    if (status === 401 || status === 403) {
      return [{ level: 'error', code: 'gateway-auth-failed', message: `网关认证被拒（HTTP ${status}）：请检查 profile「${store.active}」的 API Key` }]
    }
    return [{ level: 'error', code: 'gateway-unreachable', message: `连不上网关 ${base}：${e instanceof Error ? e.message : String(e)}` }]
  }
  const ids = new Set(models.map((m) => String(m.id)))
  const findings = []
  for (const [agent, model] of Object.entries(profile.models ?? {})) {
    if (model && !ids.has(String(model))) {
      findings.push({
        level: 'warn',
        code: 'gateway-model-missing',
        agent,
        message: `profile「${store.active}」给 ${AGENT_LABELS[agent] ?? agent} 配的模型「${model}」不在网关当前可用列表里（可能未上架或名字写错）`,
      })
    }
  }
  return findings
}

/** 把诊断结果格式化成人类可读的行（CLI 与 TUI 共用）。 */
export function formatDoctorLines(report) {
  const lines = []
  lines.push(`Profiles：${report.profilesCount} 个，active=${report.activeProfile ?? '无'}`)
  lines.push(`Agent 配置：已创建 ${report.agents.filter((a) => a.exists).length}/${report.agents.length}`)
  if (report.findings.length === 0) {
    lines.push('✓ 未发现问题')
  } else {
    for (const f of report.findings) lines.push(`${f.level === 'error' ? '✗' : '⚠'} [${f.code}] ${f.message}`)
  }
  if (!report.ok) lines.push(`检查未通过：${report.errorCount} 个错误，${report.warnCount} 个提醒`)
  else if (report.warnCount > 0) lines.push(`检查完成：0 个错误，${report.warnCount} 个提醒`)
  else lines.push('检查通过：配置一致，没有发现问题')
  return lines
}
