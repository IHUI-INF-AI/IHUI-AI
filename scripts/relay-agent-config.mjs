#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * relay-agent-config —— 本机 Coding Agent 网关接入管理 CLI(2026-12-20 立,对标 Magpie)。
 *
 * 能力:
 *  - status:看 Claude Code / Codex / Gemini CLI / OpenCode / Qwen Code / Kimi CLI 当前接到哪个网关、用的什么模型(Key 只显示掩码)
 *  - apply:把 IHUI 网关地址 / API Key / 模型手术式写进对应 Agent 配置(自动备份 + 原子写)
 *  - launch:不改配置文件,用环境变量补丁直接启动 Claude Code
 *  - models:从网关 /v1/models 拉当前可用模型列表(模型选择器)
 *  - profile save / list / show / use / delete(含 import):一套配置存成一个名字,一键整体切换
 *  - doctor:只读诊断本机 Agent 配置与 Profile 是否一致(错误级问题退出码 1;--online 另查网关连通/认证/模型是否在售)
 *  - --fast / --no-fast:给支持的 Agent 写入快模式请求头 X-IHUI-Fast-Mode: 1
 *
 * 只改目标键,注释/缩进/顺序原样保留;任何输出不回显完整 Key。
 */
import { parseArgs } from 'node:util'
import { spawnSync } from 'node:child_process'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import {
  AGENT_IDS,
  AGENT_LABELS,
  CLAUDE_TIER_KEYS,
  LAUNCH_AGENT_BINARIES,
  applyAgentConfig,
  buildLaunchEnv,
  isAgentId,
  listAppliedAgents,
  maskSecret,
  readAllAgentStates,
  resolveAgentHome,
  unapplyAgentConfig,
} from './lib/relay-agent-config/agents.mjs'
import {
  deleteProfile,
  getProfile,
  importProfileFromLocalAgents,
  listProfiles,
  loadProfileStore,
  renameProfile,
  upsertProfile,
  useProfile,
} from './lib/relay-agent-config/profiles.mjs'
import {
  fetchGatewayModels,
  filterGatewayModels,
  groupGatewayModels,
} from './lib/relay-agent-config/gateway.mjs'
import {
  CLI_AGENT_IDS,
  CliUpdateError,
  checkAgentCli,
  getRunningCliUpdates,
  listAgentClis,
  normalizeCliAgentId,
  updateAgentCli,
} from './lib/relay-agent-config/cli-update.mjs'
import {
  appendFindings,
  diagnoseLocalConfig,
  formatDoctorLines,
  runOnlineChecks,
} from './lib/relay-agent-config/doctor.mjs'
import { runTui } from './relay-agent-tui.mjs'
import { extractWslArg, runInWsl } from './lib/relay-agent-config/wsl.mjs'

const USAGE = `用法:
  relay-agent-config status [--json]
  relay-agent-config apply <claude-code|codex|gemini-cli|opencode|qwen-code|kimi-cli|crush|aider|zed|goose|cline|copilot-cli|hermes|zcode|kimi-code|codebuddy|workbuddy|workbuddy-ai|antigravity-cli|command-code|droid|pi|minimax-code|deepseek-harness|qoder|qoder-cn|continue|grok-build|vscode-chat|vscode-insiders|vscodium-chat|mistral-vibe|openclaw|mimocode|deveco|cursor-cli|stepcode|mothx|penguin-harness|omo|prime-agent|mu|feynman|jcode|kigi|bub|oi|fx|omp|nanobot|paimon|empryo|zoo-code|muse|ante|atomcode|craft-agents|openbot|morph|openpencil|astrbot|snow|grok-app|miniq|cc-haha|copilot-jetbrains|reasonix|tuanjie-cowork|nextai-translator|juggler|open-code-review|qwenpaw|raycast|openhanako|liveagent|deeptutor|t3-code|openmausbot|air|air-ide|cline-cli|pencil|paseo|kiro-crew|openchamber|wox|copilot-app|orca|agy|infinitary|cherrystudio|aionui|cindy|lody|newmax|devin|obsidian|claude-science|dim|cursor-local|pi-desktop|claude-desktop|alma|nowledgemem|kun|avibe|dsh-desktop|dsbot|aside|shelley|popagent|tinycast|all> --base <url> [--key <key>] [--model <model>] [--opus <m>] [--sonnet <m>] [--haiku <m>] [--fast|--no-fast] [--dry-run] [--json]
  relay-agent-config unapply <claude-code|...|all> [--dry-run] [--json]
  relay-agent-config launch <claude-code|gemini-cli|qwen-code> [--base <url>] [--key <key>] [--model <m>] [--opus <m>] [--sonnet <m>] [--haiku <m>] [--fast|--no-fast] [--dry-run] [--json] [-- <Agent 参数...>]
  relay-agent-config models [--base <url>] [--key <key>] [--search <关键词>] [--group] [--json]
  relay-agent-config profile save <name> --base <url> [--key <key>] [--model <model>] [--model-claude <m>] [--model-codex <m>] [--model-gemini <m>] [--model-opencode <m>] [--model-qwen <m>] [--model-kimi <m>] [--model-crush <m>] [--model-aider <m>] [--model-zed <m>] [--model-goose <m>] [--model-cline <m>] [--model-copilot-cli <m>] [--model-hermes <m>] [--model-zcode <m>] [--model-kimi-code <m>] [--model-codebuddy <m>] [--model-workbuddy <m>] [--model-workbuddy-ai <m>] [--model-antigravity-cli <m>] [--model-command-code <m>] [--model-droid <m>] [--model-pi <m>] [--model-minimax-code <m>] [--model-deepseek-harness <m>] [--model-qoder <m>] [--model-qoder-cn <m>] [--model-continue <m>] [--model-grok-build <m>] [--model-vscode-chat <m>] [--model-vscode-insiders <m>] [--model-vscodium-chat <m>] [--model-mistral-vibe <m>] [--model-openclaw <m>] [--model-mimocode <m>] [--model-deveco <m>] [--model-cursor-cli <m>] [--model-stepcode <m>] [--model-mothx <m>] [--model-penguin-harness <m>] [--model-omo <m>] [--model-prime-agent <m>] [--model-mu <m>] [--model-feynman <m>] [--model-jcode <m>] [--model-kigi <m>] [--model-bub <m>] [--model-oi <m>] [--model-fx <m>] [--model-omp <m>] [--model-nanobot <m>] [--model-paimon <m>] [--model-empryo <m>] [--model-zoo-code <m>] [--model-muse <m>] [--model-ante <m>] [--model-atomcode <m>] [--model-craft-agents <m>] [--model-openbot <m>] [--model-morph <m>] [--model-openpencil <m>] [--model-astrbot <m>] [--model-snow <m>] [--model-grok-app <m>] [--model-miniq <m>] [--model-cc-haha <m>] [--model-copilot-jetbrains <m>] [--model-reasonix <m>] [--model-tuanjie-cowork <m>] [--model-nextai-translator <m>] [--model-juggler <m>] [--model-open-code-review <m>] [--model-qwenpaw <m>] [--model-raycast <m>] [--model-openhanako <m>] [--model-liveagent <m>] [--model-deeptutor <m>] [--model-t3-code <m>] [--model-openmausbot <m>] [--model-air <m>] [--model-air-ide <m>] [--model-cline-cli <m>] [--model-pencil <m>] [--model-paseo <m>] [--model-kiro-crew <m>] [--model-openchamber <m>] [--model-wox <m>] [--model-copilot-app <m>] [--model-orca <m>] [--model-agy <m>] [--model-infinitary <m>] [--model-newmax <m>] [--model-devin <m>] [--model-obsidian <m>] [--model-claude-science <s>] [--model-dim <m>] [--model-cursor-local <m>] [--model-pi-desktop <m>] [--model-alma <m>] [--model-nowledgemem <m>] [--model-kun <m>] [--model-avibe <m>] [--model-dsh-desktop <m>] [--model-dsbot <m>] [--model-aside <m>] [--model-shelley <m>] [--model-popagent <m>] [--model-tinycast <m>] [--opus <m>] [--sonnet <m>] [--haiku <m>] [--fast|--no-fast]
  relay-agent-config profile list [--json]
  relay-agent-config profile show <name> [--json]
  relay-agent-config profile use <name> [--dry-run] [--agent <id>] [--json]
  relay-agent-config profile rename <旧名> <新名> [--json]
  relay-agent-config profile delete <name>
  relay-agent-config import <profile> [--from <agent>] [--dry-run] [--json]
  relay-agent-config doctor [--online] [--json]
  relay-agent-config cli list [--offline] [--json]
  relay-agent-config cli update <agent|all> [--dry-run] [--json]
  relay-agent-config cli running [--json]
  relay-agent-config tui

  Windows 宿主机可在任意命令前加 --wsl <发行版>（如 --wsl Ubuntu），把整条命令交给该 WSL 发行版内的
  Node 执行同一脚本，在该 Linux HOME 下读写/诊断对应 Agent 配置（需 WSL 内已安装 node）。

说明:
  --base 填网关根地址(如 https://aizhs.top),工具会自动拼 /v1/anthropic(Claude Code)、/v1(Codex / OpenCode / Qwen Code / Kimi CLI / Crush / Aider / Zed / Goose / Cline / Copilot CLI / Hermes Agent / ZCode / Kimi Code / CodeBuddy / WorkBuddy 的 models.json) 或原样(Gemini CLI)。
  写盘前自动备份到 ~/.ihui-relay/backups/,原子写失败不留半截文件。
  --opus / --sonnet / --haiku 仅 Claude Code 支持(写 env.ANTHROPIC_DEFAULT_*_MODEL;传空串表示清空该档)。
  launch 是「不改配置文件」的启动器(对标 Magpie claude-magpie):用环境变量注入网关/Key/模型后直接启动 Agent;
  支持 claude-code(另注入分级模型/快模式)/ gemini-cli / qwen-code,没给的参数从当前 active profile 回落;
  可执行文件可用 IHUI_LAUNCH_BIN 或 IHUI_CLAUDE_BIN / IHUI_GEMINI_BIN / IHUI_QWEN_BIN 覆盖。
  import 把本机已有 Agent 配置(Claude Code / Codex / Gemini CLI / OpenCode / Qwen Code / Kimi CLI / Crush / Aider / Zed / Goose / Cline / Copilot CLI / Hermes Agent / ZCode / Kimi Code / CodeBuddy / WorkBuddy)一键保存成 Profile;
  不给 --from 时合并全部已配置的 Agent,Key 落盘但输出只给掩码。
  doctor 只读检查本机配置与 active Profile 是否一致,--online 额外检查网关连通/认证/模型在售。`

function fail(msg, code = 1) {
  process.stderr.write(`${msg}\n`)
  process.exit(code)
}

function parse(argv) {
  // 先剥出 `--` 后的参数交由 parseArgs;不允许未知选项
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    strict: true,
    options: {
      base: { type: 'string' },
      key: { type: 'string' },
      model: { type: 'string' },
      'model-claude': { type: 'string' },
      'model-codex': { type: 'string' },
      'model-gemini': { type: 'string' },
      'model-opencode': { type: 'string' },
      'model-qwen': { type: 'string' },
      'model-kimi': { type: 'string' },
      'model-crush': { type: 'string' },
      'model-aider': { type: 'string' },
      'model-zed': { type: 'string' },
      'model-goose': { type: 'string' },
      'model-cline': { type: 'string' },
      'model-copilot-cli': { type: 'string' },
      'model-hermes': { type: 'string' },
      'model-zcode': { type: 'string' },
      'model-kimi-code': { type: 'string' },
      'model-codebuddy': { type: 'string' },
      'model-workbuddy': { type: 'string' },
      'model-workbuddy-ai': { type: 'string' },
      'model-antigravity-cli': { type: 'string' },
      'model-command-code': { type: 'string' },
      'model-droid': { type: 'string' },
      'model-pi': { type: 'string' },
      'model-minimax-code': { type: 'string' },
      'model-deepseek-harness': { type: 'string' },
      'model-qoder': { type: 'string' },
      'model-qoder-cn': { type: 'string' },
      'model-continue': { type: 'string' },
      'model-grok-build': { type: 'string' },
      'model-vscode-chat': { type: 'string' },
      'model-vscode-insiders': { type: 'string' },
      'model-vscodium-chat': { type: 'string' },
      'model-mistral-vibe': { type: 'string' },
      'model-openclaw': { type: 'string' },
      'model-mimocode': { type: 'string' },
      'model-deveco': { type: 'string' },
      'model-cursor-cli': { type: 'string' },
      'model-stepcode': { type: 'string' },
      'model-mothx': { type: 'string' },
      'model-penguin-harness': { type: 'string' },
      'model-omo': { type: 'string' },
      'model-prime-agent': { type: 'string' },
      'model-mu': { type: 'string' },
      'model-feynman': { type: 'string' },
      'model-jcode': { type: 'string' },
      'model-kigi': { type: 'string' },
      'model-bub': { type: 'string' },
      'model-oi': { type: 'string' },
      'model-fx': { type: 'string' },
      'model-omp': { type: 'string' },
      'model-nanobot': { type: 'string' },
      'model-paimon': { type: 'string' },
      'model-empryo': { type: 'string' },
      'model-zoo-code': { type: 'string' },
      'model-muse': { type: 'string' },
      'model-ante': { type: 'string' },
      'model-atomcode': { type: 'string' },
      'model-craft-agents': { type: 'string' },
      'model-openbot': { type: 'string' },
      'model-morph': { type: 'string' },
      'model-openpencil': { type: 'string' },
      'model-astrbot': { type: 'string' },
      'model-snow': { type: 'string' },
      'model-grok-app': { type: 'string' },
      'model-miniq': { type: 'string' },
      'model-cc-haha': { type: 'string' },
      'model-copilot-jetbrains': { type: 'string' },
      'model-reasonix': { type: 'string' },
      'model-tuanjie-cowork': { type: 'string' },
      'model-nextai-translator': { type: 'string' },
      'model-juggler': { type: 'string' },
      'model-open-code-review': { type: 'string' },
      'model-qwenpaw': { type: 'string' },
      'model-raycast': { type: 'string' },
      'model-openhanako': { type: 'string' },
      'model-liveagent': { type: 'string' },
      'model-deeptutor': { type: 'string' },
      'model-t3-code': { type: 'string' },
      'model-openmausbot': { type: 'string' },
      'model-air': { type: 'string' },
      'model-air-ide': { type: 'string' },
      'model-cline-cli': { type: 'string' },
      'model-pencil': { type: 'string' },
      'model-paseo': { type: 'string' },
      'model-kiro-crew': { type: 'string' },
      'model-openchamber': { type: 'string' },
      'model-wox': { type: 'string' },
      'model-copilot-app': { type: 'string' },
      'model-orca': { type: 'string' },
      'model-agy': { type: 'string' },
      'model-infinitary': { type: 'string' },
      'model-newmax': { type: 'string' },
      'model-devin': { type: 'string' },
      'model-obsidian': { type: 'string' },
      'model-claude-science': { type: 'string' },
      'model-dim': { type: 'string' },
      'model-cursor-local': { type: 'string' },
      'model-pi-desktop': { type: 'string' },
      'model-alma': { type: 'string' },
      'model-nowledgemem': { type: 'string' },
      'model-kun': { type: 'string' },
      'model-avibe': { type: 'string' },
      'model-dsh-desktop': { type: 'string' },
      'model-dsbot': { type: 'string' },
      'model-aside': { type: 'string' },
      'model-shelley': { type: 'string' },
      'model-popagent': { type: 'string' },
      'model-tinycast': { type: 'string' },
      search: { type: 'string' },
      group: { type: 'boolean' },
      online: { type: 'boolean' },
      offline: { type: 'boolean' },
      ...Object.fromEntries(CLAUDE_TIER_KEYS.map((k) => [k, { type: 'string' }])),
      fast: { type: 'boolean' },
      'no-fast': { type: 'boolean' },
      'dry-run': { type: 'boolean' },
      from: { type: 'string' },
      agent: { type: 'string' },
      json: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  })
  return { values, positionals }
}

function prettyPath(p, home) {
  if (!p) return ''
  const h = home || homedir()
  return p.startsWith(h) ? `~${p.slice(h.length)}` : p
}

function fastOption(values) {
  if (values.fast && values['no-fast']) fail('--fast 与 --no-fast 不能同时给', 2)
  if (values.fast) return true
  if (values['no-fast']) return false
  return undefined
}

/** 取 --opus / --sonnet / --haiku(Claude Code 分级模型);一个都没给返回 undefined。 */
function tiersOption(values) {
  const tiers = {}
  for (const key of CLAUDE_TIER_KEYS) {
    if (values[key] !== undefined) tiers[key] = values[key]
  }
  return Object.keys(tiers).length > 0 ? tiers : undefined
}

function formatTiers(tiers) {
  if (!tiers) return ''
  const parts = []
  for (const key of CLAUDE_TIER_KEYS) {
    if (tiers[key]) parts.push(`${key}=${tiers[key]}`)
  }
  return parts.join(' ')
}

function resolveHome() {
  return resolveAgentHome(process.env)
}

function activeProfileCreds(home) {
  try {
    const { store } = loadProfileStore({ home })
    if (store.active && store.profiles[store.active]) return store.profiles[store.active]
  } catch {
    /* profile 文件损坏不阻断主命令 */
  }
  return null
}

function printState(state, home) {
  const where = state.exists
    ? prettyPath(state.path, home)
    : `${prettyPath(state.path, home)} (未创建)`
  const lines = [`[${state.label}] ${where}`]
  if (state.error) lines.push(`  ⚠ 解析失败: ${state.error}`)
  lines.push(`  网关地址: ${state.baseUrl ?? '未设置'}`)
  lines.push(`  模型: ${state.model ?? '未设置'}`)
  lines.push(`  API Key: ${state.apiKeyMasked ?? '未设置'}`)
  lines.push(`  快模式: ${state.fast ? '开' : '关'}`)
  const tierText = formatTiers(state.tiers)
  if (tierText) lines.push(`  分级模型: ${tierText}`)
  return lines.join('\n')
}

function printApplyResult(res, home) {
  const title = `[${res.label}] ${prettyPath(res.path, home)}`
  if (!res.changed) {
    process.stdout.write(`${title}\n  无变化(配置已是目标值)\n`)
    return
  }
  const b = res.before ?? {}
  const a = res.after ?? {}
  const diff = []
  if (a.baseUrl !== b.baseUrl) diff.push(`  网关地址: ${b.baseUrl ?? '无'} → ${a.baseUrl ?? '无'}`)
  if (a.model !== b.model) diff.push(`  模型: ${b.model ?? '无'} → ${a.model ?? '无'}`)
  if (a.apiKeyMasked !== b.apiKeyMasked)
    diff.push(`  API Key: ${b.apiKeyMasked ?? '无'} → ${a.apiKeyMasked ?? '无'}`)
  if (a.fast !== b.fast) diff.push(`  快模式: ${b.fast ? '开' : '关'} → ${a.fast ? '开' : '关'}`)
  if (formatTiers(a.tiers) !== formatTiers(b.tiers)) {
    diff.push(`  分级模型: ${formatTiers(b.tiers) || '无'} → ${formatTiers(a.tiers) || '无'}`)
  }
  if (diff.length === 0) diff.push('  (仅空白/格式微调)')
  process.stdout.write(`${title}${res.dryRun ? ' [预演,未写盘]' : ' 已更新'}\n${diff.join('\n')}\n`)
  if (res.backupPath) process.stdout.write(`  备份: ${prettyPath(res.backupPath, home)}\n`)
  for (const note of res.notes ?? []) process.stdout.write(`  注: ${note}\n`)
}

function printUnapplyResult(res, home) {
  const title = `[${res.label}] 撤销网关接入`
  if (!res.changed) {
    process.stdout.write(`${title}${res.dryRun ? ' [预演]' : ''}: 无变化\n`)
    for (const note of res.notes ?? []) process.stdout.write(`  注: ${note}\n`)
    return
  }
  const lines = [`${title}${res.dryRun ? ' [预演,未写盘]' : ' 已还原'}`]
  for (const p of res.restored ?? []) lines.push(`  恢复原文件: ${prettyPath(p, home)}`)
  for (const p of res.removed ?? []) lines.push(`  删除新增文件: ${prettyPath(p, home)}`)
  for (const note of res.notes ?? []) lines.push(`  注: ${note}`)
  process.stdout.write(`${lines.join('\n')}\n`)
}

async function main() {
  // --wsl <发行版>：整条命令委托给 WSL 内的同名脚本执行（Linux HOME 下同一套逻辑，不复制实现）。
  const rawArgv = process.argv.slice(2)
  const wslReq = extractWslArg(rawArgv)
  if (wslReq) {
    if (wslReq.missing) fail('--wsl 需要一个 WSL 发行版名（如 Ubuntu）', 2)
    const res = runInWsl(wslReq.distro, rawArgv, { scriptPath: fileURLToPath(import.meta.url) })
    if (!res.ok) {
      if (res.error) fail(res.error, res.status ?? 1)
      process.exit(res.status ?? 1)
    }
    process.exit(0)
  }
  const { values, positionals } = parse(rawArgv)
  if (values.help || positionals.length === 0) {
    process.stdout.write(`${USAGE}\n`)
    process.exit(0)
  }
  const home = resolveHome()
  const cmd = positionals[0]

  if (cmd === 'status') {
    const states = readAllAgentStates({ home })
    if (values.json) {
      process.stdout.write(`${JSON.stringify({ home, agents: states }, null, 2)}\n`)
      return
    }
    process.stdout.write(`${states.map((s) => printState(s, home)).join('\n\n')}\n`)
    return
  }

  if (cmd === 'doctor') {
    let report = diagnoseLocalConfig({ home })
    if (values.online) report = appendFindings(report, await runOnlineChecks({ home }))
    if (values.json) {
      process.stdout.write(`${JSON.stringify(report, null, 2)}\n`)
    } else {
      process.stdout.write(`${formatDoctorLines(report).join('\n')}\n`)
    }
    if (!report.ok) process.exitCode = 1
    return
  }

  if (cmd === 'cli') {
    const sub = positionals[1] || 'list'
    if (sub === 'list') {
      const result = await listAgentClis({ home, network: !values.offline })
      if (values.json) {
        process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
        return
      }
      if (result.agents.length === 0) {
        process.stdout.write('没有检测到受支持的 Coding Agent 命令行程序\n')
        return
      }
      const lines = []
      for (const a of result.agents) {
        const viaText = a.via ? ` · 安装来源 ${a.via}` : ' · 未知安装来源(只读版本)'
        const latestText = a.latest ? ` → ${a.latest}${a.update ? ' 可更新' : ' 已是最新'}` : ''
        lines.push(`[${a.name}] ${a.version || '版本未知'}${latestText}${viaText}`)
        lines.push(`  路径: ${prettyPath(a.path, home)}${a.offPath ? ' (不在 PATH)' : ''}`)
        if (a.command) lines.push(`  更新命令: ${a.command}${a.admin ? ' (需管理员)' : ''}`)
      }
      process.stdout.write(`${lines.join('\n')}\n`)
      return
    }
    if (sub === 'running') {
      const result = getRunningCliUpdates({ home })
      if (values.json) {
        process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
        return
      }
      const entries = Object.values(result.runs)
      if (entries.length === 0) {
        process.stdout.write('当前没有正在运行的 CLI 更新\n')
        return
      }
      const lines = entries.map((r) => {
        const seconds = Math.max(0, Math.round(r.elapsedMs / 1000))
        return `[${r.id}] 已运行 ${seconds} 秒 · ${r.line || r.command}`
      })
      process.stdout.write(`${lines.join('\n')}\n`)
      return
    }
    if (sub === 'update') {
      const rawTarget = positionals[2]
      if (!rawTarget) fail(`缺少要更新的 Agent:claude | codex | gemini | ... | all\n${USAGE}`, 2)
      const ids = rawTarget === 'all' ? [...CLI_AGENT_IDS] : [normalizeCliAgentId(rawTarget)]
      if (ids.some((id) => !id)) fail(`未知的 Agent CLI: ${rawTarget}`, 2)
      const dryRun = values['dry-run'] === true
      if (dryRun) {
        const results = []
        for (const id of ids) {
          const info = await checkAgentCli(id, { home, network: true })
          results.push(
            info
              ? {
                  id,
                  installed: true,
                  version: info.version,
                  latest: info.latest,
                  update: info.update,
                  command: info.command,
                  admin: info.admin,
                  via: info.via,
                }
              : { id, installed: false },
          )
        }
        if (values.json) {
          process.stdout.write(`${JSON.stringify({ dryRun: true, results }, null, 2)}\n`)
          return
        }
        const lines = results.map((r) => {
          if (!r.installed) return `[${r.id}] 未安装`
          if (r.update) return `[${r.id}] ${r.version} → ${r.latest} 计划执行: ${r.command}`
          return `[${r.id}] ${r.version || '版本未知'} 无需更新${r.command ? ` (更新命令: ${r.command})` : ''}`
        })
        process.stdout.write(`${lines.join('\n')}\n`)
        return
      }
      if (ids.length === 1) {
        try {
          const res = await updateAgentCli(ids[0], { home })
          if (values.json) {
            process.stdout.write(`${JSON.stringify({ ok: true, ...res }, null, 2)}\n`)
          } else {
            process.stdout.write(
              `[${res.agent.name}] 已更新: ${res.before || '未知'} → ${res.after.version}\n`,
            )
          }
          return
        } catch (err) {
          if (!(err instanceof CliUpdateError)) throw err
          if (values.json) {
            process.stdout.write(
              `${JSON.stringify({ ok: false, error: { code: err.code, message: err.message, command: err.command } }, null, 2)}\n`,
            )
          }
          process.stderr.write(`${err.message}\n`)
          process.exitCode = 1
          return
        }
      }
      const results = []
      for (const id of ids) {
        try {
          const res = await updateAgentCli(id, { home })
          results.push({
            id,
            ok: true,
            before: res.before,
            after: res.after.version,
            command: res.command,
          })
          if (!values.json) {
            process.stdout.write(
              `[${res.agent.name}] 已更新: ${res.before || '未知'} → ${res.after.version}\n`,
            )
          }
        } catch (err) {
          if (!(err instanceof CliUpdateError)) throw err
          results.push({
            id,
            ok: false,
            error: { code: err.code, message: err.message, command: err.command },
          })
          process.stderr.write(`${err.message}\n`)
        }
      }
      if (values.json) process.stdout.write(`${JSON.stringify({ results }, null, 2)}\n`)
      if (results.some((r) => !r.ok)) process.exitCode = 1
      return
    }
    fail(`未知的 cli 子命令: ${sub}\n${USAGE}`, 2)
  }

  if (cmd === 'apply') {
    const target = positionals[1]
    if (!target)
      fail(
        '缺少目标 Agent:claude-code | codex | gemini-cli | opencode | qwen-code | kimi-cli | crush | aider | zed | goose | cline | copilot-cli | hermes | zcode | kimi-code | codebuddy | workbuddy | workbuddy-ai | antigravity-cli | command-code | droid | pi | minimax-code | deepseek-harness | qoder | qoder-cn | continue | grok-build | vscode-chat | vscode-insiders | vscodium-chat | mistral-vibe | openclaw | mimocode | deveco | cursor-cli | stepcode | mothx | penguin-harness | omo | prime-agent | mu | feynman | jcode | kigi | bub | oi | fx | omp | nanobot | paimon | empryo | zoo-code | muse | ante | atomcode | craft-agents | openbot | morph | openpencil | astrbot | snow | grok-app | miniq | cc-haha | copilot-jetbrains | reasonix | tuanjie-cowork | nextai-translator | juggler | open-code-review | qwenpaw | raycast | openhanako | liveagent | deeptutor | t3-code | openmausbot | air | air-ide | cline-cli | pencil | paseo | kiro-crew | openchamber | wox | copilot-app | orca | agy | infinitary | cherrystudio | aionui | cindy | lody | newmax | devin | obsidian | claude-science | dim | cursor-local | pi-desktop | claude-desktop | alma | nowledgemem | kun | avibe | dsh-desktop | dsbot | aside | shelley | popagent | tinycast | all',
        2,
      )
    if (target !== 'all' && !isAgentId(target)) fail(`未知的 Agent: ${target}`, 2)
    const tiers = tiersOption(values)
    if (tiers && target !== 'all' && target !== 'claude-code') {
      fail('--opus / --sonnet / --haiku 仅适用于 claude-code', 2)
    }
    if (
      !values.base &&
      !values.key &&
      !values.model &&
      !tiers &&
      fastOption(values) === undefined
    ) {
      fail(
        'apply 至少给一个要写入的字段:--base / --key / --model / --opus|--sonnet|--haiku / --fast',
        2,
      )
    }
    const targets = target === 'all' ? AGENT_IDS : [target]
    const fast = fastOption(values)
    const results = targets.map((agent) =>
      applyAgentConfig(agent, {
        gatewayBaseUrl: values.base,
        apiKey: values.key,
        model: values.model,
        tiers,
        fast,
        home,
        dryRun: values['dry-run'] === true,
      }),
    )
    if (values.json) {
      process.stdout.write(`${JSON.stringify({ results }, null, 2)}\n`)
      return
    }
    for (const r of results) printApplyResult(r, home)
    return
  }

  if (cmd === 'unapply') {
    const target = positionals[1]
    if (!target) fail('缺少目标 Agent:unapply <agent|all> [--dry-run] [--json]', 2)
    if (target !== 'all' && !isAgentId(target)) fail(`未知的 Agent: ${target}`, 2)
    const targets = target === 'all' ? listAppliedAgents({ home }).map((x) => x.agent) : [target]
    const dryRun = values['dry-run'] === true
    const results = targets.map((agent) => unapplyAgentConfig(agent, { home, dryRun }))
    if (values.json) {
      process.stdout.write(`${JSON.stringify({ results }, null, 2)}\n`)
      return
    }
    if (results.length === 0) {
      process.stdout.write('没有可撤销的 Agent 接入记录\n')
      return
    }
    for (const r of results) printUnapplyResult(r, home)
    return
  }

  if (cmd === 'launch') {
    const target = positionals[1]
    if (!target) fail('缺少目标 Agent:launch claude-code | gemini-cli | qwen-code', 2)
    if (!Object.prototype.hasOwnProperty.call(LAUNCH_AGENT_BINARIES, target)) {
      fail(
        'launch 仅支持 claude-code / gemini-cli / qwen-code(其它 Agent 请用 apply 或 profile use)',
        2,
      )
    }
    const active = activeProfileCreds(home)
    const base = values.base || active?.gatewayBaseUrl
    if (!base) fail('缺少 --base(或先 profile use 一个 profile)', 2)
    const key = values.key || active?.apiKey
    const model = values.model ?? active?.models?.[target]
    const isClaude = target === 'claude-code'
    const cliTiers = tiersOption(values)
    const mergedTiers = { ...(active?.tiers ?? {}), ...(cliTiers ?? {}) }
    const fast = fastOption(values) ?? (typeof active?.fast === 'boolean' ? active.fast : undefined)
    const notes = []
    if (!isClaude && cliTiers) notes.push('分级模型(opus/sonnet/haiku)仅 Claude Code 支持,已忽略')
    if (!isClaude && fast === true)
      notes.push(`${AGENT_LABELS[target]} 没有自定义请求头环境变量,fast 档未注入`)
    let launchEnv
    try {
      launchEnv = buildLaunchEnv(target, {
        gatewayBaseUrl: base,
        apiKey: key,
        model,
        fast: isClaude ? fast : undefined,
        tiers: isClaude && Object.keys(mergedTiers).length > 0 ? mergedTiers : undefined,
      })
    } catch (e) {
      fail(e instanceof Error ? e.message : String(e), 2)
    }
    const agentArgs = positionals.slice(2)
    const binary =
      process.env.IHUI_LAUNCH_BIN ||
      (isClaude
        ? process.env.IHUI_CLAUDE_BIN
        : target === 'gemini-cli'
          ? process.env.IHUI_GEMINI_BIN
          : process.env.IHUI_QWEN_BIN) ||
      LAUNCH_AGENT_BINARIES[target]
    if (values['dry-run'] || values.json) {
      const envPreview = {}
      for (const [k, v] of Object.entries(launchEnv.set)) {
        envPreview[k] = k.endsWith('_API_KEY') ? maskSecret(v) : v
      }
      for (const k of launchEnv.unset) envPreview[k] = null
      const payload = {
        agent: target,
        binary,
        args: agentArgs,
        envKeys: [...Object.keys(launchEnv.set), ...launchEnv.unset.map((k) => `-${k}`)],
        envPreview,
        notes,
        dryRun: true,
        wroteFiles: false,
      }
      if (values.json) {
        process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`)
        return
      }
      const lines = [
        `[${AGENT_LABELS[target]}] 启动预演(不改配置文件)`,
        `  命令: ${binary}${agentArgs.length ? ` ${agentArgs.join(' ')}` : ''}`,
      ]
      for (const [k, v] of Object.entries(envPreview)) {
        lines.push(`  环境: ${k}=${v === null ? '(移除)' : v}`)
      }
      for (const note of notes) lines.push(`  注: ${note}`)
      process.stdout.write(`${lines.join('\n')}\n`)
      return
    }
    const childEnv = { ...process.env }
    for (const [k, v] of Object.entries(launchEnv.set)) childEnv[k] = v
    for (const k of launchEnv.unset) delete childEnv[k]
    const res = spawnSync(binary, agentArgs, {
      env: childEnv,
      stdio: 'inherit',
      shell: process.platform === 'win32',
    })
    if (res.error) {
      fail(
        `启动失败: ${res.error.message}(可用 IHUI_LAUNCH_BIN 或 IHUI_CLAUDE_BIN / IHUI_GEMINI_BIN / IHUI_QWEN_BIN 指定可执行文件路径)`,
      )
    }
    process.exit(res.status ?? 1)
  }

  if (cmd === 'import') {
    const name = positionals[1]
    if (!name) fail('缺少 profile 名:import <profile> [--from <agent>] [--dry-run] [--json]', 2)
    if (values.from !== undefined && !isAgentId(values.from))
      fail(`未知的 Agent: ${values.from}`, 2)
    try {
      const res = importProfileFromLocalAgents(name, {
        fromAgent: values.from,
        home,
        dryRun: values['dry-run'] === true,
      })
      if (values.json) {
        process.stdout.write(`${JSON.stringify(res, null, 2)}\n`)
        return
      }
      const p = res.profile
      const tierText = formatTiers(p.tiers)
      const labels = res.sources.map((a) => AGENT_LABELS[a] ?? a).join(' / ')
      process.stdout.write(
        `${res.dryRun ? '(预演)' : ''}已从 ${labels} 导入 profile「${p.name}」: 网关 ${p.gatewayBaseUrl ?? '未设置'},Key ${p.apiKeyMasked ?? '未设置'},快模式 ${p.fast ? '开' : '关'},模型 ${JSON.stringify(p.models)}${tierText ? `,分级模型 ${tierText}` : ''}\n`,
      )
      for (const err of res.errors ?? []) {
        process.stdout.write(`  注: ${err.agent} 配置解析失败已跳过(${err.error})\n`)
      }
    } catch (e) {
      fail(e instanceof Error ? e.message : String(e))
    }
    return
  }

  if (cmd === 'tui') {
    await runTui({ home })
    return
  }

  if (cmd === 'models') {
    const active = activeProfileCreds(home)
    const base = values.base || active?.gatewayBaseUrl
    const key = values.key || active?.apiKey
    if (!base) fail('缺少 --base(或先 profile use 一个 profile)', 2)
    try {
      const models = await fetchGatewayModels(base, key)
      const visible = filterGatewayModels(models, values.search)
      if (values.json) {
        const payload = { base, count: visible.length, models: visible }
        if (values.search) payload.total = models.length
        process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`)
        return
      }
      const suffix = values.search ? `(共 ${models.length} 个,搜索「${values.search}」)` : ''
      process.stdout.write(`网关 ${base} 可用模型 ${visible.length} 个${suffix}:\n`)
      if (values.group) {
        for (const g of groupGatewayModels(visible)) {
          process.stdout.write(`  [${g.group}] (${g.models.length})\n`)
          for (const m of g.models) process.stdout.write(`    ${m.id}\n`)
        }
      } else {
        for (const m of visible) process.stdout.write(`  ${m.id}\n`)
      }
    } catch (e) {
      fail(e instanceof Error ? e.message : String(e))
    }
    return
  }

  if (cmd === 'profile') {
    const sub = positionals[1]
    if (sub === 'save') {
      const name = positionals[2]
      if (!name) fail('缺少 profile 名:profile save <name>', 2)
      const models = {}
      if (values.model) for (const a of AGENT_IDS) models[a] = values.model
      if (values['model-claude']) models['claude-code'] = values['model-claude']
      if (values['model-codex']) models.codex = values['model-codex']
      if (values['model-gemini']) models['gemini-cli'] = values['model-gemini']
      if (values['model-opencode']) models.opencode = values['model-opencode']
      if (values['model-qwen']) models['qwen-code'] = values['model-qwen']
      if (values['model-kimi']) models['kimi-cli'] = values['model-kimi']
      if (values['model-crush']) models['crush'] = values['model-crush']
      if (values['model-aider']) models['aider'] = values['model-aider']
      if (values['model-zed']) models['zed'] = values['model-zed']
      if (values['model-goose']) models['goose'] = values['model-goose']
      if (values['model-cline']) models['cline'] = values['model-cline']
      if (values['model-copilot-cli']) models['copilot-cli'] = values['model-copilot-cli']
      if (values['model-hermes']) models['hermes'] = values['model-hermes']
      if (values['model-zcode']) models['zcode'] = values['model-zcode']
      if (values['model-kimi-code']) models['kimi-code'] = values['model-kimi-code']
      if (values['model-codebuddy']) models['codebuddy'] = values['model-codebuddy']
      if (values['model-workbuddy']) models['workbuddy'] = values['model-workbuddy']
      if (values['model-workbuddy-ai']) models['workbuddy-ai'] = values['model-workbuddy-ai']
      if (values['model-antigravity-cli'])
        models['antigravity-cli'] = values['model-antigravity-cli']
      if (values['model-command-code']) models['command-code'] = values['model-command-code']
      if (values['model-droid']) models['droid'] = values['model-droid']
      if (values['model-pi']) models['pi'] = values['model-pi']
      if (values['model-minimax-code']) models['minimax-code'] = values['model-minimax-code']
      if (values['model-deepseek-harness'])
        models['deepseek-harness'] = values['model-deepseek-harness']
      if (values['model-qoder']) models['qoder'] = values['model-qoder']
      if (values['model-qoder-cn']) models['qoder-cn'] = values['model-qoder-cn']
      if (values['model-continue']) models['continue'] = values['model-continue']
      if (values['model-grok-build']) models['grok-build'] = values['model-grok-build']
      if (values['model-vscode-chat']) models['vscode-chat'] = values['model-vscode-chat']
      if (values['model-vscode-insiders'])
        models['vscode-insiders'] = values['model-vscode-insiders']
      if (values['model-vscodium-chat']) models['vscodium-chat'] = values['model-vscodium-chat']
      if (values['model-mistral-vibe']) models['mistral-vibe'] = values['model-mistral-vibe']
      if (values['model-openclaw']) models.openclaw = values['model-openclaw']
      if (values['model-mimocode']) models.mimocode = values['model-mimocode']
      if (values['model-deveco']) models.deveco = values['model-deveco']
      if (values['model-cursor-cli']) models['cursor-cli'] = values['model-cursor-cli']
      if (values['model-stepcode']) models.stepcode = values['model-stepcode']
      if (values['model-mothx']) models.mothx = values['model-mothx']
      if (values['model-penguin-harness'])
        models['penguin-harness'] = values['model-penguin-harness']
      if (values['model-omo']) models.omo = values['model-omo']
      if (values['model-prime-agent']) models['prime-agent'] = values['model-prime-agent']
      if (values['model-mu']) models.mu = values['model-mu']
      if (values['model-feynman']) models.feynman = values['model-feynman']
      if (values['model-jcode']) models.jcode = values['model-jcode']
      if (values['model-kigi']) models.kigi = values['model-kigi']
      if (values['model-bub']) models.bub = values['model-bub']
      if (values['model-oi']) models.oi = values['model-oi']
      if (values['model-fx']) models.fx = values['model-fx']
      if (values['model-omp']) models.omp = values['model-omp']
      if (values['model-nanobot']) models.nanobot = values['model-nanobot']
      if (values['model-paimon']) models.paimon = values['model-paimon']
      if (values['model-empryo']) models.empryo = values['model-empryo']
      if (values['model-zoo-code']) models['zoo-code'] = values['model-zoo-code']
      if (values['model-muse']) models.muse = values['model-muse']
      if (values['model-ante']) models.ante = values['model-ante']
      if (values['model-atomcode']) models.atomcode = values['model-atomcode']
      if (values['model-craft-agents']) models['craft-agents'] = values['model-craft-agents']
      if (values['model-openbot']) models.openbot = values['model-openbot']
      if (values['model-morph']) models.morph = values['model-morph']
      if (values['model-openpencil']) models.openpencil = values['model-openpencil']
      if (values['model-astrbot']) models.astrbot = values['model-astrbot']
      if (values['model-snow']) models.snow = values['model-snow']
      if (values['model-grok-app']) models['grok-app'] = values['model-grok-app']
      if (values['model-miniq']) models.miniq = values['model-miniq']
      if (values['model-cc-haha']) models['cc-haha'] = values['model-cc-haha']
      if (values['model-copilot-jetbrains'])
        models['copilot-jetbrains'] = values['model-copilot-jetbrains']
      if (values['model-reasonix']) models['reasonix'] = values['model-reasonix']
      if (values['model-tuanjie-cowork']) models['tuanjie-cowork'] = values['model-tuanjie-cowork']
      if (values['model-nextai-translator'])
        models['nextai-translator'] = values['model-nextai-translator']
      if (values['model-juggler']) models['juggler'] = values['model-juggler']
      if (values['model-open-code-review'])
        models['open-code-review'] = values['model-open-code-review']
      if (values['model-qwenpaw']) models['qwenpaw'] = values['model-qwenpaw']
      if (values['model-raycast']) models['raycast'] = values['model-raycast']
      if (values['model-openhanako']) models['openhanako'] = values['model-openhanako']
      if (values['model-liveagent']) models['liveagent'] = values['model-liveagent']
      if (values['model-deeptutor']) models['deeptutor'] = values['model-deeptutor']
      if (values['model-t3-code']) models['t3-code'] = values['model-t3-code']
      if (values['model-openmausbot']) models['openmausbot'] = values['model-openmausbot']
      if (values['model-air']) models['air'] = values['model-air']
      if (values['model-air-ide']) models['air-ide'] = values['model-air-ide']
      if (values['model-cline-cli']) models['cline-cli'] = values['model-cline-cli']
      if (values['model-pencil']) models['pencil'] = values['model-pencil']
      if (values['model-paseo']) models['paseo'] = values['model-paseo']
      if (values['model-kiro-crew']) models['kiro-crew'] = values['model-kiro-crew']
      if (values['model-openchamber']) models['openchamber'] = values['model-openchamber']
      if (values['model-wox']) models['wox'] = values['model-wox']
      if (values['model-copilot-app']) models['copilot-app'] = values['model-copilot-app']
      if (values['model-orca']) models['orca'] = values['model-orca']
      if (values['model-agy']) models['agy'] = values['model-agy']
      if (values['model-infinitary']) models['infinitary'] = values['model-infinitary']
      if (values['model-newmax']) models['newmax'] = values['model-newmax']
      if (values['model-devin']) models['devin'] = values['model-devin']
      if (values['model-obsidian']) models['obsidian'] = values['model-obsidian']
      if (values['model-claude-science']) models['claude-science'] = values['model-claude-science']
      if (values['model-dim']) models['dim'] = values['model-dim']
      if (values['model-cursor-local']) models['cursor-local'] = values['model-cursor-local']
      if (values['model-pi-desktop']) models['pi-desktop'] = values['model-pi-desktop']
      if (values['model-alma']) models['alma'] = values['model-alma']
      if (values['model-nowledgemem']) models['nowledgemem'] = values['model-nowledgemem']
      if (values['model-kun']) models['kun'] = values['model-kun']
      if (values['model-avibe']) models['avibe'] = values['model-avibe']
      if (values['model-dsh-desktop']) models['dsh-desktop'] = values['model-dsh-desktop']
      if (values['model-dsbot']) models['dsbot'] = values['model-dsbot']
      if (values['model-aside']) models['aside'] = values['model-aside']
      if (values['model-shelley']) models['shelley'] = values['model-shelley']
      if (values['model-popagent']) models['popagent'] = values['model-popagent']
      if (values['model-tinycast']) models['tinycast'] = values['model-tinycast']
      const saved = upsertProfile(
        name,
        {
          gatewayBaseUrl: values.base,
          apiKey: values.key,
          fast: fastOption(values),
          models,
          tiers: tiersOption(values),
        },
        { home },
      )
      if (values.json) {
        process.stdout.write(`${JSON.stringify(saved, null, 2)}\n`)
        return
      }
      const tierText = formatTiers(saved.tiers)
      process.stdout.write(
        `profile「${saved.name}」已保存: 网关 ${saved.gatewayBaseUrl ?? '未设置'},Key ${saved.apiKeyMasked ?? '未设置'},模型 ${JSON.stringify(saved.models)}${tierText ? `,分级模型 ${tierText}` : ''}\n`,
      )
      return
    }
    if (sub === 'list') {
      const list = listProfiles({ home })
      if (values.json) {
        process.stdout.write(`${JSON.stringify({ profiles: list }, null, 2)}\n`)
        return
      }
      if (list.length === 0) {
        process.stdout.write(
          '还没有 profile。用 profile save <name> --base <url> --key <key> --model <model> 新建。\n',
        )
        return
      }
      for (const p of list) {
        const tierText = formatTiers(p.tiers)
        process.stdout.write(
          `${p.active ? '*' : ' '} ${p.name}  网关=${p.gatewayBaseUrl ?? '-'}  Key=${p.apiKeyMasked ?? '-'}  快模式=${p.fast ? '开' : '关'}  模型=${JSON.stringify(p.models)}${tierText ? `  分级模型=${tierText}` : ''}\n`,
        )
      }
      return
    }
    if (sub === 'show') {
      const name = positionals[2]
      if (!name) fail('缺少 profile 名:profile show <name>', 2)
      const p = getProfile(name, { home })
      if (!p) fail(`profile 不存在: ${name}`)
      process.stdout.write(`${JSON.stringify(p, null, 2)}\n`)
      return
    }
    if (sub === 'use') {
      const name = positionals[2]
      if (!name) fail('缺少 profile 名:profile use <name>', 2)
      try {
        const res = useProfile(name, {
          home,
          dryRun: values['dry-run'] === true,
          onlyAgent: values.agent,
        })
        if (values.json) {
          process.stdout.write(`${JSON.stringify(res, null, 2)}\n`)
          return
        }
        for (const r of res.results) printApplyResult(r, home)
        process.stdout.write(
          res.dryRun
            ? `(预演)未切换 active,当前仍为 ${res.active ?? '无'}\n`
            : `已切换到 profile「${res.name}」\n`,
        )
      } catch (e) {
        fail(e instanceof Error ? e.message : String(e))
      }
      return
    }
    if (sub === 'rename') {
      const from = positionals[2]
      const to = positionals[3]
      if (!from || !to) fail('缺少 profile 名:profile rename <旧名> <新名>', 2)
      try {
        const renamed = renameProfile(from, to, { home })
        if (values.json) {
          process.stdout.write(`${JSON.stringify(renamed, null, 2)}\n`)
          return
        }
        process.stdout.write(
          `已把 profile「${from}」改名为「${renamed.name}」${renamed.active ? '(active 已跟随)' : ''}\n`,
        )
      } catch (e) {
        fail(e instanceof Error ? e.message : String(e))
      }
      return
    }
    if (sub === 'delete') {
      const name = positionals[2]
      if (!name) fail('缺少 profile 名:profile delete <name>', 2)
      const res = deleteProfile(name, { home })
      process.stdout.write(
        res.deleted ? `已删除 profile「${name}」\n` : `profile 不存在: ${name}\n`,
      )
      return
    }
    fail(`未知的 profile 子命令: ${sub ?? '(空)'}`, 2)
  }

  fail(`未知命令: ${cmd}\n\n${USAGE}`, 2)
}

main().catch((e) => {
  fail(e instanceof Error ? e.message : String(e))
})
